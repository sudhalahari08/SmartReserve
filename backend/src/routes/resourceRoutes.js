
const express = require("express");

const {
    getResources,
    getResourceById,
    createResource,
    matchResources
} = require("../controllers/resourceController");

const verifyToken = require("../middleware/authMiddleware");
const verifyAdmin = require("../middleware/adminMiddleware");

const router = express.Router();

router.use(verifyToken);

router.get("/", getResources);

// AI-based resource matching
router.post("/match", matchResources);

router.get("/:id", getResourceById);

router.post("/", verifyAdmin, createResource);

module.exports = router;
