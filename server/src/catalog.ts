// قيم تقريبية لكل 100غ لأطعمة مألوفة، مبنية على قيم مرجعية عامة (USDA).
export type CatalogFood = {
  name: string;
  kcal100: number;
  protein100: number;
  carbs100: number;
  fat100: number;
  fiber100: number;
  defaultGrams: number;
  unit?: string;
};

export const CATALOG: CatalogFood[] = [
  { name: "صدر دجاج مشوي", kcal100: 165, protein100: 31, carbs100: 0, fat100: 3.6, fiber100: 0, defaultGrams: 150 },
  { name: "لحم بقري مشوي", kcal100: 250, protein100: 26, carbs100: 0, fat100: 15, fiber100: 0, defaultGrams: 150 },
  { name: "لحم غنم مطبوخ", kcal100: 294, protein100: 25, carbs100: 0, fat100: 21, fiber100: 0, defaultGrams: 150 },
  { name: "تونة بالماء", kcal100: 116, protein100: 26, carbs100: 0, fat100: 1, fiber100: 0, defaultGrams: 100 },
  { name: "سمك مشوي", kcal100: 128, protein100: 26, carbs100: 0, fat100: 3, fiber100: 0, defaultGrams: 150 },
  { name: "سلمون مشوي", kcal100: 208, protein100: 20, carbs100: 0, fat100: 13, fiber100: 0, defaultGrams: 150 },
  { name: "روبيان مطبوخ", kcal100: 99, protein100: 24, carbs100: 0.2, fat100: 0.3, fiber100: 0, defaultGrams: 150 },
  { name: "بيض مسلوق", kcal100: 155, protein100: 13, carbs100: 1.1, fat100: 11, fiber100: 0, defaultGrams: 50, unit: "بيضة ≈ 50غ" },
  { name: "بيض مقلي", kcal100: 196, protein100: 13.6, carbs100: 0.8, fat100: 15.3, fiber100: 0, defaultGrams: 50, unit: "بيضة ≈ 50غ" },
  { name: "واي بروتين", kcal100: 400, protein100: 80, carbs100: 8, fat100: 4, fiber100: 0, defaultGrams: 30, unit: "سكوب ≈ 30غ" },
  { name: "كرياتين", kcal100: 0, protein100: 0, carbs100: 0, fat100: 0, fiber100: 0, defaultGrams: 5, unit: "5غ" },
  { name: "فول مدمس", kcal100: 110, protein100: 7.6, carbs100: 17, fat100: 0.5, fiber100: 5.4, defaultGrams: 150 },
  { name: "فاصوليا مطبوخة", kcal100: 127, protein100: 8.7, carbs100: 22.8, fat100: 0.5, fiber100: 6.4, defaultGrams: 150 },
  { name: "عدس مطبوخ", kcal100: 116, protein100: 9, carbs100: 20, fat100: 0.4, fiber100: 7.9, defaultGrams: 150 },
  { name: "حمص مطبوخ", kcal100: 164, protein100: 9, carbs100: 27, fat100: 2.6, fiber100: 7.6, defaultGrams: 150 },
  { name: "أرز أبيض مطبوخ", kcal100: 130, protein100: 2.7, carbs100: 28, fat100: 0.3, fiber100: 0.4, defaultGrams: 200 },
  { name: "أرز بني مطبوخ", kcal100: 112, protein100: 2.3, carbs100: 23.5, fat100: 0.8, fiber100: 1.8, defaultGrams: 200 },
  { name: "كبسة دجاج", kcal100: 170, protein100: 9, carbs100: 20, fat100: 5.5, fiber100: 1, defaultGrams: 350 },
  { name: "مندي لحم", kcal100: 210, protein100: 10, carbs100: 19, fat100: 10, fiber100: 1, defaultGrams: 350 },
  { name: "شاورما دجاج", kcal100: 215, protein100: 14, carbs100: 18, fat100: 9, fiber100: 1.5, defaultGrams: 220, unit: "ساندويتش ≈ 220غ" },
  { name: "خبز أسمر", kcal100: 247, protein100: 13, carbs100: 41, fat100: 3.4, fiber100: 7, defaultGrams: 60, unit: "رغيف صغير ≈ 60غ" },
  { name: "توست أسمر", kcal100: 247, protein100: 13, carbs100: 41, fat100: 3.4, fiber100: 7, defaultGrams: 30, unit: "شريحة ≈ 30غ" },
  { name: "خبز أبيض", kcal100: 265, protein100: 9, carbs100: 49, fat100: 3.2, fiber100: 2.7, defaultGrams: 60 },
  { name: "شوفان", kcal100: 389, protein100: 16.9, carbs100: 66, fat100: 6.9, fiber100: 10.6, defaultGrams: 40 },
  { name: "بطاطس مسلوقة", kcal100: 87, protein100: 1.9, carbs100: 20, fat100: 0.1, fiber100: 1.8, defaultGrams: 200 },
  { name: "بطاطا حلوة", kcal100: 90, protein100: 2, carbs100: 21, fat100: 0.2, fiber100: 3.3, defaultGrams: 200 },
  { name: "زبدة فول سوداني", kcal100: 588, protein100: 25, carbs100: 20, fat100: 50, fiber100: 6, defaultGrams: 16, unit: "ملعقة ≈ 16غ" },
  { name: "حليب كامل الدسم", kcal100: 61, protein100: 3.2, carbs100: 4.8, fat100: 3.3, fiber100: 0, defaultGrams: 250, unit: "كوب ≈ 250غ" },
  { name: "زبادي يوناني", kcal100: 97, protein100: 9, carbs100: 3.6, fat100: 5, fiber100: 0, defaultGrams: 170 },
  { name: "لبن رائب", kcal100: 40, protein100: 3.3, carbs100: 4.8, fat100: 1, fiber100: 0, defaultGrams: 250 },
  { name: "جبن فيتا", kcal100: 264, protein100: 14, carbs100: 4.1, fat100: 21, fiber100: 0, defaultGrams: 30 },
  { name: "تمر", kcal100: 277, protein100: 1.8, carbs100: 75, fat100: 0.2, fiber100: 6.7, defaultGrams: 24, unit: "3 حبات ≈ 24غ" },
  { name: "موز", kcal100: 89, protein100: 1.1, carbs100: 23, fat100: 0.3, fiber100: 2.6, defaultGrams: 120, unit: "حبة ≈ 120غ" },
  { name: "تفاح", kcal100: 52, protein100: 0.3, carbs100: 14, fat100: 0.2, fiber100: 2.4, defaultGrams: 180, unit: "حبة ≈ 180غ" },
  { name: "برتقال", kcal100: 47, protein100: 0.9, carbs100: 12, fat100: 0.1, fiber100: 2.4, defaultGrams: 130 },
  { name: "سلطة خضراء", kcal100: 25, protein100: 1.5, carbs100: 4, fat100: 0.3, fiber100: 2, defaultGrams: 150 },
  { name: "خيار", kcal100: 15, protein100: 0.7, carbs100: 3.6, fat100: 0.1, fiber100: 0.5, defaultGrams: 100 },
  { name: "طماطم", kcal100: 18, protein100: 0.9, carbs100: 3.9, fat100: 0.2, fiber100: 1.2, defaultGrams: 120 },
  { name: "بروكلي مطبوخ", kcal100: 35, protein100: 2.4, carbs100: 7.2, fat100: 0.4, fiber100: 3.3, defaultGrams: 150 },
  { name: "زيت زيتون", kcal100: 884, protein100: 0, carbs100: 0, fat100: 100, fiber100: 0, defaultGrams: 14, unit: "ملعقة ≈ 14غ" },
  { name: "مكسرات مشكلة", kcal100: 607, protein100: 20, carbs100: 21, fat100: 54, fiber100: 7, defaultGrams: 30, unit: "حفنة ≈ 30غ" },
  { name: "عسل", kcal100: 304, protein100: 0.3, carbs100: 82, fat100: 0, fiber100: 0.2, defaultGrams: 21, unit: "ملعقة ≈ 21غ" },
  { name: "قهوة سوداء", kcal100: 2, protein100: 0.3, carbs100: 0, fat100: 0, fiber100: 0, defaultGrams: 240, unit: "كوب" },
  { name: "سيليوم", kcal100: 200, protein100: 0, carbs100: 80, fat100: 0, fiber100: 70, defaultGrams: 5, unit: "ملعقة صغيرة ≈ 5غ" },
];
