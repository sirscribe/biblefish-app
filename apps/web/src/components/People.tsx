"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { PersonRow, Role } from "@/lib/account-types";
import { formatCentralTime } from "@/lib/time";

const ROLE_LABEL: Record<Role, string> = {
  reader: "Reader",
  reviewer: "Reviewer",
  admin: "Admin",
};

/**
 * One row per account, with the activity already captured for them.
 * Reviewers see the numbers. An admin can change the role, turn the
 * account off, or set a new password — which signs that person out.
 */
export function People({
  people,
  canManage,
  selfId,
}: {
  people: PersonRow[];
  canManage: boolean;
  selfId: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function change(userId: string, body: Record<string, unknown>) {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, ...body }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "That didn't work.");
        setBusyId(null);
        return;
      }
      router.refresh();
      setBusyId(null);
    } catch {
      setError("Couldn't reach the server.");
      setBusyId(null);
    }
  }

  if (people.length === 0) {
    return <p className="text-[length:var(--text-small)] text-ink-soft">No accounts yet.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p
          role="alert"
          className="rounded-[var(--radius-input)] border border-[color:var(--color-alert)] bg-[color:var(--color-alert-wash)] px-3 py-2 text-[length:var(--text-small)] text-[color:var(--color-alert)]"
        >
          {error}
        </p>
      )}
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-surface">
        <table className="w-full text-left text-[length:var(--text-small)]">
          <thead className="border-b border-line text-ink-faint">
            <tr>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Role</Th>
              <Th>Last seen</Th>
              <Th right>Conversations</Th>
              <Th right>Messages</Th>
              <Th right>Verses</Th>
              <Th right>Cost</Th>
              {canManage && <Th> </Th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {people.map((person) => {
              const mine = person.id === selfId;
              const when = person.lastSeenAt ?? person.createdAt;
              return (
                <tr key={person.id} className={person.disabled ? "text-ink-faint" : undefined}>
                  <Td>
                    <span className="font-semibold text-ink">{person.displayName}</span>
                    {person.disabled && <span className="ml-2 text-ink-faint">off</span>}
                    {mine && <span className="ml-2 text-ink-faint">you</span>}
                  </Td>
                  <Td>{person.email}</Td>
                  <Td>
                    {canManage && !mine ? (
                      <select
                        aria-label={`Role for ${person.displayName}`}
                        value={person.role}
                        disabled={busyId === person.id}
                        onChange={(e) => change(person.id, { role: e.target.value })}
                        className="rounded-[var(--radius-chip)] border border-line bg-surface px-2 py-1 text-ink"
                      >
                        {(Object.keys(ROLE_LABEL) as Role[]).map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABEL[role]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      ROLE_LABEL[person.role]
                    )}
                  </Td>
                  <Td>
                    <time dateTime={when}>{formatCentralTime(when)}</time>
                  </Td>
                  <Td right>{person.conversations}</Td>
                  <Td right>{person.turns}</Td>
                  <Td right>{person.verses}</Td>
                  <Td right>${person.costUsd.toFixed(4)}</Td>
                  {canManage && (
                    <Td>
                      <div className="flex flex-col items-start gap-2">
                        {!mine && (
                          <button
                            type="button"
                            disabled={busyId === person.id}
                            onClick={() => change(person.id, { disabled: !person.disabled })}
                            className="text-accent-ink underline underline-offset-2 disabled:opacity-50"
                          >
                            {person.disabled ? "Turn on" : "Turn off"}
                          </button>
                        )}
                        <PasswordSet
                          name={person.displayName}
                          disabled={busyId === person.id}
                          onSave={(password) => change(person.id, { password })}
                        />
                      </div>
                    </Td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function PasswordSet({
  name,
  disabled,
  onSave,
}: {
  name: string;
  disabled: boolean;
  onSave: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  return (
    <details>
      <summary className="cursor-pointer text-accent-ink">Set password</summary>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (password.length < 8) return;
          onSave(password);
          setPassword("");
        }}
      >
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-label={`New password for ${name}`}
          autoComplete="new-password"
          minLength={8}
          className="w-36 rounded-[var(--radius-chip)] border border-line bg-page px-2 py-1 text-ink"
        />
        <button type="submit" disabled={disabled || password.length < 8} className="text-ink-soft">
          Save
        </button>
      </form>
    </details>
  );
}

function Th({ children, right }: { children?: React.ReactNode; right?: boolean }) {
  return <th className={`px-3 py-2 font-medium ${right ? "text-right" : ""}`}>{children}</th>;
}

function Td({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <td className={`px-3 py-2 align-top text-ink ${right ? "text-right tabular-nums" : ""}`}>
      {children}
    </td>
  );
}
