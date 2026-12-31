import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Pause, Play, Wind, X } from "lucide-react";
import type { Exercise } from "./workout";

// حركة توضيحية مرسومة داخل التطبيق (SVG متحرك) لكل تمرين — لا فيديوهات خارجية.
// كل نمط وضعيتان (بداية/نهاية) تُدمجان بسلاسة ذهابًا وإيابًا بإيقاع التمبو.

type Pt = [number, number];
interface Pose {
  head: Pt; shoulder: Pt; elbow: Pt; wrist: Pt;
  hip: Pt; knee: Pt; ankle: Pt;
  elbow2?: Pt; wrist2?: Pt; knee2?: Pt; ankle2?: Pt;
}
interface Pattern {
  a: Pose; b: Pose;
  equip: "bench" | "incline" | "seat" | "cable" | "cableHigh" | "bar" | "sled" | "press" | "treadmill" | "none";
  anchor?: Pt; // نقطة الكيبل
  dumbbell?: boolean;
}

const stand: Pick<Pose, "head" | "shoulder" | "hip" | "knee" | "ankle"> = {
  head: [92, 30], shoulder: [92, 48], hip: [92, 88], knee: [94, 114], ankle: [94, 142],
};
const sit: Pick<Pose, "head" | "shoulder" | "hip" | "knee" | "ankle"> = {
  head: [88, 32], shoulder: [88, 50], hip: [88, 92], knee: [114, 94], ankle: [114, 124],
};

const PATTERNS: Record<string, Pattern> = {
  chestPress: {
    equip: "bench", dumbbell: true,
    a: { head: [44, 86], shoulder: [58, 90], elbow: [46, 76], wrist: [60, 62], hip: [96, 94], knee: [120, 92], ankle: [122, 124] },
    b: { head: [44, 86], shoulder: [58, 90], elbow: [60, 68], wrist: [60, 42], hip: [96, 94], knee: [120, 92], ankle: [122, 124] },
  },
  inclinePress: {
    equip: "incline", dumbbell: true,
    a: { head: [40, 64], shoulder: [54, 74], elbow: [42, 60], wrist: [56, 46], hip: [90, 100], knee: [116, 98], ankle: [118, 128] },
    b: { head: [40, 64], shoulder: [54, 74], elbow: [56, 54], wrist: [54, 28], hip: [90, 100], knee: [116, 98], ankle: [118, 128] },
  },
  fly: {
    equip: "bench", dumbbell: true,
    a: { head: [44, 86], shoulder: [58, 90], elbow: [44, 72], wrist: [30, 54], hip: [96, 94], knee: [120, 92], ankle: [122, 124] },
    b: { head: [44, 86], shoulder: [58, 90], elbow: [58, 64], wrist: [62, 40], hip: [96, 94], knee: [120, 92], ankle: [122, 124] },
  },
  shoulderPress: {
    equip: "seat", dumbbell: true,
    a: { ...sit, elbow: [70, 62], wrist: [70, 42] },
    b: { ...sit, elbow: [86, 38], wrist: [88, 14] },
  },
  lateralRaise: {
    equip: "none", dumbbell: true,
    a: { ...stand, elbow: [98, 74], wrist: [102, 100], elbow2: [86, 74], wrist2: [82, 100] },
    b: { ...stand, elbow: [120, 56], wrist: [146, 52], elbow2: [64, 56], wrist2: [38, 52] },
  },
  frontRaise: {
    equip: "none", dumbbell: true,
    a: { ...stand, elbow: [96, 74], wrist: [100, 100] },
    b: { ...stand, elbow: [112, 60], wrist: [136, 54] },
  },
  pushdown: {
    equip: "cableHigh", anchor: [150, 18],
    a: { ...stand, elbow: [94, 74], wrist: [116, 76] },
    b: { ...stand, elbow: [94, 74], wrist: [98, 102] },
  },
  french: {
    equip: "none", dumbbell: true,
    a: { ...stand, elbow: [98, 36], wrist: [82, 56] },
    b: { ...stand, elbow: [98, 36], wrist: [100, 10] },
  },
  latPulldown: {
    equip: "cableHigh", anchor: [128, 14],
    a: { ...sit, elbow: [98, 38], wrist: [122, 20] },
    b: { ...sit, elbow: [80, 64], wrist: [102, 50] },
  },
  tbarRow: {
    equip: "none",
    a: { head: [126, 52], shoulder: [114, 60], elbow: [114, 84], wrist: [114, 108], hip: [78, 86], knee: [82, 114], ankle: [82, 142] },
    b: { head: [126, 52], shoulder: [114, 60], elbow: [92, 72], wrist: [104, 90], hip: [78, 86], knee: [82, 114], ankle: [82, 142] },
  },
  cableRow: {
    equip: "cable", anchor: [168, 92],
    a: { head: [84, 34], shoulder: [84, 52], elbow: [108, 84], wrist: [134, 86], hip: [84, 92], knee: [122, 100], ankle: [152, 106] },
    b: { head: [84, 34], shoulder: [84, 52], elbow: [80, 90], wrist: [104, 88], hip: [84, 92], knee: [122, 100], ankle: [152, 106] },
  },
  facePull: {
    equip: "cableHigh", anchor: [166, 44],
    a: { ...stand, elbow: [118, 56], wrist: [142, 50] },
    b: { ...stand, elbow: [78, 42], wrist: [102, 46] },
  },
  curl: {
    equip: "none", dumbbell: true,
    a: { ...stand, elbow: [94, 76], wrist: [98, 102] },
    b: { ...stand, elbow: [94, 76], wrist: [110, 56] },
  },
  hackSquat: {
    equip: "sled",
    a: { head: [88, 28], shoulder: [88, 46], elbow: [96, 68], wrist: [104, 88], hip: [90, 86], knee: [94, 114], ankle: [96, 142] },
    b: { head: [72, 48], shoulder: [74, 66], elbow: [84, 86], wrist: [92, 104], hip: [74, 104], knee: [106, 112], ankle: [98, 142] },
  },
  legPress: {
    equip: "press",
    a: { head: [42, 62], shoulder: [54, 74], elbow: [64, 92], wrist: [80, 100], hip: [68, 102], knee: [96, 82], ankle: [120, 64] },
    b: { head: [42, 62], shoulder: [54, 74], elbow: [64, 92], wrist: [80, 100], hip: [68, 102], knee: [112, 94], ankle: [144, 82] },
  },
  legExtension: {
    equip: "seat",
    a: { ...sit, elbow: [84, 76], wrist: [92, 96], knee: [112, 94], ankle: [112, 124] },
    b: { ...sit, elbow: [84, 76], wrist: [92, 96], knee: [112, 94], ankle: [142, 92] },
  },
  legCurl: {
    equip: "seat",
    a: { ...sit, elbow: [84, 76], wrist: [92, 96], knee: [112, 94], ankle: [142, 92] },
    b: { ...sit, elbow: [84, 76], wrist: [92, 96], knee: [112, 94], ankle: [114, 124] },
  },
  calfRaise: {
    equip: "none",
    a: { ...stand, elbow: [96, 72], wrist: [108, 92] },
    b: { head: [92, 22], shoulder: [92, 40], elbow: [96, 64], wrist: [108, 84], hip: [92, 80], knee: [94, 106], ankle: [92, 130] },
  },
  abs: {
    equip: "bar",
    a: { head: [100, 26], shoulder: [100, 44], elbow: [100, 26], wrist: [100, 10], hip: [100, 84], knee: [102, 110], ankle: [102, 136] },
    b: { head: [100, 26], shoulder: [100, 44], elbow: [100, 26], wrist: [100, 10], hip: [100, 84], knee: [126, 88], ankle: [114, 112] },
  },
  walk: {
    equip: "treadmill",
    a: { head: [94, 28], shoulder: [94, 46], elbow: [84, 68], wrist: [96, 86], hip: [94, 86], knee: [112, 106], ankle: [126, 130], knee2: [82, 108], ankle2: [68, 128], elbow2: [104, 68], wrist2: [92, 86] },
    b: { head: [94, 28], shoulder: [94, 46], elbow: [104, 68], wrist: [92, 86], hip: [94, 86], knee: [82, 108], ankle: [68, 128], knee2: [112, 106], ankle2: [126, 130], elbow2: [84, 68], wrist2: [96, 86] },
  },
};

function patternFor(name: string): Pattern {
  if (/مشي|إطالات/.test(name)) return PATTERNS.walk!;
  if (/ضغط أرضي/.test(name)) return PATTERNS.chestPress!;
  if (/سكوات بوزن|لانجز/.test(name)) return PATTERNS.hackSquat!;
  if (/جسر/.test(name)) return PATTERNS.legCurl!;
  if (/بلانك/.test(name)) return PATTERNS.abs!;
  if (/هاك/.test(name)) return PATTERNS.hackSquat!;
  if (/مكبس/.test(name)) return PATTERNS.legPress!;
  if (/تجميع/.test(name)) return PATTERNS.fly!;
  if (/صدر مستو/.test(name)) return PATTERNS.chestPress!;
  if (/صدر عال/.test(name)) return PATTERNS.inclinePress!;
  if (/ضغط أكتاف/.test(name)) return PATTERNS.shoulderPress!;
  if (/كتف جانبي/.test(name)) return PATTERNS.lateralRaise!;
  if (/كتف أمامي/.test(name)) return PATTERNS.frontRaise!;
  if (/تراي مسطرة/.test(name)) return PATTERNS.pushdown!;
  if (/تراي فرنسي/.test(name)) return PATTERNS.french!;
  if (/لات/.test(name)) return PATTERNS.latPulldown!;
  if (/تي بار/.test(name)) return PATTERNS.tbarRow!;
  if (/سحب ضيق/.test(name)) return PATTERNS.cableRow!;
  if (/كتف خلفي/.test(name)) return PATTERNS.facePull!;
  if (/همر/.test(name)) return PATTERNS.curl!;
  if (/تمرين باي/.test(name)) return PATTERNS.curl!;
  if (/رفرفة أمامي/.test(name)) return PATTERNS.legExtension!;
  if (/رفرفة خلفي/.test(name)) return PATTERNS.legCurl!;
  if (/بطات|سمانة/.test(name)) return PATTERNS.calfRaise!;
  if (/بطن/.test(name)) return PATTERNS.abs!;
  return PATTERNS.chestPress!;
}

interface Steps { start: string; move: string; breath: string; mistakes: string[] }

function stepsFor(name: string): Steps {
  if (/ضغط أرضي/.test(name)) return {
    start: "يدان تحت الكتفين وجسم مستقيم من الرأس للكعب؛ أو قف أمام حائط بمسافة ذراع إن اخترت النسخة الخفيفة.",
    move: "انزل بثني الكوعين حتى يقترب الصدر من الأرض/الحائط، ثم ادفع حتى قرب استقامة الذراع.",
    breath: "اشهق عند النزول، وازفر عند الدفع.",
    mistakes: ["ترهل الورك للأسفل", "رفع الورك عاليًا كالخيمة", "حبس النفس"],
  };
  if (/سكوات بوزن/.test(name)) return {
    start: "قدمان بعرض الكتفين وذراعان للأمام للتوازن، وكرسي خلفك إن أردت حدًا للعمق.",
    move: "انزل بالورك للخلف والأسفل حتى زاوية مريحة، ثم قف بدفع كامل القدم دون قفل الركبة.",
    breath: "اشهق عند النزول، وازفر عند الوقوف.",
    mistakes: ["انهيار الركبتين للداخل", "رفع الكعبين عن الأرض", "تقويس أسفل الظهر في العمق"],
  };
  if (/جسر/.test(name)) return {
    start: "مستلقٍ على ظهرك، ركبتان مثنيتان وقدمان ثابتتان قرب الورك.",
    move: "ارفع الورك حتى يستقيم الجسم من الركبة للكتف واعصر الأرداف ثانية، ثم انزل ببطء.",
    breath: "ازفر عند رفع الورك، واشهق عند النزول.",
    mistakes: ["تقويس أسفل الظهر بدل عصر الأرداف", "دفع بالكعبين فقط مع رفع أصابع القدم"],
  };
  if (/بلانك/.test(name)) return {
    start: "ساعدان على الأرض تحت الكتفين وجسم مستقيم من الرأس للكعب.",
    move: "ثبّت الوضعية مع شد البطن والأرداف طوال المدة، وتوقف إن ترهل الورك.",
    breath: "تنفس منتظم هادئ، لا تحبس نفسك.",
    mistakes: ["ترهل الورك للأسفل", "رفع الورك عاليًا", "إطالة المدة بتقنية منهارة"],
  };
  if (/إطالات/.test(name)) return {
    start: "وضعية مريحة ثابتة لكل عضلة دون ألم حاد.",
    move: "ثبّت كل إطالة 20–30 ثانية بشد خفيف، دون ارتداد أو دفع قاسٍ.",
    breath: "تنفس بطيء عميق أثناء الثبات.",
    mistakes: ["الارتداد أثناء الإطالة", "الوصول لألم حاد في مفصل"],
  };
  if (/لانجز/.test(name)) return {
    start: "قف مستقيمًا وقدماك بعرض الورك، ويداك على خصرك أو بجانبك للتوازن.",
    move: "اخطُ خطوة واسعة للأمام وانزل حتى تقترب الركبة الخلفية من الأرض، ثم ادفع بالقدم الأمامية وبدّل الرجل مع كل خطوة.",
    breath: "اشهق عند النزول، وازفر عند الدفع.",
    mistakes: ["ركبة أمامية تتجاوز أصابع القدم بكثير", "ميل الجذع للأمام", "خطوة قصيرة تضغط الركبة"],
  };
  if (/مشي/.test(name)) return {
    start: "على السير: ميل 8–12٪. في الحي: أرض مستوية. سرعة مشي سريع تستطيع معها الكلام بجمل قصيرة.",
    move: "خطوات طبيعية وذراعان تتأرجحان، دون إمساك المقابض أو الاتكاء عليها.",
    breath: "تنفس منتظم من الأنف والفم، لا تحبس نفسك.",
    mistakes: ["الاتكاء على المقابض يلغي فائدة الميل", "سرعة عالية تتحول لهرولة مرهقة للمفاصل"],
  };
  if (/صدر/.test(name) && !/تجميع/.test(name)) return {
    start: "ظهرك ملتصق بالمقعد، لوحا الكتف مضمومان، والقدمان ثابتتان على الأرض.",
    move: "ادفع المقبضين للأمام/الأعلى حتى قرب استقامة الذراع دون قفل الكوع، ثم انزل ببطء 2–3 ثوانٍ حتى تمدد الصدر.",
    breath: "ازفر أثناء الدفع، واشهق أثناء النزول.",
    mistakes: ["رفع الظهر عن المقعد", "نزول سريع بلا تحكم", "قفل الكوع بعنف في الأعلى"],
  };
  if (/تجميع/.test(name)) return {
    start: "المقعد بحيث المقبضان بمستوى الصدر، وكوعان مثنيان قليلًا وثابتان.",
    move: "اجمع الذراعين أمام الصدر كأنك تحتضن برميلًا، اعصر ثانية، ثم افتح ببطء حتى تمدد خفيف.",
    breath: "ازفر عند الجمع، واشهق عند الفتح.",
    mistakes: ["ثني الكوع وتحويلها لضغط", "فتح مفرط يؤلم الكتف", "وزن ثقيل يسرق الحركة من الصدر"],
  };
  if (/ضغط أكتاف/.test(name)) return {
    start: "جالس وظهرك مسنود، المقبضان بمستوى الأذنين والبطن مشدود.",
    move: "ادفع للأعلى حتى قرب استقامة الذراع، ثم انزل ببطء لمستوى الأذن.",
    breath: "ازفر أثناء الدفع للأعلى، واشهق عند النزول.",
    mistakes: ["تقويس أسفل الظهر", "النزول أسفل مستوى الأذن بوزن ثقيل"],
  };
  if (/كتف جانبي|كتف أمامي/.test(name)) return {
    start: "واقف بثبات، دمبل بكل يد، وكوعان مثنيان قليلًا.",
    move: "ارفع الذراعين حتى مستوى الكتف بقيادة الكوع، ثم انزل ببطء دون أن ترتاح في الأسفل.",
    breath: "ازفر عند الرفع، واشهق عند النزول.",
    mistakes: ["التأرجح بالجسم لدفع الوزن", "رفع أعلى من الكتف", "وزن أثقل من قدرة الكتف الجانبي"],
  };
  if (/تراي مسطرة/.test(name)) return {
    start: "كوعان ملتصقان بجانبي الجسم، والمسطرة أمام الفخذين.",
    move: "مدّ الساعدين للأسفل حتى استقامة الذراع واعصر الترايسبس، ثم اصعد ببطء دون تحرك الكوع.",
    breath: "ازفر عند المد للأسفل، واشهق عند الصعود.",
    mistakes: ["ابتعاد الكوعين عن الجسم", "الانحناء بالجذع للمساعدة"],
  };
  if (/تراي فرنسي/.test(name)) return {
    start: "الوزن فوق الرأس والكوعان موجهان للأمام وقريبان من الرأس.",
    move: "انزل بالوزن خلف الرأس بثني الكوع فقط، ثم مدّ للأعلى دون فتح الكوعين للخارج.",
    breath: "اشهق عند النزول خلف الرأس، وازفر عند المد.",
    mistakes: ["فتح الكوعين للجانبين", "تحريك الكتف بدل الكوع", "وزن يضغط على مفصل الكوع"],
  };
  if (/لات/.test(name)) return {
    start: "قبضة واسعة، صدر مرفوع، وميل خفيف جدًا للخلف من الورك.",
    move: "اسحب البار لأعلى الصدر بقيادة الكوعين للأسفل والخلف، اعصر المجنص، ثم اصعد ببطء حتى تمدد كامل.",
    breath: "ازفر عند السحب للأسفل، واشهق عند الصعود.",
    mistakes: ["سحب البار خلف الرقبة", "التأرجح بالجذع", "قبضة بالإبهام تشد الساعد أكثر من الظهر"],
  };
  if (/تي بار|سحب ضيق/.test(name)) return {
    start: "صدر مرفوع وظهر مستقيم، والذراعان ممدودتان مع تمدد في الظهر.",
    move: "اسحب المقبض نحو البطن بقيادة الكوعين للخلف، اعصر لوحي الكتف، ثم عد ببطء.",
    breath: "ازفر عند السحب، واشهق عند العودة.",
    mistakes: ["تقويس الظهر", "سحب بالذراعين فقط دون ضم لوحي الكتف", "مدى قصير بلا تمدد"],
  };
  if (/كتف خلفي/.test(name)) return {
    start: "حبل بمستوى الوجه، وخطوة للخلف وذراعان ممدودتان.",
    move: "اسحب الحبل نحو الجبهة مع فتح الكوعين للجانبين وتدوير اليدين للخارج، ثم عد ببطء.",
    breath: "ازفر عند السحب للوجه، واشهق عند العودة.",
    mistakes: ["وزن ثقيل يحوّلها لسحب ظهر", "خفض الكوعين أسفل الكتف"],
  };
  if (/باي|همر/.test(name)) return {
    start: "كوعان ثابتان بجانب الجسم، ووقفة ثابتة دون تأرجح.",
    move: "اثنِ الكوع وارفع الوزن حتى انقباض البايسبس، ثم انزل ببطء حتى قرب الاستقامة.",
    breath: "ازفر عند الرفع، واشهق عند النزول.",
    mistakes: ["تأرجح الجذع", "تقدم الكوع للأمام في الأعلى", "نزول سريع بلا تحكم"],
  };
  if (/هاك|مكبس/.test(name)) return {
    start: "قدمان بعرض الكتفين على المنصة، وظهر وورك ملتصقان بالمقعد.",
    move: "انزل بثني الركبتين والورك حتى زاوية مريحة دون رفع الورك، ثم ادفع بكامل القدم دون قفل الركبة.",
    breath: "اشهق عند النزول، وازفر أثناء الدفع.",
    mistakes: ["قفل الركبة في الأعلى", "رفع الورك عن المقعد في الأسفل", "ركبتان تنهاران للداخل"],
  };
  if (/رفرفة أمامي/.test(name)) return {
    start: "محور الجهاز بمحاذاة الركبة، ووسادة الساق فوق الكاحل مباشرة.",
    move: "مدّ الركبتين حتى الاستقامة واعصر الفخذ الأمامي ثانية، ثم انزل ببطء دون إسقاط الوزن.",
    breath: "ازفر عند المد، واشهق عند النزول.",
    mistakes: ["رفع الورك عن المقعد", "تأرجح الوزن بقوة الدفع"],
  };
  if (/رفرفة خلفي/.test(name)) return {
    start: "محور الجهاز بمحاذاة الركبة، والوسادة خلف الساق أسفل السمانة.",
    move: "اثنِ الركبتين وساحبًا الوسادة للأسفل/الخلف حتى انقباض الفخذ الخلفي، ثم عد ببطء.",
    breath: "ازفر عند الثني، واشهق عند العودة.",
    mistakes: ["رفع الورك عن المقعد", "مدى قصير بوزن ثقيل"],
  };
  if (/بطات|سمانة/.test(name)) return {
    start: "مشط القدم على الحافة والكعب حر للأسفل، وركبتان شبه مستقيمتين.",
    move: "اصعد على أطراف الأصابع لأعلى ما تستطيع واعصر ثانية، ثم انزل ببطء حتى تمدد السمانة.",
    breath: "ازفر عند الصعود، واشهق عند النزول.",
    mistakes: ["ارتداد سريع بلا عصر", "مدى قصير لا يمدد السمانة"],
  };
  if (/بطن/.test(name)) return {
    start: "تعليق ثابت أو قبضة ثابتة، وجسم ساكن دون تأرجح.",
    move: "ارفع الركبتين نحو الصدر بثني الورك وتدوير الحوض قليلًا، ثم انزل ببطء.",
    breath: "ازفر عند رفع الركبتين، واشهق عند النزول.",
    mistakes: ["التأرجح بالجسم", "رفع بالفخذ فقط دون شد البطن"],
  };
  return {
    start: "وضعية ثابتة وظهر مستقيم قبل بدء الحركة.",
    move: "حركة كاملة المدى بتحكم: جهد في اتجاه، ونزول بطيء 2–3 ثوانٍ في العودة.",
    breath: "ازفر عند الجهد، واشهق عند العودة.",
    mistakes: ["وزن أثقل من التحكم", "مدى حركة قصير"],
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lp = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function Figure({ pattern, t }: { pattern: Pattern; t: number }) {
  const { a, b } = pattern;
  const head = lp(a.head, b.head, t);
  const shoulder = lp(a.shoulder, b.shoulder, t);
  const elbow = lp(a.elbow, b.elbow, t);
  const wrist = lp(a.wrist, b.wrist, t);
  const hip = lp(a.hip, b.hip, t);
  const knee = lp(a.knee, b.knee, t);
  const ankle = lp(a.ankle, b.ankle, t);
  const elbow2 = a.elbow2 && b.elbow2 ? lp(a.elbow2, b.elbow2, t) : null;
  const wrist2 = a.wrist2 && b.wrist2 ? lp(a.wrist2, b.wrist2, t) : null;
  const knee2 = a.knee2 && b.knee2 ? lp(a.knee2, b.knee2, t) : null;
  const ankle2 = a.ankle2 && b.ankle2 ? lp(a.ankle2, b.ankle2, t) : null;
  const line = (p: Pt, q: Pt, w: number, color: string, opacity = 1) => (
    <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={color} strokeWidth={w}
      strokeLinecap="round" opacity={opacity} />
  );
  const body = "var(--text)";
  const accent = "var(--accent)";
  return (
    <svg viewBox="0 0 200 160" className="w-full" role="img" aria-label="حركة توضيحية متحركة للتمرين">
      {/* الأرضية */}
      <line x1="8" y1="146" x2="192" y2="146" stroke="var(--border)" strokeWidth="2" strokeLinecap="round" />
      {/* الجهاز */}
      {pattern.equip === "bench" && (
        <g stroke="var(--dim)" strokeWidth="5" strokeLinecap="round">
          <line x1="28" y1="102" x2="112" y2="102" />
          <line x1="40" y1="102" x2="40" y2="144" strokeWidth="4" />
          <line x1="102" y1="102" x2="102" y2="144" strokeWidth="4" />
        </g>
      )}
      {pattern.equip === "incline" && (
        <g stroke="var(--dim)" strokeWidth="5" strokeLinecap="round">
          <line x1="30" y1="78" x2="96" y2="108" />
          <line x1="96" y1="108" x2="118" y2="108" />
          <line x1="110" y1="108" x2="110" y2="144" strokeWidth="4" />
        </g>
      )}
      {pattern.equip === "seat" && (
        <g stroke="var(--dim)" strokeWidth="5" strokeLinecap="round">
          <line x1="66" y1="100" x2="104" y2="100" />
          <line x1="68" y1="58" x2="68" y2="100" />
          <line x1="84" y1="100" x2="84" y2="144" strokeWidth="4" />
        </g>
      )}
      {(pattern.equip === "cable" || pattern.equip === "cableHigh") && (
        <g stroke="var(--dim)" strokeLinecap="round">
          <line x1="172" y1="10" x2="172" y2="144" strokeWidth="6" />
          <line x1="156" y1="144" x2="188" y2="144" strokeWidth="5" />
          {pattern.anchor && line(pattern.anchor, wrist, 2, "var(--dim)")}
        </g>
      )}
      {pattern.equip === "bar" && (
        <g stroke="var(--dim)" strokeLinecap="round">
          <line x1="56" y1="8" x2="144" y2="8" strokeWidth="5" />
          <line x1="60" y1="8" x2="60" y2="144" strokeWidth="4" />
          <line x1="140" y1="8" x2="140" y2="144" strokeWidth="4" />
        </g>
      )}
      {pattern.equip === "sled" && (
        <g stroke="var(--dim)" strokeLinecap="round">
          <line x1="52" y1="140" x2="120" y2="30" strokeWidth="4" opacity="0.6" />
          <line x1="70" y1="144" x2="132" y2="144" strokeWidth="6" />
        </g>
      )}
      {pattern.equip === "press" && (
        <g stroke="var(--dim)" strokeLinecap="round">
          <line x1="34" y1="52" x2="76" y2="110" strokeWidth="6" />
          <line x1="128" y1="40" x2="162" y2="104" strokeWidth="7" />
        </g>
      )}
      {pattern.equip === "treadmill" && (
        <g stroke="var(--dim)" strokeLinecap="round">
          <line x1="34" y1="140" x2="166" y2="122" strokeWidth="7" />
          <line x1="160" y1="122" x2="168" y2="66" strokeWidth="4" />
          <line x1="168" y1="66" x2="142" y2="70" strokeWidth="4" />
        </g>
      )}
      {/* الأطراف البعيدة */}
      {knee2 && ankle2 && <>{line(hip, knee2, 8, body, 0.35)}{line(knee2, ankle2, 7, body, 0.35)}</>}
      {elbow2 && wrist2 && <>{line(shoulder, elbow2, 7, body, 0.35)}{line(elbow2, wrist2, 6, body, 0.35)}</>}
      {/* الجذع والأطراف */}
      {line(shoulder, hip, 11, body)}
      {line(hip, knee, 9, body)}
      {line(knee, ankle, 8, body)}
      {line(shoulder, elbow, 8, accent)}
      {line(elbow, wrist, 7, accent)}
      <circle cx={head[0]} cy={head[1]} r="10" fill={body} />
      <circle cx={shoulder[0]} cy={shoulder[1]} r="5" fill={accent} />
      {pattern.dumbbell && (
        <g fill="var(--dim)">
          <rect x={wrist[0] - 3} y={wrist[1] - 8} width="6" height="16" rx="2" />
          {wrist2 && <rect x={wrist2[0] - 3} y={wrist2[1] - 8} width="6" height="16" rx="2" />}
        </g>
      )}
    </svg>
  );
}

export function ExerciseGuide({ exercise, onClose }: { exercise: Exercise; onClose: () => void }) {
  const reduced = typeof window !== "undefined"
    && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [playing, setPlaying] = useState(!reduced);
  const [t, setT] = useState(0);
  const raf = useRef<number>(0);
  const startRef = useRef<number>(0);

  useEffect(() => {
    if (!playing) return;
    const cycle = 3200; // ذهاب وإياب بإيقاع هادئ يوافق التمبو
    const tick = (now: number) => {
      if (!startRef.current) startRef.current = now - t * cycle;
      const phase = ((now - startRef.current) % cycle) / cycle;
      const tri = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      setT(tri * tri * (3 - 2 * tri)); // تنعيم عند الطرفين
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf.current); startRef.current = 0; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const steps = stepsFor(exercise.name);
  const pattern = patternFor(exercise.name);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center"
      role="dialog" aria-modal="true" aria-label={`الطريقة الصحيحة لتمرين ${exercise.name}`}
      onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[var(--bg)] p-4 pb-safe sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold">{exercise.name}</h3>
            <p className="text-sm text-[var(--dim)]">
              <span dir="ltr">{exercise.english}</span> · {exercise.muscle} · {exercise.sets}×{exercise.reps}
              {exercise.restSec > 0 ? ` · راحة ${exercise.restSec}ث` : ""}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق نافذة الطريقة الصحيحة"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface)]">
            <X size={20} />
          </button>
        </div>

        <div className="relative mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-2">
          <Figure pattern={pattern} t={t} />
          <button type="button" onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "إيقاف الحركة التوضيحية" : "تشغيل الحركة التوضيحية"}
            className="absolute bottom-3 start-3 flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--on-accent)]">
            {playing ? <Pause size={16} /> : <Play size={16} />}
            {playing ? "إيقاف" : "تشغيل"}
          </button>
          <span className="absolute bottom-3 end-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] text-white">
            حركة توضيحية مرسومة
          </span>
        </div>

        <ol className="mt-4 space-y-3 text-sm leading-6">
          <li className="flex gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-bold text-[var(--accent)]">1</span>
            <span><strong>وضعية البداية:</strong> {steps.start}</span>
          </li>
          <li className="flex gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-bold text-[var(--accent)]">2</span>
            <span><strong>الحركة:</strong> {steps.move}</span>
          </li>
          <li className="flex gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-bold text-[var(--accent)]"><Wind size={14} /></span>
            <span><strong>التنفس:</strong> {steps.breath}</span>
          </li>
        </ol>

        <div className="mt-4 rounded-[var(--radius)] bg-[var(--surface)] p-3">
          <h4 className="flex items-center gap-1.5 font-bold text-[var(--warn)]">
            <AlertTriangle size={16} /> أخطاء شائعة
          </h4>
          <ul className="mt-1.5 list-inside list-disc space-y-1 text-sm leading-6 text-[var(--dim)]">
            {steps.mistakes.map((m) => <li key={m}>{m}</li>)}
          </ul>
          <p className="mt-2 text-xs text-[var(--dim)]">
            التمبو: نزول ببطء 2–3 ثوانٍ بمدى حركي كامل. ألم حاد في مفصل = أوقف التمرين.
          </p>
        </div>
      </div>
    </div>
  );
}
