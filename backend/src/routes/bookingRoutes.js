const express = require("express");

const {
    createBooking,
    getMyBookings,
    getBookingById
} = require("../controllers/bookingController");

const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

// All booking routes require login
router.use(verifyToken);

// Create booking
router.post("/", createBooking);

// Get current user's bookings
router.get("/my", getMyBookings);

// Get one of current user's bookings
router.get("/:id", getBookingById);

module.exports = router;