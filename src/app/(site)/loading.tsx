/** Shown the instant a link is clicked, while the next page renders on the server. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-[1280px] animate-[fadein_.2s_ease-out]">
      <div className="card mb-5 px-6 py-5">
        <div className="h-5 w-64 animate-pulse rounded bg-hover" />
        <div className="mt-3 h-3.5 w-96 max-w-full animate-pulse rounded bg-hover" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="card hidden h-72 animate-pulse lg:block" />
        <div className="card h-72 animate-pulse" />
      </div>
    </div>
  );
}
