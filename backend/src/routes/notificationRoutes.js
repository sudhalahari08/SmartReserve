const express = require("express");

const {
    getMyNotifications,
    markAsRead,
    markAllAsRead
} = require("../controllers/notificationController");

const verifyToken = require("../middleware/authMiddleware");

const router = express.Router();

router.use(verifyToken);

router.get("/", getMyNotifications);
router.patch("/read-all", markAllAsRead);
router.patch("/:id/read", markAsRead);

module.exports = router;