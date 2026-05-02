import { createClient } from "@supabase/supabase-js";
import { Database } from "@/types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// ─── Browser client (singleton) ─────────────────────────────────────────────
let browserClient: ReturnType<typeof createClient<Database>> | null = null;

export function getSupabaseBrowserClient() {
  if (!browserClient) {
    browserClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true, // picks up OAuth tokens from URL hash
      },
    });
  }
  return browserClient as any;
}

// ─── Auth helpers (browser) ──────────────────────────────────────────────────
export async function getUser() {
  const supabase = getSupabaseBrowserClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) return null;
  return user;
}

export async function signInWithEmail(email: string, password: string) {
  const supabase = getSupabaseBrowserClient();
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signUpWithEmail(email: string, password: string) {
  const supabase = getSupabaseBrowserClient();
  return supabase.auth.signUp({ email, password });
}

export async function signOut() {
  const supabase = getSupabaseBrowserClient();
  return supabase.auth.signOut();
}

export async function signInWithGithub() {
  const supabase = getSupabaseBrowserClient();
  return supabase.auth.signInWithOAuth({
    provider: "github",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      scopes: "read:user user:email",
    },
  });
}

export async function signInWithGoogle() {
  const supabase = getSupabaseBrowserClient();
  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });
}

// ─── Handle OAuth error redirect from callback ───────────────────────────────
export function getAuthCallbackError(searchParams: URLSearchParams): string | null {
  const error = searchParams.get("error");
  if (!error) return null;
  const map: Record<string, string> = {
    auth_callback_failed: "OAuth sign-in failed. Please try again.",
  };
  return map[error] ?? "Authentication error. Please try again.";
}

// ─── Query history helpers ────────────────────────────────────────────────────
export async function saveQueryHistory(
  userId: string,
  sql: string,
  analysis: any,
  aiAnalysis?: any,
  name?: string
) {
  const supabase = getSupabaseBrowserClient();
  return supabase
    .from("query_history")
    .insert({
      user_id: userId,
      sql,
      analysis,
      ai_analysis: aiAnalysis,
      name: name || `Query ${new Date().toLocaleTimeString()}`,
      is_favorite: false,
    })
    .select()
    .single();
}

export async function getQueryHistory(userId: string, limit = 50) {
  const supabase = getSupabaseBrowserClient();
  return supabase
    .from("query_history")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
}

export async function toggleFavorite(id: string, isFavorite: boolean) {
  const supabase = getSupabaseBrowserClient();
  return supabase
    .from("query_history")
    .update({ is_favorite: !isFavorite })
    .eq("id", id);
}

export async function deleteQueryHistory(id: string) {
  const supabase = getSupabaseBrowserClient();
  return supabase.from("query_history").delete().eq("id", id);
}

export async function saveQuery(
  userId: string,
  name: string,
  sql: string,
  description?: string,
  tags?: string[]
) {
  const supabase = getSupabaseBrowserClient();
  return supabase
    .from("saved_queries")
    .insert({
      user_id: userId,
      name,
      sql,
      description,
      tags: tags || [],
    })
    .select()
    .single();
}

export async function getSavedQueries(userId: string) {
  const supabase = getSupabaseBrowserClient();
  return supabase
    .from("saved_queries")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
}
