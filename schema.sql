-- ============================================================
-- 映集 · Supabase 数据库结构
-- 在 Supabase 控制台 → SQL Editor 中整段执行
-- ============================================================

-- 1. 用户扩展资料（关联 auth.users）
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  phone text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. 片单（收藏）
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id text not null,
  created_at timestamptz default now(),
  unique(user_id, movie_id)
);

-- 3. 评分（1-5 星）
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id text not null,
  score smallint not null check (score >= 1 and score <= 5),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, movie_id)
);

-- 4. 看过标记
create table if not exists public.watched (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id text not null,
  watched_at timestamptz default now(),
  unique(user_id, movie_id)
);

-- 索引
create index if not exists idx_favorites_user on public.favorites(user_id);
create index if not exists idx_ratings_user on public.ratings(user_id);
create index if not exists idx_watched_user on public.watched(user_id);

-- ============================================================
-- Row Level Security：用户只能读写自己的数据
-- ============================================================

alter table public.profiles enable row level security;
alter table public.favorites enable row level security;
alter table public.ratings enable row level security;
alter table public.watched enable row level security;

-- profiles
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

-- favorites
create policy "favorites_select_own" on public.favorites for select using (auth.uid() = user_id);
create policy "favorites_insert_own" on public.favorites for insert with check (auth.uid() = user_id);
create policy "favorites_delete_own" on public.favorites for delete using (auth.uid() = user_id);

-- ratings
create policy "ratings_select_own" on public.ratings for select using (auth.uid() = user_id);
create policy "ratings_insert_own" on public.ratings for insert with check (auth.uid() = user_id);
create policy "ratings_update_own" on public.ratings for update using (auth.uid() = user_id);
create policy "ratings_delete_own" on public.ratings for delete using (auth.uid() = user_id);

-- watched
create policy "watched_select_own" on public.watched for select using (auth.uid() = user_id);
create policy "watched_insert_own" on public.watched for insert with check (auth.uid() = user_id);
create policy "watched_delete_own" on public.watched for delete using (auth.uid() = user_id);

-- ============================================================
-- 新用户自动创建 profile
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), '映集用户')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
