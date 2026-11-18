import { NextResponse } from "next/server";

import { authorizeStudentAdmin } from "@/lib/server/adminStudentActions";
import { parseIds } from "@/lib/promotion";

export const runtime = "nodejs";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// Undo: পুরো batch অথবা নির্বাচিত ছাত্রদের আগের class-এ ফিরিয়ে দেয়।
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

    if (body?.confirmed !== true) {
      return reply({ error: "Confirmation is required." }, 400);
    }

    if (typeof batchId !== "string" || !UUID_PATTERN.test(batchId)) {
      return reply({ error: "Invalid batch." }, 400);
    }

    // studentIds না থাকলে পুরো batch undo হবে।
    let studentIds: number[] | null = null;

    if (body?.studentIds !== undefined && body?.studentIds !== null) {
      studentIds = parseIds(body.studentIds);

      if (!studentIds) {
        return reply({ error: "Invalid student selection." }, 400);
      }
    }

    step = "run-undo";

    const { data, error } = await admin.rpc("undo_promotion_batch", {
      p_batch: batchId,
      p_student_ids: studentIds,
    });

    if (error) {
      console.error("undo_promotion_batch error:", error.message);
      throw new Error("UNDO_FAILED");
    }

    return reply({
      success: true,
      batchId,
      result: data,
    });
  } catch (error) {
    console.error(
      "Promotion undo failed:",
      step,
      error instanceof Error ? error.message : "UNKNOWN"
    );

    return reply(
      {
        success: false,
        error:
          `Undo failed (${step}). ` +
          "Please refresh and check the student list before retrying.",
      },
      500
    );
  }
}