import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://gffvrxtynvdjqfwxwxvj.supabase.co';
const supabaseAnonKey = 'sb_publishable_EAq2tFpFtTDTIh3zxYDOaQ_4RsYJyGj';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseUrl !== 'https://gffvrxtynvdjqfwxwxvj.supabase.co' &&
  supabaseAnonKey &&
  supabaseAnonKey !== 'sb_publishable_EAq2tFpFtTDTIh3zxYDOaQ_4RsYJyGj'
);

if (!isSupabaseConfigured) {
  console.warn('Supabase chưa được cấu hình qua VITE_ env vars — đang dùng cấu hình tạm thời từ mã nguồn.');
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
