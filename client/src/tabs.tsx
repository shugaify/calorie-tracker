import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowLeftRight, Bike, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Dumbbell, Flame, Footprints, Home, Lock, Moon, Play, Plus, RotateCcw, Settings2, Sparkles, Square, Target, Timer, Trash2, Volleyball, Watch, Waves, Zap, type LucideIcon } from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();
import { EXCHANGES, PROGRAMS, type Program } from "./programs";
import { SPLIT_DAYS, WEEKDAY_LABELS, type Exercise } from "./workout";
import { ExerciseGuide } from "./Guide";
import { DeltaBadge, ExerciseStats, StrengthAnalytics, fmt as fmtVol, sessionsFor, setVolume, type LogRow } from "./Strength";
import legsImg from "./assets/legs.webp";
import flyImg from "./assets/fly.webp";
import hackImg from "./assets/hack.webp";
import tbarImg from "./assets/tbar.webp";
import walkImg from "./assets/walk.webp";
import inclineImg from "./assets/incline.webp";
import shoulderPressImg from "./assets/shoulder-press.webp";
import lateralImg from "./assets/lateral.webp";
import pushdownImg from "./assets/pushdown.webp";
import frenchImg from "./assets/french.webp";
import frontRaiseImg from "./assets/front-raise.webp";
import bicepsImg from "./assets/biceps.webp";
import hammerImg from "./assets/hammer.webp";
import narrowRowImg from "./assets/narrow-row.webp";
import facePullImg from "./assets/face-pull.webp";
import legExtensionImg from "./assets/leg-extension.webp";
import legCurlImg from "./assets/leg-curl.webp";
import calfImg from "./assets/calf.webp";
import absImg from "./assets/abs.webp";
import flatPressImg from "./assets/flat-press.webp";
import latImg from "./assets/lat.webp";

// صورة خاصة بكل جهاز
function exerciseImage(name: string): string {
  if (/مشي|إطالات/.test(name)) return walkImg;
  if (/ضغط أرضي/.test(name)) return flatPressImg;
  if (/سكوات بوزن/.test(name)) return legsImg;
  if (/جسر/.test(name)) return legCurlImg;
  if (/بلانك/.test(name)) return absImg;
  if (/هاك/.test(name)) return hackImg;
  if (/تي بار/.test(name)) return tbarImg;
  if (/تجميع/.test(name)) return flyImg;
  if (/مكبس/.test(name)) return legsImg;
  if (/صدر مستو/.test(name)) return flatPressImg;
  if (/لات/.test(name)) return latImg;
  if (/بطات|سمانة/.test(name)) return calfImg;
  if (/بطن/.test(name)) return absImg;
  if (/صدر عال/.test(name)) return inclineImg;
  if (/ضغط أكتاف/.test(name)) return shoulderPressImg;
  if (/كتف جانبي/.test(name)) return lateralImg;
  if (/تراي مسطرة/.test(name)) return pushdownImg;
  if (/تراي فرنسي/.test(name)) return frenchImg;
  if (/كتف أمامي/.test(name)) return frontRaiseImg;
  if (/تمرين باي/.test(name)) return bicepsImg;
  if (/همر/.test(name)) return hammerImg;
  if (/سحب ضيق/.test(name)) return narrowRowImg;
  if (/كتف خلفي/.test(name)) return facePullImg;
  if (/رفرفة أمامي/.test(name)) return legExtensionImg;
  if (/رفرفة خلفي/.test(name)) return legCurlImg;
  return flatPressImg;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function ProgramsTab({ date, kind, onNotice }: {
  date: string;
  kind: "training" | "rest";
  onNotice: (m: string) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<number | null>(2000);
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["day"] });
    void queryClient.invalidateQueries({ queryKey: ["progress"] });
  };
  const apply = useMutation({
    mutationFn: (kcal: number) => api.applyProgramGoal({ date, kcal }),
    onSuccess: (r) => {
      invalidate();
      onNotice(`طُبّق برنامج ${fmt(r.kcal)} سعرة هدفًا لأيام ${r.kind === "training" ? "التمرين" : "الراحة"}.`);
    },
    onError: () => onNotice("تعذّر تطبيق البرنامج."),
  });
  const copy = useMutation({
    mutationFn: (program: Program) =>
      api.addEntries({
        date,
        entries: program.meals.flatMap((m) =>
          m.items.map((item) => ({
            meal: m.meal,
            name: `${item.text} (برنامج ${program.kcal})`,
            grams: 100,
            kcal100: item.kcal,
            protein100: item.protein,
            carbs100: Math.max(0, Math.round((item.kcal - item.protein * 4) / 4 * 0.8)),
            fat100: Math.max(0, Math.round((item.kcal - item.protein * 4) / 9 * 0.2)),
            fiber100: 0,
          })),
        ),
      }),
    onSuccess: (r) => {
      invalidate();
      onNotice(`نُسخت ${r.added} أصناف إلى سجل اليوم — عدّل أوزانها من تبويب اليوم إن أردت الدقة.`);
    },
    onError: () => onNotice("تعذّر نسخ الوجبات."),
  });

  return (
    <div className="pt-4">
      <h2 className="text-lg font-bold">البرامج الغذائية</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        من «دليل السعرات الحرارية لخفض الوزن». يومك الحالي {kind === "training" ? "يوم تمرين" : "يوم راحة"} —
        التطبيق يغيّر هدف هذا النوع من الأيام.
      </p>
      <div className="mt-3 flex gap-2 rounded-[var(--radius)] bg-[var(--accent-soft)] p-3 text-sm">
        <AlertTriangle size={18} className="shrink-0 text-[var(--warn)]" />
        <p>البرامج المنخفضة جدًا (1,200–1,500 سعرة) لا تناسب الجميع وتحتاج إشرافًا مختصًا، خاصة مع تمرين المقاومة. اختر برنامجًا قريبًا من هدفك المحسوب في الإعداد.</p>
      </div>

      <div className="mt-4 space-y-3">
        {PROGRAMS.map((program) => {
          const isOpen = open === program.kcal;
          const low = program.kcal <= 1500;
          const s = program.servings;
          return (
            <section key={program.kcal} className="rounded-[var(--radius)] bg-[var(--surface)] shadow-sm" aria-label={`برنامج ${program.kcal} سعرة`}>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : program.kcal)}
                className="flex w-full items-center justify-between p-4 text-right">
                <span>
                  <span className="text-lg font-bold">{fmt(program.kcal)} سعرة</span>
                  {low && <span className="mr-2 rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs text-[var(--warn)]">منخفض جدًا — بإشراف مختص</span>}
                  <span className="mt-1 block text-xs text-[var(--dim)]">
                    حصص اليوم: حليب {s.milk} · خضار {s.veg} · فواكه {s.fruit} · نشويات {s.starch} · بروتين {s.protein} · دهون {s.fat}
                  </span>
                </span>
                <ChevronDown size={20} className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>
              {isOpen && (
                <div className="border-t border-[var(--border)] p-4 pt-3">
                  {program.meals.map((meal) => (
                    <div key={meal.label} className="mb-3">
                      <div className="flex justify-between text-sm font-bold">
                        <span>{meal.label}</span>
                        <span className="text-[var(--dim)]">{fmt(meal.items.reduce((sum, i) => sum + i.kcal, 0))} سعرة تقريبًا</span>
                      </div>
                      <ul className="mt-1 space-y-1 text-sm text-[var(--dim)]">
                        {meal.items.map((item) => (
                          <li key={item.text} className="flex justify-between">
                            <span>{item.text}</span>
                            <span>{fmt(item.kcal)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" disabled={apply.isPending} onClick={() => apply.mutate(program.kcal)}
                      className="flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                      <Target size={16} /> طبّقه هدفًا
                    </button>
                    <button type="button" disabled={copy.isPending} onClick={() => copy.mutate(program)}
                      className="flex items-center justify-center gap-2 rounded-full bg-[var(--surface2)] py-3 font-bold disabled:opacity-50">
                      <Copy size={16} /> انسخ وجباته لليوم
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>

      <section className="mt-6 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="الطبق الصحي">
        <h3 className="font-bold">الطبق الصحي</h3>
        <div className="mt-3 flex h-8 overflow-hidden rounded-full text-xs font-bold text-white" dir="rtl">
          <div className="flex items-center justify-center bg-[#7a9e43]" style={{ width: "30%" }}>خضار 30%</div>
          <div className="flex items-center justify-center bg-[#c96f4a]" style={{ width: "25%" }}>بروتين 25%</div>
          <div className="flex items-center justify-center bg-[#e8a33d]" style={{ width: "25%" }}>حبوب 25%</div>
          <div className="flex items-center justify-center bg-[#b0526b]" style={{ width: "20%" }}>فواكه 20%</div>
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">ومعه حصة حليب أو لبن قليل الدسم.</p>
      </section>

      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="قائمة البدائل">
        <h3 className="font-bold">قائمة البدائل — قيمة الحصة الواحدة</h3>
        <ul className="mt-2 divide-y divide-[var(--border)]">
          {EXCHANGES.map((e) => (
            <li key={e.group} className="flex items-start justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-semibold">{e.group}</span>
                <span className="block text-xs text-[var(--dim)]">{e.detail}</span>
              </span>
              <span className="shrink-0 font-bold">{e.kcal > 0 ? `${e.kcal} سعرة` : "حرة"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-[var(--dim)]">
          من توصيات الدليل: وجبات في أوقاتها، ماء وافر، ألياف كافية، ملح أقل وليمون وبهارات بدلًا منه،
          وزن أسبوعي صباحًا بنفس اليوم والميزان، ونشاط 150 دقيقة أسبوعيًا على الأقل.
        </p>
      </section>
    </div>
  );
}

type SetInput = { weight: string; reps: string };

function dateKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const WEEKDAY_SHORT = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
function shiftKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + days);
  return dateKeyOf(d);
}

export function WorkoutTab({ date, onNotice, initialKey }: {
  date: string; onNotice: (m: string) => void; initialKey?: string | null;
}) {
  const queryClient = useQueryClient();
  // كل أيام الأسبوع قابلة للاختيار والتمرين دائمًا؛ لا حصة مربوطة بيوم ثابت.
  const [selectedDate, setSelectedDate] = useState(date);
  const workout = useQuery({ queryKey: ["workout", selectedDate], queryFn: () => api.getWorkout({ date: selectedDate }) });
  const splitDays = (workout.data?.splitDays === 3 || workout.data?.splitDays === 5 ? workout.data.splitDays : 4) as 3 | 4 | 5;
  const weekday = new Date(`${selectedDate}T00:00:00`).getDay();
  // يوم إغلاق الجيم/الإجازة: الجمعة افتراضيًا، ويختاره المستخدم من الإعداد بالأسفل
  const gymClosedWeekday = workout.data ? workout.data.gymClosedWeekday : 5;
  const gymClosedToday = gymClosedWeekday != null && weekday === gymClosedWeekday;
  const rotationNext = workout.data?.rotationNext ?? "push";
  const loggedSplit = workout.data?.logs[0]?.splitDay ?? null;
  const [selectedKey, setSelectedKey] = useState<string | null>(initialKey ?? null);
  // الافتراضي لا يفرض شيئًا: حصة مسجلة تُفتح كما هي، ويوم الإغلاق يفتح
  // المنزلي الخفيف كخيار، وغيره يفتح التالية في الدورة؛ والتبديل بيدك دائمًا.
  const activeKey = selectedKey ?? loggedSplit
    ?? (workout.data?.kind === "rest" ? "rest" : gymClosedToday ? "home" : rotationNext);
  const history = useQuery({ queryKey: ["workout-history"], queryFn: () => api.getWorkoutHistory({}) });
  const historyLogs: LogRow[] = history.data?.logs ?? [];
  const baseDay = SPLIT_DAYS[activeKey] ?? SPLIT_DAYS.push!;
  const planExercises = workout.data?.plans.find((p) => p.splitDay === baseDay.key)?.exercises;
  const day = planExercises
    ? { ...baseDay, exercises: planExercises.map((e) => ({ ...e, tip: e.tip ?? undefined })) }
    : baseDay;
  const [inputs, setInputs] = useState<Record<string, SetInput[]>>({});
  const [timerSec, setTimerSec] = useState<number | null>(null);
  const [burnExercise, setBurnExercise] = useState<string | null>(null);
  const [guideExercise, setGuideExercise] = useState<Exercise | null>(null);
  const [selectedExerciseName, setSelectedExerciseName] = useState<string | null>(null);
  const [restChoice, setRestChoice] = useState<number | null>(null);
  const [doneSets, setDoneSets] = useState<Record<string, boolean>>({});
  const [manageOpen, setManageOpen] = useState(false);
  const [newEx, setNewEx] = useState({ name: "", muscle: "", sets: "3", reps: "10-12", restSec: "60" });
  const exerciseDetailRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["workout"] });
    void queryClient.invalidateQueries({ queryKey: ["workout-history"] });
    void queryClient.invalidateQueries({ queryKey: ["day"] });
  };
  const setGymClosed = useMutation({
    mutationFn: (weekdayChoice: number | null) => api.setGymClosedWeekday({ weekday: weekdayChoice }),
    onSuccess: (r) => {
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["coach"] });
      onNotice(r.gymClosedWeekday == null
        ? "أُلغي يوم إغلاق الجيم؛ كل الأيام متاحة للتمرين."
        : `صار ${WEEKDAY_LABELS[r.gymClosedWeekday]} يوم إغلاق الجيم/الإجازة: يُعلَّم في الجدول، ولا تُحتسب حصته، ولا يتقدم التدوير بسببه.`);
    },
    onError: () => onNotice("تعذّر حفظ يوم إغلاق الجيم."),
  });
  const chooseDayKind = useMutation({
    mutationFn: (kind: "training" | "rest") => api.setDayKind({ date: selectedDate, kind }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر حفظ اختيارك لليوم."),
  });
  const setSplit = useMutation({
    mutationFn: (n: 3 | 4 | 5) => api.setSplitDays({ splitDays: n }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر تبديل الهدف."),
  });
  const savePlan = useMutation({
    mutationFn: (exercises: Exercise[]) =>
      api.saveExercisePlan({
        splitDay: day.key as "push" | "pull" | "legs" | "home",
        exercises: exercises.map((e) => ({
          name: e.name, english: e.english, muscle: e.muscle, sets: e.sets,
          reps: e.reps, restSec: e.restSec, tip: e.tip ?? null, optional: e.optional ?? false,
        })),
      }),
    onSuccess: () => { invalidate(); onNotice(`حُفظت قائمة تمارين ${day.label} بترتيبك.`); },
    onError: () => onNotice("تعذّر حفظ قائمة التمارين — تحقق من عدم تكرار الأسماء."),
  });
  const swapPressPriority = () => {
    const list = [...day.exercises];
    const i = list.findIndex((e) => /صدر مستو/.test(e.name));
    const j = list.findIndex((e) => /صدر عال/.test(e.name));
    if (i < 0 || j < 0) { onNotice("تمرينا البريس المستوي والعالي غير موجودين في القائمة الحالية."); return; }
    [list[i], list[j]] = [list[j]!, list[i]!];
    savePlan.mutate(list);
    onNotice(`صارت أولوية البداية لـ${list[Math.min(i, j)]!.name} في يوم الدفع.`);
  };
  const moveExercise = (index: number, dir: -1 | 1) => {
    const list = [...day.exercises];
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target]!, list[index]!];
    savePlan.mutate(list);
  };
  const removeExercise = (name: string) => {
    if (day.exercises.length <= 1) { onNotice("لا يمكن حذف آخر تمرين في القائمة."); return; }
    savePlan.mutate(day.exercises.filter((e) => e.name !== name));
    if (selectedExerciseName === name) setSelectedExerciseName(null);
  };
  const addExercise = () => {
    const name = newEx.name.trim();
    if (!name) { onNotice("اكتب اسم التمرين الجديد أولًا."); return; }
    if (day.exercises.some((e) => e.name === name)) { onNotice("يوجد تمرين بهذا الاسم في القائمة."); return; }
    savePlan.mutate([...day.exercises, {
      name, english: "", muscle: newEx.muscle.trim() || "عام",
      sets: Math.min(10, Math.max(1, Number(newEx.sets) || 3)),
      reps: newEx.reps.trim() || "10-12",
      restSec: Math.min(600, Math.max(0, Number(newEx.restSec) || 60)),
    }]);
    setNewEx({ name: "", muscle: "", sets: "3", reps: "10-12", restSec: "60" });
  };
  const saveLogs = useMutation({
    mutationFn: () =>
      api.saveWorkoutLogs({
        date: selectedDate,
        splitDay: day.key,
        logs: day.exercises.flatMap((ex) =>
          (inputs[ex.name] ?? []).map((s, i) => ({
            exercise: ex.name,
            setIndex: i,
            weightKg: s.weight ? Number(s.weight) : null,
            reps: s.reps ? Number(s.reps) : null,
          })),
        ),
      }),
    onSuccess: (r) => {
      invalidate();
      if (r.saved === 0) {
        onNotice("أدخل وزنًا أو تكرارات لمجموعة واحدة على الأقل.");
      } else if (day.key === "home") {
        onNotice(`حُفظ التمرين المنزلي الخفيف (${r.saved} مجموعة). لا يُحتسب حصة في الدورة، والتدوير ثابت: التالية ${SPLIT_DAYS[rotationNext]?.label}.`);
      } else if (r.gymClosed) {
        onNotice(`حُفظ تمرين ${day.label} (${r.saved} مجموعة) باختيارك رغم إغلاق الجيم، لكنه لا يُحتسب حصة ولا يتقدم التدوير بسببه.`);
      } else {
        onNotice(`حُفظ تمرين ${day.label} (${r.saved} مجموعة) وصار اليوم يوم تمرين بهدف سعراته.`);
      }
    },
    onError: () => onNotice("تعذّر حفظ التمرين."),
  });
  const deleteBurn = useMutation({
    mutationFn: (id: number) => api.deleteBurn({ id }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر حذف السجل."),
  });
  const habits = workout.data?.habits;
  const saveHabits = useMutation({
    mutationFn: (next: { creatine: boolean; whey: boolean; steps: number | null; sleepHours: number | null }) =>
      api.saveHabits({ date: selectedDate, ...next }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر حفظ العادات."),
  });

  // تعبئة المدخلات من السجل المحفوظ عند تغيّر اليوم أو البيانات
  const logsKey = useMemo(
    () => JSON.stringify(workout.data?.logs ?? []) + activeKey + day.exercises.map((e) => `${e.name}:${e.sets}`).join("|"),
    [workout.data?.logs, activeKey],
  );
  useEffect(() => {
    const next: Record<string, SetInput[]> = {};
    for (const ex of day.exercises) {
      next[ex.name] = Array.from({ length: ex.sets }, (_, i) => {
        const log = (workout.data?.logs ?? []).find(
          (l) => l.exercise === ex.name && l.setIndex === i,
        );
        return {
          weight: log?.weightKg != null ? String(log.weightKg) : "",
          reps: log?.reps != null ? String(log.reps) : "",
        };
      });
    }
    setInputs(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logsKey]);

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); }, []);

  const startTimer = (sec: number) => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setTimerSec(sec);
    timerRef.current = window.setInterval(() => {
      setTimerSec((cur) => {
        if (cur == null || cur <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          try {
            const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (AudioCtor) {
              const ctxAudio = new AudioCtor();
              [0, 0.25, 0.5].forEach((delay) => {
                const osc = ctxAudio.createOscillator();
                const gain = ctxAudio.createGain();
                osc.frequency.value = 880;
                gain.gain.value = 0.15;
                osc.connect(gain).connect(ctxAudio.destination);
                osc.start(ctxAudio.currentTime + delay);
                osc.stop(ctxAudio.currentTime + delay + 0.18);
              });
            }
          } catch { /* التنبيه البصري والاهتزاز يكفيان إن تعذّر الصوت */ }
          return 0;
        }
        return cur - 1;
      });
    }, 1000);
  };
  const stopTimer = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setTimerSec(null);
  };

  const lastMeasurement = workout.data?.lastMeasurementDate;
  const measurementDue = !lastMeasurement ||
    (new Date(`${selectedDate}T00:00:00`).getTime() - new Date(`${lastMeasurement}T00:00:00`).getTime()) >= 7 * 86400000;

  const selectedExercise = day.exercises.find((ex) => ex.name === selectedExerciseName) ?? null;
  const exerciseDone = (ex: Exercise) =>
    (inputs[ex.name] ?? []).some((s) => s.weight.trim() !== "" || s.reps.trim() !== "") ||
    (workout.data?.burns ?? []).some((b) => b.exercise === ex.name);
  const doneCount = day.exercises.filter(exerciseDone).length;
  const todayKey = dateKeyOf(new Date());
  const weekStart = shiftKey(selectedDate, -weekday);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const key = shiftKey(weekStart, i);
    const logged = (workout.data?.weekSessions ?? []).find((w) => w.date === key)?.splitDay ?? null;
    return {
      key, weekday: i, dayNum: Number(key.slice(8)),
      closed: gymClosedWeekday != null && i === gymClosedWeekday,
      logged, isToday: key === todayKey, isSelected: key === selectedDate,
    };
  });
  const countedThisWeek = (workout.data?.weekSessions ?? []).filter((w) =>
    ["push", "pull", "legs"].includes(w.splitDay)
    && (gymClosedWeekday == null || new Date(`${w.date}T00:00:00`).getDay() !== gymClosedWeekday)).length;
  // الحجم الحي: وزن × تكرارات من المدخلات الحالية قبل الحفظ
  const liveVolumeOf = (name: string) =>
    (inputs[name] ?? []).reduce((sum, s) => sum + setVolume(s.weight ? Number(s.weight) : null, s.reps ? Number(s.reps) : null), 0);
  const sessionVolume = day.exercises.reduce((sum, ex) => sum + liveVolumeOf(ex.name), 0);
  const weekEnd = shiftKey(weekStart, 6);
  const muscleOf = (name: string) =>
    day.exercises.find((e) => e.name === name)?.muscle
    ?? Object.values(SPLIT_DAYS).flatMap((d) => d.exercises).find((e) => e.name === name)?.muscle
    ?? (workout.data?.plans ?? []).flatMap((p) => p.exercises).find((e) => e.name === name)?.muscle
    ?? "أخرى";
  const weekSavedLogs = historyLogs.filter((l) =>
    l.date >= weekStart && l.date <= weekEnd && (activeKey === "rest" || l.date !== selectedDate));
  const weekVolume = weekSavedLogs.reduce((sum, l) => sum + setVolume(l.weightKg, l.reps), 0)
    + (activeKey === "rest" ? 0 : sessionVolume);
  const muscleVolumes = (() => {
    const map = new Map<string, number>();
    for (const l of weekSavedLogs) {
      const m = muscleOf(l.exercise);
      map.set(m, (map.get(m) ?? 0) + setVolume(l.weightKg, l.reps));
    }
    if (activeKey !== "rest") {
      for (const ex of day.exercises) {
        const v = liveVolumeOf(ex.name);
        if (v > 0) map.set(ex.muscle, (map.get(ex.muscle) ?? 0) + v);
      }
    }
    return [...map.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  })();
  const lastSessionOf = (name: string) => {
    const past = sessionsFor(historyLogs, name).filter((s) => s.date < selectedDate);
    return past[past.length - 1] ?? null;
  };
  const selectDate = (key: string) => {
    setSelectedDate(key);
    setSelectedKey(null);
    setSelectedExerciseName(null);
    setBurnExercise(null);
    setDoneSets({});
    setManageOpen(false);
  };
  // المستخدم يختار حصة أي يوم بنفسه؛ «راحة» خيار لا قفل.
  const chooseSession = (key: string) => {
    setSelectedKey(key);
    setSelectedExerciseName(null);
    setBurnExercise(null);
    if (key === "rest") {
      chooseDayKind.mutate("rest");
      onNotice(`اخترت الراحة يوم ${WEEKDAY_LABELS[weekday]} بنفسك — وتقدر تغيّر رأيك وتتمرن في أي وقت، الحصة غير مقفلة.`);
    } else if (key !== "home") {
      chooseDayKind.mutate("training");
      if (gymClosedToday) {
        onNotice(`اخترت حصة ${SPLIT_DAYS[key]?.label} رغم إغلاق الجيم؛ مفتوحة لك، ولن تُحتسب في الدورة ولن يتقدم التدوير بسببها.`);
      }
    }
  };
  const chooseExercise = (ex: Exercise) => {
    setSelectedExerciseName(ex.name);
    window.setTimeout(() => {
      exerciseDetailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  return (
    <div className="pt-4">
      <h2 className="text-lg font-bold">تمريني — Push · Pull · Legs</h2>
      <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
        اختر أي يوم من الأسبوع، واختر حصته بنفسك: دفع أو سحب أو أرجل أو منزلي خفيف أو راحة.
        التدوير مستمر بالتتابع ولا يرتبط بيوم أسبوع ثابت، و«راحة» اقتراح وخيار لا قفل.
      </p>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-sm font-bold">هدف حصص الأسبوع (توزيعها بيدك)</span>
        <div className="flex gap-1" role="group" aria-label="هدف عدد الحصص أسبوعيًا">
          {([3, 4, 5] as const).map((n) => (
            <button key={n} type="button" aria-pressed={splitDays === n}
              aria-label={`هدف ${n} حصص أسبوعيًا`}
              onClick={() => setSplit.mutate(n)}
              className={`rounded-full px-3 py-1.5 text-sm font-bold ${splitDays === n ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-[var(--dim)]">
        حصص محتسبة هذا الأسبوع: {countedThisWeek} من هدف {splitDays} — في أي أيام تختارها أنت.
      </p>

      <div className="mt-3 flex items-center gap-1">
        <button type="button" aria-label="الأسبوع السابق" onClick={() => selectDate(shiftKey(selectedDate, -7))}
          className="flex h-10 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface)]">
          <ChevronRight size={18} />
        </button>
        <div className="grid flex-1 grid-cols-7 gap-1 text-center text-xs" aria-label="أيام الأسبوع — كلها قابلة للاختيار والتمرين">
          {weekDays.map((d) => (
            <button key={d.key} type="button" onClick={() => selectDate(d.key)}
              aria-pressed={d.isSelected}
              aria-label={`${WEEKDAY_LABELS[d.weekday]} ${d.dayNum}${d.isToday ? " (اليوم)" : ""}${d.closed ? ": إجازة والجيم مقفل" : ""}${d.logged ? `: مسجلة حصة ${SPLIT_DAYS[d.logged]?.label ?? d.logged}` : ": اختر حصته بنفسك"}`}
              className={`rounded-xl px-0.5 py-2 ${d.isSelected ? "bg-[var(--accent)] font-bold text-[var(--on-accent)]" : d.closed ? "bg-[var(--accent-soft)] text-[var(--warn)]" : "bg-[var(--surface)]"} ${d.isToday && !d.isSelected ? "ring-2 ring-[var(--accent)]" : ""}`}>
              <span className="block whitespace-nowrap text-[10px] font-semibold leading-4">{WEEKDAY_SHORT[d.weekday]}</span>
              <span className="block text-sm font-bold leading-5">{d.dayNum}</span>
              <span className="block whitespace-nowrap text-[10px] leading-4 opacity-90">
                {d.closed ? "مقفل" : d.logged ? SPLIT_DAYS[d.logged]?.label.split(" ")[0] : d.isToday ? "اليوم" : "اختر"}
              </span>
            </button>
          ))}
        </div>
        <button type="button" aria-label="الأسبوع التالي" onClick={() => selectDate(shiftKey(selectedDate, 7))}
          className="flex h-10 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface)]">
          <ChevronLeft size={18} />
        </button>
      </div>

      <p className="mt-2 text-center text-sm leading-6 text-[var(--dim)]" role="status">
        {gymClosedToday
          ? `${WEEKDAY_LABELS[weekday]} ${Number(selectedDate.slice(8))}: إجازة والجيم مقفل — لا تُحتسب حصته ولا يتقدم التدوير، وحصة ${SPLIT_DAYS[rotationNext]?.label} تبقى هي التالية. اختر منزليًا خفيفًا أو راحة أو تمرينًا كاملًا إن توفر مكان آخر.`
          : loggedSplit
            ? `${WEEKDAY_LABELS[weekday]}: مسجلة حصة ${SPLIT_DAYS[loggedSplit]?.label} — وتقدر تبدّلها لأي حصة أخرى من الأسفل.`
            : `${WEEKDAY_LABELS[weekday]} ${Number(selectedDate.slice(8))}: لا حصة مفروضة عليك. التالية في الدورة ${SPLIT_DAYS[rotationNext]?.label} كاقتراح، واختر أنت حصة هذا اليوم أو راحته.`}
      </p>

      <div className="mt-3" role="group" aria-label={`اختيار حصة يوم ${WEEKDAY_LABELS[weekday]}`}>
        <span className="text-sm font-bold">حصة {WEEKDAY_LABELS[weekday]} باختيارك:</span>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(["push", "pull", "legs", "home", "rest"] as const).map((key) => (
            <button key={key} type="button" aria-pressed={activeKey === key}
              aria-label={key === "rest" ? `اختيار الراحة يوم ${WEEKDAY_LABELS[weekday]}` : `اختيار حصة ${SPLIT_DAYS[key]?.label} يوم ${WEEKDAY_LABELS[weekday]}`}
              onClick={() => chooseSession(key)}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-sm font-bold ${activeKey === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
              {key === "home" ? <Home size={15} /> : key === "rest" ? <Moon size={15} /> : <Dumbbell size={15} />}
              {key === "rest" ? "راحة (اختياري)" : SPLIT_DAYS[key]?.label.split(" ")[0] === "تمرين" ? "منزلي خفيف" : SPLIT_DAYS[key]?.label}
              {key === rotationNext && (
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${activeKey === key ? "bg-black/25" : "bg-[var(--accent-soft)] text-[var(--accent)]"}`}>
                  التالية في الدورة
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <SportActivityCard date={selectedDate} workout={workout.data} onNotice={onNotice} invalidate={invalidate} />

      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3 shadow-sm" aria-label="يوم إغلاق الجيم أو الإجازة">
        <h3 className="flex items-center gap-2 text-sm font-bold">
          <Lock size={16} className="text-[var(--accent)]" /> يوم إغلاق الجيم / إجازة
        </h3>
        <p className="mt-1 text-xs leading-5 text-[var(--dim)]">
          الجمعة افتراضيًا وقابل للتغيير. يُعلَّم في الجدول، ولا تُحتسب حصته، ولا يتقدم التدوير بسببه —
          ويبقى اليوم نفسه قابلًا للاختيار: منزلي خفيف أو راحة أو تمرين كامل إن توفر مكان آخر.
        </p>
        <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="اختيار يوم إغلاق الجيم">
          {WEEKDAY_LABELS.map((label, i) => (
            <button key={label} type="button" aria-pressed={gymClosedWeekday === i}
              aria-label={`جعل ${label} يوم إغلاق الجيم`}
              onClick={() => setGymClosed.mutate(i)}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${gymClosedWeekday === i ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
          <button type="button" aria-pressed={gymClosedWeekday == null}
            aria-label="لا يوجد يوم إغلاق للجيم"
            onClick={() => setGymClosed.mutate(null)}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${gymClosedWeekday == null ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
            لا يوجد
          </button>
        </div>
      </section>

      {activeKey === "rest" ? (
        <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-5 text-center shadow-sm" aria-label="راحة باختيارك">
          <Moon size={32} className="mx-auto text-[var(--accent)]" />
          <h3 className="mt-2 font-bold">راحة باختيارك</h3>
          <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-[var(--dim)]">
            هذا قرارك أنت، لا فرض من التطبيق ولا من المدرب. حصة {SPLIT_DAYS[rotationNext]?.label} تبقى
            هي التالية في الدورة متى أردت، وتقدر تغيّر رأيك الآن وتختار أي حصة لهذا اليوم.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button"
              onClick={() => chooseSession(rotationNext)}
              className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-3 font-bold text-[var(--on-accent)]">
              <Dumbbell size={16} /> أتمرن رغم اقتراح الراحة
            </button>
            <button type="button"
              onClick={() => chooseSession("home")}
              className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface2)] px-3 py-3 font-bold">
              <Home size={16} /> تمرين منزلي خفيف
            </button>
          </div>
        </section>
      ) : (
      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label={day.label}>
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-bold"><Dumbbell size={18} className="text-[var(--accent)]" /> {day.label}</h3>
          <span className="text-sm text-[var(--dim)]">{day.muscles}</span>
        </div>
        <p className="mt-2 text-sm text-[var(--dim)]">
          {day.key === "home"
            ? "خيار خفيف بوزن الجسم ليوم إغلاق الجيم أو أي يوم تختاره؛ لا يُحتسب حصة في الدورة ولا يقدّم التدوير. اختر ما يناسبك من القائمة واترك الباقي، فلا شيء مفروض."
            : "إحماء 5–10 دقائق + مجموعة إحماء خفيفة. التمبو: نزول ببطء 2–3 ثوانٍ بمدى حركي كامل. الراحة 90 ثانية للتمارين الكبيرة و60 للعزل. زد الوزن حين تكمل أعلى التكرارات في كل المجموعات، واختم بـ15 دقيقة مشي مائل."}
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center" aria-label="حجم التمرين الحي">
          <div className="rounded-xl bg-[var(--surface2)] p-3">
            <span className="block text-xs text-[var(--dim)]">حجم الحصة الحي</span>
            <b className="text-lg">{fmtVol(sessionVolume)} كجم</b>
            <span className="block text-[10px] text-[var(--dim)]">وزن × تكرارات</span>
          </div>
          <div className="rounded-xl bg-[var(--surface2)] p-3">
            <span className="block text-xs text-[var(--dim)]">حجم الأسبوع</span>
            <b className="text-lg">{fmtVol(weekVolume)} كجم</b>
            <span className="block text-[10px] text-[var(--dim)]">الأحد–السبت</span>
          </div>
          <div className="rounded-xl bg-[var(--surface2)] p-3">
            <span className="block text-xs text-[var(--dim)]">مجموعات منجزة</span>
            <b className="text-lg">{Object.values(doneSets).filter(Boolean).length}</b>
            <span className="block text-[10px] text-[var(--dim)]">بمؤقت راحة تلقائي</span>
          </div>
        </div>
        {muscleVolumes.length > 0 && (
          <div className="mt-3" aria-label="الحجم الأسبوعي لكل مجموعة عضلية">
            <h4 className="text-sm font-bold">الحجم الأسبوعي لكل عضلة (كجم)</h4>
            <ul className="mt-2 space-y-1.5">
              {muscleVolumes.map(([muscle, vol]) => (
                <li key={muscle} className="flex items-center gap-2 text-sm">
                  <span className="w-28 shrink-0 truncate">{muscle}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]">
                    <span className="block h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.max(4, (vol / (muscleVolumes[0]?.[1] ?? 1)) * 100)}%` }} />
                  </span>
                  <b className="w-16 shrink-0 text-left">{fmtVol(vol)}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {day.key === "push" && (
            <button type="button" onClick={swapPressPriority} disabled={savePlan.isPending}
              aria-label="تبديل أولوية البداية بين البريس المستوي والبريس العالي"
              className="flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3.5 py-2.5 text-sm font-bold text-[var(--accent)] disabled:opacity-50">
              <ArrowLeftRight size={15} /> بدّل أولوية البريس: {(/صدر عال/.test(day.exercises.find((e) => /صدر (مستو|عال)/.test(e.name))?.name ?? "") ? "العالي أولًا الآن" : "المستوي أولًا الآن")}
            </button>
          )}
          <button type="button" aria-expanded={manageOpen} onClick={() => setManageOpen(!manageOpen)}
            className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-2.5 text-sm font-bold">
            <Settings2 size={15} /> تخصيص التمارين: إضافة وحذف وترتيب
          </button>
        </div>
        {manageOpen && (
          <div className="mt-3 rounded-xl bg-[var(--surface2)] p-3" aria-label={`تخصيص تمارين ${day.label}`}>
            <ul className="space-y-1.5">
              {day.exercises.map((ex, i) => (
                <li key={ex.name} className="flex items-center gap-1.5 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate">{i + 1}. {ex.name}</b>
                    <span className="block text-xs text-[var(--dim)]">{ex.muscle} · {ex.sets}×{ex.reps}</span>
                  </span>
                  <button type="button" aria-label={`رفع ${ex.name} في الترتيب`} disabled={i === 0 || savePlan.isPending}
                    onClick={() => moveExercise(i, -1)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] disabled:opacity-40"><ArrowUp size={15} /></button>
                  <button type="button" aria-label={`إنزال ${ex.name} في الترتيب`} disabled={i === day.exercises.length - 1 || savePlan.isPending}
                    onClick={() => moveExercise(i, 1)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] disabled:opacity-40"><ArrowDown size={15} /></button>
                  <button type="button" aria-label={`حذف ${ex.name} من القائمة`} disabled={savePlan.isPending}
                    onClick={() => removeExercise(ex.name)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)] text-[var(--danger)]"><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            <form className="mt-3 grid grid-cols-2 gap-2" onSubmit={(e) => { e.preventDefault(); addExercise(); }}>
              <label className="text-sm"><span className="mb-1 block text-[var(--dim)]">اسم تمرين جديد</span>
                <input aria-label="اسم التمرين الجديد" value={newEx.name} maxLength={80}
                  onChange={(e) => setNewEx({ ...newEx, name: e.target.value })} placeholder="مثال: سحب أرضي بالبار"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5" /></label>
              <label className="text-sm"><span className="mb-1 block text-[var(--dim)]">العضلة</span>
                <input aria-label="عضلة التمرين الجديد" value={newEx.muscle} maxLength={60}
                  onChange={(e) => setNewEx({ ...newEx, muscle: e.target.value })} placeholder="مثال: ظهر"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5" /></label>
              <label className="text-sm"><span className="mb-1 block text-[var(--dim)]">المجموعات</span>
                <input aria-label="مجموعات التمرين الجديد" type="number" min={1} max={10} value={newEx.sets}
                  onChange={(e) => setNewEx({ ...newEx, sets: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-center" /></label>
              <label className="text-sm"><span className="mb-1 block text-[var(--dim)]">التكرارات</span>
                <input aria-label="تكرارات التمرين الجديد" value={newEx.reps} maxLength={30}
                  onChange={(e) => setNewEx({ ...newEx, reps: e.target.value })} placeholder="10-12"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-center" /></label>
              <button type="submit" disabled={savePlan.isPending}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                <Plus size={16} /> أضف التمرين
              </button>
              <button type="button" disabled={savePlan.isPending}
                onClick={() => savePlan.mutate((SPLIT_DAYS[day.key] ?? day).exercises)}
                className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface)] py-3 font-bold disabled:opacity-50">
                <RotateCcw size={15} /> استعد القائمة الافتراضية
              </button>
            </form>
          </div>
        )}
        <div className="mt-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h4 className="font-bold">قائمة تمارين {day.label.split(" ")[0]} المصوّرة</h4>
              <p className="mt-1 text-sm text-[var(--dim)]">اختر التمرين اللي تبغاه، ثم سجّل أوزان كل مجموعة وتكراراتها.</p>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-bold text-[var(--accent)]">
              {doneCount} من {day.exercises.length} مسجّل
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label={`قائمة مصورة بتمارين ${day.label}`}>
            {day.exercises.map((ex) => {
              const done = exerciseDone(ex);
              const selected = selectedExerciseName === ex.name;
              return (
                <button key={ex.name} type="button" aria-pressed={selected}
                  aria-label={`اختيار تمرين ${ex.name} لتسجيل الأوزان والتكرارات${done ? " — مسجل" : ""}`}
                  onClick={() => chooseExercise(ex)}
                  className={`overflow-hidden rounded-2xl bg-[var(--surface2)] text-right shadow-sm transition ${selected ? "ring-4 ring-[var(--accent)]" : "ring-1 ring-[var(--border)]"}`}>
                  <span className="relative block">
                    <img src={exerciseImage(ex.name)} alt={`صورة جهاز ${ex.name}`} className="h-28 w-full object-cover sm:h-32" />
                    {done && (
                      <span className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-[var(--accent)] px-2 py-1 text-xs font-bold text-[var(--on-accent)] shadow">
                        <Check size={13} /> مسجّل
                      </span>
                    )}
                    {selected && (
                      <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2 py-1 text-xs font-bold text-white">المختار الآن</span>
                    )}
                  </span>
                  <span className="block p-3">
                    <span className="block font-bold leading-6">{ex.name}</span>
                    <span className="mt-0.5 block text-xs text-[var(--dim)]" dir="ltr">{ex.english}</span>
                    <span className="mt-2 flex items-center justify-between gap-2 text-xs font-semibold">
                      <span>{ex.sets} مجموعات × {ex.reps}</span>
                      <span className="text-[var(--dim)]">{ex.muscle}</span>
                    </span>
                    {ex.optional && <span className="mt-1 block text-xs text-[var(--warn)]">اختياري</span>}
                    {liveVolumeOf(ex.name) > 0 && (
                      <span className="mt-1.5 block text-xs font-bold">حجم اليوم: {fmtVol(liveVolumeOf(ex.name))} كجم</span>
                    )}
                    {liveVolumeOf(ex.name) > 0 && lastSessionOf(ex.name) && (
                      <span className="mt-1 block"><DeltaBadge current={liveVolumeOf(ex.name)} previous={lastSessionOf(ex.name)!.volume} label="تدرّجك" /></span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedExercise ? (
          <div ref={exerciseDetailRef} className="mt-5 scroll-mt-4 overflow-hidden rounded-2xl bg-[var(--surface2)] ring-2 ring-[var(--accent)]">
            <button type="button" aria-label={`مشاهدة الطريقة الصحيحة لتمرين ${selectedExercise.name}`}
              onClick={() => setGuideExercise(selectedExercise)}
              className="relative block w-full text-right">
              <img src={exerciseImage(selectedExercise.name)} alt={`رسم توضيحي لتمرين ${selectedExercise.name}`}
                className="h-48 w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/55 px-3 py-2 text-white">
                <span className="font-bold">{selectedExercise.name}
                  <span className="block text-xs font-normal opacity-80" dir="ltr">{selectedExercise.english}</span>
                </span>
                <span className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-xs font-bold"><Play size={13} /> الطريقة الصحيحة</span>
              </span>
            </button>
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold">سجّل أوزان {selectedExercise.name} وتكراراته</h4>
                  <p className="mt-1 text-sm text-[var(--dim)]">{selectedExercise.muscle}{selectedExercise.optional ? " · اختياري" : ""}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-[var(--dim)]">{selectedExercise.sets}×{selectedExercise.reps}{selectedExercise.restSec > 0 ? ` · راحة ${selectedExercise.restSec}ث` : ""}</span>
              </div>
              <button type="button" aria-label={`اختيار ${selectedExercise.name} لحساب السعرات المحروقة`}
                aria-expanded={burnExercise === selectedExercise.name}
                onClick={() => setBurnExercise(burnExercise === selectedExercise.name ? null : selectedExercise.name)}
                className="mt-3 flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-2 text-sm font-bold text-[var(--accent)]">
                <Flame size={15} /> احسب المحروق
              </button>
              {burnExercise === selectedExercise.name && (
                <BurnForm date={selectedDate} splitDay={day.key} exercise={selectedExercise}
                  bodyWeightKg={workout.data?.bodyWeightKg ?? null}
                  onNotice={onNotice} invalidate={invalidate} />
              )}
              {selectedExercise.tip && <p className="mt-2 text-xs text-[var(--dim)]">{selectedExercise.tip}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="مدة مؤقت الراحة التلقائي بعد إنهاء المجموعة">
                <span className="text-sm font-bold">راحة تلقائية بعد إنهاء المجموعة:</span>
                {[60, 90, 120].map((sec) => {
                  const effective = restChoice ?? (selectedExercise.restSec || 90);
                  return (
                    <button key={sec} type="button" aria-pressed={effective === sec}
                      aria-label={`مؤقت راحة ${sec} ثانية`}
                      onClick={() => setRestChoice(sec)}
                      className={`rounded-full px-3 py-2 text-sm font-bold ${effective === sec ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                      {sec}ث
                    </button>
                  );
                })}
                <span className="text-xs text-[var(--dim)]">اضغط ✓ عند إنهاء المجموعة فيبدأ العدّ مع تنبيه صوتي وبصري واهتزاز.</span>
              </div>
              <div className="mt-3 space-y-2">
                {(inputs[selectedExercise.name] ?? []).map((s, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span className="w-16 shrink-0 font-semibold text-[var(--dim)]">مجموعة {i + 1}</span>
                    <input aria-label={`${selectedExercise.name} مجموعة ${i + 1} الوزن بالكيلو`} type="number" inputMode="decimal"
                      placeholder="الوزن كجم" value={s.weight}
                      onChange={(e) => setInputs((cur) => ({
                        ...cur,
                        [selectedExercise.name]: (cur[selectedExercise.name] ?? []).map((v, j) => j === i ? { ...v, weight: e.target.value } : v),
                      }))}
                      className="min-w-0 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-2.5 text-center font-semibold" />
                    <input aria-label={`${selectedExercise.name} مجموعة ${i + 1} التكرارات`} type="number" inputMode="numeric"
                      placeholder="التكرارات" value={s.reps}
                      onChange={(e) => setInputs((cur) => ({
                        ...cur,
                        [selectedExercise.name]: (cur[selectedExercise.name] ?? []).map((v, j) => j === i ? { ...v, reps: e.target.value } : v),
                      }))}
                      className="min-w-0 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-2.5 text-center font-semibold" />
                    <button type="button"
                      aria-pressed={doneSets[`${selectedExercise.name}:${i}`] ?? false}
                      aria-label={doneSets[`${selectedExercise.name}:${i}`]
                        ? `إلغاء إنجاز مجموعة ${i + 1} من ${selectedExercise.name}`
                        : `إنهاء مجموعة ${i + 1} من ${selectedExercise.name} وبدء مؤقت الراحة`}
                      onClick={() => {
                        const key = `${selectedExercise.name}:${i}`;
                        const nowDone = !(doneSets[key] ?? false);
                        setDoneSets((cur) => ({ ...cur, [key]: nowDone }));
                        if (nowDone) startTimer(restChoice ?? (selectedExercise.restSec || 90));
                      }}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${doneSets[`${selectedExercise.name}:${i}`] ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)] ring-1 ring-[var(--border)]"}`}>
                      <Check size={17} />
                    </button>
                    <button type="button" aria-label={`مؤقت راحة ${restChoice ?? (selectedExercise.restSec || 90)} ثانية بعد ${selectedExercise.name}`}
                      onClick={() => startTimer(restChoice ?? (selectedExercise.restSec || 90))}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Timer size={17} />
                    </button>
                  </div>
                ))}
              </div>
              <ExerciseStats exercise={selectedExercise} logs={historyLogs}
                currentVolume={liveVolumeOf(selectedExercise.name)} selectedDate={selectedDate} />
              <p className="mt-3 text-xs leading-5 text-[var(--dim)]">تقدر تنتقل لتمرين ثانٍ من القائمة المصوّرة دون أن تضيع الأرقام اللي كتبتها، ثم احفظ الحصة مرة واحدة.</p>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface2)] p-5 text-center">
            <Dumbbell size={28} className="mx-auto text-[var(--accent)]" />
            <p className="mt-2 font-bold">اختر تمرينًا من القائمة المصوّرة</p>
            <p className="mt-1 text-sm text-[var(--dim)]">بيفتح لك تسجيل الوزن والتكرارات لكل مجموعة، مع مؤقت الراحة وحساب المحروق.</p>
          </div>
        )}
        <button type="button" disabled={saveLogs.isPending} onClick={() => saveLogs.mutate()}
          className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
          {day.key === "home" ? "احفظ التمرين المنزلي الخفيف" : "احفظ تمرين اليوم"}
        </button>
        <p className="mt-3 text-xs leading-5 text-[var(--dim)]">
          أسبوع تخفيف كل 6–8 أسابيع: نصف الأوزان أو نصف المجموعات. ألم حاد في مفصل = أوقف التمرين واستبدله،
          والألم العضلي الطبيعي شيء آخر. كارديو خفيف 20–30 دقيقة بعد التمرين أو في أيام الراحة إن اخترتها.
        </p>
      </section>
      )}

      {guideExercise && (
        <ExerciseGuide exercise={guideExercise} onClose={() => setGuideExercise(null)} />
      )}

      {timerSec != null && (
        <div className={`fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md items-center justify-between rounded-full px-5 py-3 shadow-lg ${timerSec === 0 ? "animate-pulse bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--text)] text-[var(--bg)]"}`} role="status">
          <span className="flex items-center gap-2 font-bold"><Timer size={18} /> الراحة: {timerSec} ثانية{timerSec === 0 ? " — انتهت، المجموعة التالية!" : ""}</span>
          <button type="button" aria-label="إيقاف المؤقت" onClick={stopTimer} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
            <Square size={14} />
          </button>
        </div>
      )}

      {(workout.data?.burns.length ?? 0) > 0 && (
        <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="سعرات محروقة اليوم">
          <h3 className="flex items-center gap-2 font-bold">
            <Flame size={18} className="text-[var(--accent)]" />
            المحروق من الأجهزة اليوم: {fmt((workout.data?.burns ?? []).reduce((sum, b) => sum + b.burnedKcal, 0))} سعرة تقديريًا
          </h3>
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {(workout.data?.burns ?? []).map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2 text-sm">
                <span>{b.exercise}
                  <span className="block text-xs text-[var(--dim)]">{b.loadKg}كجم · {b.sets}×{b.reps} · {b.durationMin} دقيقة</span>
                </span>
                <span className="flex items-center gap-1">
                  <b>{fmt(b.burnedKcal)}</b>
                  <button type="button" aria-label={`حذف محروق ${b.exercise}`} onClick={() => deleteBurn.mutate(b.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--danger)]"><Trash2 size={15} /></button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <StrengthAnalytics logs={historyLogs} plans={workout.data?.plans ?? []} onNotice={onNotice} invalidate={invalidate} />

      <WatchSection date={selectedDate} workout={workout.data} onNotice={onNotice} invalidate={invalidate} />

      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="عادات اليوم">
        <h3 className="font-bold">عادات اليوم</h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={habits?.creatine ?? false}
            onClick={() => habits && saveHabits.mutate({ ...habits, creatine: !habits.creatine })}
            className={`flex items-center justify-center gap-2 rounded-full py-3 font-semibold ${habits?.creatine ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
            {habits?.creatine && <Check size={16} />} كرياتين 5غ
          </button>
          <button type="button" aria-pressed={habits?.whey ?? false}
            onClick={() => habits && saveHabits.mutate({ ...habits, whey: !habits.whey })}
            className={`flex items-center justify-center gap-2 rounded-full py-3 font-semibold ${habits?.whey ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
            {habits?.whey && <Check size={16} />} سكوب واي
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="text-sm">
            <span className="mb-1 block text-[var(--dim)]">خطوات المشي (هدف 8,000)</span>
            <input {...FIELDS.saveHabits.steps} aria-label="خطوات المشي اليوم"
              defaultValue={habits?.steps ?? ""} key={`steps-${habits?.steps ?? ""}`}
              onBlur={(e) => habits && saveHabits.mutate({ ...habits, steps: e.target.value ? Number(e.target.value) : null })}
              placeholder="8000"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-center" />
          </label>
          <label className="text-sm">
            <span className="mb-1 flex items-center gap-1 text-[var(--dim)]"><Moon size={14} /> نوم الليلة الماضية (ساعات)</span>
            <input {...FIELDS.saveHabits.sleepHours} aria-label="ساعات النوم" step="0.5"
              defaultValue={habits?.sleepHours ?? ""} key={`sleep-${habits?.sleepHours ?? ""}`}
              onBlur={(e) => habits && saveHabits.mutate({ ...habits, sleepHours: e.target.value ? Number(e.target.value) : null })}
              placeholder="7.5"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-center" />
          </label>
        </div>
        {measurementDue && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-sm">
            <Play size={14} className="rotate-180 text-[var(--accent)]" />
            حان قياس الوزن والخصر الأسبوعي — سجّله من تبويب التقدم صباحًا قبل الأكل.
          </p>
        )}
      </section>
    </div>
  );
}

function BurnForm({ date, splitDay, exercise, bodyWeightKg, onNotice, invalidate }: {
  date: string;
  splitDay: string;
  exercise: Exercise;
  bodyWeightKg: number | null;
  onNotice: (m: string) => void;
  invalidate: () => void;
}) {
  const [loadKg, setLoadKg] = useState("");
  const [reps, setReps] = useState("10");
  const [sets, setSets] = useState(String(exercise.sets));
  const [durationMin, setDurationMin] = useState(String(exercise.sets * 3));
  const [intensity, setIntensity] = useState<"light" | "moderate" | "vigorous">("moderate");
  const [error, setError] = useState("");
  const met = { light: 3, moderate: 4.5, vigorous: 6 }[intensity];
  const estimate = Math.round(met * (bodyWeightKg ?? 70) * ((Number(durationMin) || 0) / 60));
  const save = useMutation({
    mutationFn: () => api.logExerciseBurn({
      date, splitDay, exercise: exercise.name,
      loadKg: Number(loadKg) || 0, reps: Number(reps), sets: Number(sets),
      durationMin: Number(durationMin), intensity,
    }),
    onSuccess: (r) => {
      invalidate();
      onNotice(`سُجّل ${exercise.name}: نحو ${fmt(r.burnedKcal)} سعرة محروقة تقديريًا.`);
    },
    onError: () => setError("تعذّر الحفظ — تحقق من القيم."),
  });
  const field = (label: string, value: string, set: (v: string) => void, fieldProps: object) => (
    <label className="text-sm">
      <span className="mb-1 block text-[var(--dim)]">{label}</span>
      <input {...fieldProps} aria-label={`${exercise.name} ${label}`} value={value}
        onChange={(e) => set(e.target.value)}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-center font-semibold" />
    </label>
  );
  return (
    <form className="mb-3 rounded-xl bg-[var(--accent-soft)] p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reps || !sets || !durationMin) { setError("أدخل التكرارات والمجموعات والمدة."); return; }
        setError("");
        save.mutate();
      }}>
      <div className="grid grid-cols-4 gap-2">
        {field("الوزن (كجم)", loadKg, setLoadKg, FIELDS.logExerciseBurn.loadKg)}
        {field("تكرارات", reps, setReps, FIELDS.logExerciseBurn.reps)}
        {field("مجموعات", sets, setSets, FIELDS.logExerciseBurn.sets)}
        {field("المدة (د)", durationMin, setDurationMin, FIELDS.logExerciseBurn.durationMin)}
      </div>
      <div className="mt-2 flex gap-1" role="group" aria-label="شدة التمرين">
        {([["light", "خفيفة"], ["moderate", "متوسطة"], ["vigorous", "شديدة"]] as const).map(([v, label]) => (
          <button key={v} type="button" aria-pressed={intensity === v} onClick={() => setIntensity(v)}
            className={`flex-1 rounded-full py-2 text-sm font-semibold ${intensity === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-center text-sm">
        المحروق تقديريًا <b className="text-lg">{fmt(estimate)} سعرة</b>
        <span className="block text-xs text-[var(--dim)]">
          بمعادلة MET ({met}) × وزن جسمك {bodyWeightKg ?? 70}كجم × المدة — تقدير لا رقم قطعي
          {bodyWeightKg == null && " (أكمل ملفك في «هدفي» لوزن أدق)"}
        </span>
      </p>
      {error && <p role="alert" className="mt-1 text-sm text-[var(--danger)]">{error}</p>}
      <button type="submit" disabled={save.isPending}
        className="mt-2 w-full rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
        سجّل المحروق
      </button>
    </form>
  );
}

type WorkoutData = Awaited<ReturnType<typeof api.getWorkout>>;

// بطاقة نشاط اليوم / رياضة: كرة قدم وجري وسباحة وغيرها خارج الحديد.
// المحروق بـMET مرجعي خاص بكل نشاط وشدة × وزن جسم المستخدم (الخادم هو
// المرجع عند الحفظ؛ الجدول هنا لمعاينة التقدير قبل الحفظ فقط).
type SportKey = "football" | "running" | "swimming" | "cycling" | "walking" | "other";
type SportIntensity = "light" | "moderate" | "vigorous";
const SPORT_OPTIONS: { key: SportKey; label: string; icon: LucideIcon; met: Record<SportIntensity, number> }[] = [
  { key: "football", label: "كرة قدم", icon: Volleyball, met: { light: 5, moderate: 7, vigorous: 10 } },
  { key: "running", label: "جري", icon: Zap, met: { light: 6, moderate: 9.8, vigorous: 11.5 } },
  { key: "swimming", label: "سباحة", icon: Waves, met: { light: 5.8, moderate: 8.3, vigorous: 9.8 } },
  { key: "cycling", label: "دراجة", icon: Bike, met: { light: 4, moderate: 6.8, vigorous: 10 } },
  { key: "walking", label: "مشي", icon: Footprints, met: { light: 2.8, moderate: 3.5, vigorous: 4.3 } },
  { key: "other", label: "أخرى بالاسم", icon: Sparkles, met: { light: 3, moderate: 5, vigorous: 7 } },
];
const INTENSITY_LABELS: Record<SportIntensity, string> = {
  light: "خفيفة", moderate: "متوسطة", vigorous: "شديدة",
};

function SportActivityCard({ date, workout, onNotice, invalidate }: {
  date: string;
  workout: WorkoutData | undefined;
  onNotice: (m: string) => void;
  invalidate: () => void;
}) {
  const queryClient = useQueryClient();
  const [activity, setActivity] = useState<SportKey>("football");
  const [customName, setCustomName] = useState("");
  const [duration, setDuration] = useState("60");
  const [intensity, setIntensity] = useState<SportIntensity>("moderate");
  const [error, setError] = useState("");
  const option = SPORT_OPTIONS.find((o) => o.key === activity) ?? SPORT_OPTIONS[0]!;
  const met = option.met[intensity];
  const bodyWeightKg = workout?.bodyWeightKg ?? null;
  const durationMin = Number(duration) || 0;
  const estimate = Math.round(met * (bodyWeightKg ?? 70) * (durationMin / 60));
  const activities = workout?.sportActivities ?? [];
  const sportBurned = activities.reduce((sum, a) => sum + a.burnedKcal, 0);
  const watchImport = workout?.watchImport ?? null;
  const burnSource = workout?.burnSource ?? "auto";
  const manualCounted = burnSource === "devices" || !watchImport;
  const dateLabel = new Date(`${date}T00:00:00`).toLocaleDateString("ar", {
    weekday: "long", day: "numeric", month: "long",
  });
  const refreshAll = () => {
    invalidate();
    void queryClient.invalidateQueries({ queryKey: ["coach"] });
    void queryClient.invalidateQueries({ queryKey: ["progress"] });
  };
  const save = useMutation({
    mutationFn: () => api.logSportActivity({
      date, activity,
      customName: activity === "other" ? customName.trim() : null,
      durationMin, intensity,
    }),
    onSuccess: (r) => {
      refreshAll();
      if (r.watchConflict && !r.countedInBurn) {
        onNotice(`سُجّل ${r.name} (${fmt(durationMin)} دقيقة ≈ ${fmt(r.burnedKcal)} سعرة) وصار اليوم يوم تمرين. تنبيه ازدواج: عندك استيراد ساعة اليوم ويشمل هذا النشاط، فالمحروق المحتسب في الصافي من الساعة وحدها ولا يُضاف فوقها.`);
      } else {
        onNotice(`سُجّل ${r.name}: نحو ${fmt(r.burnedKcal)} سعرة محروقة، وصار اليوم يوم تمرين. لا يُحتسب حصة حديد ولا يقدّم التدوير.`);
      }
    },
    onError: () => setError("تعذّر الحفظ — تحقق من المدة والاسم."),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteSportActivity({ id }),
    onSuccess: () => { refreshAll(); onNotice("حُذف النشاط الرياضي من سجل اليوم."); },
    onError: () => onNotice("تعذّر حذف النشاط."),
  });

  return (
    <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="نشاط اليوم رياضة">
      <h3 className="flex items-center gap-2 font-bold">
        <Volleyball size={18} className="text-[var(--accent)]" /> نشاط اليوم / رياضة
      </h3>
      <p className="mt-1 text-sm leading-6 text-[var(--dim)]">
        لعبت كرة قدم أو جريت أو سبحت؟ سجّلها هنا بمدتها وشدتها ويُحسب محروقها في يومك،
        ويصير اليوم يوم تمرين — دون احتسابها حصة حديد أو تقديم التدوير أو دخولها حجم العضلات وPR.
      </p>
      <form className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (activity === "other" && !customName.trim()) { setError("اكتب اسم النشاط الآخر أولًا."); return; }
          if (durationMin < 1) { setError("أدخل مدة النشاط بالدقائق."); return; }
          setError("");
          save.mutate();
        }}>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="اختيار النشاط الرياضي">
          {SPORT_OPTIONS.map((o) => {
            const Icon = o.icon;
            const selected = activity === o.key;
            return (
              <button key={o.key} type="button" aria-pressed={selected}
                aria-label={`نشاط ${o.label}`}
                onClick={() => setActivity(o.key)}
                className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-sm font-bold ${selected ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                <Icon size={20} aria-hidden />
                {o.label}
              </button>
            );
          })}
        </div>
        {activity === "other" && (
          <label className="mt-3 block text-sm">
            <span className="mb-1 block text-[var(--dim)]">اسم النشاط</span>
            <input {...FIELDS.logSportActivity.customName} aria-label="اسم النشاط الآخر"
              value={customName} onChange={(e) => setCustomName(e.target.value)}
              placeholder="مثال: تنس، كرة سلة، باديل…"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5" />
          </label>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="text-sm">
            <span className="mb-1 block text-[var(--dim)]">المدة (دقيقة)</span>
            <input {...FIELDS.logSportActivity.durationMin} aria-label="مدة النشاط بالدقائق"
              value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="60"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-center text-lg font-bold" />
          </label>
          <div className="text-sm">
            <span className="mb-1 block text-[var(--dim)]">مدد سريعة</span>
            <div className="flex gap-1" role="group" aria-label="مدد سريعة بالدقائق">
              {[30, 45, 60, 90].map((m) => (
                <button key={m} type="button" aria-pressed={durationMin === m}
                  aria-label={`مدة ${m} دقيقة`}
                  onClick={() => setDuration(String(m))}
                  className={`flex-1 rounded-full py-2.5 text-sm font-bold ${durationMin === m ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-3 flex gap-1" role="group" aria-label="شدة النشاط">
          {(Object.keys(INTENSITY_LABELS) as SportIntensity[]).map((v) => (
            <button key={v} type="button" aria-pressed={intensity === v}
              aria-label={`شدة ${INTENSITY_LABELS[v]}`}
              onClick={() => setIntensity(v)}
              className={`flex-1 rounded-full py-2.5 text-sm font-bold ${intensity === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {INTENSITY_LABELS[v]}
            </button>
          ))}
        </div>
        <p className="mt-3 rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-center text-sm">
          المحروق تقديريًا <b className="text-lg">{fmt(estimate)} سعرة</b>
          <span className="block text-xs text-[var(--dim)]">
            MET مرجعي {met} لـ{option.label} بشدة {INTENSITY_LABELS[intensity]} × وزن جسمك {bodyWeightKg ?? 70}كجم × {fmt(durationMin)} دقيقة — تقدير لا رقم قطعي
            {bodyWeightKg == null && " (أكمل ملفك في «هدفي» لوزن أدق)"}
          </span>
        </p>
        {watchImport && !manualCounted && (
          <p className="mt-2 flex gap-2 rounded-xl bg-[var(--surface2)] px-3 py-2 text-xs leading-5 text-[var(--warn)]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            عندك استيراد ساعة لهذا اليوم ({fmt(watchImport.activeKcal)} سعرة نشاط) ويشمل رياضتك،
            فالمحروق المحتسب في صافي اليوم من مصدر واحد فقط — الساعة — ولا يُضاف محروق النشاط فوقها منعًا للازدواج.
            سجل النشاط يبقى محفوظًا بتاريخه.
          </p>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
        <button type="submit" disabled={save.isPending}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
          <Flame size={16} /> سجّل النشاط الرياضي
        </button>
      </form>

      {activities.length > 0 && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <h4 className="text-sm font-bold">
            سجل نشاط {dateLabel}: {fmt(sportBurned)} سعرة محروقة
            <span className="block text-xs font-normal text-[var(--dim)]">
              {manualCounted
                ? "داخلة في محروق اليوم وصافي اليوم في تبويب «اليوم»."
                : "محفوظة في السجل، والمحتسب في الصافي من الساعة وحدها منعًا للازدواج."}
            </span>
          </h4>
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {activities.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <b>{a.name}</b>
                  <span className="block text-xs text-[var(--dim)]">
                    {fmt(a.durationMin)} دقيقة · شدة {INTENSITY_LABELS[a.intensity as SportIntensity] ?? a.intensity} · MET {a.met}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <b>{fmt(a.burnedKcal)} سعرة</b>
                  <button type="button" aria-label={`حذف نشاط ${a.name}`} onClick={() => remove.mutate(a.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--danger)]"><Trash2 size={15} /></button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function WatchSection({ date, workout, onNotice, invalidate }: {
  date: string;
  workout: WorkoutData | undefined;
  onNotice: (m: string) => void;
  invalidate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<"huawei" | "galaxy" | "apple" | "other">("huawei");
  const [activeKcal, setActiveKcal] = useState("");
  const [steps, setSteps] = useState("");
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api.saveWatchImport({
      date, source, activeKcal: Number(activeKcal),
      steps: steps ? Number(steps) : null,
    }),
    onSuccess: () => { invalidate(); setOpen(false); onNotice("حُفظت سعرات الساعة لليوم."); },
    onError: () => setError("تعذّر الحفظ — تحقق من الرقم."),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteWatchImport({ id }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر الحذف."),
  });
  const setSourcePref = useMutation({
    mutationFn: (burnSource: "auto" | "watch" | "devices") => api.setBurnSource({ burnSource }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر تغيير المصدر."),
  });
  const imported = workout?.watchImport;
  const sourceLabel = imported?.source === "huawei" ? "Huawei Watch / Huawei Health"
    : imported?.source === "galaxy" ? "Galaxy Watch / Samsung Health"
    : imported?.source === "apple" ? "Apple Watch / Apple Health" : "ساعة ذكية";
  const deviceBurned = (workout?.burns ?? []).reduce((sum, b) => sum + b.burnedKcal, 0)
    + (workout?.sportActivities ?? []).reduce((sum, a) => sum + a.burnedKcal, 0);

  return (
    <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="الساعة الذكية">
      <h3 className="flex items-center gap-2 font-bold"><Watch size={18} className="text-[var(--accent)]" /> الساعة الذكية</h3>
      {imported ? (
        <div className="mt-2 flex items-center justify-between text-sm">
          <span>
            {sourceLabel} · {date}
            <span className="block text-[var(--dim)]">
              سعرات نشاط {fmt(imported.activeKcal)}{imported.steps != null && ` · ${fmt(imported.steps)} خطوة`}
            </span>
          </span>
          <button type="button" aria-label="حذف استيراد الساعة" onClick={() => remove.mutate(imported.id)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--danger)]"><Trash2 size={15} /></button>
        </div>
      ) : (
        <p className="mt-1 text-sm text-[var(--dim)]">لا استيراد ساعة لهذا اليوم بعد.</p>
      )}
      <button type="button" onClick={() => setOpen((o) => !o)}
        className="mt-3 w-full rounded-full bg-[var(--surface2)] py-3 font-bold">
        استيراد من الساعة
      </button>
      {open && (
        <form className="mt-3 space-y-3 rounded-xl bg-[var(--surface2)] p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!activeKcal) { setError("أدخل سعرات النشاط من ساعتك."); return; }
            setError("");
            save.mutate();
          }}>
          <p className="text-xs leading-5 text-[var(--dim)]">
            لا مزامنة مباشرة من Huawei Health إلى Health Connect رسميًا، ولا اتصال مباشر بالساعة داخل التطبيق حاليًا.
            الطريق العملي: Huawei Health ← تطبيق Health Sync ← Health Connect، ثم انسخ «سعرات النشاط» لليوم من Huawei Health هنا يدويًا.
          </p>
          <div className="flex gap-1" role="group" aria-label="مصدر الساعة">
            {([["huawei", "Huawei"], ["galaxy", "Galaxy"], ["apple", "Apple"], ["other", "أخرى"]] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={source === v} onClick={() => setSource(v)}
                className={`flex-1 rounded-full py-2 text-sm font-semibold ${source === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">
              <span className="mb-1 block text-[var(--dim)]">سعرات النشاط اليوم</span>
              <input {...FIELDS.saveWatchImport.activeKcal} aria-label="سعرات النشاط من الساعة"
                value={activeKcal} onChange={(e) => setActiveKcal(e.target.value)} placeholder="450"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-center font-semibold" />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-[var(--dim)]">الخطوات (اختياري)</span>
              <input {...FIELDS.saveWatchImport.steps} aria-label="خطوات الساعة"
                value={steps} onChange={(e) => setSteps(e.target.value)} placeholder="8000"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-center font-semibold" />
            </label>
          </div>
          {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
          <button type="submit" disabled={save.isPending}
            className="w-full rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            احفظ استيراد اليوم
          </button>
        </form>
      )}
      <div className="mt-3">
        <span className="text-sm text-[var(--dim)]">مصدر المحروق المعتمد (لمنع الازدواج):</span>
        <div className="mt-1 flex gap-1" role="group" aria-label="مصدر السعرات المحروقة">
          {([["auto", "تلقائي"], ["watch", "الساعة"], ["devices", "الأجهزة والرياضة"]] as const).map(([v, label]) => (
            <button key={v} type="button" aria-pressed={workout?.burnSource === v}
              onClick={() => setSourcePref.mutate(v)}
              className={`flex-1 rounded-full py-2 text-sm font-semibold ${workout?.burnSource === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
              {label}
            </button>
          ))}
        </div>
        {imported && deviceBurned > 0 && (
          <p className="mt-2 text-xs text-[var(--warn)]">
            عندك محروق ساعة ({fmt(imported.activeKcal)}) ومحروق أجهزة ورياضة ({fmt(deviceBurned)}) — يُحتسب مصدر واحد فقط في الصافي، لا مجموعهما، لأن سعرات نشاط الساعة تشمل رياضتك وتمرينك.
          </p>
        )}
      </div>
    </section>
  );
}
