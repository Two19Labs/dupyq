"use client";

export default function AdminError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8">
      <p className="tag">Something went wrong</p>
      <p className="mt-3 font-semibold">{error.message || "The change could not be saved."}</p>
      <button onClick={reset} className="btn-primary mt-6">Try again</button>
    </div>
  );
}
