import type { Metadata } from "next";
import AuthForm from "../../components/AuthForm";
import { Label } from "../../components/hub";
import { isCommunityReadOnly } from "@/lib/db";

export const metadata: Metadata = { title: "Create account · Study Gate" };
export const dynamic = "force-dynamic";

export default function SignupPage() {
  const readOnly = isCommunityReadOnly();
  return (
    <div className="mx-auto max-w-md pt-20 pb-10 md:pt-28">
      <Label>Join the board</Label>
      <h1 className="font-display mt-5 text-5xl font-semibold tracking-tight">
        Create your account<span className="text-accent">.</span>
      </h1>
      <p className="mt-4 leading-relaxed text-muted">
        One account for everything: a global leaderboard spot, a shareable profile, deck
        publishing, and study clubs. Sign in with the same details inside the extension to sync.
      </p>
      {readOnly ? (
        <p className="mt-8 rounded-lg border border-line bg-surface p-5 leading-relaxed text-muted">
          Community accounts are temporarily unavailable while hosted storage is being connected.
          You can still explore the rest of Study Gate.
        </p>
      ) : (
        <AuthForm mode="signup" />
      )}
    </div>
  );
}
