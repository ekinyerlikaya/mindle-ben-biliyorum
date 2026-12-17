export type CategoryId =
  | 'tarih-cografya'
  | 'bilim-teknoloji'
  | 'populer-kultur'
  | 'spor'
  | 'genel-kultur';

export interface Category {
  id: CategoryId;
  name: string;
  shortName: string;
}

export interface Question {
  id: string;
  category: CategoryId;
  text: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}
