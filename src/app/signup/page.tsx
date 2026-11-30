import { AuthShell } from "@/components/auth/AuthShell";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  return (
    <AuthShell tag="Free forever" title="Create your account" sub="Track what you've practiced, flag doubts, bookmark questions and save your filters.">
      <SignupForm next={safe} />
    </AuthShell>
  );
}
