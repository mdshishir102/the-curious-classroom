// Promotion-এর নিয়ম এক জায়গায়।

export const CLASSES = [
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
] as const;

export type ClassName = (typeof CLASSES)[number];

export type Level = "SSC" | "HSC";

// কোন class থেকে কোথায় যাবে
export const TARGET: Record<ClassName, ClassName | "Passed Out"> = {
  "Class 9": "Class 10",
  "Class 10": "Passed Out",
  "Class 11": "Class 12",
  "Class 12": "Passed Out",
};

export function isClassName(value: unknown): value is ClassName {
  return (
    typeof value === "string" &&
    (CLASSES as readonly string[]).includes(value)
  );
}

// Class 9/10 = SSC, Class 11/12 = HSC
export function levelOf(className: string): Level | null {
  if (className === "Class 9" || className === "Class 10") return "SSC";
  if (className === "Class 11" || className === "Class 12") return "HSC";
  return null;
}




// ছাত্রের id-র তালিকা যাচাই করে। ভুল হলে null দেয়।
export function parseIds(value: unknown, max = 500): number[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > max) {
    return null;
  }

  const ids: number[] = [];

  for (const item of value) {
    if (
      typeof item !== "number" ||
      !Number.isSafeInteger(item) ||
      item <= 0
    ) {
      return null;
    }
    ids.push(item);
  }

  return Array.from(new Set(ids));
}



// বছর যাচাই করে (যেমন 2026)। ভুল হলে null দেয়।
export function parseYear(value: unknown): number | null {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 2000 ||
    value > 2100
  ) {
    return null;
  }

  return value;
}