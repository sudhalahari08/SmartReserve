const prisma = require("../lib/prisma");

// Get all resources
async function getResources(req, res) {
    try {
        const resources = await prisma.resource.findMany({
            orderBy: {
                name: "asc"
            }
        });

        res.json(resources);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Failed to fetch resources"
        });
    }
}

// Get one resource
async function getResourceById(req, res) {
    try {
        const { id } = req.params;

        const resource = await prisma.resource.findUnique({
            where: {
                id: id
            }
        });

        if (!resource) {
            return res.status(404).json({
                error: "Resource not found"
            });
        }

        res.json(resource);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Failed to fetch resource"
        });
    }
}

// Create a resource
async function createResource(req, res) {
    try {
        const {
            name,
            type,
            capacity,
            location,
            features
        } = req.body;

        if (!name || !type) {
            return res.status(400).json({
                error: "Name and type are required"
            });
        }

        const resource = await prisma.resource.create({
            data: {
                name,
                type,
                capacity: capacity ?? null,
                location: location ?? null,
                features: features || []
            }
        });

        res.status(201).json(resource);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Failed to create resource"
        });
    }
}

module.exports = {
    getResources,
    getResourceById,
    createResource
};