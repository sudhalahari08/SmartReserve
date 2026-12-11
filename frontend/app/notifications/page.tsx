
"use client";

import { useEffect, useState } from "react";

type Notification = {
    id: string;
    bookingId: string | null;
    message: string;
    type: string;
    read: boolean;
    createdAt: string;
};

export default function NotificationsPage() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [userRole, setUserRole] = useState("");
    const [actionId, setActionId] = useState("");

    const API_URL = "http://localhost:5000/api";

    const getToken = () => localStorage.getItem("token");

    const fetchNotifications = async () => {
        try {
            setLoading(true);
            setError("");

            const token = getToken();

            if (!token) {
                throw new Error("Please log in to view notifications.");
            }

            const response = await fetch(
                `${API_URL}/notifications`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to fetch notifications"
                );
            }

            setNotifications(data);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong"
            );
        } finally {
            setLoading(false);
        }
    };

    const markAsRead = async (id: string) => {
        try {
            const token = getToken();

            const response = await fetch(
                `${API_URL}/notifications/${id}/read`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error("Unable to update notification");
            }

            setNotifications(previous =>
                previous.map(item =>
                    item.id === id
                        ? { ...item, read: true }
                        : item
                )
            );
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : "Something went wrong"
            );
        }
    };

    const markAllAsRead = async () => {
        try {
            const token = getToken();

            const response = await fetch(
                `${API_URL}/notifications/read-all`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error("Unable to update notifications");
            }

            setNotifications(previous =>
                previous.map(item => ({
                    ...item,
                    read: true
                }))
            );
        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : "Something went wrong"
            );
        }
    };

    const handleDecision = async (
        notification: Notification,
        decision: "approve" | "reject"
    ) => {
        if (!notification.bookingId) {
            alert("Booking ID is missing from this notification.");
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to ${decision} this booking?`
        );

        if (!confirmed) return;

        try {
            setActionId(notification.id);

            const token = getToken();

            const response = await fetch(
                `${API_URL}/admin/bookings/${notification.bookingId}/${decision}`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({})
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || `Unable to ${decision} booking`
                );
            }

            setNotifications(previous =>
                previous.map(item =>
                    item.id === notification.id
                        ? { ...item, read: true }
                        : item
                )
            );

            alert(
                decision === "approve"
                    ? "Booking approved successfully!"
                    : "Booking rejected successfully!"
            );

            await fetchNotifications();

        } catch (err) {
            alert(
                err instanceof Error
                    ? err.message
                    : "Something went wrong"
            );
        } finally {
            setActionId("");
        }
    };

    useEffect(() => {
        const storedUser = localStorage.getItem("user");

        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                setUserRole(user.role);
            } catch {
                setError("Unable to read user information.");
            }
        }

        fetchNotifications();
    }, []);

    const unreadCount = notifications.filter(
        item => !item.read
    ).length;

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-4xl">

                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">
                            Notifications
                        </h1>

                        <p className="mt-2 text-gray-600">
                            Stay updated with your booking activities.
                        </p>
                    </div>

                    <button
                        onClick={fetchNotifications}
                        className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-gray-700 hover:bg-gray-100"
                    >
                        Refresh
                    </button>
                </div>

                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-5 shadow-sm">
                    <div>
                        <p className="text-sm text-gray-500">
                            Unread notifications
                        </p>

                        <p className="text-2xl font-bold text-blue-600">
                            {unreadCount}
                        </p>
                    </div>

                    <button
                        onClick={markAllAsRead}
                        disabled={unreadCount === 0}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                    >
                        Mark All as Read
                    </button>
                </div>

                {loading ? (
                    <div className="rounded-xl bg-white p-10 text-center text-gray-500 shadow-sm">
                        Loading notifications...
                    </div>
                ) : error ? (
                    <div className="rounded-xl bg-white p-10 text-center text-red-600 shadow-sm">
                        {error}
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="rounded-xl bg-white p-12 text-center shadow-sm">
                        <p className="text-lg font-semibold text-gray-700">
                            No notifications yet
                        </p>

                        <p className="mt-2 text-gray-500">
                            New booking requests and updates will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {notifications.map(item => (
                            <div
                                key={item.id}
                                className={`rounded-xl border bg-white p-5 shadow-sm ${
                                    item.read
                                        ? "border-gray-200"
                                        : "border-blue-300 bg-blue-50"
                                }`}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="flex-1">
                                        <div className="mb-2 flex flex-wrap items-center gap-2">
                                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                                                {item.type.replaceAll("_", " ")}
                                            </span>

                                            {!item.read && (
                                                <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                                                    NEW
                                                </span>
                                            )}
                                        </div>

                                        <p className="text-gray-800">
                                            {item.message}
                                        </p>

                                        <p className="mt-3 text-sm text-gray-500">
                                            {new Date(
                                                item.createdAt
                                            ).toLocaleString()}
                                        </p>
                                    </div>

                                    {!item.read && (
                                        <button
                                            onClick={() => markAsRead(item.id)}
                                            className="rounded-lg border border-blue-600 px-3 py-2 text-sm text-blue-600 hover:bg-blue-100"
                                        >
                                            Mark as Read
                                        </button>
                                    )}
                                </div>

                                {userRole === "ADMIN" &&
                                    item.type === "BOOKING_REQUEST" &&
                                    item.bookingId && (
                                        <div className="mt-5 flex gap-3 border-t border-gray-200 pt-4">
                                            <button
                                                disabled={actionId === item.id}
                                                onClick={() =>
                                                    handleDecision(item, "approve")
                                                }
                                                className="flex-1 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                            >
                                                {actionId === item.id
                                                    ? "Please wait..."
                                                    : "✓ Approve"}
                                            </button>

                                            <button
                                                disabled={actionId === item.id}
                                                onClick={() =>
                                                    handleDecision(item, "reject")
                                                }
                                                className="flex-1 rounded-lg bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                            >
                                                ✕ Reject
                                            </button>
                                        </div>
                                    )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
