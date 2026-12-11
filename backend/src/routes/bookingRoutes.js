
const express = require("express");

const bookingController = require("../controllers/bookingController");
const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

if (typeof bookingController.createBooking !== "function") {
    throw new Error("createBooking is not exported correctly from bookingController.js");
}

if (typeof bookingController.getMyBookings !== "function") {
    throw new Error("getMyBookings is not exported correctly from bookingController.js");
}

if (typeof bookingController.getDepartmentBookings !== "function") {
    throw new Error("getDepartmentBookings is not exported correctly from bookingController.js");
}

if (typeof bookingController.getBookingById !== "function") {
    throw new Error("getBookingById is not exported correctly from bookingController.js");
}

if (typeof verifyToken !== "function") {
    throw new Error("verifyToken is not exported correctly from authMiddleware.js");
}

router.use(verifyToken);

router.post("/", bookingController.createBooking);

router.get("/my", bookingController.getMyBookings);

router.get("/department", bookingController.getDepartmentBookings);

router.get("/:id", bookingController.getBookingById);

router.get("/department", bookingController.getDepartmentBookings);

module.exports = router;
