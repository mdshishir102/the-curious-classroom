import { NextResponse } from "next/server";

import { authorizeStudentAdmin } from "@/lib/server/adminStudentActions";

export const runtime = "nodejs";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// Alumni page-এর জন্য: Passed Out ছাত্রদের তালিকা। কিছু বদলায় না।
export async function POST(request: Request) {
  let step = "authorization";

  try {
    const access = await authorizeStudentAdmin(request);

    if (!access.ok) {
      return reply({ error: access.error }, access.status);
    }

    const { admin } = access;

    step = "load-alumni";

    const { data, error } = await admin
      .from("students")
      .select(
        "id, student_id, student_name, class, batch, passed_out_year, passed_out_level"
      )
      .eq("status", "approved")
      .eq("enrollment_status", "passed_out")
      .order("passed_out_year", { ascending: false })
      .order("student_name", { ascending: true })
      .limit(5000);

    if (error) {
      throw new Error("ALUMNI_LOAD_FAILED");
    }

    return reply({
      success: true,
      students: data ?? [],
    });
  } catch (error) {
    console.error(
      "Promotion alumni failed:",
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