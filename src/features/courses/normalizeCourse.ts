import type { Course } from "@/types";

export interface SupabaseCourseRow {
  id: string | number;
  title?: string | null;
  title_ar?: string | null;
  title_ur?: string | null;
  slug: string;
  code?: string | null;
  level?: string | null;
  category?: string | null;
  description?: string | null;
  duration?: string | null;
  schedule?: string | null;
  fee_min?: number | null;
  fee_max?: number | null;
  feeMin?: number | null;
  feeMax?: number | null;
  fee_currency?: string | null;
  feeCurrency?: string | null;
  prerequisites?: string | null;
  image_url?: string | null;
  image?: string | null;
  core_books?: string | string[] | null;
  coreBooks?: string[] | null;
  learning_outcomes?: string[] | null;
  learningOutcomes?: string[] | null;
  next_course?: string | null;
  nextCourse?: string | null;
  display_order?: number | null;
  order?: number | null;
  status?: string | null;
  featured?: boolean | null;
}

export interface LiveCourse extends Course {
  titleAr?: string;
  titleUr?: string;
  featured?: boolean;
}

const VALID_LEVELS: Course["level"][] = [
  "Beginner",
  "Intermediate",
  "Advanced",
  "Specialized",
];

const VALID_CATEGORIES: Course["category"][] = [
  "Quran",
  "Arabic Language",
  "Fiqh",
  "Sarf & Nahw",
  "Hadith",
];

function normalizeLevel(raw?: string | null): Course["level"] {
  if (!raw) return "Beginner";
  const match = VALID_LEVELS.find(
    (l) => l.toLowerCase() === raw.trim().toLowerCase()
  );
  return match ?? "Beginner";
}

function normalizeCategory(raw?: string | null): Course["category"] {
  if (!raw) return "Quran";
  const match = VALID_CATEGORIES.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase()
  );
  return match ?? "Quran";
}

function normalizeBooks(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean).map((s) => s.trim());
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function normalizeCourseRow(
  row: SupabaseCourseRow,
  index = 0
): LiveCourse {
  const level = normalizeLevel(row.level);
  const category = normalizeCategory(row.category);
  const feeMin = Number(row.fee_min ?? row.feeMin ?? 0);
  const feeMax = Number(row.fee_max ?? row.feeMax ?? feeMin);
  const order = Number(row.display_order ?? row.order ?? index + 1);
  const rawImage = row.image_url || row.image || "/courses-hero.png";
  const status =
    row.status === "draft" || row.status === "archived"
      ? row.status
      : "published";

  return {
    id: String(row.id),
    slug: row.slug,
    code: row.code || `ITQ-${String(order).padStart(2, "0")}`,
    title: row.title || row.slug,
    titleAr: row.title_ar || undefined,
    titleUr: row.title_ur || undefined,
    level,
    category,
    description: row.description || "",
    duration: row.duration || "Flexible",
    schedule: row.schedule || "Flexible Timing",
    feeMin: Number.isFinite(feeMin) ? feeMin : 0,
    feeMax: Number.isFinite(feeMax) ? feeMax : 0,
    feeCurrency: row.fee_currency || row.feeCurrency || "USD",
    prerequisites: row.prerequisites || "None",
    image: rawImage,
    coreBooks: normalizeBooks(row.core_books ?? row.coreBooks),
    learningOutcomes: row.learning_outcomes ?? row.learningOutcomes ?? [],
    nextCourse: row.next_course ?? row.nextCourse ?? "",
    order,
    status,
    featured: Boolean(row.featured),
  };
}
