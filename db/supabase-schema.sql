-- Honne cloud database draft schema.
-- Target: Supabase / Postgres

create table if not exists public.signals (
  id text primary key,
  source text not null default 'X public post',
  author text not null,
  post_url text not null unique,
  original_post text not null,
  category text not null,
  motion text not null,
  surface_words text not null,
  honne text not null,
  human_translation text not null,
  author_analysis text,
  post_type text not null default 'standalone_or_quote',
  picked_reason text,
  hashtags text[] not null default '{}',
  image_url text,
  image_alt text,
  status text not null default 'published',
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.works (
  id text primary key,
  title text not null,
  room text not null,
  room_id text not null,
  worn_clothes text not null,
  surface_words text not null,
  honne text not null,
  what_it_protected text,
  human_translation text not null,
  related_question text,
  tags text[] not null default '{}',
  consent_status text not null default 'approved',
  is_anonymized boolean not null default true,
  withdrawal_available boolean not null default true,
  created_at date not null default current_date,
  published_at date
);

create table if not exists public.signal_runs (
  id uuid primary key default gen_random_uuid(),
  query text not null,
  rules jsonb not null default '{}'::jsonb,
  raw_result jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.signal_pick_slots (
  date_key date not null,
  slot_label text not null,
  priority boolean not null default false,
  status text not null default 'planned',
  signal_id text references public.signals(id) on delete set null,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (date_key, slot_label)
);

create table if not exists public.x_reply_logs (
  id uuid primary key default gen_random_uuid(),
  signal_id text references public.signals(id) on delete set null,
  post_url text not null,
  reply_text text not null,
  status text not null default 'pending',
  response jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.voice_submissions (
  id uuid primary key default gen_random_uuid(),
  social_voice text not null,
  scene text not null,
  under_voice text not null,
  protected_thing text,
  translation text,
  use_policy text not null default 'public',
  auto_publish text not null default 'yes',
  contact text,
  no_personal_info boolean not null default false,
  agree_ethics boolean not null default false,
  status text not null default 'received',
  created_at timestamptz not null default now()
);

create index if not exists signals_hashtags_idx on public.signals using gin (hashtags);
create index if not exists works_tags_idx on public.works using gin (tags);
create index if not exists signals_status_idx on public.signals (status, created_at desc);
create index if not exists signal_pick_slots_status_idx on public.signal_pick_slots (date_key, status);
create index if not exists x_reply_logs_signal_idx on public.x_reply_logs (signal_id, created_at desc);
create index if not exists voice_submissions_status_idx on public.voice_submissions (status, created_at desc);

alter table public.signals enable row level security;
alter table public.works enable row level security;
alter table public.signal_runs enable row level security;
alter table public.signal_pick_slots enable row level security;
alter table public.x_reply_logs enable row level security;
alter table public.voice_submissions enable row level security;

drop policy if exists "Published signals are publicly readable" on public.signals;
drop policy if exists "Approved works are publicly readable" on public.works;
drop policy if exists "Visitors can submit voices" on public.voice_submissions;

drop view if exists public.published_signals;

create view public.published_signals as
select
  id,
  source,
  author,
  post_url,
  original_post,
  category,
  motion,
  surface_words,
  honne,
  human_translation,
  post_type,
  hashtags,
  image_url,
  image_alt,
  status,
  created_at,
  published_at
from public.signals
where status = 'published';

create policy "Approved works are publicly readable"
  on public.works
  for select
  using (consent_status = 'approved');

create policy "Visitors can submit voices"
  on public.voice_submissions
  for insert
  with check (
    no_personal_info = true
    and agree_ethics = true
    and status in ('received', 'internal_only')
  );

-- Add admin write policies after auth is configured.
-- A common pattern is to create an `admin` claim or a private admin profile
-- table, then allow insert/update/delete only for those authenticated users.
revoke select on public.signals from anon, authenticated;
grant select on public.published_signals to anon, authenticated;
grant insert on public.voice_submissions to anon, authenticated;
