"use client";

import { useEffect, useState } from "react";

import { passwordConfirmError } from "@/lib/account-types";
import { recoveryLinkKind, type RecoveryLinkKind } from "@/lib/password-reset";

import { authAlert, authButton, authField, authLabel, authTextLink } from "./auth-fields";

const RECOVERY_KEY = "bf-password-recovery";

type Recovery =
  | { kind: "session"; accessToken: string; refreshToken: string }
  | { kind: "code"; code: string };

type Phase = "checking" | "ready" | "invalid" | "saving";

/**
 * Finishes a recovery link.
 *
 * This app's Supabase client is implicit and lives on the server, so it never
 * sees the hash. The hash is what a browser client would turn into
 * PASSWORD_RECOVERY: `type=recovery` plus the two tokens. A PKCE redirect
 * would be `?code=` instead, and the server tries to exchange that. The
 * tokens are held for this tab only, and dropped once the password is set.
 */
export function ResetPasswordForm() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const found = recoveryFromWindow();
    if (!found) {
      setPhase("invalid");
      return;
    }
    setRecovery(found);
    setPhase("ready");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!recovery) return;
    const problem = passwordConfirmError(password, confirm);
    if (problem) {
      setError(problem);
      return;
    }

    setPhase("saving");
    setError(null);
    try {
      const res = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password, ...recoveryFields(recovery) }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; signedIn?: boolean };
      if (!res.ok) {
        if (res.status === 401) {
          forgetRecovery();
          setPhase("invalid");
          return;
        }
        setError(data.error ?? "Couldn't update that password. Request a new link and try again.");
        setPhase("ready");
        return;
      }
      forgetRecovery();
      window.location.assign(data.signedIn ? "/explore?password=updated" : "/?password=updated");
    } catch {
      setError("Couldn't reach the server.");
      setPhase("ready");
    }
  }

  if (phase === "checking") {
    return <p className="text-on-deep-soft">Checking the reset link…</p>;
  }

  if (phase === "invalid") {
    return (
      <div>
        <p role="alert" className={authAlert}>
          This reset link is invalid or has expired.
        </p>
        <a href="/forgot-password" className={`mt-6 inline-block ${authTextLink}`}>
          Request a new one
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div>
        <label htmlFor="password" className={authLabel}>
          New password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          required
          minLength={8}
          className={authField}
        />
      </div>
      <div>
        <label htmlFor="confirm" className={authLabel}>
          Confirm password
        </label>
        <input
          id="confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          required
          minLength={8}
          className={authField}
        />
      </div>
      {error && (
        <p role="alert" className={authAlert}>
          {error}
        </p>
      )}
      <button type="submit" disabled={phase === "saving"} className={authButton}>
        {phase === "saving" ? "…" : "Update password"}
      </button>
    </form>
  );
}

function recoveryFields(recovery: Recovery): {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
} {
  if (recovery.kind === "code") return { code: recovery.code };
  return { accessToken: recovery.accessToken, refreshToken: recovery.refreshToken };
}

function recoveryFromWindow(): Recovery | null {
  const href = window.location.href;
  const kind: RecoveryLinkKind = recoveryLinkKind(href);
  if (kind === "error") {
    forgetRecovery();
    return null;
  }

  if (kind === "implicit") {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = hash.get("access_token") ?? "";
    const refreshToken = hash.get("refresh_token") ?? "";
    if (accessToken && refreshToken) {
      return keep({ kind: "session", accessToken, refreshToken });
    }
    forgetRecovery();
    return null;
  }

  if (kind === "pkce") {
    const code = new URL(href).searchParams.get("code") ?? "";
    if (code) return keep({ kind: "code", code });
    forgetRecovery();
    return null;
  }

  return rememberLoad();
}

function keep(recovery: Recovery): Recovery {
  remember(recovery);
  window.history.replaceState(null, "", "/reset-password");
  return recovery;
}

function remember(recovery: Recovery): void {
  sessionStorage.setItem(RECOVERY_KEY, JSON.stringify(recovery));
}

function rememberLoad(): Recovery | null {
  const raw = sessionStorage.getItem(RECOVERY_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Recovery>;
    if (
      parsed.kind === "session" &&
      typeof parsed.accessToken === "string" &&
      typeof parsed.refreshToken === "string"
    ) {
      return { kind: "session", accessToken: parsed.accessToken, refreshToken: parsed.refreshToken };
    }
    if (parsed.kind === "code" && typeof parsed.code === "string" && parsed.code) {
      return { kind: "code", code: parsed.code };
    }
  } catch {
    // A corrupt mark is not a session.
  }
  forgetRecovery();
  return null;
}

function forgetRecovery(): void {
  sessionStorage.removeItem(RECOVERY_KEY);
}
