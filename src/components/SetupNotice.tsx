export function SetupNotice() {
  return (
    <div className="container-x py-24">
      <div className="card mx-auto max-w-xl p-8">
        <p className="tag mb-4">Setup</p>
        <h1 className="text-2xl font-bold">Supabase isn&apos;t connected yet</h1>
        <p className="mt-3 text-ink-soft">
          Add <code className="font-mono text-sm">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono text-sm">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code className="font-mono text-sm">.env.local</code>,
          push the schema with <code className="font-mono text-sm">npm run db:push</code>, then restart the dev server.
        </p>
      </div>
    </div>
  );
}
