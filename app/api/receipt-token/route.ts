// app/api/receipt-token/route.ts

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function respond(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      Pragma: "no-cache",
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);

    const input =
      body !== null && typeof body === "object"
        ? (body as Record<string, unknown>)
        : {};

    const receiptId =
      typeof input.receipt === "string" ? input.receipt.trim() : "";

    const studentId =
      input.studentId !== null && input.studentId !== undefined
        ? String(input.studentId).trim()
        : "";

    if (!receiptId || receiptId.length > 120 || !studentId) {
      return respond(
        { success: false, message: "Invalid request." },
        400
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return respond(
        { success: false, message: "Service unavailable." },
        503
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1) রসিদটি এই ছাত্রের এবং Paid কি না যাচাই
    const { data: payment, error: paymentError } = await admin
      .from("payments")
      .select("receipt_id, student_id, status")
      .eq("receipt_id", receiptId)
      .maybeSingle();

    if (paymentError) throw paymentError;

    if (
      !payment ||
      String(payment.student_id) !== studentId ||
      String(payment.status ?? "").trim().toLowerCase() !== "paid"
    ) {
      return respond(
        { success: false, message: "Receipt not available." },
        404
      );
    }

    // 2) আগে থেকে টোকেন থাকলে সেটাই দাও
    const { data: existing, error: existingError } = await admin
      .from("receipt_verification_tokens")
      .select("verification_token")
      .eq("receipt_id", receiptId)
      .maybeSingle();

    if (existingError) throw existingError;

    if (existing?.verification_token) {
      return respond({
        success: true,
        token: existing.verification_token,
      });
    }

    // 3) না থাকলে নতুন টোকেন বানিয়ে সংরক্ষণ করো
    const newToken = randomUUID();

    const { error: insertError } = await admin
      .from("receipt_verification_tokens")
      .insert({
        receipt_id: receiptId,
        verification_token: newToken,
      });

    if (insertError) throw insertError;

    return respond({ success: true, token: newToken });
  } catch (error) {
    console.error("Receipt token error:", error);
    return respond(
      { success: false, message: "Unable to prepare receipt." },
      500
    );
  }
}