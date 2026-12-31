import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  Plus, Minus, ChevronRight, ChevronLeft, Search, X, Trash2, Droplets,
  Dumbbell, Home, TreePine, Moon, Copy, Pencil, Check, CalendarDays, ListChecks, Ruler,
  TrendingUp, Target, Sparkles, type LucideIcon,
} from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { ProgramsTab, WorkoutTab } from "./tabs";
import { BodyTab } from "./Body";
import { CoachTab } from "./Coach";
import { SPLIT_DAYS } from "./workout";

const FIELDS = actionFields<typeof Actions>();

type Day = ApiResponse<typeof api, "getDay">;
type Entry = Day["entries"][number];
type Food = ApiResponse<typeof api, "getCatalog">["foods"][number];
type Meal = Entry["meal"];
type Tab = "today" | "workout" | "programs" | "body" | "coach" | "progress" | "goal";

const MEALS: { key: Meal; label: string; share: number }[] = [
  { key: "breakfast", label: "الفطور", share: 0.25 },
  { key: "lunch", label: "الغداء", share: 0.3 },
  { key: "snack", label: "سناك", share: 0.1 },
  { key: "dinner", label: "العشاء", share: 0.35 },
];

const QUICK = ["صدر دجاج مشوي", "أرز أبيض مطبوخ", "بيض مسلوق", "واي بروتين", "فول مدمس", "زبدة فول سوداني", "تمر", "شاورما دجاج"];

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
function totals(entries: Entry[]) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const e of entries) {
    const f = e.grams / 100;
    t.kcal += e.kcal100 * f;
    t.protein += e.protein100 * f;
    t.carbs += e.carbs100 * f;
    t.fat += e.fat100 * f;
    t.fiber += e.fiber100 * f;
  }
  return t;
}

export function App() {
  const queryClient = useQueryClient();
  const todayKey = dateKey(new Date());
  const [date, setDate] = useState(todayKey);
  const [tab, setTab] = useState<Tab>("today");
  const [workoutFocus, setWorkoutFocus] = useState<{ key: string; nonce: number } | null>(null);
  const [addMeal, setAddMeal] = useState<Meal | null>(null);
  const [presetFood, setPresetFood] = useState<Food | null>(null);
  const [notice, setNotice] = useState("");

  const day = useQuery({ queryKey: ["day", date], queryFn: () => api.getDay({ date }) });
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => api.getCatalog({}) });
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["day"] });
    void queryClient.invalidateQueries({ queryKey: ["progress"] });
    void queryClient.invalidateQueries({ queryKey: ["catalog"] });
  };
  const onError = () => setNotice("تعذّر الحفظ، حاول مرة أخرى.");

  const setKind = useMutation({
    mutationFn: (kind: "training" | "rest") => api.setDayKind({ date, kind }),
    onSuccess: invalidate, onError,
  });
  const addWater = useMutation({
    mutationFn: (ml: number) => api.addWater({ date, ml }),
    onSuccess: invalidate, onError,
  });
  const undoWater = useMutation({
    mutationFn: () => api.undoWater({ date }),
    onSuccess: invalidate, onError,
  });
  const deleteEntry = useMutation({
    mutationFn: (id: number) => api.deleteEntry({ id }),
    onSuccess: invalidate, onError,
  });
  const updateGrams = useMutation({
    mutationFn: (v: { id: number; grams: number }) => api.updateEntryGrams(v),
    onSuccess: invalidate, onError,
  });
  const copyPrev = useMutation({
    mutationFn: () => api.copyPreviousDay({ from: shiftDate(date, -1), to: date }),
    onSuccess: (r) => {
      invalidate();
      setNotice(r.copied > 0 ? `نُسخت ${r.copied} أصناف من أمس.` : "لا شيء مسجل أمس لنسخه.");
    },
    onError,
  });

  const data = day.data;
  const t = useMemo(() => totals(data?.entries ?? []), [data]);
  const settings = data?.settings;
  const kind = data?.kind ?? "training";
  const calorieGoal = settings ? (kind === "training" ? settings.trainingCalories : settings.restCalories) : 2200;
  const proteinGoal = settings?.proteinG ?? 165;
  const fatGoal = settings?.fatG ?? 60;
  const fiberGoal = settings?.fiberG ?? 30;
  const carbsGoal = Math.max(0, Math.round((calorieGoal - proteinGoal * 4 - fatGoal * 9) / 4));
  const remaining = calorieGoal - t.kcal;
  // لا أرقام سعرات أو أهداف قبل إدخال الطول والوزن والعمر والجنس والنشاط والهدف
  const profileComplete = !!(
    settings?.age && settings?.heightCm && settings?.weightKg
    && settings?.sex && settings?.activity && settings?.goal
  );
  const isToday = date === todayKey;
  const dateLabel = new Date(`${date}T00:00:00`).toLocaleDateString("ar", {
    weekday: "long", day: "numeric", month: "long",
  });

  const openWorkout = (key: string) => {
    setWorkoutFocus((cur) => ({ key, nonce: (cur?.nonce ?? 0) + 1 }));
    setTab("workout");
  };
  const openAdd = (meal: Meal, food?: Food) => {
    setPresetFood(food ?? null);
    setAddMeal(meal);
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 pt-safe backdrop-blur">
        <nav className="mx-auto grid max-w-2xl grid-cols-7 gap-1 px-2 py-2" aria-label="التنقل">
          <TopTab active={tab === "today"} label="اليوم" icon={CalendarDays} onClick={() => setTab("today")} />
          <TopTab active={tab === "workout"} label="تمريني" icon={Dumbbell} onClick={() => setTab("workout")} />
          <TopTab active={tab === "programs"} label="البرامج" icon={ListChecks} onClick={() => setTab("programs")} />
          <TopTab active={tab === "body"} label="قياسات الجسم" icon={Ruler} onClick={() => setTab("body")} />
          <TopTab active={tab === "coach"} label="المدرب الذكي" icon={Sparkles} onClick={() => setTab("coach")} />
          <TopTab active={tab === "progress"} label="التقدم" icon={TrendingUp} onClick={() => setTab("progress")} />
          <TopTab active={tab === "goal"} label="هدفي" icon={Target} onClick={() => setTab("goal")} />
        </nav>
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-28">
        {tab === "today" && (
          <>
            <header className="flex items-center justify-between py-4">
              <button type="button" aria-label="اليوم السابق" onClick={() => setDate(shiftDate(date, -1))}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm">
                <ChevronRight size={20} />
              </button>
              <div className="text-center">
                <div className="text-lg font-bold">{isToday ? "اليوم" : dateLabel}</div>
                {isToday && <div className="text-xs text-[var(--dim)]">{dateLabel}</div>}
              </div>
              <button type="button" aria-label="اليوم التالي" disabled={date >= todayKey}
                onClick={() => setDate(shiftDate(date, 1))}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm disabled:opacity-30">
                <ChevronLeft size={20} />
              </button>
            </header>

            <div className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-[var(--surface2)] p-1" role="group" aria-label="نوع اليوم">
              <button type="button" onClick={() => setKind.mutate("training")}
                className={`flex items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold ${kind === "training" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
                <Dumbbell size={16} /> يوم تمرين{profileComplete && settings ? ` · ${fmt(settings.trainingCalories)}` : ""}
              </button>
              <button type="button" onClick={() => setKind.mutate("rest")}
                className={`flex items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold ${kind === "rest" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
                <Moon size={16} /> يوم راحة{profileComplete && settings ? ` · ${fmt(settings.restCalories)}` : ""}
              </button>
            </div>

            {(() => {
              const rotationNext = settings?.rotationNext ?? "push";
              const nextLabel = SPLIT_DAYS[rotationNext]?.label;
              const place = (key: string) => {
                setKind.mutate("training");
                openWorkout(key);
              };
              const places = [
                { key: rotationNext, label: "جيم", icon: Dumbbell, active: true },
                { key: "home", label: "منزل", icon: Home, active: false },
                { key: "outdoor", label: "خارجي", icon: TreePine, active: false },
              ];
              return (
                <section className="mb-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="تمرين اليوم">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 font-bold">
                      <Dumbbell size={18} className="text-[var(--accent)]" /> تمرين اليوم
                    </h2>
                    <span className="text-xs font-semibold text-[var(--dim)]">الجيم · {nextLabel}</span>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="مكان التمرين">
                    {places.map((pl) => (
                      <button key={pl.label} type="button" onClick={() => place(pl.key)}
                        className={`flex items-center justify-center gap-1.5 rounded-full px-2 py-2.5 text-sm font-bold ${pl.active ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>
                        <pl.icon size={15} /> {pl.label}
                      </button>
                    ))}
                    <button type="button"
                      onClick={() => { setKind.mutate("rest"); setNotice("يوم راحة."); }}
                      className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface2)] px-2 py-2.5 text-sm font-bold">
                      <Moon size={15} /> راحة
                    </button>
                  </div>
                </section>
              );
            })()}
            <BodyEntryCard onOpen={() => setTab("body")} />
            {day.isPending && <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>}
            {day.error && <p className="py-10 text-center text-[var(--danger)]">تعذّر تحميل اليوم.</p>}

            {data && (
              <>
                {!profileComplete ? (
                  <CompleteProfileButton onOpen={() => setTab("goal")} />
                ) : (
                <section className="rounded-[var(--radius)] bg-[var(--surface)] p-5 shadow-sm" aria-label="ملخص اليوم">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <div className="text-5xl font-extrabold tracking-tight">{fmt(Math.abs(remaining))}</div>
                      <div className="mt-1 text-sm text-[var(--dim)]">{remaining >= 0 ? "سعرة متبقية اليوم" : "سعرة فوق الهدف"}</div>
                    </div>
                    <Ring value={t.kcal} goal={calorieGoal} remaining={remaining} />
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-3">
                      <MacroBar label="بروتين" value={t.protein} goal={proteinGoal} color="var(--accent)" />
                      <MacroBar label="كارب" value={t.carbs} goal={carbsGoal} color="#e8a33d" />
                      <MacroBar label="دهون" value={t.fat} goal={fatGoal} color="#c96f4a" />
                      <MacroBar label="ألياف" value={t.fiber} goal={fiberGoal} color="#7a9e43" />
                  </div>
                  <p className="mt-4 text-center text-sm text-[var(--dim)]">
                    أكلت <b className="text-[var(--text)]">{fmt(t.kcal)}</b> من {fmt(calorieGoal)} سعرة
                    {remaining < 0 && <span className="text-[var(--warn)]"> · تجاوزت الهدف بـ{fmt(-remaining)}</span>}
                  </p>
                  {(data.burnedKcal > 0 || data.sportBurnedKcal > 0) && (
                    <p className="mt-1 text-center text-sm text-[var(--dim)]">
                      المحروق {fmt(data.burnedKcal)} سعرة · الصافي {fmt(t.kcal - data.burnedKcal)} سعرة
                      {data.sportActivities.length > 0 && (
                        <span className="block text-xs">
                          {data.sportActivities.map((a) => `${a.name} ${fmt(a.durationMin)} دقيقة ≈ ${fmt(a.burnedKcal)}`).join(" · ")}
                        </span>
                      )}
                    </p>
                  )}
                </section>
                )}

                <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="الماء">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 font-bold"><Droplets size={18} className="text-[var(--water)]" /> الماء</div>
                      <div className="text-sm text-[var(--dim)]">{profileComplete && settings ? `${fmt(data.waterMl)} من ${fmt(settings.waterMl)} مل` : `${fmt(data.waterMl)} مل`}</div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" aria-label="التراجع عن آخر ماء" onClick={() => undoWater.mutate()}
                        className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface2)]">
                        <Minus size={18} />
                      </button>
                      <button type="button" onClick={() => addWater.mutate(250)}
                        className="rounded-full bg-[var(--water)] px-4 py-2 font-semibold text-white">+ كوب 250</button>
                      <button type="button" onClick={() => addWater.mutate(500)}
                        className="rounded-full bg-[var(--surface2)] px-4 py-2 font-semibold">+ 500</button>
                    </div>
                  </div>
                  {profileComplete && settings && (
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface2)]">
                      <div className="h-full rounded-full bg-[var(--water)] transition-all"
                        style={{ width: `${Math.min(100, (data.waterMl / settings.waterMl) * 100)}%` }} />
                    </div>
                  )}
                </section>

                <h2 className="mb-2 mt-6 font-bold">إضافة سريعة</h2>
                <div className="flex flex-wrap gap-2">
                  {(catalog.data?.foods ?? []).filter((f) => QUICK.includes(f.name)).map((f) => (
                    <button key={f.name} type="button" onClick={() => openAdd("dinner", f)}
                      className="rounded-full bg-[var(--surface)] px-3 py-2 text-sm shadow-sm">
                      + {f.name}{profileComplete ? ` · ${fmt((f.kcal100 * f.defaultGrams) / 100)} سعرة/${fmt(f.defaultGrams)}غ` : ""}
                    </button>
                  ))}
                </div>

                {data.entries.length === 0 && (
                  <button type="button" onClick={() => copyPrev.mutate()}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] py-3 text-sm font-semibold text-[var(--accent)]">
                    <Copy size={16} /> انسخ وجبات أمس
                  </button>
                )}

                <div className="mt-5 space-y-3">
                  {MEALS.map((meal) => {
                    const items = data.entries.filter((e) => e.meal === meal.key);
                    const mt = totals(items);
                    const mealGoal = Math.round(calorieGoal * meal.share);
                    const mealProtein = Math.round(proteinGoal * meal.share);
                    return (
                      <section key={meal.key} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label={meal.label}>
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-bold">{meal.label}</h3>
                            {mt.kcal > 0 && (
                              <p className="mt-1 text-sm text-[var(--dim)]">
                                {profileComplete
                                  ? `أكلت ${fmt(mt.kcal)} من ${fmt(mealGoal)} سعرة · بروتين ${fmt(mt.protein)} من ${fmt(mealProtein)}غ`
                                  : `أكلت ${fmt(mt.kcal)} سعرة · بروتين ${fmt(mt.protein)}غ`}
                              </p>
                            )}
                          </div>
                          <button type="button" aria-label={`أضف إلى ${meal.label}`} onClick={() => openAdd(meal.key)}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                            <Plus size={20} />
                          </button>
                        </div>
                        {profileComplete && (
                          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--surface2)]">
                            <div className="h-full rounded-full bg-[var(--accent)] transition-all"
                              style={{ width: `${Math.min(100, mealGoal ? (mt.kcal / mealGoal) * 100 : 0)}%` }} />
                          </div>
                        )}
                        {items.length === 0 ? (
                          <p className="mt-3 text-sm text-[var(--dim)]">لا شيء بعد</p>
                        ) : (
                          <ul className="mt-2 divide-y divide-[var(--border)]">
                            {items.map((e) => (
                              <EntryRow key={e.id} entry={e}
                                onDelete={() => deleteEntry.mutate(e.id)}
                                onGrams={(grams) => updateGrams.mutate({ id: e.id, grams })} />
                            ))}
                          </ul>
                        )}
                      </section>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {tab === "workout" && <WorkoutTab key={workoutFocus?.nonce ?? 0} date={date} onNotice={setNotice} initialKey={workoutFocus?.key ?? null} />}
        {tab === "programs" && (profileComplete
          ? <ProgramsTab date={date} kind={kind} onNotice={setNotice} />
          : settings
            ? <div className="pt-4"><CompleteProfileButton onOpen={() => setTab("goal")} /></div>
            : <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>)}
        {tab === "body" && <BodyTab onNotice={setNotice} />}
        {tab === "coach" && (profileComplete
          ? <CoachTab todayKey={todayKey} onNotice={setNotice} onOpenWorkout={openWorkout} />
          : settings
            ? <div className="pt-4"><CompleteProfileButton onOpen={() => setTab("goal")} /></div>
            : <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>)}
        {tab === "progress" && <ProgressTab todayKey={todayKey} onNotice={setNotice} onOpenBody={() => setTab("body")} />}
        {tab === "goal" && settings && (
          <GoalTab key={profileComplete ? `${settings.trainingCalories}/${settings.restCalories}/${settings.proteinG}/${settings.fatG}/${settings.fiberG}/${settings.waterMl}` : "setup"} settings={settings} profileComplete={profileComplete} foods={catalog.data?.foods ?? []} onNotice={setNotice} invalidate={invalidate} />
        )}
        {tab === "goal" && !settings && <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>}

        <AuthorCredit />

        {notice && (
          <div role="status" className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-full bg-[var(--text)] px-4 py-2 text-center text-sm text-[var(--bg)] shadow-lg">
            {notice}
            <button type="button" aria-label="إغلاق التنبيه" onClick={() => setNotice("")} className="mr-2 align-middle"><X size={14} /></button>
          </div>
        )}
      </main>

      {tab !== "body" && (
        <button type="button" aria-label="أضف وجبة" onClick={() => openAdd("dinner")}
          className="fixed bottom-safe-offset-6 left-5 z-30 flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3.5 font-bold text-[var(--on-accent)] shadow-xl">
          <Plus size={20} /> أضف وجبة
        </button>
      )}

      {addMeal && (
        <AddSheet
          date={date}
          initialMeal={addMeal}
          foods={catalog.data?.foods ?? []}
          preset={presetFood}
          onClose={() => { setAddMeal(null); setPresetFood(null); }}
          onDone={(msg) => { invalidate(); setNotice(msg); }}
        />
      )}
    </div>
  );
}


function CompleteProfileButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen}
      className="w-full rounded-[var(--radius)] bg-[var(--accent)] py-4 text-base font-extrabold text-[var(--on-accent)] shadow-sm">
      أكمل بياناتك
    </button>
  );
}

function Ring({ value, goal, remaining }: { value: number; goal: number; remaining: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, goal ? value / goal : 0);
  return (
    <div className="relative h-[92px] w-[92px] shrink-0" role="img" aria-label={`المتبقي ${fmt(Math.max(0, remaining))} سعرة`}>
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
        <circle cx="64" cy="64" r={r} fill="none" stroke="var(--surface2)" strokeWidth="12" />
        <circle cx="64" cy="64" r={r} fill="none" stroke={remaining < 0 ? "var(--warn)" : "var(--accent)"}
          strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-sm font-bold">
        {goal ? Math.round((value / goal) * 100) : 0}%
      </div>
    </div>
  );
}

function MacroBar({ label, value, goal, color }: { label: string; value: number; goal: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-[var(--dim)]">{fmt(value)} / {fmt(goal)}غ</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface2)]">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, goal ? (value / goal) * 100 : 0)}%`, background: color }} />
      </div>
    </div>
  );
}

function EntryRow({ entry, onDelete, onGrams }: { entry: Entry; onDelete: () => void; onGrams: (g: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [grams, setGrams] = useState(String(entry.grams));
  const f = entry.grams / 100;
  return (
    <li className="flex items-center gap-2 py-2">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{entry.name}</div>
        <div className="text-xs text-[var(--dim)]">
          {fmt(entry.grams)}غ · بروتين {fmt(entry.protein100 * f)}غ · ألياف {fmt(entry.fiber100 * f)}غ
        </div>
      </div>
      {editing ? (
        <span className="flex items-center gap-1">
          <input {...FIELDS.updateEntryGrams.grams} aria-label={`وزن ${entry.name} بالغرام`} inputMode="numeric" value={grams}
            onChange={(e) => setGrams(e.target.value)}
            className="w-20 rounded-lg border border-[var(--border)] bg-[var(--surface2)] px-2 py-1 text-center" />
          <button type="button" aria-label="حفظ الوزن" className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
            onClick={() => { const g = Number(grams); if (g >= 1) { onGrams(g); setEditing(false); } }}>
            <Check size={16} />
          </button>
        </span>
      ) : (
        <>
          <span className="font-bold">{fmt(entry.kcal100 * f)}</span>
          <button type="button" aria-label={`تعديل وزن ${entry.name}`} onClick={() => { setGrams(String(entry.grams)); setEditing(true); }}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--dim)]"><Pencil size={15} /></button>
          <button type="button" aria-label={`حذف ${entry.name}`} onClick={onDelete}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--danger)]"><Trash2 size={15} /></button>
        </>
      )}
    </li>
  );
}

function AddSheet({ date, initialMeal, foods, preset, onClose, onDone }: {
  date: string;
  initialMeal: Meal;
  foods: Food[];
  preset: Food | null;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const [meal, setMeal] = useState<Meal>(initialMeal);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Food | null>(preset);
  const [grams, setGrams] = useState(preset ? String(preset.defaultGrams) : "100");
  const [showCustom, setShowCustom] = useState(false);
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: () => {
      if (!selected) throw new Error("اختر طعامًا أولًا");
      return api.addEntry({
        date, meal, name: selected.name, grams: Number(grams),
        kcal100: selected.kcal100, protein100: selected.protein100,
        carbs100: selected.carbs100, fat100: selected.fat100, fiber100: selected.fiber100,
      });
    },
    onSuccess: () => { onDone(`أُضيف ${selected?.name ?? ""} (${grams}غ).`); onClose(); },
    onError: () => setError("تعذّرت الإضافة، تحقق من الوزن وحاول مجددًا."),
  });

  const filtered = foods.filter((f) => f.name.includes(query.trim()));
  const g = Number(grams) || 0;
  const f = g / 100;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/50" role="dialog" aria-modal="true" aria-label="إضافة طعام">
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 pb-safe">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">أضف أكلك</h2>
          <button type="button" aria-label="إغلاق" onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface2)]"><X size={18} /></button>
        </div>

        <div className="mb-4 grid grid-cols-4 gap-1 rounded-full bg-[var(--surface2)] p-1" role="group" aria-label="الوجبة">
          {MEALS.map((m) => (
            <button key={m.key} type="button" onClick={() => setMeal(m.key)}
              className={`rounded-full py-2 text-sm font-semibold ${meal === m.key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>
              {m.label.split(" ")[0]}
            </button>
          ))}
        </div>

        {selected ? (
          <div className="rounded-[var(--radius)] bg-[var(--accent-soft)] p-4">
            <div className="flex items-center justify-between">
              <div className="font-bold">{selected.name}</div>
              <button type="button" onClick={() => setSelected(null)} className="text-sm font-semibold text-[var(--accent)]">غيّر الطعام</button>
            </div>
            {selected.unit && <div className="mt-1 text-xs text-[var(--dim)]">{selected.unit}</div>}
            <div className="mt-4 flex items-center justify-center gap-3">
              <button type="button" aria-label="إنقاص 10 غرامات" onClick={() => setGrams(String(Math.max(1, g - 10)))}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)]"><Minus size={18} /></button>
              <label className="flex items-center gap-2 text-lg font-bold">
                <input {...FIELDS.addEntry.grams} aria-label="الوزن بالغرام" inputMode="numeric" value={grams}
                  onChange={(e) => setGrams(e.target.value)}
                  className="w-24 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-center text-xl" />
                غرام
              </label>
              <button type="button" aria-label="زيادة 10 غرامات" onClick={() => setGrams(String(g + 10))}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)]"><Plus size={18} /></button>
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {[0.5, 1, 1.5, 2].map((mult) => (
                <button key={mult} type="button" onClick={() => setGrams(String(Math.round(selected.defaultGrams * mult)))}
                  className="rounded-full bg-[var(--surface)] px-3 py-1 text-sm">
                  {mult === 1 ? "حصة" : `×${mult}`} · {fmt(selected.defaultGrams * mult)}غ
                </button>
              ))}
            </div>
            <p className="mt-4 text-center text-sm">
              <b className="text-xl">{fmt(selected.kcal100 * f)} سعرة</b>
              {" · "}بروتين {fmt(selected.protein100 * f)}غ
              {" · "}كارب {fmt(selected.carbs100 * f)}غ
              {" · "}دهون {fmt(selected.fat100 * f)}غ
              {" · "}ألياف {fmt(selected.fiber100 * f)}غ
            </p>
            {error && <p role="alert" className="mt-2 text-center text-sm text-[var(--danger)]">{error}</p>}
            <button type="button" disabled={add.isPending || g < 1} onClick={() => add.mutate()}
              className="mt-4 w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
              أضف إلى {MEALS.find((m) => m.key === meal)?.label}
            </button>
          </div>
        ) : (
          <>
            <label className="flex items-center gap-2 rounded-full bg-[var(--surface2)] px-4 py-2">
              <Search size={18} className="text-[var(--dim)]" />
              <input aria-label="ابحث عن طعام" placeholder="ابحث: دجاج، أرز، فول…" value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent outline-none" />
            </label>
            <ul className="mt-3 max-h-[45vh] divide-y divide-[var(--border)] overflow-y-auto">
              {filtered.map((food) => (
                <li key={`${food.customId ?? "c"}-${food.name}`}>
                  <button type="button" className="flex w-full items-center justify-between py-3 text-right"
                    onClick={() => { setSelected(food); setGrams(String(food.defaultGrams)); }}>
                    <span>
                      <span className="font-medium">{food.name}</span>
                      {food.customId != null && <span className="mr-2 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[var(--accent)]">طعامي</span>}
                      <span className="block text-xs text-[var(--dim)]">
                        {food.unit ?? `حصة ${fmt(food.defaultGrams)}غ`} · بروتين {fmt((food.protein100 * food.defaultGrams) / 100)}غ
                      </span>
                    </span>
                    <span className="font-bold">{fmt((food.kcal100 * food.defaultGrams) / 100)} سعرة</span>
                  </button>
                </li>
              ))}
              {filtered.length === 0 && <li className="py-6 text-center text-[var(--dim)]">لا نتائج — أضفه كطعام مخصص بالأسفل</li>}
            </ul>
            <button type="button" onClick={() => setShowCustom((s) => !s)}
              className="mt-3 w-full rounded-full bg-[var(--surface2)] py-3 font-semibold">
              {showCustom ? "إخفاء الطعام المخصص" : "+ طعام مخصص بقيمه لكل 100غ"}
            </button>
            {showCustom && <CustomFoodForm onDone={onDone} />}
          </>
        )}
      </div>
    </div>
  );
}

function CustomFoodForm({ onDone }: { onDone: (msg: string) => void }) {
  const [name, setName] = useState("");
  const [vals, setVals] = useState({ kcal100: "", protein100: "", carbs100: "", fat100: "", fiber100: "", defaultGrams: "100" });
  const [error, setError] = useState("");
  const add = useMutation({
    mutationFn: () => api.addCustomFood({
      name: name.trim(),
      kcal100: Number(vals.kcal100) || 0,
      protein100: Number(vals.protein100) || 0,
      carbs100: Number(vals.carbs100) || 0,
      fat100: Number(vals.fat100) || 0,
      fiber100: Number(vals.fiber100) || 0,
      defaultGrams: Number(vals.defaultGrams) || 100,
    }),
    onSuccess: () => { onDone(`حُفظ «${name.trim()}» في أطعمتك.`); setName(""); },
    onError: () => setError("تعذّر الحفظ، تحقق من القيم."),
  });
  const field = (key: keyof typeof vals, label: string) => (
    <label className="text-sm">
      <span className="mb-1 block text-[var(--dim)]">{label}</span>
      <input aria-label={label} type="number" inputMode="decimal" value={vals[key]}
        onChange={(e) => setVals({ ...vals, [key]: e.target.value })}
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-center" />
    </label>
  );
  return (
    <form className="mt-3 space-y-3 rounded-[var(--radius)] bg-[var(--surface2)] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) { setError("اكتب اسم الطعام أولًا."); return; }
        setError("");
        add.mutate();
      }}>
      <label className="block text-sm">
        <span className="mb-1 block text-[var(--dim)]">اسم الطعام</span>
        <input {...FIELDS.addCustomFood.name} aria-label="اسم الطعام المخصص" value={name} onChange={(e) => setName(e.target.value)}
          placeholder="مثال: مطبق، جريش، مرقوق…"
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2" />
      </label>
      <div className="grid grid-cols-3 gap-2">
        {field("kcal100", "سعرات/100غ")}
        {field("protein100", "بروتين/100غ")}
        {field("carbs100", "كارب/100غ")}
        {field("fat100", "دهون/100غ")}
        {field("fiber100", "ألياف/100غ")}
        {field("defaultGrams", "الحصة (غ)")}
      </div>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      <button type="submit" disabled={add.isPending}
        className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
        احفظ في أطعمتي
      </button>
    </form>
  );
}

function ProgressTab({ todayKey, onNotice, onOpenBody }: { todayKey: string; onNotice: (m: string) => void; onOpenBody: () => void }) {
  const queryClient = useQueryClient();
  const from = shiftDate(todayKey, -13);
  const progress = useQuery({
    queryKey: ["progress", from, todayKey],
    queryFn: () => api.getProgress({ from, to: todayKey }),
  });
  const [weight, setWeight] = useState("");
  const [waist, setWaist] = useState("");
  const [error, setError] = useState("");
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["progress"] });
  const addMeasurement = useMutation({
    mutationFn: () => api.addMeasurement({
      date: todayKey,
      weightKg: weight ? Number(weight) : null,
      waistCm: waist ? Number(waist) : null,
    }),
    onSuccess: () => { invalidate(); setWeight(""); setWaist(""); onNotice("سُجّل القياس."); },
    onError: () => setError("تعذّر حفظ القياس."),
  });
  const deleteMeasurement = useMutation({
    mutationFn: (id: number) => api.deleteMeasurement({ id }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر حذف القياس."),
  });

  const data = progress.data;
  const logged = (data?.days ?? []).filter((d) => d.kcal > 0);
  const avgKcal = logged.length ? logged.reduce((s, d) => s + d.kcal, 0) / logged.length : 0;
  const avgProtein = logged.length ? logged.reduce((s, d) => s + d.protein, 0) / logged.length : 0;
  const ps = data?.settings;
  const profileComplete = !!(ps?.age && ps?.heightCm && ps?.weightKg && ps?.sex && ps?.activity && ps?.goal);
  const goalOf = (kind: "training" | "rest") =>
    kind === "training" ? ps?.trainingCalories ?? 0 : ps?.restCalories ?? 0;
  const maxKcal = Math.max(profileComplete ? goalOf("training") : 0, ...(data?.days ?? []).map((d) => d.kcal), 1);
  const measurements = data?.measurements ?? [];
  const weights = measurements.filter((m) => m.weightKg != null);
  const waists = measurements.filter((m) => m.waistCm != null);

  return (
    <div className="pt-4">
      <h2 className="text-lg font-bold">التقدم</h2>
      <div className="mt-3"><BodyEntryCard onOpen={onOpenBody} /></div>
      {progress.isPending && <p className="py-10 text-center text-[var(--dim)]">جارٍ التحميل…</p>}
      {data && (
        <>
          <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="سعرات آخر 14 يومًا">
            <h3 className="font-bold">آخر 14 يومًا</h3>
            <div className="mt-4 flex h-36 items-end gap-1" dir="ltr">
              {data.days.map((d) => (
                <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-28 w-full items-end rounded bg-[var(--surface2)]">
                    <div className="w-full rounded transition-all"
                      title={`${d.date}: ${fmt(d.kcal)} سعرة`}
                      style={{
                        height: `${Math.min(100, (d.kcal / maxKcal) * 100)}%`,
                        background: d.kcal === 0 ? "transparent" : profileComplete && d.kcal > goalOf(d.kind) ? "var(--warn)" : "var(--accent)",
                      }} />
                  </div>
                  <span className="text-[10px] text-[var(--dim)]">{Number(d.date.slice(8))}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-[var(--dim)]">
              {logged.length === 0
                ? "لا أيام مسجلة بعد — ابدأ من تبويب اليوم."
                : `متوسط ${logged.length} أيام مسجلة: ${fmt(avgKcal)} سعرة · بروتين ${fmt(avgProtein)}غ يوميًا`}
            </p>
          </section>

          <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="الوزن والخصر">
            <h3 className="font-bold">الوزن والخصر</h3>
            <TrendLine label="الوزن (كجم)" points={weights.map((m) => m.weightKg ?? 0)} />
            <TrendLine label="الخصر (سم)" points={waists.map((m) => m.waistCm ?? 0)} />
            <form className="mt-4 grid grid-cols-2 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!weight && !waist) { setError("أدخل الوزن أو الخصر على الأقل."); return; }
                setError("");
                addMeasurement.mutate();
              }}>
              <label className="text-sm">
                <span className="mb-1 block text-[var(--dim)]">الوزن اليوم (كجم)</span>
                <input {...FIELDS.addMeasurement.weightKg} aria-label="الوزن بالكيلوغرام" step="0.1" value={weight}
                  onChange={(e) => setWeight(e.target.value)} placeholder="93.2"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-center" />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-[var(--dim)]">الخصر اليوم (سم)</span>
                <input {...FIELDS.addMeasurement.waistCm} aria-label="محيط الخصر بالسنتيمتر" step="0.5" value={waist}
                  onChange={(e) => setWaist(e.target.value)} placeholder="110"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-center" />
              </label>
              {error && <p role="alert" className="col-span-2 text-sm text-[var(--danger)]">{error}</p>}
              <button type="submit" disabled={addMeasurement.isPending}
                className="col-span-2 rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
                سجّل قياس اليوم
              </button>
            </form>
            {measurements.length > 0 && (
              <ul className="mt-4 divide-y divide-[var(--border)]">
                {[...measurements].reverse().slice(0, 10).map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                    <span>{new Date(`${m.date}T00:00:00`).toLocaleDateString("ar", { day: "numeric", month: "long" })}</span>
                    <span className="text-[var(--dim)]">
                      {m.weightKg != null && `${m.weightKg} كجم`}
                      {m.weightKg != null && m.waistCm != null && " · "}
                      {m.waistCm != null && `خصر ${m.waistCm} سم`}
                    </span>
                    <button type="button" aria-label="حذف القياس" onClick={() => deleteMeasurement.mutate(m.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--danger)]"><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function TrendLine({ label, points }: { label: string; points: number[] }) {
  if (points.length === 0) {
    return <p className="mt-3 text-sm text-[var(--dim)]">{label}: لا قياسات بعد</p>;
  }
  const first = points[0] ?? 0;
  const last = points[points.length - 1] ?? 0;
  const delta = last - first;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const coords = points.map((p, i) => {
    const x = points.length === 1 ? 150 : (i / (points.length - 1)) * 300;
    const y = 44 - ((p - min) / range) * 36;
    return `${x},${y}`;
  }).join(" ");
  return (
    <div className="mt-3">
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-[var(--dim)]">
          الآن {last} {points.length > 1 && (
            <span className={delta < 0 ? "text-[var(--accent)]" : delta > 0 ? "text-[var(--warn)]" : ""}>
              ({delta > 0 ? "+" : ""}{delta.toFixed(1)} منذ أول قياس)
            </span>
          )}
        </span>
      </div>
      <svg viewBox="0 0 300 52" className="mt-1 h-12 w-full" role="img" aria-label={`${label}: ${points.join("، ")}`}>
        <polyline points={coords} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p, i) => {
          const x = points.length === 1 ? 150 : (i / (points.length - 1)) * 300;
          const y = 44 - ((p - min) / range) * 36;
          return <circle key={i} cx={x} cy={y} r="3.5" fill="var(--accent)" />;
        })}
      </svg>
    </div>
  );
}

function GoalTab({ settings, profileComplete, foods, onNotice, invalidate }: {
  settings: Day["settings"];
  profileComplete: boolean;
  foods: Food[];
  onNotice: (m: string) => void;
  invalidate: () => void;
}) {
  const [vals, setVals] = useState({
    trainingCalories: String(settings.trainingCalories),
    restCalories: String(settings.restCalories),
    proteinG: String(settings.proteinG),
    fatG: String(settings.fatG),
    fiberG: String(settings.fiberG),
    waterMl: String(settings.waterMl),
  });
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => api.saveSettings({
      trainingCalories: Number(vals.trainingCalories),
      restCalories: Number(vals.restCalories),
      proteinG: Number(vals.proteinG),
      fatG: Number(vals.fatG),
      fiberG: Number(vals.fiberG),
      waterMl: Number(vals.waterMl),
    }),
    onSuccess: () => { invalidate(); onNotice("حُفظ هدفك."); },
    onError: () => setError("تعذّر الحفظ — تحقق أن القيم ضمن الحدود المعقولة."),
  });
  const deleteFood = useMutation({
    mutationFn: (id: number) => api.deleteCustomFood({ id }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر حذف الطعام."),
  });
  const carbsTraining = Math.max(0, Math.round((Number(vals.trainingCalories) - Number(vals.proteinG) * 4 - Number(vals.fatG) * 9) / 4));
  const carbsRest = Math.max(0, Math.round((Number(vals.restCalories) - Number(vals.proteinG) * 4 - Number(vals.fatG) * 9) / 4));
  const custom = foods.filter((f) => f.customId != null);

  const field = (key: keyof typeof vals, label: string) => (
    <label className="text-sm">
      <span className="mb-1 block text-[var(--dim)]">{label}</span>
      <input aria-label={label} type="number" inputMode="numeric" value={vals[key]}
        onChange={(e) => setVals({ ...vals, [key]: e.target.value })}
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-center text-lg font-semibold" />
    </label>
  );

  if (!profileComplete) {
    return (
      <div className="pt-4">
        <h2 className="text-lg font-bold">هدفي</h2>
        <ProfileForm settings={settings} onNotice={onNotice} invalidate={invalidate} />
      </div>
    );
  }

  return (
    <div className="pt-4">
      <h2 className="text-lg font-bold">هدفي</h2>
      <ProfileForm settings={settings} onNotice={onNotice} invalidate={invalidate} />
      <form className="mt-4 space-y-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
        onSubmit={(e) => { e.preventDefault(); setError(""); save.mutate(); }}>
        <div className="grid grid-cols-2 gap-3">
          {field("trainingCalories", "سعرات يوم التمرين")}
          {field("restCalories", "سعرات يوم الراحة")}
          {field("proteinG", "البروتين (غ)")}
          {field("fatG", "الدهون (غ)")}
          {field("fiberG", "الألياف (غ)")}
          {field("waterMl", "الماء (مل)")}
        </div>
        <p className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-center text-sm">
          الكارب: <b>{fmt(carbsTraining)}غ</b> يوم التمرين · <b>{fmt(carbsRest)}غ</b> يوم الراحة
        </p>
        {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
        <button type="submit" disabled={save.isPending}
          className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
          احفظ الهدف
        </button>
      </form>

      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="أطعمتي المخصصة">
        <h3 className="font-bold">أطعمتي المخصصة</h3>
        {custom.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">لا شيء بعد</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {custom.map((f) => (
              <li key={f.customId} className="flex items-center justify-between py-2 text-sm">
                <span>{f.name} <span className="text-[var(--dim)]">· {fmt(f.kcal100)} سعرة/100غ</span></span>
                <button type="button" aria-label={`حذف ${f.name}`}
                  onClick={() => { if (f.customId != null) deleteFood.mutate(f.customId); }}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--danger)]"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}

function AuthorCredit() {
  return (
    <footer className="mt-10 border-t border-[var(--border)] pt-4 text-center text-sm font-semibold text-[var(--dim)]">
      إعداد: د. عثمان محمد الشقيفي
    </footer>
  );
}

function TopTab({ active, label, icon: Icon, onClick }: {
  active: boolean; label: string; icon: LucideIcon; onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} aria-current={active ? "page" : undefined}
      className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-[11px] font-bold leading-tight ${active ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
      <Icon size={18} aria-hidden />
      {label}
    </button>
  );
}

function BodyEntryCard({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen}
      aria-label="فتح صفحة قياسات الجسم"
      className="mb-4 flex w-full items-center gap-3 rounded-[var(--radius)] bg-[var(--accent)] px-4 py-3.5 text-start text-[var(--on-accent)] shadow-sm">
      <Ruler size={26} aria-hidden className="shrink-0" />
      <span>
        <span className="block text-base font-extrabold">قياسات الجسم</span>
      </span>
    </button>
  );
}

function ProfileForm({ settings, onNotice, invalidate }: {
  settings: Day["settings"];
  onNotice: (m: string) => void;
  invalidate: () => void;
}) {
  const [age, setAge] = useState(settings.age ? String(settings.age) : "");
  const [sex, setSex] = useState<"male" | "female" | null>(
    settings.sex === "female" ? "female" : settings.sex === "male" ? "male" : null,
  );
  const [heightCm, setHeightCm] = useState(settings.heightCm ? String(settings.heightCm) : "");
  const [weightKg, setWeightKg] = useState(settings.weightKg ? String(settings.weightKg) : "");
  const [activity, setActivity] = useState<"sedentary" | "light" | "moderate" | "high" | null>(
    (settings.activity as "sedentary" | "light" | "moderate" | "high" | null) ?? null,
  );
  const [goal, setGoal] = useState<"lose" | "maintain" | "gain" | null>(
    (settings.goal as "lose" | "maintain" | "gain" | null) ?? null,
  );
  const [error, setError] = useState("");
  const save = useMutation({
    mutationFn: () => {
      if (!sex || !activity || !goal) throw new Error("أكمل بياناتك.");
      return api.saveProfile({
        age: Number(age), sex, heightCm: Number(heightCm),
        weightKg: Number(weightKg), activity, goal,
      });
    },
    onSuccess: () => { invalidate(); onNotice("حُسب هدفك."); },
    onError: () => setError("تعذّر الحفظ."),
  });

  const numField = (
    label: string, value: string, set: (v: string) => void,
    field: object, placeholder: string,
  ) => (
    <label className="text-sm">
      <span className="mb-1 block text-[var(--dim)]">{label}</span>
      <input {...field} aria-label={label} value={value} placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-center text-lg font-semibold" />
    </label>
  );
  const choice = <T extends string>(
    label: string, value: T | null, set: (v: T) => void, options: { v: T; label: string }[],
  ) => (
    <div className="text-sm">
      <span className="mb-1 block text-[var(--dim)]">{label}</span>
      <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => set(o.v)}
            className={`rounded-full px-3.5 py-2 font-semibold ${value === o.v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );

  const ageN = Number(age), heightN = Number(heightCm), weightN = Number(weightKg);
  const heightOk = heightN >= 100 && heightN <= 230;
  const weightOk = weightN >= 30 && weightN <= 300;
  const ageOk = ageN >= 10 && ageN <= 100;
  const bmi = heightOk && weightOk ? weightN / ((heightN / 100) ** 2) : null;
  const bmiClass = bmi == null ? null
    : bmi < 18.5 ? { label: "نحافة", color: "var(--warn)" }
    : bmi < 25 ? { label: "طبيعي", color: "var(--good)" }
    : bmi < 30 ? { label: "زيادة وزن", color: "var(--warn)" }
    : bmi < 35 ? { label: "سمنة أولى", color: "var(--danger)" }
    : bmi < 40 ? { label: "سمنة ثانية", color: "var(--danger)" }
    : { label: "سمنة ثالثة", color: "var(--danger)" };
  const healthyRange = heightOk
    ? { low: Math.round(18.5 * ((heightN / 100) ** 2)), high: Math.round(24.9 * ((heightN / 100) ** 2)) }
    : null;
  const maintenance = ageOk && heightOk && weightOk && sex && activity
    ? (10 * weightN + 6.25 * heightN - 5 * ageN + (sex === "male" ? 5 : -161))
      * { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 }[activity]
    : null;
  const goalKcal = maintenance != null && goal
    ? Math.max(1200, Math.round((maintenance + (goal === "lose" ? -500 : goal === "gain" ? 300 : 0)) / 10) * 10)
    : null;
  const resultCell = (label: string, value: string) => (
    <div className="py-1.5">
      <div className="text-[11px] text-[var(--dim)]">{label}</div>
      <div className="whitespace-nowrap text-sm font-extrabold">{value}</div>
    </div>
  );

  return (
    <form className="mt-4 space-y-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!age || !heightCm || !weightKg || !sex || !activity || !goal) { setError("أكمل بياناتك."); return; }
        setError("");
        save.mutate();
      }}>
      <div className="grid grid-cols-3 gap-2">
        {numField("العمر", age, setAge, FIELDS.saveProfile.age, "")}
        {numField("الطول (سم)", heightCm, setHeightCm, FIELDS.saveProfile.heightCm, "")}
        {numField("الوزن (كجم)", weightKg, setWeightKg, FIELDS.saveProfile.weightKg, "")}
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <div className="space-y-4">
          {choice("الجنس", sex, setSex, [
            { v: "male", label: "ذكر" }, { v: "female", label: "أنثى" },
          ])}
          {choice("النشاط اليومي", activity, setActivity, [
            { v: "sedentary", label: "خامل" },
            { v: "light", label: "خفيف" },
            { v: "moderate", label: "متوسط" },
            { v: "high", label: "عالٍ" },
          ])}
          {choice("الهدف", goal, setGoal, [
            { v: "lose", label: "خفض الوزن" },
            { v: "maintain", label: "الثبات" },
            { v: "gain", label: "بناء عضل" },
          ])}
        </div>
        <div className="rounded-2xl bg-[var(--surface2)] p-3" aria-label="نتيجتك" aria-live="polite">
          <div className="text-xs text-[var(--dim)]">مؤشر الكتلة</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <span className="text-3xl font-extrabold leading-none">
              {bmi != null ? bmi.toFixed(1) : "—"}
            </span>
            {bmiClass && (
              <span className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                style={{ color: bmiClass.color, background: "var(--surface)" }}>
                {bmiClass.label}
              </span>
            )}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-2 border-t border-[var(--border)]">
            {resultCell("الثبات", maintenance != null ? fmt(Math.round(maintenance / 10) * 10) : "—")}
            {resultCell("هدفك", goalKcal != null ? fmt(goalKcal) : "—")}
            {resultCell("يوم التمرين", goalKcal != null ? fmt(goalKcal + 200) : "—")}
            {resultCell("الصحي (كجم)", healthyRange ? `${healthyRange.low}–${healthyRange.high}` : "—")}
          </div>
          <div className="text-[11px] text-[var(--dim)]">سعرة / يوم</div>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
      <button type="submit" disabled={save.isPending}
        className="w-full rounded-full bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-50">
        احسب هدفي
      </button>
    </form>
  );
}
