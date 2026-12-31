import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ruler, Trash2, TrendingDown, TrendingUp, Minus, X } from "lucide-react";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api } from "./api";

const FIELDS = actionFields<typeof Actions>();

type PartKey =
  | "neck" | "chest" | "shoulders"
  | "arm_r_relaxed" | "arm_r_flexed" | "arm_l_relaxed" | "arm_l_flexed"
  | "forearm_r" | "forearm_l" | "waist" | "hips"
  | "thigh_r" | "thigh_l" | "calf_r" | "calf_l";

interface PartDef {
  key: PartKey;
  label: string;
  hint: string;
  front?: [number, number][];
  back?: [number, number][];
}

const PARTS: PartDef[] = [
  { key: "neck", label: "الرقبة", hint: "حول منتصف الرقبة، أسفل تفاحة آدم.", front: [[100, 56]], back: [[100, 56]] },
  { key: "shoulders", label: "الكتفان", hint: "حول أوسع نقطة في الكتفين والذراعان مرتخيتان.", front: [[58, 82], [142, 82]], back: [[58, 82], [142, 82]] },
  { key: "chest", label: "الصدر", hint: "حول الصدر عند مستوى الحلمتين، بعد زفير طبيعي.", front: [[100, 108]] },
  { key: "arm_r_relaxed", label: "الذراع اليمنى — مرتخية", hint: "أوسع نقطة في العضلة والذراع ممدودة مرتخية.", front: [[48, 122]], back: [[152, 122]] },
  { key: "arm_r_flexed", label: "الذراع اليمنى — مشدودة", hint: "أوسع نقطة والبايسبس مشدودة بأقصى قوة.", front: [[48, 122]], back: [[152, 122]] },
  { key: "arm_l_relaxed", label: "الذراع اليسرى — مرتخية", hint: "أوسع نقطة في العضلة والذراع ممدودة مرتخية.", front: [[152, 122]], back: [[48, 122]] },
  { key: "arm_l_flexed", label: "الذراع اليسرى — مشدودة", hint: "أوسع نقطة والبايسبس مشدودة بأقصى قوة.", front: [[152, 122]], back: [[48, 122]] },
  { key: "forearm_r", label: "الساعد الأيمن", hint: "أوسع نقطة في الساعد والقبضة مرتخية.", front: [[40, 172]], back: [[160, 172]] },
  { key: "forearm_l", label: "الساعد الأيسر", hint: "أوسع نقطة في الساعد والقبضة مرتخية.", front: [[160, 172]], back: [[40, 172]] },
  { key: "waist", label: "الخصر", hint: "عند السرة أو أضيق نقطة، دون شد البطن.", front: [[100, 160]], back: [[100, 160]] },
  { key: "hips", label: "الورك / الأرداف", hint: "حول أوسع نقطة في الأرداف.", front: [[100, 196]], back: [[100, 196]] },
  { key: "thigh_r", label: "الفخذ الأيمن", hint: "أوسع نقطة أعلى الفخذ، واقفًا بوزن موزع.", front: [[80, 244]], back: [[120, 244]] },
  { key: "thigh_l", label: "الفخذ الأيسر", hint: "أوسع نقطة أعلى الفخذ، واقفًا بوزن موزع.", front: [[120, 244]], back: [[80, 244]] },
  { key: "calf_r", label: "السمانة اليمنى", hint: "أوسع نقطة في بطة الساق.", front: [[78, 330]], back: [[122, 330]] },
  { key: "calf_l", label: "السمانة اليسرى", hint: "أوسع نقطة في بطة الساق.", front: [[122, 330]], back: [[78, 330]] },
];

// النقاط على الجسم تجمع المرتخية/المشدودة في نقطة واحدة لكل ذراع.
// خط شريط القياس عند المكان الصحيح لكل جزء (أمامي؛ الخلفي مرآته أفقيًا)
const HOTSPOTS: {
  group: string; label: string; color: string;
  front?: [number, number][]; back?: [number, number][];
  tape?: [number, number, number, number]; parts: PartKey[];
}[] = [
  { group: "neck", label: "الرقبة", color: "#f59e0b", tape: [84, 56, 116, 56], front: [[100, 56]], back: [[100, 56]], parts: ["neck"] },
  { group: "shoulders", label: "الكتفان", color: "#38bdf8", tape: [50, 82, 150, 82], front: [[58, 82], [142, 82]], back: [[58, 82], [142, 82]], parts: ["shoulders"] },
  { group: "chest", label: "الصدر", color: "#f472b6", tape: [64, 108, 136, 108], front: [[100, 108]], parts: ["chest"] },
  { group: "arm_r", label: "الذراع اليمنى", color: "#a78bfa", tape: [35, 115, 61, 129], front: [[48, 122]], back: [[152, 122]], parts: ["arm_r_relaxed", "arm_r_flexed"] },
  { group: "arm_l", label: "الذراع اليسرى", color: "#a78bfa", tape: [139, 129, 165, 115], front: [[152, 122]], back: [[48, 122]], parts: ["arm_l_relaxed", "arm_l_flexed"] },
  { group: "forearm_r", label: "الساعد الأيمن", color: "#34d399", tape: [27, 165, 53, 179], front: [[40, 172]], back: [[160, 172]], parts: ["forearm_r"] },
  { group: "forearm_l", label: "الساعد الأيسر", color: "#34d399", tape: [147, 179, 173, 165], front: [[160, 172]], back: [[40, 172]], parts: ["forearm_l"] },
  { group: "waist", label: "الخصر", color: "#ff6b4a", tape: [68, 160, 132, 160], front: [[100, 160]], back: [[100, 160]], parts: ["waist"] },
  { group: "hips", label: "الورك / الأرداف", color: "#facc15", tape: [66, 196, 134, 196], front: [[100, 196]], back: [[100, 196]], parts: ["hips"] },
  { group: "thigh_r", label: "الفخذ الأيمن", color: "#60a5fa", tape: [62, 244, 98, 244], front: [[80, 244]], back: [[120, 244]], parts: ["thigh_r"] },
  { group: "thigh_l", label: "الفخذ الأيسر", color: "#60a5fa", tape: [102, 244, 138, 244], front: [[120, 244]], back: [[80, 244]], parts: ["thigh_l"] },
  { group: "calf_r", label: "السمانة اليمنى", color: "#2dd4bf", tape: [60, 330, 96, 330], front: [[78, 330]], back: [[122, 330]], parts: ["calf_r"] },
  { group: "calf_l", label: "السمانة اليسرى", color: "#2dd4bf", tape: [104, 330, 140, 330], front: [[122, 330]], back: [[78, 330]], parts: ["calf_l"] },
];


// المكان الصحيح لأخذ القياس: الموضع، وضعية الجسم، وطريقة الشريط
const MEASURE_GUIDE: Record<string, { place: string; posture: string; tape: string }> = {
  neck: { place: "أسفل الحنجرة مباشرة (تفاحة آدم) في منتصف الرقبة.", posture: "رأس مستقيم ونظر للأمام، كتفان مرتخيتان.", tape: "شريط أفقي ملاصق للجلد دون ضغط." },
  shoulders: { place: "حول أعرض نقطة في الكتفين والذراعين العلويتين.", posture: "وقوف مستقيم وذراعان مرتخيتان بجانب الجسم.", tape: "شريط أفقي حول الكتفين دون شد." },
  chest: { place: "عند مستوى الحلمتين حول الصدر والظهر.", posture: "ذراعان مرتخيتان، وقِس بعد زفير طبيعي.", tape: "شريط أفقي مستوٍ من الأمام والخلف، ملاصق دون ضغط." },
  arm_r_relaxed: { place: "منتصف العضد: بين الكتف والكوع، عند أعرض نقطة.", posture: "الذراع ممدودة ومرتخية بجانب الجسم.", tape: "شريط حول الذراع عمودي على اتجاهها، دون ضغط." },
  arm_r_flexed: { place: "أعرض نقطة في البايسبس وهي مشدودة.", posture: "الكوع مثني والبايسبس مشدودة بأقصى قوة.", tape: "شريط حول أعرض نقطة دون ضغط على العضلة." },
  arm_l_relaxed: { place: "منتصف العضد: بين الكتف والكوع، عند أعرض نقطة.", posture: "الذراع ممدودة ومرتخية بجانب الجسم.", tape: "شريط حول الذراع عمودي على اتجاهها، دون ضغط." },
  arm_l_flexed: { place: "أعرض نقطة في البايسبس وهي مشدودة.", posture: "الكوع مثني والبايسبس مشدودة بأقصى قوة.", tape: "شريط حول أعرض نقطة دون ضغط على العضلة." },
  forearm_r: { place: "أعرض نقطة في الساعد قرب الكوع.", posture: "ذراع مرتخية وقبضة غير مشدودة.", tape: "شريط حول الساعد دون ضغط." },
  forearm_l: { place: "أعرض نقطة في الساعد قرب الكوع.", posture: "ذراع مرتخية وقبضة غير مشدودة.", tape: "شريط حول الساعد دون ضغط." },
  waist: { place: "عند السرة أو أضيق نقطة في الخصر، وثبّت المكان نفسه كل مرة.", posture: "وقوف مستقيم وبطن مرتخٍ، وقِس صباحًا قبل الأكل وبعد دخول الحمام.", tape: "شريط أفقي ملاصق للجلد دون ضغط أو شد البطن، بعد زفير طبيعي." },
  hips: { place: "حول أعرض نقطة في الأرداف والورك.", posture: "وقوف وقدماك متقاربتان.", tape: "شريط أفقي حول أعرض نقطة دون ضغط." },
  thigh_r: { place: "منتصف المسافة بين الورك والركبة، أو أعرض نقطة أعلى الفخذ — ثبّت المكان.", posture: "وقوف والوزن موزع على القدمين بالتساوي.", tape: "شريط أفقي حول الفخذ دون ضغط." },
  thigh_l: { place: "منتصف المسافة بين الورك والركبة، أو أعرض نقطة أعلى الفخذ — ثبّت المكان.", posture: "وقوف والوزن موزع على القدمين بالتساوي.", tape: "شريط أفقي حول الفخذ دون ضغط." },
  calf_r: { place: "أعرض نقطة في بطة الساق (السمانة).", posture: "وقوف والوزن موزع بالتساوي، دون رفع الكعب.", tape: "شريط أفقي حول أعرض نقطة دون ضغط." },
  calf_l: { place: "أعرض نقطة في بطة الساق (السمانة).", posture: "وقوف والوزن موزع بالتساوي، دون رفع الكعب.", tape: "شريط أفقي حول أعرض نقطة دون ضغط." },
};

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtDate(key: string): string {
  return new Date(`${key}T00:00:00`).toLocaleDateString("ar", { day: "numeric", month: "short", year: "numeric" });
}

function BodySilhouette({ back }: { back: boolean }) {
  // رسم محتشم محايد: قميص رياضي بأكمام وشورت طويل، بلا تفاصيل عضلية.
  const skin = "var(--surface2)";
  const stroke = "var(--border)";
  const shirt = "var(--accent-soft)";
  const shorts = "var(--surface)";
  return (
    <g stroke={stroke} strokeWidth="1.5">
      {/* الرأس والرقبة */}
      <ellipse cx="100" cy="30" rx="17" ry="21" fill={skin} />
      <rect x="92" y="46" width="16" height="16" rx="4" fill={skin} />
      {/* الساعدان واليدان */}
      <path d="M40 128 L36 160 Q35 178 42 180 Q49 182 51 164 L54 132 Z" fill={skin} />
      <path d="M160 128 L164 160 Q165 178 158 180 Q151 182 149 164 L146 132 Z" fill={skin} />
      <ellipse cx="43" cy="188" rx="7" ry="10" fill={skin} />
      <ellipse cx="157" cy="188" rx="7" ry="10" fill={skin} />
      {/* أسفل الساقين والقدمان */}
      <path d="M74 252 L94 252 L93 296 L90 356 Q89 368 82 368 Q75 368 74 356 Z" fill={skin} />
      <path d="M126 252 L106 252 L107 296 L110 356 Q111 368 118 368 Q125 368 126 356 Z" fill={skin} />
      <ellipse cx="80" cy="376" rx="11" ry="6" fill={skin} />
      <ellipse cx="120" cy="376" rx="11" ry="6" fill={skin} />
      {/* القميص الرياضي بأكمام قصيرة */}
      <path d="M64 70 Q100 58 136 70 L146 76 L158 112 L140 122 L134 104 L132 168 L68 168 L66 104 L60 122 L42 112 L54 76 Z"
        fill={shirt} />
      {/* ياقة القميص */}
      {back
        ? <path d="M86 62 Q100 68 114 62" fill="none" stroke="var(--dim)" strokeWidth="1.5" />
        : <path d="M86 62 Q100 76 114 62" fill="none" stroke="var(--dim)" strokeWidth="1.5" />}
      {/* الشورت الطويل حتى قرب الركبة */}
      <path d="M68 168 L132 168 L130 258 L104 258 L100 214 L96 258 L70 258 Z" fill={shorts} />
      <line x1="68" y1="180" x2="132" y2="180" stroke="var(--dim)" strokeWidth="1" opacity="0.5" />
    </g>
  );
}

function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const w = 280;
  const h = 64;
  const coords = points.map((p, i) => [
    (i / (points.length - 1)) * (w - 16) + 8,
    h - 8 - ((p - min) / range) * (h - 16),
  ] as const);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 w-full" role="img" aria-label="رسم تطور القياس">
      <polyline
        points={coords.map(([x, y]) => `${x},${y}`).join(" ")}
        fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
      />
      {coords.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === coords.length - 1 ? 4.5 : 3} fill="var(--accent)" />
      ))}
    </svg>
  );
}

function DiffBadge({ diff, unit }: { diff: number; unit: string }) {
  if (diff === 0) {
    return <span className="inline-flex items-center gap-1 text-sm text-[var(--dim)]"><Minus size={14} /> ثابت</span>;
  }
  const up = diff > 0;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-bold ${up ? "text-[var(--warn)]" : "text-[var(--good)]"}`}>
      {up ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
      {up ? "+" : ""}{diff.toFixed(1)} {unit} عن السابق
    </span>
  );
}

export function BodyTab({ onNotice }: { onNotice: (m: string) => void }) {
  const queryClient = useQueryClient();
  const [view, setView] = useState<"front" | "back">("front");
  const [selected, setSelected] = useState<PartKey>("waist");
  const [value, setValue] = useState("");
  const [date, setDate] = useState(todayKey());
  const [weight, setWeight] = useState("");
  const [error, setError] = useState("");
  const [entryOpen, setEntryOpen] = useState(false);
  const [entryKind, setEntryKind] = useState<"part" | "weight">("part");

  const query = useQuery({
    queryKey: ["body-measurements"],
    queryFn: () => api.getBodyMeasurements({}),
  });
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const weights = query.data?.weight ?? [];

  const byPart = useMemo(() => {
    const map = new Map<PartKey, typeof items>();
    for (const it of items) {
      const key = it.part as PartKey;
      map.set(key, [...(map.get(key) ?? []), it]);
    }
    return map;
  }, [items]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["body-measurements"] });
    void queryClient.invalidateQueries({ queryKey: ["progress"] });
  };

  const add = useMutation({
    mutationFn: () => api.addBodyMeasurement({ part: selected, valueCm: Number(value), date }),
    onSuccess: () => { invalidate(); setValue(""); setEntryOpen(false); onNotice("سُجّل القياس."); },
    onError: () => setError("تعذّر حفظ القياس، تحقق من القيمة والتاريخ."),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteBodyMeasurement({ id }),
    onSuccess: invalidate,
    onError: () => onNotice("تعذّر حذف القياس."),
  });
  const addWeight = useMutation({
    mutationFn: () => api.addMeasurement({ date, weightKg: Number(weight), waistCm: null }),
    onSuccess: () => { invalidate(); setWeight(""); setEntryOpen(false); onNotice("سُجّل الوزن، ويظهر في تبويب التقدم."); },
    onError: () => setError("تعذّر حفظ الوزن."),
  });

  const def = PARTS.find((p) => p.key === selected) ?? PARTS[0]!;
  const history = byPart.get(selected) ?? [];
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  const isArm = selected.startsWith("arm_");
  const armSide = selected.includes("_r_") ? "r" : "l";
  const lastWeight = weights[weights.length - 1];
  const prevWeight = weights[weights.length - 2];

  const pick = (part: PartKey, openEntry = true) => {
    if (part !== selected) setValue("");
    setSelected(part);
    setEntryKind("part");
    setError("");
    if (openEntry) setEntryOpen(true);
  };
  const openWeightEntry = () => { setEntryKind("weight"); setError(""); setEntryOpen(true); };
  const closeEntry = () => { setEntryOpen(false); setValue(""); setError(""); };

  // جسما «قبل / بعد»: قبل = القياس السابق، بعد = آخر قياس
  const renderFigure = (mode: "before" | "after") => (
    <figure className="rounded-2xl bg-[var(--surface2)] p-2">
      <figcaption className={`mb-1 text-center text-base font-extrabold ${mode === "after" ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
        {mode === "before" ? "قبل" : "بعد"}
      </figcaption>
      <svg viewBox="0 0 200 392" className="block w-full" role="group"
        aria-label={`جسم ${mode === "before" ? "قبل" : "بعد"} ${view === "front" ? "الأمامي" : "الخلفي"}`}>
        <BodySilhouette back={view === "back"} />
        {HOTSPOTS.map((spot) => {
          if (!spot.tape) return null;
          if (view === "back" && !spot.back) return null;
          const [x1, y1, x2, y2] = spot.tape;
          const mx = (v: number) => (view === "back" ? 200 - v : v);
          const active = spot.parts.includes(selected);
          return (
            <line key={`tape-${spot.group}`} pointerEvents="none"
              x1={mx(x1)} y1={y1} x2={mx(x2)} y2={y2}
              stroke={spot.color} strokeWidth={active ? 5 : 3}
              strokeDasharray="5 4" strokeLinecap="round" opacity={active ? 1 : 0.75}
              className={active ? "animate-pulse" : undefined} />
          );
        })}
        {HOTSPOTS.map((spot) => {
          const points = view === "front" ? spot.front : spot.back;
          if (!points) return null;
          const active = spot.parts.includes(selected);
          const merged = spot.parts
            .flatMap((part) => byPart.get(part) ?? [])
            .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
          const shown = mode === "after" ? merged[merged.length - 1] : merged[merged.length - 2];
          const shortLabel = spot.label.replace("الذراع ", "ذراع ").replace("الساعد ", "ساعد ")
            .replace("الفخذ ", "فخذ ").replace("السمانة ", "سمانة ").replace("الورك / الأرداف", "الورك");
          return points.map(([x, y], i) => (
            <g key={`${spot.group}-${i}`}>
              <circle cx={x} cy={y} r="21" fill="transparent" role="button" tabIndex={0}
                aria-label={`إدخال قياس ${spot.label}${points.length > 1 ? ` نقطة ${i + 1}` : ""} في جسم ${mode === "before" ? "قبل" : "بعد"}${shown ? `، القياس المعروض ${shown.valueCm} سم` : ""}`}
                className="cursor-pointer"
                onClick={() => pick(spot.parts[0]!)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(spot.parts[0]!); } }} />
              <circle cx={x} cy={y} r={active ? 9 : 7} pointerEvents="none"
                fill={active ? "var(--accent)" : shown ? "var(--good)" : "var(--surface)"}
                stroke={active ? "var(--accent)" : shown ? "var(--good)" : "var(--dim)"} strokeWidth="2" />
              {shown && i === 0 && (
                <text x={x} y={y - 14} textAnchor="middle" pointerEvents="none"
                  fontSize="11" fontWeight="800" fill="var(--text)"
                  stroke="var(--surface2)" strokeWidth="3.5" style={{ paintOrder: "stroke" }}>
                  {shown.valueCm}
                </text>
              )}
              {i === 0 && ["neck", "shoulders", "chest", "waist", "hips"].includes(spot.group) && (
                <text
                  x={spot.group === "shoulders" ? 100 : spot.group === "neck" ? x - 13 : x + 13}
                  y={spot.group === "shoulders" ? y - 12 : y + 4}
                  textAnchor={spot.group === "shoulders" ? "middle" : spot.group === "neck" ? "end" : "start"}
                  pointerEvents="none" fontSize="10.5" fontWeight="800" fill="var(--text)"
                  stroke="var(--surface2)" strokeWidth="3.5" style={{ paintOrder: "stroke" }}>
                  {shortLabel}
                </text>
              )}
            </g>
          ));
        })}
      </svg>
    </figure>
  );

  return (
    <div className="pt-4">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Ruler size={20} className="text-[var(--accent)]" /> قياسات الجسم
      </h2>
      <p className="mt-1 text-sm text-[var(--dim)]">انقر على أي نقطة في الجسم، وستفتح نافذة إدخال القياس بالسنتيمتر فورًا.</p>

      <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="اتجاه الجسم">
        {(["front", "back"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v}
            className={`rounded-full py-2.5 font-bold ${view === v ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)] text-[var(--dim)]"}`}>
            {v === "front" ? "أمامي" : "خلفي"}
          </button>
        ))}
      </div>

      <section className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-3 shadow-sm"
        aria-label={`جسما قبل وبعد ${view === "front" ? "الأماميان" : "الخلفيان"}`}>
        <div className="grid grid-cols-2 gap-2">
          {renderFigure("before")}
          {renderFigure("after")}
        </div>
        <p className="mt-2 text-center text-xs leading-5 text-[var(--dim)]">
          «قبل» يعرض القياس السابق و«بعد» آخر قياس، والخطوط المنقطة الملونة هي أماكن شريط القياس الصحيحة.
          انقر أي نقطة أو أي حقل في الجدول تحت، وستفتح نافذة إدخال القياس الجديد. اليمين واليسار من جهة جسمك أنت.
        </p>
      </section>

      <section className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="حقول القياسات قبل وبعد">
        <h3 className="font-bold">القياسات: قبل / بعد / الفرق</h3>
        <div className="mt-3 overflow-hidden rounded-2xl border border-[var(--border)]">
          <div className="grid grid-cols-[1.4fr_1fr_1fr_1fr] bg-[var(--surface2)] px-3 py-2 text-center text-sm font-extrabold">
            <span className="text-start">الجزء</span><span>قبل</span><span>بعد</span><span>الفرق</span>
          </div>
          {PARTS.map((part) => {
            const h = byPart.get(part.key) ?? [];
            const cur = h[h.length - 1];
            const before = h[h.length - 2];
            const diff = cur && before ? cur.valueCm - before.valueCm : null;
            return (
              <button key={part.key} type="button" onClick={() => pick(part.key)}
                aria-label={`حقل ${part.label}: قبل ${before ? `${before.valueCm} سم` : "لا قياس"}، بعد ${cur ? `${cur.valueCm} سم` : "لا قياس"} — انقر لإدخال قياس جديد`}
                aria-pressed={selected === part.key}
                className={`grid w-full grid-cols-[1.4fr_1fr_1fr_1fr] items-center border-t border-[var(--border)] px-3 py-2.5 text-center text-sm ${selected === part.key ? "bg-[var(--accent-soft)] font-bold" : ""}`}>
                <span className="text-start font-semibold">{part.label}</span>
                <span className="text-[var(--dim)]">{before ? before.valueCm : "—"}</span>
                <span className="font-extrabold">{cur ? cur.valueCm : "—"}</span>
                <span className={diff == null ? "text-[var(--dim)]" : diff > 0 ? "font-bold text-[var(--warn)]" : diff < 0 ? "font-bold text-[var(--good)]" : "text-[var(--dim)]"}>
                  {diff == null ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`}
                </span>
              </button>
            );
          })}
          <button type="button" onClick={openWeightEntry}
            aria-label={`حقل الوزن: قبل ${prevWeight ? `${prevWeight.weightKg} كجم` : "لا قياس"}، بعد ${lastWeight ? `${lastWeight.weightKg} كجم` : "لا قياس"} — انقر لإدخال وزن جديد`}
            className="grid w-full grid-cols-[1.4fr_1fr_1fr_1fr] items-center border-t border-[var(--border)] px-3 py-2.5 text-center text-sm">
            <span className="text-start font-semibold">الوزن (كجم)</span>
            <span className="text-[var(--dim)]">{prevWeight ? prevWeight.weightKg : "—"}</span>
            <span className="font-extrabold">{lastWeight ? lastWeight.weightKg : "—"}</span>
            <span className={!lastWeight || !prevWeight ? "text-[var(--dim)]" : lastWeight.weightKg > prevWeight.weightKg ? "font-bold text-[var(--warn)]" : lastWeight.weightKg < prevWeight.weightKg ? "font-bold text-[var(--good)]" : "text-[var(--dim)]"}>
              {lastWeight && prevWeight ? `${lastWeight.weightKg - prevWeight.weightKg > 0 ? "+" : ""}${(lastWeight.weightKg - prevWeight.weightKg).toFixed(1)}` : "—"}
            </span>
          </button>
        </div>
        <p className="mt-2 text-xs text-[var(--dim)]">كل القياسات بالسنتيمتر عدا الوزن بالكيلوغرام. انقر أي صف لإدخال قياس جديد له.</p>
      </section>

      <section className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label={`تسجيل قياس ${def.label}`}>
        <h3 className="text-base font-bold">{def.label}</h3>
        <div className="mt-2 rounded-2xl bg-[var(--surface2)] p-3 text-sm leading-6" aria-label={`المكان الصحيح لقياس ${def.label}`}>
          <p><strong>المكان الصحيح:</strong> {MEASURE_GUIDE[def.key]?.place ?? def.hint}</p>
          <p><strong>وضعية الجسم:</strong> {MEASURE_GUIDE[def.key]?.posture}</p>
          <p><strong>الشريط:</strong> {MEASURE_GUIDE[def.key]?.tape}</p>
        </div>

        {isArm && (
          <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="حالة الذراع">
            {(["relaxed", "flexed"] as const).map((mode) => {
              const key = `arm_${armSide}_${mode}` as PartKey;
              return (
                <button key={mode} type="button" onClick={() => pick(key, false)} aria-pressed={selected === key}
                  className={`rounded-full py-2 font-bold ${selected === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                  {mode === "relaxed" ? "مرتخية" : "مشدودة"}
                </button>
              );
            })}
          </div>
        )}

        {last ? (
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-2xl font-extrabold">{last.valueCm} سم</span>
            <span className="text-sm text-[var(--dim)]">{fmtDate(last.date)}</span>
            {prev && <DiffBadge diff={last.valueCm - prev.valueCm} unit="سم" />}
          </p>
        ) : (
          <p className="mt-3 text-sm text-[var(--dim)]">لا قياس مسجل لهذا الجزء بعد.</p>
        )}

        <Sparkline points={history.map((h) => h.valueCm)} />

        <button type="button" onClick={() => pick(selected)}
          className="mt-4 w-full rounded-full bg-[var(--accent)] py-3.5 text-base font-bold text-[var(--on-accent)]">
          أدخل قياس {def.label} بالسم
        </button>
        {selected === "waist" && (
          <p className="mt-2 text-xs text-[var(--dim)]">قياس الخصر يظهر أيضًا في تبويب التقدم.</p>
        )}

        {history.length > 0 && (
          <ul className="mt-4 divide-y divide-[var(--border)]">
            {[...history].reverse().map((h, idx, arr) => {
              const older = arr[idx + 1];
              return (
                <li key={h.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-sm text-[var(--dim)]">{fmtDate(h.date)}</span>
                  <span className="flex items-center gap-3">
                    {older && (
                      <span className={`text-xs font-bold ${h.valueCm > older.valueCm ? "text-[var(--warn)]" : h.valueCm < older.valueCm ? "text-[var(--good)]" : "text-[var(--dim)]"}`}>
                        {h.valueCm > older.valueCm ? "+" : ""}{(h.valueCm - older.valueCm).toFixed(1)}
                      </span>
                    )}
                    <span className="font-bold">{h.valueCm} سم</span>
                    <button type="button" aria-label={`حذف قياس ${def.label} بتاريخ ${fmtDate(h.date)}`}
                      onClick={() => remove.mutate(h.id)}
                      className="rounded-full p-2 text-[var(--dim)]">
                      <Trash2 size={16} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm" aria-label="الوزن">
        <h3 className="font-bold">الوزن</h3>
        {lastWeight ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-2xl font-extrabold">{lastWeight.weightKg} كجم</span>
            <span className="text-sm text-[var(--dim)]">{fmtDate(lastWeight.date)}</span>
            {prevWeight && <DiffBadge diff={lastWeight.weightKg - prevWeight.weightKg} unit="كجم" />}
          </p>
        ) : (
          <p className="mt-2 text-sm text-[var(--dim)]">لا وزن مسجل بعد.</p>
        )}
        <Sparkline points={weights.map((w) => w.weightKg)} />
        <form className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(weight);
            if (!weight || Number.isNaN(n) || n < 30 || n > 300) {
              setError("أدخل وزنًا صحيحًا بالكيلوغرام (30–300).");
              return;
            }
            setError("");
            addWeight.mutate();
          }}>
          <input {...FIELDS.addMeasurement.weightKg} aria-label="الوزن بالكيلوغرام" inputMode="decimal" step="0.1"
            value={weight} placeholder="الوزن (كجم)" onChange={(e) => setWeight(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-center font-bold" />
          <button type="submit" disabled={addWeight.isPending}
            className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)] disabled:opacity-50">
            سجّل الوزن
          </button>
        </form>
        {error && !entryOpen && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
        <p className="mt-2 text-xs text-[var(--dim)]">الوزن والخصر مرتبطان بتبويب التقدم.</p>
      </section>

      {entryOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" role="presentation"
          onClick={closeEntry}>
          <div role="dialog" aria-modal="true" aria-label={entryKind === "weight" ? "إدخال الوزن" : `إدخال قياس ${def.label}`}
            className="w-full max-w-md rounded-3xl bg-[var(--surface)] p-5 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-extrabold">{entryKind === "weight" ? "الوزن" : `قياس ${def.label}`}</h3>
                <p className="mt-1 text-sm leading-6 text-[var(--dim)]">{entryKind === "weight" ? "زِن نفسك صباحًا قبل الأكل وبنفس الميزان." : MEASURE_GUIDE[def.key]?.place ?? def.hint}</p>
              </div>
              <button type="button" aria-label="إغلاق نافذة إدخال القياس" onClick={closeEntry}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)]">
                <X size={19} />
              </button>
            </div>
            {entryKind === "weight" ? (
              lastWeight && (
                <p className="mt-3 rounded-2xl bg-[var(--surface2)] px-3 py-2 text-sm">
                  آخر وزن: <strong>{lastWeight.weightKg} كجم</strong> · {fmtDate(lastWeight.date)}
                </p>
              )
            ) : last && (
              <p className="mt-3 rounded-2xl bg-[var(--surface2)] px-3 py-2 text-sm">
                آخر قياس: <strong>{last.valueCm} سم</strong> · {fmtDate(last.date)}
              </p>
            )}
            {entryKind === "part" && isArm && (
              <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="حالة الذراع">
                {(["relaxed", "flexed"] as const).map((mode) => {
                  const key = `arm_${armSide}_${mode}` as PartKey;
                  return (
                    <button key={mode} type="button" onClick={() => pick(key, false)} aria-pressed={selected === key}
                      className={`rounded-full py-2.5 font-bold ${selected === key ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)] text-[var(--dim)]"}`}>
                      {mode === "relaxed" ? "مرتخية" : "مشدودة"}
                    </button>
                  );
                })}
              </div>
            )}
            <form className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (entryKind === "weight") {
                  const n = Number(weight);
                  if (!weight || Number.isNaN(n) || n < 30 || n > 300) {
                    setError("أدخل وزنًا صحيحًا بالكيلوغرام (30–300).");
                    return;
                  }
                  setError("");
                  addWeight.mutate();
                  return;
                }
                const n = Number(value);
                if (!value || Number.isNaN(n) || n < 5 || n > 300) {
                  setError("أدخل قياسًا صحيحًا بالسنتيمتر (5–300).");
                  return;
                }
                setError("");
                add.mutate();
              }}>
              <label className="block text-sm">
                <span className="mb-1 block font-semibold text-[var(--dim)]">{entryKind === "weight" ? "الوزن بالكيلوغرام (كجم)" : "القياس بالسنتيمتر (سم)"}</span>
                {entryKind === "weight" ? (
                  <input {...FIELDS.addMeasurement.weightKg} autoFocus
                    aria-label="الوزن بالكيلوغرام" inputMode="decimal" step="0.1"
                    value={weight} placeholder="مثال: 93"
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface2)] px-4 py-4 text-center text-2xl font-extrabold" />
                ) : (
                  <input {...FIELDS.addBodyMeasurement.valueCm} autoFocus
                    aria-label={`قياس ${def.label} بالسنتيمتر`} inputMode="decimal" step="0.1"
                    value={value} placeholder="مثال: 110"
                    onChange={(e) => setValue(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface2)] px-4 py-4 text-center text-2xl font-extrabold" />
                )}
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-semibold text-[var(--dim)]">التاريخ</span>
                <input aria-label="تاريخ القياس" type="date" value={date} max={todayKey()}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3 text-center" />
              </label>
              {error && <p role="alert" className="text-sm font-semibold text-[var(--danger)]">{error}</p>}
              <button type="submit" disabled={add.isPending || addWeight.isPending}
                className="w-full rounded-full bg-[var(--accent)] py-4 text-base font-extrabold text-[var(--on-accent)] disabled:opacity-50">
                {add.isPending || addWeight.isPending ? "جارٍ الحفظ…" : entryKind === "weight" ? "احفظ الوزن" : `احفظ قياس ${def.label}`}
              </button>
              <button type="button" onClick={closeEntry}
                className="w-full rounded-full bg-[var(--surface2)] py-3 font-bold text-[var(--dim)]">
                إلغاء
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
