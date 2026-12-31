ALTER TABLE settings ADD COLUMN split_days INTEGER NOT NULL DEFAULT 4;
--> statement-breakpoint
CREATE TABLE workout_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  split_day TEXT NOT NULL,
  exercise TEXT NOT NULL,
  set_index INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER
);
--> statement-breakpoint
CREATE TABLE daily_habits (
  date TEXT PRIMARY KEY,
  creatine INTEGER NOT NULL DEFAULT 0,
  whey INTEGER NOT NULL DEFAULT 0,
  steps INTEGER,
  sleep_hours REAL
);
