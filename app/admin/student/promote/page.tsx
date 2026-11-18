"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  GraduationCap,
  History,
  LoaderCircle,
  Rocket,
  Search,
  TriangleAlert,
  Users,
  X,
  Award,
} from "lucide-react";
import { adminFetch } from "@/lib/adminFetch";
import { CLASSES, TARGET, type ClassName } from "@/lib/promotion";

type StudentRow = {
  id: number;
  student_id: string | null;
  student_name: string | null;
  class: string | null;
  batch: string | null;
  login_enabled: boolean | null;
  is_locked: boolean | null;
  device_locked: boolean | null;
};

type PreviewResult = {
  from_class: string;
  to_class: string;
  graduate: boolean;
  will_update: number;
  students: {
    id: number;
    student_id: string | null;
    student_name: string | null;
    batch: string | null;
  }[];
  skipped_ids: number[];
};

type PromoteResult = {
  batch_id: string;
  updated: number;
  to_class: string;
  graduate: boolean;
};

type DoneInfo = PromoteResult & { expected: number; from: string };

function isFlagged(s: StudentRow) {
  return (
    s.login_enabled === false || s.is_locked === true || s.device_locked === true
  );
}

export default function PromoteStudentsPage() {
  const [className, setClassName] = useState<ClassName>("Class 11");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");

  const [done, setDone] = useState<DoneInfo | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [ack, setAck] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      setSelected(new Set());

      try {
        const res = await adminFetch<{ students: StudentRow[] }>(
          "/api/admin/promotion/students",
          { className }
        );
        if (!cancelled) setStudents(res.students || []);
      } catch (err) {
        if (!cancelled) {
          setStudents([]);
          setError(err instanceof Error ? err.message : "Something went wrong");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [className, reloadKey]);

  useEffect(() => {
    if (!modalOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) setModalOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, submitting]);

  const target = TARGET[className];
  const isGraduate = target === "Passed Out";

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      [s.student_name, s.student_id, s.batch]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [students, search]);

  const studentMap = useMemo(() => {
    const m = new Map<number, StudentRow>();
    students.forEach((s) => m.set(s.id, s));
    return m;
  }, [students]);

  const allVisibleSelected =
    visible.length > 0 && visible.every((s) => selected.has(s.id));

  const yearNum = Number(year);
  const yearValid =
    Number.isInteger(yearNum) && yearNum >= 2000 && yearNum <= 2100;

  const flaggedInPreview = preview
    ? preview.students.filter((p) => {
        const s = studentMap.get(p.id);
        return s ? isFlagged(s) : false;
      }).length
    : 0;

  function changeClass(c: ClassName) {
    if (c === className) return;
    setClassName(c);
    setSearch("");
    setDone(null);
  }

  function toggleOne(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) visible.forEach((s) => next.delete(s.id));
      else visible.forEach((s) => next.add(s.id));
      return next;
    });
  }

  async function openReview() {
    if (selected.size === 0) return;

    setModalOpen(true);
    setPreview(null);
    setPreviewError("");
    setSubmitError("");
    setAck(false);
    setPreviewLoading(true);

    try {
      const res = await adminFetch<{ preview: PreviewResult }>(
        "/api/admin/promotion/preview",
        { className, ids: Array.from(selected) }
      );
      setPreview(res.preview);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "Preview failed");
    } finally {
      setPreviewLoading(false);
    }
  }

  function closeModal() {
    if (submitting) return;
    setModalOpen(false);
  }

  async function confirmPromote() {
    if (!preview || preview.will_update === 0) return;
    if (!yearValid || !ack || submitting) return;

    setSubmitting(true);
    setSubmitError("");

    try {
      const res = await adminFetch<{ result: PromoteResult }>(
        "/api/admin/promotion/promote",
        {
          className,
          ids: preview.students.map((p) => p.id),
          year: yearNum,
          confirmed: true,
        }
      );

      setDone({
        ...res.result,
        expected: preview.will_update,
        from: className,
      });
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Promotion failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#080D19] px-4 py-8 text-white">
      <div className="mx-auto max-w-5xl">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/student"
            className="inline-flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Student Management-এ ফিরে যাও
          </Link>






               <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/student/alumni"
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#101A2C] px-4 py-2 text-sm font-semibold text-slate-300 transition hover:border-white/20 hover:text-white"
            >
              <Award className="h-4 w-4" />
              Alumni
            </Link>
            <Link
              href="/admin/student/promote/history"
              className="inline-flex items-center gap-2 rounded-xl border border-white/[0.09] bg-[#101A2C] px-4 py-2 text-sm font-semibold text-slate-300 transition hover:border-white/20 hover:text-white"
            >
              <History className="h-4 w-4" />
              History
            </Link>
          </div>






        </div>

        {/* Header */}
        <div className="mt-6">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-blue-400" />
            <span className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-300">
              Students
            </span>
          </div>
          <h1 className="mt-3 text-4xl font-bold">Promote Students</h1>
          <p className="mt-2 text-sm text-slate-400">
            নতুন শিক্ষাবর্ষে ছাত্র-ছাত্রীদের পরের class-এ তোলো। যাদের select করবে না,
            তারা আগের class-এই থাকবে।
          </p>
        </div>

        {/* Success / warning banner */}
        {done && (
          <div
            className={`mt-6 flex items-start gap-3 rounded-2xl border px-5 py-4 ${
              done.updated === done.expected
                ? "border-emerald-400/30 bg-emerald-500/10"
                : "border-amber-400/30 bg-amber-500/10"
            }`}
          >
            {done.updated === done.expected ? (
              <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
            ) : (
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            )}
            <div className="min-w-0 flex-1 text-sm">
              <p
                className={`font-semibold ${
                  done.updated === done.expected
                    ? "text-emerald-200"
                    : "text-amber-200"
                }`}
              >
                {done.updated} জনকে {done.from} →{" "}
                {done.graduate ? "Passed Out" : done.to_class} করা হয়েছে।
              </p>
              {done.updated !== done.expected && (
                <p className="mt-1 text-amber-200/80">
                  {done.expected} জনের কথা ছিল, কিন্তু {done.updated} জন update
                  হয়েছে। বাকিদের অবস্থা বদলে গিয়েছিল। তালিকা আবার দেখে নাও।
                </p>
              )}
              <p className="mt-1 text-xs text-slate-400">
                Batch: {done.batch_id.slice(0, 8)}
              </p>
            </div>
            <button
              onClick={() => setDone(null)}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Class tabs */}
        <div className="mt-6 flex flex-wrap gap-3">
          {CLASSES.map((c) => (
            <button
              key={c}
              onClick={() => changeClass(c)}
              className={`inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
                className === c
                  ? "border-blue-400/50 bg-blue-500/15 text-blue-200"
                  : "border-white/[0.09] bg-[#101A2C] text-slate-300 hover:border-white/20"
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              {c}
            </button>
          ))}
        </div>

        {/* Stat cards */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.09] bg-[#101A2C] px-5 py-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">
              {className} • মোট ছাত্র
            </p>
            <p className="mt-1 flex items-center gap-2 text-2xl font-bold">
              <Users className="h-5 w-5 text-blue-300" />
              {students.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.09] bg-[#101A2C] px-5 py-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">
              নির্বাচিত
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-200">
              {selected.size}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.09] bg-[#101A2C] px-5 py-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">
              পরের ধাপ
            </p>
            <p className="mt-2 flex items-center gap-2">
              <ArrowRight className="h-4 w-4 text-slate-500" />
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  isGraduate
                    ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                    : "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                }`}
              >
                {target}
              </span>
            </p>
          </div>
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

        {!loading && !error && students.length === 0 && (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-3xl border border-dashed border-white/[0.12] bg-[#0D1526] py-16 text-slate-500">
            <Users className="h-10 w-10" />
            <p className="text-sm">এই class-এ কোনো ছাত্র নেই।</p>
          </div>
        )}

        {!loading && !error && students.length > 0 && (
          <>
            {/* Toolbar */}
            <div className="sticky top-3 z-20 mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.09] bg-[#0D1526]/95 px-5 py-3 shadow-lg shadow-black/40 backdrop-blur">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisible}
                  className="h-4 w-4 cursor-pointer accent-blue-500"
                />
                Select All
              </label>

              <div className="relative min-w-[200px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="নাম, ID বা batch দিয়ে খোঁজো"
                  className="w-full rounded-xl border border-white/[0.09] bg-[#101A2C] py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-400/50 focus:outline-none"
                />
              </div>

              <span className="text-sm text-slate-400">
                <b className="text-white">{selected.size}</b> / {students.length}{" "}
                জন
              </span>

              <button
                onClick={openReview}
                disabled={selected.size === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Rocket className="h-4 w-4" />
                Review &amp; Promote
              </button>
            </div>

            {/* Student list */}
            <div className="mt-3 space-y-3">
              {visible.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#0D1526] py-10 text-center text-sm text-slate-500">
                  খোঁজার সাথে কোনো ছাত্র মিলছে না।
                </div>
              )}

              {visible.map((s) => {
                const checked = selected.has(s.id);
                return (
                  <label
                    key={s.id}
                    className={`flex cursor-pointer items-center gap-4 rounded-2xl border px-5 py-4 transition ${
                      checked
                        ? "border-blue-400/40 bg-blue-500/10"
                        : "border-white/[0.09] bg-[#101A2C] hover:border-white/20"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOne(s.id)}
                      className="h-4 w-4 cursor-pointer accent-blue-500"
                    />
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-sm font-bold text-blue-200">
                      {(s.student_name || "?").trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{s.student_name}</p>
                      <p className="text-sm text-slate-400">
                        ID: {s.student_id} • {s.batch}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {s.login_enabled === false && (
                        <span className="rounded-full border border-rose-400/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
                          Disabled
                        </span>
                      )}
                      {(s.is_locked === true || s.device_locked === true) && (
                        <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                          Locked
                        </span>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Review & confirm modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[#0D1526] shadow-2xl shadow-black/60"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
              <h2 className="text-lg font-bold">Review &amp; Promote</h2>
              <button
                onClick={closeModal}
                disabled={submitting}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {previewLoading && (
                <div className="flex items-center justify-center gap-3 py-10 text-slate-400">
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                  যাচাই হচ্ছে...
                </div>
              )}

              {!previewLoading && previewError && (
                <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {previewError}
                </div>
              )}

              {!previewLoading && preview && (
                <>
                  <div className="rounded-2xl border border-blue-400/25 bg-blue-500/[0.07] px-4 py-4 text-center">
                    <p className="text-3xl font-bold">{preview.will_update}</p>
                    <p className="mt-1 text-sm text-slate-300">
                      জন ছাত্র • {preview.from_class}{" "}
                      <ArrowRight className="mx-1 inline h-3.5 w-3.5 text-slate-500" />
                      <b className="text-white">
                        {preview.graduate ? "Passed Out" : preview.to_class}
                      </b>
                    </p>
                  </div>

                  {preview.skipped_ids.length > 0 && (
                    <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                      {preview.skipped_ids.length} জন বাদ পড়বে (class বা অবস্থা
                      মিলছে না)।
                    </p>
                  )}

                  {flaggedInPreview > 0 && (
                    <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                      এদের মধ্যে {flaggedInPreview} জন Disabled/Locked। তারাও
                      promote হবে, তবে তাদের ID আগের মতোই বন্ধ থাকবে।
                    </p>
                  )}

                  {preview.graduate && (
                    <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                      Passed Out হলে তারা সব তালিকা থেকে সরে যাবে এবং student portal-এ
                      কোর্সের content দেখতে পাবে না। পরে Alumni page থেকে আবার ভর্তি
                      করা যাবে।
                    </p>
                  )}

                  <ul className="mt-4 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#101A2C] px-4 py-3 text-sm text-slate-300">
                    {preview.students.map((p) => (
                      <li key={p.id} className="flex justify-between gap-3">
                        <span className="truncate">{p.student_name}</span>
                        <span className="shrink-0 text-slate-500">
                          {p.student_id}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5">
                    <label className="text-sm font-semibold text-slate-200">
                      {preview.graduate
                        ? "Passed Out-এর সাল"
                        : "নতুন শিক্ষাবর্ষ (সাল)"}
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

                  <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-slate-300">
                    <input
                      type="checkbox"
                      checked={ack}
                      onChange={(e) => setAck(e.target.checked)}
                      className="mt-0.5 h-4 w-4 cursor-pointer accent-blue-500"
                    />
                    আমি যাচাই করেছি। এই {preview.will_update} জনকে promote করতে চাই।
                    (History থেকে পরে Undo করা যাবে।)
                  </label>

                  {submitError && (
                    <div className="mt-4 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                      {submitError}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-white/[0.08] px-6 py-4">
              <button
                onClick={closeModal}
                disabled={submitting}
                className="rounded-xl border border-white/[0.09] px-5 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
              >
                বাতিল
              </button>
              <button
                onClick={confirmPromote}
                disabled={
                  !preview ||
                  preview.will_update === 0 ||
                  !yearValid ||
                  !ack ||
                  submitting
                }
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Rocket className="h-4 w-4" />
                )}
                {submitting ? "হচ্ছে..." : "Promote করো"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}