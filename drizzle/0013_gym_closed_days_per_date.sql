CREATE TABLE gym_closed_days (
  user_key TEXT NOT NULL DEFAULT 'owner',
  date TEXT NOT NULL,
  PRIMARY KEY (user_key, date)
);
