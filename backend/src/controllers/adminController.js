
const prisma = require("../lib/prisma");

// Get all pending bookings
async function getPendingBookings(req, res) {
    try {
        const bookings = await prisma.booking.findMany({
            where: {
                status: "PENDING"
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        role: true,
                        department: true
                    }
                },
                resource: true
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        return res.json(bookings);

    } catch (error) {
        console.error("Get pending bookings error:", error);

        return res.status(500).json({
            error: "Failed to fetch pending bookings"
        });
    }
}

// Approve a booking
async function approveBooking(req, res) {
    try {
        const { id } = req.params;
        const { comment } = req.body;
        const adminId = req.user.userId;

        if (comment !== undefined && typeof comment !== "string") {
            return res.status(400).json({
                error: "Comment must be a string"
            });
        }

        const result = await prisma.$transaction(async (tx) => {

            const booking = await tx.booking.findUnique({
                where: { id },
                include: {
                    user: true,
                    resource: true
                }
            });

            if (!booking) {
                return {
                    status: 404,
                    error: "Booking not found"
                };
            }

            // Handle an already processed booking
            if (booking.status !== "PENDING") {

                await tx.notification.updateMany({
                    where: {
                        bookingId: id,
                        type: "BOOKING_REQUEST"
                    },
                    data: {
                        type: "BOOKING_PROCESSED",
                        read: true,
                        message: `Booking request for ${booking.resource.name} has already been ${booking.status.toLowerCase()}.`
                    }
                });

                return {
                    status: 409,
                    error: `This booking has already been ${booking.status.toLowerCase()}.`
                };
            }

            const existingApproval = await tx.approval.findUnique({
                where: {
                    bookingId: id
                }
            });

            if (existingApproval) {
                return {
                    status: 409,
                    error: "An approval decision already exists"
                };
            }

            // Recheck resource availability
            const conflict = await tx.booking.findFirst({
                where: {
                    id: {
                        not: id
                    },
                    resourceId: booking.resourceId,
                    status: {
                        notIn: ["REJECTED", "CANCELLED"]
                    },
                    startTime: {
                        lt: booking.endTime
                    },
                    endTime: {
                        gt: booking.startTime
                    }
                }
            });

            if (conflict) {
                return {
                    status: 409,
                    error: "This resource has another booking during the requested time. Approval is not possible."
                };
            }

            const updated = await tx.booking.updateMany({
                where: {
                    id,
                    status: "PENDING"
                },
                data: {
                    status: "APPROVED"
                }
            });

            if (updated.count === 0) {
                return {
                    status: 409,
                    error: "Booking status has already changed"
                };
            }

            await tx.approval.create({
                data: {
                    bookingId: id,
                    approvedById: adminId,
                    decision: "APPROVED",
                    comment: comment?.trim() || null
                }
            });

            // Notify the requester
            await tx.notification.create({
                data: {
                    userId: booking.userId,
                    bookingId: id,
                    message: `Your booking for ${booking.resource.name} has been approved.`,
                    type: "BOOKING_APPROVED"
                }
            });

            // Update the original Admin notification
            await tx.notification.updateMany({
                where: {
                    bookingId: id,
                    type: "BOOKING_REQUEST"
                },
                data: {
                    type: "BOOKING_PROCESSED",
                    read: true,
                    message: `Booking request for ${booking.resource.name} has been approved.`
                }
            });

            const updatedBooking = await tx.booking.findUnique({
                where: { id },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            role: true
                        }
                    },
                    resource: true,
                    approval: true
                }
            });

            return {
                booking: updatedBooking
            };
        });

        if (result.error) {
            return res.status(result.status).json({
                error: result.error
            });
        }

        return res.json({
            message: "Booking approved successfully",
            booking: result.booking
        });

    } catch (error) {
        console.error("Approve booking error:", error);

        return res.status(500).json({
            error: "Failed to approve booking"
        });
    }
}

// Reject a booking
async function rejectBooking(req, res) {
    try {
        const { id } = req.params;
        const { comment } = req.body;
        const adminId = req.user.userId;

        if (comment !== undefined && typeof comment !== "string") {
            return res.status(400).json({
                error: "Comment must be a string"
            });
        }

        const result = await prisma.$transaction(async (tx) => {

            const booking = await tx.booking.findUnique({
                where: { id },
                include: {
                    user: true,
                    resource: true
                }
            });

            if (!booking) {
                return {
                    status: 404,
                    error: "Booking not found"
                };
            }

            // Handle an already processed booking
            if (booking.status !== "PENDING") {

                await tx.notification.updateMany({
                    where: {
                        bookingId: id,
                        type: "BOOKING_REQUEST"
                    },
                    data: {
                        type: "BOOKING_PROCESSED",
                        read: true,
                        message: `Booking request for ${booking.resource.name} has already been ${booking.status.toLowerCase()}.`
                    }
                });

                return {
                    status: 409,
                    error: `This booking has already been ${booking.status.toLowerCase()}.`
                };
            }

            const existingApproval = await tx.approval.findUnique({
                where: {
                    bookingId: id
                }
            });

            if (existingApproval) {
                return {
                    status: 409,
                    error: "An approval decision already exists"
                };
            }

            const updated = await tx.booking.updateMany({
                where: {
                    id,
                    status: "PENDING"
                },
                data: {
                    status: "REJECTED"
                }
            });

            if (updated.count === 0) {
                return {
                    status: 409,
                    error: "Booking status has already changed"
                };
            }

            await tx.approval.create({
                data: {
                    bookingId: id,
                    approvedById: adminId,
                    decision: "REJECTED",
                    comment: comment?.trim() || null
                }
            });

            // Notify the requester
            await tx.notification.create({
                data: {
                    userId: booking.userId,
                    bookingId: id,
                    message: `Your booking for ${booking.resource.name} has been rejected.${comment?.trim() ? ` Reason: ${comment.trim()}` : ""}`,
                    type: "BOOKING_REJECTED"
                }
            });

            // Update the original Admin notification
            await tx.notification.updateMany({
                where: {
                    bookingId: id,
                    type: "BOOKING_REQUEST"
                },
                data: {
                    type: "BOOKING_PROCESSED",
                    read: true,
                    message: `Booking request for ${booking.resource.name} has been rejected.`
                }
            });

            const updatedBooking = await tx.booking.findUnique({
                where: { id },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            role: true
                        }
                    },
                    resource: true,
                    approval: true
                }
            });

            return {
                booking: updatedBooking
            };
        });

        if (result.error) {
            return res.status(result.status).json({
                error: result.error
            });
        }

        return res.json({
            message: "Booking rejected successfully",
            booking: result.booking
        });

    } catch (error) {
        console.error("Reject booking error:", error);

        return res.status(500).json({
            error: "Failed to reject booking"
        });
    }
}

module.exports = {
    getPendingBookings,
    approveBooking,
    rejectBooking
};
