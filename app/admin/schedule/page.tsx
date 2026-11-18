import Link from "next/link";
import Image from "next/image";
import { supabase } from "@/lib/supabase";
import AddScheduleForm from "./AddScheduleForm";
import EditButton from "./EditButton";
import WhatsappButton from "./WhatsappButton";
import { unstable_noStore as noStore } from "next/cache";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  BookOpen,
  AlertCircle,
} from "lucide-react";

type Schedule = {
  id: string | number;
  class_name: string;
  subject: string;
  schedule_date: string | null;
  days: string[] | null;
  start_time: string | null;
  end_time: string | null;
  topic: string | null;
  whatsapp_group: string | null;
  status: string | null;
  created_at: string;
};

/* ---------- helpers ---------- */

// Bangladesh time (UTC+6), Vercel server UTC হলেও ঠিক থাকবে
function getDhakaNow() {
  const iso = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
  return { today: iso.slice(0, 10), time: iso.slice(11, 19) };
}

function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(
    2,
    "0"
  )} ${ap}`;
}

function formatDate(d: string) {
  return new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function getStatus(
  item: Schedule,
  now: { today: string; time: string }
): { label: string; className: string } {
  const styles = {
    live: "bg-red-500/15 text-red-400 border-red-500/30",
    today: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    upcoming: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    done: "bg-slate-500/15 text-slate-400 border-slate-500/30",
    cancelled: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  };

  if (item.status?.toLowerCase() === "cancelled")
    return { label: "Cancelled", className: styles.cancelled };

  const date = item.schedule_date?.slice(0, 10);
  if (!date)
    return { label: item.status || "Not Set", className: styles.upcoming };

  if (date < now.today) return { label: "Completed", className: styles.done };
  if (date > now.today) return { label: "Upcoming", className: styles.upcoming };

  // আজকের ক্লাস
  const start = item.start_time ?? "00:00:00";
  const end = item.end_time ?? "23:59:59";
  if (now.time > end) return { label: "Completed", className: styles.done };
  if (now.time >= start) return { label: "Live Now", className: styles.live };
  return { label: "Today", className: styles.today };
}

/* ---------- card ---------- */

function ScheduleCard({
  item,
  now,
}: {
  item: Schedule;
  now: { today: string; time: string };
}) {
  const status = getStatus(item, now);

  return (
    <div className="rounded-3xl border border-slate-800 bg-[#111a2e] p-6 transition hover:-translate-y-1 hover:border-blue-500/40">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-white">{item.class_name}</h3>
          <p className="mt-1 flex items-center gap-2 font-semibold text-blue-400">
            <BookOpen size={16} />
            {item.subject}
          </p>
        </div>
        <span
          className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold ${status.className}`}
        >
          {status.label}
        </span>
      </div>

      <div className="mt-5 space-y-3 text-sm text-slate-300">
        <p className="flex items-center gap-2">
          <CalendarDays size={16} className="text-slate-500" />
          {item.schedule_date ? formatDate(item.schedule_date) : "Not Set"}
          {item.days && item.days.length > 0 && (
            <span className="text-slate-500">({item.days.join(", ")})</span>
          )}
        </p>

        <p className="flex items-center gap-2">
          <Clock size={16} className="text-slate-500" />
          {item.start_time && item.end_time
            ? `${formatTime(item.start_time)} - ${formatTime(item.end_time)}`
            : "Not Set"}
        </p>

        {item.topic && (
          <p className="rounded-xl bg-slate-900/60 px-3 py-2 text-slate-200">
            <span className="text-slate-500">Topic: </span>
            {item.topic}
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {item.whatsapp_group && <WhatsappButton item={item} />}
        <EditButton item={item} />
      </div>
    </div>
  );
}

/* ---------- page ---------- */

export default async function SchedulePage() {
  noStore();

  const now = getDhakaNow();

  const { data, error } = await supabase
    .from("class_schedules")
    .select("*")
    .order("schedule_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) console.error(error);

  const schedules = (data ?? []) as Schedule[];

  const upcoming = schedules.filter(
    (s) => !s.schedule_date || s.schedule_date.slice(0, 10) >= now.today
  );
  const past = schedules
    .filter((s) => s.schedule_date && s.schedule_date.slice(0, 10) < now.today)
    .reverse(); // নতুন পুরোনো আগে

  const todayCount = upcoming.filter(
    (s) => s.schedule_date?.slice(0, 10) === now.today
  ).length;

  return (
    <main className="min-h-screen bg-[#0a1020] p-4 text-slate-100 md:p-8">
      <div className="mx-auto max-w-7xl">
        {/* HEADER */}
        <div className="mb-8 flex flex-col gap-5 rounded-3xl border border-slate-800 bg-[#0f1729] p-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-5">
            <div className="rounded-2xl bg-white p-2">
              <Image
                src="/logo.png"
                alt="The Curious Classroom"
                width={140}
                height={70}
                className="h-14 w-auto object-contain"
              />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-blue-400">
                Academic
              </p>
              <h1 className="text-2xl font-bold text-white md:text-3xl">
                Class Time Management
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Manage class schedules
              </p>
            </div>
          </div>

          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-blue-500 hover:text-white md:self-auto"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>
        </div>

        {/* STATS */}
        <div className="mb-8 grid grid-cols-3 gap-4">
          {[
            { label: "Today", value: todayCount },
            { label: "Upcoming", value: upcoming.length },
            { label: "Completed", value: past.length },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-slate-800 bg-[#111a2e] p-4"
            >
              <p className="text-sm text-slate-400">{s.label}</p>
              <p className="mt-1 text-3xl font-bold text-white">{s.value}</p>
            </div>
          ))}
        </div>

        {/* ADD FORM */}
        <section className="rounded-3xl border border-slate-800 bg-[#0f1729] p-6">
          <h2 className="mb-5 text-xl font-bold text-white">
            Add New Class Schedule
          </h2>
          <AddScheduleForm />
        </section>

        {/* ERROR */}
        {error && (
          <div className="mt-8 flex items-center gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-300">
            <AlertCircle size={18} />
            Schedule লোড করা যায়নি। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।
          </div>
        )}

        {/* UPCOMING */}
        <h2 className="mb-6 mt-10 text-2xl font-bold text-white">
          Upcoming Class Schedule
        </h2>

        {upcoming.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((item) => (
              <ScheduleCard key={item.id} item={item} now={now} />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-700 p-10 text-center text-slate-500">
            কোনো আসন্ন ক্লাস নেই
          </div>
        )}

        {/* PAST */}
        {past.length > 0 && (
          <details className="mt-10 group">
            <summary className="cursor-pointer list-none text-xl font-bold text-slate-300 hover:text-white">
              Completed Classes ({past.length})
              <span className="ml-2 text-sm font-normal text-slate-500">
                (দেখতে ক্লিক করুন)
              </span>
            </summary>
            <div className="mt-6 grid gap-6 opacity-80 md:grid-cols-2 xl:grid-cols-3">
              {past.map((item) => (
                <ScheduleCard key={item.id} item={item} now={now} />
              ))}
            </div>
          </details>
        )}
      </div>
    </main>
  );
}