
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const prisma = require("./lib/prisma");

const authRoutes = require("./routes/authRoutes");
const testRoutes = require("./routes/testRoutes");
const resourceRoutes = require("./routes/resourceRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const adminRoutes = require("./routes/adminRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const aiRoutes = require("./routes/aiRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api", testRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/ai", aiRoutes);

app.get("/api/health", async (req, res) => {
    try {
        const userCount = await prisma.user.count();

        res.status(200).json({
            status: "ok",
            database: "connected",
            userCount
        });
    } catch (error) {
        console.error("Health check error:", error);

        res.status(500).json({
            status: "error",
            database: "disconnected",
            message: error.message
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

process.on("unhandledRejection", (error) => {
    console.error("Unhandled Promise Rejection:", error);
});
