import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const readSchema = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ id: z.string().uuid() }),
]);

export async function PATCH(request: Request) {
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

  const raw = await request.json().catch(() => null);
  const parsed = readSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "invalid_request", message: "Invalid notification payload" } },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const query =
    "all" in parsed.data
      ? supabase
          .from("notifications")
          .update({ read_at: now })
          .eq("user_id", user.id)
          .is("read_at", null)
      : supabase
          .from("notifications")
          .update({ read_at: now })
          .eq("user_id", user.id)
          .eq("id", parsed.data.id);

  const { error } = await query;
  if (error) {
    return NextResponse.json(
      { error: { code: "update_failed", message: "Could not mark as read" } },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
