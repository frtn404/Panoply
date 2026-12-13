const express = require("express");
const router  = express.Router();
const { protect, restrictTo } = require("../middleware/authMiddleware");
const {
    getStats,
    getAllProviders,
    getAllJobs,
    verifyProvider,
    suspendUser
} = require("../controllers/adminController");

router.use(protect, restrictTo("admin"));

router.get("/stats",              getStats);
router.get("/providers",          getAllProviders);
router.get("/providers/pending",  getAllProviders); // same fn, filtered by query
router.get("/jobs",               getAllJobs);
router.patch("/providers/:id/verify", verifyProvider);
router.patch("/users/:id/suspend",    suspendUser);

module.exports = router;