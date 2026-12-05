/**
 * Accounts. Email and password live in Supabase Auth. Role, display name,
 * and whether someone is still allowed in live here, in `profiles`.
 *
 * The browser never talks to Supabase. Signup goes through our server, which
 * checks the access code first and then calls the admin API. Password checks
 * use a throwaway client: signing in on the shared service client would
 * replace its key with that person's token, and every later query would run
 * as them — against tables they are not allowed to touch.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  accountChangeError,
  isRole,
  roleForSignup,
  type PersonRow,
  type Role,
} from "@/lib/account-types";
import { openSession, sessionCookieFrom } from "@/lib/session";

export type { PersonRow, Role };
export {
  accountChangeError,
  cleanDisplayName,
  isRole,
  isStaff,
  normalizeEmail,
  passwordError,
  roleForSignup,
} from "@/lib/account-types";

export interface Account {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: Role;
  readonly sessionVersion: number;
}

type Failure = { error: string; status: number };

let service: SupabaseClient | null | undefined;

function serviceDb(): SupabaseClient | null {
  if (service !== undefined) return service;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    service = null;
    return null;
  }
  service = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return service;
}

/** A fresh client per password check. Never the cached service client. */
function passwordDb(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

interface ProfileRow {
  id: string;
  email: string;
  display_name: string;
  role: string;
  session_version: number;
  disabled_at: string | null;
  created_at: string;
  last_seen_at: string | null;
}

function toAccount(row: ProfileRow): Account | null {
  if (!isRole(row.role)) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    sessionVersion: row.session_version,
  };
}

export async function readAccount(cookieValue: string | undefined): Promise<Account | null> {
  const token = await openSession(cookieValue);
  if (!token) return null;
  const supabase = serviceDb();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, display_name, role, session_version, disabled_at, created_at, last_seen_at")
    .eq("id", token.userId)
    .maybeSingle();
  if (error || !data) return null;

  const row = data as ProfileRow;
  if (row.disabled_at) return null;
  if (row.session_version !== token.sessionVersion) return null;
  return toAccount(row);
}

export async function accountFromRequest(request: Request): Promise<Account | null> {
  return readAccount(sessionCookieFrom(request.headers.get("cookie")));
}

async function activeAdminCount(supabase: SupabaseClient): Promise<number> {
  const { count, error } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin")
    .is("disabled_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function registerAccount(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ account: Account } | Failure> {
  const supabase = serviceDb();
  if (!supabase) return { error: "Accounts aren't available on this deployment yet.", status: 503 };

  const role = roleForSignup(input.email, process.env.ADMIN_EMAIL);
  const { data, error } = await supabase.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  });
  if (error || !data.user) {
    const message = error?.message ?? "";
    if (/already|registered|exists/i.test(message)) {
      return { error: "That email already has an account. Sign in instead.", status: 409 };
    }
    return { error: "Couldn't create that account.", status: 400 };
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: data.user.id,
    email: input.email,
    display_name: input.displayName,
    role,
    session_version: 1,
  });
  if (profileError) {
    await supabase.auth.admin.deleteUser(data.user.id);
    console.error("[accounts] profile insert failed", profileError.message);
    return {
      error: "Accounts aren't ready yet. The profiles table still needs to be created.",
      status: 503,
    };
  }

  return {
    account: {
      id: data.user.id,
      email: input.email,
      displayName: input.displayName,
      role,
      sessionVersion: 1,
    },
  };
}

export async function authenticate(input: {
  email: string;
  password: string;
}): Promise<{ account: Account } | Failure> {
  const passwords = passwordDb();
  const supabase = serviceDb();
  if (!passwords || !supabase) {
    return { error: "Accounts aren't available on this deployment yet.", status: 503 };
  }

  const { data, error } = await passwords.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error || !data.user) {
    return { error: "That email and password don't match.", status: 401 };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, display_name, role, session_version, disabled_at, created_at, last_seen_at")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError || !profile) {
    return { error: "That account isn't set up.", status: 401 };
  }

  const row = profile as ProfileRow;
  if (row.disabled_at) return { error: "This account is turned off.", status: 403 };
  const account = toAccount(row);
  if (!account) return { error: "That account isn't set up.", status: 401 };

  await supabase
    .from("profiles")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", account.id);

  return { account };
}

export async function updateAccount(opts: {
  actor: Account;
  targetId: string;
  role?: Role;
  disabled?: boolean;
  password?: string;
}): Promise<{ ok: true } | Failure> {
  if (opts.actor.role !== "admin") {
    return { error: "Only an admin can change accounts.", status: 403 };
  }
  const supabase = serviceDb();
  if (!supabase) return { error: "Accounts aren't available on this deployment yet.", status: 503 };

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, display_name, role, session_version, disabled_at, created_at, last_seen_at")
    .eq("id", opts.targetId)
    .maybeSingle();
  if (error || !data) return { error: "No such account.", status: 404 };
  const row = data as ProfileRow;
  if (!isRole(row.role)) return { error: "No such account.", status: 404 };

  const changingAccess = opts.role !== undefined || opts.disabled !== undefined;
  if (changingAccess) {
    const message = accountChangeError({
      actorId: opts.actor.id,
      targetId: row.id,
      currentRole: row.role,
      targetDisabled: row.disabled_at !== null,
      nextRole: opts.role,
      disabled: opts.disabled,
      activeAdmins: await activeAdminCount(supabase),
    });
    if (message) return { error: message, status: 400 };
  }

  const patch: Record<string, unknown> = {};
  if (opts.role && opts.role !== row.role) patch.role = opts.role;
  if (opts.disabled === true && !row.disabled_at) patch.disabled_at = new Date().toISOString();
  if (opts.disabled === false && row.disabled_at) patch.disabled_at = null;

  if (opts.password) {
    const { error: passwordError } = await supabase.auth.admin.updateUserById(row.id, {
      password: opts.password,
    });
    if (passwordError) return { error: "Couldn't set that password.", status: 400 };
    patch.session_version = row.session_version + 1;
  }

  if (Object.keys(patch).length === 0) return { ok: true };

  const { error: updateError } = await supabase.from("profiles").update(patch).eq("id", row.id);
  if (updateError) {
    console.error("[accounts] update failed", updateError.message);
    return { error: "Couldn't save that.", status: 500 };
  }
  return { ok: true };
}

/** Null when profiles cannot be read — usually the migration has not been run. */
export async function listPeople(): Promise<PersonRow[] | null> {
  const supabase = serviceDb();
  if (!supabase) return null;

  const [profiles, conversations, messages, usage, opens] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, display_name, role, session_version, disabled_at, created_at, last_seen_at"),
    supabase.from("conversations").select("id, user_id"),
    supabase.from("messages").select("conversation_id"),
    supabase.from("usage_events").select("user_id, cost_usd"),
    supabase.from("verse_opens").select("conversation_id"),
  ]);
  if (profiles.error) return null;

  const owner = new Map<string, string>();
  for (const c of (conversations.data ?? []) as { id: string; user_id: string | null }[]) {
    if (c.user_id) owner.set(c.id, c.user_id);
  }

  const turns = new Map<string, number>();
  for (const m of (messages.data ?? []) as { conversation_id: string }[]) {
    const id = owner.get(m.conversation_id);
    if (!id) continue;
    turns.set(id, (turns.get(id) ?? 0) + 1);
  }

  const verses = new Map<string, number>();
  for (const o of (opens.data ?? []) as { conversation_id: string }[]) {
    const id = owner.get(o.conversation_id);
    if (!id) continue;
    verses.set(id, (verses.get(id) ?? 0) + 1);
  }

  const cost = new Map<string, number>();
  const convos = new Map<string, number>();
  for (const c of owner.values()) convos.set(c, (convos.get(c) ?? 0) + 1);
  for (const u of (usage.data ?? []) as { user_id: string | null; cost_usd: number | string }[]) {
    if (!u.user_id) continue;
    cost.set(u.user_id, (cost.get(u.user_id) ?? 0) + (Number(u.cost_usd) || 0));
  }

  const rows: PersonRow[] = [];
  for (const raw of (profiles.data ?? []) as ProfileRow[]) {
    if (!isRole(raw.role)) continue;
    rows.push({
      id: raw.id,
      email: raw.email,
      displayName: raw.display_name,
      role: raw.role,
      disabled: raw.disabled_at !== null,
      createdAt: raw.created_at,
      lastSeenAt: raw.last_seen_at,
      conversations: convos.get(raw.id) ?? 0,
      turns: turns.get(raw.id) ?? 0,
      verses: verses.get(raw.id) ?? 0,
      costUsd: cost.get(raw.id) ?? 0,
    });
  }

  rows.sort((a, b) => {
    if (a.disabled !== b.disabled) return a.disabled ? 1 : -1;
    const aSeen = a.lastSeenAt ?? a.createdAt;
    const bSeen = b.lastSeenAt ?? b.createdAt;
    return bSeen.localeCompare(aSeen);
  });
  return rows;
}
