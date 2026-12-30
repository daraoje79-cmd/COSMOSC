import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const actionSchema = z.object({
  action: z.enum(["hide", "dismiss"]),
  note: z.string().trim().max(300).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "invalid_id", message: "Invalid report ID" } },
      { status: 400 },
    );
  }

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

  const { data: me } = await supabase
    .from("profiles")
    .select("role, is_suspended")
    .eq("id", user.id)
    .single();
  if (!me || me.is_suspended || me.role !== "admin") {
    return NextResponse.json(
      { error: { code: "forbidden", message: "Admin access required" } },
      { status: 403 },
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Invalid action" } },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: report } = await admin
    .from("reports")
    .select("id, reporter_id, post_id, target_user_id, status")
    .eq("id", id)
    .maybeSingle();

  if (!report) {
    return NextResponse.json(
      { error: { code: "not_found", message: "Report not found" } },
      { status: 404 },
    );
  }

  const nextStatus = parsed.data.action === "hide" ? "actioned" : "dismissed";

  if (parsed.data.action === "hide" && report.post_id) {
    await admin
      .from("posts")
      .update({ status: "hidden" })
      .eq("id", report.post_id);
    await admin.rpc("refresh_posts_ranked");
  }

  await admin
    .from("reports")
    .update({
      status: nextStatus,
      resolved_by: user.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", id);

  await admin.from("audit_log").insert({
    actor_id: user.id,
    action: `report.${parsed.data.action}`,
    target_type: "report",
    target_id: id,
    details: { postId: report.post_id, note: parsed.data.note ?? "" },
  });

  // Notify reporter of resolution
  await admin.from("notifications").insert({
    user_id: report.reporter_id,
    actor_id: null,
    type: "payout",
    post_id: report.post_id,
    meta: { moderation_status: nextStatus, report_id: id },
  });

  return NextResponse.json({ ok: true, status: nextStatus });
}
