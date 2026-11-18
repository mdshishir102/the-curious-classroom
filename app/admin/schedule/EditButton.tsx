"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import EditScheduleForm from "./EditScheduleForm";

// EditScheduleForm যে টাইপ চায়, সেটাই নিচ্ছি (আলাদা টাইপ লিখতে হচ্ছে না)
type ScheduleProp = ComponentProps<typeof EditScheduleForm>["schedule"];

export default function EditButton({ item }: { item: ScheduleProp }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Esc চাপলে বন্ধ + modal খোলা থাকলে পেছনের পেজ স্ক্রল বন্ধ
  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-blue-500 hover:text-white"
      >
        <Pencil size={15} />
        Edit Schedule
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm md:items-center"
            onMouseDown={(e) => {
              // শুধু ব্যাকগ্রাউন্ডে ক্লিক করলে বন্ধ হবে
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Edit class schedule"
              className="my-8 w-full max-w-2xl rounded-3xl border border-slate-800 bg-[#0f1729] p-6 text-slate-100 shadow-2xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <h3 className="text-xl font-bold text-white">
                  Edit Class Schedule
                </h3>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>

              <EditScheduleForm
                schedule={item}
                onSuccess={() => {
                  setOpen(false);
                  router.refresh();
                }}
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}