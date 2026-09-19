const prisma = require("../lib/prisma");
const OPTIMIZER_URL = "http://127.0.0.1:8000/optimize";
// Create a booking
async function createBooking(req, res) {
    try {
        const userId = req.user.userId;

        const {
            resourceId,
            startTime,
            endTime,
            attendees,
            purpose,
            importance
        } = req.body;

        // Basic validation
        if (
            !resourceId ||
            !startTime ||
            !endTime ||
            !attendees ||
            !purpose
        ) {
            return res.status(400).json({
                error: "Resource, start time, end time, attendees and purpose are required"
            });
        }

        const start = new Date(startTime);
        const end = new Date(endTime);

        if (
            isNaN(start.getTime()) ||
            isNaN(end.getTime())
        ) {
            return res.status(400).json({
                error: "Invalid date or time"
            });
        }

        if (start >= end) {
            return res.status(400).json({
                error: "End time must be after start time"
            });
        }

        if (attendees <= 0) {
            return res.status(400).json({
                error: "Attendees must be greater than 0"
            });
        }

        // Find resource
        const resource = await prisma.resource.findUnique({
            where: {
                id: resourceId
            }
        });

        if (!resource) {
            return res.status(404).json({
                error: "Resource not found"
            });
        }

        // Capacity check
        if (
            resource.capacity !== null &&
            attendees > resource.capacity
        ) {
            return res.status(400).json({
                error: `This resource has a capacity of ${resource.capacity}, but ${attendees} attendees were requested.`,
                resourceCapacity: resource.capacity
            });
        }

        // Check overlapping bookings
                // -------------------------------------------------
        // Check whether selected resource has a conflict
        // -------------------------------------------------

        const conflictingBooking =
            await prisma.booking.findFirst({
                where: {
                    resourceId: resourceId,

                    status: {
                        notIn: [
                            "REJECTED",
                            "CANCELLED"
                        ]
                    },

                    startTime: {
                        lt: end
                    },

                    endTime: {
                        gt: start
                    }
                },

                orderBy: {
                    startTime: "asc"
                }
            });

        // -------------------------------------------------
        // If selected resource is occupied,
        // ask Goal Programming optimizer for alternatives
        // -------------------------------------------------

        if (conflictingBooking) {

            // Get all campus resources
            const allResources =
                await prisma.resource.findMany({
                    orderBy: {
                        name: "asc"
                    }
                });

            // Get all active bookings
            const existingBookings =
                await prisma.booking.findMany({
                    where: {
                        status: {
                            notIn: [
                                "REJECTED",
                                "CANCELLED"
                            ]
                        }
                    }
                });

            // Prepare resources for optimizer
            const optimizerResources =
                allResources.map((item) => {

                    const blockedIntervals =
                        existingBookings
                            .filter(
                                (booking) =>
                                    booking.resourceId === item.id
                            )
                            .map((booking) => ({
                                start:
                                    booking.startTime.toISOString(),

                                end:
                                    booking.endTime.toISOString()
                            }));

                    return {
                        id: item.id,
                        name: item.name,
                        type: item.type,
                        capacity: item.capacity,
                        features: item.features,
                        blocked_intervals:
                            blockedIntervals
                    };
                });

            // -------------------------------------------------
            // Calculate urgency
            // -------------------------------------------------

            const now = new Date();

            const hoursUntilBooking =
                (start.getTime() - now.getTime()) /
                (1000 * 60 * 60);

            let urgency = 1;

            if (hoursUntilBooking <= 2) {
                urgency = 5;
            } else if (hoursUntilBooking <= 6) {
                urgency = 4;
            } else if (hoursUntilBooking <= 24) {
                urgency = 3;
            } else if (hoursUntilBooking <= 72) {
                urgency = 2;
            }

            // Use selected resource's characteristics
            // as the user's requested resource profile.
            const bookingRequest = {
                id: "NEW_REQUEST",
                attendees: Number(attendees),
                required_type: resource.type,
                required_features: resource.features,
                importance: importance || "MEDIUM",
                urgency: urgency,

                preferred_start:
                    start.toISOString(),

                preferred_end:
                    end.toISOString(),

                candidate_times: [
                    {
                        start:
                            start.toISOString(),

                        end:
                            end.toISOString()
                    }
                ]
            };

            try {

                const optimizerResponse =
                    await fetch(
                        OPTIMIZER_URL,
                        {
                            method: "POST",

                            headers: {
                                "Content-Type":
                                    "application/json"
                            },

                            body: JSON.stringify({
                                resources:
                                    optimizerResources,

                                requests: [
                                    bookingRequest
                                ]
                            })
                        }
                    );

                if (!optimizerResponse.ok) {

                    console.error(
                        "Optimizer returned an error"
                    );

                    return res.status(409).json({
                        error:
                            "Resource is already booked during this time.",

                        conflict: {
                            bookingId:
                                conflictingBooking.id,

                            startTime:
                                conflictingBooking.startTime,

                            endTime:
                                conflictingBooking.endTime
                        }
                    });
                }

                const optimizationResult =
    await optimizerResponse.json();

console.log(
    "GOAL PROGRAMMING RESULT:",
    JSON.stringify(optimizationResult, null, 2)
);

// The optimizer may successfully assign the request
// to another resource. In that case, its result appears
// under "assignments", not "alternatives".
const recommendedAlternatives =
    (optimizationResult.assignments || [])
        .filter(
            (assignment) =>
                assignment.resource_id !== resourceId
        )
        .map((assignment) => ({
            resource_id:
                assignment.resource_id,

            resource_name:
                assignment.resource_name,

            start:
                assignment.start,

            end:
                assignment.end
        }));

return res.status(409).json({
    error:
        "Resource is already booked during this time.",

    conflict: {
        bookingId:
            conflictingBooking.id,

        startTime:
            conflictingBooking.startTime,

        endTime:
            conflictingBooking.endTime
    },

    alternatives: {
        NEW_REQUEST:
            recommendedAlternatives
    },

    optimizationStatus:
        optimizationResult.status,

    goalValues:
        optimizationResult.goal_values || {}
});

            } catch (optimizerError) {

                console.error(
                    "Optimizer connection error:",
                    optimizerError
                );

                return res.status(409).json({
                    error:
                        "Resource is already booked during this time.",

                    conflict: {
                        bookingId:
                            conflictingBooking.id,

                        startTime:
                            conflictingBooking.startTime,

                        endTime:
                            conflictingBooking.endTime
                    },

                    alternatives: {}
                });
            }
        }

        if (conflictingBooking) {
            return res.status(409).json({
                error: "Resource is already booked during this time.",
                conflict: {
                    bookingId: conflictingBooking.id,
                    startTime: conflictingBooking.startTime,
                    endTime: conflictingBooking.endTime
                }
            });
        }

        // Create booking
        const booking = await prisma.booking.create({
            data: {
                resourceId,
                userId,
                startTime: start,
                endTime: end,
                attendees: Number(attendees),
                purpose,
                importance: importance || "MEDIUM"
            },

            include: {
                resource: true
            }
        });

        res.status(201).json({
            message: "Booking created successfully",
            booking
        });

    } catch (error) {
        console.error("Create booking error:", error);

        res.status(500).json({
            error: "Failed to create booking"
        });
    }
}


// Get current user's bookings
async function getMyBookings(req, res) {
    try {
        const userId = req.user.userId;

        const bookings = await prisma.booking.findMany({
            where: {
                userId
            },

            include: {
                resource: true
            },

            orderBy: {
                startTime: "desc"
            }
        });

        res.json(bookings);

    } catch (error) {
        console.error("Get bookings error:", error);

        res.status(500).json({
            error: "Failed to fetch bookings"
        });
    }
}


// Get one booking
async function getBookingById(req, res) {
    try {
        const userId = req.user.userId;
        const { id } = req.params;

        const booking = await prisma.booking.findFirst({
            where: {
                id,
                userId
            },

            include: {
                resource: true
            }
        });

        if (!booking) {
            return res.status(404).json({
                error: "Booking not found"
            });
        }

        res.json(booking);

    } catch (error) {
        console.error("Get booking error:", error);

        res.status(500).json({
            error: "Failed to fetch booking"
        });
    }
}


module.exports = {
    createBooking,
    getMyBookings,
    getBookingById
};