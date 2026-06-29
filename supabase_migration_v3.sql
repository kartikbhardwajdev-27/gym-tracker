-- ============================================================
-- MIGRATION — only run this if you already created the tables
-- with an earlier version (before per-set profiles).
-- If you're setting up fresh, just run supabase_schema.sql instead.
-- ============================================================

-- Add the profile column to workout_sets.
alter table workout_sets
  add column if not exists profile text;

-- Backfill existing sets from their parent workout's profile.
update workout_sets s
set profile = w.profile
from workouts w
where s.workout_id = w.id
  and s.profile is null;

-- Now enforce the constraint.
alter table workout_sets
  alter column profile set not null;

alter table workout_sets
  drop constraint if exists workout_sets_profile_check;
alter table workout_sets
  add constraint workout_sets_profile_check check (profile in ('me','ashwani'));

create index if not exists idx_sets_profile on workout_sets(profile);
