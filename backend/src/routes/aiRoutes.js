
const express = require("express");
const verifyToken = require("../middleware/authMiddleware");
const { understandBookingRequest } = require("../controllers/aiController");

const router = express.Router();

router.use(verifyToken);

router.post("/understand", understandBookingRequest);

module.exports = router;
