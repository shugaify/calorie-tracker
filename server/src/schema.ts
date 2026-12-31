import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const userKey = () => text("user_key").notNull().default("owner");

export const settings = sqliteTable("settings", {
  userKey: text("user_key").primaryKey(),
  trainingCalories: integer("training_calories").notNull().default(2200),
  restCalories: integer("rest_calories").notNull().default(2000),
  proteinG: integer("protein_g").notNull().default(165),
  fatG: integer("fat_g").notNull().default(60),
  fiberG: integer("fiber_g").notNull().default(30),
  waterMl: integer("water_ml").notNull().default(2500),
  splitDays: integer("split_days").notNull().default(4),
  age: integer("age"),
  sex: text("sex"),
  heightCm: real("height_cm"),
  weightKg: real("weight_kg"),
  activity: text("activity"),
  goal: text("goal"),
  onboarded: integer("onboarded").notNull().default(0),
  burnSource: text("burn_source").notNull().default("auto"),
  rotationNext: text("rotation_next").notNull().default("push"),
  targetWeightKg: real("target_weight_kg"),
  // عمود قديم لم يعد يُستخدم (يبقى افتراضيه لأن العمود NOT NULL في القاعدة):
  // لا إغلاق أسبوعي افتراضيًا، والإغلاق الآن لتاريخ مفرد في gym_closed_days.
  gymClosedWeekday: integer("gym_closed_weekday").notNull().default(5),
});

// تواريخ علّمها المستخدم بنفسه «الجيم مقفل» — لهذا التاريخ فقط، لا تتكرر أسبوعيًا
export const gymClosedDays = sqliteTable("gym_closed_days", {
  userKey: userKey(),
  date: text("date").notNull(),
}, (t) => [primaryKey({ columns: [t.userKey, t.date] })]);

export const dayTypes = sqliteTable("day_types", {
  userKey: userKey(),
  date: text("date").notNull(),
  kind: text("kind", { enum: ["training", "rest"] }).notNull(),
}, (t) => [primaryKey({ columns: [t.userKey, t.date] })]);

export const foodEntries = sqliteTable("food_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  date: text("date").notNull(),
  meal: text("meal", { enum: ["breakfast", "lunch", "snack", "dinner"] }).notNull(),
  name: text("name").notNull(),
  grams: real("grams").notNull(),
  kcal100: real("kcal100").notNull(),
  protein100: real("protein100").notNull(),
  carbs100: real("carbs100").notNull(),
  fat100: real("fat100").notNull(),
  fiber100: real("fiber100").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const waterEntries = sqliteTable("water_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  date: text("date").notNull(),
  ml: integer("ml").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const customFoods = sqliteTable("custom_foods", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  name: text("name").notNull(),
  kcal100: real("kcal100").notNull(),
  protein100: real("protein100").notNull(),
  carbs100: real("carbs100").notNull(),
  fat100: real("fat100").notNull(),
  fiber100: real("fiber100").notNull(),
  defaultGrams: real("default_grams").notNull().default(100),
});

export const measurements = sqliteTable("measurements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  date: text("date").notNull(),
  weightKg: real("weight_kg"),
  waistCm: real("waist_cm"),
});

export const workoutLogs = sqliteTable("workout_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  date: text("date").notNull(),
  splitDay: text("split_day").notNull(),
  exercise: text("exercise").notNull(),
  setIndex: integer("set_index").notNull(),
  weightKg: real("weight_kg"),
  reps: integer("reps"),
});

export const dailyHabits = sqliteTable("daily_habits", {
  userKey: userKey(),
  date: text("date").notNull(),
  creatine: integer("creatine").notNull().default(0),
  whey: integer("whey").notNull().default(0),
  steps: integer("steps"),
  sleepHours: real("sleep_hours"),
  soreness: integer("soreness"),
  restingHr: integer("resting_hr"),
}, (t) => [primaryKey({ columns: [t.userKey, t.date] })]);

export const exerciseBurns = sqliteTable("exercise_burns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  date: text("date").notNull(),
  splitDay: text("split_day").notNull(),
  exercise: text("exercise").notNull(),
  loadKg: real("load_kg").notNull(),
  reps: integer("reps").notNull(),
  sets: integer("sets").notNull(),
  durationMin: real("duration_min").notNull(),
  intensity: text("intensity").notNull(),
  burnedKcal: real("burned_kcal").notNull(),
});

export const watchImports = sqliteTable("watch_imports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  date: text("date").notNull(),
  source: text("source").notNull(),
  activeKcal: real("active_kcal").notNull(),
  steps: integer("steps"),
});

// قائمة تمارين مخصصة لكل حصة (إضافة/حذف/إعادة ترتيب/تبديل أولوية البريس)
export const exercisePlans = sqliteTable("exercise_plans", {
  userKey: userKey(),
  splitDay: text("split_day").notNull(),
  exercisesJson: text("exercises_json").notNull(),
}, (t) => [primaryKey({ columns: [t.userKey, t.splitDay] })]);

// نشاط رياضي خارج الحديد (كرة قدم، جري…): محروق بـMET، لا يُحتسب حصة PPL
// ولا يقدّم التدوير ولا يدخل حجم العضلات أو PR.
export const sportActivities = sqliteTable("sport_activities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  date: text("date").notNull(),
  activity: text("activity").notNull(),
  name: text("name").notNull(),
  durationMin: real("duration_min").notNull(),
  intensity: text("intensity").notNull(),
  met: real("met").notNull(),
  burnedKcal: real("burned_kcal").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const bodyMeasurements = sqliteTable("body_measurements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userKey: userKey(),
  part: text("part").notNull(),
  valueCm: real("value_cm").notNull(),
  date: text("date").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
