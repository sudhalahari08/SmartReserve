
const prisma = require("../lib/prisma");

// Get resources belonging to the logged-in user's department
async function getResources(req, res) {
    try {
        if (req.user.role !== "ADMIN" && !req.user.department) {
            return res.status(403).json({
                error: "Your account has no department assigned"
            });
        }

        const where = req.user.role === "ADMIN"
            ? {}
            : {
                department: {
                    equals: req.user.department,
                    mode: "insensitive"
                }
            };

        const resources = await prisma.resource.findMany({
            where,
            orderBy: {
                name: "asc"
            }
        });

        return res.json(resources);
    } catch (error) {
        console.error("Get resources error:", error);

        return res.status(500).json({
            error: "Failed to fetch resources"
        });
    }
}

// Get one resource with department authorization
async function getResourceById(req, res) {
    try {
        const { id } = req.params;

        if (req.user.role !== "ADMIN" && !req.user.department) {
            return res.status(403).json({
                error: "Your account has no department assigned"
            });
        }

        const where = {
            id,
            ...(req.user.role !== "ADMIN" && {
                department: {
                    equals: req.user.department,
                    mode: "insensitive"
                }
            })
        };

        const resource = await prisma.resource.findFirst({
            where
        });

        if (!resource) {
            return res.status(404).json({
                error: "Resource not found or access denied"
            });
        }

        return res.json(resource);
    } catch (error) {
        console.error("Get resource error:", error);

        return res.status(500).json({
            error: "Failed to fetch resource"
        });
    }
}

// Create a resource (Admin only)
async function createResource(req, res) {
    try {
        const {
            name,
            type,
            department,
            roomNo,
            capacity,
            location,
            features,
            projector,
            systemCount,
            cpu,
            ac,
            furniture,
            whiteboard,
            internet,
            soundSystem
        } = req.body;

        if (!name || !type || !department) {
            return res.status(400).json({
                error: "Name, type and department are required"
            });
        }

        const resource = await prisma.resource.create({
            data: {
                name,
                type,
                department: department.trim(),
                roomNo: roomNo ?? null,
                capacity: capacity ?? null,
                location: location ?? null,
                features: features || [],
                projector: projector ?? false,
                systemCount: systemCount ?? 0,
                cpu: cpu ?? null,
                ac: ac ?? false,
                furniture: furniture ?? null,
                whiteboard: whiteboard ?? false,
                internet: internet ?? false,
                soundSystem: soundSystem ?? false
            }
        });

        return res.status(201).json({
            message: "Resource created successfully",
            resource
        });
    } catch (error) {
        console.error("Create resource error:", error);

        return res.status(500).json({
            error: "Failed to create resource"
        });
    }
}

// Normalize text for matching
function normalize(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[_-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

// Match resource type aliases
function normalizeResourceType(value) {
    const type = normalize(value);

    const aliases = {
        "computer lab": "lab",
        "computer laboratory": "lab",
        "laboratory": "lab",
        "conference room": "conference room",
        "seminar hall": "seminar hall",
        "lecture hall": "lecture hall"
    };

    return aliases[type] || type;
}

// Map facility names to database fields
const facilityFields = {
    projector: "projector",
    ac: "ac",
    "air conditioning": "ac",
    whiteboard: "whiteboard",
    internet: "internet",
    "wifi": "internet",
    "wi fi": "internet",
    soundsystem: "soundSystem",
    "sound system": "soundSystem"
};

// Check whether a resource satisfies a required facility
function hasFacility(resource, facility) {
    const normalized = normalize(facility);
    const field = facilityFields[normalized];

    if (field) {
        return resource[field] === true;
    }

    const features = Array.isArray(resource.features)
        ? resource.features.map(normalize)
        : [];

    return features.includes(normalized);
}

// Build searchable resource information for preference matching
function getResourceSearchText(resource) {
    const values = [
        resource.name,
        resource.type,
        resource.department,
        resource.location,
        resource.roomNo,
        resource.cpu,
        resource.furniture,
        ...(Array.isArray(resource.features) ? resource.features : [])
    ];

    return normalize(values.filter(Boolean).join(" "));
}

// Calculate preference score
function calculatePreferenceScore(resource, preferences = []) {
    const resourceText = getResourceSearchText(resource);

    const matchedPreferences = [];
    const unmatchedPreferences = [];

    preferences.forEach(preference => {
        const normalizedPreference = normalize(preference);

        if (!normalizedPreference) {
            return;
        }

        if (resourceText.includes(normalizedPreference)) {
            matchedPreferences.push(preference);
            return;
        }

        const words = normalizedPreference
            .split(" ")
            .filter(word => word.length > 2);

        const matchingWords = words.filter(word =>
            resourceText.includes(word)
        );

        if (
            words.length > 0 &&
            matchingWords.length / words.length >= 0.6
        ) {
            matchedPreferences.push(preference);
        } else {
            unmatchedPreferences.push(preference);
        }
    });

    const score = preferences.length === 0
        ? 100
        : Math.round(
            (matchedPreferences.length / preferences.length) * 100
        );

    return {
        score,
        matchedPreferences,
        unmatchedPreferences
    };
}

// Match and rank resources using goal-aware requirements
async function matchResources(req, res) {
    try {
        const {
            resourceType,
            attendees,
            facilities = [],
            preferences = [],
            negotiableConstraints = []
        } = req.body;

        const department = req.user.department;
        const isAdmin = req.user.role === "ADMIN";

        if (!isAdmin && !department) {
            return res.status(403).json({
                error: "Your account has no department assigned"
            });
        }

        if (
            attendees !== undefined &&
            attendees !== null &&
            (!Number.isFinite(Number(attendees)) || Number(attendees) <= 0)
        ) {
            return res.status(400).json({
                error: "Attendees must be a positive number"
            });
        }

        if (resourceType !== undefined &&
            resourceType !== null &&
            typeof resourceType !== "string") {
            return res.status(400).json({
                error: "Resource type must be a string"
            });
        }

        if (
            !Array.isArray(facilities) ||
            !facilities.every(item => typeof item === "string")
        ) {
            return res.status(400).json({
                error: "Facilities must be an array of strings"
            });
        }

        if (
            !Array.isArray(preferences) ||
            !preferences.every(item => typeof item === "string")
        ) {
            return res.status(400).json({
                error: "Preferences must be an array of strings"
            });
        }

        if (
            !Array.isArray(negotiableConstraints) ||
            !negotiableConstraints.every(item => typeof item === "string")
        ) {
            return res.status(400).json({
                error: "Negotiable constraints must be an array of strings"
            });
        }

        const requestedType = normalizeResourceType(resourceType);

        // Apply non-negotiable department and capacity conditions first
        const where = {
            ...(isAdmin ? {} : {
                department: {
                    equals: department,
                    mode: "insensitive"
                }
            }),
            ...(attendees !== undefined && attendees !== null ? {
                capacity: {
                    gte: Number(attendees)
                }
            } : {})
        };

        const resources = await prisma.resource.findMany({
            where,
            orderBy: {
                name: "asc"
            }
        });

        // Apply resource type and compulsory facility requirements
        const matchingResources = resources.filter(resource => {
            const actualType = normalizeResourceType(resource.type);
            const resourceName = normalize(resource.name);

            const typeMatches = !requestedType ||
                actualType === requestedType ||
                resourceName.includes(requestedType);

            const facilitiesMatch = facilities.every(facility =>
                hasFacility(resource, facility)
            );

            return typeMatches && facilitiesMatch;
        });

        // Rank matching resources according to soft preferences
        const rankedResources = matchingResources.map(resource => {
            const preferenceResult = calculatePreferenceScore(
                resource,
                preferences
            );

            return {
                ...resource,
                matchScore: preferenceResult.score,
                matchedPreferences: preferenceResult.matchedPreferences,
                unmatchedPreferences: preferenceResult.unmatchedPreferences
            };
        });

        // Prefer higher preference scores; use smaller excess capacity as tie-breaker
        rankedResources.sort((a, b) => {
            if (b.matchScore !== a.matchScore) {
                return b.matchScore - a.matchScore;
            }

            if (attendees != null) {
                const excessA = Number(a.capacity || 0) - Number(attendees);
                const excessB = Number(b.capacity || 0) - Number(attendees);

                if (excessA !== excessB) {
                    return excessA - excessB;
                }
            }

            return a.name.localeCompare(b.name);
        });

        return res.json({
            success: true,
            count: rankedResources.length,
            matchingCriteria: {
                resourceType: resourceType || null,
                attendees: attendees ?? null,
                requiredFacilities: facilities,
                preferences,
                negotiableConstraints
            },
            resources: rankedResources
        });

    } catch (error) {
        console.error("Resource matching error:", error);

        return res.status(500).json({
            error: "Failed to match resources"
        });
    }
}

module.exports = {
    getResources,
    getResourceById,
    createResource,
    matchResources
};
