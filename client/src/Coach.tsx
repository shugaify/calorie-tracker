import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Brain, Camera, ClipboardCopy, Download, Dumbbell, Flame, HeartPulse, Home, Lock, Mic, Moon,
  Sparkles, Target, TrendingDown, TrendingUp, UtensilsCrossed,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { SPLIT_DAYS, WEEKDAY_LABELS } from "./workout";

const FIELDS = actionFields<typeof Actions>();
type Coach = ApiResponse<typeof api, "getCoach">;
type Food = ApiResponse<typeof api, "getCatalog">["foods"][number];
type Meal = "breakfast" | "lunch" | "snack" | "dinner";

const MEAL_LABELS: Record<Meal, string> = {
  breakfast: "الفطور", lunch: "الغداء", snack: "سناك", dinner: "العشاء",
};

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function shiftDate(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}
function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}
function fmtDate(key: string): string {
  return new Date(`${key}T00:00:00`).toLocaleDateString("ar", { day: "numeric", month: "long", year: "numeric" });
}

/** انحدار خطي: ميل الوزن كجم/يوم من قياسات متفرقة. */
function weightSlope(weights: Coach["weights"]): { slopePerDay: number; spanDays: number } | null {
  if (weights.length < 2) return null;
  const t0 = new Date(`${weights[0]!.date}T00:00:00`).getTime();
  const pts = weights.map((w) => ({
    x: (new Date(`${w.date}T00:00:00`).getTime() - t0) / 86400000,
    y: w.weightKg,
  }));
  const span = pts[pts.length - 1]!.x - pts[0]!.x;
  if (span < 3) return null;
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const den = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (!den) return null;
  const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / den;
  return { slopePerDay: slope, spanDays: span };
}

interface ParsedItem { food: Food; grams: number }

const ALIASES: [string, string][] = [
  ["رز", "أرز أبيض مطبوخ"], ["أرز", "أرز أبيض مطبوخ"],
  ["دجاج", "صدر دجاج مشوي"], ["بيض", "بيض مسلوق"],
  ["لحم", "لحم بقري مشوي"], ["تونه", "تونة بالماء"], ["تونة", "تونة بالماء"],
  ["سمك", "سمك مشوي"], ["خبز", "خبز أسمر"], ["حليب", "حليب كامل الدسم"],
  ["لبن", "لبن رائب"], ["زبادي", "زبادي يوناني"], ["جبن", "جبن فيتا"],
  ["بطاطس", "بطاطس مسلوقة"], ["سلطه", "سلطة خضراء"], ["سلطة", "سلطة خضراء"],
  ["مكسرات", "مكسرات مشكلة"], ["قهوه", "قهوة سوداء"], ["قهوة", "قهوة سوداء"],
  ["واي", "واي بروتين"], ["بروتين شيك", "واي بروتين"],
];

function normalize(text: string): string {
  return text
    .replace(/[ً-ٰٟ]/g, "")
    .replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/إ|أ|آ/g, "ا")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** تحليل جملة عربية واحدة إلى أصناف وكميات من الكتالوج. */
function parseMealSentence(sentence: string, foods: Food[]): ParsedItem[] {
  const text = normalize(sentence);
  const found = new Map<string, ParsedItem>();
  const candidates: { food: Food; index: number; len: number }[] = [];
  for (const food of foods) {
    const idx = text.indexOf(normalize(food.name));
    if (idx >= 0) candidates.push({ food, index: idx, len: food.name.length });
  }
  for (const [alias, target] of ALIASES) {
    const idx = text.indexOf(normalize(alias));
    if (idx < 0) continue;
    const food = foods.find((f) => f.name === target);
    if (food && !candidates.some((c) => c.food.name === target)) {
      candidates.push({ food, index: idx, len: alias.length });
    }
  }
  // الأطول أولًا حتى لا يبتلع اسم قصير اسمًا أطول
  candidates.sort((a, b) => b.len - a.len);
  const used: [number, number][] = [];
  for (const c of candidates) {
    if (used.some(([a, b]) => c.index < b && c.index + c.len > a)) continue;
    used.push([c.index, c.index + c.len]);
    // أقرب رقم حول الاسم (قبله أو بعده) يعدّ الكمية بالغرام
    const before = text.slice(Math.max(0, c.index - 14), c.index);
    const after = text.slice(c.index + c.len, c.index + c.len + 14);
    const numAfter = after.match(/\d+(?:\.\d+)?/);
    const numBefore = [...before.matchAll(/\d+(?:\.\d+)?/g)].pop();
    const between = numBefore
      ? before.slice((numBefore.index ?? 0) + numBefore[0].length) : "";
    const beforeValid = !!numBefore
      && (between.trim().length <= 1 || /غرام|جم/.test(between));
    const near = beforeValid
      ? Number(numBefore![0])
      : numAfter && (numAfter.index ?? 99) <= 4 ? Number(numAfter[0]) : null;
    const grams = near != null && near >= 5 && near <= 1500 ? near : c.food.defaultGrams;
    found.set(c.food.name, { food: c.food, grams });
  }
  return [...found.values()];
}

function Section({ title, icon, children, note }: {
  title: string; icon: React.ReactNode; children: React.ReactNode; note?: string;
}) {
  return (
    <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label={title}>
      <h3 className="flex items-center gap-2 font-bold">
        <span className="text-[var(--accent)]">{icon}</span> {title}
      </h3>
      {children}
      {note && <p className="mt-3 text-xs leading-5 text-[var(--dim)]">{note}</p>}
    </section>
  );
}

export function CoachTab({ todayKey, onNotice, onOpenWorkout }: {
  todayKey: string; onNotice: (m: string) => void; onOpenWorkout: (key: string) => void;
}) {
  const queryClient = useQueryClient();
  const from = shiftDate(todayKey, -13);
  const coach = useQuery({
    queryKey: ["coach", from, todayKey],
    queryFn: () => api.getCoach({ from, to: todayKey }),
  });
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => api.getCatalog({}) });
  const foods = catalog.data?.foods ?? [];
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["coach"] });
    void queryClient.invalidateQueries({ queryKey: ["day"] });
    void queryClient.invalidateQueries({ queryKey: ["progress"] });
  };

  const data = coach.data;
  const settings = data?.settings;
  const loggedDays = (data?.days ?? []).filter((d) => d.kcal > 0);
  const avgIntake = loggedDays.length
    ? loggedDays.reduce((s, d) => s + d.kcal, 0) / loggedDays.length : 0;
  const avgProtein = loggedDays.length
    ? loggedDays.reduce((s, d) => s + d.protein, 0) / loggedDays.length : 0;
  const slope = data ? weightSlope(data.weights) : null;
  // احتياج حقيقي: ما أكلته فعلًا مطروحًا منه طاقة تغير الوزن (7700 سعرة/كجم تقريبًا)
  const adaptiveTdee = slope && loggedDays.length >= 4
    ? avgIntake - slope.slopePerDay * 7700 : null;
  const goal = settings?.goal ?? "lose";
  const goalAdjust = goal === "lose" ? -450 : goal === "gain" ? 300 : 0;
  const suggested = adaptiveTdee
    ? Math.max(1300, Math.round((adaptiveTdee + goalAdjust) / 10) * 10) : null;
  const currentRest = settings?.restCalories ?? 2000;
  const suggestionDelta = suggested ? suggested - currentRest : 0;
  const confidence = !adaptiveTdee ? "غير كافية"
    : loggedDays.length >= 10 && (slope?.spanDays ?? 0) >= 10 ? "عالية"
    : loggedDays.length >= 7 ? "متوسطة" : "أولية";

  const applyTarget = useMutation({
    mutationFn: () => api.applyCoachTarget({ restCalories: suggested ?? currentRest }),
    onSuccess: (r) => {
      invalidate();
      onNotice(`طُبّق الهدف التكيفي: راحة ${fmt(r.restCalories)} وتمرين ${fmt(r.trainingCalories)} سعرة.`);
    },
    onError: () => onNotice("تعذّر تطبيق الهدف."),
  });

  // توقع الهدف والثبات
  const [targetInput, setTargetInput] = useState("");
  const targetWeight = settings?.targetWeightKg ?? null;
  const lastWeight = data?.weights[data.weights.length - 1]?.weightKg ?? settings?.weightKg ?? null;
  const weeklyRate = slope ? slope.slopePerDay * 7 : null;
  const plateau = !!slope && slope.spanDays >= 10 && Math.abs(weeklyRate ?? 0) < 0.1 && goal === "lose";
  const etaDays = targetWeight != null && lastWeight != null && slope && Math.abs(slope.slopePerDay) > 0.005
    ? (targetWeight - lastWeight) / slope.slopePerDay : null;
  const etaDate = etaDays != null && etaDays > 0 && etaDays < 1500
    ? shiftDate(todayKey, Math.round(etaDays)) : null;
  const setTarget = useMutation({
    mutationFn: (v: number | null) => api.setTargetWeight({ targetWeightKg: v }),
    onSuccess: () => { invalidate(); setTargetInput(""); onNotice("حُفظ الوزن المستهدف."); },
    onError: () => onNotice("تعذّر حفظ الوزن المستهدف."),
  });

  // الجاهزية
  const todayHabit = data?.habits.find((h) => h.date === todayKey);
  const [sleep, setSleep] = useState("");
  const [steps, setSteps] = useState("");
  const [soreness, setSoreness] = useState<number | null>(null);
  const [restingHr, setRestingHr] = useState("");
  const sleepVal = sleep ? Number(sleep) : todayHabit?.sleepHours ?? null;
  const stepsVal = steps ? Number(steps) : todayHabit?.steps ?? null;
  const sorenessVal = soreness ?? todayHabit?.soreness ?? null;
  const hrVal = restingHr ? Number(restingHr) : todayHabit?.restingHr ?? null;
  const readiness = useMemo(() => {
    let score = 0; let parts = 0;
    if (sleepVal != null) { score += Math.min(40, (sleepVal / 8) * 40); parts += 40; }
    if (sorenessVal != null) { score += ((5 - sorenessVal) / 4) * 30; parts += 30; }
    if (stepsVal != null) { score += Math.min(15, (stepsVal / 8000) * 15); parts += 15; }
    if (hrVal != null) { score += hrVal <= 60 ? 15 : hrVal <= 70 ? 11 : hrVal <= 80 ? 7 : 3; parts += 15; }
    if (!parts) return null;
    return Math.round((score / parts) * 100);
  }, [sleepVal, stepsVal, sorenessVal, hrVal]);
  // المدرب يقترح ولا يفرض: الراحة دائمًا اختيار المستخدم، والحصة لا تُقفل أبدًا.
  const readinessAdvice = readiness == null ? null
    : readiness >= 75 ? { label: "اقتراح: حصة كاملة", load: "+2.5٪ إن أكملت تكراراتك الماضية", tone: "var(--good)", suggestsRest: false }
    : readiness >= 50 ? { label: "اقتراح: حصة مخففة", load: "أوزان العمل −10٪ ومجموعة أقل لكل تمرين", tone: "var(--warn)", suggestsRest: false }
    : { label: "اقتراح: راحة أو مشي خفيف", load: "إن اخترت الراحة فهي خيارك؛ وإن تمرنت رغم الاقتراح فأوزان −20٪ بتقنية صارمة", tone: "var(--danger)", suggestsRest: true };
  const saveReadiness = useMutation({
    mutationFn: () => api.saveReadiness({
      date: todayKey,
      sleepHours: sleepVal, steps: stepsVal, soreness: sorenessVal, restingHr: hrVal,
    }),
    onSuccess: () => { invalidate(); onNotice("حُفظت جاهزية اليوم."); },
    onError: () => onNotice("تعذّر حفظ الجاهزية."),
  });

  const rotationNextKey = settings?.rotationNext ?? "push";
  const chooseRestToday = useMutation({
    mutationFn: () => api.setDayKind({ date: todayKey, kind: "rest" }),
    onSuccess: () => { invalidate(); onNotice("اخترت الراحة اليوم بنفسك — وتقدر تغيّر رأيك وتتمرن في أي وقت، الحصة غير مقفلة."); },
    onError: () => onNotice("تعذّر حفظ اختيار الراحة."),
  });
  const overrideAndTrain = useMutation({
    mutationFn: () => api.setDayKind({ date: todayKey, kind: "training" }),
    onSuccess: () => {
      invalidate();
      onNotice("تجاوزت اقتراح المدرب باختيارك؛ الحصة مفتوحة لك بالأسفل.");
      onOpenWorkout(rotationNextKey);
    },
    onError: () => onNotice("تعذّر فتح الحصة، حاول مرة أخرى."),
  });

  // تسجيل صوتي / نصي + صورة وجبة
  const [sentence, setSentence] = useState("");
  const [parsed, setParsed] = useState<ParsedItem[]>([]);
  const [meal, setMeal] = useState<Meal>("lunch");
  const [listening, setListening] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoPick, setPhotoPick] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const speechSupported = typeof window !== "undefined"
    && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const startListening = () => {
    const Ctor = (window as unknown as {
      SpeechRecognition?: new () => {
        lang: string; interimResults: boolean;
        onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        onend: (() => void) | null; onerror: (() => void) | null; start: () => void;
      };
      webkitSpeechRecognition?: never;
    }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => never }).webkitSpeechRecognition;
    if (!Ctor) { onNotice("التعرف الصوتي غير متاح في هذا المتصفح؛ اكتب الجملة بدلًا منه."); return; }
    const rec = new (Ctor as new () => {
      lang: string; interimResults: boolean;
      onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
      onend: (() => void) | null; onerror: (() => void) | null; start: () => void;
    })();
    rec.lang = "ar-SA";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript ?? "";
      setSentence(text);
      setParsed(parseMealSentence(text, foods));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); onNotice("تعذّر التعرف الصوتي؛ اكتب الجملة بدلًا منه."); };
    setListening(true);
    rec.start();
  };

  const saveParsed = useMutation({
    mutationFn: () => api.addEntries({
      date: todayKey,
      entries: parsed.map((p) => ({
        meal, name: p.food.name, grams: p.grams,
        kcal100: p.food.kcal100, protein100: p.food.protein100,
        carbs100: p.food.carbs100, fat100: p.food.fat100, fiber100: p.food.fiber100,
      })),
    }),
    onSuccess: (r) => {
      invalidate(); setParsed([]); setSentence("");
      onNotice(`أُضيف ${r.added} صنف إلى ${MEAL_LABELS[meal]}.`);
    },
    onError: () => onNotice("تعذّر حفظ الأصناف."),
  });

  const parsedKcal = parsed.reduce((s, p) => s + (p.food.kcal100 * p.grams) / 100, 0);
  const parsedProtein = parsed.reduce((s, p) => s + (p.food.protein100 * p.grams) / 100, 0);

  // التقرير الأسبوعي
  const weekDays = (data?.days ?? []).slice(-7);
  const weekLogged = weekDays.filter((d) => d.kcal > 0);
  const reportText = useMemo(() => {
    if (!data) return "";
    const lines = [
      `تقرير الأسبوع — حتى ${fmtDate(todayKey)}`,
      `أيام مسجلة: ${weekLogged.length} من 7`,
      weekLogged.length
        ? `متوسط السعرات: ${fmt(weekLogged.reduce((s, d) => s + d.kcal, 0) / weekLogged.length)} · متوسط البروتين: ${fmt(weekLogged.reduce((s, d) => s + d.protein, 0) / weekLogged.length)}غ`
        : "لا أكل مسجل هذا الأسبوع",
      `حصص تمرين مسجلة آخر 14 يومًا: ${data.workoutDays.length}`,
      lastWeight != null ? `آخر وزن: ${lastWeight} كجم${weeklyRate != null ? ` · الاتجاه ${weeklyRate > 0 ? "+" : ""}${weeklyRate.toFixed(2)} كجم/أسبوع` : ""}` : "لا وزن مسجل",
      adaptiveTdee ? `الاحتياج الحقيقي التكيفي: نحو ${fmt(adaptiveTdee)} سعرة (ثقة ${confidence})` : "الاحتياج التكيفي يحتاج سجل أكل ووزن أطول",
      suggested ? `هدف الغد المقترح: ${fmt(suggested)} سعرة راحة / ${fmt(suggested + 200)} تمرين` : "",
      etaDate && targetWeight ? `الوصول المتوقع إلى ${targetWeight} كجم: ${fmtDate(etaDate)} إن استمر الاتجاه` : "",
      plateau ? "تنبيه: ثبات وزن — راجع خطة كسر الثبات في المدرب الذكي" : "",
    ].filter(Boolean);
    return lines.join("\n");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, todayKey]);

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      onNotice("نُسخ التقرير الأسبوعي؛ الصقه أين تشاء.");
    } catch {
      onNotice("تعذّر النسخ التلقائي؛ حدّد نص التقرير وانسخه يدويًا.");
    }
  };
  const downloadReport = () => {
    const blob = new Blob([reportText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `تقرير-الأسبوع-${todayKey}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const nextSession = SPLIT_DAYS[settings?.rotationNext ?? "push"]?.label ?? "دفع Push";
  const todayWeekday = new Date(`${todayKey}T00:00:00`).getDay();
  // لا إغلاق أسبوعي: الجمعة يوم عادي، والإغلاق تعليم لتاريخ مفرد فقط
  const gymClosedToday = data?.gymClosedDates.includes(todayKey) ?? false;
  const gymClosedTomorrow = data?.gymClosedDates.includes(shiftDate(todayKey, 1)) ?? false;

  return (
    <div className="pt-4">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Sparkles size={20} className="text-[var(--accent)]" /> المدرب الذكي
      </h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        يتعلم من أكلك ووزنك ونومك الفعلي، لا من معادلة ثابتة وحدها.
        يقترح ولا يفرض: الراحة دائمًا اختيارك، وحصتك لا تُقفل أبدًا.
      </p>
      {gymClosedTomorrow && !gymClosedToday && (
        <p className="mt-2 flex items-center gap-1.5 rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--warn)]">
          <Lock size={15} /> غدًا {WEEKDAY_LABELS[(todayWeekday + 1) % 7]} علّمته مقفلًا لهذا التاريخ فقط — لا تُحتسب حصته ولا يتقدم التدوير بسببه، ولك تمرين منزلي خفيف إن أردت.
        </p>
      )}
      {coach.isPending && <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>}

      {data && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-[var(--radius)] bg-[var(--accent)] p-4 text-[var(--on-accent)]">
              <p className="flex items-center gap-1.5 text-sm font-semibold"><Flame size={16} /> احتياجك الحقيقي</p>
              <p className="mt-1 text-3xl font-extrabold">
                {adaptiveTdee ? fmt(adaptiveTdee) : "—"}
              </p>
              <p className="text-xs opacity-90">
                {adaptiveTdee ? `سعرة/يوم · ثقة ${confidence}` : "يحتاج 4 أيام أكل مسجلة وقياسي وزن"}
              </p>
            </div>
            <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--dim)]">
                <HeartPulse size={16} className="text-[var(--accent)]" /> جاهزية اليوم
              </p>
              <p className="mt-1 text-3xl font-extrabold">
                {readiness != null ? `${readiness}٪` : "—"}
              </p>
              <p className="text-xs text-[var(--dim)]">
                {readinessAdvice ? `${readinessAdvice.label} · ${nextSession}` : "أدخل نومك وألم عضلاتك بالأسفل"}
              </p>
            </div>
          </div>

          <Section title="السعرات التكيفية Adaptive TDEE" icon={<Brain size={18} />}
            note="الحدود: التقدير يفترض أن تسجيل الأكل مكتمل وأن 1 كجم ≈ 7700 سعرة؛ احتباس الماء والملح يحرّك الوزن مؤقتًا، لذا لا تعدّل هدفك بناء على يوم واحد.">
            {adaptiveTdee && suggested ? (
              <>
                <p className="mt-2 text-sm leading-6">
                  آخر 14 يومًا: سجلت {loggedDays.length} أيام بمتوسط {fmt(avgIntake)} سعرة وبروتين {fmt(avgProtein)}غ،
                  ووزنك يتحرك {weeklyRate != null ? `${weeklyRate > 0 ? "+" : ""}${weeklyRate.toFixed(2)} كجم/أسبوع` : "—"}.
                  إذن احتياجك الحقيقي نحو <strong>{fmt(adaptiveTdee)} سعرة</strong>،
                  وهدف الغد المقترح <strong>{fmt(suggested)} سعرة</strong> ليوم الراحة
                  و{fmt(suggested + 200)} ليوم التمرين
                  {suggestionDelta !== 0
                    ? ` (${suggestionDelta > 0 ? "+" : ""}${fmt(suggestionDelta)} عن هدفك الحالي ${fmt(currentRest)})`
                    : " (مطابق لهدفك الحالي)"}.
                </p>
                <button type="button" disabled={applyTarget.isPending} onClick={() => applyTarget.mutate()}
                  className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  طبّق هدف الغد المقترح
                </button>
              </>
            ) : (
              <p className="mt-2 text-sm leading-6 text-[var(--dim)]">
                سجّل أكلك 4 أيام على الأقل ووزنك مرتين بفاصل 3 أيام فأكثر،
                وسيحسب المدرب احتياجك من بياناتك بدل المعادلة. حتى الآن: {loggedDays.length} أيام أكل
                و{data.weights.length} قياس وزن.
              </p>
            )}
          </Section>

          <Section title={`جاهزية اليوم — حصة ${nextSession}`} icon={<HeartPulse size={18} />}
            note="المدرب يقترح ولا يفرض، والحصة لا تُقفل: تجاوز الاقتراح وتمرّن متى أردت، أو اختر الراحة بنفسك. الحدود: تقدير إرشادي من مدخلاتك، لا تشخيص طبي. ألم حاد أو دوخة أو ألم صدر = أوقف التمرين وراجع مختصًا.">
            {gymClosedToday && (
              <div className="mt-3 rounded-2xl bg-[var(--accent-soft)] p-3 text-sm leading-6">
                <p className="flex items-center gap-1.5 font-bold text-[var(--warn)]">
                  <Lock size={15} /> اليوم {WEEKDAY_LABELS[todayWeekday]}: الجيم مقفل — لهذا التاريخ فقط
                </p>
                <p className="mt-1 text-[var(--dim)]">
                  علّمت هذا التاريخ فقط أن الجيم مقفل، فلا حصة تُحتسب اليوم ولا يتقدم التدوير وحصة {nextSession} تبقى هي التالية.
                  إن أردت حركة اليوم فالتمرين المنزلي الخفيف خيارك، والراحة خيارك أيضًا، ويمكنك إلغاء الإغلاق من تبويب اليوم أو تمريني.
                </p>
                <button type="button" onClick={() => onOpenWorkout("home")}
                  className="mt-2 flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]">
                  <Home size={15} /> تمرين منزلي خفيف
                </button>
              </div>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="text-sm">
                <span className="mb-1 flex items-center gap-1 text-[var(--dim)]"><Moon size={14} /> نوم الليلة (ساعة)</span>
                <input {...FIELDS.saveReadiness.sleepHours} aria-label="ساعات النوم" inputMode="decimal" step="0.5"
                  value={sleep} placeholder={todayHabit?.sleepHours ? String(todayHabit.sleepHours) : "7.5"}
                  onChange={(e) => setSleep(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-center font-bold" />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-[var(--dim)]">خطوات أمس</span>
                <input {...FIELDS.saveReadiness.steps} aria-label="عدد الخطوات" inputMode="numeric"
                  value={steps} placeholder={todayHabit?.steps ? String(todayHabit.steps) : "8000"}
                  onChange={(e) => setSteps(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-center font-bold" />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-[var(--dim)]">نبض الراحة (اختياري)</span>
                <input {...FIELDS.saveReadiness.restingHr} aria-label="نبض الراحة" inputMode="numeric"
                  value={restingHr} placeholder={todayHabit?.restingHr ? String(todayHabit.restingHr) : "من ساعة هواوي"}
                  onChange={(e) => setRestingHr(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-center font-bold" />
              </label>
              <div className="text-sm">
                <span className="mb-1 block text-[var(--dim)]">ألم العضلات (1 خفيف – 5 شديد)</span>
                <div className="flex gap-1" role="group" aria-label="ألم العضلات">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" onClick={() => setSoreness(n)}
                      aria-label={`ألم عضلات ${n} من 5`} aria-pressed={sorenessVal === n}
                      className={`h-11 flex-1 rounded-xl font-bold ${sorenessVal === n ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {readinessAdvice && (
              <div className="mt-3 rounded-2xl bg-[var(--surface2)] p-3 text-sm leading-6">
                <p>
                  جاهزيتك <strong style={{ color: readinessAdvice.tone }}>{readiness}٪</strong> —
                  توصية المدرب <strong>{readinessAdvice.label}</strong> لحصة {nextSession}،
                  وأوزان العمل المقترحة: {readinessAdvice.load}.
                </p>
                <p className="mt-1 font-semibold">
                  هذا اقتراح فقط: لا تُفرض عليك الراحة ولا تُقفل حصتك، والقرار النهائي لك.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" disabled={overrideAndTrain.isPending}
                    onClick={() => overrideAndTrain.mutate()}
                    className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                    <Dumbbell size={16} />
                    {readinessAdvice.suggestsRest
                      ? "تجاوز الاقتراح والتمرين رغم التوصية"
                      : `افتح حصة ${nextSession.split(" ")[0]}`}
                  </button>
                  <button type="button" disabled={chooseRestToday.isPending}
                    onClick={() => chooseRestToday.mutate()}
                    className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-3 font-bold disabled:opacity-50">
                    <Moon size={16} /> أختار الراحة اليوم
                  </button>
                </div>
              </div>
            )}
            <button type="button" disabled={saveReadiness.isPending} onClick={() => saveReadiness.mutate()}
              className="mt-3 w-full rounded-full bg-[var(--surface2)] py-2.5 font-bold disabled:opacity-50">
              احفظ جاهزية اليوم
            </button>
          </Section>

          <Section title="سجّل وجبتك بصوتك أو بجملة واحدة" icon={<Mic size={18} />}
            note="الحدود: التعرف الصوتي يعتمد على متصفحك وقد لا يتوفر داخل التطبيق؛ التحليل يطابق أصناف الكتالوج فقط، وراجع الكميات قبل الحفظ دائمًا.">
            <div className="mt-3 flex gap-2">
              <input aria-label="جملة الوجبة" value={sentence}
                placeholder="مثال: أكلت 200 غرام رز و150 دجاج وتمر"
                onChange={(e) => setSentence(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5" />
              <button type="button" onClick={startListening} disabled={!speechSupported || listening}
                aria-label="التسجيل الصوتي للوجبة بالعربية"
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-40">
                <Mic size={16} /> {listening ? "أسمعك…" : "تحدث"}
              </button>
            </div>
            {!speechSupported && (
              <p className="mt-1.5 text-xs text-[var(--dim)]">الصوت غير متاح في هذا المتصفح — اكتب الجملة وسيحللها المدرب.</p>
            )}
            <button type="button"
              onClick={() => {
                const items = parseMealSentence(sentence, foods);
                setParsed(items);
                if (!items.length) onNotice("لم أتعرف على أصناف في الجملة؛ جرّب أسماء مثل رز، دجاج، بيض، شاورما مع الكمية بالغرام.");
              }}
              className="mt-2 w-full rounded-full bg-[var(--surface2)] py-2.5 font-bold">
              حلّل الجملة
            </button>

            {parsed.length > 0 && (
              <div className="mt-3">
                <ul className="space-y-2">
                  {parsed.map((p, i) => (
                    <li key={p.food.name} className="flex items-center gap-2 rounded-2xl bg-[var(--surface2)] p-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold">{p.food.name}</span>
                        <span className="text-xs text-[var(--dim)]">
                          {fmt((p.food.kcal100 * p.grams) / 100)} سعرة · بروتين {fmt((p.food.protein100 * p.grams) / 100)}غ
                        </span>
                      </span>
                      <input aria-label={`كمية ${p.food.name} بالغرام`} type="number" inputMode="decimal"
                        value={p.grams} min={1} max={3000}
                        onChange={(e) => setParsed((cur) => cur.map((v, j) =>
                          j === i ? { ...v, grams: Number(e.target.value) || 0 } : v))}
                        className="w-20 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-center font-bold" />
                      <span className="text-sm text-[var(--dim)]">غرام</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm">
                  المجموع: <strong>{fmt(parsedKcal)} سعرة</strong> · بروتين {fmt(parsedProtein)}غ
                </p>
                <div className="mt-2 grid grid-cols-4 gap-1" role="group" aria-label="وجبة الإضافة">
                  {(Object.keys(MEAL_LABELS) as Meal[]).map((m) => (
                    <button key={m} type="button" onClick={() => setMeal(m)} aria-pressed={meal === m}
                      className={`rounded-full py-2 text-sm font-bold ${meal === m ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                      {MEAL_LABELS[m]}
                    </button>
                  ))}
                </div>
                <button type="button" disabled={saveParsed.isPending} onClick={() => saveParsed.mutate()}
                  className="mt-3 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                  تأكيد وحفظ في {MEAL_LABELS[meal]}
                </button>
              </div>
            )}
          </Section>

          <Section title="صورة وجبة — تقدير سريع بمساعدتك" icon={<Camera size={18} />}
            note="بصراحة: لا تعرّف آلي على الصورة هنا؛ الصورة للمعاينة فقط ولا تُحفظ، وأنت تختار الأصناف وكمياتها من القائمة فيحسبها المدرب.">
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              aria-label="رفع صورة وجبة"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setPhotoUrl(URL.createObjectURL(file));
              }} />
            {photoUrl ? (
              <img src={photoUrl} alt="صورة وجبتك للمعاينة" className="mt-3 max-h-64 w-full rounded-2xl object-cover" />
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()}
                className="mt-3 flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] py-8 text-[var(--dim)]">
                <Camera size={28} />
                <span className="font-bold">ارفع صورة وجبتك</span>
              </button>
            )}
            <div className="mt-3 flex gap-2">
              <select aria-label="اختيار صنف من الصورة" value={photoPick}
                onChange={(e) => setPhotoPick(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5">
                <option value="">اختر صنفًا تراه في الصورة…</option>
                {foods.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
              </select>
              <button type="button"
                onClick={() => {
                  const food = foods.find((f) => f.name === photoPick);
                  if (!food) { onNotice("اختر صنفًا أولًا."); return; }
                  setParsed((cur) => cur.some((p) => p.food.name === food.name)
                    ? cur : [...cur, { food, grams: food.defaultGrams }]);
                  onNotice(`أُضيف ${food.name} لقائمة التأكيد بالأعلى؛ عدّل كميته ثم احفظ.`);
                }}
                className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]">
                أضف للتقدير
              </button>
            </div>
          </Section>

          <Section title="متى تصل لوزنك المستهدف؟" icon={<Target size={18} />}
            note="الحدود: توقع خطي من اتجاه وزنك الفعلي؛ يتغير مع التزامك واحتباس الماء، فحدّث وزنك أسبوعيًا على الأقل.">
            <div className="mt-3 flex gap-2">
              <input {...FIELDS.setTargetWeight.targetWeightKg} aria-label="الوزن المستهدف بالكيلوغرام"
                inputMode="decimal" step="0.5" value={targetInput}
                placeholder={targetWeight ? `المستهدف الحالي ${targetWeight} كجم` : "الوزن المستهدف (كجم)"}
                onChange={(e) => setTargetInput(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-center font-bold" />
              <button type="button"
                onClick={() => {
                  const v = Number(targetInput);
                  if (!targetInput || Number.isNaN(v) || v < 30 || v > 300) {
                    onNotice("أدخل وزنًا مستهدفًا صحيحًا (30–300 كجم).");
                    return;
                  }
                  setTarget.mutate(v);
                }}
                className="shrink-0 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]">
                احفظ الهدف
              </button>
            </div>
            {lastWeight != null && (
              <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span>وزنك الآن <strong>{lastWeight} كجم</strong></span>
                {weeklyRate != null && (
                  <span className="inline-flex items-center gap-1 font-bold"
                    style={{ color: weeklyRate < 0 ? "var(--good)" : "var(--warn)" }}>
                    {weeklyRate < 0 ? <TrendingDown size={15} /> : <TrendingUp size={15} />}
                    {weeklyRate > 0 ? "+" : ""}{weeklyRate.toFixed(2)} كجم/أسبوع
                  </span>
                )}
              </p>
            )}
            {targetWeight != null && etaDate && (
              <p className="mt-2 rounded-2xl bg-[var(--surface2)] p-3 text-sm leading-6">
                إن استمر اتجاهك الحالي تصل إلى <strong>{targetWeight} كجم</strong> نحو
                {" "}<strong>{fmtDate(etaDate)}</strong> (بعد {fmt(etaDays ?? 0)} يومًا تقريبًا).
              </p>
            )}
            {targetWeight != null && !etaDate && (
              <p className="mt-2 text-sm text-[var(--dim)]">
                لا توقع موثوق بعد: يحتاج اتجاه وزن واضحًا نحو الهدف من قياسات متباعدة.
              </p>
            )}
            {plateau && (
              <div className="mt-3 rounded-2xl bg-[var(--surface2)] p-3 text-sm leading-6">
                <p className="font-bold text-[var(--warn)]">تنبيه ثبات Plateau</p>
                <p>وزنك شبه ثابت منذ {fmt(slope?.spanDays ?? 0)} يومًا رغم هدف خفض الوزن. خطة كسر الثبات:</p>
                <ul className="mt-1 list-inside list-disc space-y-1 text-[var(--dim)]">
                  <li>راجع تسجيلك أسبوعًا: الزيوت واللقيمات والمشروبات أول المشتبهين.</li>
                  <li>اخفض هدفك 150–200 سعرة أو أضف 2,000 خطوة يوميًا، لا الاثنين معًا.</li>
                  <li>ثبّت البروتين والنوم؛ قلة النوم ترفع الجوع واحتباس الماء.</li>
                  <li>قارن محيط الخصر والصور، فالوزن وحده قد يخفي تقدمًا حقيقيًا.</li>
                </ul>
              </div>
            )}
          </Section>

          <Section title="تقريرك الأسبوعي" icon={<UtensilsCrossed size={18} />}
            note="انسخه لأي محادثة أو نزّله ملفًا نصيًا؛ للطباعة افتح الملف المنزّل واطبعه من جهازك.">
            <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-[var(--surface2)] p-3 font-sans text-sm leading-6">
              {reportText}
            </pre>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={copyReport}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)]">
                <ClipboardCopy size={16} /> نسخ التقرير
              </button>
              <button type="button" onClick={downloadReport}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface2)] py-2.5 font-bold">
                <Download size={16} /> تنزيل التقرير
              </button>
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
