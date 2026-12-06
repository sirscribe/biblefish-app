/**
 * Pure account rules. No database, so the browser bundle can share the types
 * and the server can test the guards without Supabase.
 */

export type Role = "reader" | "reviewer" | "admin";

export interface PersonRow {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  disabled: boolean;
  createdAt: string;
  lastSeenAt: string | null;
  conversations: number;
  turns: number;
  verses: number;
  costUsd: number;
}

export function isRole(value: unknown): value is Role {
  return value === "reader" || value === "reviewer" || value === "admin";
}

export function isStaff(role: Role): boolean {
  return role === "reviewer" || role === "admin";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return null;
  return email;
}

/** A name for transcripts. Not an email, and not optional. */
export function cleanDisplayName(raw: string): string | null {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 1 || name.length > 40) return null;
  return name;
}

export function passwordError(raw: string): string | null {
  if (raw.length < 8) return "Use at least 8 characters.";
  if (raw.length > 200) return "That password is too long.";
  return null;
}

/** The reset form asks twice. The first failure is the one worth showing. */
export function passwordConfirmError(password: string, confirm: string): string | null {
  return passwordError(password) ?? (password === confirm ? null : "Those passwords don't match.");
}

/** Signup is always a reader, unless this is the address named as the first admin. */
export function roleForSignup(email: string, adminEmail: string | undefined): Role {
  const expected = adminEmail?.trim().toLowerCase();
  if (expected && email === expected) return "admin";
  return "reader";
}

/**
 * Why a role change or a disable must be refused.
 *
 * An admin cannot demote or turn off their own row — that is how you lock
 * yourself out of the only door that can make another admin. The last active
 * admin cannot be removed either.
 */
export function accountChangeError(opts: {
  actorId: string;
  targetId: string;
  currentRole: Role;
  targetDisabled: boolean;
  nextRole?: Role;
  disabled?: boolean;
  activeAdmins: number;
}): string | null {
  const changingRole = opts.nextRole !== undefined && opts.nextRole !== opts.currentRole;
  const turningOff = opts.disabled === true && !opts.targetDisabled;
  if (opts.actorId === opts.targetId && (changingRole || turningOff)) {
    return "You can't change your own access.";
  }
  const leavesAdmin =
    opts.currentRole === "admin" &&
    !opts.targetDisabled &&
    (turningOff || (changingRole && opts.nextRole !== "admin"));
  if (leavesAdmin && opts.activeAdmins <= 1) return "Keep at least one admin.";
  return null;
}
