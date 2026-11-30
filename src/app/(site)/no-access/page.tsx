import Link from "next/link";

export const dynamic = "force-dynamic";

export default function NoAccess() {
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="tag justify-center">Team panel</p>
      <h1 className="mt-2 text-xl font-extrabold">This area is for the PaperWise team</h1>
      <p className="mt-1 text-sm text-ink-soft">Your account doesn&apos;t have editor access.</p>
      <Link href="/" className="btn-primary mt-5">Back to studying</Link>
    </div>
  );
}
