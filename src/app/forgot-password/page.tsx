import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "./ForgotForm";

export const metadata = { title: "Reset password" };
export const dynamic = "force-dynamic";

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <AuthShell tag="Account" title="Forgot your password?" sub="We'll email you a 6-digit code to set a new one.">
      <ForgotForm initialEmail={email ?? ""} />
    </AuthShell>
  );
}
