-- College Election System - Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor to set up the database tables.

create extension if not exists "pgcrypto";

-- 1. Candidates Table (2 candidates per position: President, Secretary, Treasurer)
create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  position text not null check (position in ('President', 'Secretary', 'Treasurer')),
  slot integer not null check (slot in (1, 2)),
  name text not null,
  department text not null default '',
  symbol text not null default '',
  photo_url text not null default '',
  card_theme text not null default 'charcoal' check (card_theme in ('charcoal', 'coral')),
  created_at timestamptz not null default now(),
  unique (position, slot)
);

-- 2. Students Table (Bulk uploaded voters with auto-generated passwords)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  admission_number text not null unique,
  name text not null,
  class_name text not null,
  login_password text not null,
  photo_url text not null default '',
  has_voted boolean not null default false,
  voted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_class_name on public.students (class_name);
create index if not exists idx_students_has_voted on public.students (has_voted);

-- 3. Votes Table (One row per student submission, enforces single vote per student)
create table if not exists public.votes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students(id) on delete cascade,
  student_class text not null,
  president_candidate_id uuid references public.candidates(id) on delete set null,
  secretary_candidate_id uuid references public.candidates(id) on delete set null,
  treasurer_candidate_id uuid references public.candidates(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_votes_student_class on public.votes (student_class);

-- 4. Admin Settings Table (stores custom admin password hash)
create table if not exists public.admin_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- Grant access and configure RLS so both service_role and server-side anon key work cleanly
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.candidates, public.students, public.votes, public.admin_settings to anon, authenticated, service_role;

alter table public.candidates disable row level security;
alter table public.students disable row level security;
alter table public.votes disable row level security;
alter table public.admin_settings disable row level security;
