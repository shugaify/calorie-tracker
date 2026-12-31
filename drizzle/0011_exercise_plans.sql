CREATE TABLE exercise_plans (
  user_key TEXT NOT NULL DEFAULT 'owner',
  split_day TEXT NOT NULL,
  exercises_json TEXT NOT NULL,
  PRIMARY KEY (user_key, split_day)
);
