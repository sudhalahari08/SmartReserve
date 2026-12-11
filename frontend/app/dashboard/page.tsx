
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (!token || !storedUser) {
      router.push("/");
      return;
    }

    try {
      setUser(JSON.parse(storedUser));
    } catch {
      localStorage.removeItem("user");
      router.push("/");
    }
  }, [router]);

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/");
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-[#F4F7FB] flex items-center justify-center">
        <p className="text-[#738097] text-sm">
          Loading dashboard...
        </p>
      </main>
    );
  }

  const cards = [
    {
      title: "Resources",
      desc: "Browse and discover campus resources.",
      action: "View resources",
      path: "/resources",
      icon: "⌂",
      accent: "from-[#2563EB] to-[#0EA5E9]",
    },
    {
      title: "My Bookings",
      desc: "View your bookings and track their approval status.",
      action: "View my bookings",
      path: "/my-bookings?view=mine",
      icon: "◫",
      accent: "from-[#7C3AED] to-[#A855F7]",
    },
    {
      title: "Notifications",
      desc: "Check booking approvals and updates.",
      action: "View notifications",
      path: "/notifications",
      icon: "◉",
      accent: "from-[#0F766E] to-[#14B8A6]",
    },
  ];

  const adminCards = [
    {
      title: "Manage Bookings",
      desc: "Review, approve or reject booking requests across departments.",
      action: "Manage requests",
      path: "/my-bookings?view=manage",
      icon: "✓",
      accent: "from-[#EA580C] to-[#F59E0B]",
    },
  ];

  const visibleCards =
    user.role === "ADMIN"
      ? [
          ...cards.filter(
            (card) => card.title !== "My Bookings"
          ),
          ...adminCards,
        ]
      : cards;

  return (
    <main className="min-h-screen bg-[#F4F7FB] relative overflow-hidden">

      <div className="absolute -top-40 -right-32 w-[450px] h-[450px] bg-blue-100/60 rounded-full blur-3xl" />

      <div className="absolute bottom-[-220px] -left-40 w-[500px] h-[500px] bg-violet-100/50 rounded-full blur-3xl" />

      <nav className="relative z-10 bg-white/90 backdrop-blur-xl border-b border-[#E8ECF2]">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-[72px] flex items-center justify-between">

          <div
            onClick={() => router.push("/dashboard")}
            className="flex items-center gap-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-200">
              <span className="text-white font-bold text-sm">
                SR
              </span>
            </div>

            <div>
              <h1 className="text-xl font-bold text-[#182033]">
                SmartReserve
              </h1>

              <p className="text-[10px] uppercase tracking-[0.18em] text-[#8A94A6]">
                Campus Resource Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">

            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold text-[#253047]">
                {user.name}
              </p>

              <p className="text-xs text-[#8A94A6]">
                {user.role}
              </p>
            </div>

            <button
              onClick={logout}
              className="px-4 py-2.5 rounded-xl border border-[#E0E5ED] bg-white text-sm font-medium text-[#59657A] hover:border-[#CBD3DF] hover:text-[#273247] hover:shadow-sm transition"
            >
              Log out
            </button>

          </div>
        </div>
      </nav>

      <section className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 py-10">

        <div className="max-w-3xl">

          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Campus workspace
          </span>

          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-[#182033] mt-5">
            Welcome, {user.name}
          </h2>

          <p className="text-[#707C90] mt-3 text-base leading-7">
            Manage campus resources and reservations from one place.
          </p>

        </div>

        <div className="grid md:grid-cols-3 gap-4 mt-9">

          <div className="bg-white rounded-2xl border border-[#E7EBF2] p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wider text-[#8994A7]">
              Resources
            </p>

            <p className="text-3xl font-bold text-[#182033] mt-2">
              120
            </p>

            <p className="text-xs text-[#8994A7] mt-1">
              Campus resources available
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E7EBF2] p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wider text-[#8994A7]">
              Smart checks
            </p>

            <p className="text-3xl font-bold text-[#0F766E] mt-2">
              ON
            </p>

            <p className="text-xs text-[#8994A7] mt-1">
              Capacity and conflict validation
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E7EBF2] p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wider text-[#8994A7]">
              Role
            </p>

            <p className="text-3xl font-bold text-[#7C3AED] mt-2">
              {user.role}
            </p>

            <p className="text-xs text-[#8994A7] mt-1">
              Current access level
            </p>
          </div>

        </div>

        <div className="mt-10">

          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#8A94A6]">
              Quick access
            </p>

            <h3 className="text-2xl font-bold text-[#182033] mt-2">
              Your workspace
            </h3>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5 mt-5">

            {visibleCards.map((card) => (
              <button
                key={card.title}
                onClick={() => router.push(card.path)}
                className="group text-left bg-white rounded-3xl border border-[#E4E9F0] p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all"
              >

                <div className="flex items-start justify-between">

                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${card.accent} flex items-center justify-center text-white text-xl shadow-lg`}
                  >
                    {card.icon}
                  </div>

                  <span className="text-[#ADB5C3] group-hover:text-[#4F46E5] text-xl transition">
                    →
                  </span>

                </div>

                <h4 className="text-lg font-bold text-[#1D273B] mt-6">
                  {card.title}
                </h4>

                <p className="text-sm text-[#7A8699] leading-6 mt-2">
                  {card.desc}
                </p>

                <div className="mt-5 text-sm font-semibold text-[#4F46E5]">
                  {card.action}
                </div>

              </button>
            ))}

          </div>
        </div>

        <div className="mt-10 bg-gradient-to-r from-[#EEF5FF] to-[#F6F0FF] border border-[#E0E8F7] rounded-3xl p-6">

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">

            <div>
              <p className="text-sm font-semibold text-[#26334A]">
                SmartReserve intelligence
              </p>

              <p className="text-sm text-[#718096] mt-1">
                Resource data, reservation requests and conflict validation are connected through your backend.
              </p>
            </div>

            <button
              onClick={() => router.push("/resources")}
              className="shrink-0 px-5 py-3 rounded-xl bg-[#4F46E5] text-white text-sm font-semibold hover:bg-[#4338CA] shadow-lg shadow-indigo-200 transition"
            >
              Explore resources
            </button>

          </div>

        </div>

      </section>
    </main>
  );
}
