"use client";

import { useState } from "react";

import { RESET_LINK_SENT } from "@/lib/password-reset";

import { authButton, authField, authLabel, authTextLink } from "./auth-fields";

/**
 * Asks the server to mail a recovery link.
 *
 * The sentence afterwards does not depend on the result. A different one for
 * an unknown address would tell a stranger which emails have accounts.
 */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
    } catch {
      // Still the same sentence. A network error is not a "no account".
    }
    setSent(true);
    setBusy(false);
  }

  if (sent) {
    return (
      <div>
        <p role="status" className="text-on-deep">
          {RESET_LINK_SENT}
        </p>
        <a href="/#enter" className={`mt-6 inline-block ${authTextLink}`}>
          Back to sign in
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div>
        <label htmlFor="email" className={authLabel}>
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          className={authField}
        />
      </div>
      <button type="submit" disabled={busy} className={authButton}>
        {busy ? "…" : "Send reset link"}
      </button>
      <a href="/#enter" className={`mt-2 inline-block ${authTextLink}`}>
        Back to sign in
      </a>
    </form>
  );
}
