import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section, Bullets } from "../../components/legal";

export const metadata: Metadata = { title: "Terms of Use · Study Gate" };

export default function TermsPage() {
  return (
    <LegalPage
      kicker="The fine print"
      title="Terms of Use"
      updated="July 6, 2026"
      intro={
        <>
          Study Gate is a free study tool: a browser extension that turns distraction into
          spaced-repetition review, plus an optional community layer with a leaderboard, shared
          decks, and clubs. By creating an account or using the community features, you agree to
          these terms.
        </>
      }
    >
      <Section n="01" title="Bring your own AI key">
        <p>
          Card generation and answer grading run on Google&apos;s Gemini API using{" "}
          <b className="text-fg">your own API key</b>. You&apos;re responsible for that key, for
          any usage or costs Google charges against it, and for following{" "}
          <a
            href="https://ai.google.dev/gemini-api/terms"
            target="_blank"
            rel="noreferrer"
            className="text-accent underline underline-offset-4"
          >
            Google&apos;s API terms
          </a>
          . Study Gate doesn&apos;t proxy, resell, or subsidize AI usage.
        </p>
      </Section>

      <Section n="02" title="Acceptable use">
        <p>Keep it a place people actually want to study. Don&apos;t:</p>
        <Bullets
          items={[
            <>Falsify or automate stats to game the leaderboard, or script requests to flood the service.</>,
            <>Put hateful, harassing, illegal, or infringing content in a username, display name, bio, deck, or club.</>,
            <>Attempt to break authentication, access other people&apos;s accounts, or probe the service for vulnerabilities without permission.</>,
            <>Upload material you don&apos;t have the right to use when generating or publishing decks.</>,
          ]}
        />
        <p>
          We may suspend or remove accounts, decks, or clubs that violate these rules, or that
          abuse the service, at our discretion.
        </p>
      </Section>

      <Section n="03" title="Your content">
        <p>
          You keep ownership of the decks you create. When you <b className="text-fg">publish</b> a
          deck to the library, you grant other users permission to import and study a copy of it.
          You can unpublish at any time, which stops new imports; copies already imported into
          someone&apos;s extension remain on their device.
        </p>
      </Section>

      <Section n="04" title="Accounts">
        <p>
          You&apos;re responsible for keeping your password safe and for activity under your
          account. Pick a password you don&apos;t use elsewhere. Tell us if you believe your
          account has been compromised.
        </p>
      </Section>

      <Section n="05" title="No warranty">
        <p>
          Study Gate is provided <b className="text-fg">&ldquo;as is,&rdquo;</b> for free, with no
          warranty of any kind. It&apos;s a study aid, not a guarantee of any academic outcome, and
          it isn&apos;t professional, medical, or legal advice. We don&apos;t promise it will be
          uninterrupted, error-free, or that AI-generated cards and grades are always accurate.
          Always check important material against your source.
        </p>
      </Section>

      <Section n="06" title="Limitation of liability">
        <p>
          To the fullest extent permitted by law, Study Gate and its maintainers aren&apos;t liable
          for any indirect, incidental, or consequential damages arising from your use of the
          service, including lost data, lost study time, or charges incurred on your own AI key.
        </p>
      </Section>

      <Section n="07" title="Changes">
        <p>
          We may update these terms as the product evolves; the &ldquo;last updated&rdquo; date
          above will change. Continuing to use the service after an update means you accept the new
          terms. See also our{" "}
          <Link href="/privacy" className="text-accent underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>
      </Section>
    </LegalPage>
  );
}
