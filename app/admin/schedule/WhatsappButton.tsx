"use client";

import { useEffect, useRef, useState } from "react";
import { Check, MessageCircle, XCircle } from "lucide-react";

/* ---------- signature (এখান থেকেই বদলান) ---------- */

const SIGNATURE = `MD. Mahfuz Shaharia Shishir Sir
Sir Salimullah Medical College
Ex-Notre Damian

The Curious Classroom`;

/* ---------- types ---------- */

type WhatsappItem = {
  class_name: string;
  topic: string | null;
  schedule_date: string | null;
  start_time: string | null;
  end_time: string | null;
  whatsapp_group: string | null;
  status: string | null;
};

type State = "idle" | "copied" | "failed";

/* ---------- helpers ---------- */

function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ap}`;
}

function formatDate(d: string) {
  return new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// তারিখ থেকেই বার বের করা হয়, তাই সবসময় তারিখের সাথে মিলবে
function getDayName(d: string) {
  return new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

function buildMessage(item: WhatsappItem, cancelled: boolean) {
  const date = item.schedule_date
    ? `${formatDate(item.schedule_date)} (${getDayName(item.schedule_date)})`
    : "N/A";

  const time =
    item.start_time && item.end_time
      ? `${formatTime(item.start_time)} - ${formatTime(item.end_time)}`
      : "N/A";

  const lines = [
    "📚 Biology Class Update",
    "",
    "আসসালামু আলাইকুম।",
    "",
    ...(cancelled ? ["❌ নিচের ক্লাসটি বাতিল করা হয়েছে।", ""] : []),
    `🏫 Class: ${item.class_name}`,
    "",
    `📖 Topic: ${item.topic || "N/A"}`,
    "",
    `📅 Date: ${date}`,
    "",
    `⏰ Time: ${time}`,
    "",
    cancelled
      ? "পরবর্তী ক্লাসের সময় যথাসময়ে জানিয়ে দেওয়া হবে।"
      : "সকল শিক্ষার্থীকে নির্ধারিত সময়ে ক্লাসে উপস্থিত থাকার জন্য অনুরোধ করা হচ্ছে।",
    "",
    "ধন্যবাদ।",
    "",
    SIGNATURE,
  ];

  return lines.join("\n");
}

// প্রথমে আধুনিক clipboard API, না চললে পুরোনো পদ্ধতি
async function copyText(text: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // নিচের fallback-এ যাবে
  }

  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/* ---------- component ---------- */

export default function WhatsappButton({ item }: { item: WhatsappItem }) {
  const [state, setState] = useState<State>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelled = item.status?.toLowerCase() === "cancelled";

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function flash(next: State) {
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 3500);
  }

  async function handleClick() {
    const message = buildMessage(item, cancelled);

    // কপি শুরু ও লিংক খোলা একই ক্লিকের মধ্যে, তাই পপআপ ব্লকারে আটকায় না
    const copying = copyText(message);

    const link = item.whatsapp_group?.trim();
    if (link && /^https?:\/\//i.test(link)) {
      window.open(link, "_blank", "noopener,noreferrer");
    }

    const ok = await copying;
    flash(ok ? "copied" : "failed");
  }

  const base =
    "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition";

  const style =
    state === "copied"
      ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
      : state === "failed"
      ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
      : cancelled
      ? "border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-live="polite"
      className={`${base} ${style}`}
    >
      {state === "copied" ? (
        <>
          <Check size={15} />
          কপি হয়েছে, গ্রুপে Paste করুন
        </>
      ) : state === "failed" ? (
        <>
          <XCircle size={15} />
          কপি হয়নি, আবার চেষ্টা করুন
        </>
      ) : (
        <>
          <MessageCircle size={15} />
          {cancelled ? "Copy Cancel Notice" : "Copy & Open WhatsApp"}
        </>
      )}
    </button>
  );
}