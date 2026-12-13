/**
 * providerRoutes.js — Panoply
 * Endpoints for fetching provider data on the customer dashboard.
 */

const express = require('express');
const router  = express.Router();
const { PrismaClient } = require('../generated/client');
const prisma  = new PrismaClient();
const { protect } = require('../middleware/authMiddleware');

/**
 * GET /providers/top-rated
 * Returns top-rated, available providers.
 * Optional query params:
 *   - category  (e.g. Electrical, Plumbing)
 *   - lat / lng (customer coords for distance calc)
 *   - limit     (default 10)
 */
router.get('/top-rated', protect, async (req, res) => {

    try {
        const { category, lat, lng, limit = 10 } = req.query;

        const where = {
            status: 'active',
            role: 'provider',
            ProviderProfile: {
                isAvailable: true,
                ...(category ? { category } : {})
            }
        };

        const users = await prisma.user.findMany({
            where,
            include: {
                ProviderProfile: true
            },
            orderBy: {
                ProviderProfile: {
                    averageRating: 'desc'
                }
            },
            take: parseInt(limit)
        });

        const providers = users.map(u => {
            const profile = u.ProviderProfile;

            // Basic distance calc if customer coords provided
            let distanceKm = null;
            if (lat && lng && profile?.latitude && profile?.longitude) {
                distanceKm = getDistanceKm(
                    parseFloat(lat), parseFloat(lng),
                    profile.latitude, profile.longitude
                );
            }

            return {
                id:            u.id,
                fullName:      u.fullName,
                trade:         profile?.category || null,
                averageRating: profile?.averageRating || 0,
                completedJobs: profile?.completedJobsCount || 0,
                isAvailable:   profile?.isAvailable ?? true,
                distanceKm:    distanceKm !== null ? parseFloat(distanceKm.toFixed(1)) : null
            };
        });

        // If coords provided, sort by distance instead of rating
        if (lat && lng) {
            providers.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
        }

        res.json({ providers });

    } catch (error) {
        console.error('GET /providers/top-rated error:', error);
        res.status(500).json({ message: 'Failed to fetch providers' });
    }
});

/**
 * GET /providers/:id
 * Returns a single provider's public profile.
 */
router.get('/:id', protect, async (req, res) => {
    try {
        const providerId = parseInt(req.params.id);

        const user = await prisma.user.findFirst({
            where: { id: providerId, role: 'provider' },
            include: { ProviderProfile: true }
        });

        if (!user) {
            return res.status(404).json({ message: 'Provider not found' });
        }

        const profile = user.ProviderProfile;

        res.json({
            provider: {
                id:            user.id,
                fullName:      user.fullName,
                trade:         profile?.category || null,
                bio:           profile?.bio || null,
                averageRating: profile?.averageRating || 0,
                completedJobs: profile?.completedJobsCount || 0,
                isAvailable:   profile?.isAvailable ?? true
            }
        });

    } catch (error) {
        console.error('GET /providers/:id error:', error);
        res.status(500).json({ message: 'Failed to fetch provider' });
    }
});

// Haversine formula — straight-line distance in km
function getDistanceKm(lat1, lon1, lat2, lon2) {
    const R    = 6371;
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a    =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function deg2rad(deg) { return deg * (Math.PI / 180); }

module.exports = router;