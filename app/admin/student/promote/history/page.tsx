"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  CircleCheck,
  History,
  LoaderCircle,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";
import { adminFetch } from "@/lib/adminFetch";

type Batch = {
  id: string;
  from_class: string;
  to_class: string;
  academic_year: number | null;
  total_count: number;
  undone_at: string | null;
  created_at: string;
};

type Item = {
  id: string;
  student_id: number;
  from_class: string;
  to_class: string;
  action: string;
  academic_year: number | null;
  undone_at: string | null;
  created_at: string;
  student_code: string | null;
  student_name: string | null;
  batch: string | null;
};

type ConfirmState = {
  batchId: string;
  studentIds?: number[];
  title: string;
  text: string;
};

type Notice = { type: "success" | "warning" | "error"; text: string };

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PromotionHistoryPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [openId, setOpenId] = useState<string | null>(null);
  const [itemsMap, setItemsMap] = useState<Record<string, Item[]>>({});
  const [itemsLoading, setItemsLoading] = useState<string | null>(null);
  const [itemsError, setItemsError] = useState("");

  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [working, setWorking] = useState(false);
  const [confirmError, setConfirmError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);

  const loadBatches = useCallback(async () => {
    try {
      const res = await adminFetch<{ batches: Batch[] }>(
        "/api/admin/promotion/batches",
        {}
      );
      setBatches(res.batches || []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadItems = useCallback(async (batchId: string) => {
    setItemsLoading(batchId);
    setItemsError("");
    try {
      const res = await adminFetch<{ items: Item[] }>(
        "/api/admin/promotion/batches",
        { batchId }
      );
      setItemsMap((prev) => ({ ...prev, [batchId]: res.items || [] }));
    } catch (err) {
      setItemsError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setItemsLoading(null);
    }
  }, []);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  useEffect(() => {
    if (!confirm) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !working) setConfirm(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirm, working]);

  function toggleBatch(id: string) {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setItemsError("");
    if (!itemsMap[id]) loadItems(id);
  }

  function askUndoBatch(b: Batch) {
    setConfirmError("");
    setConfirm({
      batchId: b.id,
      title: "পুরো batch Undo করবে?",
      text: `${b.from_class} → ${b.to_class} (${b.total_count} জন)। যারা promotion-এর পরে বদলায়নি, শুধু তারাই আগের অবস্থায় ফিরবে।`,
    });
  }

  function askUndoStudent(b: Batch, item: Item) {
    setConfirmError("");
    setConfirm({
      batchId: b.id,
      studentIds: [item.student_id],
      title: "এই ছাত্রকে Undo করবে?",
      text: `${item.student_name || ""} (${item.student_code || ""}) আবার ${item.from_class}-এ ফিরবে।`,
    });
  }

  async function runUndo() {
    if (!confirm || working) return;

    setWorking(true);
    setConfirmError("");

    try {
      const res = await adminFetch<{ result: { undone: number; skipped: number } }>(
        "/api/admin/promotion/undo",
        {
          batchId: confirm.batchId,
          studentIds: confirm.studentIds,
          confirmed: true,
        }
      );

      const undone = res.result?.undone ?? 0;

      if (undone > 0) {
        setNotice({
          type: "success",
          text: `${undone} জনকে ফিরিয়ে দেওয়া হয়েছে।`,
        });
      } else {
        setNotice({
          type: "warning",
          text: "কাউকে ফেরানো যায়নি। ছাত্র promotion-এর পরে বদলে গেছে বা আগেই undo হয়েছে।",
        });
      }

      const batchId = confirm.batchId;
      setConfirm(null);
      await loadBatches();
      await loadItems(batchId);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Undo failed");
    } finally {
      setWorking(false);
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
          <h1 className="mt-3 text-4xl font-bold">Promotion History</h1>
          <p className="mt-2 text-sm text-slate-400">
            আগের সব promotion এখানে দেখা যাবে। ভুল হলে পুরো batch বা একজন করে Undo
            করা যায়।
          </p>
        </div>

        {notice && (
          <div
            className={`mt-6 flex items-start gap-3 rounded-2xl border px-5 py-4 text-sm ${
              notice.type === "success"
                ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                : "border-amber-400/30 bg-amber-500/10 text-amber-200"
            }`}
          >
            {notice.type === "success" ? (
              <CircleCheck className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
            )}
            <p className="flex-1 font-semibold">{notice.text}</p>
            <button
              onClick={() => setNotice(null)}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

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

        {!loading && !error && batches.length === 0 && (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-3xl border border-dashed border-white/[0.12] bg-[#0D1526] py-16 text-slate-500">
            <History className="h-10 w-10" />
            <p className="text-sm">এখনো কোনো promotion হয়নি।</p>
          </div>
        )}

        {!loading && !error && batches.length > 0 && (
          <div className="mt-6 space-y-3">
            {batches.map((b) => {
              const open = openId === b.id;
              const items = itemsMap[b.id];
              const pending = items ? items.filter((i) => !i.undone_at).length : null;
              const fullyUndone = !!b.undone_at;

              return (
                <div
                  key={b.id}
                  className="overflow-hidden rounded-2xl border border-white/[0.09] bg-[#101A2C]"
                >
                  <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <button
                      onClick={() => toggleBatch(b.id)}
                      className="flex min-w-0 flex-1 items-center gap-4 text-left"
                    >
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-slate-400 transition ${
                          open ? "rotate-180" : ""
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-semibold">
                          {b.from_class}
                          <ArrowRight className="h-4 w-4 text-slate-500" />
                          {b.to_class}
                          <span className="text-sm font-normal text-slate-400">
                            • {b.total_count} জন
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDate(b.created_at)}
                          {b.academic_year ? ` • সাল ${b.academic_year}` : ""} •
                          Batch {b.id.slice(0, 8)}
                        </p>
                      </div>
                    </button>

                    {fullyUndone ? (
                      <span className="rounded-full border border-slate-500/30 bg-slate-500/10 px-3 py-1 text-xs font-semibold text-slate-400">
                        Undone
                      </span>
                    ) : (
                      <button
                        onClick={() => askUndoBatch(b)}
                        className="inline-flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
                      >
                        <Undo2 className="h-4 w-4" />
                        Undo batch
                      </button>
                    )}
                  </div>

                  {open && (
                    <div className="border-t border-white/[0.08] bg-[#0D1526] px-5 py-4">
                      {itemsLoading === b.id && (
                        <div className="flex items-center justify-center gap-3 py-6 text-sm text-slate-400">
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                          লোড হচ্ছে...
                        </div>
                      )}

                      {itemsLoading !== b.id && itemsError && (
                        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                          {itemsError}
                        </div>
                      )}

                      {itemsLoading !== b.id && items && (
                        <>
                          <p className="mb-3 text-xs text-slate-500">
                            {pending} জন এখনো promoted অবস্থায়, {items.length - (pending ?? 0)} জন undo হয়েছে।
                          </p>
                          <div className="space-y-2">
                            {items.map((item) => (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.07] bg-[#101A2C] px-4 py-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium">
                                    {item.student_name}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {item.student_code} • {item.batch}
                                  </p>
                                </div>

                                {item.undone_at ? (
                                  <span className="rounded-full border border-slate-500/30 bg-slate-500/10 px-3 py-1 text-xs font-semibold text-slate-400">
                                    Undone
                                  </span>
                                ) : (
                                  <>
                                    <span
                                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                                        item.action === "passed_out"
                                          ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                                          : "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                                      }`}
                                    >
                                      {item.action === "passed_out"
                                        ? "Passed Out"
                                        : `→ ${item.to_class}`}
                                    </span>
                                    <button
                                      onClick={() => askUndoStudent(b, item)}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.09] px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-rose-400/40 hover:text-rose-200"
                                    >
                                      <Undo2 className="h-3.5 w-3.5" />
                                      Undo
                                    </button>
                                  </>
                                )}
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {confirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => !working && setConfirm(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/[0.1] bg-[#0D1526] p-6 shadow-2xl shadow-black/60"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-rose-500/15 p-2 text-rose-300">
                <Undo2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold">{confirm.title}</h2>
                <p className="mt-2 text-sm text-slate-400">{confirm.text}</p>
              </div>
            </div>

            {confirmError && (
              <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {confirmError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setConfirm(null)}
                disabled={working}
                className="rounded-xl border border-white/[0.09] px-5 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
              >
                বাতিল
              </button>
              <button
                onClick={runUndo}
                disabled={working}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {working ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                ) : (
                  <Undo2 className="h-4 w-4" />
                )}
                {working ? "হচ্ছে..." : "হ্যাঁ, Undo করো"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}