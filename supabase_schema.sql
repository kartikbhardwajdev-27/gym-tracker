-- ============================================================
-- GYM TRACKER — Supabase schema
-- Model: one shared login, two profiles (you + Ashwani).
-- All rows belong to auth.uid() (the shared account).
-- Each row is tagged with profile ('me' | 'ashwani') so charts
-- and history stay separate per person.
-- Run this in Supabase → SQL Editor.
-- ============================================================

-- Reusable exercise library
create table if not exists exercises (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  muscle_group text,
  created_at timestamptz default now()
);

-- A workout session
create table if not exists workouts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  profile    text not null check (profile in ('me','ashwani')),
  date       date not null default current_date,
  notes      text,
  created_at timestamptz default now()
);

-- Sets logged within a workout (profile-tagged so a single shared
-- session can hold both lifters' sets)
create table if not exists workout_sets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  workout_id  uuid not null references workouts(id) on delete cascade,
  profile     text not null check (profile in ('me','ashwani')),
  exercise_id uuid not null references exercises(id) on delete restrict,
  set_number  int not null,
  reps        int,
  weight_kg   numeric(6,2),
  created_at  timestamptz default now()
);

-- Body metrics (weight + optional measurements)
create table if not exists body_metrics (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  profile      text not null check (profile in ('me','ashwani')),
  date         date not null default current_date,
  weight_kg    numeric(6,2),
  body_fat_pct numeric(4,1),
  measurements jsonb,
  created_at   timestamptz default now()
);

create index if not exists idx_workouts_profile_date on workouts(profile, date);
create index if not exists idx_sets_workout on workout_sets(workout_id);
create index if not exists idx_metrics_profile_date on body_metrics(profile, date);

-- ============================================================
-- Row Level Security: a row is visible/editable only by the
-- account that owns it (auth.uid()).
-- ============================================================
alter table exercises    enable row level security;
alter table workouts     enable row level security;
alter table workout_sets enable row level security;
alter table body_metrics enable row level security;

create policy "own exercises"   on exercises    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own workouts"    on workouts     for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own sets"        on workout_sets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own metrics"     on body_metrics for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- Optional starter exercises. Run AFTER you've signed up once,
-- replacing 'YOUR_USER_ID' with your auth user id, or just add
-- exercises from the app UI.
-- ============================================================
-- insert into exercises (user_id, name, muscle_group) values
--   ('YOUR_USER_ID','Bench Press','Chest'),
--   ('YOUR_USER_ID','Squat','Legs'),
--   ('YOUR_USER_ID','Deadlift','Back'),
--   ('YOUR_USER_ID','Overhead Press','Shoulders'),
--   ('YOUR_USER_ID','Barbell Row','Back'),
--   ('YOUR_USER_ID','Pull Up','Back'),
--   ('YOUR_USER_ID','Bicep Curl','Arms');
