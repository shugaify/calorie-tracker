CREATE TABLE settings_new (
  user_key TEXT PRIMARY KEY,
  training_calories INTEGER NOT NULL DEFAULT 2200,
  rest_calories INTEGER NOT NULL DEFAULT 2000,
  protein_g INTEGER NOT NULL DEFAULT 165,
  fat_g INTEGER NOT NULL DEFAULT 60,
  fiber_g INTEGER NOT NULL DEFAULT 30,
  water_ml INTEGER NOT NULL DEFAULT 2500,
  split_days INTEGER NOT NULL DEFAULT 4,
  age INTEGER, sex TEXT, height_cm REAL, weight_kg REAL,
  activity TEXT, goal TEXT,
  onboarded INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
INSERT INTO settings_new (user_key, training_calories, rest_calories, protein_g, fat_g, fiber_g, water_ml, split_days, age, sex, height_cm, weight_kg, activity, goal, onboarded)
SELECT 'owner', training_calories, rest_calories, protein_g, fat_g, fiber_g, water_ml, split_days, age, sex, height_cm, weight_kg, activity, goal, onboarded FROM settings;
--> statement-breakpoint
DROP TABLE settings;
--> statement-breakpoint
ALTER TABLE settings_new RENAME TO settings;
--> statement-breakpoint
CREATE TABLE day_types_new (
  user_key TEXT NOT NULL DEFAULT 'owner',
  date TEXT NOT NULL,
  kind TEXT NOT NULL,
  PRIMARY KEY (user_key, date)
);
--> statement-breakpoint
INSERT INTO day_types_new (user_key, date, kind) SELECT 'owner', date, kind FROM day_types;
--> statement-breakpoint
DROP TABLE day_types;
--> statement-breakpoint
ALTER TABLE day_types_new RENAME TO day_types;
--> statement-breakpoint
CREATE TABLE daily_habits_new (
  user_key TEXT NOT NULL DEFAULT 'owner',
  date TEXT NOT NULL,
  creatine INTEGER NOT NULL DEFAULT 0,
  whey INTEGER NOT NULL DEFAULT 0,
  steps INTEGER,
  sleep_hours REAL,
  PRIMARY KEY (user_key, date)
);
--> statement-breakpoint
INSERT INTO daily_habits_new (user_key, date, creatine, whey, steps, sleep_hours)
SELECT 'owner', date, creatine, whey, steps, sleep_hours FROM daily_habits;
--> statement-breakpoint
DROP TABLE daily_habits;
--> statement-breakpoint
ALTER TABLE daily_habits_new RENAME TO daily_habits;
--> statement-breakpoint
ALTER TABLE food_entries ADD COLUMN user_key TEXT NOT NULL DEFAULT 'owner';
--> statement-breakpoint
ALTER TABLE water_entries ADD COLUMN user_key TEXT NOT NULL DEFAULT 'owner';
--> statement-breakpoint
ALTER TABLE custom_foods ADD COLUMN user_key TEXT NOT NULL DEFAULT 'owner';
--> statement-breakpoint
ALTER TABLE measurements ADD COLUMN user_key TEXT NOT NULL DEFAULT 'owner';
--> statement-breakpoint
ALTER TABLE workout_logs ADD COLUMN user_key TEXT NOT NULL DEFAULT 'owner';
--> statement-breakpoint
CREATE TABLE exercise_burns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_key TEXT NOT NULL DEFAULT 'owner',
  date TEXT NOT NULL,
  split_day TEXT NOT NULL,
  exercise TEXT NOT NULL,
  load_kg REAL NOT NULL,
  reps INTEGER NOT NULL,
  sets INTEGER NOT NULL,
  duration_min REAL NOT NULL,
  intensity TEXT NOT NULL,
  burned_kcal REAL NOT NULL
);
