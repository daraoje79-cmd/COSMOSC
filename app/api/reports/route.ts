import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { allow, engagementLimit } from "@/lib/ratelimit";

const reportSchema = z
  .object({
    postId: z.string().uuid().nullable().optional(),
    targetUserId: z.string().uuid().nullable().optional(),
    reason: z.string().trim().min(2).max(80),
    details: z.string().trim().max(500).optional(),
  })
  .refine((v) => Boolean(v.postId || v.targetUserId), {
    message: "Specify a post or user to report",
  });

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "unauthorized", message: "Please log in" } },
      { status: 401 },
    );
  }

  if (!(await allow(engagementLimit, `report:${user.id}`))) {
    return NextResponse.json(
      { error: { code: "rate_limited", message: "Too many reports. Try later." } },
      { status: 429 },
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "invalid_report",
          message: parsed.error.issues[0]?.message ?? "Invalid report",
        },
      },
      { status: 400 },
    );
  }

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    post_id: parsed.data.postId ?? null,
    target_user_id: parsed.data.targetUserId ?? null,
    reason: parsed.data.reason,
    details: parsed.data.details ?? "",
  });

  if (error) {
    return NextResponse.json(
      { error: { code: "report_failed", message: "Could not submit report" } },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
