"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type AdminUserRow = {
  id: string;
  username: string;
  display_name: string;
  role: string;
  is_suspended: boolean;
  follower_count: number;
  created_at: string;
};

export function AdminUsersClient({ users }: { users: AdminUserRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleSuspend(u: AdminUserRow) {
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}/suspend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspend: !u.is_suspended }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error?.message ?? "Action failed");
        return;
      }
      toast.success(
        u.is_suspended ? `Unsuspended @${u.username}` : `Suspended @${u.username}`,
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card p-4">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            <th className="py-2 pr-3">User</th>
            <th className="py-2 pr-3">Role</th>
            <th className="py-2 pr-3">Status</th>
            <th className="py-2">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {users.map((u) => (
            <tr key={u.id}>
              <td className="py-2 pr-3">
                <p className="font-medium">{u.display_name}</p>
                <p className="text-muted-foreground">@{u.username}</p>
              </td>
              <td className="py-2 pr-3 capitalize">{u.role}</td>
              <td className="py-2 pr-3">
                {u.is_suspended ? (
                  <span className="text-destructive">Suspended</span>
                ) : (
                  <span className="text-success">Active</span>
                )}
              </td>
              <td className="py-2">
                {u.role !== "admin" && (
                  <Button
                    type="button"
                    size="xs"
                    variant={u.is_suspended ? "secondary" : "destructive"}
                    disabled={busyId === u.id}
                    onClick={() => toggleSuspend(u)}
                  >
                    {u.is_suspended ? "Unsuspend" : "Suspend"}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
