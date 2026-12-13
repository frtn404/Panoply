const prisma = require("../config/prisma");

const getStats = async (req, res) => {
    try {
        const [totalUsers, totalProviders, totalJobs, pendingProviders] =
            await Promise.all([
                prisma.user.count(),
                prisma.user.count({ where: { role: "provider" } }),
                prisma.serviceRequest.count(),
                prisma.user.count({
                    where: { role: "provider", status: "pending" }
                })
            ]);

        res.status(200).json({
            totalUsers,
            totalProviders,
            totalJobs,
            pendingProviders,
            openDisputes: 0
        });
    } catch (error) {
        console.error("Admin stats error:", error.message);
        res.status(500).json({ message: "Something went wrong." });
    }
};

const getAllProviders = async (req, res) => {
    try {
        const { status } = req.query;

        const where = { role: "provider" };
        if (status === "pending") {
            where.status = "pending";
        }

        const providers = await prisma.user.findMany({
            where,
            select: {
                id:        true,
                fullName:  true,
                email:     true,
                phone:     true,
                status:    true,
                createdAt: true,
                ProviderProfile: {
                    select: {
                        category:           true,
                        isAvailable:        true,
                        averageRating:      true,
                        completedJobsCount: true
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        });

        res.status(200).json({ providers });
    } catch (error) {
        console.error("Get providers error:", error.message);
        res.status(500).json({ message: "Something went wrong." });
    }
};

const getAllJobs = async (req, res) => {
    try {
        const jobs = await prisma.serviceRequest.findMany({
            include: {
                customer: { select: { fullName: true, email: true, phone: true } },
                provider: { select: { fullName: true, email: true, phone: true } }
            },
            orderBy: { createdAt: "desc" }
        });

        res.status(200).json({ jobs });
    } catch (error) {
        console.error("Get all jobs error:", error.message);
        res.status(500).json({ message: "Something went wrong." });
    }
};

const verifyProvider = async (req, res) => {
    try {
        await prisma.user.update({
            where: { id: parseInt(req.params.id) },
            data:  { status: "active" }
        });
        res.status(200).json({ message: "Provider verified successfully." });
    } catch (error) {
        console.error("Verify provider error:", error.message);
        res.status(500).json({ message: "Something went wrong." });
    }
};

const suspendUser = async (req, res) => {
    try {
        const { reason = "Suspended by admin." } = req.body;

        await prisma.$transaction([
            prisma.user.update({
                where: { id: parseInt(req.params.id) },
                data:  { status: "suspended" }
            }),
            prisma.blacklist.create({
                data: {
                    userId:        parseInt(req.params.id),
                    reason,
                    blacklistedBy: req.user.id
                }
            })
        ]);

        res.status(200).json({ message: "User suspended." });
    } catch (error) {
        console.error("Suspend user error:", error.message);
        res.status(500).json({ message: "Something went wrong." });
    }
};

module.exports = { getStats, getAllProviders, getAllJobs, verifyProvider, suspendUser };