import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  let step = "config";

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    const publishable =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!url || !secret || !publishable) {
      return reply(
        { success: false, error: "Supabase configuration incomplete" },
        503
      );
    }

    step = "read-token";
    const header = request.headers.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

    if (!token) {
      return reply({ success: false, error: "Unauthorized" }, 401);
    }

    step = "verify-token";
    const authClient = createClient(url, publishable, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } =
      await authClient.auth.getUser(token);

    if (userError || !userData?.user) {
      return reply({ success: false, error: "Unauthorized" }, 401);
    }

    step = "load-student";
    const admin = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: student, error: studentError } = await admin
      .from("students")
      .select("id, enrollment_status, passed_out_year, passed_out_level")
      .eq("auth_user_id", userData.user.id)
      .maybeSingle();

    if (studentError) {
      return reply(
        { success: false, error: `Student lookup failed (${step})` },
        500
      );
    }

    // ছাত্র না পেলে (যেমন admin account) কিছু আটকানো হবে না
    if (!student) {
      return reply({ success: true, status: "none" });
    }

    const passedOut = student.enrollment_status === "passed_out";

    return reply({
      success: true,
      status: passedOut ? "passed_out" : "active",
      passedOutYear: passedOut ? student.passed_out_year : null,
      passedOutLevel: passedOut ? student.passed_out_level : null,
    });
  } catch {
    return reply(
      { success: false, error: `Something went wrong (${step})` },
      500
    );
  }
}