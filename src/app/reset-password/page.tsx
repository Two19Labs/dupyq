import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { getSession } from "@/lib/auth";
import { ResetForm } from "./ResetForm";

export const metadata = { title: "Set a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const { user } = await getSession();
  if (!user) redirect("/forgot-password");
  return (
    <AuthShell tag="Account" title="Set a new password" sub={`For ${user.email}`}>
      <ResetForm />
    </AuthShell>
  );
}
