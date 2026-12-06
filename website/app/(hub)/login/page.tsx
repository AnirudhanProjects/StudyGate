import type { Metadata } from "next";
import AuthForm from "../../components/AuthForm";
import { Label } from "../../components/hub";
import { isCommunityReadOnly } from "@/lib/db";

export const metadata: Metadata = { title: "Sign in · Study Gate" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const readOnly = isCommunityReadOnly();
  return (
    <div className="mx-auto max-w-md pt-20 pb-10 md:pt-28">
      <Label>Welcome back</Label>
      <h1 className="font-display mt-5 text-5xl font-semibold tracking-tight">
        Sign in<span className="text-accent">.</span>
      </h1>
      <p className="mt-4 leading-relaxed text-muted">
        Your streak, your rank, and your decks, synced from the extension and visible to the world.
      </p>
      {readOnly ? (
        <p className="mt-8 rounded-lg border border-line bg-surface p-5 leading-relaxed text-muted">
          Community accounts are temporarily unavailable while hosted storage is being connected.
          The public site is still available.
        </p>
      ) : (
        <AuthForm mode="login" />
      )}
    </div>
  );
}
