import { NextResponse } from "next/server";

import {
  authorizeStudentAdmin,
  studentRecordId,
} from "@/lib/server/adminStudentActions";
import { isClassName, parseYear } from "@/lib/promotion";

export const runtime = "nodejs";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// Re-admit: একজন Passed Out ছাত্রকে আবার একটা class-এ ফিরিয়ে আনে।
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

    const studentId = studentRecordId(body?.studentId);
    const toClass = body?.toClass;
    const year = parseYear(body?.year);

    if (body?.confirmed !== true) {
      return reply({ error: "Confirmation is required." }, 400);
    }

    if (!studentId) {
      return reply({ error: "Invalid student." }, 400);
    }

    if (!isClassName(toClass)) {
      return reply({ error: "Invalid class." }, 400);
    }

    if (!year) {
      return reply({ error: "Invalid academic year." }, 400);
    }

    step = "run-readmit";

    const { data, error } = await admin.rpc("reactivate_student", {
      p_student_id: studentId,
      p_to_class: toClass,
      p_year: year,
    });

    if (error) {
      console.error("reactivate_student error:", error.message);
      throw new Error("READMIT_FAILED");
    }

    return reply({
      success: true,
      studentId,
      toClass,
      result: data,
    });
  } catch (error) {
    console.error(
      "Promotion readmit failed:",
      step,
      error instanceof Error ? error.message : "UNKNOWN"
    );

    return reply(
      {
        success: false,
        error:
          `Re-admit failed (${step}). ` +
          "Please refresh and check the student before retrying.",
      },
      500
    );
  }
}