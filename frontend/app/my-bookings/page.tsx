
"use client";

import { useEffect, useState } from "react";

const API_URL = "http://localhost:5000/api";

interface Resource {
  id: string;
  name: string;
  type: string;
  department: string | null;
  roomNo: string | null;
}

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string | null;
}

interface Booking {
  id: string;
  startTime: string;
  endTime: string;
  attendees: number;
  purpose: string;
  importance: string;
  status: string;
  resource: Resource;
  user?: User;
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const isAdmin = user?.role === "ADMIN";
  const isFaculty = user?.role === "FACULTY";
  const isStudent = user?.role === "STUDENT";

  async function loadBookings() {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("user");

      if (!token || !storedUser) {
        window.location.href = "/";
        return;
      }

      const currentUser = JSON.parse(storedUser);
      setUser(currentUser);

      let endpoint = `${API_URL}/bookings/my`;

      if (currentUser.role === "ADMIN") {
        endpoint = `${API_URL}/admin/pending-bookings`;
      } else if (currentUser.role === "FACULTY") {
        endpoint = `${API_URL}/bookings/department`;
      }

      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load bookings.");
      }

      setBookings(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  async function handleDecision(
    bookingId: string,
    decision: "approve" | "reject"
  ) {
    const confirmation = window.confirm(
      `Are you sure you want to ${decision} this booking?`
    );

    if (!confirmation) return;

    try {
      setActionId(bookingId);
      setError("");
      setMessage("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/admin/bookings/${bookingId}/${decision}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || `Unable to ${decision} booking.`
        );
      }

      setMessage(`Booking ${decision}d successfully.`);
      await loadBookings();
    } catch (err: any) {
      setError(err.message || "Action failed.");
    } finally {
      setActionId("");
    }
  }

  function formatDate(value: string) {
    return new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function formatTime(value: string) {
    return new Date(value).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function statusClass(status: string) {
    if (status === "APPROVED")
      return "bg-emerald-50 text-emerald-700 border-emerald-200";

    if (status === "REJECTED")
      return "bg-rose-50 text-rose-700 border-rose-200";

    if (status === "CANCELLED")
      return "bg-slate-100 text-slate-600 border-slate-200";

    return "bg-amber-50 text-amber-700 border-amber-200";
  }

  const pageTitle = isAdmin
    ? "Manage Bookings"
    : isFaculty
    ? "Department Bookings"
    : "My Bookings";

  const pageDescription = isAdmin
    ? "Review and manage booking requests from all departments."
    : isFaculty
    ? `View all booking requests from the ${user?.department || "your"} department.`
    : "View your reservation requests and their current status.";

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F4F7FB]">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />
          <p className="mt-4 text-sm text-slate-500">
            Loading bookings...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F4F7FB]">
      <nav className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-slate-800">
              SmartReserve
            </h1>
            <p className="text-xs text-slate-400">
              Campus Reservations
            </p>
          </div>

          <button
            onClick={() => (window.location.href = "/dashboard")}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            Dashboard
          </button>
        </div>
      </nav>

      <section className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-wrap justify-between items-end gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-indigo-600">
              {isAdmin
                ? "Administration"
                : isFaculty
                ? "Department Overview"
                : "Reservation History"}
            </p>

            <h2 className="text-3xl font-bold text-slate-800 mt-2">
              {pageTitle}
            </h2>

            <p className="text-sm text-slate-500 mt-2">
              {pageDescription}
            </p>
          </div>

          <button
            onClick={loadBookings}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-600 hover:border-indigo-300"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div className="mt-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {message}
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-4">
            <p className="text-xs text-slate-400">
              {isAdmin
                ? "Pending requests"
                : isFaculty
                ? "Department bookings"
                : "Total bookings"}
            </p>

            <p className="text-2xl font-bold text-slate-800 mt-1">
              {bookings.length}
            </p>
          </div>
        </div>

        {bookings.length === 0 ? (
          <div className="mt-8 bg-white border border-dashed border-slate-300 rounded-3xl p-12 text-center">
            <div className="text-4xl text-slate-300">◫</div>

            <h3 className="text-lg font-semibold text-slate-700 mt-4">
              {isAdmin
                ? "No pending booking requests"
                : isFaculty
                ? "No department bookings found"
                : "No bookings yet"}
            </h3>

            <p className="text-sm text-slate-400 mt-2">
              {isAdmin
                ? "New booking requests will appear here."
                : isFaculty
                ? "Booking requests from your department will appear here."
                : "Your booking requests will appear here."}
            </p>
          </div>
        ) : (
          <div className="mt-8 grid lg:grid-cols-2 gap-5">
            {bookings.map((booking) => (
              <div
                key={booking.id}
                className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm"
              >
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                      {booking.resource?.type?.replace(/_/g, " ")}
                    </p>

                    <h3 className="text-xl font-bold text-slate-800 mt-2">
                      {booking.resource?.name || "Resource"}
                    </h3>

                    <p className="text-xs text-slate-500 mt-1">
                      {booking.resource?.department || "Campus"}
                      {" · "}
                      Room {booking.resource?.roomNo || "—"}
                    </p>
                  </div>

                  <span
                    className={`px-3 py-1.5 rounded-full border text-xs font-semibold ${statusClass(
                      booking.status
                    )}`}
                  >
                    {booking.status}
                  </span>
                </div>

                {(isAdmin || isFaculty) && booking.user && (
                  <div className="mt-5 p-4 rounded-xl bg-indigo-50 border border-indigo-100">
                    <p className="text-xs text-indigo-500 font-semibold">
                      REQUESTED BY
                    </p>

                    <p className="text-sm font-bold text-slate-800 mt-1">
                      {booking.user.name}
                    </p>

                    <p className="text-xs text-slate-600 mt-1">
                      {booking.user.email}
                    </p>

                    <p className="text-xs text-slate-600 mt-1">
                      {booking.user.role}
                      {booking.user.department
                        ? ` · ${booking.user.department}`
                        : ""}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 mt-5">
                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-xs text-slate-400">Date</p>
                    <p className="text-sm font-semibold text-slate-700 mt-1">
                      {formatDate(booking.startTime)}
                    </p>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-xs text-slate-400">Time</p>
                    <p className="text-sm font-semibold text-slate-700 mt-1">
                      {formatTime(booking.startTime)} –{" "}
                      {formatTime(booking.endTime)}
                    </p>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-xs text-slate-400">Attendees</p>
                    <p className="text-sm font-semibold text-slate-700 mt-1">
                      {booking.attendees}
                    </p>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-3">
                    <p className="text-xs text-slate-400">Importance</p>
                    <p className="text-sm font-semibold text-slate-700 mt-1">
                      {booking.importance}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs text-slate-400">Purpose</p>
                  <p className="text-sm text-slate-700 mt-1">
                    {booking.purpose}
                  </p>
                </div>

                {isAdmin && booking.status === "PENDING" && (
                  <div className="flex gap-3 mt-6 pt-5 border-t border-slate-100">
                    <button
                      disabled={actionId === booking.id}
                      onClick={() =>
                        handleDecision(booking.id, "approve")
                      }
                      className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold"
                    >
                      {actionId === booking.id
                        ? "Please wait..."
                        : "Approve"}
                    </button>

                    <button
                      disabled={actionId === booking.id}
                      onClick={() =>
                        handleDecision(booking.id, "reject")
                      }
                      className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
