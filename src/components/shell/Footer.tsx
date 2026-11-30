import Link from "next/link";

const a = "text-blue underline underline-offset-2 hover:text-blue-600";

/** Same credit line as onestop.two19labs.in. */
export function Footer() {
  return (
    <footer className="px-4 pb-24 pt-10 text-center text-[13px] leading-6 text-ink-soft sm:px-8 lg:pb-8">
      Made with <span className="text-red-500">♥</span> by{" "}
      <a href="https://www.linkedin.com/in/aditya-singhani-69294a27a/" target="_blank" rel="noreferrer" className={a}>Aditya Singhani</a> &amp;{" "}
      <a href="https://www.linkedin.com/in/manthan-kabra/" target="_blank" rel="noreferrer" className={a}>Manthan Kabra</a>
      {" · "}From the House of <a href="https://two19labs.in/" target="_blank" rel="noreferrer" className={a}>Two19 Labs</a>
      {" · "}<Link href="/about" className={a}>About</Link>
      {" · "}<a href="mailto:connect@two19labs.in" className={a}>Contact &amp; support</a>
      {" · "}<Link href="/privacy" className={a}>Privacy</Link>
      {" · "}<Link href="/terms" className={a}>Terms</Link>
    </footer>
  );
}
