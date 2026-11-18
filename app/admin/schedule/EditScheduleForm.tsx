"use client";

import { useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  AlertCircle,
  Ban,
  Loader2,
  RotateCcw,
  Timer,
  Trash2,
} from "lucide-react";

/* ---------- types ---------- */

export type EditableSchedule = {
  id: string | number;
  class_name: string;
  subject: string;
  schedule_date: string | null;
  days: string[] | null;
  start_time: string | null;
  end_time: string | null;
  topic: string | null;
  status: string | null;
};

type Busy = "save" | "cancel" | "restore" | "delete" | null;

/* ---------- config ---------- */

// AddScheduleForm.tsx-এর CHECK_ALL_CLASSES-এর সাথে একই মান রাখুন
const CHECK_ALL_CLASSES = false;

const inputCls =
  "w-full rounded-xl border border-slate-700 bg-[#0a1020] px-4 py-3 text-white " +
  "placeholder:text-slate-500 outline-none transition [color-scheme:dark] " +
  "focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const labelCls = "mb-1.5 block text-sm font-medium text-slate-300";

/* ---------- helpers ---------- */

function getDhakaToday() {
  return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function getDayName(dateStr: string) {
  if (!dateStr) return "";
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

function toMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ap}`;
}

function formatDuration(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ");
}

/* ---------- component ---------- */

export default function EditScheduleForm({
  schedule,
  onSuccess,
}: {
  schedule: EditableSchedule;
  onSuccess: () => void;
}) {
  const [scheduleDate, setScheduleDate] = useState(
    schedule.schedule_date?.slice(0, 10) ?? ""
  );
  const [startTime, setStartTime] = useState(
    schedule.start_time?.slice(0, 5) ?? ""
  );
  const [endTime, setEndTime] = useState(schedule.end_time?.slice(0, 5) ?? "");
  const [topic, setTopic] = useState(schedule.topic ?? "");

  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isCancelled = schedule.status?.toLowerCase() === "cancelled";
  const day = useMemo(() => getDayName(scheduleDate), [scheduleDate]);

  const timeError =
    startTime && endTime && toMinutes(endTime) <= toMinutes(startTime)
      ? "End Time অবশ্যই Start Time-এর পরে হতে হবে"
      : "";

  const duration =
    startTime && endTime && !timeError
      ? toMinutes(endTime) - toMinutes(startTime)
      : 0;

  const isPastDate = scheduleDate && scheduleDate < getDhakaToday();

  const canSave =
    !busy && scheduleDate && startTime && endTime && topic.trim() && !timeError;

  /* ---- overlap চেক (নিজের ক্লাস বাদ দিয়ে) ---- */
  async function findConflict(
    date: string,
    start: string,
    end: string
  ): Promise<string | null> {
    let query = supabase
      .from("class_schedules")
      .select("class_name, subject, start_time, end_time, status")
      .eq("schedule_date", date)
      .neq("id", schedule.id);

    if (!CHECK_ALL_CLASSES) query = query.eq("class_name", schedule.class_name);

    const { data, error } = await query;
    if (error) throw error;

    const newStart = toMinutes(start);
    const newEnd = toMinutes(end);

    const clash = (data ?? []).find((row) => {
      if (row.status?.toLowerCase() === "cancelled") return false;
      if (!row.start_time || !row.end_time) return false;
      const s = toMinutes(row.start_time.slice(0, 5));
      const e = toMinutes(row.end_time.slice(0, 5));
      return s < newEnd && e > newStart;
    });

    if (!clash) return null;

    return `${clash.class_name} · ${clash.subject} (${formatTime(
      clash.start_time.slice(0, 5)
    )} - ${formatTime(clash.end_time.slice(0, 5))})`;
  }

  /* ---- DB helpers (RLS-এ চুপচাপ আটকে গেলেও ধরা পড়বে) ---- */
  async function updateRow(values: Record<string, unknown>) {
    const { data, error } = await supabase
      .from("class_schedules")
      .update(values)
      .eq("id", schedule.id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0)
      throw new Error(
        "কোনো রো আপডেট হয়নি। Supabase-এর RLS policy-তে update অনুমতি আছে কি না দেখুন।"
      );
  }

  async function deleteRow() {
    const { data, error } = await supabase
      .from("class_schedules")
      .delete()
      .eq("id", schedule.id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0)
      throw new Error(
        "ডিলিট হয়নি। Supabase-এর RLS policy-তে delete অনুমতি আছে কি না দেখুন।"
      );
  }

  /* ---- সব অ্যাকশনের একই wrapper ---- */
  async function run(key: Exclude<Busy, null>, action: () => Promise<void>) {
    if (busy) return;
    setError("");
    setBusy(key);

    try {
      await action();
      onSuccess(); // EditButton modal বন্ধ করে লিস্ট রিফ্রেশ করবে
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন।");
    } finally {
      setBusy(null);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;

    run("save", async () => {
      if (!isCancelled) {
        const conflict = await findConflict(scheduleDate, startTime, endTime);
        if (conflict) {
          throw new Error(`এই সময়ে আগে থেকেই ক্লাস আছে: ${conflict}`);
        }
      }

      await updateRow({
        schedule_date: scheduleDate,
        days: [day],
        start_time: startTime,
        end_time: endTime,
        topic: topic.trim(),
        schedule: `${startTime} - ${endTime}`,
      });
    });
  }

  function handleCancelClass() {
    run("cancel", () => updateRow({ status: "cancelled" }));
  }

  function handleRestore() {
    run("restore", async () => {
      // আবার চালু করার আগে overlap দেখে নেওয়া
      const date = schedule.schedule_date?.slice(0, 10);
      const start = schedule.start_time?.slice(0, 5);
      const end = schedule.end_time?.slice(0, 5);

      if (date && start && end) {
        const conflict = await findConflict(date, start, end);
        if (conflict) {
          throw new Error(
            `ক্লাসটি আবার চালু করা যাচ্ছে না, ওই সময়ে আছে: ${conflict}`
          );
        }
      }

      await updateRow({ status: "active" });
    });
  }

  function handleDelete() {
    run("delete", deleteRow);
  }

  return (
    <div className="space-y-5">
      {/* ক্লাসের তথ্য (শুধু দেখার জন্য) */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm">
        <span className="font-semibold text-white">{schedule.class_name}</span>
        <span className="text-slate-600">·</span>
        <span className="text-blue-400">{schedule.subject}</span>
        {isCancelled && (
          <span className="ml-auto rounded-full border border-rose-500/30 bg-rose-500/15 px-3 py-0.5 text-xs font-bold text-rose-400">
            Cancelled
          </span>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* DATE + DAY */}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelCls}>Class Date</label>
            <input
              type="date"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              className={inputCls}
            />
            {isPastDate && (
              <p className="mt-1.5 text-xs text-amber-400">
                ⚠ এটা অতীতের তারিখ
              </p>
            )}
          </div>

          <div>
            <label className={labelCls}>Day</label>
            <input
              value={day}
              readOnly
              tabIndex={-1}
              className={`${inputCls} cursor-default bg-slate-900/60 text-slate-400`}
            />
          </div>
        </div>

        {/* TIME */}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelCls}>Start Time</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>End Time</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className={`${inputCls} ${
                timeError
                  ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/30"
                  : ""
              }`}
            />
          </div>
        </div>

        {timeError && (
          <p className="flex items-center gap-2 text-sm text-rose-400">
            <AlertCircle size={15} />
            {timeError}
          </p>
        )}

        {duration > 0 && (
          <p className="flex items-center gap-2 text-sm text-slate-400">
            <Timer size={15} />
            ক্লাসের সময়কাল:
            <span className="font-semibold text-slate-200">
              {formatDuration(duration)}
            </span>
          </p>
        )}

        {/* TOPIC */}
        <div>
          <label className={labelCls}>Class Topic</label>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Example: Genetics Chapter 5"
            className={inputCls}
          />
        </div>

        {/* ERROR */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {/* SAVE */}
        <button
          type="submit"
          disabled={!canSave}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          {busy === "save" && <Loader2 size={18} className="animate-spin" />}
          {busy === "save" ? "Saving..." : "Save Changes"}
        </button>
      </form>

      {/* CANCEL / DELETE */}
      <div className="border-t border-slate-800 pt-5">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          Danger Zone
        </p>

        {!confirmDelete ? (
          <div className="flex flex-wrap gap-3">
            {isCancelled ? (
              <button
                type="button"
                onClick={handleRestore}
                disabled={!!busy}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
              >
                {busy === "restore" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <RotateCcw size={15} />
                )}
                Restore Class
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCancelClass}
                disabled={!!busy}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
              >
                {busy === "cancel" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Ban size={15} />
                )}
                Cancel This Class
              </button>
            )}

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={!!busy}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Trash2 size={15} />
              Delete
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-sm text-rose-200">
              এই ক্লাস শিডিউলটি স্থায়ীভাবে মুছে যাবে। নিশ্চিত?
            </p>
            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={handleDelete}
                disabled={!!busy}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                {busy === "delete" && (
                  <Loader2 size={15} className="animate-spin" />
                )}
                হ্যাঁ, ডিলিট করুন
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={!!busy}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:text-white disabled:opacity-50"
              >
                না
              </button>
            </div>
          </div>
        )}

        <p className="mt-3 text-xs text-slate-500">
          শুধু ক্লাস বাতিল হলে Cancel ব্যবহার করুন। রেকর্ড থাকবে, পরে Restore করা যাবে।
        </p>
      </div>
    </div>
  );
}