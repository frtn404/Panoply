const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

const ALLOWED_SELF_REGISTER_ROLES = new Set(["customer", "provider"]);

// ── Input validation ───────────────────────────────────────
const validators = {
    email: (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    phone: (val) => /^(\+234|0)[789][01]\d{8}$/.test(val),
    password: (val) => /^(?=.*[A-Z])(?=.*\d).{8,}$/.test(val),
    fullName: (val) => /^[a-zA-Z\s'-]{2,50}$/.test(val)
};

const getJwtSecret = () => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET environment variable is required.");
    }
    return process.env.JWT_SECRET;
};

const register = async (req, res) => {
    try {
        const jwtSecret = getJwtSecret();
        const { fullName, email, phone, password, role } = req.body;

        // Check required fields
        if (!fullName || !email || !password) {
            return res.status(400).json({
                message: "Full name, email and password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const trimmedName = fullName.trim();
        const normalizedPhone = typeof phone === "string" ? phone.trim() : phone;

        // Validate formats
        if (!validators.fullName(trimmedName)) {
            return res.status(400).json({
                message: "Full name must be 2-50 characters and contain only letters."
            });
        }

        if (!validators.email(normalizedEmail)) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        if (!validators.password(password)) {
            return res.status(400).json({
                message: "Password must be at least 8 characters with one uppercase letter and one number."
            });
        }

        if (normalizedPhone && !validators.phone(normalizedPhone)) {
            return res.status(400).json({
                message: "Please enter a valid Nigerian phone number (e.g. 08012345678)."
            });
        }

        const userRole = role ? String(role).trim().toLowerCase() : "customer";
        if (!ALLOWED_SELF_REGISTER_ROLES.has(userRole)) {
            return res.status(400).json({
                message: "Role must be either 'customer' or 'provider'."
            });
        }

        // Check if email already exists
        const existingUser = await prisma.user.findUnique({
            where: { email: normalizedEmail }
        });

        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        const userStatus = userRole === "provider" ? "pending" : "active";

        // Create user AND profile together in one transaction
        const result = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    fullName: trimmedName,
                    email: normalizedEmail,
                    phone: normalizedPhone,
                    password: hashedPassword,
                    role: userRole,
                    status: userStatus
                }
            });

            if (userRole === "provider") {
                await tx.providerProfile.create({
                    data: { userId: user.id }
                });
            } else {
                await tx.customerProfile.create({
                    data: { userId: user.id }
                });
            }

            return user;
        });

        const token = jwt.sign(
            {
                id: result.id,
                email: result.email,
                role: result.role
            },
            jwtSecret,
            { expiresIn: "7d" }
        );

        res.status(201).json({
            message: "Account created successfully.",
            token: token,
            user: {
                id: result.id,
                fullName: result.fullName,
                email: result.email,
                phone: result.phone,
                role: result.role
            }
        });
    } catch (error) {
        console.error("Registration error:", error.message);
        res.status(500).json({
            message: "Something went wrong while creating your account."
        });
    }
};

const login = async (req, res) => {
    try {
        const jwtSecret = getJwtSecret();
        const { email, password } = req.body;

        // Check required fields
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Find user by email
        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail }
        });

        // If no user found
        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // Check if user is blacklisted
        const blacklisted = await prisma.blacklist.findUnique({
            where: { userId: user.id }
        });

        if (blacklisted) {
            return res.status(403).json({
                message: `Your account has been suspended. Reason: ${blacklisted.reason}. Please contact support@panoply.ng`
            });
        }

        // Compare submitted password against stored hash
        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role
            },
            jwtSecret,
            { expiresIn: "7d" }
        );

        // Send back token and safe user data
        res.status(200).json({
            message: "Login successful.",
            token: token,
            user: {
                id: user.id,
                fullName: user.fullName,
                email: user.email,
                phone: user.phone,
                role: user.role
            }
        });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({
            message: "Something went wrong during login."
        });
    }
};

const getMe = async (req, res) => {
    try {
        // req.user was attached by the protect middleware
        const user = await prisma.user.findUnique({
            where: { id: req.user.id }
        });

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        res.status(200).json({
            user: {
                id: user.id,
                fullName: user.fullName,
                email: user.email,
                phone: user.phone,
                role: user.role,
                createdAt: user.createdAt
            }
        });
    } catch (error) {
        console.error("Get me error:", error);
        res.status(500).json({
            message: "Something went wrong."
        });
    }
};

module.exports = {
    register,
    login,
    getMe
};