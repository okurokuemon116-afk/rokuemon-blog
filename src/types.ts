export type BlogCategory =
  | '戸籍調査'
  | '図式・デザイン'
  | 'デジタル活用'
  | '体験記';

export const BLOG_CATEGORIES: BlogCategory[] = [
  '戸籍調査',
  '図式・デザイン',
  'デジタル活用',
  '体験記',
];

export type SortMode = 'custom' | 'newest' | 'oldest' | 'popular';

export interface TreeNodeItem {
  id: string;
  name: string;
  generation: 1 | 2 | 3 | 4;
  relation: string;
  years: string;
  spouse?: string;
  note?: string;
  parentId?: string;
}

export interface TreeDiagram {
  title: string;
  style: 'vertical' | 'horizontal';
  caption: string;
  nodes: TreeNodeItem[];
}

export interface PostComment {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface BlogPost {
  id: string;
  title: string;
  category: BlogCategory;
  author: string;
  authorRole?: string;
  summary: string;
  content: string;
  coverImage?: string;
  coverCaption?: string;
  readingTimeMinutes: number;
  checklist: string[];
  sources: string[];
  treeDiagram?: TreeDiagram | null;
  helpfulCount: number;
  comments: PostComment[];
  featured?: boolean;
  readerHidden?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PostDraftPayload {
  title: string;
  category: BlogCategory;
  author: string;
  authorRole?: string;
  summary: string;
  content: string;
  coverImage?: string;
  coverCaption?: string;
  checklist: string[];
  sources: string[];
  treeDiagram?: TreeDiagram | null;
  readerHidden?: boolean;
}

export const COVER_GALLERY_OPTIONS = [
  {
    id: 'koseki',
    label: '戸籍資料と古書の机',
    url: '/src/assets/images/hero_koseki_archive_1795239890735.jpg',
    defaultCaption: '巻物・和綴じの家系図帳面と調べものに用いる拡大鏡',
  },
  {
    id: 'calligraphy',
    label: '和紙に墨書きの縦系図',
    url: '/src/assets/images/article_calligraphy_tree_1795239891308.jpg',
    defaultCaption: '手漉き和紙に墨線で起こした伝統的系図の下書き',
  },
  {
    id: 'oral',
    label: '古い写真帖と聞き取りノート',
    url: '/src/assets/images/article_oral_history_1795239892398.jpg',
    defaultCaption: '親族宅に残された昭和期の家族写真帖と聞き書き帳',
  },
  {
    id: 'digital',
    label: '現代の系譜整理デスク',
    url: '/src/assets/images/article_digital_genealogy_1795239892962.jpg',
    defaultCaption: '紙の調査カードとデジタル系図ツールを併用する整理手順',
  },
] as const;
