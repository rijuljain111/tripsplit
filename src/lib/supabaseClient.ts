import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

export const ADMIN_EMAIL = "rijuljain111@gmail.com";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

let browserClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function getSupabaseClient(): SupabaseClient {
  if (!browserClient) {
    browserClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}

export function isAdminSession(session: Session | null): boolean {
  if (!session?.user?.email) return false;
  return session.user.email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase();
}
