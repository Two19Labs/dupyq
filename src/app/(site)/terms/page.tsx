import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Terms of use" };

export default function Terms() {
  return (
    <LegalPage tag="Legal" title="Terms of use" updated="30 November 2026">
      <p>By using PaperWise (paperwise.two19labs.in), run by Two19 Labs, you agree to these terms.</p>
      <h2>Free to use</h2>
      <p>PaperWise is free. There are no payments, subscriptions or paid tiers.</p>
      <h2>The questions</h2>
      <p>
        Questions come from past Delhi University examination papers and are arranged by subject, year and unit for
        study. We check them carefully, but mistakes happen. PaperWise isn&apos;t affiliated with or endorsed by the
        University of Delhi. Always check your official syllabus.
      </p>
      <h2>Your account</h2>
      <ul>
        <li>Keep your login details to yourself. You&apos;re responsible for activity on your account.</li>
        <li>Don&apos;t misuse the site: no scraping in bulk, spamming reports or trying to break the service.</li>
        <li>We may suspend accounts that do.</li>
      </ul>
      <h2>No warranty</h2>
      <p>PaperWise is provided as is. We aren&apos;t liable for exam results or for any loss from using the site.</p>
      <h2>Changes</h2>
      <p>We may update these terms. The date at the top shows the latest version.</p>
      <h2>Contact</h2>
      <p><a href="mailto:connect@two19labs.in">connect@two19labs.in</a></p>
    </LegalPage>
  );
}
