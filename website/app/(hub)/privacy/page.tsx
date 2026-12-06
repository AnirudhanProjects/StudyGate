import type { Metadata } from "next";
import { LegalPage, Section, Bullets } from "../../components/legal";

export const metadata: Metadata = { title: "Privacy Policy | Study Gate" };

export default function PrivacyPage() {
  return (
    <LegalPage
      kicker="Privacy"
      title="Privacy Policy"
      updated="July 16, 2026"
      intro={
        <>
          Study Gate is built to collect as little about you as possible. Your study material
          never touches our servers. The only thing we store is the minimum needed to run a
          leaderboard, a profile, and study clubs.
        </>
      }
    >
      <Section n="01" title="What stays on your device (we never see it)">
        <Bullets
          items={[
            <>Your <b className="text-fg">notes, uploaded files, and generated cards</b>, held in your browser&apos;s local extension storage.</>,
            <>Your <b className="text-fg">Gemini API key</b>, stored locally and sent only to Google, never to us.</>,
            <>Which sites you block and your review history live entirely in the extension.</>,
          ]}
        />
        <p>
          When you generate cards or get an answer graded, the relevant notes, files, or answer
          text are sent directly from your browser to Google&apos;s Gemini API using your own
          key. That request is governed by{" "}
          <a
            href="https://ai.google.dev/gemini-api/terms"
            target="_blank"
            rel="noreferrer"
            className="text-accent underline underline-offset-4"
          >
            Google&apos;s terms and privacy policy
          </a>
          . We are not a party to it and never receive that content.
        </p>
      </Section>

      <Section n="02" title="What we store (only if you create an account)">
        <p>Creating an account is optional. If you do, our server stores:</p>
        <Bullets
          items={[
            <>Your <b className="text-fg">username</b>, <b className="text-fg">display name</b>, and optional one-line bio.</>,
            <>A <b className="text-fg">salted, scrypt-hashed password</b>, never the password itself, and it can&apos;t be reversed.</>,
            <>Aggregate study <b className="text-fg">stats</b>: questions answered, correct/incorrect counts, focused minutes, streak, cards mastered, and a per-day answered count for the weekly board.</>,
            <>Decks you choose to publish, and the club you join.</>,
          ]}
        />
        <p>
          Accounts <b className="text-fg">do not require an email address</b>. We don&apos;t run ads,
          third-party trackers, or analytics SDKs. There is no advertising identity attached to
          you.
        </p>
        <p>
          If you email us, your email address and message remain in our support inbox. They are not
          added to the Study Gate account database.
        </p>
      </Section>

      <Section n="03" title="What&apos;s public">
        <p>
          A leaderboard and shareable profiles only work if some of this is visible. Your{" "}
          <b className="text-fg">username, display name, bio, stats, and published decks</b> appear
          on your public profile and the leaderboard. Club members can see each other&apos;s
          usernames and answered counts. Anything you publish as a shared deck is public to anyone
          with its code. Don&apos;t put private information in a display name, bio, deck, or club.
        </p>
      </Section>

      <Section n="04" title="Cookies">
        <p>
          A single <b className="text-fg">httpOnly session cookie</b> keeps you signed in on the
          website. It carries an opaque random token, not your identity, and is used for nothing
          but authentication. We set no advertising or tracking cookies.
        </p>
      </Section>

      <Section n="05" title="Your control">
        <Bullets
          items={[
            <>Export everything the extension holds anytime via <b className="text-fg">Settings &gt; Export backup</b>.</>,
            <>Sign out to stop syncing; clear the extension&apos;s storage to wipe local data.</>,
            <>Unpublish a deck to remove it from the library. Delete your account and all its server-side data anytime from your <b className="text-fg">account page</b>; it is removed right away, along with your sessions, published decks, and club membership.</>,
          ]}
        />
      </Section>

      <Section n="06" title="Security">
        <p>
          Passwords are salted and hashed with scrypt. Sessions are opaque tokens that expire.
          The API is rate-limited against brute force and abuse, and the site sends standard
          hardening headers. No system is perfectly secure, but we&apos;ve deliberately minimized
          what the application stores. The account database contains no email addresses, notes,
          or API keys. Messages you email to us remain in the support inbox.
        </p>
      </Section>

      <Section n="07" title="Changes">
        <p>
          We may update this policy as Study Gate grows. Material changes will be reflected in the
          &ldquo;last updated&rdquo; date above. Continuing to use an account after a change means
          you accept the updated policy.
        </p>
      </Section>
    </LegalPage>
  );
}
