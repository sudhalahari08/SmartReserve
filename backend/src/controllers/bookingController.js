
const prisma = require("../lib/prisma");

const OPTIMIZER_URL = "http://127.0.0.1:8000/optimize";


function parseBookingDate(value) {
    const raw = String(value);

    // datetime-local values have no timezone.
    // Interpret them as India Standard Time.
    const localMatch = raw.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/
    );

    if (localMatch) {
        const [
            ,
            year,
            month,
            day,
            hour,
            minute,
            second = "00",
            millisecond = "000"
        ] = localMatch;

        return new Date(
            `${year}-${month}-${day}T${hour}:${minute}:${second}.${millisecond.padEnd(3, "0")}+05:30`
        );
    }

    return new Date(value);
}

function getISTParts(date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date);

    return Object.fromEntries(
        parts
            .filter(part => part.type !== "literal")
            .map(part => [part.type, Number(part.value)])
    );
}

function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value === undefined || value === null || value === "") return [];
    return [value];
}

function normalizeRequirements(value = {}) {
    const req = value && typeof value === "object" && !Array.isArray(value)
        ? value
        : {};

    return {
        goal: req.goal || "",
        purpose: req.purpose || "",
        success_criteria: asArray(req.successCriteria || req.success_criteria),
        resource_type: req.resourceType || req.resource_type || null,
        required_features: asArray(
            req.facilities || req.requiredFeatures || req.required_features
        ),
        hard_constraints: asArray(
            req.hardConstraints || req.hard_constraints
        ),
        negotiable_constraints: asArray(
            req.negotiableConstraints || req.negotiable_constraints
        ),
        preferences: asArray(req.preferences)
    };
}

function getUrgency(start) {
    const hours = (start.getTime() - Date.now()) / 3600000;

    if (hours <= 2) return 5;
    if (hours <= 6) return 4;
    if (hours <= 24) return 3;
    if (hours <= 72) return 2;
    return 1;
}

function serializeAlternative(item) {
    return {
        resource_id: item.resource_id,
        resource_name: item.resource_name,
        start: item.start,
        end: item.end,
        suitability: item.suitability ?? item.suitability_score ?? null,
        relaxed_constraints: item.relaxed_constraints || [],
        reason: item.reason || ""
    };
}


function normalizeFacility(value) {
    return String(value || "").toLowerCase().replace(/[_-]/g, " ").trim();
}
function isFacilityConstraint(constraint) {
    const aliases = [
        "projector", "ac", "air conditioning", "air conditioned",
        "whiteboard", "white board", "internet", "wifi", "wi fi",
        "sound system", "audio system", "speakers",
        "computer", "computers", "desktop", "pc",
        "microphone", "mic", "smart board", "interactive board"
    ];

    const raw = typeof constraint === "object"
        ? constraint.facility || constraint.feature || constraint.name ||
          constraint.value || constraint.constraint || constraint.description
        : constraint;

    const name = normalizeFacility(raw);

    return aliases.includes(name);
}
function resourceHasFacility(resource, requested) {
    const aliases = {
        projector: ["projector"],
        ac: ["ac", "air conditioning", "air conditioned"],
        whiteboard: ["whiteboard", "white board"],
        internet: ["internet", "wifi", "wi fi"],
        "sound system": ["sound system", "audio system", "speakers"],
        computer: ["computer", "computers", "desktop", "pc"],
        microphone: ["microphone", "mic"],
        "smart board": ["smart board", "interactive board"]
    };
    const raw = typeof requested === "object"
        ? requested.facility || requested.feature || requested.name ||
          requested.value || requested.constraint || requested.description
        : requested;
    const name = normalizeFacility(raw);
    const features = Array.isArray(resource.features)
        ? resource.features.map(normalizeFacility)
        : typeof resource.features === "string"
            ? resource.features.split(/[,;]/).map(normalizeFacility)
            : resource.features && typeof resource.features === "object"
                ? Object.entries(resource.features)
                    .filter(([, enabled]) => enabled === true)
                    .map(([name]) => normalizeFacility(name))
                : [];
    const fields = {
        projector: resource.projector, ac: resource.ac,
        whiteboard: resource.whiteboard, internet: resource.internet,
        "sound system": resource.soundSystem, computer: resource.computers,
        microphone: resource.microphone, "smart board": resource.smartBoard
    };
    for (const [facility, names] of Object.entries(aliases)) {
        if (name === facility || names.includes(name) || names.some(alias => name.includes(alias))) {
            return fields[facility] === true || features.some(item => names.includes(item));
        }
    }
    return features.includes(name);
}

async function createBooking(req, res) {
    try {
        const userId = req.user.userId;
        const userRole = req.user.role;
        const userDepartment = req.user.department;

        const {
            resourceId,
            startTime,
            endTime,
            attendees,
            purpose,
            importance,
            goalRequirements
        } = req.body;

        if (
            !resourceId ||
            !startTime ||
            !endTime ||
            attendees === undefined ||
            attendees === null ||
            !purpose ||
            !String(purpose).trim()
        ) {
            return res.status(400).json({
                error: "Resource, start time, end time, attendees and purpose are required."
            });
        }
        const start = parseBookingDate(startTime);
        const end = parseBookingDate(endTime);
        const attendeeCount = Number(attendees);


        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
            return res.status(400).json({
                error: "Invalid date or time."
            });
        }

        if (start >= end) {
            return res.status(400).json({
                error: "End time must be after start time."
            });
        }

const isPlacement = /placement/i.test(String(purpose));

if (!isPlacement) {
    const startIST = getISTParts(start);
    const endIST = getISTParts(end);

    const sameDay =
        startIST.year === endIST.year &&
        startIST.month === endIST.month &&
        startIST.day === endIST.day;

    const startMinutes = startIST.hour * 60 + startIST.minute;
    const endMinutes = endIST.hour * 60 + endIST.minute;

    if (
        !sameDay ||
        startMinutes < 9 * 60 ||
        endMinutes > 18 * 60
    ) {
        return res.status(400).json({
            error: "Bookings for non-placement activities are allowed only between 9:00 AM and 6:00 PM on the same day. For placement activities, include the word 'placement' in the purpose."
        });
    }
}

        if (!Number.isInteger(attendeeCount) || attendeeCount <= 0) {
            return res.status(400).json({
                error: "Attendees must be a positive whole number."
            });
        }

        const resource = await prisma.resource.findUnique({
            where: { id: resourceId }
        });

        if (!resource) {
            return res.status(404).json({
                error: "Resource not found."
            });
        }

        const normalizedGoalRequirements = normalizeRequirements(goalRequirements);
        if (
            normalizedGoalRequirements.resource_type &&
            normalizeFacility(resource.type) !== normalizeFacility(normalizedGoalRequirements.resource_type)
        ) {
            return res.status(400).json({
                error: "The selected resource does not match the required resource type."
            });
        }

        const facilityConstraints = normalizedGoalRequirements.hard_constraints
    .filter(isFacilityConstraint);

        const unsatisfiedHardConstraints = facilityConstraints
    .filter(constraint => !resourceHasFacility(resource, constraint));
        if (unsatisfiedHardConstraints.length > 0) {
            return res.status(400).json({
                error: "The selected resource does not satisfy all mandatory requirements.",
                unsatisfiedHardConstraints
            });
        }

        if (userRole !== "ADMIN") {
            if (!userDepartment) {
                return res.status(403).json({
                    error: "Your account has no department assigned."
                });
            }

            if (
                !resource.department ||
                resource.department.trim().toUpperCase() !==
                userDepartment.trim().toUpperCase()
            ) {
                return res.status(403).json({
                    error: "You can only book resources belonging to your department."
                });
            }
        }

        if (
            resource.capacity !== null &&
            resource.capacity !== undefined &&
            attendeeCount > resource.capacity
        ) {
            return res.status(400).json({
                error: `This resource has a capacity of ${resource.capacity}, but ${attendeeCount} attendees were requested.`,
                resourceCapacity: resource.capacity
            });
        }

        const conflictingBooking = await prisma.booking.findFirst({
            where: {
                resourceId,
                status: {
                    notIn: ["REJECTED", "CANCELLED"]
                },
                startTime: { lt: end },
                endTime: { gt: start }
            },
            orderBy: {
                startTime: "asc"
            }
        });

        if (conflictingBooking) {
            const requirements = normalizeRequirements(goalRequirements);

            const allResources = await prisma.resource.findMany({
                where: userRole === "ADMIN"
                    ? {}
                    : {
                        department: {
                            equals: userDepartment,
                            mode: "insensitive"
                        }
                    },
                orderBy: { name: "asc" }
            });

            const resourceIds = allResources.map(item => item.id);

            const existingBookings = resourceIds.length
                ? await prisma.booking.findMany({
                    where: {
                        resourceId: { in: resourceIds },
                        status: {
                            notIn: ["REJECTED", "CANCELLED"]
                        }
                    },
                    select: {
                        resourceId: true,
                        startTime: true,
                        endTime: true
                    }
                })
                : [];

            const optimizerResources = allResources.map(item => ({
                id: item.id,
                name: item.name,
                type: item.type,
                capacity: item.capacity,
                features: item.features,
                projector: item.projector === true,
                ac: item.ac === true,
                whiteboard: item.whiteboard === true,
                internet: item.internet === true,
                soundSystem: item.soundSystem === true,
                computers: item.computers === true,
                microphone: item.microphone === true,
                smartBoard: item.smartBoard === true,
                department: item.department,
                blocked_intervals: existingBookings
                    .filter(booking => booking.resourceId === item.id)
                    .map(booking => ({
                        start: booking.startTime.toISOString(),
                        end: booking.endTime.toISOString()
                    }))
            }));

            const bookingRequest = {
                id: "NEW_REQUEST",
                attendees: attendeeCount,
                required_type: requirements.resource_type || null,
                required_features: requirements.required_features,
                hard_constraints: requirements.hard_constraints,
                negotiable_constraints: requirements.negotiable_constraints,
                preferences: requirements.preferences,
                goal: requirements.goal,
                purpose: requirements.purpose || purpose,
                success_criteria: requirements.success_criteria,
                importance: importance || "MEDIUM",
                urgency: getUrgency(start),
                preferred_start: start.toISOString(),
                preferred_end: end.toISOString(),
                candidate_times: [{
                    start: start.toISOString(),
                    end: end.toISOString()
                }]
            };

            try {
                const optimizerResponse = await fetch(OPTIMIZER_URL, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        resources: optimizerResources,
                        requests: [bookingRequest]
                    })
                });

                const optimizationResult = await optimizerResponse.json();

                if (!optimizerResponse.ok) {
                    console.error("Optimizer error:", optimizationResult);

                    return res.status(409).json({
                        error: "Resource is already booked during this time. Alternative optimization could not be completed.",
                        conflict: {
                            bookingId: conflictingBooking.id,
                            startTime: conflictingBooking.startTime,
                            endTime: conflictingBooking.endTime
                        },
                        alternatives: {}
                    });
                }

                console.log(
                    "GOAL PROGRAMMING RESULT:",
                    JSON.stringify(optimizationResult, null, 2)
                );

                const rawAlternatives =
                    optimizationResult.alternatives?.NEW_REQUEST || [];

                const recommendedAlternatives = rawAlternatives
                    .filter(item => item.resource_id !== resourceId)
                    .map(serializeAlternative);

                return res.status(409).json({
                    error: "Resource is already booked during this time.",
                    conflict: {
                        bookingId: conflictingBooking.id,
                        startTime: conflictingBooking.startTime,
                        endTime: conflictingBooking.endTime
                    },
                    alternatives: {
                        NEW_REQUEST: recommendedAlternatives
                    },
                    optimizationStatus: optimizationResult.status,
                    goalValues: optimizationResult.goal_values || {}
                });

            } catch (optimizerError) {
                console.error("Optimizer connection error:", optimizerError);

                return res.status(409).json({
                    error: "Resource is already booked. The optimizer service is unavailable.",
                    conflict: {
                        bookingId: conflictingBooking.id,
                        startTime: conflictingBooking.startTime,
                        endTime: conflictingBooking.endTime
                    },
                    alternatives: {}
                });
            }
        }

        const booking = await prisma.$transaction(async tx => {
            const newBooking = await tx.booking.create({
                data: {
                    resourceId,
                    userId,
                    startTime: start,
                    endTime: end,
                    attendees: attendeeCount,
                    purpose: String(purpose).trim(),
                    importance: importance || "MEDIUM"
                },
                include: {
                    resource: true
                }
            });

            const admins = await tx.user.findMany({
                where: { role: "ADMIN" },
                select: { id: true }
            });

            if (admins.length > 0) {
                await tx.notification.createMany({
                    data: admins.map(admin => ({
                        userId: admin.id,
                        bookingId: newBooking.id,
                        message: `A new booking request has been submitted for ${newBooking.resource.name}.`,
                        type: "BOOKING_REQUEST"
                    }))
                });
            }

            return newBooking;
        });

        return res.status(201).json({
            message: "Booking created successfully.",
            booking
        });

    } catch (error) {
        console.error("Create booking error:", error);

        return res.status(500).json({
            error: "Failed to create booking."
        });
    }
}

async function getMyBookings(req, res) {
    try {
        const bookings = await prisma.booking.findMany({
            where: {
                userId: req.user.userId
            },
            include: {
                resource: true
            },
            orderBy: {
                startTime: "desc"
            }
        });

        return res.json(bookings);

    } catch (error) {
        console.error("Get bookings error:", error);

        return res.status(500).json({
            error: "Failed to fetch bookings."
        });
    }
}
const getDepartmentBookings = async (req, res) => {
    try {
        if (req.user.role !== "FACULTY") {
            return res.status(403).json({
                error: "Only faculty members can access department bookings"
            });
        }

        const department = req.user.department;

        if (!department) {
            return res.status(400).json({
                error: "Faculty department is not configured"
            });
        }

        const bookings = await prisma.booking.findMany({
            where: {
                resource: {
                    department: {
                        equals: department,
                        mode: "insensitive"
                    }
                }
            },
            include: {
                resource: true,
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        role: true,
                        department: true
                    }
                },
                approval: true
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        return res.status(200).json(bookings);
    } catch (error) {
        console.error("Get department bookings error:", error);

        return res.status(500).json({
            error: "Failed to fetch department bookings"
        });
    }
};

async function getBookingById(req, res) {
    try {
        const booking = await prisma.booking.findFirst({
            where: {
                id: req.params.id,
                userId: req.user.userId
            },
            include: {
                resource: true
            }
        });

        if (!booking) {
            return res.status(404).json({
                error: "Booking not found."
            });
        }

        return res.json(booking);

    } catch (error) {
        console.error("Get booking error:", error);

        return res.status(500).json({
            error: "Failed to fetch booking."
        });
    }
}

module.exports = {
    createBooking,
    getMyBookings,
    getDepartmentBookings,
    getBookingById
};
