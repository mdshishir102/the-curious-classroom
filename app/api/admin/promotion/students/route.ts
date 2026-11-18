import { NextResponse } from "next/server";

import { authorizeStudentAdmin } from "@/lib/server/adminStudentActions";
import { isClassName } from "@/lib/promotion";

export const runtime = "nodejs";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// Promote page-এর জন্য: একটা class-এর approved + active ছাত্রদের তালিকা।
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

    if (!isClassName(className)) {
      return reply({ error: "Invalid class." }, 400);
    }

    step = "load-students";

    const { data, error } = await admin
      .from("students")
      .select(
        "id, student_id, student_name, class, batch, login_enabled, is_locked, device_locked"
      )
      .eq("class", className)
      .eq("status", "approved")
      .eq("enrollment_status", "active")
      .order("student_name", { ascending: true });

    if (error) {
      throw new Error("STUDENT_LOAD_FAILED");
    }

    return reply({
      success: true,
      className,
      students: data ?? [],
    });
  } catch (error) {
    console.error(
      "Promotion students failed:",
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