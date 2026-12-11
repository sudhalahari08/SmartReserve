
"use client";

import { useEffect, useState } from "react";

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

const API_URL = "http://localhost:5000/api";

function formatType(type: string) {
  return type
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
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
    facilities.push({
      label: "Projector",
      value: resource.projector ? "Available" : "Not Available"
    });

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

    facilities.push({
      label: "Sound System",
      value: resource.soundSystem ? "Available" : "Not Available"
    });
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

export default function ResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchResources() {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                window.location.href = "/";
                return;
            }

            const response = await fetch(`${API_URL}/resources`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Failed to fetch resources");
            }

            const data = await response.json();
            setResources(data);
        } catch (err) {
            console.error(err);
            setError("Unable to load campus resources.");
        } finally {
            setLoading(false);
        }
    }

    fetchResources();
}, []);

  const filteredResources = resources.filter((resource) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      resource.name.toLowerCase().includes(searchText) ||
      (resource.roomNo ?? "").toLowerCase().includes(searchText) ||
      (resource.location ?? "").toLowerCase().includes(searchText) ||
      (resource.department ?? "").toLowerCase().includes(searchText);

    const matchesFilter =
      filter === "ALL" || resource.type === filter;

    return matchesSearch && matchesFilter;
  });

  return (
    <main className="min-h-screen bg-[#F5F8FC] relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[520px] h-[520px] bg-emerald-100/40 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-[460px] h-[460px] bg-blue-100/40 rounded-full blur-3xl" />

      <nav className="relative z-10 bg-white/90 backdrop-blur-xl border-b border-[#E5EAF1]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-[72px] flex justify-between items-center">
          <div
            onClick={() => (window.location.href = "/dashboard")}
            className="flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center text-white font-bold shadow-lg shadow-emerald-100">
              SR
            </div>

            <div>
              <h1 className="text-xl font-bold text-[#182033]">
                SmartReserve
              </h1>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#8B96A8]">
                Campus Resources
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => (window.location.href = "/dashboard")}
              className="px-4 py-2.5 rounded-xl text-sm text-[#68748A] hover:bg-[#F0F4F8] hover:text-[#1F2A3D] transition"
            >
              Dashboard
            </button>

            <button className="px-4 py-2.5 rounded-xl bg-[#ECFDF5] text-emerald-700 text-sm font-semibold">
              Resources
            </button>
          </div>
        </div>
      </nav>

      <section className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 py-10">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {resources.length} campus resources
          </span>

          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-[#182033] mt-5">
            Campus resources
          </h2>

          <p className="text-[#707C90] mt-3 text-base leading-7">
            Explore campus facilities and find resources that match your requirements.
          </p>
        </div>

        <div className="mt-9 bg-white border border-[#E4E9F0] rounded-3xl p-4 shadow-sm">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="flex-1 relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94A0B2]">
                ⌕
              </span>

              <input
                type="text"
                placeholder="Search by resource, department, room or location..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-12 pl-11 pr-4 rounded-xl bg-[#F7F9FC] border border-[#E2E7EE] text-[#1B263B] placeholder:text-[#9AA4B4] focus:outline-none focus:border-emerald-400"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="lg:w-64 h-12 px-4 rounded-xl bg-[#F7F9FC] border border-[#E2E7EE] text-[#263247] focus:outline-none focus:border-emerald-400"
            >
              <option value="ALL">All Resources</option>
              <option value="LAB">Labs</option>
              <option value="SEMINAR_HALL">Seminar Halls</option>
              <option value="AUDITORIUM">Auditoriums</option>
              <option value="MEETING_ROOM">Meeting Rooms</option>
              <option value="CONFERENCE_ROOM">Conference Rooms</option>
              <option value="CLASSROOM">Classrooms</option>
              <option value="LIBRARY">Libraries</option>
              <option value="COMPUTER_CENTRE">Computer Centres</option>
              <option value="RESEARCH_LAB">Research Labs</option>
              <option value="WORKSHOP">Workshops</option>
              <option value="SPORTS_FACILITY">Sports Facilities</option>
            </select>
          </div>
        </div>

        {!loading && !error && (
          <div className="flex items-center justify-between mt-7">
            <p className="text-sm text-[#718096]">
              Showing{" "}
              <span className="font-semibold text-[#253047]">
                {filteredResources.length}
              </span>{" "}
              resource{filteredResources.length !== 1 ? "s" : ""}
            </p>

            <span className="text-xs text-[#8B96A8]">
              Connected to PostgreSQL
            </span>
          </div>
        )}

        {loading && (
          <div className="py-20 text-center">
            <div className="w-10 h-10 mx-auto rounded-full border-2 border-emerald-100 border-t-emerald-500 animate-spin" />
            <p className="text-sm text-[#7D899B] mt-4">
              Loading campus resources...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="mt-6 bg-red-50 border border-red-100 rounded-2xl px-5 py-4 text-sm text-red-600">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 mt-5">
            {filteredResources.map((resource) => {
              const facilities = getFacilities(resource);

              return (
                <div
                  key={resource.id}
                  className="group bg-white border border-[#E4E9F0] rounded-3xl p-5 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-emerald-200 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] uppercase tracking-[0.16em] font-semibold text-emerald-600">
                        {formatType(resource.type)}
                      </span>

                      <h3 className="text-lg font-bold text-[#1C273B] mt-2 leading-snug">
                        {resource.name}
                      </h3>

                      <p className="text-xs text-[#8A95A8] mt-1.5">
                        {resource.department || "Campus"}
                      </p>
                    </div>

                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      →
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-5">
                    <div className="bg-[#F7F9FC] rounded-xl px-3.5 py-3">
                      <p className="text-[10px] uppercase tracking-wider text-[#8D98AA]">
                        Room
                      </p>
                      <p className="text-sm font-semibold text-[#263247] mt-1">
                        {resource.roomNo ?? "Not specified"}
                      </p>
                    </div>

                    <div className="bg-[#F7F9FC] rounded-xl px-3.5 py-3">
                      <p className="text-[10px] uppercase tracking-wider text-[#8D98AA]">
                        Capacity
                      </p>
                      <p className="text-sm font-semibold text-[#263247] mt-1">
                        {resource.capacity ?? "Not specified"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 bg-[#F7F9FC] rounded-xl px-3.5 py-3">
                    <p className="text-[10px] uppercase tracking-wider text-[#8D98AA]">
                      Location
                    </p>
                    <p className="text-sm font-medium text-[#263247] mt-1">
                      {resource.location ?? "Not specified"}
                    </p>
                  </div>

                  <div className="mt-5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#657187] mb-3">
                      Available Facilities
                    </h4>

                    {facilities.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2">
                        {facilities.map((facility) => (
                          <div
                            key={facility.label}
                            className="bg-[#F7F9FC] rounded-xl px-3 py-2.5"
                          >
                            <p className="text-[10px] text-[#8D98AA]">
                              {facility.label}
                            </p>
                            <p className="text-xs font-semibold text-[#263247] mt-1 break-words">
                              {facility.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#8A95A8] bg-[#F7F9FC] rounded-xl p-3">
                        Facility details not available for this resource.
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() =>
                      (window.location.href =
                        `/bookings?resourceId=${resource.id}`)
                    }
                    className="w-full mt-5 h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-blue-600 text-white text-sm font-semibold shadow-lg shadow-emerald-100 hover:shadow-xl transition"
                  >
                    View & Reserve
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {!loading && !error && filteredResources.length === 0 && (
          <div className="bg-white border border-[#E4E9F0] rounded-3xl p-16 text-center mt-5">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 text-2xl">
              ⌕
            </div>

            <h3 className="text-lg font-semibold text-[#263247] mt-4">
              No resources found
            </h3>

            <p className="text-sm text-[#7B8799] mt-2">
              Try another resource name, room, department or location.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
