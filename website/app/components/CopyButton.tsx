"use client";

import { useState } from "react";

/** Copies `text` (or the current URL when text is omitted) to the clipboard. */
export default function CopyButton({
  text,
  label,
  copiedLabel = "Copied ✓",
  className = "",
}: {
  text?: string;
  label: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  function resetSoon() {
    window.setTimeout(() => setState("idle"), 1800);
  }

  async function copy() {
    try {
      const value = text ?? window.location.href;
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const field = document.createElement("textarea");
        field.value = value;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copied = document.execCommand("copy");
        field.remove();
        if (!copied) throw new Error("Clipboard unavailable");
      }
      setState("copied");
      resetSoon();
    } catch {
      setState("failed");
      resetSoon();
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      className={
        className ||
        "rounded-full border border-line px-5 py-2.5 text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent"
      }
    >
      {state === "copied" ? copiedLabel : state === "failed" ? "Copy failed" : label}
    </button>
  );
}
