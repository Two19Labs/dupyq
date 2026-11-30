import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function AdminHome() {
  const sb = await createClient();
  const head = { count: "exact" as const, head: true };
  const [all, published, review, draft, untagged, papers, subjects, reports] = await Promise.all([
    sb.from("questions").select("id", head),
    sb.from("questions").select("id", head).eq("status", "published"),
    sb.from("questions").select("id", head).eq("status", "review"),
    sb.from("questions").select("id", head).eq("status", "draft"),
    sb.from("questions").select("id", head).is("unit_id", null),
    sb.from("exam_papers").select("id", head),
    sb.from("courses").select("id", head),
    sb.from("question_reports").select("id", head).eq("status", "open"),
  ]);
  const stats = [
    { label: "Open reports", n: reports.count, href: "/admin/reports" },
    { label: "Questions", n: all.count, href: "/admin/questions" },
    { label: "Published", n: published.count, href: "/admin/questions?status=published" },
    { label: "In review", n: review.count, href: "/admin/questions?status=review" },
    { label: "Drafts", n: draft.count, href: "/admin/questions?status=draft" },
    { label: "No unit yet", n: untagged.count, href: "/admin/questions?unit=none" },
    { label: "Exam papers", n: papers.count, href: "/admin/papers" },
    { label: "Subjects", n: subjects.count, href: "/admin/subjects" },
  ];
  return (
    <>
      <p className="tag">Overview</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight2">Paperwise CMS</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="card p-4 hover:border-ink">
            <p className="text-3xl font-black">{s.n ?? 0}</p>
            <p className="meta mt-1">{s.label}</p>
          </Link>
        ))}
      </div>
      <div className="card mt-8 p-6">
        <p className="font-semibold">How content flows</p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-soft">
          <li>Set up the college, course and subject, and enter the subject&apos;s units from the official syllabus.</li>
          <li>Add the exam paper (year, session, paper code).</li>
          <li>Add each question to the paper, tag its unit, marks and type.</li>
          <li>Move it to <b>Published</b> and it appears on the student site.</li>
        </ol>
      </div>
    </>
  );
}
