import { useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  AlertTriangle, ChevronDown, Download, FileSpreadsheet, History, TrendingDown,
  TrendingUp, Trophy, Upload,
} from "lucide-react";
import { api } from "./api";
import { SPLIT_DAYS, type Exercise } from "./workout";

export type LogRow = {
  date: string; splitDay: string; exercise: string; setIndex: number;
  weightKg: number | null; reps: number | null;
};
export type PlanRow = {
  splitDay: string;
  exercises: {
    name: string; english: string; muscle: string; sets: number; reps: string;
    restSec: number; tip: string | null; optional: boolean;
  }[];
};

export function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}
export function fmt1(n: number): string {
  return (Math.round(n * 10) / 10).toLocaleString("en-US");
}
// حجم المجموعة = الوزن × التكرارات؛ بلا وزن أو تكرارات لا حجم محسوب
export function setVolume(weight: number | null, reps: number | null): number {
  return weight != null && reps != null ? weight * reps : 0;
}
// تقدير أقصى تكرار واحد بمعادلة Epley
export function epley(weight: number, reps: number): number {
  return reps > 0 ? weight * (1 + reps / 30) : weight;
}

export type ExSession = {
  date: string; volume: number; maxWeight: number; best1rm: number;
  sets: { weightKg: number | null; reps: number | null }[];
};

export function sessionsFor(logs: LogRow[], exercise: string): ExSession[] {
  const byDate = new Map<string, ExSession>();
  for (const l of logs) {
    if (l.exercise !== exercise) continue;
    let s = byDate.get(l.date);
    if (!s) {
      s = { date: l.date, volume: 0, maxWeight: 0, best1rm: 0, sets: [] };
      byDate.set(l.date, s);
    }
    s.sets.push({ weightKg: l.weightKg, reps: l.reps });
    s.volume += setVolume(l.weightKg, l.reps);
    if (l.weightKg != null) {
      s.maxWeight = Math.max(s.maxWeight, l.weightKg);
      if (l.reps != null) s.best1rm = Math.max(s.best1rm, epley(l.weightKg, l.reps));
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

// مقارنة الحجم الحالي بآخر جلسة: زيادة / ثبات (±2٪) / نقصان
export function overloadDelta(current: number, previous: number): { pct: number; kind: "up" | "flat" | "down" } | null {
  if (previous <= 0 || current <= 0) return null;
  const pct = ((current - previous) / previous) * 100;
  return { pct, kind: pct > 2 ? "up" : pct < -2 ? "down" : "flat" };
}

export function DeltaBadge({ current, previous, label }: { current: number; previous: number; label: string }) {
  const d = overloadDelta(current, previous);
  if (!d) return null;
  const color = d.kind === "up" ? "#34d399" : d.kind === "down" ? "var(--danger)" : "var(--dim)";
  const word = d.kind === "up" ? "زيادة" : d.kind === "down" ? "نقصان" : "ثبات";
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2 py-0.5 text-xs font-bold" style={{ color }}>
      {d.kind === "down" ? <TrendingDown size={13} /> : <TrendingUp size={13} />}
      {label}: {word} {d.pct >= 0 ? "+" : ""}{fmt1(d.pct)}٪
    </span>
  );
}

// اقتراح وزن الجلسة القادمة من أداء آخر جلسة فعلي ومدى التكرارات المستهدف
export function nextWeightSuggestion(ex: Exercise, last: ExSession | null): string | null {
  if (!last || last.maxWeight <= 0) return null;
  const nums = ex.reps.match(/\d+/g)?.map(Number) ?? [];
  const low = nums[0] ?? 8;
  const high = nums[1] ?? nums[0] ?? 12;
  const working = last.sets.filter((s) => s.weightKg != null && s.reps != null);
  if (working.length === 0) return null;
  const topWeight = Math.max(...working.map((s) => s.weightKg ?? 0));
  const topSets = working.filter((s) => (s.weightKg ?? 0) >= topWeight - 0.01);
  const minReps = Math.min(...topSets.map((s) => s.reps ?? 0));
  const step = topWeight >= 80 ? 5 : 2.5;
  if (minReps >= high) {
    return `اقتراح الجلسة القادمة: ${fmt1(topWeight + step)} كجم (+${step}) — أكملت ${high} تكرارات أو أكثر بوزن ${fmt1(topWeight)} في كل مجموعات العمل.`;
  }
  if (minReps < low) {
    return `اقتراح الجلسة القادمة: ابقَ على ${fmt1(topWeight)} كجم واهدف ${low} تكرارات على الأقل في كل مجموعة قبل رفع الوزن.`;
  }
  return `اقتراح الجلسة القادمة: ابقَ على ${fmt1(topWeight)} كجم وزد تكرارًا واحدًا في أضعف مجموعة حتى تبلغ ${high} في الكل، ثم ارفع ${step} كجم.`;
}

// ثبات: آخر 3 جلسات بلا تقدم في الحجم ولا في أقصى وزن
export function isPlateau(sessions: ExSession[]): boolean {
  const last3 = sessions.slice(-3);
  if (last3.length < 3) return false;
  const first = last3[0]!;
  const last = last3[2]!;
  return last.volume <= first.volume * 1.02 && last.maxWeight <= first.maxWeight;
}

export function ExerciseStats({ exercise, logs, currentVolume, selectedDate }: {
  exercise: Exercise;
  logs: LogRow[];
  currentVolume: number;
  selectedDate: string;
}) {
  const sessions = useMemo(() => sessionsFor(logs, exercise.name), [logs, exercise.name]);
  const past = sessions.filter((s) => s.date < selectedDate);
  const last = past[past.length - 1] ?? null;
  const prWeight = sessions.reduce((m, s) => Math.max(m, s.maxWeight), 0);
  const pr1rm = sessions.reduce((m, s) => Math.max(m, s.best1rm), 0);
  const suggestion = nextWeightSuggestion(exercise, last);
  const plateau = isPlateau(past);
  const chartData = sessions.map((s) => ({
    date: s.date.slice(5),
    "أقصى وزن": Math.round(s.maxWeight * 10) / 10,
    "1RM تقديري": Math.round(s.best1rm * 10) / 10,
  }));
  if (sessions.length === 0 && currentVolume <= 0) {
    return (
      <p className="mt-3 rounded-xl bg-[var(--surface)] p-3 text-sm text-[var(--dim)]">
        لا جلسات سابقة مسجلة لـ{exercise.name} بعد. سجّل وزن كل مجموعة وتكراراتها واحفظ الحصة،
        وستظهر هنا مقارنتك بآخر جلسة ورقمك القياسي وتقدير 1RM واقتراح وزن الجلسة القادمة.
      </p>
    );
  }
  return (
    <div className="mt-3 rounded-xl bg-[var(--surface)] p-3" aria-label={`تحليل ${exercise.name}`}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">حجم اليوم الحي: {fmt(currentVolume)} كجم</span>
        {last && <DeltaBadge current={currentVolume} previous={last.volume} label={`مقابل آخر جلسة (${last.date})`} />}
        {last && currentVolume <= 0 && (
          <span className="text-xs text-[var(--dim)]">آخر جلسة {last.date}: حجم {fmt(last.volume)} كجم · أقصى وزن {fmt1(last.maxWeight)} كجم</span>
        )}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-[var(--surface2)] p-2">
          <span className="block text-xs text-[var(--dim)]">الرقم القياسي PR</span>
          <b>{prWeight > 0 ? `${fmt1(prWeight)} كجم` : "—"}</b>
        </div>
        <div className="rounded-xl bg-[var(--surface2)] p-2">
          <span className="block text-xs text-[var(--dim)]">1RM تقديري (Epley)</span>
          <b>{pr1rm > 0 ? `${fmt1(pr1rm)} كجم` : "—"}</b>
        </div>
        <div className="rounded-xl bg-[var(--surface2)] p-2">
          <span className="block text-xs text-[var(--dim)]">جلسات مسجلة</span>
          <b>{sessions.length}</b>
        </div>
      </div>
      {suggestion && <p className="mt-2 text-sm leading-6 text-[var(--accent)]">{suggestion}</p>}
      {plateau && (
        <p className="mt-2 flex gap-2 rounded-xl bg-[var(--accent-soft)] p-2.5 text-sm leading-6">
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-[var(--warn)]" />
          <span>
            ثبات ملحوظ: آخر 3 جلسات بلا تقدم في الحجم أو الوزن. لكسره جرّب واحدًا: أسبوع تخفيف بـ90٪ من الوزن،
            أو مجموعة إضافية، أو توقف ثانية عند التمدد، أو قدّم هذا التمرين أول الحصة.
          </span>
        </p>
      )}
      {chartData.length >= 2 && (
        <div className="mt-3">
          <p className="mb-1 text-sm font-bold">تطور أقصى وزن و1RM التقديري (كجم)</p>
          <div dir="ltr">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={chartData} margin={{ top: 5, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fill: "var(--dim)", fontSize: 11 }} />
                <YAxis domain={[0, "auto"]} width={36} tick={{ fill: "var(--dim)", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }}
                  formatter={(v: number) => [`${v} كجم`]}
                />
                <Legend />
                <Line type="monotone" dataKey="أقصى وزن" stroke="#ff6b4a" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="1RM تقديري" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function StrengthAnalytics({ logs, plans, onNotice, invalidate }: {
  logs: LogRow[];
  plans: PlanRow[];
  onNotice: (m: string) => void;
  invalidate: () => void;
}) {
  const [openSession, setOpenSession] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{ logs: LogRow[]; plans: PlanRow[] } | null>(null);
  const [restoreError, setRestoreError] = useState("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const prs = useMemo(() => {
    const names = [...new Set(logs.map((l) => l.exercise))];
    return names
      .map((name) => {
        const sessions = sessionsFor(logs, name);
        const prWeight = Math.max(0, ...sessions.map((s) => s.maxWeight));
        const pr1rm = Math.max(0, ...sessions.map((s) => s.best1rm));
        const prDate = sessions.find((s) => s.maxWeight === prWeight)?.date ?? "";
        return { name, prWeight, pr1rm, prDate, sessions: sessions.length, plateau: isPlateau(sessions) };
      })
      .filter((p) => p.prWeight > 0)
      .sort((a, b) => b.pr1rm - a.pr1rm);
  }, [logs]);

  const historySessions = useMemo(() => {
    const byKey = new Map<string, LogRow[]>();
    for (const l of logs) {
      const key = `${l.date}|${l.splitDay}`;
      byKey.set(key, [...(byKey.get(key) ?? []), l]);
    }
    return [...byKey.entries()]
      .map(([key, rows]) => {
        const [date = "", splitDay = ""] = key.split("|");
        const byExercise = new Map<string, LogRow[]>();
        for (const r of rows) byExercise.set(r.exercise, [...(byExercise.get(r.exercise) ?? []), r]);
        return {
          key, date, splitDay,
          volume: rows.reduce((sum, r) => sum + setVolume(r.weightKg, r.reps), 0),
          exercises: [...byExercise.entries()].map(([name, sets]) => ({
            name,
            sets: sets.sort((a, b) => a.setIndex - b.setIndex),
            volume: sets.reduce((sum, r) => sum + setVolume(r.weightKg, r.reps), 0),
          })),
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [logs]);

  const restore = useMutation({
    mutationFn: (backup: { logs: LogRow[]; plans: PlanRow[] }) =>
      api.importWorkoutBackup({
        logs: backup.logs,
        plans: backup.plans
          .filter((p) => ["push", "pull", "legs", "home"].includes(p.splitDay))
          .map((p) => ({
            splitDay: p.splitDay as "push" | "pull" | "legs" | "home",
            exercises: p.exercises,
          })),
      }),
    onSuccess: (r) => {
      invalidate();
      setPendingRestore(null);
      onNotice(`استُعيدت النسخة الاحتياطية: ${r.restoredLogs} مجموعة و${r.restoredPlans} قائمة تمارين مخصصة.`);
    },
    onError: () => setRestoreError("تعذّرت الاستعادة — تحقق أن الملف نسخة احتياطية من هذا التطبيق."),
  });

  const exportCsv = () => {
    const header = "التاريخ,الحصة,التمرين,المجموعة,الوزن كجم,التكرارات,الحجم كجم,1RM تقديري كجم";
    const lines = logs.map((l) => [
      l.date,
      SPLIT_DAYS[l.splitDay]?.label ?? l.splitDay,
      `"${l.exercise.replaceAll('"', '""')}"`,
      l.setIndex + 1,
      l.weightKg ?? "",
      l.reps ?? "",
      setVolume(l.weightKg, l.reps) || "",
      l.weightKg != null && l.reps != null ? fmt1(epley(l.weightKg, l.reps)) : "",
    ].join(","));
    download("workout-log.csv", `﻿${header}\n${lines.join("\n")}`, "text/csv;charset=utf-8");
    onNotice(`صُدّر سجل التمرين CSV (${logs.length} مجموعة).`);
  };

  const exportJson = () => {
    download(
      "workout-backup.json",
      JSON.stringify({ app: "calorie-tracker", version: 1, exportedAt: new Date().toISOString(), logs, plans }, null, 2),
      "application/json",
    );
    onNotice("نُزّلت نسخة احتياطية JSON بسجل التمرين وقوائمك المخصصة.");
  };

  const readRestoreFile = async (file: File) => {
    setRestoreError("");
    try {
      const parsed = JSON.parse(await file.text()) as { logs?: LogRow[]; plans?: PlanRow[] };
      if (!Array.isArray(parsed.logs)) throw new Error("bad");
      setPendingRestore({ logs: parsed.logs, plans: Array.isArray(parsed.plans) ? parsed.plans : [] });
    } catch {
      setPendingRestore(null);
      setRestoreError("الملف غير صالح — اختر نسخة JSON نزّلتها من هذا التطبيق.");
    }
  };

  return (
    <>
      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="الأرقام القياسية">
        <h3 className="flex items-center gap-2 font-bold">
          <Trophy size={18} className="text-[var(--accent)]" /> أرقامي القياسية PR وتقدير 1RM
        </h3>
        {prs.length === 0 ? (
          <p className="mt-2 text-sm leading-6 text-[var(--dim)]">
            لا أرقام بعد. سجّل أوزانك وتكراراتك في أي حصة واحفظها، وستظهر هنا أثقل أوزانك
            وتقدير أقصى تكرار واحد بمعادلة Epley لكل تمرين.
          </p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {prs.slice(0, 9).map((p) => (
                <div key={p.name} className="rounded-xl bg-[var(--surface2)] p-3">
                  <span className="block font-bold leading-6">{p.name}</span>
                  <span className="mt-1 block text-sm">PR: <b>{fmt1(p.prWeight)} كجم</b></span>
                  <span className="block text-sm text-[var(--dim)]">1RM ≈ {fmt1(p.pr1rm)} كجم · {p.sessions} جلسة</span>
                  <span className="block text-xs text-[var(--dim)]">منذ {p.prDate}</span>
                  {p.plateau && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-bold text-[var(--warn)]">
                      <AlertTriangle size={12} /> ثابت — يحتاج كسر ثبات
                    </span>
                  )}
                </div>
              ))}
            </div>
            {prs.length > 9 && <p className="mt-2 text-xs text-[var(--dim)]">تُعرض أعلى 9 تمارين بـ1RM من أصل {prs.length} تمرينًا مسجلًا؛ تفاصيل كل تمرين في بطاقته أعلاه.</p>}
          </>
        )}
      </section>

      <section className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="سجل التمرين التاريخي والتصدير">
        <h3 className="flex items-center gap-2 font-bold">
          <History size={18} className="text-[var(--accent)]" /> سجل الحصص التاريخي
        </h3>
        {historySessions.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]">لا حصص محفوظة بعد — أول حصة تحفظها ستظهر هنا بتفاصيلها وحجمها.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--border)]">
            {historySessions.slice(0, 30).map((s) => {
              const open = openSession === s.key;
              return (
                <li key={s.key}>
                  <button type="button" aria-expanded={open}
                    aria-label={`${open ? "طي" : "توسيع"} حصة ${SPLIT_DAYS[s.splitDay]?.label ?? s.splitDay} يوم ${s.date}`}
                    onClick={() => setOpenSession(open ? null : s.key)}
                    className="flex w-full items-center justify-between gap-2 py-2.5 text-right">
                    <span className="font-semibold">
                      {s.date} · {SPLIT_DAYS[s.splitDay]?.label ?? s.splitDay}
                      <span className="block text-xs font-normal text-[var(--dim)]">{s.exercises.length} تمارين</span>
                    </span>
                    <span className="flex items-center gap-1 text-sm font-bold">
                      حجم {fmt(s.volume)} كجم
                      <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} />
                    </span>
                  </button>
                  {open && (
                    <ul className="space-y-1.5 pb-3 text-sm">
                      {s.exercises.map((ex) => (
                        <li key={ex.name} className="rounded-xl bg-[var(--surface2)] px-3 py-2">
                          <span className="flex items-center justify-between gap-2">
                            <b>{ex.name}</b>
                            <span className="text-xs text-[var(--dim)]">حجم {fmt(ex.volume)} كجم</span>
                          </span>
                          <span className="mt-0.5 block text-xs leading-5 text-[var(--dim)]">
                            {ex.sets.map((set, i) => `م${i + 1}: ${set.weightKg ?? "—"}كجم×${set.reps ?? "—"}`).join(" · ")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {historySessions.length > 30 && (
          <p className="mt-1 text-xs text-[var(--dim)]">تُعرض أحدث 30 حصة من أصل {historySessions.length}؛ الكل في تصدير CSV والنسخة الاحتياطية.</p>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button type="button" onClick={exportCsv} disabled={logs.length === 0}
            className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface2)] px-2 py-3 text-sm font-bold disabled:opacity-50">
            <FileSpreadsheet size={16} /> تصدير CSV
          </button>
          <button type="button" onClick={exportJson}
            className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface2)] px-2 py-3 text-sm font-bold">
            <Download size={16} /> نسخة JSON
          </button>
          <button type="button" onClick={() => fileRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-full bg-[var(--surface2)] px-2 py-3 text-sm font-bold">
            <Upload size={16} /> استعادة JSON
          </button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden"
          aria-label="اختيار ملف النسخة الاحتياطية JSON للاستعادة"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void readRestoreFile(file);
            e.target.value = "";
          }} />
        {restoreError && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{restoreError}</p>}
        {pendingRestore && (
          <div className="mt-3 rounded-xl bg-[var(--accent-soft)] p-3 text-sm leading-6">
            <p>
              الملف يحوي {pendingRestore.logs.length} مجموعة و{pendingRestore.plans.length} قائمة مخصصة.
              الاستعادة تستبدل سجل تمرينك الحالي كاملًا. متأكد؟
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" disabled={restore.isPending}
                onClick={() => restore.mutate(pendingRestore)}
                className="rounded-full bg-[var(--accent)] py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
                نعم، استعد واستبدل
              </button>
              <button type="button" onClick={() => setPendingRestore(null)}
                className="rounded-full bg-[var(--surface)] py-2.5 font-bold">
                إلغاء
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
