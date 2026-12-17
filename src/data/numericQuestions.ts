import rawNumericQuestions from './numericQuestions.json';
import type {
  NumericCategory,
  NumericCategoryId,
  NumericCategoryName,
  NumericQuestion,
  RawNumericQuestion,
} from '../types/numericQuestion';

export const NUMERIC_CATEGORIES: readonly NumericCategory[] = [
  { id: 'tarih', name: 'Tarih', shortName: 'Tarih' },
  { id: 'cografya', name: 'Coğrafya', shortName: 'Coğrafya' },
  { id: 'bilim-teknoloji', name: 'Bilim & Teknoloji', shortName: 'Bilim & Tek.' },
  { id: 'spor', name: 'Spor', shortName: 'Spor' },
  { id: 'kultur-sanat', name: 'Kültür & Sanat', shortName: 'Kültür & Sanat' },
  { id: 'genel-kultur', name: 'Genel Kültür', shortName: 'Genel Kültür' },
] as const;

const CATEGORY_ID_BY_NAME: Record<NumericCategoryName, NumericCategoryId> = {
  Tarih: 'tarih',
  Coğrafya: 'cografya',
  'Bilim & Teknoloji': 'bilim-teknoloji',
  Spor: 'spor',
  'Kültür & Sanat': 'kultur-sanat',
  'Genel Kültür': 'genel-kultur',
};

export const NUMERIC_QUESTIONS: readonly NumericQuestion[] = (
  rawNumericQuestions as RawNumericQuestion[]
).map((item) => ({
  ...item,
  categoryId: CATEGORY_ID_BY_NAME[item.category] ?? 'genel-kultur',
}));

const NUMERIC_QUESTION_BY_ID = new Map<string, NumericQuestion>(
  NUMERIC_QUESTIONS.map((question) => [question.id, question]),
);

export function getNumericQuestionById(id: string): NumericQuestion | undefined {
  return NUMERIC_QUESTION_BY_ID.get(id);
}

export function getNumericCategoryById(id: NumericCategoryId): NumericCategory {
  const found = NUMERIC_CATEGORIES.find((category) => category.id === id);
  if (!found) {
    return NUMERIC_CATEGORIES[NUMERIC_CATEGORIES.length - 1];
  }
  return found;
}

export function describeNumericCategories(
  karmaMode: boolean,
  categories: readonly NumericCategoryId[] | undefined,
): string {
  if (karmaMode || !categories || categories.length === 0) {
    return 'Karma';
  }
  if (categories.length === 1) {
    return getNumericCategoryById(categories[0]).shortName;
  }
  return `${categories.length} kategori`;
}

const PLAIN_INTEGER_UNITS = new Set(['yıl', 'kod', 'numara', 'port']);

/** Yıl, kod ve port gibi değerleri noktasız; büyük sayıları Türkçe okunaklı biçimde gösterir. */
export function formatNumericValue(value: number, unit?: string): string {
  if (unit && PLAIN_INTEGER_UNITS.has(unit.toLowerCase())) {
    return String(value);
  }
  if (Math.abs(value) >= 10_000) {
    return new Intl.NumberFormat('tr-TR').format(value);
  }
  return String(value);
}

export function formatNumericDiff(signedDiff: number, unit?: string): string {
  if (signedDiff === 0) {
    return 'Tam isabet!';
  }
  const absFormatted = formatNumericValue(Math.abs(signedDiff), unit);
  return signedDiff > 0 ? `+${absFormatted}` : `−${absFormatted}`;
}
