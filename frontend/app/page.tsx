
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const API_URL = "http://localhost:5000/api";

const departments = [
  "CSE",
  "IT",
  "ECE",
  "EEE",
  "CIVIL",
  "MECHANICAL",
  "AIML",
  "DS"
];

export default function Home() {
  const router = useRouter();

  const [isLogin, setIsLogin] = useState(true);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("STUDENT");
  const [department, setDepartment] = useState("CSE");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const endpoint = isLogin
        ? `${API_URL}/auth/login`
        : `${API_URL}/auth/signup`;

      const body = isLogin
        ? {
            email,
            password
          }
        : {
            name,
            email,
            password,
            role,
            department
          };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Something went wrong"
        );
      }

      if (isLogin) {
        localStorage.setItem("token", data.token);
        localStorage.setItem(
          "user",
          JSON.stringify(data.user)
        );

        router.push("/dashboard");
      } else {
        setIsLogin(true);
        setName("");
        setEmail("");
        setPassword("");
        setRole("STUDENT");
        setDepartment("CSE");
        setError("");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page min-h-screen bg-[#F4F6FB] flex items-center justify-center px-5 py-10 relative overflow-hidden">

      <div className="absolute top-[-180px] left-[-150px] w-[420px] h-[420px] rounded-full bg-indigo-200/30 blur-3xl pointer-events-none" />

      <div className="absolute bottom-[-200px] right-[-140px] w-[500px] h-[500px] rounded-full bg-violet-200/30 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-[430px]">

        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 shadow-[0_12px_30px_rgba(79,70,229,0.25)]">
            <span className="text-white text-xl font-bold tracking-tight">
              SR
            </span>
          </div>

          <h1 className="mt-5 text-[34px] font-bold tracking-tight text-[#182033]">
            SmartReserve
          </h1>

          <p className="mt-2 text-[15px] text-[#737C90]">
            Intelligent campus resource management
          </p>
        </div>

        <div className="bg-white rounded-[28px] border border-[#E3E7EF] shadow-[0_25px_80px_rgba(27,39,67,0.12)] p-7 sm:p-9">

          <div className="flex items-center gap-1 p-1.5 bg-[#F1F3F8] rounded-2xl">

            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError("");
              }}
              className={`flex-1 py-3 rounded-xl text-sm font-semibold transition-all ${
                isLogin
                  ? "bg-white text-[#4854C7] shadow-[0_3px_10px_rgba(20,30,60,0.08)]"
                  : "text-[#7E879A] hover:text-[#3D465A]"
              }`}
            >
              Log in
            </button>

            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError("");
              }}
              className={`flex-1 py-3 rounded-xl text-sm font-semibold transition-all ${
                !isLogin
                  ? "bg-white text-[#4854C7] shadow-[0_3px_10px_rgba(20,30,60,0.08)]"
                  : "text-[#7E879A] hover:text-[#3D465A]"
              }`}
            >
              Sign up
            </button>

          </div>

          <div className="mt-8 mb-7">
            <h2 className="text-[25px] font-bold tracking-tight text-[#182033]">
              {isLogin
                ? "Welcome back"
                : "Create your account"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#788195]">
              {isLogin
                ? "Sign in to manage your campus reservations."
                : "Create an account to access SmartReserve."}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-5"
          >

            {!isLogin && (
              <div>
                <label className="block text-sm font-semibold text-[#354052] mb-2">
                  Full name
                </label>

                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Enter your full name"
                  className="login-input w-full h-[52px] px-4 rounded-xl border border-[#D9DEE8] bg-[#FAFBFD] text-[15px] text-[#182033] placeholder:text-[#9AA3B4] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-[#354052] mb-2">
                Email
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@college.edu"
                className="login-input w-full h-[52px] px-4 rounded-xl border border-[#D9DEE8] bg-[#FAFBFD] text-[15px] text-[#182033] placeholder:text-[#9AA3B4] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-[#354052]">
                  Password
                </label>

                {isLogin && (
                  <span className="text-xs font-medium text-[#6671D5]">
                    Secure access
                  </span>
                )}
              </div>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter your password"
                className="login-input w-full h-[52px] px-4 rounded-xl border border-[#D9DEE8] bg-[#FAFBFD] text-[15px] text-[#182033] placeholder:text-[#9AA3B4] focus:outline-none"
              />
            </div>

            {!isLogin && (
              <>
                <div>
                  <label className="block text-sm font-semibold text-[#354052] mb-2">
                    Role
                  </label>

                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="login-input w-full h-[52px] px-4 rounded-xl border border-[#D9DEE8] bg-[#FAFBFD] text-[15px] text-[#182033] focus:outline-none"
                  >
                    <option value="STUDENT">Student</option>
                    <option value="FACULTY">Faculty</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#354052] mb-2">
                    Department
                  </label>

                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    required
                    className="login-input w-full h-[52px] px-4 rounded-xl border border-[#D9DEE8] bg-[#FAFBFD] text-[15px] text-[#182033] focus:outline-none"
                  >
                    <option value="">Select your department</option>

                    {departments.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-sm text-red-600">
                  {error}
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[52px] rounded-xl bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] hover:from-[#4338CA] hover:to-[#6D28D9] text-white text-[15px] font-semibold shadow-[0_12px_24px_rgba(79,70,229,0.20)] transition-all disabled:opacity-60 disabled:cursor-not-allowed mt-2"
            >
              {loading
                ? "Please wait..."
                : isLogin
                ? "Log in"
                : "Create account"}
            </button>

          </form>

          <div className="mt-7 pt-6 border-t border-[#ECEEF3]">
            <p className="text-center text-sm text-[#7B8498]">
              {isLogin
                ? "Don't have an account? "
                : "Already have an account? "}

              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setError("");
                }}
                className="font-semibold text-[#4F46E5] hover:text-[#7C3AED]"
              >
                {isLogin ? "Sign up" : "Log in"}
              </button>
            </p>
          </div>

        </div>

        <p className="text-center text-xs text-[#9AA3B4] mt-6">
          SmartReserve · Campus Resource Management Platform
        </p>

      </div>
    </main>
  );
}
