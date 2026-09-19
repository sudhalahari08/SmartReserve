const express = require("express");

const {
    getResources,
    getResourceById,
    createResource
} = require("../controllers/resourceController");

const router = express.Router();

router.get("/", getResources);

router.get("/:id", getResourceById);

router.post("/", createResource);

module.exports = router;