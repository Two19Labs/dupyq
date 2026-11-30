export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line py-8">
      <div className="container-x flex flex-col items-center justify-between gap-2 text-xs text-ink-soft sm:flex-row">
        <p>Free forever. Questions are from Delhi University examinations.</p>
        <p className="flex gap-4">
          <a href="/privacy" className="hover:text-ink">Privacy</a>
          <a href="/terms" className="hover:text-ink">Terms</a>
        </p>
        <p>
          From the House of{" "}
          <a href="https://two19labs.in" className="font-semibold text-ink underline underline-offset-2">Two19 Labs</a>
        </p>
      </div>
    </footer>
  );
}
