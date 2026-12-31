CREATE TABLE body_measurements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_key TEXT NOT NULL DEFAULT 'owner',
  part TEXT NOT NULL,
  value_cm REAL NOT NULL,
  date TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
