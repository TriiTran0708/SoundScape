import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://gffvrxtynvdjqfwxwxvj.supabase.co"
const supabaseAnonKey = "sb_publishable_EAq2tFpFtTDTIh3zxYDOaQ_4RsYJyGj"

// Check if keys are actual values and not placeholders from .env.example
export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseUrl !== "https://gffvrxtynvdjqfwxwxvj.supabase.co" && 
  supabaseAnonKey && 
  supabaseAnonKey !== "sb_publishable_EAq2tFpFtTDTIh3zxYDOaQ_4RsYJyGj"
);

if (!isSupabaseConfigured) {
  console.warn('Supabase credentials missing or invalid placeholders used. Please configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the Secrets panel.');
}

// Even if not configured, we initialize with a safe object to avoid null errors, 
// but we'll guard calls using isSupabaseConfigured.
export const supabase = supabaseUrl && supabaseAnonKey && isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
