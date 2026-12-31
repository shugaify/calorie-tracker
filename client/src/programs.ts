// البرامج الغذائية من «دليل السعرات الحرارية لخفض الوزن» (ملف المستخدم).
// سعرات كل صنف تقدير من قائمة البدائل في الدليل: نشويات 80، حليب 120،
// بروتين 75، خضار 25، فواكه 60، دهون 45 سعرة للحصة.

export type ProgramItem = { text: string; kcal: number; protein: number };
export type ProgramMeal = { label: string; meal: "breakfast" | "lunch" | "snack" | "dinner"; items: ProgramItem[] };
export type Program = {
  kcal: number;
  servings: { milk: number; veg: number; fruit: number; starch: number; protein: number; fat: number };
  meals: ProgramMeal[];
};

const starch = (text: string, n: number): ProgramItem => ({ text, kcal: 80 * n, protein: 3 * n });
const milk = (text: string): ProgramItem => ({ text, kcal: 120, protein: 8 });
const protein = (text: string, n: number): ProgramItem => ({ text, kcal: 75 * n, protein: 7 * n });
const veg = (text: string, n: number): ProgramItem => ({ text, kcal: 25 * n, protein: 2 * n });
const fruit = (text: string): ProgramItem => ({ text, kcal: 60, protein: 0 });
const fat = (text: string): ProgramItem => ({ text, kcal: 45, protein: 0 });

type P = {
  kcal: number;
  servings: Program["servings"];
  bread: string; breadN: number;
  cheese: string; cheeseN: number;
  shaboura: boolean;
  rice: string; riceN: number;
  chicken: string; chickenN: number;
  lunchVeg: string; lunchVegN: number;
  lunchOil: boolean;
  popcorn: string | null; popcornN: number;
  eggs: string; eggsN: number;
  banana: boolean;
  dinnerOil: boolean;
};

function build(p: P): Program {
  const snack1: ProgramItem[] = [];
  if (p.shaboura) snack1.push(starch("شريحتا شابورة", 1));
  snack1.push(fruit("حبة تفاح"));
  const lunch: ProgramItem[] = [
    starch(p.rice, p.riceN),
    milk("كوب لبن"),
    protein(p.chicken, p.chickenN),
    veg(p.lunchVeg, p.lunchVegN),
  ];
  if (p.lunchOil) lunch.push(fat("ملعقة شاي زيت زيتون"));
  const snack2: ProgramItem[] = [];
  if (p.popcorn) snack2.push(starch(p.popcorn, p.popcornN));
  snack2.push(fruit("3 حبات تمر"));
  const dinner: ProgramItem[] = [
    starch("حبة صامولي", 2),
    veg("كوب سلطة", 1),
    protein(p.eggs, p.eggsN),
  ];
  if (p.banana) dinner.push(fruit("نصف حبة موز"));
  if (p.dinnerOil) dinner.push(fat("ملعقة شاي زيت زيتون"));
  return {
    kcal: p.kcal,
    servings: p.servings,
    meals: [
      {
        label: "الفطور", meal: "breakfast",
        items: [
          starch(p.bread, p.breadN),
          milk("كوب حليب"),
          protein(p.cheese, p.cheeseN),
          veg("طماطم أو خيار أو جزر", 1),
          fat("5 حبات زيتون كبيرة"),
        ],
      },
      { label: "وجبة خفيفة 1", meal: "snack", items: snack1 },
      { label: "الغداء", meal: "lunch", items: lunch },
      { label: "وجبة خفيفة 2", meal: "snack", items: snack2 },
      { label: "العشاء", meal: "dinner", items: dinner },
    ],
  };
}

const base = {
  bread: "نصف خبز عربي مفرود", breadN: 1,
  cheese: "30غ جبنة بيضاء", cheeseN: 1,
  shaboura: false,
  rice: "كوب أرز مطبوخ", riceN: 3,
  chicken: "30غ دجاج", chickenN: 1,
  lunchVeg: "كوب خضار مطبوخ", lunchVegN: 2,
  lunchOil: false,
  popcorn: null as string | null, popcornN: 0,
  eggs: "بيضة واحدة", eggsN: 1,
  banana: false,
  dinnerOil: false,
};

export const PROGRAMS: Program[] = [
  build({ ...base, kcal: 1200, servings: { milk: 2, veg: 4, fruit: 2, starch: 6, protein: 3, fat: 1 },
    rice: "ثلثا كوب أرز مطبوخ", riceN: 2 }),
  build({ ...base, kcal: 1300, servings: { milk: 2, veg: 3, fruit: 2, starch: 7, protein: 3, fat: 2 },
    lunchVeg: "نصف كوب خضار مطبوخ", lunchVegN: 1, lunchOil: true }),
  build({ ...base, kcal: 1400, servings: { milk: 2, veg: 4, fruit: 2, starch: 8, protein: 3, fat: 2 },
    lunchOil: true, popcorn: "3 أكواب فشار", popcornN: 1 }),
  build({ ...base, kcal: 1500, servings: { milk: 2, veg: 3, fruit: 3, starch: 8, protein: 4, fat: 2 },
    chicken: "60غ دجاج", chickenN: 2, lunchVeg: "نصف كوب خضار مطبوخ", lunchVegN: 1,
    lunchOil: true, popcorn: "3 أكواب فشار", popcornN: 1, banana: true }),
  build({ ...base, kcal: 1600, servings: { milk: 2, veg: 3, fruit: 3, starch: 9, protein: 4, fat: 2 },
    shaboura: true, chicken: "60غ دجاج", chickenN: 2,
    lunchVeg: "نصف كوب خضار مطبوخ", lunchVegN: 1, lunchOil: true,
    popcorn: "3 أكواب فشار", popcornN: 1, banana: true }),
  build({ ...base, kcal: 1700, servings: { milk: 2, veg: 4, fruit: 3, starch: 9, protein: 5, fat: 2 },
    shaboura: true, chicken: "90غ دجاج", chickenN: 3, lunchOil: true,
    popcorn: "3 أكواب فشار", popcornN: 1, banana: true }),
  build({ ...base, kcal: 1800, servings: { milk: 2, veg: 3, fruit: 3, starch: 10, protein: 5, fat: 3 },
    bread: "ثلاثة أرباع خبز عربي مفرود", breadN: 1.5, shaboura: true,
    chicken: "90غ دجاج", chickenN: 3, lunchVeg: "نصف كوب خضار مطبوخ", lunchVegN: 1,
    lunchOil: true, popcorn: "3 أكواب فشار", popcornN: 1, banana: true, dinnerOil: true }),
  build({ ...base, kcal: 1900, servings: { milk: 2, veg: 4, fruit: 3, starch: 10, protein: 6, fat: 3 },
    bread: "ثلاثة أرباع خبز عربي مفرود", breadN: 1.5,
    cheese: "60غ جبنة بيضاء", cheeseN: 2, shaboura: true,
    chicken: "90غ دجاج", chickenN: 3, lunchOil: true,
    popcorn: "3 أكواب فشار", popcornN: 1, banana: true, dinnerOil: true }),
  build({ ...base, kcal: 2000, servings: { milk: 2, veg: 3, fruit: 3, starch: 11, protein: 7, fat: 2 },
    bread: "ثلاثة أرباع خبز عربي مفرود", breadN: 1.5,
    cheese: "60غ جبنة بيضاء", cheeseN: 2, shaboura: true,
    chicken: "90غ دجاج", chickenN: 3, lunchVeg: "نصف كوب خضار مطبوخ", lunchVegN: 1,
    lunchOil: true, popcorn: "6 أكواب فشار", popcornN: 2,
    eggs: "بيضتان", eggsN: 2, banana: true }),
  build({ ...base, kcal: 2200, servings: { milk: 2, veg: 4, fruit: 3, starch: 11, protein: 9, fat: 3 },
    bread: "ثلاثة أرباع خبز عربي مفرود", breadN: 1.5,
    cheese: "90غ جبنة بيضاء", cheeseN: 3, shaboura: true,
    chicken: "90غ دجاج", chickenN: 3, lunchOil: true,
    popcorn: "6 أكواب فشار", popcornN: 2,
    eggs: "بيضتان", eggsN: 2, banana: true, dinnerOil: true }),
];

export const EXCHANGES = [
  { group: "الحليب", kcal: 120, detail: "كوب حليب أو لبن أو زبادي قليل الدسم · بروتين 8غ" },
  { group: "النشويات", kcal: 80, detail: "ثلث كوب أرز مطبوخ أو نصف خبز عربي أو شريحة توست · كارب 15غ" },
  { group: "البروتين", kcal: 75, detail: "30غ لحم أو دجاج أو سمك، أو بيضة، أو 30غ جبنة بيضاء · بروتين 7غ" },
  { group: "الخضار", kcal: 25, detail: "كوب خضار طازج أو نصف كوب مطبوخ (عدا البطاطس والذرة والبازالاء)" },
  { group: "الفواكه", kcal: 60, detail: "حبة تفاح أو برتقال، أو 3 تمرات، أو نصف موزة" },
  { group: "الدهون", kcal: 45, detail: "ملعقة شاي زيت زيتون، أو 5 زيتونات كبيرة، أو 6 حبات لوز" },
  { group: "القائمة الحرة", kcal: 0, detail: "قهوة وشاي بلا سكر، ليمون، خل، أعشاب وتوابل، خضار ورقية — أقل من 20 سعرة" },
];
