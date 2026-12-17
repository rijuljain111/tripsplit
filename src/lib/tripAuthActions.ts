import { ADMIN_EMAIL, getSupabaseClient, isAdminSession } from "@/lib/supabaseClient";
import type { Session } from "@supabase/supabase-js";

export async function signInTripAdmin(params: {
  email: string;
  password: string;
}): Promise<
  | { ok: true }
  | { ok: false; message: string }
> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email.trim(),
    password: params.password,
  });

  if (error) {
    return { ok: false, message: error.message };
  }
  if (!isAdminSession(data.session)) {
    await supabase.auth.signOut();
    return {
      ok: false,
      message: `Signed-in account (${data.user?.email || "unknown"}) is not the Trip Admin (${ADMIN_EMAIL}). Switching back to View Only.`,
    };
  }
  return { ok: true };
}

export async function signUpTripAdmin(params: {
  email: string;
  password: string;
}): Promise<{ ok: true; unlockedNow: boolean; message: string } | { ok: false; message: string }> {
  const cleanEmail = params.email.trim();
  if (cleanEmail.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    return {
      ok: false,
      message: `Only ${ADMIN_EMAIL} is authorized as Admin in database RLS.`,
    };
  }
  if (params.password.length < 6) {
    return {
      ok: false,
      message: "Use a password of at least 6 characters.",
    };
  }

  const supabase = getSupabaseClient();
  const redirectTo =
    typeof window !== "undefined" ? window.location.origin : undefined;
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
  });

  if (error) {
    return { ok: false, message: error.message };
  }
  if (data.session && isAdminSession(data.session)) {
    return {
      ok: true,
      unlockedNow: true,
      message: "Admin account created & unlocked!",
    };
  }
  return {
    ok: true,
    unlockedNow: false,
    message:
      "Admin account created! Click the link in your Gmail to verify (even if it redirects to localhost cleanly), then click Unlock Admin.",
  };
}

export async function signOutTripAdmin() {
  const supabase = getSupabaseClient();
  await supabase.auth.signOut();
}

export type { Session };
