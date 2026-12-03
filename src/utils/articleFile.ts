import {
  BLOG_CATEGORIES,
  type BlogCategory,
  type PostDraftPayload,
  type TreeDiagram,
} from '../types.ts';
import { uploadImageWithBackup } from './imageUpload.ts';

export interface ExportedArticleFile {
  format: 'rokue-article-v1';
  exportedAt: string;
  article: PostDraftPayload;
  embeddedImages?: Record<string, string>;
}

const DEFAULT_AUTHOR = '六右衛門/先祖の想いを繋いで系図研究';

function sanitizeFilename(rawTitle: string): string {
  const cleaned = rawTitle
    .trim()
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (cleaned || '無題の記事').slice(0, 60);
}

function formatTodayStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

async function fetchAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to encode image'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read blob'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function collectLocalUploadUrls(draft: PostDraftPayload): string[] {
  const urls = new Set<string>();
  if (draft.coverImage && draft.coverImage.startsWith('/uploads/')) {
    urls.add(draft.coverImage);
  }
  const regex = /!\[[^\]]*\]\((\/uploads\/[^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(draft.content)) !== null) {
    if (match[1]) {
      urls.add(match[1]);
    }
  }
  return Array.from(urls);
}

export async function exportArticleToFile(
  draft: PostDraftPayload
): Promise<string> {
  const uploadUrls = collectLocalUploadUrls(draft);
  const embeddedImages: Record<string, string> = {};

  await Promise.all(
    uploadUrls.map(async (url) => {
      const dataUrl = await fetchAsDataUrl(url);
      if (dataUrl) {
        embeddedImages[url] = dataUrl;
      }
    })
  );

  const payload: ExportedArticleFile = {
    format: 'rokue-article-v1',
    exportedAt: new Date().toISOString(),
    article: {
      title: draft.title,
      category: draft.category,
      author: draft.author || DEFAULT_AUTHOR,
      summary: draft.summary || '',
      content: draft.content,
      coverImage: draft.coverImage || undefined,
      coverCaption: draft.coverImage ? draft.coverCaption : undefined,
      checklist: draft.checklist || [],
      sources: draft.sources || [],
      treeDiagram: draft.treeDiagram ?? null,
      readerHidden: Boolean(draft.readerHidden),
    },
    ...(Object.keys(embeddedImages).length > 0 ? { embeddedImages } : {}),
  };

  const filename = `${sanitizeFilename(draft.title)}_${formatTodayStamp()}.json`;
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  return filename;
}

async function restoreEmbeddedImages(
  article: PostDraftPayload,
  embeddedImages?: Record<string, string>
): Promise<PostDraftPayload> {
  if (!embeddedImages || Object.keys(embeddedImages).length === 0) {
    return article;
  }

  const urlMap = new Map<string, string>();

  await Promise.all(
    Object.entries(embeddedImages).map(async ([origUrl, dataBase64]) => {
      if (!dataBase64.startsWith('data:image/')) return;
      try {
        // Reuse existing server upload if still present
        const head = await fetch(origUrl, { method: 'HEAD' });
        if (head.ok) {
          urlMap.set(origUrl, origUrl);
          return;
        }
      } catch {
        // Proceed to re-upload
      }

      try {
        const mimeMatch = dataBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
        const uploadedUrl = await uploadImageWithBackup({
          filename: origUrl.split('/').pop() || 'restored-image.png',
          mimeType: mimeMatch?.[1] || 'image/png',
          dataBase64,
        });
        urlMap.set(origUrl, uploadedUrl);
      } catch {
        // Keep original URL if upload fails
      }
    })
  );

  if (urlMap.size === 0) return article;

  let nextCover = article.coverImage;
  if (nextCover && urlMap.has(nextCover)) {
    nextCover = urlMap.get(nextCover);
  }

  let nextContent = article.content;
  for (const [oldUrl, newUrl] of urlMap.entries()) {
    if (oldUrl !== newUrl) {
      nextContent = nextContent.split(oldUrl).join(newUrl);
    }
  }

  return {
    ...article,
    coverImage: nextCover,
    content: nextContent,
  };
}

function normalizeCategory(cat: unknown): BlogCategory {
  if (typeof cat === 'string' && (BLOG_CATEGORIES as string[]).includes(cat)) {
    return cat as BlogCategory;
  }
  return '戸籍調査';
}

function normalizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function importArticleFromFile(
  file: File
): Promise<{ draft: PostDraftPayload; filename: string }> {
  const rawText = await file.text();
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('選択されたファイルの内容が空です。');
  }

  const lowerName = file.name.toLowerCase();

  // Try JSON parse first (or when .json extension)
  if (lowerName.endsWith('.json') || trimmed.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('記事ファイル（JSON）の形式が正しくありません。');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('記事データの形式が正しくありません。');
    }

    const obj = parsed as Record<string, unknown>;
    const rawArticle =
      obj.article && typeof obj.article === 'object'
        ? (obj.article as Record<string, unknown>)
        : obj;

    const title = typeof rawArticle.title === 'string' ? rawArticle.title : '';
    const content =
      typeof rawArticle.content === 'string' ? rawArticle.content : '';

    if (!title.trim() && !content.trim()) {
      throw new Error('ファイル内に記事タイトルまたは本文が見つかりませんでした。');
    }

    const baseDraft: PostDraftPayload = {
      title: title.trim(),
      category: normalizeCategory(rawArticle.category),
      author:
        typeof rawArticle.author === 'string' && rawArticle.author.trim()
          ? rawArticle.author.trim()
          : DEFAULT_AUTHOR,
      summary: typeof rawArticle.summary === 'string' ? rawArticle.summary : '',
      content,
      coverImage:
        typeof rawArticle.coverImage === 'string' && rawArticle.coverImage.trim()
          ? rawArticle.coverImage.trim()
          : undefined,
      coverCaption:
        typeof rawArticle.coverCaption === 'string'
          ? rawArticle.coverCaption
          : undefined,
      checklist: normalizeStringArray(rawArticle.checklist),
      sources: normalizeStringArray(rawArticle.sources),
      treeDiagram:
        rawArticle.treeDiagram && typeof rawArticle.treeDiagram === 'object'
          ? (rawArticle.treeDiagram as TreeDiagram)
          : null,
      readerHidden: Boolean(rawArticle.readerHidden),
    };

    const embedded =
      obj.embeddedImages && typeof obj.embeddedImages === 'object'
        ? (obj.embeddedImages as Record<string, string>)
        : undefined;

    const restored = await restoreEmbeddedImages(baseDraft, embedded);
    return { draft: restored, filename: file.name };
  }

  // Fallback: plain .md or .txt file
  if (lowerName.endsWith('.md') || lowerName.endsWith('.txt')) {
    const lines = trimmed.replace(/\r\n/g, '\n').split('\n');
    let title = file.name.replace(/\.(md|txt)$/i, '');
    let bodyStart = 0;

    if (lines[0]?.startsWith('# ')) {
      title = lines[0].slice(2).trim() || title;
      bodyStart = 1;
      while (bodyStart < lines.length && lines[bodyStart].trim() === '') {
        bodyStart++;
      }
    }

    const content = lines.slice(bodyStart).join('\n').trim();
    if (!content && !title) {
      throw new Error('ファイル内に読み込める文章が見つかりませんでした。');
    }

    return {
      draft: {
        title,
        category: '戸籍調査',
        author: DEFAULT_AUTHOR,
        summary: '',
        content,
        checklist: [],
        sources: [],
        treeDiagram: null,
      },
      filename: file.name,
    };
  }

  throw new Error(
    '対応していないファイル形式です。ダウンロードした記事ファイル（.json）を選択してください。'
  );
}
