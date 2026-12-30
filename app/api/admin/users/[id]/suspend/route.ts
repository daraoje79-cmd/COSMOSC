import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const suspendSchema = z.object({
  suspend: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: { code: "invalid_id", message: "Invalid user ID" } },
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

  if (id === user.id) {
    return NextResponse.json(
      { error: { code: "invalid_target", message: "You cannot suspend yourself" } },
      { status: 400 },
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = suspendSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Invalid request" } },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ is_suspended: parsed.data.suspend })
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: { code: "update_failed", message: "Could not update user" } },
      { status: 500 },
    );
  }

  await admin.from("audit_log").insert({
    actor_id: user.id,
    action: parsed.data.suspend ? "user.suspend" : "user.unsuspend",
    target_type: "profile",
    target_id: id,
    details: { reason: parsed.data.reason ?? "" },
  });

  // Refresh Discover materialized view so suspended authors disappear immediately
  await admin.rpc("refresh_posts_ranked");

  return NextResponse.json({ ok: true, isSuspended: parsed.data.suspend });
}
