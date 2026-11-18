import { NextResponse } from "next/server";

import { authorizeStudentAdmin } from "@/lib/server/adminStudentActions";
import { isClassName, parseIds, parseYear } from "@/lib/promotion";

export const runtime = "nodejs";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// আসল Promote: নির্বাচিত ছাত্রদের class বদলায়।
// যারা নির্বাচিত নয়, তারা আগের class-এই থাকে।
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

    const className = body?.className;
    const ids = parseIds(body?.ids);
    const year = parseYear(body?.year);

    if (body?.confirmed !== true) {
      return reply({ error: "Confirmation is required." }, 400);
    }

    if (!isClassName(className)) {
      return reply({ error: "Invalid class." }, 400);
    }

    if (!ids) {
      return reply({ error: "Select at least one valid student." }, 400);
    }

       if (!year) {
      return reply({ error: "Invalid academic year." }, 400);
    }

    step = "check-approved";

    const { data: studentRows, error: studentRowsError } = await admin
      .from("students")
      .select("id, status")
      .in("id", ids);

    if (studentRowsError) {
      throw new Error("STUDENT_CHECK_FAILED");
    }

    if ((studentRows ?? []).some((row) => row.status !== "approved")) {
      return reply(
        { error: "Only approved students can be promoted." },
        409
      );
    }

    step = "run-promotion";

    const { data, error } = await admin.rpc("promote_students", {
      p_ids: ids,
      p_from_class: className,
      p_year: year,
    });

    if (error) {
      console.error("promote_students error:", error.message);
      throw new Error("PROMOTION_FAILED");
    }

    return reply({
      success: true,
      className,
      result: data,
    });
  } catch (error) {
    console.error(
      "Promotion failed:",
      step,
      error instanceof Error ? error.message : "UNKNOWN"
    );

    return reply(
      {
        success: false,
        error:
          `Promotion failed (${step}). ` +
          "Please refresh and check the student list before retrying.",
      },
      500
    );
  }
}