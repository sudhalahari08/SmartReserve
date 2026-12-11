
const express = require("express");

const {
    getPendingBookings,
    approveBooking,
    rejectBooking
} = require("../controllers/adminController");

const verifyToken = require("../middleware/authMiddleware");
const verifyAdmin = require("../middleware/adminMiddleware");

const router = express.Router();

// All admin routes require authentication and ADMIN role
router.use(verifyToken);
router.use(verifyAdmin);

// Get pending bookings
router.get("/pending-bookings", getPendingBookings);

// Approve a booking
router.patch("/bookings/:id/approve", approveBooking);

// Reject a booking
router.patch("/bookings/:id/reject", rejectBooking);

module.exports = router;
