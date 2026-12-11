"use client";

import { useEffect, useMemo, useState } from "react";

interface Resource {
  id: string;
  name: string;
  type: string;
  department: string | null;
  roomNo: string | null;
  capacity: number | null;
  location: string | null;
  projector: boolean;
  systemCount: number;
  cpu: string | null;
  ac: boolean;
  furniture: string | null;
  whiteboard: boolean;
  internet: boolean;
  soundSystem: boolean;
}


function getFacilities(resource: Resource) {
  const type = resource.type;

  const computerResources = [
    "LAB",
    "COMPUTER_CENTRE",
    "RESEARCH_LAB",
    "WORKSHOP"
  ];

  const hallResources = [
    "SEMINAR_HALL",
    "AUDITORIUM",
    "MEETING_ROOM",
    "CONFERENCE_ROOM"
  ];

  const facilities: { label: string; value: string }[] = [];

  if (computerResources.includes(type)) {
    if (resource.projector)
      facilities.push({ label: "Projector", value: "Available" });

    if (resource.systemCount > 0)
      facilities.push({
        label: "Systems",
        value: `${resource.systemCount} systems`
      });

    if (resource.cpu)
      facilities.push({ label: "CPU", value: resource.cpu });

    facilities.push({
      label: "Air Conditioning",
      value: resource.ac ? "Available" : "Not Available"
    });

    if (resource.furniture)
      facilities.push({ label: "Furniture", value: resource.furniture });

    facilities.push({
      label: "Whiteboard",
      value: resource.whiteboard ? "Available" : "Not Available"
    });

    facilities.push({
      label: "Internet",
      value: resource.internet ? "Available" : "Not Available"
    });
  } else if (hallResources.includes(type)) {
    facilities.push(
      {
        label: "Projector",
        value: resource.projector ? "Available" : "Not Available"
      },
      {
        label: "Air Conditioning",
        value: resource.ac ? "Available" : "Not Available"
      }
    );

    if (resource.furniture)
      facilities.push({ label: "Furniture", value: resource.furniture });

    facilities.push(
      {
        label: "Whiteboard",
        value: resource.whiteboard ? "Available" : "Not Available"
      },
      {
        label: "Internet",
        value: resource.internet ? "Available" : "Not Available"
      },
      {
        label: "Sound System",
        value: resource.soundSystem ? "Available" : "Not Available"
      }
    );
  } else if (type === "CLASSROOM") {
    facilities.push(
      {
        label: "Projector",
        value: resource.projector ? "Available" : "Not Available"
      },
      {
        label: "Air Conditioning",
        value: resource.ac ? "Available" : "Not Available"
      },
      {
        label: "Whiteboard",
        value: resource.whiteboard ? "Available" : "Not Available"
      },
      {
        label: "Internet",
        value: resource.internet ? "Available" : "Not Available"
      }
    );

    if (resource.furniture)
      facilities.push({ label: "Furniture", value: resource.furniture });
  } else if (type === "LIBRARY") {
    facilities.push(
      {
        label: "Air Conditioning",
        value: resource.ac ? "Available" : "Not Available"
      },
      {
        label: "Internet",
        value: resource.internet ? "Available" : "Not Available"
      }
    );

    if (resource.furniture)
      facilities.push({ label: "Furniture", value: resource.furniture });
  }

  return facilities;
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
}

const API_URL = "http://localhost:5000/api";

function formatType(type: string) {
  return type
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const APP_TIME_ZONE = "Asia/Kolkata";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    timeZone: APP_TIME_ZONE,
  });
}

function formatTime(dateString: string) {
  return new Date(dateString).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit",
    timeZone: APP_TIME_ZONE,
  });
}

function toLocalDateTimeIso(dateValue: string, timeValue: string) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day ||
    !Number.isInteger(hour) || hour < 0 || hour > 23 ||
    !Number.isInteger(minute) || minute < 0 || minute > 59
  ) {
    throw new Error("The selected date or time is invalid.");
  }
  // Booking form times are India Standard Time (UTC+05:30).
  return new Date(Date.UTC(year, month - 1, day, hour - 5, minute - 30)).toISOString();
}

function normalizeAiDate(value: string) {
  if (!value) return "";
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

function getImportanceClass(importance: string) {
  switch (importance) {
    case "CRITICAL":
      return "bg-rose-50 text-rose-700 border-rose-200";

    case "HIGH":
      return "bg-orange-50 text-orange-700 border-orange-200";

    case "MEDIUM":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";

    default:
      return "bg-slate-50 text-slate-600 border-slate-200";
  }
}

function getStatusClass(status: string) {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";

    case "REJECTED":
      return "bg-rose-50 text-rose-700 border-rose-200";

    case "CANCELLED":
      return "bg-slate-100 text-slate-600 border-slate-200";

    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
}

export default function BookingsPage() {
  const [resource, setResource] = useState<Resource | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [attendees, setAttendees] = useState("");
  const [purpose, setPurpose] = useState("");
  const [importance, setImportance] = useState("MEDIUM");

  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [message, setMessage] = useState("");
const [error, setError] = useState("");

const [alternatives, setAlternatives] = useState<any[]>([]);
  const [aiRequestText, setAiRequestText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiSuccess, setAiSuccess] = useState("");
  const [aiRequirements, setAiRequirements] = useState<any | null>(null);
  const [matchingResources, setMatchingResources] = useState<Resource[]>([]);
  const [matchingLoading, setMatchingLoading] = useState(false);
  const [matchingError, setMatchingError] = useState("");
  const today = useMemo(() => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: APP_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }, []);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("token");

        if (!token) {
          window.location.href = "/";
          return;
        }

        const params = new URLSearchParams(window.location.search);
        const resourceId = params.get("resourceId");

        if (!resourceId) {
          throw new Error("No resource selected.");
        }

        const [resourceResponse, bookingResponse] = await Promise.all([
    fetch(`${API_URL}/resources/${resourceId}`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    }),

    fetch(`${API_URL}/bookings/my`, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    }),
]);

        if (!resourceResponse.ok) {
          throw new Error("Resource not found.");
        }

        const resourceData = await resourceResponse.json();
        setResource(resourceData);

        if (bookingResponse.ok) {
          const bookingData = await bookingResponse.json();
          setBookings(bookingData);
        }
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Unable to load booking information.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const attendeeCount = Number(attendees) || 0;

  const capacityPercentage =
    resource?.capacity && resource.capacity > 0
      ? Math.min((attendeeCount / resource.capacity) * 100, 100)
      : 0;

  const remainingCapacity =
    resource?.capacity !== null &&
    resource?.capacity !== undefined
      ? resource.capacity - attendeeCount
      : null;

  const timeIsValid =
    date &&
    startTime &&
    endTime
      ? startTime < endTime
      : false;

  const capacityIsValid =
    resource?.capacity === null ||
    resource?.capacity === undefined ||
    attendeeCount <= resource.capacity;

  const formLooksValid =
    date &&
    startTime &&
    endTime &&
    attendeeCount > 0 &&
    purpose.trim().length > 0 &&
    timeIsValid &&
    capacityIsValid;

  async function handleUnderstandRequest() {
    setAiError("");
    setAiSuccess("");
    setAiRequirements(null);
    setMatchingResources([]);
    setMatchingError("");

    if (!aiRequestText.trim()) {
      setAiError("Please describe what you need for your booking.");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      window.location.href = "/";
      return;
    }

    try {
      setAiLoading(true);

      const response = await fetch(`${API_URL}/ai/understand`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ requestText: aiRequestText.trim() }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || data.error || "AI could not understand this request."
        );
      }

      const requirements = data.requirements || {};
      setAiRequirements(requirements);

      if (requirements.date) {
        const normalizedDate = normalizeAiDate(requirements.date);
        if (normalizedDate) setDate(normalizedDate);
      }
      if (requirements.startTime) setStartTime(requirements.startTime);
      if (requirements.endTime) setEndTime(requirements.endTime);
      if (requirements.attendees != null) {
        setAttendees(String(requirements.attendees));
      }
      if (requirements.purpose) setPurpose(requirements.purpose);
      if (requirements.importance) setImportance(requirements.importance);

      const needs: string[] = [];

      if (requirements.clarificationQuestion) {
        needs.push(requirements.clarificationQuestion);
      } else {
        if (!requirements.startTime || !requirements.endTime) {
          needs.push("Please choose exact start and end times.");
        }

        if (!requirements.purpose) {
          needs.push("Please enter the booking purpose.");
        }
      }

      setAiSuccess(
        needs.length
          ? `Requirements extracted. ${needs.join(" ")}`
          : "Requirements extracted. Review the filled details before submitting."
      );

      setMatchingLoading(true);

      try {
        const matchResponse = await fetch(`${API_URL}/resources/match`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            resourceType: requirements.resourceType || null,
            attendees: requirements.attendees ?? undefined,
            facilities: Array.isArray(requirements.facilities)
              ? requirements.facilities
              : [],
            preferences: Array.isArray(requirements.preferences)
              ? requirements.preferences
              : [],
            negotiableConstraints: Array.isArray(requirements.negotiableConstraints)
              ? requirements.negotiableConstraints
              : [],
          }),
        });

        const matchData = await matchResponse.json();

        if (!matchResponse.ok || !matchData.success) {
          throw new Error(
            matchData.error || "Unable to find matching resources."
          );
        }

        setMatchingResources(matchData.resources || []);

        if (!matchData.resources?.length) {
          setMatchingError(
            "No resources match all the extracted requirements. You can adjust the request or choose another resource."
          );
        }
      } catch (matchErr: any) {
        console.error("Resource matching error:", matchErr);
        setMatchingError(
          matchErr.message || "Unable to find matching resources."
        );
      } finally {
        setMatchingLoading(false);
      }
    } catch (err: any) {
      console.error("AI booking request error:", err);
      setAiError(
        err.message || "Unable to understand the booking request."
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function selectAlternative(alternative: any) {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        window.location.href = "/";
        return;
      }
      const response = await fetch(
        `${API_URL}/resources/${encodeURIComponent(alternative.resource_id)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to select the recommended resource.");
      }
      setResource(data);
      setAlternatives([]);
      setError("");
      setMessage(`${alternative.resource_name} selected. Review your booking details and confirm.`);
    } catch (selectionError: any) {
      setError(selectionError.message || "Unable to select this resource.");
    }
  }

  async function handleBooking(e: React.FormEvent) {
    e.preventDefault();

    setMessage("");
setError("");
setAlternatives([]);

    if (!resource) {
      setError("Please select a resource first.");
      return;
    }

    if (!date || !startTime || !endTime) {
      setError("Please select date, start time and end time.");
      return;
    }

    if (attendeeCount <= 0) {
      setError("Please enter the number of attendees.");
      return;
    }

    if (!purpose.trim()) {
      setError("Please enter the purpose of the booking.");
      return;
    }

    let startDateTime: string;
    let endDateTime: string;
    try {
      startDateTime = toLocalDateTimeIso(date, startTime);
      endDateTime = toLocalDateTimeIso(date, endTime);
    } catch (dateError: any) {
      setError(dateError.message || "Please select a valid date and time.");
      return;
    }

    if (new Date(startDateTime) >= new Date(endDateTime)) {
      setError("End time must be after start time.");
      return;
    }

    if (
      resource.capacity !== null &&
      resource.capacity !== undefined &&
      attendeeCount > resource.capacity
    ) {
      setError(
        `This resource has a capacity of ${resource.capacity}, but ${attendeeCount} attendees were requested.`
      );
      return;
    }

    try {
      setBookingLoading(true);

      const token = localStorage.getItem("token");

      const response = await fetch(`${API_URL}/bookings`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },

        body: JSON.stringify({
          resourceId: resource.id,
          startTime: startDateTime,
          endTime: endDateTime,
          attendees: attendeeCount,
          purpose: purpose.trim(),
          importance,
          goalRequirements: aiRequirements || {},
        }),
      });

      const data = await response.json();

if (!response.ok) {

  if (data.alternatives) {
    const allAlternatives = Object.values(
      data.alternatives
    ).flat() as any[];

    setAlternatives(allAlternatives);
  }

  throw new Error(
    data.error || "Booking could not be created."
  );
}

      setMessage("Booking created successfully.");

      setDate("");
      setStartTime("");
      setEndTime("");
      setAttendees("");
      setPurpose("");
      setImportance("MEDIUM");

      const bookingsResponse = await fetch(
        `${API_URL}/bookings/my`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (bookingsResponse.ok) {
        const updatedBookings = await bookingsResponse.json();
        setBookings(updatedBookings);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBookingLoading(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#F4F7FB] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto rounded-full border-2 border-indigo-200 border-t-indigo-600 animate-spin" />

          <p className="text-sm text-[#7A8699] mt-4">
            Loading booking information...
          </p>
        </div>
      </main>
    );
  }

  if (error && !resource) {
    return (
      <main className="min-h-screen bg-[#F4F7FB] flex items-center justify-center px-6">
        <div className="w-full max-w-md bg-white border border-[#E4E9F0] rounded-3xl p-8 text-center shadow-xl shadow-slate-200/50">

          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-xl">
            !
          </div>

          <h2 className="text-xl font-semibold text-[#1D273B] mt-5">
            Unable to load resource
          </h2>

          <p className="text-sm text-[#7B8799] mt-2">
            {error}
          </p>

          <button
            onClick={() =>
              (window.location.href = "/resources")
            }
            className="mt-6 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-lg shadow-indigo-200 transition"
          >
            Back to Resources
          </button>

        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F4F7FB] relative overflow-hidden">

      {/* Decorative background */}
      <div className="absolute -top-48 -right-40 w-[520px] h-[520px] rounded-full bg-indigo-100/50 blur-3xl pointer-events-none" />

      <div className="absolute bottom-[-220px] -left-48 w-[560px] h-[560px] rounded-full bg-blue-100/50 blur-3xl pointer-events-none" />

      {/* Navigation */}
      <nav className="relative z-10 bg-white/90 backdrop-blur-xl border-b border-[#E5EAF1]">

        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-[72px] flex items-center justify-between">

          <div
            onClick={() =>
              (window.location.href = "/dashboard")
            }
            className="flex items-center gap-3 cursor-pointer"
          >

            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white font-bold shadow-lg shadow-indigo-200">
              SR
            </div>

            <div>
              <h1 className="text-xl font-bold text-[#182033]">
                SmartReserve
              </h1>

              <p className="text-[10px] uppercase tracking-[0.18em] text-[#8B96A8]">
                Campus Reservations
              </p>
            </div>

          </div>

          <div className="flex items-center gap-2">

            <button
              onClick={() =>
                (window.location.href = "/resources")
              }
              className="px-4 py-2.5 rounded-xl text-sm text-[#68748A] hover:bg-[#F2F4F8] hover:text-[#263247] transition"
            >
              Resources
            </button>

            <button
              onClick={() =>
                (window.location.href = "/dashboard")
              }
              className="px-4 py-2.5 rounded-xl text-sm text-[#68748A] hover:bg-[#F2F4F8] hover:text-[#263247] transition"
            >
              Dashboard
            </button>

          </div>

        </div>

      </nav>

      {/* Main */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 py-10">

        {/* Back */}
        <button
          onClick={() =>
            (window.location.href = "/resources")
          }
          className="flex items-center gap-2 text-sm text-[#748095] hover:text-indigo-600 transition"
        >
          <span>←</span>
          Back to campus resources
        </button>

        {/* Header */}
        <div className="mt-6">

          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            Reservation workspace
          </span>

          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-[#182033] mt-5">
            Reserve a resource
          </h2>

          <p className="text-[#707C90] mt-3 text-base leading-7 max-w-2xl">
            Choose your preferred time, enter the booking details,
            and submit your reservation request.
          </p>

        </div>

        {/* Main grid */}
        <div className="grid xl:grid-cols-[0.9fr_1.35fr] gap-6 mt-9">

          {/* LEFT SIDE */}
          <div className="space-y-5">

            {/* Resource card */}
            <div className="bg-white border border-[#E2E8F0] rounded-3xl p-6 shadow-[0_18px_45px_rgba(31,41,55,0.07)]">

              <div className="flex items-start justify-between gap-4">

                <div>
                  <span className="inline-flex px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
                    {resource && formatType(resource.type)}
                  </span>

                  <h3 className="text-2xl font-bold text-[#1B263B] mt-4 leading-snug">
                    {resource?.name}
                  </h3>

                  <p className="text-sm text-[#7A8699] mt-1">
                    {resource?.department || "Campus"}
                  </p>
                </div>

                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  ◈
                </div>

              </div>

              {/* Resource details */}
              <div className="grid grid-cols-3 gap-3 mt-7">

                <div className="bg-[#F7F9FC] border border-[#E8ECF2] rounded-2xl p-4">
                  <p className="text-[10px] uppercase tracking-wider text-[#8994A7]">
                    Room
                  </p>

                  <p className="text-lg font-bold text-[#243148] mt-2">
                    {resource?.roomNo || "—"}
                  </p>
                </div>

                <div className="bg-[#F7F9FC] border border-[#E8ECF2] rounded-2xl p-4">
                  <p className="text-[10px] uppercase tracking-wider text-[#8994A7]">
                    Capacity
                  </p>

                  <p className="text-lg font-bold text-[#243148] mt-2">
                    {resource?.capacity ?? "—"}
                  </p>
                </div>

                <div className="bg-[#F7F9FC] border border-[#E8ECF2] rounded-2xl p-4">
                  <p className="text-[10px] uppercase tracking-wider text-[#8994A7]">
                    Type
                  </p>

                  <p className="text-sm font-semibold text-[#243148] mt-2">
                    {resource
                      ? formatType(resource.type)
                      : "—"}
                  </p>
                </div>

              </div>

              {/* Location */}
              <div className="mt-3 bg-[#F7F9FC] border border-[#E8ECF2] rounded-2xl p-4">

                <p className="text-[10px] uppercase tracking-wider text-[#8994A7]">
                  Location
                </p>

                <p className="text-sm font-semibold text-[#243148] mt-2">
                  {resource?.location || "—"}
                </p>

              </div>

              {/* Facilities */}
{/* Facilities */}
<div className="mt-7">
  <p className="text-xs font-semibold uppercase tracking-wider text-[#8994A7]">
    Available Facilities
  </p>

  <div className="grid grid-cols-2 gap-2 mt-3">
    {resource && getFacilities(resource).length > 0 ? (
      getFacilities(resource).map((facility) => (
        <div
          key={facility.label}
          className="bg-[#F7F9FC] border border-[#E8ECF2] rounded-xl p-3"
        >
          <p className="text-[11px] text-[#8994A7]">
            {facility.label}
          </p>

          <p className="text-sm font-semibold text-[#263247] mt-1">
            {facility.value}
          </p>
        </div>
      ))
    ) : (
      <p className="col-span-2 text-sm text-[#8B96A8]">
        Facility details not available for this resource.
      </p>
    )}
  </div>
</div>


            </div>

            {/* Smart checks */}
            <div className="bg-white border border-[#E2E8F0] rounded-3xl p-6 shadow-sm">

              <div className="flex items-center gap-3">

                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
                  ✦
                </div>

                <div>

                  <h4 className="text-sm font-bold text-[#253047]">
                    Smart booking checks
                  </h4>

                  <p className="text-xs text-[#8994A7] mt-1">
                    Validation before your request is submitted
                  </p>

                </div>

              </div>

              <div className="mt-6">

                {/* Capacity */}
                <div className="flex items-center justify-between py-3">

                  <span className="text-sm text-[#637087]">
                    Capacity validation
                  </span>

                  <span
                    className={`text-xs font-semibold ${
                      attendeeCount === 0
                        ? "text-[#8994A7]"
                        : capacityIsValid
                        ? "text-emerald-600"
                        : "text-rose-600"
                    }`}
                  >
                    {attendeeCount === 0
                      ? "Waiting"
                      : capacityIsValid
                      ? "Suitable"
                      : "Exceeds capacity"}
                  </span>

                </div>

                <div className="h-px bg-[#E9EDF3]" />

                {/* Time */}
                <div className="flex items-center justify-between py-3">

                  <span className="text-sm text-[#637087]">
                    Time validation
                  </span>

                  <span
                    className={`text-xs font-semibold ${
                      !date || !startTime || !endTime
                        ? "text-[#8994A7]"
                        : timeIsValid
                        ? "text-emerald-600"
                        : "text-rose-600"
                    }`}
                  >
                    {!date || !startTime || !endTime
                      ? "Waiting"
                      : timeIsValid
                      ? "Valid"
                      : "Check time"}
                  </span>

                </div>

                <div className="h-px bg-[#E9EDF3]" />

                {/* Conflict */}
                <div className="flex items-center justify-between py-3">

                  <span className="text-sm text-[#637087]">
                    Booking conflict
                  </span>

                  <span className="text-xs text-[#8994A7]">
                    Checked on submission
                  </span>

                </div>

              </div>

            </div>

          </div>

          {/* RIGHT SIDE */}
          <div className="bg-white border border-[#E2E8F0] rounded-3xl p-6 lg:p-8 shadow-[0_18px_50px_rgba(31,41,55,0.07)]">

            <div className="flex items-start justify-between">

              <div>

                <p className="text-xs uppercase tracking-[0.18em] text-indigo-500 font-semibold">
                  Booking details
                </p>

                <h3 className="text-2xl font-bold text-[#1B263B] mt-2">
                  Tell us what you need
                </h3>

              </div>

              <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
                ↗
              </div>

            </div>

            <div className="mt-8 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5">
              <h4 className="text-sm font-bold text-[#253047]">✦ Smart AI booking assistant</h4>
              <p className="mt-1 text-xs text-[#718096]">
                Describe your requirements naturally. AI will fill in the booking details.
              </p>
              <textarea
                value={aiRequestText}
                onChange={(e) => setAiRequestText(e.target.value)}
                rows={3}
                placeholder="I need a seminar hall for 60 students tomorrow afternoon with a projector."
                className="mt-4 w-full rounded-xl border border-[#DCE2EA] bg-white px-4 py-3 text-sm text-[#1C273B] focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
              <button
                type="button"
                onClick={handleUnderstandRequest}
                disabled={aiLoading || !aiRequestText.trim()}
                className="mt-3 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {aiLoading ? "Understanding request..." : "Understand with AI"}
              </button>
              {aiError && <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{aiError}</p>}
              {aiSuccess && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{aiSuccess}</p>}
              {aiRequirements && (
                <div className="mt-4 rounded-xl border border-indigo-100 bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">AI understood</p>
                  {aiRequirements.goal && (
                    <div className="mt-3 rounded-lg bg-indigo-50 border border-indigo-100 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">User's goal</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">{aiRequirements.goal}</p>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {aiRequirements.resourceType && <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">Resource: {aiRequirements.resourceType}</span>}
                    {aiRequirements.attendees != null && <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">Attendees: {aiRequirements.attendees}</span>}
                    {aiRequirements.date && <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">Date: {aiRequirements.date}</span>}
                    {aiRequirements.startTime && <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">Start: {aiRequirements.startTime}</span>}
                    {aiRequirements.endTime && <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">End: {aiRequirements.endTime}</span>}
                    {aiRequirements.timePreference && <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">Time preference: {aiRequirements.timePreference}</span>}
                    {aiRequirements.importance && <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">Importance: {aiRequirements.importance}</span>}
                    {Array.isArray(aiRequirements.facilities) && aiRequirements.facilities.map((facility: string) => (
                      <span key={facility} className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs">Facility: {facility}</span>
                    ))}
                  </div>

                  {[
                    { title: "Hard constraints", values: aiRequirements.hardConstraints, style: "border-rose-100 bg-rose-50 text-rose-800" },
                    { title: "Preferences", values: aiRequirements.preferences, style: "border-blue-100 bg-blue-50 text-blue-800" },
                    { title: "Negotiable constraints", values: aiRequirements.negotiableConstraints, style: "border-amber-100 bg-amber-50 text-amber-800" },
                    { title: "Success criteria", values: aiRequirements.successCriteria, style: "border-emerald-100 bg-emerald-50 text-emerald-800" }
                  ].map((section) => (
                    Array.isArray(section.values) && section.values.length > 0 && (
                      <div key={section.title} className={`mt-3 rounded-lg border p-3 ${section.style}`}>
                        <p className="text-[10px] font-bold uppercase tracking-wider">{section.title}</p>
                        <ul className="mt-2 list-disc pl-5 space-y-1 text-xs">
                          {section.values.map((value: string, index: number) => (
                            <li key={`${section.title}-${index}`}>{value}</li>
                          ))}
                        </ul>
                      </div>
                    )
                  ))}

                  {aiRequirements.clarificationQuestion && (
                    <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      {aiRequirements.clarificationQuestion}
                    </p>
                  )}

                  <p className="mt-3 text-xs text-[#718096]">
                    Review the extracted goal and constraints. AI does not submit the booking automatically.
                  </p>
                </div>
              )}

              {matchingLoading && (
                <p className="mt-4 text-sm text-indigo-600">
                  Finding suitable resources...
                </p>
              )}

              {matchingError && (
                <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                  {matchingError}
                </p>
              )}

              {!matchingLoading && matchingResources.length > 0 && (
                <div className="mt-4 rounded-xl border border-emerald-100 bg-white p-4">
                  <h4 className="text-sm font-bold text-emerald-700">
                    Recommended Resources ({matchingResources.length})
                  </h4>

                  <div className="mt-3 space-y-3">
                    {matchingResources.map((item) => {
                      const selected = resource?.id === item.id;

                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                            selected
                              ? "border-indigo-300 bg-indigo-50"
                              : "border-slate-200 bg-white"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800">
                              {item.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {formatType(item.type)} · Capacity:{" "}
                              {item.capacity ?? "Not specified"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Projector: {item.projector ? "Available" : "Not available"}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setResource(item);
                              setError("");
                              setMessage("");
                              setAlternatives([]);
                            }}
                            className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                              selected
                                ? "border border-indigo-200 bg-white text-indigo-700"
                                : "bg-indigo-600 text-white hover:bg-indigo-700"
                            }`}
                          >
                            {selected ? "Selected" : "Select"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleBooking}
              className="mt-8 space-y-6"
            >

              {/* Date + times */}
              <div>

                <p className="text-xs font-bold uppercase tracking-wider text-[#7C8799] mb-3">
                  When do you need it?
                </p>

                <div className="grid md:grid-cols-3 gap-3">

                  <div>
                    <label className="block text-xs font-medium text-[#667085] mb-2">
                      Date
                    </label>

                    <input
                      type="date"
                      min={today}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      className="w-full h-12 px-4 rounded-xl bg-[#F8FAFC] border border-[#DCE2EA] text-[#1C273B] focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#667085] mb-2">
                      Start Time
                    </label>

                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                      className="w-full h-12 px-4 rounded-xl bg-[#F8FAFC] border border-[#DCE2EA] text-[#1C273B] focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#667085] mb-2">
                      End Time
                    </label>

                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                      className="w-full h-12 px-4 rounded-xl bg-[#F8FAFC] border border-[#DCE2EA] text-[#1C273B] focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                    />
                  </div>

                </div>

              </div>

              {/* Attendees */}
              <div>

                <div className="flex items-center justify-between mb-3">

                  <p className="text-xs font-bold uppercase tracking-wider text-[#7C8799]">
                    Number of attendees
                  </p>

                  {remainingCapacity !== null &&
                    attendeeCount > 0 && (
                      <span
                        className={`text-xs font-medium ${
                          remainingCapacity < 0
                            ? "text-rose-600"
                            : "text-[#718096]"
                        }`}
                      >
                        {remainingCapacity >= 0
                          ? `${remainingCapacity} seats remaining`
                          : `${Math.abs(
                              remainingCapacity
                            )} over capacity`}
                      </span>
                    )}

                </div>

                <input
                  type="number"
                  min="1"
                  value={attendees}
                  onChange={(e) =>
                    setAttendees(e.target.value)
                  }
                  required
                  placeholder="Enter number of attendees"
                  className="w-full h-12 px-4 rounded-xl bg-[#F8FAFC] border border-[#DCE2EA] text-[#1C273B] placeholder:text-[#A0A8B6] focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />

                {/* Capacity bar */}
                <div className="mt-3">

                  <div className="h-2.5 rounded-full bg-[#EDF1F6] overflow-hidden">

                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        remainingCapacity !== null &&
                        remainingCapacity < 0
                          ? "bg-rose-500"
                          : "bg-gradient-to-r from-indigo-500 to-violet-500"
                      }`}
                      style={{
                        width: `${capacityPercentage}%`,
                      }}
                    />

                  </div>

                  <div className="flex justify-between text-[11px] text-[#8A95A8] mt-2">

                    <span>
                      {attendeeCount > 0
                        ? `${attendeeCount} attendees`
                        : "Capacity usage"}
                    </span>

                    <span>
                      {resource?.capacity ?? "—"} max
                    </span>

                  </div>

                </div>

              </div>

              {/* Importance */}
              <div>

                <p className="text-xs font-bold uppercase tracking-wider text-[#7C8799] mb-3">
                  Importance
                </p>

                <div className="grid grid-cols-4 gap-2">

                  {[
                    {
                      value: "LOW",
                      label: "Low",
                    },
                    {
                      value: "MEDIUM",
                      label: "Medium",
                    },
                    {
                      value: "HIGH",
                      label: "High",
                    },
                    {
                      value: "CRITICAL",
                      label: "Critical",
                    },
                  ].map((item) => {

                    const selected =
                      importance === item.value;

                    let selectedClass =
                      "bg-indigo-50 border-indigo-300 text-indigo-700";

                    if (item.value === "HIGH") {
                      selectedClass =
                        "bg-orange-50 border-orange-300 text-orange-700";
                    }

                    if (item.value === "CRITICAL") {
                      selectedClass =
                        "bg-rose-50 border-rose-300 text-rose-700";
                    }

                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() =>
                          setImportance(item.value)
                        }
                        className={`py-3 rounded-xl border text-xs font-semibold transition-all ${
                          selected
                            ? selectedClass
                            : "bg-[#F8FAFC] border-[#DFE4EB] text-[#788498] hover:border-indigo-200 hover:bg-indigo-50/50"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}

                </div>

              </div>

              {/* Purpose */}
              <div>

                <p className="text-xs font-bold uppercase tracking-wider text-[#7C8799] mb-3">
                  Purpose
                </p>

                <textarea
                  value={purpose}
                  onChange={(e) =>
                    setPurpose(e.target.value)
                  }
                  required
                  rows={4}
                  placeholder="Enter the purpose of the booking"
                  className="w-full px-4 py-3 rounded-xl bg-[#F8FAFC] border border-[#DCE2EA] text-[#1C273B] placeholder:text-[#A0A8B6] resize-none focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />

              </div>

              {/* Messages */}
              {error && (
                <div className="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">

                  <span className="text-rose-600 font-bold">
                    !
                  </span>

                  <p className="text-sm text-rose-700">
                    {error}
                  </p>

                </div>
              )}
                {alternatives.length > 0 && (
  <div className="mt-5 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-5">

    <div className="flex items-start gap-3">

      <div className="w-10 h-10 rounded-xl bg-white border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
        ✦
      </div>

      <div>
        <h4 className="text-sm font-bold text-[#263247]">
          SmartReserve found alternatives
        </h4>

        <p className="text-xs text-[#718096] mt-1">
          These resources can accommodate your request at the
          selected time.
        </p>
      </div>

    </div>

    <div className="mt-4 space-y-3">

      {alternatives.map((alternative, index) => (

        <div
          key={`${alternative.resource_id}-${index}`}
          className="bg-white border border-[#E1E7F0] rounded-xl p-4"
        >

          <div className="flex items-center justify-between gap-4">

            <div>

              <h5 className="text-sm font-semibold text-[#263247]">
                {alternative.resource_name}
              </h5>

              <p className="text-xs text-[#7B8799] mt-1">
                <span className="font-semibold text-indigo-600">
                  Recommended by Goal Programming
                </span>
                <span className="ml-2">
                  Suitability: {Number(alternative.suitability ?? 0).toFixed(1)}%
                </span>
              </p>
              {Array.isArray(alternative.relaxed_constraints) &&
                alternative.relaxed_constraints.length > 0 && (
                  <p className="text-xs text-amber-700 mt-2">
                    Relaxed preferences: {alternative.relaxed_constraints.join(", ")}
                  </p>
                )}
              {alternative.reason && (
                <p className="text-xs text-slate-500 mt-1">{alternative.reason}</p>
              )}

            </div>

            <button
              type="button"
              onClick={() => selectAlternative(alternative)}
              className="shrink-0 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
            >
              Select Resource
            </button>

          </div>

          <div className="flex flex-wrap gap-2 mt-3">

            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-[11px]">
              {alternative.start
                ? new Date(alternative.start).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: APP_TIME_ZONE,
                  })
                : ""}
            </span>

            <span className="px-2.5 py-1 rounded-lg bg-slate-50 text-slate-600 text-[11px]">
              →
            </span>

            <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-[11px]">
              {alternative.end
                ? new Date(alternative.end).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: APP_TIME_ZONE,
                  })
                : ""}
            </span>

          </div>

        </div>

      ))}

    </div>

  </div>
)}
              {message && (
                <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">

                  <span className="text-emerald-600 font-bold">
                    ✓
                  </span>

                  <p className="text-sm text-emerald-700">
                    {message}
                  </p>

                </div>
              )}

              {/* Confirm */}
              <button
                type="submit"
                disabled={
                  bookingLoading || !formLooksValid
                }
                className="group w-full h-13 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 text-white font-semibold shadow-lg shadow-indigo-200/70 hover:shadow-xl transition-all disabled:cursor-not-allowed"
              >
                {bookingLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Creating Booking...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Confirm Booking
                    <span className="group-hover:translate-x-1 transition-transform">
                      →
                    </span>
                  </span>
                )}
              </button>

              <p className="text-center text-[11px] text-[#919AAA]">
                Your reservation will be checked against
                existing bookings before it is created.
              </p>

            </form>

          </div>

        </div>

        {/* My Bookings */}
        <section className="mt-12">

          <div className="flex items-end justify-between gap-4">

            <div>

              <p className="text-xs uppercase tracking-[0.18em] text-indigo-500 font-semibold">
                Reservation history
              </p>

              <h3 className="text-3xl font-bold text-[#182033] mt-2">
                My bookings
              </h3>

            </div>

            <span className="text-xs text-[#7A8699] bg-white border border-[#E2E8F0] px-3 py-1.5 rounded-full">
              {bookings.length}{" "}
              {bookings.length === 1
                ? "booking"
                : "bookings"}
            </span>

          </div>

          {bookings.length === 0 ? (

            <div className="mt-5 bg-white border border-dashed border-[#DDE3EB] rounded-3xl p-12 text-center">

              <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center text-xl">
                ◫
              </div>

              <h4 className="text-lg font-semibold text-[#273247] mt-4">
                No bookings yet
              </h4>

              <p className="text-sm text-[#7B8799] mt-2">
                Your reservation requests will appear here.
              </p>

            </div>

          ) : (

            <div className="mt-5 grid lg:grid-cols-2 gap-5">

              {bookings.map((booking) => (

                <div
                  key={booking.id}
                  className="bg-white border border-[#E2E8F0] rounded-3xl p-5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all"
                >

                  <div className="flex items-start justify-between gap-4">

                    <div>

                      <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-indigo-500">
                        {formatType(booking.resource.type)}
                      </span>

                      <h4 className="text-lg font-bold text-[#1D273B] mt-2">
                        {booking.resource.name}
                      </h4>

                      <p className="text-xs text-[#7F8A9E] mt-1">
                        {booking.resource.department ||
                          "Campus"}
                        {" · "}
                        Room {booking.resource.roomNo || "—"}
                      </p>

                    </div>

                    <span
                      className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold ${getStatusClass(
                        booking.status
                      )}`}
                    >
                      {booking.status}
                    </span>

                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-5">

                    <div className="bg-[#F7F9FC] border border-[#EBEEF3] rounded-xl p-3.5">

                      <p className="text-[10px] uppercase tracking-wider text-[#8C97A9]">
                        Date
                      </p>

                      <p className="text-sm font-semibold text-[#283449] mt-1">
                        {formatDate(
                          booking.startTime
                        )}
                      </p>

                    </div>

                    <div className="bg-[#F7F9FC] border border-[#EBEEF3] rounded-xl p-3.5">

                      <p className="text-[10px] uppercase tracking-wider text-[#8C97A9]">
                        Time
                      </p>

                      <p className="text-sm font-semibold text-[#283449] mt-1">
                        {formatTime(
                          booking.startTime
                        )}{" "}
                        –{" "}
                        {formatTime(
                          booking.endTime
                        )}
                      </p>

                    </div>

                  </div>

                  <div className="flex flex-wrap gap-2 mt-4">

                    <span className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-100 text-blue-700 text-xs font-medium">
                      {booking.attendees} attendees
                    </span>

                    <span
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${getImportanceClass(
                        booking.importance
                      )}`}
                    >
                      {booking.importance}
                    </span>

                  </div>

                  <div className="mt-4 pt-4 border-t border-[#EDF0F4]">

                    <p className="text-xs text-[#7B8799] leading-5">
                      <span className="font-semibold text-[#5D697C]">
                        Purpose:
                      </span>{" "}
                      {booking.purpose}
                    </p>

                  </div>

                </div>

              ))}

            </div>

          )}

        </section>

      </section>

    </main>
  );
}