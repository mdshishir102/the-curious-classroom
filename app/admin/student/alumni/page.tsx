"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CircleCheck,
  GraduationCap,
  LoaderCircle,
  RotateCcw,
  Search,
  Users,
  X,
} from "lucide-react";
import { adminFetch } from "@/lib/adminFetch";
import { CLASSES, levelOf, type ClassName, type Level } from "@/lib/promotion";

type Alumnus = {
  id: number;
  student_id: string | null;
  student_name: string | null;
  class: string | null;
  batch: string | null;
  passed_out_year: number | null;
  passed_out_level: string | null;
};

function levelOfAlumnus(a: Alumnus): Level | null {
  if (a.passed_out_level === "SSC" || a.passed_out_level === "HSC") {
    return a.passed_out_level;
  }
  return levelOf(a.class || "");
}

export default function AlumniPage() {
  const [alumni, setAlumni] = useState<Alumnus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [level, setLevel] = useState<Level>("HSC");
  const [yearFilter, setYearFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [notice, setNotice] = useState("");

  const [target, setTarget] = useState<Alumnus | null>(null);
  const [toClass, setToClass] = useState<ClassName>("Class 11");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await adminFetch<{ students: Alumnus[] }>(
        "/api/admin/promotion/alumni",
        {}
      );
      setAlumni(res.students || []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!target) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) setTarget(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [target, submitting]);

  const counts = useMemo(() => {
    const c = { SSC: 0, HSC: 0 };
    alumni.forEach((a) => {
      const l = levelOfAlumnus(a);
      if (l) c[l] += 1;
    });
    return c;
  }, [alumni]);

  const inLevel = useMemo(
    () => alumni.filter((a) => levelOfAlumnus(a) === level),
    [alumni, level]
  );

  const years = useMemo(() => {
    const set = new Set<number>();
    inLevel.forEach((a) => {
      if (a.passed_out_year) set.add(a.passed_out_year);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [inLevel]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inLevel.filter((a) => {
      if (yearFilter !== "all" && String(a.passed_out_year) !== yearFilter) {
        return false;
      }
      if (!q) return true;
      return [a.student_name, a.student_id, a.batch]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [inLevel, yearFilter, search]);

  const yearNum = Number(year);
  const yearValid =
    Number.isInteger(yearNum) && yearNum >= 2000 && yearNum <= 2100;

  function changeLevel(l: Level) {
    if (l === level) return;
    setLevel(l);
    setYearFilter("all");
    setSearch("");
  }

  function openReadmit(a: Alumnus) {
    setSubmitError("");
    setToClass(levelOfAlumnus(a) === "SSC" ? "Class 11" : "Class 12");
    setTarget(a);
  }

  async function confirmReadmit() {
    if (!target || !yearValid || submitting) return;

    setSubmitting(true);
    setSubmitError("");

    try {
      await adminFetch("/api/admin/promotion/readmit", {
        studentId: target.id,
        toClass,
        year: yearNum,
        confirmed: true,
      });

      setNotice(
        `${target.student_name || "ছাত্র"} আবার ${toClass}-এ ভর্তি হয়েছে।`
      );
      setTarget(null);
      await load();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Re-admit failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#080D19] px-4 py-8 text-white">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/admin/student/promote"
          className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Promote page-এ ফিরে যাও
        </Link>

        <div className="mt-6">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-blue-400" />
            <span className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-300">
              Students
            </span>
          </div>
          <h1 className="mt-3 text-4xl font-bold">Alumni</h1>
          <p className="mt-2 text-sm text-slate-400">
            যারা কোর্স শেষ করে Passed Out হয়েছে। দরকার হলে এখান থেকে আবার ভর্তি করা
            যায়।
          </p>
        </div>

        {notice && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-5 py-4 text-sm text-emerald-200">
            <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="flex-1 font-semibold">{notice}</p>
            <button
              onClick={() => setNotice("")}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {(["SSC", "HSC"] as Level[]).map((l) => (
            <button
              key={l}
              onClick={() => changeLevel(l)}
              className={`inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
                level === l
                  ? "border-blue-400/50 bg-blue-500/15 text-blue-200"
                  : "border-white/[0.09] bg-[#101A2C] text-slate-300 hover:border-white/20"
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              {l}
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs">
                {counts[l]}
              </span>
            </button>
          ))}
        </div>

        {loading && (
          <div className="mt-6 flex items-center justify-center gap-3 rounded-2xl border border-white/[0.09] bg-[#101A2C] py-12 text-slate-400">
            <LoaderCircle className="h-5 w-5 animate-spin" />
            লোড হচ্ছে...
          </div>
        )}

        {!loading && error && (
          <div className="mt-6 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-5 py-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {!loading && !error && inLevel.length === 0 && (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-3xl border border-dashed border-white/[0.12] bg-[#0D1526] py-16 text-slate-500">
            <Users className="h-10 w-10" />
            <p className="text-sm">
              {level}-এ এখনো কোনো Passed Out ছাত্র নেই।
            </p>
          </div>
        )}

        {!loading && !error && inLevel.length > 0 && (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.09] bg-[#0D1526] px-5 py-3">
              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="নাম, ID বা batch দিয়ে খোঁজো"
                  className="w-full rounded-xl border border-white/[0.09] bg-[#101A2C] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-400/50 focus:outline-none"
                />
              </div>

              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="rounded-xl border border-white/[0.09] bg-[#101A2C] px-4 py-2 text-sm text-white focus:border-blue-400/50 focus:outline-none"
              >
                <option value="all">সব সাল</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>

              <span className="text-sm text-slate-400">
                <b className="text-white">{visible.length}</b> জন
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {visible.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#0D1526] py-10 text-center text-sm text-slate-500">
                  কোনো ছাত্র মিলছে না।
                </div>
              )}

              {visible.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/[0.09] bg-[#101A2C] px-5 py-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400/15 text-sm font-bold text-amber-200">
                    {(a.student_name || "?").trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{a.student_name}</p>
                    <p className="text-sm text-slate-400">
                      ID: {a.student_id} • {a.batch}
                    </p>
                  </div>
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
                    {levelOfAlumnus(a)} • {a.passed_out_year ?? "—"}
                  </span>
                  <button
                    onClick={() => openReadmit(a)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] px-4 py-2 text-sm font-semibold text-slate-300 transition hover:border-blue-400/40 hover:text-blue-200"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Re-admit
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {target && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => !submitting && setTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/[0.1] bg-[#0D1526] p-6 shadow-2xl shadow-black/60"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">আবার ভর্তি করবে?</h2>
                <p className="mt-1 text-sm text-slate-400">
                  {target.student_name} ({target.student_id}) • {target.batch}
                </p>
              </div>
              <button
                onClick={() => setTarget(null)}
                disabled={submitting}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5">
              <label className="text-sm font-semibold text-slate-200">
                কোন class-এ ভর্তি হবে
              </label>
              <select
                value={toClass}
                onChange={(e) => setToClass(e.target.value as ClassName)}
                className="mt-2 w-full rounded-xl border border-white/[0.09] bg-[#101A2C] px-4 py-2.5 text-sm text-white focus:border-blue-400/50 focus:outline-none"
              >
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <label className="text-sm font-semibold text-slate-200">
                শিক্ষাবর্ষ (সাল)
              </label>
              <input
                type="number"
                min={2000}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="mt-2 w-full rounded-xl border border-white/[0.09] bg-[#101A2C] px-4 py-2.5 text-sm text-white focus:border-blue-400/50 focus:outline-none"
              />
              {!yearValid && (
                <p className="mt-1 text-xs text-rose-300">
                  2000 থেকে 2100-এর মধ্যে একটা সাল দাও।
                </p>
              )}
            </div>

            <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              Batch বদলাবে না। Re-admit করা ছাত্র History page-এ দেখাবে না এবং
              সেটা Undo করা যাবে না।
            </p>

            {submitError && (
              <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {submitError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setTarget(null)}
                disabled={submitting}
                className="rounded-xl border border-white/[0.09] px-5 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
              >
                বাতিল
              </button>
              <button
                onClick={confirmReadmit}
                disabled={!yearValid || submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
                {submitting ? "হচ্ছে..." : "ভর্তি করো"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}