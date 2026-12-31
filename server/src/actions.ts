import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq, gte, lte, and, isNull } from "drizzle-orm";
import * as schema from "./schema";
import { CATALOG } from "./catalog";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const meal = z.enum(["breakfast", "lunch", "snack", "dinner"]);
const bodyPart = z.enum([
  "neck", "chest", "shoulders",
  "arm_r_relaxed", "arm_r_flexed", "arm_l_relaxed", "arm_l_flexed",
  "forearm_r", "forearm_l", "waist", "hips",
  "thigh_r", "thigh_l", "calf_r", "calf_l",
]);

// نشاط رياضي خارج الحديد: قيم MET مرجعية تقريبية لكل نشاط وشدة
// (نطاقات Compendium of Physical Activities)، والمحروق = MET × وزن الجسم × الساعات.
const sportActivityKey = z.enum(["football", "running", "swimming", "cycling", "walking", "other"]);
const sportIntensity = z.enum(["light", "moderate", "vigorous"]);
const SPORTS: Record<z.infer<typeof sportActivityKey>, { label: string; met: Record<z.infer<typeof sportIntensity>, number> }> = {
  football: { label: "كرة قدم", met: { light: 5, moderate: 7, vigorous: 10 } },
  running: { label: "جري", met: { light: 6, moderate: 9.8, vigorous: 11.5 } },
  swimming: { label: "سباحة", met: { light: 5.8, moderate: 8.3, vigorous: 9.8 } },
  cycling: { label: "دراجة", met: { light: 4, moderate: 6.8, vigorous: 10 } },
  walking: { label: "مشي", met: { light: 2.8, moderate: 3.5, vigorous: 4.3 } },
  other: { label: "نشاط آخر", met: { light: 3, moderate: 5, vigorous: 7 } },
};
const sportRow = z.object({
  id: z.number(),
  activity: z.string(),
  name: z.string(),
  durationMin: z.number(),
  intensity: z.string(),
  met: z.number(),
  burnedKcal: z.number(),
});

const nutrients = {
  kcal100: z.number().min(0).max(1000),
  protein100: z.number().min(0).max(100),
  carbs100: z.number().min(0).max(100),
  fat100: z.number().min(0).max(100),
  fiber100: z.number().min(0).max(100),
};

const settingsSchema = z.object({
  trainingCalories: z.number(),
  restCalories: z.number(),
  proteinG: z.number(),
  fatG: z.number(),
  fiberG: z.number(),
  waterMl: z.number(),
  splitDays: z.number(),
  age: z.number().nullable(),
  sex: z.string().nullable(),
  heightCm: z.number().nullable(),
  weightKg: z.number().nullable(),
  activity: z.string().nullable(),
  goal: z.string().nullable(),
  onboarded: z.boolean(),
  burnSource: z.string(),
  rotationNext: z.string(),
  targetWeightKg: z.number().nullable(),
});

const planExercise = z.object({
  name: z.string().trim().min(1).max(80),
  english: z.string().max(80),
  muscle: z.string().trim().min(1).max(60),
  sets: z.number().int().min(1).max(10),
  reps: z.string().trim().min(1).max(30),
  restSec: z.number().int().min(0).max(600),
  tip: z.string().max(200).nullable(),
  optional: z.boolean(),
});
const workoutLogRow = z.object({
  date: dateStr,
  splitDay: z.string().min(1).max(20),
  exercise: z.string().min(1).max(80),
  setIndex: z.number().int().min(0).max(20),
  weightKg: z.number().min(0).max(500).nullable(),
  reps: z.number().int().min(0).max(200).nullable(),
});

function shiftDateKey(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// إغلاق الجيم لتاريخ مفرد علّمه المستخدم بنفسه؛ لا إغلاق أسبوعي افتراضيًا
async function gymClosedDates(ctx: Ctx, from: string, to: string): Promise<string[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.gymClosedDays)
    .where(and(
      eq(schema.gymClosedDays.userKey, uid(ctx)),
      gte(schema.gymClosedDays.date, from),
      lte(schema.gymClosedDays.date, to),
    ))
    .orderBy(asc(schema.gymClosedDays.date));
  return rows.map((r) => r.date);
}

// فصل بيانات كل مستخدم: المالك يحتفظ ببياناته، وكل زائر/مشارك له مساحته.
function uid(ctx: Ctx): string {
  const v = ctx.viewer;
  // المنصة لا تمرّر هوية في كل سياق؛ غيابها يعني جلسة المالك الخاصة.
  if (!v) return "owner";
  if (v.source === "local" && v.onBehalfOf) return v.onBehalfOf.museId;
  if (v.isOwner) return "owner";
  if (v.source === "peer") return v.museId;
  if (v.source === "local") return v.userId;
  return v.shareId;
}

async function loadSettings(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.userKey, uid(ctx)));
  const row = rows[0];
  if (row) {
    return {
      trainingCalories: row.trainingCalories,
      restCalories: row.restCalories,
      proteinG: row.proteinG,
      fatG: row.fatG,
      fiberG: row.fiberG,
      waterMl: row.waterMl,
      splitDays: row.splitDays,
      age: row.age, sex: row.sex, heightCm: row.heightCm,
      weightKg: row.weightKg, activity: row.activity, goal: row.goal,
      onboarded: row.onboarded === 1,
      burnSource: row.burnSource,
      rotationNext: row.rotationNext,
      targetWeightKg: row.targetWeightKg,
    };
  }
  return { trainingCalories: 2200, restCalories: 2000, proteinG: 165, fatG: 60, fiberG: 30, waterMl: 2500, splitDays: 4, age: null, sex: null, heightCm: null, weightKg: null, activity: null, goal: null, onboarded: false, burnSource: "auto", rotationNext: "push", targetWeightKg: null };
}

const entrySchema = z.object({
  id: z.number(),
  meal,
  name: z.string(),
  grams: z.number(),
  kcal100: z.number(),
  protein100: z.number(),
  carbs100: z.number(),
  fat100: z.number(),
  fiber100: z.number(),
});

const foodSchema = z.object({
  name: z.string(),
  ...nutrients,
  defaultGrams: z.number(),
  unit: z.string().nullable(),
  customId: z.number().nullable(),
});

export const Actions = {
  getDay: defineAction({
    description: "يجلب إدخالات يوم معين والماء ونوع اليوم والأهداف.",
    request: z.object({ date: dateStr }),
    response: z.object({
      settings: settingsSchema,
      kind: z.enum(["training", "rest"]),
      entries: z.array(entrySchema),
      waterMl: z.number(),
      burnedKcal: z.number(),
      deviceBurnedKcal: z.number(),
      watchBurnedKcal: z.number(),
      sportBurnedKcal: z.number(),
      sportActivities: z.array(sportRow),
      gymClosed: z.boolean(),
      gymClosedTomorrow: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [settings, kinds, entries, water, burns, watch, sports, closedDates] = await Promise.all([
        loadSettings(ctx),
        db.select().from(schema.dayTypes).where(and(eq(schema.dayTypes.userKey, uid(ctx)), eq(schema.dayTypes.date, args.date))),
        db.select().from(schema.foodEntries).where(and(eq(schema.foodEntries.userKey, uid(ctx)), eq(schema.foodEntries.date, args.date))).orderBy(asc(schema.foodEntries.id)),
        db.select().from(schema.waterEntries).where(and(eq(schema.waterEntries.userKey, uid(ctx)), eq(schema.waterEntries.date, args.date))),
        db.select().from(schema.exerciseBurns).where(and(eq(schema.exerciseBurns.userKey, uid(ctx)), eq(schema.exerciseBurns.date, args.date))),
        db.select().from(schema.watchImports).where(and(eq(schema.watchImports.userKey, uid(ctx)), eq(schema.watchImports.date, args.date))),
        db.select().from(schema.sportActivities).where(and(eq(schema.sportActivities.userKey, uid(ctx)), eq(schema.sportActivities.date, args.date))).orderBy(asc(schema.sportActivities.id)),
        gymClosedDates(ctx, args.date, shiftDateKey(args.date, 1)),
      ]);
      const deviceBurned = burns.reduce((sum, b) => sum + b.burnedKcal, 0);
      const sportBurned = sports.reduce((sum, s) => sum + s.burnedKcal, 0);
      const watchBurned = watch.reduce((sum, w) => sum + w.activeKcal, 0);
      // منع الازدواج: سعرات نشاط الساعة تشمل الرياضة والحديد معًا، فيُحتسب
      // مصدر واحد فقط — إما الساعة وحدها أو (الأجهزة + الرياضة) يدويًا.
      const manualBurned = deviceBurned + sportBurned;
      // المصدر المعتمد يُحتسب إن وُجد، وإلا فالمصدر الآخر — مصدر واحد دائمًا،
      // فلا يختفي محروق الرياضة لمجرد غياب استيراد ساعة ذلك اليوم.
      const effectiveBurned = settings.burnSource === "devices"
        ? (manualBurned > 0 ? manualBurned : watchBurned)
        : (watchBurned > 0 ? watchBurned : manualBurned);
      return {
        settings,
        kind: kinds[0]?.kind ?? "training",
        entries: entries.map((e) => ({
          id: e.id, meal: e.meal, name: e.name, grams: e.grams,
          kcal100: e.kcal100, protein100: e.protein100, carbs100: e.carbs100,
          fat100: e.fat100, fiber100: e.fiber100,
        })),
        waterMl: water.reduce((s, w) => s + w.ml, 0),
        burnedKcal: effectiveBurned,
        deviceBurnedKcal: deviceBurned,
        watchBurnedKcal: watchBurned,
        sportBurnedKcal: sportBurned,
        sportActivities: sports.map((s) => ({
          id: s.id, activity: s.activity, name: s.name,
          durationMin: s.durationMin, intensity: s.intensity,
          met: s.met, burnedKcal: s.burnedKcal,
        })),
        gymClosed: closedDates.includes(args.date),
        gymClosedTomorrow: closedDates.includes(shiftDateKey(args.date, 1)),
      };
    },
  }),

  getCatalog: defineAction({
    description: "يجلب كتالوج الأطعمة المدمج وأطعمة المستخدم المخصصة.",
    request: z.object({}),
    response: z.object({ foods: z.array(foodSchema) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const custom = await db.select().from(schema.customFoods).where(eq(schema.customFoods.userKey, uid(ctx))).orderBy(desc(schema.customFoods.id));
      return {
        foods: [
          ...custom.map((c) => ({
            name: c.name, kcal100: c.kcal100, protein100: c.protein100,
            carbs100: c.carbs100, fat100: c.fat100, fiber100: c.fiber100,
            defaultGrams: c.defaultGrams, unit: null, customId: c.id,
          })),
          ...CATALOG.map((c) => ({ ...c, unit: c.unit ?? null, customId: null })),
        ],
      };
    },
  }),

  setDayKind: defineAction({
    description: "يحدد اليوم يوم تمرين أو يوم راحة.",
    request: z.object({ date: dateStr, kind: z.enum(["training", "rest"]) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.dayTypes).values({ userKey: uid(ctx), date: args.date, kind: args.kind })
        .onConflictDoUpdate({ target: [schema.dayTypes.userKey, schema.dayTypes.date], set: { kind: args.kind } });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addEntry: defineAction({
    description: "يضيف طعامًا بوزن بالغرام إلى وجبة في يوم معين.",
    request: z.object({
      date: dateStr, meal,
      name: z.string().trim().min(1).max(80),
      grams: z.number().min(1).max(3000),
      ...nutrients,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.foodEntries).values({ ...args, userKey: uid(ctx) }).returning({ id: schema.foodEntries.id });
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  updateEntryGrams: defineAction({
    description: "يعدّل وزن إدخال طعام موجود.",
    request: z.object({ id: z.number().int(), grams: z.number().min(1).max(3000) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.update(schema.foodEntries).set({ grams: args.grams }).where(and(eq(schema.foodEntries.id, args.id), eq(schema.foodEntries.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteEntry: defineAction({
    description: "يحذف إدخال طعام.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.foodEntries).where(and(eq(schema.foodEntries.id, args.id), eq(schema.foodEntries.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  copyPreviousDay: defineAction({
    description: "ينسخ وجبات اليوم السابق إلى اليوم المحدد.",
    request: z.object({ from: dateStr, to: dateStr }),
    response: z.object({ copied: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const prev = await db.select().from(schema.foodEntries).where(and(eq(schema.foodEntries.userKey, uid(ctx)), eq(schema.foodEntries.date, args.from)));
      for (const e of prev) {
        await db.insert(schema.foodEntries).values({
          userKey: uid(ctx), date: args.to, meal: e.meal, name: e.name, grams: e.grams,
          kcal100: e.kcal100, protein100: e.protein100, carbs100: e.carbs100,
          fat100: e.fat100, fiber100: e.fiber100,
        });
      }
      ctx.invalidateQueries();
      return { copied: prev.length };
    },
  }),

  addWater: defineAction({
    description: "يضيف كمية ماء بالملليلتر لليوم.",
    request: z.object({ date: dateStr, ml: z.number().int().min(50).max(2000) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.waterEntries).values({ userKey: uid(ctx), date: args.date, ml: args.ml });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  undoWater: defineAction({
    description: "يتراجع عن آخر إضافة ماء في اليوم.",
    request: z.object({ date: dateStr }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.waterEntries)
        .where(and(eq(schema.waterEntries.userKey, uid(ctx)), eq(schema.waterEntries.date, args.date))).orderBy(desc(schema.waterEntries.id)).limit(1);
      const last = rows[0];
      if (last) await db.delete(schema.waterEntries).where(and(eq(schema.waterEntries.id, last.id), eq(schema.waterEntries.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveSettings: defineAction({
    description: "يحفظ أهداف السعرات والماكروز والماء.",
    request: z.object({
      trainingCalories: z.number().int().min(1000).max(6000),
      restCalories: z.number().int().min(1000).max(6000),
      proteinG: z.number().int().min(30).max(400),
      fatG: z.number().int().min(20).max(250),
      fiberG: z.number().int().min(5).max(100),
      waterMl: z.number().int().min(500).max(6000),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.insert(schema.settings).values({ userKey: uid(ctx), ...args })
        .onConflictDoUpdate({ target: schema.settings.userKey, set: args });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addCustomFood: defineAction({
    description: "يضيف طعامًا مخصصًا بقيمه لكل 100غ إلى الكتالوج.",
    request: z.object({
      name: z.string().trim().min(1).max(80),
      ...nutrients,
      defaultGrams: z.number().min(1).max(2000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.customFoods).values({ ...args, userKey: uid(ctx) }).returning({ id: schema.customFoods.id });
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteCustomFood: defineAction({
    description: "يحذف طعامًا مخصصًا من الكتالوج.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.customFoods).where(and(eq(schema.customFoods.id, args.id), eq(schema.customFoods.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getProgress: defineAction({
    description: "يجلب مجاميع آخر 14 يومًا وقياسات الوزن والخصر.",
    request: z.object({ from: dateStr, to: dateStr }),
    response: z.object({
      days: z.array(z.object({
        date: z.string(), kcal: z.number(), protein: z.number(), fiber: z.number(),
        kind: z.enum(["training", "rest"]),
      })),
      measurements: z.array(z.object({
        id: z.number(), date: z.string(),
        weightKg: z.number().nullable(), waistCm: z.number().nullable(),
      })),
      settings: settingsSchema,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [settings, entries, kinds, measurements] = await Promise.all([
        loadSettings(ctx),
        db.select().from(schema.foodEntries)
          .where(and(eq(schema.foodEntries.userKey, uid(ctx)), gte(schema.foodEntries.date, args.from), lte(schema.foodEntries.date, args.to))),
        db.select().from(schema.dayTypes)
          .where(and(eq(schema.dayTypes.userKey, uid(ctx)), gte(schema.dayTypes.date, args.from), lte(schema.dayTypes.date, args.to))),
        db.select().from(schema.measurements).where(eq(schema.measurements.userKey, uid(ctx))).orderBy(asc(schema.measurements.date), asc(schema.measurements.id)),
      ]);
      const kindMap = new Map(kinds.map((k) => [k.date, k.kind]));
      const byDate = new Map<string, { kcal: number; protein: number; fiber: number }>();
      for (const e of entries) {
        const cur = byDate.get(e.date) ?? { kcal: 0, protein: 0, fiber: 0 };
        cur.kcal += (e.kcal100 * e.grams) / 100;
        cur.protein += (e.protein100 * e.grams) / 100;
        cur.fiber += (e.fiber100 * e.grams) / 100;
        byDate.set(e.date, cur);
      }
      const days: { date: string; kcal: number; protein: number; fiber: number; kind: "training" | "rest" }[] = [];
      const start = new Date(`${args.from}T00:00:00`);
      const end = new Date(`${args.to}T00:00:00`);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const totals = byDate.get(key) ?? { kcal: 0, protein: 0, fiber: 0 };
        days.push({ date: key, ...totals, kind: kindMap.get(key) ?? "training" });
      }
      return {
        days,
        measurements: measurements.map((m) => ({
          id: m.id, date: m.date, weightKg: m.weightKg, waistCm: m.waistCm,
        })),
        settings,
      };
    },
  }),

  addMeasurement: defineAction({
    description: "يسجل قياس وزن و/أو خصر بتاريخه.",
    request: z.object({
      date: dateStr,
      weightKg: z.number().min(30).max(300).nullable(),
      waistCm: z.number().min(40).max(250).nullable(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.measurements).values({ ...args, userKey: uid(ctx) }).returning({ id: schema.measurements.id });
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteMeasurement: defineAction({
    description: "يحذف قياسًا.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.measurements).where(and(eq(schema.measurements.id, args.id), eq(schema.measurements.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getBodyMeasurements: defineAction({
    description: "يجلب قياسات أجزاء الجسم كلها بتاريخها لعرض آخر قياس والفرق والتطور.",
    request: z.object({}),
    response: z.object({
      items: z.array(z.object({
        id: z.number(), part: z.string(), valueCm: z.number(), date: z.string(),
      })),
      weight: z.array(z.object({ date: z.string(), weightKg: z.number() })),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [items, ms] = await Promise.all([
        db.select().from(schema.bodyMeasurements)
          .where(eq(schema.bodyMeasurements.userKey, uid(ctx)))
          .orderBy(asc(schema.bodyMeasurements.date), asc(schema.bodyMeasurements.id)),
        db.select().from(schema.measurements)
          .where(eq(schema.measurements.userKey, uid(ctx)))
          .orderBy(asc(schema.measurements.date), asc(schema.measurements.id)),
      ]);
      return {
        items: items.map((i) => ({ id: i.id, part: i.part, valueCm: i.valueCm, date: i.date })),
        weight: ms.filter((m) => m.weightKg != null)
          .map((m) => ({ date: m.date, weightKg: m.weightKg as number })),
      };
    },
  }),

  addBodyMeasurement: defineAction({
    description: "يسجل قياس جزء من الجسم بالسنتيمتر؛ قياس الخصر ينعكس أيضًا في تبويب التقدم.",
    request: z.object({
      part: bodyPart,
      valueCm: z.number().min(5).max(300),
      date: dateStr,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.insert(schema.bodyMeasurements)
        .values({ userKey: uid(ctx), part: args.part, valueCm: args.valueCm, date: args.date })
        .returning({ id: schema.bodyMeasurements.id });
      if (args.part === "waist") {
        await db.insert(schema.measurements)
          .values({ userKey: uid(ctx), date: args.date, weightKg: null, waistCm: args.valueCm });
      }
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  updateBodyMeasurement: defineAction({
    description: "يعدّل قيمة قياس جزء جسم مسجل؛ تعديل قياس الخصر ينعكس أيضًا في تبويب التقدم.",
    request: z.object({ id: z.number().int(), valueCm: z.number().min(5).max(300) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.bodyMeasurements)
        .where(and(eq(schema.bodyMeasurements.id, args.id), eq(schema.bodyMeasurements.userKey, uid(ctx))));
      if (!row) return { ok: false };
      await db.update(schema.bodyMeasurements)
        .set({ valueCm: args.valueCm })
        .where(and(eq(schema.bodyMeasurements.id, args.id), eq(schema.bodyMeasurements.userKey, uid(ctx))));
      if (row.part === "waist") {
        // تحديث صف الخصر المنعكس في التقدم (نفس التاريخ والقيمة القديمة، بلا وزن)
        const [mirror] = await db.select().from(schema.measurements)
          .where(and(
            eq(schema.measurements.userKey, uid(ctx)),
            eq(schema.measurements.date, row.date),
            eq(schema.measurements.waistCm, row.valueCm),
            isNull(schema.measurements.weightKg),
          ))
          .orderBy(desc(schema.measurements.id));
        if (mirror) {
          await db.update(schema.measurements)
            .set({ waistCm: args.valueCm })
            .where(eq(schema.measurements.id, mirror.id));
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteBodyMeasurement: defineAction({
    description: "يحذف قياس جزء جسم مسجلًا؛ حذف قياس الخصر ينعكس أيضًا في تبويب التقدم.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.bodyMeasurements)
        .where(and(eq(schema.bodyMeasurements.id, args.id), eq(schema.bodyMeasurements.userKey, uid(ctx))));
      if (!row) return { ok: false };
      await db.delete(schema.bodyMeasurements)
        .where(and(eq(schema.bodyMeasurements.id, args.id), eq(schema.bodyMeasurements.userKey, uid(ctx))));
      if (row.part === "waist") {
        const [mirror] = await db.select().from(schema.measurements)
          .where(and(
            eq(schema.measurements.userKey, uid(ctx)),
            eq(schema.measurements.date, row.date),
            eq(schema.measurements.waistCm, row.valueCm),
            isNull(schema.measurements.weightKg),
          ))
          .orderBy(desc(schema.measurements.id));
        if (mirror) {
          await db.delete(schema.measurements).where(eq(schema.measurements.id, mirror.id));
        }
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  addEntries: defineAction({
    description: "يضيف مجموعة أصناف دفعة واحدة إلى سجل يوم (نسخ وجبات برنامج غذائي).",
    request: z.object({
      date: dateStr,
      entries: z.array(z.object({
        meal,
        name: z.string().trim().min(1).max(80),
        grams: z.number().min(1).max(3000),
        ...nutrients,
      })).max(40),
    }),
    response: z.object({ added: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      for (const e of args.entries) {
        await db.insert(schema.foodEntries).values({ userKey: uid(ctx), date: args.date, ...e });
      }
      ctx.invalidateQueries();
      return { added: args.entries.length };
    },
  }),

  applyProgramGoal: defineAction({
    description: "يطبّق سعرات برنامج غذائي هدفًا لنوع اليوم الحالي (تمرين أو راحة).",
    request: z.object({ date: dateStr, kcal: z.number().int().min(1000).max(6000) }),
    response: z.object({ kind: z.enum(["training", "rest"]), kcal: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const kinds = await db.select().from(schema.dayTypes).where(and(eq(schema.dayTypes.userKey, uid(ctx)), eq(schema.dayTypes.date, args.date)));
      const kind = kinds[0]?.kind ?? "training";
      const current = await loadSettings(ctx);
      const next = {
        trainingCalories: kind === "training" ? args.kcal : current.trainingCalories,
        restCalories: kind === "rest" ? args.kcal : current.restCalories,
        proteinG: current.proteinG,
        fatG: current.fatG,
        fiberG: current.fiberG,
        waterMl: current.waterMl,
        splitDays: current.splitDays,
        age: current.age, sex: current.sex, heightCm: current.heightCm,
        weightKg: current.weightKg, activity: current.activity, goal: current.goal,
        onboarded: current.onboarded ? 1 : 0,
        burnSource: current.burnSource,
        rotationNext: current.rotationNext,
        targetWeightKg: current.targetWeightKg,
      };
      await db.insert(schema.settings).values({ userKey: uid(ctx), ...next })
        .onConflictDoUpdate({ target: schema.settings.userKey, set: next });
      ctx.invalidateQueries();
      return { kind, kcal: args.kcal };
    },
  }),

  getWorkout: defineAction({
    description: "يجلب سجل تمرين يوم معين وعاداته اليومية وعدد أيام التقسيم.",
    request: z.object({ date: dateStr }),
    response: z.object({
      splitDays: z.number(),
      bodyWeightKg: z.number().nullable(),
      logs: z.array(z.object({
        splitDay: z.string(), exercise: z.string(), setIndex: z.number(),
        weightKg: z.number().nullable(), reps: z.number().nullable(),
      })),
      habits: z.object({
        creatine: z.boolean(), whey: z.boolean(),
        steps: z.number().nullable(), sleepHours: z.number().nullable(),
      }),
      burns: z.array(z.object({
        id: z.number(), exercise: z.string(), loadKg: z.number(),
        reps: z.number(), sets: z.number(), durationMin: z.number(),
        burnedKcal: z.number(),
      })),
      watchImport: z.object({
        id: z.number(), source: z.string(), activeKcal: z.number(),
        steps: z.number().nullable(),
      }).nullable(),
      burnSource: z.string(),
      rotationNext: z.string(),
      gymClosed: z.boolean(),
      gymClosedDates: z.array(z.string()),
      kind: z.enum(["training", "rest"]).nullable(),
      weekSessions: z.array(z.object({ date: z.string(), splitDay: z.string() })),
      lastMeasurementDate: z.string().nullable(),
      plans: z.array(z.object({ splitDay: z.string(), exercises: z.array(planExercise) })),
      sportActivities: z.array(sportRow),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      // أسبوع التاريخ المطلوب (الأحد–السبت) لعرض حصص كل يوم؛ لا أيام ثابتة
      const weekStartDate = new Date(`${args.date}T00:00:00Z`);
      weekStartDate.setUTCDate(weekStartDate.getUTCDate() - weekStartDate.getUTCDay());
      const weekEndDate = new Date(weekStartDate);
      weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
      const fmtKey = (d: Date) => d.toISOString().slice(0, 10);
      const [settings, logs, habits, burns, watch, measurements, kinds, weekLogs, planRows, sports, closedDates] = await Promise.all([
        loadSettings(ctx),
        db.select().from(schema.workoutLogs).where(and(eq(schema.workoutLogs.userKey, uid(ctx)), eq(schema.workoutLogs.date, args.date))),
        db.select().from(schema.dailyHabits).where(and(eq(schema.dailyHabits.userKey, uid(ctx)), eq(schema.dailyHabits.date, args.date))),
        db.select().from(schema.exerciseBurns).where(and(eq(schema.exerciseBurns.userKey, uid(ctx)), eq(schema.exerciseBurns.date, args.date))),
        db.select().from(schema.watchImports).where(and(eq(schema.watchImports.userKey, uid(ctx)), eq(schema.watchImports.date, args.date))),
        db.select().from(schema.measurements).where(eq(schema.measurements.userKey, uid(ctx))).orderBy(desc(schema.measurements.date)).limit(1),
        db.select().from(schema.dayTypes).where(and(eq(schema.dayTypes.userKey, uid(ctx)), eq(schema.dayTypes.date, args.date))),
        db.select().from(schema.workoutLogs).where(and(
          eq(schema.workoutLogs.userKey, uid(ctx)),
          gte(schema.workoutLogs.date, fmtKey(weekStartDate)),
          lte(schema.workoutLogs.date, fmtKey(weekEndDate)),
        )),
        db.select().from(schema.exercisePlans).where(eq(schema.exercisePlans.userKey, uid(ctx))),
        db.select().from(schema.sportActivities).where(and(eq(schema.sportActivities.userKey, uid(ctx)), eq(schema.sportActivities.date, args.date))).orderBy(asc(schema.sportActivities.id)),
        gymClosedDates(ctx, fmtKey(weekStartDate), fmtKey(weekEndDate)),
      ]);
      const h = habits[0];
      return {
        splitDays: settings.splitDays,
        bodyWeightKg: settings.weightKg,
        logs: logs.map((l) => ({
          splitDay: l.splitDay, exercise: l.exercise, setIndex: l.setIndex,
          weightKg: l.weightKg, reps: l.reps,
        })),
        habits: {
          creatine: h?.creatine === 1,
          whey: h?.whey === 1,
          steps: h?.steps ?? null,
          sleepHours: h?.sleepHours ?? null,
        },
        burns: burns.map((b) => ({
          id: b.id, exercise: b.exercise, loadKg: b.loadKg, reps: b.reps,
          sets: b.sets, durationMin: b.durationMin, burnedKcal: b.burnedKcal,
        })),
        watchImport: watch[0] ? {
          id: watch[0].id, source: watch[0].source,
          activeKcal: watch[0].activeKcal, steps: watch[0].steps,
        } : null,
        burnSource: settings.burnSource,
        rotationNext: settings.rotationNext,
        gymClosed: closedDates.includes(args.date),
        gymClosedDates: closedDates,
        kind: kinds[0]?.kind ?? null,
        weekSessions: [...new Map(weekLogs.map((l) => [l.date, { date: l.date, splitDay: l.splitDay }])).values()]
          .sort((a, b) => a.date.localeCompare(b.date)),
        lastMeasurementDate: measurements[0]?.date ?? null,
        plans: planRows.flatMap((p) => {
          try {
            const parsed = z.array(planExercise).parse(JSON.parse(p.exercisesJson));
            return parsed.length > 0 ? [{ splitDay: p.splitDay, exercises: parsed }] : [];
          } catch {
            return [];
          }
        }),
        sportActivities: sports.map((s) => ({
          id: s.id, activity: s.activity, name: s.name,
          durationMin: s.durationMin, intensity: s.intensity,
          met: s.met, burnedKcal: s.burnedKcal,
        })),
      };
    },
  }),

  getWorkoutHistory: defineAction({
    description: "يجلب كل سجل التمرين التاريخي (أوزان وتكرارات كل مجموعة) لحساب الحجم والتدرج والأرقام القياسية والتصدير.",
    request: z.object({}),
    response: z.object({ logs: z.array(workoutLogRow) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.workoutLogs)
        .where(eq(schema.workoutLogs.userKey, uid(ctx)))
        .orderBy(asc(schema.workoutLogs.date), asc(schema.workoutLogs.exercise), asc(schema.workoutLogs.setIndex));
      return {
        logs: rows.map((l) => ({
          date: l.date, splitDay: l.splitDay, exercise: l.exercise,
          setIndex: l.setIndex, weightKg: l.weightKg, reps: l.reps,
        })),
      };
    },
  }),

  saveExercisePlan: defineAction({
    description: "يحفظ قائمة تمارين حصة بعد إضافة أو حذف أو إعادة ترتيب أو تبديل أولوية البريس.",
    request: z.object({
      splitDay: z.enum(["push", "pull", "legs", "home"]),
      exercises: z.array(planExercise).min(1).max(20),
    }),
    response: z.object({ ok: z.boolean(), count: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const names = args.exercises.map((e) => e.name);
      if (new Set(names).size !== names.length) throw new Error("أسماء التمارين مكررة في القائمة.");
      const values = {
        userKey: uid(ctx), splitDay: args.splitDay,
        exercisesJson: JSON.stringify(args.exercises),
      };
      await db.insert(schema.exercisePlans).values(values)
        .onConflictDoUpdate({
          target: [schema.exercisePlans.userKey, schema.exercisePlans.splitDay],
          set: { exercisesJson: values.exercisesJson },
        });
      ctx.invalidateQueries();
      return { ok: true, count: args.exercises.length };
    },
  }),

  importWorkoutBackup: defineAction({
    description: "يستعيد نسخة احتياطية JSON لسجل التمرين وقوائم التمارين المخصصة، مستبدلًا السجل الحالي للمستخدم.",
    request: z.object({
      logs: z.array(workoutLogRow).max(5000),
      plans: z.array(z.object({
        splitDay: z.enum(["push", "pull", "legs", "home"]),
        exercises: z.array(planExercise).min(1).max(20),
      })).max(4),
    }),
    response: z.object({ restoredLogs: z.number(), restoredPlans: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const clean = args.logs.filter((l) => l.weightKg != null || l.reps != null);
      await db.delete(schema.workoutLogs).where(eq(schema.workoutLogs.userKey, uid(ctx)));
      for (let i = 0; i < clean.length; i += 200) {
        await db.insert(schema.workoutLogs).values(
          clean.slice(i, i + 200).map((l) => ({ userKey: uid(ctx), ...l })),
        );
      }
      await db.delete(schema.exercisePlans).where(eq(schema.exercisePlans.userKey, uid(ctx)));
      for (const p of args.plans) {
        await db.insert(schema.exercisePlans).values({
          userKey: uid(ctx), splitDay: p.splitDay, exercisesJson: JSON.stringify(p.exercises),
        });
      }
      ctx.invalidateQueries();
      return { restoredLogs: clean.length, restoredPlans: args.plans.length };
    },
  }),

  saveWorkoutLogs: defineAction({
    description: "يحفظ أوزان وتكرارات مجموعات تمرين يوم معين (يستبدل سجل اليوم).",
    request: z.object({
      date: dateStr,
      splitDay: z.string().min(1).max(20),
      logs: z.array(z.object({
        exercise: z.string().min(1).max(80),
        setIndex: z.number().int().min(0).max(20),
        weightKg: z.number().min(0).max(500).nullable(),
        reps: z.number().int().min(0).max(200).nullable(),
      })).max(80),
    }),
    response: z.object({ saved: z.number(), rotationAdvanced: z.boolean(), gymClosed: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const settings = await loadSettings(ctx);
      // تاريخ علّمه المستخدم «الجيم مقفل»: لا تُحتسب حصته ولا يتقدم التدوير
      // بسببه، حتى لو اختار التمرين فيه. غيره — والجمعة منه — يوم عادي كامل.
      const gymClosed = (await gymClosedDates(ctx, args.date, args.date)).length > 0;
      await db.delete(schema.workoutLogs).where(and(eq(schema.workoutLogs.userKey, uid(ctx)), eq(schema.workoutLogs.date, args.date)));
      let saved = 0;
      for (const l of args.logs) {
        if (l.weightKg == null && l.reps == null) continue;
        await db.insert(schema.workoutLogs).values({
          userKey: uid(ctx), date: args.date, splitDay: args.splitDay, exercise: l.exercise,
          setIndex: l.setIndex, weightKg: l.weightKg, reps: l.reps,
        });
        saved += 1;
      }
      // تقدم مؤشر دورة Rotating PPL للحصة التالية: فقط لحصة حقيقية مسجلة
      // في يوم غير يوم إغلاق الجيم. التمرين المنزلي الخفيف لا يقدّم الدورة.
      const rotation = ["push", "pull", "legs"];
      const idx = rotation.indexOf(args.splitDay);
      const rotationAdvanced = idx >= 0 && saved > 0 && !gymClosed;
      if (rotationAdvanced) {
        const nextDay = rotation[(idx + 1) % rotation.length] ?? "push";
        const values = { userKey: uid(ctx), ...settings, onboarded: settings.onboarded ? 1 : 0, rotationNext: nextDay };
        await db.insert(schema.settings).values(values)
          .onConflictDoUpdate({ target: schema.settings.userKey, set: { rotationNext: nextDay } });
        // حصة محتسبة مسجلة = هدف سعرات يوم التمرين؛ غيرها يبقى نوع اليوم
        // كما اختاره المستخدم (لا نفرض تمرينًا ولا راحة).
        await db.insert(schema.dayTypes).values({ userKey: uid(ctx), date: args.date, kind: "training" })
          .onConflictDoUpdate({ target: [schema.dayTypes.userKey, schema.dayTypes.date], set: { kind: "training" } });
      }
      ctx.invalidateQueries();
      return { saved, rotationAdvanced, gymClosed };
    },
  }),

  setSplitDays: defineAction({
    description: "يحدد هدف عدد الحصص أسبوعيًا (3 أو 4 أو 5) دون ربطها بأيام ثابتة؛ توزيعها بيد المستخدم.",
    request: z.object({ splitDays: z.union([z.literal(3), z.literal(4), z.literal(5)]) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const current = await loadSettings(ctx);
      const next = { ...current, splitDays: args.splitDays, onboarded: current.onboarded ? 1 : 0 };
      await db.insert(schema.settings).values({ userKey: uid(ctx), ...next })
        .onConflictDoUpdate({ target: schema.settings.userKey, set: { splitDays: args.splitDays } });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveHabits: defineAction({
    description: "يحفظ عادات اليوم: كرياتين وواي وخطوات ونوم.",
    request: z.object({
      date: dateStr,
      creatine: z.boolean(),
      whey: z.boolean(),
      steps: z.number().int().min(0).max(100000).nullable(),
      sleepHours: z.number().min(0).max(24).nullable(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        userKey: uid(ctx),
        date: args.date,
        creatine: args.creatine ? 1 : 0,
        whey: args.whey ? 1 : 0,
        steps: args.steps,
        sleepHours: args.sleepHours,
      };
      await db.insert(schema.dailyHabits).values(values)
        .onConflictDoUpdate({ target: [schema.dailyHabits.userKey, schema.dailyHabits.date], set: values });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getCoach: defineAction({
    description: "يجلب بيانات المدرب الذكي: أكل ووزن آخر 14 يومًا وعادات اليوم والإعدادات.",
    request: z.object({ from: dateStr, to: dateStr }),
    response: z.object({
      days: z.array(z.object({
        date: z.string(), kcal: z.number(), protein: z.number(),
        kind: z.enum(["training", "rest"]),
      })),
      weights: z.array(z.object({ date: z.string(), weightKg: z.number() })),
      waists: z.array(z.object({ date: z.string(), waistCm: z.number() })),
      habits: z.array(z.object({
        date: z.string(), sleepHours: z.number().nullable(), steps: z.number().nullable(),
        soreness: z.number().nullable(), restingHr: z.number().nullable(),
      })),
      workoutDays: z.array(z.string()),
      gymClosedDates: z.array(z.string()),
      settings: settingsSchema,
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [settings, entries, kinds, ms, habits, logs, closedDates] = await Promise.all([
        loadSettings(ctx),
        db.select().from(schema.foodEntries)
          .where(and(eq(schema.foodEntries.userKey, uid(ctx)), gte(schema.foodEntries.date, args.from), lte(schema.foodEntries.date, args.to))),
        db.select().from(schema.dayTypes)
          .where(and(eq(schema.dayTypes.userKey, uid(ctx)), gte(schema.dayTypes.date, args.from), lte(schema.dayTypes.date, args.to))),
        db.select().from(schema.measurements)
          .where(eq(schema.measurements.userKey, uid(ctx)))
          .orderBy(asc(schema.measurements.date), asc(schema.measurements.id)),
        db.select().from(schema.dailyHabits)
          .where(and(eq(schema.dailyHabits.userKey, uid(ctx)), gte(schema.dailyHabits.date, args.from), lte(schema.dailyHabits.date, args.to)))
          .orderBy(asc(schema.dailyHabits.date)),
        db.select().from(schema.workoutLogs)
          .where(and(eq(schema.workoutLogs.userKey, uid(ctx)), gte(schema.workoutLogs.date, args.from), lte(schema.workoutLogs.date, args.to))),
        gymClosedDates(ctx, args.from, shiftDateKey(args.to, 1)),
      ]);
      const kindMap = new Map(kinds.map((k) => [k.date, k.kind]));
      const byDate = new Map<string, { kcal: number; protein: number }>();
      for (const e of entries) {
        const cur = byDate.get(e.date) ?? { kcal: 0, protein: 0 };
        cur.kcal += (e.kcal100 * e.grams) / 100;
        cur.protein += (e.protein100 * e.grams) / 100;
        byDate.set(e.date, cur);
      }
      const days: { date: string; kcal: number; protein: number; kind: "training" | "rest" }[] = [];
      const start = new Date(`${args.from}T00:00:00`);
      const end = new Date(`${args.to}T00:00:00`);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const totals = byDate.get(key) ?? { kcal: 0, protein: 0 };
        days.push({ date: key, ...totals, kind: kindMap.get(key) ?? "training" });
      }
      return {
        days,
        weights: ms.filter((m) => m.weightKg != null)
          .map((m) => ({ date: m.date, weightKg: m.weightKg as number })),
        waists: ms.filter((m) => m.waistCm != null)
          .map((m) => ({ date: m.date, waistCm: m.waistCm as number })),
        habits: habits.map((h) => ({
          date: h.date, sleepHours: h.sleepHours, steps: h.steps,
          soreness: h.soreness, restingHr: h.restingHr,
        })),
        // حصص محتسبة فقط: دفع/سحب/أرجل خارج التواريخ المعلَّمة مقفلة
        workoutDays: [...new Set(logs
          .filter((l) => ["push", "pull", "legs"].includes(l.splitDay)
            && !closedDates.includes(l.date))
          .map((l) => l.date))].sort(),
        gymClosedDates: closedDates,
        settings,
      };
    },
  }),

  setTargetWeight: defineAction({
    description: "يحفظ الوزن المستهدف لتوقع تاريخ الوصول إليه.",
    request: z.object({ targetWeightKg: z.number().min(30).max(300).nullable() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const current = await loadSettings(ctx);
      const values = { userKey: uid(ctx), ...current, onboarded: current.onboarded ? 1 : 0, targetWeightKg: args.targetWeightKg };
      await db.insert(schema.settings).values(values)
        .onConflictDoUpdate({ target: schema.settings.userKey, set: { targetWeightKg: args.targetWeightKg } });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveReadiness: defineAction({
    description: "يحفظ مدخلات جاهزية اليوم: نوم وخطوات وألم عضلات ونبض راحة.",
    request: z.object({
      date: dateStr,
      sleepHours: z.number().min(0).max(24).nullable(),
      steps: z.number().int().min(0).max(100000).nullable(),
      soreness: z.number().int().min(1).max(5).nullable(),
      restingHr: z.number().int().min(30).max(150).nullable(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.dailyHabits)
        .where(and(eq(schema.dailyHabits.userKey, uid(ctx)), eq(schema.dailyHabits.date, args.date)));
      const prev = existing[0];
      const values = {
        userKey: uid(ctx), date: args.date,
        creatine: prev?.creatine ?? 0, whey: prev?.whey ?? 0,
        steps: args.steps ?? prev?.steps ?? null,
        sleepHours: args.sleepHours ?? prev?.sleepHours ?? null,
        soreness: args.soreness, restingHr: args.restingHr,
      };
      await db.insert(schema.dailyHabits).values(values)
        .onConflictDoUpdate({ target: [schema.dailyHabits.userKey, schema.dailyHabits.date], set: values });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  applyCoachTarget: defineAction({
    description: "يطبّق هدف السعرات التكيفي المقترح هدفًا ليوم الراحة، ويوم التمرين أعلى بـ200.",
    request: z.object({ restCalories: z.number().int().min(1200).max(6000) }),
    response: z.object({ restCalories: z.number(), trainingCalories: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const current = await loadSettings(ctx);
      const trainingCalories = args.restCalories + 200;
      const values = {
        userKey: uid(ctx), ...current, onboarded: current.onboarded ? 1 : 0,
        restCalories: args.restCalories, trainingCalories,
      };
      await db.insert(schema.settings).values(values)
        .onConflictDoUpdate({
          target: schema.settings.userKey,
          set: { restCalories: args.restCalories, trainingCalories },
        });
      ctx.invalidateQueries();
      return { restCalories: args.restCalories, trainingCalories };
    },
  }),

  saveProfile: defineAction({
    description: "يحفظ بيانات المستخدم ويحسب هدفه اليومي بمعادلة Mifflin-St Jeor.",
    request: z.object({
      age: z.number().int().min(10).max(100),
      sex: z.enum(["male", "female"]),
      heightCm: z.number().min(100).max(230),
      weightKg: z.number().min(30).max(300),
      activity: z.enum(["sedentary", "light", "moderate", "high"]),
      goal: z.enum(["lose", "maintain", "gain"]),
    }),
    response: z.object({
      restCalories: z.number(), trainingCalories: z.number(),
      proteinG: z.number(), fatG: z.number(), fiberG: z.number(), waterMl: z.number(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const bmr = 10 * args.weightKg + 6.25 * args.heightCm - 5 * args.age + (args.sex === "male" ? 5 : -161);
      const factor = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 }[args.activity];
      const tdee = bmr * factor;
      const adjust = args.goal === "lose" ? -500 : args.goal === "gain" ? 300 : 0;
      const rest = Math.max(1200, Math.round((tdee + adjust) / 10) * 10);
      const training = rest + 200;
      const proteinG = Math.round(args.weightKg * (args.goal === "lose" ? 2 : 1.8));
      const fatG = Math.round((rest * 0.25) / 9);
      const fiberG = Math.round((rest / 1000) * 14);
      const waterMl = Math.round((args.weightKg * 35) / 100) * 100;
      const current = await loadSettings(ctx);
      const values = {
        userKey: uid(ctx),
        trainingCalories: training,
        restCalories: rest,
        proteinG, fatG, fiberG, waterMl,
        splitDays: current.splitDays,
        age: args.age, sex: args.sex, heightCm: args.heightCm,
        weightKg: args.weightKg, activity: args.activity, goal: args.goal,
        onboarded: 1,
        burnSource: current.burnSource,
        rotationNext: current.rotationNext,
        targetWeightKg: current.targetWeightKg,
      };
      await db.insert(schema.settings).values(values)
        .onConflictDoUpdate({ target: schema.settings.userKey, set: values });
      ctx.invalidateQueries();
      return { restCalories: rest, trainingCalories: training, proteinG, fatG, fiberG, waterMl };
    },
  }),

  skipOnboarding: defineAction({
    description: "يتجاوز الإعداد الأولي ويبقي الأهداف الحالية قابلة للتعديل يدويًا.",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const current = await loadSettings(ctx);
      const values = { userKey: uid(ctx), ...current, onboarded: 1 };
      await db.insert(schema.settings).values(values)
        .onConflictDoUpdate({ target: schema.settings.userKey, set: { onboarded: 1 } });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  logExerciseBurn: defineAction({
    description: "يسجل تمرين جهاز بوزنه وتكراراته ومجموعاته ومدته ويحسب السعرات المحروقة تقديريًا بمعادلة MET ووزن جسم المستخدم.",
    request: z.object({
      date: dateStr,
      splitDay: z.string().min(1).max(20),
      exercise: z.string().trim().min(1).max(80),
      loadKg: z.number().min(0).max(500),
      reps: z.number().int().min(1).max(200),
      sets: z.number().int().min(1).max(20),
      durationMin: z.number().min(1).max(240),
      intensity: z.enum(["light", "moderate", "vigorous"]),
    }),
    response: z.object({ id: z.number(), burnedKcal: z.number(), bodyWeightKg: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const settings = await loadSettings(ctx);
      const bodyWeightKg = settings.weightKg ?? 70;
      // MET لتمارين المقاومة: خفيفة 3، متوسطة 4.5، شديدة 6
      const met = { light: 3, moderate: 4.5, vigorous: 6 }[args.intensity];
      const burnedKcal = Math.round(met * bodyWeightKg * (args.durationMin / 60));
      const [row] = await db.insert(schema.exerciseBurns).values({
        userKey: uid(ctx), date: args.date, splitDay: args.splitDay,
        exercise: args.exercise, loadKg: args.loadKg, reps: args.reps,
        sets: args.sets, durationMin: args.durationMin,
        intensity: args.intensity, burnedKcal,
      }).returning({ id: schema.exerciseBurns.id });
      ctx.invalidateQueries();
      return { id: row?.id ?? 0, burnedKcal, bodyWeightKg };
    },
  }),

  deleteBurn: defineAction({
    description: "يحذف سجل سعرات محروقة لتمرين.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.exerciseBurns)
        .where(and(eq(schema.exerciseBurns.id, args.id), eq(schema.exerciseBurns.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  logSportActivity: defineAction({
    description: "يسجل نشاطًا رياضيًا خارج الحديد (كرة قدم، جري، سباحة، دراجة، مشي، أو آخر بالاسم) بمدته وشدته ويحسب محروقه بـMET مرجعي ووزن جسم المستخدم، ويجعل اليوم يوم تمرين دون احتسابه حصة PPL أو تقديم التدوير.",
    request: z.object({
      date: dateStr,
      activity: sportActivityKey,
      customName: z.string().trim().max(60).nullable(),
      durationMin: z.number().min(1).max(600),
      intensity: sportIntensity,
    }),
    response: z.object({
      id: z.number(), name: z.string(), met: z.number(),
      burnedKcal: z.number(), bodyWeightKg: z.number(),
      watchConflict: z.boolean(), countedInBurn: z.boolean(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const sport = SPORTS[args.activity];
      const name = args.activity === "other"
        ? (args.customName?.trim() || sport.label)
        : sport.label;
      if (args.activity === "other" && !args.customName?.trim()) {
        throw new Error("اكتب اسم النشاط الآخر أولًا.");
      }
      const settings = await loadSettings(ctx);
      const bodyWeightKg = settings.weightKg ?? 70;
      const met = sport.met[args.intensity];
      const burnedKcal = Math.round(met * bodyWeightKg * (args.durationMin / 60));
      const [row] = await db.insert(schema.sportActivities).values({
        userKey: uid(ctx), date: args.date, activity: args.activity, name,
        durationMin: args.durationMin, intensity: args.intensity, met, burnedKcal,
      }).returning({ id: schema.sportActivities.id });
      // نشاط رياضي حقيقي = يوم تمرين بهدف سعراته، لكنه ليس حصة حديد:
      // لا يُحتسب في دورة PPL ولا يقدّم التدوير ولا يدخل حجم العضلات أو PR.
      await db.insert(schema.dayTypes).values({ userKey: uid(ctx), date: args.date, kind: "training" })
        .onConflictDoUpdate({ target: [schema.dayTypes.userKey, schema.dayTypes.date], set: { kind: "training" } });
      const watch = await db.select().from(schema.watchImports)
        .where(and(eq(schema.watchImports.userKey, uid(ctx)), eq(schema.watchImports.date, args.date)));
      const watchConflict = watch.length > 0;
      // منع الازدواج: إن وُجد استيراد ساعة لليوم نفسه فهو يشمل هذا النشاط،
      // فيُحتسب مصدر واحد في محروق اليوم والصافي حسب مصدر المحروق المعتمد.
      const countedInBurn = !watchConflict || settings.burnSource === "devices";
      ctx.invalidateQueries();
      return {
        id: row?.id ?? 0, name, met, burnedKcal, bodyWeightKg,
        watchConflict, countedInBurn,
      };
    },
  }),

  deleteSportActivity: defineAction({
    description: "يحذف سجل نشاط رياضي مسجلًا.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.sportActivities)
        .where(and(eq(schema.sportActivities.id, args.id), eq(schema.sportActivities.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  saveWatchImport: defineAction({
    description: "يحفظ سعرات النشاط المستوردة/المدخلة من الساعة الذكية ليوم معين مع مصدرها.",
    request: z.object({
      date: dateStr,
      source: z.enum(["huawei", "galaxy", "apple", "other"]),
      activeKcal: z.number().min(0).max(5000),
      steps: z.number().int().min(0).max(100000).nullable(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.watchImports)
        .where(and(eq(schema.watchImports.userKey, uid(ctx)), eq(schema.watchImports.date, args.date)));
      const [row] = await db.insert(schema.watchImports).values({
        userKey: uid(ctx), date: args.date, source: args.source,
        activeKcal: args.activeKcal, steps: args.steps,
      }).returning({ id: schema.watchImports.id });
      ctx.invalidateQueries();
      return { id: row?.id ?? 0 };
    },
  }),

  deleteWatchImport: defineAction({
    description: "يحذف استيراد ساعة ليوم معين.",
    request: z.object({ id: z.number().int() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.watchImports)
        .where(and(eq(schema.watchImports.id, args.id), eq(schema.watchImports.userKey, uid(ctx))));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setGymClosedDay: defineAction({
    description: "يعلّم تاريخًا مفردًا أن الجيم مقفل فيه أو يلغي التعليم؛ لا يتكرر أسبوعيًا، ولا تُحتسب حصة ذلك التاريخ ولا يتقدم التدوير بسببه.",
    request: z.object({ date: dateStr, closed: z.boolean() }),
    response: z.object({ ok: z.boolean(), date: z.string(), closed: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.closed) {
        await db.insert(schema.gymClosedDays)
          .values({ userKey: uid(ctx), date: args.date })
          .onConflictDoNothing();
      } else {
        await db.delete(schema.gymClosedDays)
          .where(and(eq(schema.gymClosedDays.userKey, uid(ctx)), eq(schema.gymClosedDays.date, args.date)));
      }
      ctx.invalidateQueries();
      return { ok: true, date: args.date, closed: args.closed };
    },
  }),

  setBurnSource: defineAction({
    description: "يختار مصدر السعرات المحروقة المعتمد لمنع الازدواج: تلقائي أو ساعة أو أجهزة.",
    request: z.object({ burnSource: z.enum(["auto", "watch", "devices"]) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const current = await loadSettings(ctx);
      const values = { userKey: uid(ctx), ...current, onboarded: current.onboarded ? 1 : 0, burnSource: args.burnSource };
      await db.insert(schema.settings).values(values)
        .onConflictDoUpdate({ target: schema.settings.userKey, set: { burnSource: args.burnSource } });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
