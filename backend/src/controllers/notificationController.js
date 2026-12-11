const prisma = require("../lib/prisma");

const getMyNotifications = async (req, res) => {
    try {
        const notifications = await prisma.notification.findMany({
            where: {
                userId: req.user.userId
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        res.status(200).json(notifications);
    } catch (error) {
        console.error("Get notifications error:", error);
        res.status(500).json({ error: "Failed to fetch notifications" });
    }
};

const markAsRead = async (req, res) => {
    try {
        const notification = await prisma.notification.findFirst({
            where: {
                id: req.params.id,
                userId: req.user.userId
            }
        });

        if (!notification) {
            return res.status(404).json({
                error: "Notification not found"
            });
        }

        const updatedNotification = await prisma.notification.update({
            where: {
                id: notification.id
            },
            data: {
                read: true
            }
        });

        res.status(200).json({
            message: "Notification marked as read",
            notification: updatedNotification
        });
    } catch (error) {
        console.error("Mark notification error:", error);
        res.status(500).json({ error: "Failed to update notification" });
    }
};

const markAllAsRead = async (req, res) => {
    try {
        await prisma.notification.updateMany({
            where: {
                userId: req.user.userId,
                read: false
            },
            data: {
                read: true
            }
        });

        res.status(200).json({
            message: "All notifications marked as read"
        });
    } catch (error) {
        console.error("Mark all notifications error:", error);
        res.status(500).json({ error: "Failed to update notifications" });
    }
};

module.exports = {
    getMyNotifications,
    markAsRead,
    markAllAsRead
};