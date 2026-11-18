"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { CheckCircle2, AlertCircle, Loader2, Timer } from "lucide-react";

/* ---------- config ---------- */

const subjects: Record<string, string[]> = {
  "Class 9": ["Biology"],
  "Class 10": ["Biology"],
  "Class 11": ["Biology 1st Paper", "Biology 2nd Paper"],
  "Class 12": ["Biology 1st Paper", "Biology 2nd Paper"],
};

// true করলে যেকোনো ক্লাসের সাথে সময় মিললেই আটকাবে (এক শিক্ষক হলে কাজে লাগবে)
// false হলে শুধু একই ক্লাসের মধ্যে চেক করবে
const CHECK_ALL_CLASSES = false;

const inputCls =
  "w-full rounded-xl border border-slate-700 bg-[#0a1020] px-4 py-3 text-white " +
  "placeholder:text-slate-500 outline-none transition [color-scheme:dark] " +
  "focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const labelCls = "mb-1.5 block text-sm font-medium text-slate-300";

/* ---------- helpers ---------- */

// Bangladesh আজকের তারিখ (UTC+6)
function getDhakaToday() {
  return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// তারিখ থেকে বার বের করা (timezone গোলমাল এড়াতে UTC ব্যবহার)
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

type Message = { type: "success" | "error"; text: string } | null;

/* ---------- component ---------- */

export default function AddScheduleForm() {
  const router = useRouter();

  const [className, setClassName] = useState("");
  const [subject, setSubject] = useState("");
  const [scheduleDate, setScheduleDate] = useState(getDhakaToday);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [topic, setTopic] = useState("");

  const [whatsappGroup, setWhatsappGroup] = useState("");
  const [loadingGroup, setLoadingGroup] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const day = useMemo(() => getDayName(scheduleDate), [scheduleDate]);

  // সময়ের inline যাচাই
  const timeError =
    startTime && endTime && toMinutes(endTime) <= toMinutes(startTime)
      ? "End Time অবশ্যই Start Time-এর পরে হতে হবে"
      : "";

  const duration =
    startTime && endTime && !timeError
      ? toMinutes(endTime) - toMinutes(startTime)
      : 0;

  const isPastDate = scheduleDate && scheduleDate < getDhakaToday();

  /* ---- WhatsApp group লোড (race condition ছাড়া) ---- */
  useEffect(() => {
    if (!className) {
      setWhatsappGroup("");
      return;
    }

    let cancelled = false;

    async function load() {
      setLoadingGroup(true);

      const { data, error } = await supabase
        .from("class_whatsapp_groups")
        .select("whatsapp_link")
        .ilike("class_name", className.trim())
        .limit(1);

      if (cancelled) return;

      if (error) console.error(error);
      setWhatsappGroup(data && data.length > 0 ? data[0].whatsapp_link : "");
      setLoadingGroup(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [className]);

  /* ---- overlap চেক ---- */
  async function findConflict(): Promise<string | null> {
    let query = supabase
      .from("class_schedules")
      .select("class_name, subject, start_time, end_time, status")
      .eq("schedule_date", scheduleDate);

    if (!CHECK_ALL_CLASSES) query = query.eq("class_name", className);

    const { data, error } = await query;

    if (error) throw error;

    const newStart = toMinutes(startTime);
    const newEnd = toMinutes(endTime);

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

  /* ---- save ---- */
  async function saveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;

    setMessage(null);

    if (!className || !subject || !scheduleDate || !startTime || !endTime || !topic.trim()) {
      setMessage({ type: "error", text: "সবগুলো ঘর পূরণ করুন।" });
      return;
    }

    if (timeError) {
      setMessage({ type: "error", text: timeError });
      return;
    }

    setLoading(true);

    try {
      const conflict = await findConflict();

      if (conflict) {
        setMessage({
          type: "error",
          text: `এই সময়ে আগে থেকেই ক্লাস আছে: ${conflict}`,
        });
        return;
      }

      const { error } = await supabase.from("class_schedules").insert({
        class_name: className,
        subject,
        schedule_date: scheduleDate,
        days: [day],
        start_time: startTime,
        end_time: endTime,
        topic: topic.trim(),
        whatsapp_group: whatsappGroup,
        schedule: `${startTime} - ${endTime}`,
        status: "active",
      });

      if (error) throw error;

      setMessage({ type: "success", text: "ক্লাস শিডিউল সফলভাবে যোগ হয়েছে।" });

      // সময় ও টপিক ক্লিয়ার, ক্লাস/তারিখ রাখা (একসাথে অনেক ক্লাস যোগ করতে সুবিধা)
      setStartTime("");
      setEndTime("");
      setTopic("");

      router.refresh();
    } catch (err: any) {
      console.error(err);
      setMessage({
        type: "error",
        text: err?.message || "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন।",
      });
    } finally {
      setLoading(false);
    }
  }

  const canSubmit =
    !loading &&
    className &&
    subject &&
    scheduleDate &&
    startTime &&
    endTime &&
    topic.trim() &&
    !timeError;

  return (
    <form onSubmit={saveSchedule} className="space-y-5">
      {/* CLASS + SUBJECT */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className={labelCls}>Class</label>
          <select
            value={className}
            onChange={(e) => {
              setClassName(e.target.value);
              setSubject("");
              setMessage(null);
            }}
            className={inputCls}
          >
            <option value="">Select Class</option>
            {Object.keys(subjects).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelCls}>Subject</label>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            disabled={!className}
            className={inputCls}
          >
            <option value="">Select Subject</option>
            {className &&
              subjects[className].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
          </select>
        </div>
      </div>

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
              timeError ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/30" : ""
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
          ক্লাসের সময়কাল: <span className="font-semibold text-slate-200">{formatDuration(duration)}</span>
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

      {/* WHATSAPP */}
      <div>
        <label className={labelCls}>WhatsApp Group</label>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-sm">
          {loadingGroup ? (
            <span className="flex items-center gap-2 text-slate-400">
              <Loader2 size={15} className="animate-spin" />
              Loading group...
            </span>
          ) : whatsappGroup ? (
            <span className="text-emerald-400">Connected ✅</span>
          ) : className ? (
            <span className="text-amber-400">
              এই ক্লাসের জন্য কোনো WhatsApp group লিংক পাওয়া যায়নি
            </span>
          ) : (
            <span className="text-slate-500">Select class first</span>
          )}
        </div>
      </div>

      {/* MESSAGE */}
      {message && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
            message.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          ) : (
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
          )}
          {message.text}
        </div>
      )}

      {/* SUBMIT */}
      <button
        type="submit"
        disabled={!canSubmit}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
      >
        {loading && <Loader2 size={18} className="animate-spin" />}
        {loading ? "Saving..." : "Save Schedule"}
      </button>
    </form>
  );
}