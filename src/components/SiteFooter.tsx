export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line py-8">
      <div className="container-x flex flex-col items-center justify-between gap-2 text-xs text-ink-soft sm:flex-row">
        <p>Free forever. Questions are from Delhi University examinations.</p>
        <p>
          From the House of{" "}
          <a href="https://two19labs.in" className="font-semibold text-ink underline underline-offset-2">Two19 Labs</a>
        </p>
      </div>
    </footer>
  );
}
