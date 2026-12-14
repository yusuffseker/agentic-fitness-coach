-- Agentic Fitness Coach - Global Exercise Seed Data
-- Phase 1.1: 48 standard global gym exercises (user_id = NULL), idempotent via ON CONFLICT DO NOTHING

INSERT INTO public.exercises (user_id, name, muscle_group, equipment)
VALUES
  -- Chest (8)
  (NULL, 'Barbell Bench Press', 'chest', 'barbell'),
  (NULL, 'Incline Dumbbell Press', 'chest', 'dumbbell'),
  (NULL, 'Chest Press Machine', 'chest', 'machine'),
  (NULL, 'Incline Chest Press Machine', 'chest', 'machine'),
  (NULL, 'Pec Deck', 'chest', 'machine'),
  (NULL, 'Cable Chest Fly', 'chest', 'cable'),
  (NULL, 'Chest Dip', 'chest', 'bodyweight'),
  (NULL, 'Push-Up', 'chest', 'bodyweight'),

  -- Back (8)
  (NULL, 'Pull-Up', 'back', 'bodyweight'),
  (NULL, 'Lat Pulldown', 'back', 'cable'),
  (NULL, 'Seated Cable Row', 'back', 'cable'),
  (NULL, 'Chest-Supported Row Machine', 'back', 'machine'),
  (NULL, 'Barbell Bent-Over Row', 'back', 'barbell'),
  (NULL, 'One-Arm Dumbbell Row', 'back', 'dumbbell'),
  (NULL, 'Straight-Arm Cable Pulldown', 'back', 'cable'),
  (NULL, 'Back Extension', 'back', 'bodyweight'),

  -- Shoulders (7)
  (NULL, 'Barbell Overhead Press', 'shoulders', 'barbell'),
  (NULL, 'Seated Dumbbell Shoulder Press', 'shoulders', 'dumbbell'),
  (NULL, 'Shoulder Press Machine', 'shoulders', 'machine'),
  (NULL, 'Dumbbell Lateral Raise', 'shoulders', 'dumbbell'),
  (NULL, 'Cable Lateral Raise', 'shoulders', 'cable'),
  (NULL, 'Face Pull', 'shoulders', 'cable'),
  (NULL, 'Reverse Pec Deck', 'shoulders', 'machine'),

  -- Legs (11)
  (NULL, 'Barbell Back Squat', 'legs', 'barbell'),
  (NULL, 'Goblet Squat', 'legs', 'dumbbell'),
  (NULL, 'Leg Press', 'legs', 'machine'),
  (NULL, 'Hack Squat', 'legs', 'machine'),
  (NULL, 'Bulgarian Split Squat', 'legs', 'dumbbell'),
  (NULL, 'Romanian Deadlift', 'legs', 'barbell'),
  (NULL, 'Leg Extension', 'legs', 'machine'),
  (NULL, 'Seated Leg Curl', 'legs', 'machine'),
  (NULL, 'Lying Leg Curl', 'legs', 'machine'),
  (NULL, 'Barbell Hip Thrust', 'legs', 'barbell'),
  (NULL, 'Standing Calf Raise', 'legs', 'machine'),

  -- Arms (8)
  (NULL, 'Barbell Bicep Curl', 'arms', 'barbell'),
  (NULL, 'Incline Dumbbell Curl', 'arms', 'dumbbell'),
  (NULL, 'Hammer Curl', 'arms', 'dumbbell'),
  (NULL, 'Preacher Curl Machine', 'arms', 'machine'),
  (NULL, 'Cable Triceps Pushdown', 'arms', 'cable'),
  (NULL, 'Overhead Cable Triceps Extension', 'arms', 'cable'),
  (NULL, 'EZ-Bar Skull Crusher', 'arms', 'barbell'),
  (NULL, 'Triceps Dip Machine', 'arms', 'machine'),

  -- Core (6)
  (NULL, 'Cable Rope Crunch', 'core', 'cable'),
  (NULL, 'Hanging Leg Raise', 'core', 'bodyweight'),
  (NULL, 'Ab Crunch Machine', 'core', 'machine'),
  (NULL, 'Plank', 'core', 'bodyweight'),
  (NULL, 'Dead Bug', 'core', 'bodyweight'),
  (NULL, 'Cable Woodchopper', 'core', 'cable')
ON CONFLICT DO NOTHING;
