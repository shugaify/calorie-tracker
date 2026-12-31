CREATE TABLE sport_activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_key TEXT NOT NULL DEFAULT 'owner',
  date TEXT NOT NULL,
  activity TEXT NOT NULL,
  name TEXT NOT NULL,
  duration_min REAL NOT NULL,
  intensity TEXT NOT NULL,
  met REAL NOT NULL,
  burned_kcal REAL NOT NULL,
  created_at INTEGER NOT NULL
);
