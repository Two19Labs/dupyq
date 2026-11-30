import Link from "next/link";
import { PageHeader } from "@/components/shell/PageHeader";

export const metadata = { title: "What is Paperwise?" };

const STEPS = [
  ["Find your papers", "Search your college, pick your degree and semester, and every subject's past papers are there, split into single questions."],
  ["Analyze", "The Analyzer filters every question by year, unit, marks and type, and shows which units carry the most marks."],
  ["Practise and track", "Go one question at a time, mark doubts and bookmarks, and watch your progress per subject. Tracking needs a free account."],
];

export default function About() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back="/" title="What is Paperwise?" sub="Every Delhi University previous year question, unit-wise. Free, for everyone." />
      <div className="card p-6 sm:p-8">
        <p className="text-[15px] leading-7">
          Past papers usually come as scanned PDFs you scroll through hoping to spot a pattern. Paperwise breaks each paper into
          its questions and tags every one with its subject, unit, year and marks, so you can see what actually gets asked and
          study exactly that.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {STEPS.map(([t, d], i) => (
            <div key={t} className="rounded-[10px] border border-line bg-paper p-4">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue text-xs font-bold text-white">{i + 1}</span>
              <p className="mt-3 font-bold">{t}</p>
              <p className="mt-1 text-sm text-ink-soft">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-ink-soft">
          Paperwise is free, with no ads or paid tiers. We&apos;re starting with SSCBS and SRCC and adding colleges semester by semester.
          Found a mistake in a question? Hit <b>Report</b> on it and our team will fix it. Anything else:{" "}
          <a href="mailto:connect@two19labs.in" className="font-semibold text-blue">connect@two19labs.in</a>.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/" className="btn-primary btn-sm">Find your papers</Link>
          <Link href="/analyzer" className="btn-ghost btn-sm">Open the Analyzer</Link>
        </div>
      </div>
    </div>
  );
}
