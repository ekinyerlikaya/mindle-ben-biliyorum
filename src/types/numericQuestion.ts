export type NumericCategoryId =
  | 'tarih'
  | 'cografya'
  | 'bilim-teknoloji'
  | 'spor'
  | 'kultur-sanat'
  | 'genel-kultur';

export type NumericCategoryName =
  | 'Tarih'
  | 'Coğrafya'
  | 'Bilim & Teknoloji'
  | 'Spor'
  | 'Kültür & Sanat'
  | 'Genel Kültür';

export interface NumericCategory {
  id: NumericCategoryId;
  name: NumericCategoryName;
  shortName: string;
}

export interface RawNumericQuestion {
  id: string;
  category: NumericCategoryName;
  question: string;
  answer: number;
  unit: string;
  note: string;
}

export interface NumericQuestion extends RawNumericQuestion {
  categoryId: NumericCategoryId;
}

export type NumericSoloScope = 'karma' | NumericCategoryId;
