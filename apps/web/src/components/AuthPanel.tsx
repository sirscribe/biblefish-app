"use client";

import { useEffect, useState } from "react";

/**
 * Sign in, or create an account.
 *
 * Creating one asks for the access code. That code is the invitation: the
 * server rejects the account without it. Coming back is email and password.
 *
 * A hard navigation on success, deliberately. Next caches the redirect that
 * sent an unsigned visitor home from /explore, and a client-side push replays
 * it, so Start appears to do nothing. A full page load has no such cache.
 */

type Mode = "sign-in" | "create";

const field =
  "w-full rounded-[var(--radius-input)] border border-white/15 bg-white/5 px-4 py-3 text-on-deep placeholder:text-on-deep-soft/60";
const labelClass = "mb-1.5 block text-[length:var(--text-small)] text-on-deep-soft";

export function SignInLink({ className }: { className?: string }) {
  return (
    <a
      href="#enter"
      className={className}
      onClick={(e) => {
        const box = document.getElementById("enter");
        if (!box) return;
        e.preventDefault();
        box.scrollIntoView({ behavior: "smooth", block: "center" });
        window.dispatchEvent(new Event("bf-show-sign-in"));
      }}
    >
      Sign in
    </a>
  );
}

export function AuthPanel() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function show() {
      setMode("sign-in");
      window.setTimeout(() => document.getElementById("email")?.focus({ preventScroll: true }), 350);
    }
    window.addEventListener("bf-show-sign-in", show);
    return () => window.removeEventListener("bf-show-sign-in", show);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const path = mode === "sign-in" ? "/api/login" : "/api/signup";
    const body =
      mode === "sign-in" ? { email, password } : { name, email, password, code };
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        window.location.assign("/explore");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "That didn't work.");
      setBusy(false);
    } catch {
      setError("Couldn't reach the server.");
      setBusy(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === "create" && (
          <div>
            <label htmlFor="name" className={labelClass}>
              What should we call you?
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="given-name"
              placeholder="First name"
              required
              className={field}
            />
          </div>
        )}

        <div>
          <label htmlFor="email" className={labelClass}>
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete={mode === "sign-in" ? "username" : "email"}
            required
            className={field}
          />
        </div>

        <div>
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
            required
            minLength={8}
            className={field}
          />
        </div>

        {mode === "create" && (
          <div>
            <label htmlFor="code" className={labelClass}>
              Access code
            </label>
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              type="password"
              required
              autoComplete="off"
              className={field}
            />
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-[var(--radius-input)] border border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)] px-3 py-2 text-[length:var(--text-small)] text-[color:var(--color-alert)]"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 rounded-[var(--radius-input)] bg-accent px-5 py-3 font-semibold text-[color:var(--color-deep)] transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? "…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === "sign-in" ? "create" : "sign-in");
          setError(null);
        }}
        className="mt-4 text-left text-[length:var(--text-small)] text-on-deep underline underline-offset-2"
      >
        {mode === "sign-in" ? "Create an account" : "Have an account? Sign in"}
      </button>

      <p className="mt-6 text-[length:var(--text-micro)] leading-relaxed text-on-deep-soft">
        While Biblefish is in alpha,{" "}
        <strong className="font-semibold text-on-deep">
          conversations are saved and the team reads them
        </strong>{" "}
        — that is how we find out where the guide gets things wrong. Nothing is used to train any
        AI model.
      </p>
    </div>
  );
}
