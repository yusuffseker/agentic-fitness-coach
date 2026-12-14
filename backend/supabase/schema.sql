-- Agentic Fitness Coach - Supabase PostgreSQL Schema
-- Phase 1.1: Core tables, indexes, auth profile trigger, and least-privilege RLS policies

-- ============================================================================
-- 1. Tables
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  height_cm NUMERIC(5, 1),
  weight_kg NUMERIC(5, 2),
  goal TEXT,
  daily_calorie_target INT,
  daily_protein_target INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  equipment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workout_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.template_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES public.workout_templates(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
  order_index INT NOT NULL,
  target_sets INT,
  target_reps TEXT
);

CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.workout_templates(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  workout_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workout_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE RESTRICT,
  set_number INT NOT NULL,
  weight_kg NUMERIC(6, 2),
  reps INT NOT NULL,
  rir NUMERIC(3, 1),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.food_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  meal_type TEXT CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  food_name TEXT NOT NULL,
  calories INT NOT NULL,
  protein_g NUMERIC(6, 1) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(6, 1) NOT NULL DEFAULT 0,
  fat_g NUMERIC(6, 1) NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai', 'favorite')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.favorite_foods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  serving_desc TEXT,
  calories INT NOT NULL,
  protein_g NUMERIC(6, 1) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(6, 1) NOT NULL DEFAULT 0,
  fat_g NUMERIC(6, 1) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.athlete_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  summary_markdown TEXT NOT NULL,
  period_start DATE,
  period_end DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 2. Indexes
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS idx_exercises_global_lower_name
  ON public.exercises (lower(name))
  WHERE user_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_date
  ON public.workout_sessions (user_id, workout_date);

CREATE INDEX IF NOT EXISTS idx_food_logs_user_date
  ON public.food_logs (user_id, log_date);

CREATE INDEX IF NOT EXISTS idx_workout_sets_session_id
  ON public.workout_sets (session_id);

-- ============================================================================
-- 3. Trigger Functions & Triggers
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
      split_part(NEW.email, '@', 1)
    )
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 4. Row Level Security (Least Privilege)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorite_foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.athlete_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- profiles: users can only read and update their own profile row
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- exercises: users can read global or own exercises; mutate only own exercises
DROP POLICY IF EXISTS exercises_select_global_or_own ON public.exercises;
CREATE POLICY exercises_select_global_or_own
  ON public.exercises
  FOR SELECT
  TO authenticated
  USING (user_id IS NULL OR auth.uid() = user_id);

DROP POLICY IF EXISTS exercises_insert_own ON public.exercises;
CREATE POLICY exercises_insert_own
  ON public.exercises
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS exercises_update_own ON public.exercises;
CREATE POLICY exercises_update_own
  ON public.exercises
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS exercises_delete_own ON public.exercises;
CREATE POLICY exercises_delete_own
  ON public.exercises
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- workout_templates
DROP POLICY IF EXISTS workout_templates_select_own ON public.workout_templates;
CREATE POLICY workout_templates_select_own
  ON public.workout_templates
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_templates_insert_own ON public.workout_templates;
CREATE POLICY workout_templates_insert_own
  ON public.workout_templates
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_templates_update_own ON public.workout_templates;
CREATE POLICY workout_templates_update_own
  ON public.workout_templates
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_templates_delete_own ON public.workout_templates;
CREATE POLICY workout_templates_delete_own
  ON public.workout_templates
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- template_exercises
DROP POLICY IF EXISTS template_exercises_select_own ON public.template_exercises;
CREATE POLICY template_exercises_select_own
  ON public.template_exercises
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS template_exercises_insert_own ON public.template_exercises;
CREATE POLICY template_exercises_insert_own
  ON public.template_exercises
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS template_exercises_update_own ON public.template_exercises;
CREATE POLICY template_exercises_update_own
  ON public.template_exercises
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS template_exercises_delete_own ON public.template_exercises;
CREATE POLICY template_exercises_delete_own
  ON public.template_exercises
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- workout_sessions
DROP POLICY IF EXISTS workout_sessions_select_own ON public.workout_sessions;
CREATE POLICY workout_sessions_select_own
  ON public.workout_sessions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_sessions_insert_own ON public.workout_sessions;
CREATE POLICY workout_sessions_insert_own
  ON public.workout_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_sessions_update_own ON public.workout_sessions;
CREATE POLICY workout_sessions_update_own
  ON public.workout_sessions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_sessions_delete_own ON public.workout_sessions;
CREATE POLICY workout_sessions_delete_own
  ON public.workout_sessions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- workout_sets
DROP POLICY IF EXISTS workout_sets_select_own ON public.workout_sets;
CREATE POLICY workout_sets_select_own
  ON public.workout_sets
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_sets_insert_own ON public.workout_sets;
CREATE POLICY workout_sets_insert_own
  ON public.workout_sets
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_sets_update_own ON public.workout_sets;
CREATE POLICY workout_sets_update_own
  ON public.workout_sets
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS workout_sets_delete_own ON public.workout_sets;
CREATE POLICY workout_sets_delete_own
  ON public.workout_sets
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- food_logs
DROP POLICY IF EXISTS food_logs_select_own ON public.food_logs;
CREATE POLICY food_logs_select_own
  ON public.food_logs
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS food_logs_insert_own ON public.food_logs;
CREATE POLICY food_logs_insert_own
  ON public.food_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS food_logs_update_own ON public.food_logs;
CREATE POLICY food_logs_update_own
  ON public.food_logs
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS food_logs_delete_own ON public.food_logs;
CREATE POLICY food_logs_delete_own
  ON public.food_logs
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- favorite_foods
DROP POLICY IF EXISTS favorite_foods_select_own ON public.favorite_foods;
CREATE POLICY favorite_foods_select_own
  ON public.favorite_foods
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS favorite_foods_insert_own ON public.favorite_foods;
CREATE POLICY favorite_foods_insert_own
  ON public.favorite_foods
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS favorite_foods_update_own ON public.favorite_foods;
CREATE POLICY favorite_foods_update_own
  ON public.favorite_foods
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS favorite_foods_delete_own ON public.favorite_foods;
CREATE POLICY favorite_foods_delete_own
  ON public.favorite_foods
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- athlete_memories
DROP POLICY IF EXISTS athlete_memories_select_own ON public.athlete_memories;
CREATE POLICY athlete_memories_select_own
  ON public.athlete_memories
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS athlete_memories_insert_own ON public.athlete_memories;
CREATE POLICY athlete_memories_insert_own
  ON public.athlete_memories
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS athlete_memories_update_own ON public.athlete_memories;
CREATE POLICY athlete_memories_update_own
  ON public.athlete_memories
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS athlete_memories_delete_own ON public.athlete_memories;
CREATE POLICY athlete_memories_delete_own
  ON public.athlete_memories
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- chat_messages
DROP POLICY IF EXISTS chat_messages_select_own ON public.chat_messages;
CREATE POLICY chat_messages_select_own
  ON public.chat_messages
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS chat_messages_insert_own ON public.chat_messages;
CREATE POLICY chat_messages_insert_own
  ON public.chat_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS chat_messages_update_own ON public.chat_messages;
CREATE POLICY chat_messages_update_own
  ON public.chat_messages
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS chat_messages_delete_own ON public.chat_messages;
CREATE POLICY chat_messages_delete_own
  ON public.chat_messages
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- 5. Table Grants (authenticated role only; no table grants for anon)
-- ============================================================================

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.exercises,
  public.workout_templates,
  public.template_exercises,
  public.workout_sessions,
  public.workout_sets,
  public.food_logs,
  public.favorite_foods,
  public.athlete_memories,
  public.chat_messages
TO authenticated;
