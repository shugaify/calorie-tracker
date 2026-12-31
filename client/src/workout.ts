// مكتبة تمارين Push-Pull-Legs مدمجة من جدولَي المستخدم.
// الراحة: 90 ثانية للتمارين الكبيرة و60 للعزل. التمبو: نزول 2-3 ثوانٍ.
export type Exercise = {
  name: string;
  english: string;
  muscle: string;
  sets: number;
  reps: string;
  restSec: number;
  tip?: string;
  optional?: boolean;
};
export type SplitDay = { key: string; label: string; muscles: string; exercises: Exercise[] };

const walk: Exercise = {
  name: "مشي مائل ختامي", english: "Incline Walk", muscle: "كارديو خفيف",
  sets: 1, reps: "15 دقيقة", restSec: 0,
  tip: "سير مائل بسرعة معتدلة فور إنهاء الحديد",
};

export const SPLIT_DAYS: Record<string, SplitDay> = {
  push: {
    key: "push", label: "دفع Push", muscles: "صدر · أكتاف أمامية وجانبية · ترايسبس",
    exercises: [
      { name: "صدر مستوٍ", english: "Chest Press Machine", muscle: "صدر", sets: 3, reps: "8-10", restSec: 90 },
      { name: "صدر عالٍ", english: "Incline Press", muscle: "صدر علوي", sets: 3, reps: "10-12", restSec: 90 },
      { name: "صدر تجميع / رفرفة", english: "Pec Fly Machine", muscle: "صدر", sets: 3, reps: "12-15", restSec: 60, tip: "تركيز على التمدد والتحكم" },
      { name: "ضغط أكتاف جالس", english: "Seated Shoulder Press", muscle: "كتف أمامي وجانبي", sets: 3, reps: "8-10", restSec: 90 },
      { name: "كتف جانبي", english: "Lateral Raises", muscle: "كتف جانبي", sets: 3, reps: "12-15", restSec: 60 },
      { name: "تراي مسطرة", english: "Triceps Pushdown", muscle: "ترايسبس", sets: 3, reps: "10-12", restSec: 60 },
      { name: "تراي فرنسي", english: "Overhead Triceps Extension", muscle: "ترايسبس", sets: 3, reps: "10-12", restSec: 60 },
      { name: "كتف أمامي", english: "Front Raises", muscle: "كتف أمامي", sets: 2, reps: "12", restSec: 60, optional: true, tip: "اختياري — إذا تبغى، مو ضروري" },
      walk,
    ],
  },
  pull: {
    key: "pull", label: "سحب Pull", muscles: "ظهر علوي · مجنص · بايسبس · أكتاف خلفية",
    exercises: [
      { name: "لات بول داون", english: "Lat Pulldown", muscle: "مجنص وظهر علوي", sets: 3, reps: "8-10", restSec: 90 },
      { name: "تي بار", english: "T-Bar Row", muscle: "ظهر أوسط", sets: 3, reps: "10-12", restSec: 90 },
      { name: "سحب ضيق", english: "Seated Cable Row", muscle: "ظهر", sets: 3, reps: "10-12", restSec: 90 },
      { name: "كتف خلفي / فيس بول", english: "Face Pulls", muscle: "كتف خلفي", sets: 3, reps: "15", restSec: 60, tip: "لتقوية مفصل الكتف واستقامة القوام" },
      { name: "تمرين باي", english: "Biceps Curls", muscle: "بايسبس", sets: 3, reps: "10-12", restSec: 60 },
      { name: "تمرين همر", english: "Hammer Curls", muscle: "بايسبس وساعد", sets: 3, reps: "12", restSec: 60 },
      walk,
    ],
  },
  legs: {
    key: "legs", label: "أرجل Legs", muscles: "فخذ أمامي وخلفي · سمانة · بطن",
    exercises: [
      { name: "هاك سكوات", english: "Hack Squat", muscle: "فخذ أمامي", sets: 4, reps: "10-12", restSec: 90 },
      { name: "مكبس أرجل", english: "Leg Press", muscle: "فخذ كامل", sets: 4, reps: "10-12", restSec: 90, tip: "لا تقفل الركبة" },
      { name: "رفرفة أمامي", english: "Leg Extension", muscle: "فخذ أمامي", sets: 4, reps: "12-15", restSec: 60 },
      { name: "رفرفة خلفي", english: "Leg Curl", muscle: "فخذ خلفي", sets: 4, reps: "10-12", restSec: 60 },
      { name: "بطات / سمانة", english: "Calf Raises", muscle: "سمانة", sets: 4, reps: "15", restSec: 60 },
      { name: "بطن", english: "Cable Woodchoppers / Knee Raises", muscle: "بطن", sets: 3, reps: "15", restSec: 60 },
      walk,
    ],
  },
  // أماكن التمرين: جيم (دفع/سحب/أرجل) أو منزل أو خارجي، والراحة خيار.
  // المنزل والخارجي بوزن الجسم ولا يقدّمان دورة الجيم.
  home: {
    key: "home", label: "منزل", muscles: "وزن الجسم · بلا أجهزة",
    exercises: [
      { name: "مشي خفيف في الحي", english: "Easy Walk", muscle: "كارديو خفيف", sets: 1, reps: "20-30 دقيقة", restSec: 0, tip: "سرعة تستطيع معها الكلام بجمل كاملة" },
      { name: "ضغط أرضي / على الحائط", english: "Push-up / Wall Push-up", muscle: "صدر وذراعان", sets: 3, reps: "8-15", restSec: 60, tip: "على الحائط إن كان الأرضي ثقيلًا اليوم" },
      { name: "سكوات بوزن الجسم", english: "Bodyweight Squat", muscle: "فخذ كامل", sets: 3, reps: "10-15", restSec: 60, tip: "انزل لكرسي خلفك إن أردت حدًا آمنًا للعمق" },
      { name: "جسر أرداف", english: "Glute Bridge", muscle: "أرداف وفخذ خلفي", sets: 3, reps: "12-15", restSec: 60 },
      { name: "بلانك بطن", english: "Plank", muscle: "بطن وجذع", sets: 3, reps: "20-40 ثانية", restSec: 60, tip: "جسم مستقيم من الرأس للكعب دون رفع الورك" },
      { name: "إطالات خفيفة", english: "Light Stretching", muscle: "مرونة واستشفاء", sets: 1, reps: "5-10 دقائق", restSec: 0, optional: true },
    ],
  },
  outdoor: {
    key: "outdoor", label: "خارجي", muscles: "هواء طلق · وزن الجسم",
    exercises: [
      { name: "مشي سريع", english: "Brisk Walk", muscle: "كارديو", sets: 1, reps: "20-30 دقيقة", restSec: 0, tip: "سرعة ترفع النبض وتستطيع معها الكلام بجمل قصيرة" },
      { name: "ضغط أرضي / على الحائط", english: "Push-up / Wall Push-up", muscle: "صدر وذراعان", sets: 3, reps: "8-15", restSec: 60, tip: "على مقعد أو حائط إن كان الأرضي ثقيلًا اليوم" },
      { name: "سكوات بوزن الجسم", english: "Bodyweight Squat", muscle: "فخذ كامل", sets: 3, reps: "10-15", restSec: 60 },
      { name: "لانجز مشي", english: "Walking Lunges", muscle: "فخذ وأرداف", sets: 3, reps: "10 لكل رجل", restSec: 60, tip: "خطوة واسعة وركبة أمامية فوق القدم" },
      { name: "بلانك بطن", english: "Plank", muscle: "بطن وجذع", sets: 3, reps: "20-40 ثانية", restSec: 60 },
      { name: "إطالات خفيفة", english: "Light Stretching", muscle: "مرونة واستشفاء", sets: 1, reps: "5-10 دقائق", restSec: 0, optional: true },
    ],
  },
};

// دورة الجيم Push ← Pull ← Legs تستمر بالتتابع دون ربطها بيوم أسبوع
// ثابت؛ كل يوم يختار المستخدم مكانه: جيم أو منزل أو خارجي أو راحة.
export const ROTATION = ["push", "pull", "legs"] as const;


export const WEEKDAY_LABELS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
