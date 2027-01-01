import { cn } from "@/lib/utils";

type Props = {
  size?: "sm" | "md" | "lg" | "hero";
  showWordmark?: boolean;
  className?: string;
};

const ICON_SIZES = {
  sm: "size-6",
  md: "size-8",
  lg: "size-10",
  hero: "size-48 lg:size-72",
} as const;

// Single logo component used across the entire app (landing, sidebar, mobile
// header, auth). Swap this SVG with the official logo image once provided.
export function BrandLogo({
  size = "md",
  showWordmark = false,
  className,
}: Props) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={cn(ICON_SIZES[size], "shrink-0 text-foreground")}
      >
        <circle
          cx="32"
          cy="32"
          r="26"
          stroke="currentColor"
          strokeWidth="6"
          strokeDasharray="124 40"
          strokeLinecap="round"
        />
        <circle cx="44" cy="20" r="5" fill="var(--brand)" />
      </svg>
      {showWordmark && (
        <span className="text-xl font-extrabold tracking-tight text-foreground">
          COSMOSC
        </span>
      )}
    </span>
  );
}
