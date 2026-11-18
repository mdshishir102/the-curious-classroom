"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, LoaderCircle, LogOut, TriangleAlert } from "lucide-react";
import { supabase } from "@/lib/supabase";

type View =
  | { state: "loading" }
  | { state: "passed_out"; year: number | null; level: string | null }
  | { state: "error"; message: string };

export default function CourseCompletePage() {
  const router = useRouter();
  const [view, setView] = useState<View>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;

        if (!token) {
          router.replace("/student/login");
          return;
        }

        const res = await fetch("/api/student/enrollment", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await res.json().catch(() => ({}));

        if (cancelled) return;

        if (!res.ok || result.success !== true) {
          setView({
            state: "error",
            message: result?.error || "তথ্য আনা যায়নি। একটু পরে আবার চেষ্টা করো।",
          });
          return;
        }

        if (result.status === "passed_out") {
          setView({
            state: "passed_out",
            year: result.passedOutYear ?? null,
            level: result.passedOutLevel ?? null,
          });
          return;
        }

        if (result.status === "active") {
          router.replace("/student/dashboard");
          return;
        }

        setView({
          state: "error",
          message: "এই account-এর জন্য এই পাতা প্রযোজ্য নয়।",
        });
      } catch {
        if (!cancelled) {
          setView({
            state: "error",
            message: "Internet সংযোগ যাচাই করে আবার চেষ্টা করো।",
          });
        }
      }
    }

    check();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function logout() {
    await supabase.auth.signOut();
    localStorage.removeItem("student");
    localStorage.removeItem("student_id");
    localStorage.removeItem("session_version");
    window.location.href = "/student/login";
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080D19] px-4 py-10 text-white">
      <div className="w-full max-w-md">
        {view.state === "loading" && (
          <div className="flex flex-col items-center gap-4 text-slate-400">
            <LoaderCircle className="h-8 w-8 animate-spin text-blue-400" />
            <p className="text-sm">লোড হচ্ছে...</p>
          </div>
        )}

        {view.state === "error" && (
          <div className="rounded-3xl border border-white/[0.09] bg-[#101A2C] p-8 text-center shadow-[0_16px_50px_rgba(0,0,0,0.25)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/20 bg-rose-500/10">
              <TriangleAlert className="h-7 w-7 text-rose-300" />
            </div>
            <p className="mt-5 text-sm text-slate-300">{view.message}</p>
            <button
              onClick={logout}
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/[0.09] px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/5"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        )}

        {view.state === "passed_out" && (
          <div className="rounded-3xl border border-white/[0.09] bg-[#101A2C] p-8 text-center shadow-[0_16px_50px_rgba(0,0,0,0.25)]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-500/10">
              <GraduationCap className="h-8 w-8 text-amber-300" />
            </div>

            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.25em] text-amber-300">
              Course Complete
            </p>
            <h1 className="mt-2 text-2xl font-bold">অভিনন্দন! তোমার কোর্স শেষ হয়েছে</h1>

            {(view.level || view.year) && (
              <p className="mt-3 inline-block rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1 text-xs font-semibold text-amber-300">
                {view.level ? `${view.level}` : ""}
                {view.level && view.year ? " • " : ""}
                {view.year ?? ""}
              </p>
            )}

            <p className="mt-5 text-sm leading-relaxed text-slate-400">
              The Curious Classroom-এর সাথে থাকার জন্য ধন্যবাদ। এখন থেকে class,
              notes বা recorded lecture দেখা যাবে না। আবার ভর্তি হতে চাইলে আমাদের
              সাথে যোগাযোগ করো।
            </p>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                href="/contact"
                className="rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-400"
              >
                যোগাযোগ করো
              </Link>
              <button
                onClick={logout}
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/5"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}