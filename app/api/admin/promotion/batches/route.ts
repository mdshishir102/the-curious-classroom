import { NextResponse } from "next/server";

import { authorizeStudentAdmin } from "@/lib/server/adminStudentActions";

export const runtime = "nodejs";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// Promotion-এর ইতিহাস। কিছু বদলায় না।
export async function POST(request: Request) {
  let step = "authorization";

  try {
    const access = await authorizeStudentAdmin(request);

    if (!access.ok) {
      return reply({ error: access.error }, access.status);
    }

    const { admin } = access;

    step = "validate-request";

    const body = await request.json().catch(() => null);
    const batchId = body?.batchId;

    // ক) একটা batch-এর ছাত্রদের তালিকা
    if (batchId !== undefined && batchId !== null) {
      if (typeof batchId !== "string" || !UUID_PATTERN.test(batchId)) {
        return reply({ error: "Invalid batch." }, 400);
      }

      step = "load-batch-history";

      const { data: rows, error: historyError } = await admin
        .from("student_class_history")
        .select(
          "id, student_id, from_class, to_class, action, academic_year, undone_at, created_at"
        )
        .eq("batch_id", batchId)
        .order("created_at", { ascending: true });

      if (historyError) {
        throw new Error("HISTORY_LOAD_FAILED");
      }

      const history = rows ?? [];
      const studentIds = Array.from(
        new Set(history.map((row) => row.student_id))
      );

      step = "load-student-names";

      let students: {
        id: number;
        student_id: string | null;
        student_name: string | null;
        batch: string | null;
      }[] = [];

      if (studentIds.length > 0) {
        const { data: studentRows, error: studentError } = await admin
          .from("students")
          .select("id, student_id, student_name, batch")
          .in("id", studentIds);

        if (studentError) {
          throw new Error("STUDENT_LOAD_FAILED");
        }

        students = studentRows ?? [];
      }

      const byId = new Map(students.map((s) => [s.id, s]));

      return reply({
        success: true,
        batchId,
        items: history.map((row) => ({
          ...row,
          student_code: byId.get(row.student_id)?.student_id ?? null,
          student_name: byId.get(row.student_id)?.student_name ?? null,
          batch: byId.get(row.student_id)?.batch ?? null,
        })),
      });
    }

    // খ) সর্বশেষ batch-এর তালিকা
    step = "load-batches";

    const { data, error } = await admin
      .from("promotion_batches")
      .select(
        "id, from_class, to_class, academic_year, total_count, undone_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      throw new Error("BATCH_LOAD_FAILED");
    }

    return reply({
      success: true,
      batches: data ?? [],
    });
  } catch (error) {
    console.error(
      "Promotion batches failed:",
      step,
      error instanceof Error ? error.message : "UNKNOWN"
    );

    return reply(
      {
        success: false,
        error: `Load failed (${step}). Please refresh and try again.`,
      },
      500
    );
  }
}