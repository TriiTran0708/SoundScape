-- ============================================================================
-- SoundScape - ADMIN CRUD (chạy 1 lần trong Supabase Dashboard > SQL Editor)
--
-- Admin duy nhất: tductri1@gmail.com
-- Tài khoản này đăng nhập bằng Google OAuth hoặc email + mật khẩu đều được,
-- vì cả hai cách đều tạo phiên Supabase với cùng email.
--
-- File này CHỈ THÊM mới: bảng songs, hàm is_soundscape_admin() và các policy
-- dành riêng cho admin. Không xóa/sửa bảng hay policy hiện có. Policy trong
-- Postgres là "permissive" (OR), nên user thường vẫn giữ nguyên quyền cũ.
-- ============================================================================

-- 1) Hàm kiểm tra admin (security definer để đọc auth.users).
--    Yêu cầu email đã được xác nhận để không ai đăng ký giả email admin được.
create or replace function public.is_soundscape_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and lower(u.email) = 'tductri1@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.is_soundscape_admin() from public;
grant execute on function public.is_soundscape_admin() to anon, authenticated;

-- 2) Bảng songs: bài hát do admin quản lý.
create table if not exists public.songs (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  artist      text not null default '',
  album       text not null default '',
  artwork_url text not null default '',
  preview_url text not null default '',
  mood        text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.songs enable row level security;

drop policy if exists "songs_public_read"  on public.songs;
drop policy if exists "songs_admin_insert" on public.songs;
drop policy if exists "songs_admin_update" on public.songs;
drop policy if exists "songs_admin_delete" on public.songs;

create policy "songs_public_read"  on public.songs for select using (true);
create policy "songs_admin_insert" on public.songs for insert to authenticated with check (public.is_soundscape_admin());
create policy "songs_admin_update" on public.songs for update to authenticated using (public.is_soundscape_admin()) with check (public.is_soundscape_admin());
create policy "songs_admin_delete" on public.songs for delete to authenticated using (public.is_soundscape_admin());

-- 3) Admin xem / sửa / xóa favorites của mọi user (chỉ thêm policy mới).
drop policy if exists "favorites_admin_select" on public.favorites;
drop policy if exists "favorites_admin_update" on public.favorites;
drop policy if exists "favorites_admin_delete" on public.favorites;

create policy "favorites_admin_select" on public.favorites for select to authenticated using (public.is_soundscape_admin());
create policy "favorites_admin_update" on public.favorites for update to authenticated using (public.is_soundscape_admin()) with check (public.is_soundscape_admin());
create policy "favorites_admin_delete" on public.favorites for delete to authenticated using (public.is_soundscape_admin());

-- 4) Admin xem / sửa / xóa listening_history của mọi user (chỉ thêm policy mới).
drop policy if exists "history_admin_select" on public.listening_history;
drop policy if exists "history_admin_update" on public.listening_history;
drop policy if exists "history_admin_delete" on public.listening_history;

create policy "history_admin_select" on public.listening_history for select to authenticated using (public.is_soundscape_admin());
create policy "history_admin_update" on public.listening_history for update to authenticated using (public.is_soundscape_admin()) with check (public.is_soundscape_admin());
create policy "history_admin_delete" on public.listening_history for delete to authenticated using (public.is_soundscape_admin());
