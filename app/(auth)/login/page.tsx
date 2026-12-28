import { LoginForm } from "@/components/auth/login-form";

type Props = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const { error } = await searchParams;
  const initialError = typeof error === "string" ? error.slice(0, 200) : undefined;

  return <LoginForm initialError={initialError} />;
}
