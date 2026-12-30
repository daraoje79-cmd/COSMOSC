import Link from "next/link";

export function AdminNav({ active }: { active: "users" | "reports" | "payments" }) {
  const links = [
    { key: "users", href: "/admin/users", label: "Users" },
    { key: "reports", href: "/admin/reports", label: "Reports" },
    { key: "payments", href: "/admin/payments", label: "Payments" },
  ] as const;

  return (
    <nav className="flex gap-2 border-b border-border pb-3 text-sm">
      {links.map((l) => (
        <Link
          key={l.key}
          href={l.href}
          className={
            active === l.key
              ? "rounded-lg bg-muted px-3 py-1.5 font-medium text-brand"
              : "rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground"
          }
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
