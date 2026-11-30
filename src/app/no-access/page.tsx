import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export default function NoAccess() {
  return (
    <>
      <SiteHeader />
      <main className="container-x py-24 text-center">
        <p className="tag justify-center">CMS</p>
        <h1 className="mt-3 text-3xl font-bold">This area is for the Paperwise team.</h1>
        <p className="mt-2 text-ink-soft">Your account doesn&apos;t have editor access.</p>
        <Link href="/" className="btn-primary mt-6">Back to studying</Link>
      </main>
    </>
  );
}
