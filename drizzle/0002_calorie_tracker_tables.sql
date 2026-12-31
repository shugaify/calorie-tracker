DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  training_calories INTEGER NOT NULL DEFAULT 2200,
  rest_calories INTEGER NOT NULL DEFAULT 2000,
  protein_g INTEGER NOT NULL DEFAULT 165,
  fat_g INTEGER NOT NULL DEFAULT 60,
  fiber_g INTEGER NOT NULL DEFAULT 30,
  water_ml INTEGER NOT NULL DEFAULT 2500
);
--> statement-breakpoint
CREATE TABLE day_types (
  date TEXT PRIMARY KEY,
  kind TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE food_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  meal TEXT NOT NULL,
  name TEXT NOT NULL,
  grams REAL NOT NULL,
  kcal100 REAL NOT NULL,
  protein100 REAL NOT NULL,
  carbs100 REAL NOT NULL,
  fat100 REAL NOT NULL,
  fiber100 REAL NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE water_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  ml INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE custom_foods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kcal100 REAL NOT NULL,
  protein100 REAL NOT NULL,
  carbs100 REAL NOT NULL,
  fat100 REAL NOT NULL,
  fiber100 REAL NOT NULL,
  default_grams REAL NOT NULL DEFAULT 100
);
--> statement-breakpoint
CREATE TABLE measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  weight_kg REAL,
  waist_cm REAL
);
