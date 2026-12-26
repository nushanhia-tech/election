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

-- Enable Row Level Security (API routes use SUPABASE_SERVICE_ROLE_KEY on the server)
alter table public.candidates enable row level security;
alter table public.students enable row level security;
alter table public.votes enable row level security;
alter table public.admin_settings enable row level security;
