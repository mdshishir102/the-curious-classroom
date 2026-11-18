import { NextResponse } from "next/server";

import { authorizeStudentAdmin } from "@/lib/server/adminStudentActions";
import { isClassName, parseIds } from "@/lib/promotion";

export const runtime = "nodejs";

function reply(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

// Preview (dry run): কিছু বদলায় না, শুধু দেখায় কার কী হবে।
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

    if (!isClassName(className)) {
      return reply({ error: "Invalid class." }, 400);
    }

    if (!ids) {
      return reply({ error: "Select at least one valid student." }, 400);
    }

    step = "run-preview";

    const { data, error } = await admin.rpc("preview_promotion", {
      p_ids: ids,
      p_from_class: className,
    });

    if (error) {
      console.error("preview_promotion error:", error.message);
      throw new Error("PREVIEW_FAILED");
    }

    return reply({
      success: true,
      className,
      preview: data,
    });
  } catch (error) {
    console.error(
      "Promotion preview failed:",
      step,
      error instanceof Error ? error.message : "UNKNOWN"
    );

    return reply(
      {
        success: false,
        error: `Preview failed (${step}). Please refresh and try again.`,
      },
      500
    );
  }
}