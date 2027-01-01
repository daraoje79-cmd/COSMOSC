import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10"
    >
      <div className="mb-6 flex justify-center">
        <Link href="/" aria-label="COSMOSC home">
          <BrandLogo size="lg" />
        </Link>
      </div>
      {children}
    </main>
  );
}
