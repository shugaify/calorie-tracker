import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ruler, Trash2, TrendingDown, TrendingUp, Minus, X, Pencil, Check } from "lucide-react";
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
  { key: "neck", label: "الرقبة", hint: "حول منتصف الرقبة، أسفل تفاحة آدم.", front: [[130, 60]], back: [[130, 60]] },
  { key: "shoulders", label: "الكتفان", hint: "حول أوسع نقطة في الكتفين والذراعان مرتخيتان.", front: [[92, 84], [168, 84]], back: [[92, 84], [168, 84]] },
  { key: "chest", label: "الصدر", hint: "حول الصدر عند مستوى الحلمتين، بعد زفير طبيعي.", front: [[130, 112]] },
  { key: "arm_r_relaxed", label: "الذراع اليمنى — مرتخية", hint: "أوسع نقطة في العضلة والذراع ممدودة مرتخية.", front: [[72, 118]], back: [[188, 118]] },
  { key: "arm_r_flexed", label: "الذراع اليمنى — مشدودة", hint: "أوسع نقطة والبايسبس مشدودة بأقصى قوة.", front: [[72, 118]], back: [[188, 118]] },
  { key: "arm_l_relaxed", label: "الذراع اليسرى — مرتخية", hint: "أوسع نقطة في العضلة والذراع ممدودة مرتخية.", front: [[188, 118]], back: [[72, 118]] },
  { key: "arm_l_flexed", label: "الذراع اليسرى — مشدودة", hint: "أوسع نقطة والبايسبس مشدودة بأقصى قوة.", front: [[188, 118]], back: [[72, 118]] },
  { key: "forearm_r", label: "الساعد الأيمن", hint: "أوسع نقطة في الساعد والقبضة مرتخية.", front: [[58, 168]], back: [[202, 168]] },
  { key: "forearm_l", label: "الساعد الأيسر", hint: "أوسع نقطة في الساعد والقبضة مرتخية.", front: [[202, 168]], back: [[58, 168]] },
  { key: "waist", label: "الخصر", hint: "عند السرة أو أضيق نقطة، دون شد البطن.", front: [[130, 158]], back: [[130, 158]] },
  { key: "hips", label: "الورك / الأرداف", hint: "حول أوسع نقطة في الأرداف.", front: [[130, 196]], back: [[130, 196]] },
  { key: "thigh_r", label: "الفخذ الأيمن", hint: "أوسع نقطة أعلى الفخذ، واقفًا بوزن موزع.", front: [[108, 246]], back: [[152, 246]] },
  { key: "thigh_l", label: "الفخذ الأيسر", hint: "أوسع نقطة أعلى الفخذ، واقفًا بوزن موزع.", front: [[152, 246]], back: [[108, 246]] },
  { key: "calf_r", label: "السمانة اليمنى", hint: "أوسع نقطة في بطة الساق.", front: [[110, 330]], back: [[150, 330]] },
  { key: "calf_l", label: "السمانة اليسرى", hint: "أوسع نقطة في بطة الساق.", front: [[150, 330]], back: [[110, 330]] },
];

// النقاط على الجسم تجمع المرتخية/المشدودة في نقطة واحدة لكل ذراع.
// خط شريط القياس عند المكان الصحيح لكل جزء (أمامي؛ الخلفي مرآته أفقيًا)
const HOTSPOTS: {
  group: string; label: string; color: string;
  front?: [number, number][]; back?: [number, number][];
  tape?: [number, number, number, number]; parts: PartKey[];
}[] = [
  { group: "neck", label: "الرقبة", color: "#f59e0b", tape: [117, 60, 143, 60], front: [[130, 60]], back: [[130, 60]], parts: ["neck"] },
  { group: "shoulders", label: "الكتفان", color: "#38bdf8", tape: [86, 84, 174, 84], front: [[92, 84], [168, 84]], back: [[92, 84], [168, 84]], parts: ["shoulders"] },
  { group: "chest", label: "الصدر", color: "#f472b6", tape: [92, 112, 168, 112], front: [[130, 112]], parts: ["chest"] },
  { group: "arm_r", label: "الذراع اليمنى", color: "#a78bfa", tape: [60, 109, 85, 127], front: [[72, 118]], back: [[188, 118]], parts: ["arm_r_relaxed", "arm_r_flexed"] },
  { group: "arm_l", label: "الذراع اليسرى", color: "#a78bfa", tape: [175, 127, 200, 109], front: [[188, 118]], back: [[72, 118]], parts: ["arm_l_relaxed", "arm_l_flexed"] },
  { group: "forearm_r", label: "الساعد الأيمن", color: "#34d399", tape: [46, 161, 70, 175], front: [[58, 168]], back: [[202, 168]], parts: ["forearm_r"] },
  { group: "forearm_l", label: "الساعد الأيسر", color: "#34d399", tape: [190, 175, 214, 161], front: [[202, 168]], back: [[58, 168]], parts: ["forearm_l"] },
  { group: "waist", label: "الخصر", color: "#ff6b4a", tape: [98, 158, 162, 158], front: [[130, 158]], back: [[130, 158]], parts: ["waist"] },
  { group: "hips", label: "الورك / الأرداف", color: "#facc15", tape: [92, 196, 168, 196], front: [[130, 196]], back: [[130, 196]], parts: ["hips"] },
  { group: "thigh_r", label: "الفخذ الأيمن", color: "#60a5fa", tape: [92, 246, 124, 246], front: [[108, 246]], back: [[152, 246]], parts: ["thigh_r"] },
  { group: "thigh_l", label: "الفخذ الأيسر", color: "#60a5fa", tape: [136, 246, 168, 246], front: [[152, 246]], back: [[108, 246]], parts: ["thigh_l"] },
  { group: "calf_r", label: "السمانة اليمنى", color: "#2dd4bf", tape: [96, 330, 124, 330], front: [[110, 330]], back: [[150, 330]], parts: ["calf_r"] },
  { group: "calf_l", label: "السمانة اليسرى", color: "#2dd4bf", tape: [136, 330, 164, 330], front: [[150, 330]], back: [[110, 330]], parts: ["calf_l"] },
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

// قبول الأرقام العربية (٤١٫٥) والفارسية وفاصلة عشرية، لا الغربية فقط
function parseDecimal(raw: string): number {
  const normalized = raw
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٫,]/g, ".")
    .trim();
  return normalized === "" ? Number.NaN : Number(normalized);
}

function fmtDate(key: string): string {
  return new Date(`${key}T00:00:00`).toLocaleDateString("ar", { day: "numeric", month: "short", year: "numeric" });
}

function BodySilhouette({ back, uid }: { back: boolean; uid: string }) {
  // جسم رياضي محتشم: قميص رياضي بأكمام وشورت حتى قرب الركبة،
  // بتدرجات ناعمة وظل خفيف، على لوحة 260×400 والجسم في المنتصف.
  const skin = `url(#skin-${uid})`;
  const shirt = `url(#shirt-${uid})`;
  const shorts = `url(#shorts-${uid})`;
  return (
    <g>
      <defs>
        <linearGradient id={`skin-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c99a76" />
          <stop offset="0.5" stopColor="#e0b48f" />
          <stop offset="1" stopColor="#c99a76" />
        </linearGradient>
        <linearGradient id={`shirt-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b9aaa" />
          <stop offset="0.55" stopColor="#11708c" />
          <stop offset="1" stopColor="#0b4a63" />
        </linearGradient>
        <linearGradient id={`shorts-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d4f6d" />
          <stop offset="1" stopColor="#22314a" />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx="0.5" cy="0.42" r="0.55">
          <stop offset="0" stopColor="#38bdf8" stopOpacity="0.16" />
          <stop offset="1" stopColor="#38bdf8" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* هالة ناعمة وظل أرضي */}
      <ellipse cx="130" cy="200" rx="118" ry="192" fill={`url(#glow-${uid})`} />
      <ellipse cx="130" cy="384" rx="62" ry="9" fill="#000" opacity="0.35" />

      {/* الساقان: فخذ وسمانة متناسقان حتى الكاحل */}
      <path d="M95 246 L125 246 L121 298 Q127 322 122 348 Q120 366 111 366 Q102 366 100 348 Q95 322 99 298 Z" fill={skin} />
      <path d="M165 246 L135 246 L139 298 Q133 322 138 348 Q140 366 149 366 Q158 366 160 348 Q165 322 161 298 Z" fill={skin} />
      {back && (
        <g fill="none" stroke="#a97c5a" strokeWidth="1.4" opacity="0.55" strokeLinecap="round">
          <path d="M104 312 Q110 326 104 342" />
          <path d="M156 312 Q150 326 156 342" />
        </g>
      )}
      {/* حذاء رياضي */}
      <path d="M96 366 Q94 380 106 381 L124 381 Q130 381 129 374 Q128 366 118 364 L104 362 Q97 361 96 366 Z" fill="#e8edf5" />
      <path d="M164 366 Q166 380 154 381 L136 381 Q130 381 131 374 Q132 366 142 364 L156 362 Q163 361 164 366 Z" fill="#e8edf5" />
      <path d="M96 377 L129 377 M131 377 L164 377" stroke="#ff6b4a" strokeWidth="3" strokeLinecap="round" />

      {/* الذراعان مائلتان قليلًا عن الجسم */}
      <path d="M94 80 Q68 88 61 114 Q54 146 50 180 Q48 195 57 196 Q66 197 68 184 Q74 148 83 122 Q89 102 100 92 Z" fill={skin} />
      <path d="M166 80 Q192 88 199 114 Q206 146 210 180 Q212 195 203 196 Q194 197 192 184 Q186 148 177 122 Q171 102 160 92 Z" fill={skin} />
      <ellipse cx="58" cy="202" rx="7.5" ry="10" fill={skin} />
      <ellipse cx="202" cy="202" rx="7.5" ry="10" fill={skin} />

      {/* الرقبة والرأس */}
      <path d="M120 48 L140 48 L141 70 Q130 76 119 70 Z" fill={skin} />
      <path d="M120 56 Q130 62 140 56 L140 66 Q130 71 120 66 Z" fill="#a97c5a" opacity="0.45" />
      <circle cx="111" cy="36" r="4.5" fill={skin} />
      <circle cx="149" cy="36" r="4.5" fill={skin} />
      <ellipse cx="130" cy="34" rx="19" ry="23" fill={skin} />
      <path d="M111 32 Q110 10 130 9 Q150 10 149 32 Q146 20 130 19 Q114 20 111 32 Z" fill="#2b211c" />
      {back && <path d="M112 26 Q130 16 148 26 L147 44 Q130 36 113 44 Z" fill="#2b211c" />}

      {/* القميص الرياضي: أكتاف عريضة وخصر أضيق بخطوط منحنية */}
      <path d="M104 66 Q130 78 156 66 L174 74 Q186 80 184 98 L176 128 Q171 152 173 180 L87 180 Q89 152 84 128 L76 98 Q74 80 86 74 Z" fill={shirt} />
      {/* كمّان */}
      <path d="M90 72 Q66 78 57 104 Q68 116 84 121 Q90 98 99 86 Z" fill={shirt} />
      <path d="M170 72 Q194 78 203 104 Q192 116 176 121 Q170 98 161 86 Z" fill={shirt} />
      <path d="M60 101 Q70 112 83 117 M200 101 Q190 112 177 117" fill="none" stroke="#ff6b4a" strokeWidth="3" strokeLinecap="round" />
      {/* ياقة وتفاصيل قماش خفيفة */}
      {back
        ? <path d="M114 64 Q130 71 146 64" fill="none" stroke="#0b3d52" strokeWidth="3" strokeLinecap="round" />
        : <path d="M114 64 Q130 80 146 64" fill="none" stroke="#0b3d52" strokeWidth="3" strokeLinecap="round" />}
      {back ? (
        <path d="M130 78 L130 172" stroke="#0b3d52" strokeWidth="1.6" opacity="0.5" strokeLinecap="round" />
      ) : (
        <g fill="none" stroke="#0b3d52" strokeWidth="1.6" opacity="0.45" strokeLinecap="round">
          <path d="M98 104 Q114 114 128 106" />
          <path d="M162 104 Q146 114 132 106" />
          <path d="M104 138 Q130 146 156 138" />
        </g>
      )}
      <path d="M87 172 L173 172 L173 180 L87 180 Z" fill="#0b3d52" opacity="0.55" />

      {/* الشورت حتى قرب الركبة */}
      <path d="M87 180 L173 180 L171 258 Q156 264 140 260 L132 222 Q130 216 128 222 L120 260 Q104 264 89 258 Z" fill={shorts} />
      <path d="M87 180 L173 180 L173 190 L87 190 Z" fill="#18263c" />
      <path d="M90 192 L90 254 M170 192 L170 254" stroke="#ff6b4a" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      {back
        ? <g fill="none" stroke="#18263c" strokeWidth="1.6"><rect x="98" y="198" width="20" height="16" rx="3" /><rect x="142" y="198" width="20" height="16" rx="3" /></g>
        : <path d="M92 196 Q102 204 104 214 M168 196 Q158 204 156 214" fill="none" stroke="#18263c" strokeWidth="1.6" strokeLinecap="round" />}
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

interface HistoryItem { id: number; valueCm: number; date: string }

// سجل قياسات جزء واحد: تاريخ وقيمة لكل قياس، مع تعديل القيمة وحذف بتأكيد.
function MeasurementHistory({ label, history, busy, onDelete, onUpdate }: {
  label: string;
  history: HistoryItem[];
  busy: boolean;
  onDelete: (id: number) => Promise<unknown>;
  onUpdate: (id: number, valueCm: number) => Promise<unknown>;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const rows = [...history].reverse();

  return (
    <section aria-label={`سجل قياسات ${label}`}>
      <h4 className="font-bold">سجل قياسات {label}</h4>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--dim)]">لا قياسات مسجلة لهذا الجزء بعد.</p>
      ) : (
        <ul className="mt-1 max-h-64 divide-y divide-[var(--border)] overflow-y-auto">
          {rows.map((h, idx) => {
            const older = rows[idx + 1];
            if (confirmId === h.id) {
              return (
                <li key={h.id} className="py-3">
                  <p className="text-sm font-semibold">
                    حذف قياس {h.valueCm} سم بتاريخ {fmtDate(h.date)} نهائيًا؟
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" disabled={busy}
                      aria-label={`تأكيد حذف قياس ${label} ${h.valueCm} سم بتاريخ ${fmtDate(h.date)}`}
                      onClick={() => { void onDelete(h.id).then(() => setConfirmId(null)).catch(() => undefined); }}
                      className="flex items-center gap-1.5 rounded-full bg-[var(--danger)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                      <Trash2 size={15} /> نعم، احذف
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirmId(null)}
                      aria-label="التراجع عن حذف القياس"
                      className="rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-bold disabled:opacity-50">
                      تراجع
                    </button>
                  </div>
                </li>
              );
            }
            if (editingId === h.id) {
              return (
                <li key={h.id} className="py-3">
                  <p className="text-sm text-[var(--dim)]">تعديل قياس {fmtDate(h.date)} — القيمة الحالية {h.valueCm} سم</p>
                  <form className="mt-2 flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = parseDecimal(editValue);
                      if (!editValue || Number.isNaN(n) || n < 5 || n > 300) {
                        setError("أدخل قياسًا صحيحًا بالسنتيمتر (5–300).");
                        return;
                      }
                      setError("");
                      void onUpdate(h.id, n).then(() => setEditingId(null)).catch(() => undefined);
                    }}>
                    <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold">
                      <input {...FIELDS.updateBodyMeasurement.valueCm} type="text" autoFocus
                        aria-label={`القيمة الجديدة لقياس ${label} بالسنتيمتر`} inputMode="decimal" step="0.1"
                        value={editValue} onChange={(e) => setEditValue(e.target.value)}
                        className="min-w-0 flex-1 rounded-xl border-2 border-[var(--accent)] bg-[var(--surface2)] px-3 py-2 text-center text-lg font-extrabold" />
                      سم
                    </label>
                    <button type="submit" disabled={busy}
                      aria-label={`حفظ تعديل قياس ${label} بتاريخ ${fmtDate(h.date)}`}
                      className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] disabled:opacity-50">
                      <Check size={15} /> حفظ
                    </button>
                    <button type="button" disabled={busy}
                      aria-label="إلغاء تعديل القياس"
                      onClick={() => { setEditingId(null); setError(""); }}
                      className="rounded-full bg-[var(--surface2)] px-4 py-2 text-sm font-bold disabled:opacity-50">
                      إلغاء
                    </button>
                  </form>
                  {error && <p role="alert" className="mt-2 text-sm font-semibold text-[var(--danger)]">{error}</p>}
                </li>
              );
            }
            return (
              <li key={h.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                <span className="text-sm text-[var(--dim)]">{fmtDate(h.date)}</span>
                <span className="font-extrabold">{h.valueCm} سم</span>
                {older && (
                  <span className={`text-xs font-bold ${h.valueCm > older.valueCm ? "text-[var(--warn)]" : h.valueCm < older.valueCm ? "text-[var(--good)]" : "text-[var(--dim)]"}`}>
                    {h.valueCm > older.valueCm ? "+" : ""}{(h.valueCm - older.valueCm).toFixed(1)}
                  </span>
                )}
                <span className="ms-auto flex gap-2">
                  <button type="button" disabled={busy}
                    aria-label={`تعديل قياس ${label} ${h.valueCm} سم بتاريخ ${fmtDate(h.date)}`}
                    onClick={() => { setEditingId(h.id); setEditValue(String(h.valueCm)); setConfirmId(null); setError(""); }}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-1.5 text-sm font-bold text-[var(--accent)] disabled:opacity-50">
                    <Pencil size={14} /> تعديل
                  </button>
                  <button type="button" disabled={busy}
                    aria-label={`حذف قياس ${label} ${h.valueCm} سم بتاريخ ${fmtDate(h.date)}`}
                    onClick={() => { setConfirmId(h.id); setEditingId(null); setError(""); }}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--surface2)] px-3.5 py-1.5 text-sm font-bold text-[var(--danger)] disabled:opacity-50">
                    <Trash2 size={14} /> حذف
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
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
    mutationFn: () => api.addBodyMeasurement({ part: selected, valueCm: parseDecimal(value), date }),
    onSuccess: () => { invalidate(); setValue(""); setEntryOpen(false); onNotice("سُجّل القياس."); },
    onError: () => setError("تعذّر حفظ القياس الآن. تحقق من الاتصال واضغط «احفظ» مرة أخرى؛ لم يُحفظ شيء بعد."),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteBodyMeasurement({ id }),
    onSuccess: () => { invalidate(); onNotice("حُذف القياس، وتحدّث قبل/بعد والجدول."); },
    onError: () => onNotice("تعذّر حذف القياس."),
  });
  const update = useMutation({
    mutationFn: (v: { id: number; valueCm: number }) => api.updateBodyMeasurement(v),
    onSuccess: () => { invalidate(); onNotice("عُدّل القياس، وتحدّث قبل/بعد والجدول."); },
    onError: () => onNotice("تعذّر تعديل القياس."),
  });
  const addWeight = useMutation({
    mutationFn: () => api.addMeasurement({ date, weightKg: parseDecimal(weight), waistCm: null }),
    onSuccess: () => { invalidate(); setWeight(""); setEntryOpen(false); onNotice("سُجّل الوزن، ويظهر في تبويب التقدم."); },
    onError: () => setError("تعذّر حفظ الوزن الآن. تحقق من الاتصال وحاول مرة أخرى؛ لم يُحفظ شيء بعد."),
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
    // تاريخ اليوم لحظة الفتح، لا تاريخ بقاء الصفحة مفتوحة منذ أمس
    if (openEntry) { setDate(todayKey()); setEntryOpen(true); }
  };
  const openWeightEntry = () => { setEntryKind("weight"); setError(""); setDate(todayKey()); setEntryOpen(true); };
  const closeEntry = () => { setEntryOpen(false); setValue(""); setError(""); };

  // تسميات خارج الجسم على الجانبين: كل تسمية في صفها وحدها،
  // وخط إرشادي رفيع يصلها بموضع القياس دون أن يمر فوق أي تسمية أخرى.
  const sideLabels: {
    group: string; text: string; side: "left" | "right"; y: number;
    from: [number, number]; parts: PartKey[]; color: string;
  }[] = [
    { group: "neck", text: "الرقبة", side: "left", y: 60, from: [117, 60], parts: ["neck"], color: "#f59e0b" },
    { group: "shoulders", text: "الكتفان", side: "right", y: 84, from: [174, 84], parts: ["shoulders"], color: "#38bdf8" },
    ...(view === "front"
      ? [{ group: "chest", text: "الصدر", side: "right" as const, y: 112, from: [168, 112] as [number, number], parts: ["chest"] as PartKey[], color: "#f472b6" }]
      : []),
    { group: "arm", text: "الذراع", side: "left", y: 118, from: [62, 118],
      parts: view === "front" ? ["arm_r_relaxed", "arm_r_flexed"] : ["arm_l_relaxed", "arm_l_flexed"], color: "#a78bfa" },
    { group: "waist", text: "الخصر", side: "left", y: 158, from: [98, 158], parts: ["waist"], color: "#ff6b4a" },
    { group: "forearm", text: "الساعد", side: "right", y: 168, from: [202, 168],
      parts: view === "front" ? ["forearm_l"] : ["forearm_r"], color: "#34d399" },
    { group: "hips", text: "الورك", side: "right", y: 198, from: [168, 198], parts: ["hips"], color: "#facc15" },
    { group: "thigh", text: "الفخذ", side: "left", y: 246, from: [92, 246],
      parts: view === "front" ? ["thigh_r"] : ["thigh_l"], color: "#60a5fa" },
    { group: "calf", text: "السمانة", side: "right", y: 330, from: [164, 330],
      parts: view === "front" ? ["calf_l"] : ["calf_r"], color: "#2dd4bf" },
  ];

  const shownFor = (parts: PartKey[], mode: "before" | "after") => {
    const merged = parts
      .flatMap((part) => byPart.get(part) ?? [])
      .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
    return mode === "after" ? merged[merged.length - 1] : merged[merged.length - 2];
  };

  const renderFigure = (mode: "before" | "after") => (
    <figure className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[radial-gradient(120%_90%_at_50%_0%,#1d2c47_0%,#141f33_55%,#101827_100%)] px-1 pb-1 pt-2">
      <figcaption className="mb-0.5 flex items-center justify-center gap-1.5 text-base font-extrabold">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${mode === "after" ? "bg-[var(--accent)]" : "bg-[var(--dim)]"}`} />
        <span className={mode === "after" ? "text-[var(--accent)]" : "text-[var(--dim)]"}>
          {mode === "before" ? "قبل" : "بعد"}
        </span>
      </figcaption>
      <svg viewBox="0 0 260 392" className="block w-full" role="group"
        aria-label={`جسم ${mode === "before" ? "قبل" : "بعد"} ${view === "front" ? "الأمامي" : "الخلفي"}`}>
        {/* الخطوط الإرشادية أولًا: يغطي الجسم أوسطها فلا تعبر فوقه */}
        {sideLabels.map((lab) => (
          <line key={`leader-${lab.group}`} pointerEvents="none"
            x1={lab.side === "left" ? 46 : 214} y1={lab.y} x2={lab.from[0]} y2={lab.from[1]}
            stroke={lab.color} strokeWidth="1" strokeDasharray="2.5 3" opacity="0.65" strokeLinecap="round" />
        ))}
        <BodySilhouette back={view === "back"} uid={`${mode}-${view}`} />
        {/* خطوط شريط القياس الرفيعة عند مواضعها الصحيحة */}
        {HOTSPOTS.map((spot) => {
          if (!spot.tape) return null;
          if (view === "back" && !spot.back) return null;
          const [x1, y1, x2, y2] = spot.tape;
          const mx = (v: number) => (view === "back" ? 260 - v : v);
          const active = spot.parts.includes(selected);
          return (
            <g key={`tape-${spot.group}`} pointerEvents="none">
              <line x1={mx(x1)} y1={y1} x2={mx(x2)} y2={y2}
                stroke="#0e1420" strokeWidth={active ? 5 : 4} strokeLinecap="round" opacity="0.45" />
              <line x1={mx(x1)} y1={y1} x2={mx(x2)} y2={y2}
                stroke={spot.color} strokeWidth={active ? 3 : 2} strokeLinecap="round"
                opacity={active ? 1 : 0.9} className={active ? "animate-pulse" : undefined} />
            </g>
          );
        })}
        {/* نقاط لمس صغيرة واضحة، ومساحة لمس واسعة غير مرئية حولها */}
        {HOTSPOTS.map((spot) => {
          const points = view === "front" ? spot.front : spot.back;
          if (!points) return null;
          const active = spot.parts.includes(selected);
          const shown = shownFor(spot.parts, mode);
          return points.map(([x, y], i) => (
            <g key={`${spot.group}-${i}`}>
              <circle cx={x} cy={y} r={active ? 5.5 : 4} pointerEvents="none"
                fill={active ? "var(--accent)" : shown ? spot.color : "#e8edf5"}
                stroke="#0e1420" strokeWidth="1.6" />
              <circle cx={x} cy={y} r="20" fill="transparent" role="button" tabIndex={0}
                aria-label={`إدخال قياس ${spot.label}${points.length > 1 ? ` نقطة ${i + 1}` : ""} في جسم ${mode === "before" ? "قبل" : "بعد"}${shown ? `، القياس المعروض ${shown.valueCm} سم` : ""}`}
                className="cursor-pointer"
                onClick={() => pick(spot.parts[0]!)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(spot.parts[0]!); } }} />
            </g>
          ));
        })}
        {/* التسميات خارج الجسم، والنقر عليها يفتح الإدخال أيضًا */}
        {sideLabels.map((lab) => {
          const active = lab.parts.includes(selected);
          const shown = shownFor(lab.parts, mode);
          const x = lab.side === "left" ? 3 : 257;
          return (
            <g key={`label-${lab.group}`} className="cursor-pointer"
              role="button" tabIndex={0}
              aria-label={`إدخال قياس ${lab.text} في جسم ${mode === "before" ? "قبل" : "بعد"}${shown ? `، القياس المعروض ${shown.valueCm} سم` : ""}`}
              onClick={() => pick(lab.parts[0]!)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(lab.parts[0]!); } }}>
              <rect x={lab.side === "left" ? 0 : 212} y={lab.y - 13} width="48" height="26" fill="transparent" />
              <circle cx={lab.side === "left" ? 46 : 214} cy={lab.y} r="2.2" fill={lab.color} pointerEvents="none" />
              <text x={x} y={shown ? lab.y - 1 : lab.y + 4} pointerEvents="none" direction="ltr"
                textAnchor={lab.side === "left" ? "start" : "end"}
                fontSize="13.5" fontWeight="800"
                fill={active ? "var(--accent)" : "var(--text)"}>
                {lab.text}
              </text>
              {shown && (
                <text x={x} y={lab.y + 13} pointerEvents="none" direction="ltr"
                  textAnchor={lab.side === "left" ? "start" : "end"}
                  fontSize="11.5" fontWeight="800" fill={lab.color}>
                  {shown.valueCm} سم
                </text>
              )}
            </g>
          );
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
          «قبل» يعرض القياس السابق و«بعد» آخر قياس، والخطوط الملونة الرفيعة على الجسم هي أماكن شريط القياس الصحيحة، والتسميات على الجانبين.
          انقر أي نقطة أو أي حقل في الجدول تحت، وستفتح نافذة القياس: منها تدخل قياسًا جديدًا وتعدّل أو تحذف أي قياس سابق. اليمين واليسار من جهة جسمك أنت.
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

        {history.length > 0 && !entryOpen && (
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <MeasurementHistory label={def.label} history={history}
              busy={remove.isPending || update.isPending}
              onDelete={(id) => remove.mutateAsync(id)}
              onUpdate={(id, valueCm) => update.mutateAsync({ id, valueCm })} />
          </div>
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
            const n = parseDecimal(weight);
            if (!weight || Number.isNaN(n) || n < 30 || n > 300) {
              setError("أدخل وزنًا صحيحًا بالكيلوغرام (30–300).");
              return;
            }
            setError("");
            addWeight.mutate();
          }}>
          <input {...FIELDS.addMeasurement.weightKg} type="text" aria-label="الوزن بالكيلوغرام" inputMode="decimal" step="0.1"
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
            className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-[var(--surface)] p-5 pb-safe shadow-2xl"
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
            {entryKind === "part" && (
              <div className="mt-4 border-t border-[var(--border)] pt-3">
                <MeasurementHistory label={def.label} history={history}
                  busy={remove.isPending || update.isPending}
                  onDelete={(id) => remove.mutateAsync(id)}
                  onUpdate={(id, valueCm) => update.mutateAsync({ id, valueCm })} />
                <p className="mt-2 text-xs text-[var(--dim)]">كتبت قياسًا بالخطأ؟ عدّل قيمته أو احذفه من السجل، ويتحدث قبل/بعد والجدول فورًا.</p>
              </div>
            )}
            <form className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                  setError("اختر تاريخ القياس أولًا.");
                  return;
                }
                if (entryKind === "weight") {
                  const n = parseDecimal(weight);
                  if (!weight || Number.isNaN(n) || n < 30 || n > 300) {
                    setError("أدخل وزنًا صحيحًا بالكيلوغرام (30–300).");
                    return;
                  }
                  setError("");
                  addWeight.mutate();
                  return;
                }
                const n = parseDecimal(value);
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
                  <input {...FIELDS.addMeasurement.weightKg} type="text" autoFocus
                    aria-label="الوزن بالكيلوغرام" inputMode="decimal" step="0.1"
                    value={weight} placeholder="مثال: 93"
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface2)] px-4 py-4 text-center text-2xl font-extrabold" />
                ) : (
                  <input {...FIELDS.addBodyMeasurement.valueCm} type="text"
                    aria-label={`قياس ${def.label} بالسنتيمتر`} inputMode="decimal" step="0.1"
                    value={value} placeholder="مثال: 110"
                    onChange={(e) => setValue(e.target.value)}
                    className="w-full rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface2)] px-4 py-4 text-center text-2xl font-extrabold" />
                )}
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-semibold text-[var(--dim)]">التاريخ</span>
                <input aria-label="تاريخ القياس" type="date" value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3 text-center" />
                {date > todayKey() && (
                  <span className="mt-1 block text-xs text-[var(--dim)]">
                    هذا التاريخ بعد تاريخ جهازك الحالي (اختلاف منطقة زمنية)، وسيُحفظ كما اخترته.
                  </span>
                )}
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
