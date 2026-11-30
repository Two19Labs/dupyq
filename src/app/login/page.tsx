import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  return (
    <AuthShell tag="Track your prep" title="Log in to PaperWise" sub="Studying is free. Logging in lets you track practiced questions, doubts and bookmarks.">
      <LoginForm next={safe} initialError={error ? "That link didn't work or has expired. Log in or request a new code." : undefined} />
    </AuthShell>
  );
}
