import type { Category, CategoryId } from '../types/question';

export const CATEGORIES: readonly Category[] = [
  {
    id: 'tarih-cografya',
    name: 'Tarih & Coğrafya',
    shortName: 'Tarih & Coğ.',
  },
  {
    id: 'bilim-teknoloji',
    name: 'Bilim & Teknoloji',
    shortName: 'Bilim & Tek.',
  },
  {
    id: 'populer-kultur',
    name: 'Sinema, Müzik & Popüler Kültür',
    shortName: 'Popüler Kültür',
  },
  {
    id: 'spor',
    name: 'Spor',
    shortName: 'Spor',
  },
  {
    id: 'genel-kultur',
    name: 'Genel Kültür & Günlük Hayat',
    shortName: 'Genel Kültür',
  },
] as const;

export const ALL_CATEGORY_IDS: readonly CategoryId[] = CATEGORIES.map((c) => c.id);

export function getCategoryById(id: CategoryId): Category {
  const found = CATEGORIES.find((category) => category.id === id);
  if (!found) {
    throw new Error(`Bilinmeyen kategori: ${id}`);
  }
  return found;
}
