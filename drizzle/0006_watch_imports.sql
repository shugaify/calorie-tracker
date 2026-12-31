ALTER TABLE settings ADD COLUMN burn_source TEXT NOT NULL DEFAULT 'auto';
--> statement-breakpoint
CREATE TABLE watch_imports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_key TEXT NOT NULL DEFAULT 'owner',
  date TEXT NOT NULL,
  source TEXT NOT NULL,
  active_kcal REAL NOT NULL,
  steps INTEGER
);
