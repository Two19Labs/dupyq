import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <LegalPage tag="Legal" title="Privacy policy" updated="30 November 2026">
      <p>
        Paperwise (paperwise.two19labs.in) is a free study tool run by Two19 Labs. This page explains what we collect
        and why. Short version: we collect only what we need to run your account, and we never sell your data.
      </p>
      <h2>What you can do without an account</h2>
      <p>Browsing and filtering questions needs no account. We don&apos;t ask for anything to study.</p>
      <h2>What we collect when you sign up</h2>
      <ul>
        <li><strong>Email address and name</strong>, from the sign-up form or from Google if you choose &ldquo;Continue with Google&rdquo; (we receive your name, email and profile picture only).</li>
        <li><strong>Your study activity</strong>: questions you mark as practiced, doubt or bookmarked, and filters you save.</li>
        <li><strong>Reports you send</strong> about errors in a question, so our team can fix them.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To log you in and keep your progress across devices.</li>
        <li>To email you sign-in, verification and password-reset codes. We don&apos;t send marketing emails.</li>
        <li>To fix questions you report.</li>
      </ul>
      <h2>Who processes it</h2>
      <p>
        Your account and data are stored with Supabase. Emails are sent through Brevo. The site is hosted on Vercel.
        These providers process data only to run Paperwise. We don&apos;t sell or share your data with anyone else.
      </p>
      <h2>Deleting your data</h2>
      <p>
        Email <a href="mailto:connect@two19labs.in">connect@two19labs.in</a> from your account&apos;s address and we&apos;ll
        delete your account and everything linked to it.
      </p>
      <h2>Contact</h2>
      <p>Questions about privacy: <a href="mailto:connect@two19labs.in">connect@two19labs.in</a>.</p>
    </LegalPage>
  );
}
