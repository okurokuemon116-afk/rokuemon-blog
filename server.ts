import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { SEED_POSTS } from './src/data/seedPosts.ts';
import type { BlogPost, PostComment, PostDraftPayload } from './src/types.ts';
import {
  decodeXEmbedPayload,
  parseXPostUrl,
  type XEmbedData,
} from './src/utils/xEmbed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'blog-data.json');
const DELETED_SEEDS_FILE = path.resolve(DATA_DIR, 'deleted-seeds.json');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const PUBLIC_UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');

function readDeletedSeeds(): Set<string> {
  try {
    if (fs.existsSync(DELETED_SEEDS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DELETED_SEEDS_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((id): id is string => typeof id === 'string'));
      }
    }
  } catch {
    // Ignore parse error
  }
  return new Set();
}

function recordDeletedSeed(id: string): void {
  if (!SEED_POSTS.some((s) => s.id === id)) return;
  const current = readDeletedSeeds();
  if (current.has(id)) return;
  current.add(id);
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(
    DELETED_SEEDS_FILE,
    JSON.stringify(Array.from(current), null, 2),
    'utf-8'
  );
}

function generateSummaryFromContent(content: string): string {
  const plain = content
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[x-embed\]\([^)]+\)/g, ' ')
    .replace(/\[link-card\]\(([^)]+)\)/g, (_m, inner: string) => {
      const parts = inner.split('|');
      return (parts[1] || '').trim();
    })
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/https?:\/\/[^\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain) {
    return plain.length > 120 ? `${plain.slice(0, 120)}...` : plain;
  }

  const xMatch = content.match(/\[x-embed\]\(([^)]+)\)/);
  if (xMatch) {
    const [, encoded] = xMatch[1].split('|');
    if (encoded) {
      const decoded = decodeXEmbedPayload(encoded);
      if (decoded?.text) {
        const cleanX = decoded.text.replace(/\s+/g, ' ').trim();
        return cleanX.length > 120 ? `${cleanX.slice(0, 120)}...` : cleanX;
      }
    }
  }

  return '';
}

function ensureDataFile(): BlogPost[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_POSTS, null, 2), 'utf-8');
    return SEED_POSTS;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      let modified = false;
      const sanitized = (parsed as BlogPost[]).map((post) => {
        let next = post;
        const s = next.summary || '';
        if (
          /!\[[^\]]*\]\([^)]+\)/.test(s) ||
          /\[link-card\]\([^)]+\)/.test(s) ||
          /\[x-embed\]\([^)]+\)/.test(s)
        ) {
          modified = true;
          next = {
            ...next,
            summary: generateSummaryFromContent(next.content || ''),
          };
        }
        if (
          (next.id === 'post-koseki-meiji19-guide' ||
            next.title ===
              '明治十九年式戸籍まで遡るための実務手順と広域交付制度の活用法') &&
          next.readerHidden === undefined
        ) {
          modified = true;
          next = { ...next, readerHidden: true };
        }
        return next;
      });
      const existingIds = new Set(sanitized.map((p) => p.id));
      const deletedSeeds = readDeletedSeeds();
      const missingSeeds = SEED_POSTS.filter(
        (seed) => !existingIds.has(seed.id) && !deletedSeeds.has(seed.id)
      );
      const merged =
        missingSeeds.length > 0 ? [...missingSeeds, ...sanitized] : sanitized;
      if (missingSeeds.length > 0) {
        modified = true;
      }

      if (modified) {
        fs.writeFileSync(DATA_FILE, JSON.stringify(merged, null, 2), 'utf-8');
      }
      return merged;
    }
  } catch {
    // Fall back to seed data if file is corrupted
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_POSTS, null, 2), 'utf-8');
  return SEED_POSTS;
}

function readPosts(): BlogPost[] {
  return ensureDataFile();
}

function writePosts(posts: BlogPost[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(posts, null, 2), 'utf-8');
}

function estimateReadingMinutes(content: string): number {
  const cleanText = content
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[x-embed\]\([^)]+\)/g, '')
    .replace(/\[link-card\]\([^)]+\)/g, '')
    .replace(/\s+/g, '');
  return Math.max(1, Math.ceil(cleanText.length / 450));
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '15mb' }));

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  app.use('/uploads', express.static(UPLOADS_DIR));
  if (fs.existsSync(PUBLIC_UPLOADS_DIR)) {
    app.use('/uploads', express.static(PUBLIC_UPLOADS_DIR));
  }

  ensureDataFile();

  // API: Check which /uploads/* files are missing from disk
  app.post('/api/uploads/check', (req, res) => {
    const { urls } = req.body as { urls?: unknown };
    if (!Array.isArray(urls)) {
      res.status(400).json({ error: 'urls配列を指定してください。' });
      return;
    }

    const missingUrls: string[] = [];
    for (const rawUrl of urls) {
      if (typeof rawUrl !== 'string' || !rawUrl.startsWith('/uploads/')) continue;
      const base = path.basename(rawUrl);
      if (!base || base !== rawUrl.slice('/uploads/'.length)) continue;
      const inData = fs.existsSync(path.join(UPLOADS_DIR, base));
      const inPublic = fs.existsSync(path.join(PUBLIC_UPLOADS_DIR, base));
      if (!inData && !inPublic) {
        missingUrls.push(rawUrl);
      }
    }

    res.json({ missingUrls });
  });

  // API: Upload image (base64 data from drag-and-drop / paste)
  app.post('/api/uploads', (req, res) => {
    const { filename, mimeType, dataBase64, preferredFilename } = req.body as {
      filename?: string;
      mimeType?: string;
      dataBase64?: string;
      preferredFilename?: string;
    };

    if (!dataBase64 || typeof dataBase64 !== 'string') {
      res.status(400).json({ error: '画像データが指定されていません。' });
      return;
    }

    const allowedExt: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };
    const extFromMime = mimeType ? allowedExt[mimeType.toLowerCase()] : undefined;
    const extFromName = filename ? path.extname(filename).toLowerCase() : '';
    const safeExt =
      extFromMime ||
      (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(extFromName)
        ? extFromName
        : '.png');

    const base64Body = dataBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const buffer = Buffer.from(base64Body, 'base64');
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      res.status(400).json({ error: '画像サイズは10MB以下にしてください。' });
      return;
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const safePreferred =
      typeof preferredFilename === 'string' &&
      /^img-[a-z0-9-]+\.(jpg|jpeg|png|webp|gif)$/i.test(preferredFilename)
        ? preferredFilename
        : null;

    const savedName =
      safePreferred ||
      `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}${safeExt}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, savedName), buffer);

    res.status(201).json({ url: `/uploads/${savedName}` });
  });

  // API: Fetch basic URL metadata for pasted link cards
  app.post('/api/link-preview', async (req, res) => {
    const { url } = req.body as { url?: string };
    if (!url || typeof url !== 'string') {
      res.status(400).json({ error: 'URLを指定してください。' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(url.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Invalid protocol');
      }
    } catch {
      res.status(400).json({ error: '有効なhttp/https URLではありません。' });
      return;
    }

    const fallback = {
      url: parsed.href,
      title: parsed.hostname,
      description: '',
    };

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const response = await fetch(parsed.href, {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; KeifuTecho/1.0)' },
      });
      clearTimeout(timeout);

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.includes('text/html')) {
        res.json(fallback);
        return;
      }

      const html = (await response.text()).slice(0, 60000);
      const titleMatch =
        html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<title[^>]*>([^<]+)<\/title>/i);
      const descMatch = html.match(
        /<meta[^>]+(?:name=["']description["']|property=["']og:description["'])[^>]+content=["']([^"']+)["']/i
      );

      res.json({
        url: parsed.href,
        title: titleMatch?.[1]?.trim() || parsed.hostname,
        description: descMatch?.[1]?.trim() || '',
      });
    } catch {
      res.json(fallback);
    }
  });

  // API: Fetch X (Twitter) post data for rich embedded card
  app.post('/api/x-embed', async (req, res) => {
    const { url } = req.body as { url?: string };
    if (!url || typeof url !== 'string') {
      res.status(400).json({ error: 'Xの投稿URLを指定してください。' });
      return;
    }

    const parsed = parseXPostUrl(url);
    if (!parsed) {
      res.status(400).json({ error: '有効なX（Twitter）の投稿URLではありません。' });
      return;
    }

    const { handle, statusId, canonicalUrl } = parsed;

    // 1. Try fxtwitter API (returns full text, avatar, verified, photos/videos, timestamp, likes, replies)
    try {
      const fxRes = await fetch(
        `https://api.fxtwitter.com/${encodeURIComponent(handle)}/status/${statusId}`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (fxRes.ok) {
        const fxJson = (await fxRes.json()) as {
          tweet?: {
            url?: string;
            text?: string;
            created_at?: string;
            likes?: number;
            replies?: number;
            author?: {
              name?: string;
              screen_name?: string;
              avatar_url?: string;
              verification?: { verified?: boolean };
            };
            media?: {
              photos?: Array<{ url?: string }>;
              videos?: Array<{ thumbnail_url?: string }>;
            };
          };
        };
        const tw = fxJson.tweet;
        if (tw) {
          const photoUrls =
            tw.media?.photos
              ?.map((p) => p.url)
              .filter((u): u is string => Boolean(u)) ?? [];
          const videoThumbs =
            photoUrls.length === 0
              ? tw.media?.videos
                  ?.map((v) => v.thumbnail_url)
                  .filter((u): u is string => Boolean(u)) ?? []
              : [];

          const payload: XEmbedData = {
            url: tw.url || canonicalUrl,
            authorName: tw.author?.name || handle,
            authorHandle: tw.author?.screen_name || handle,
            avatarUrl: tw.author?.avatar_url || '',
            verified: Boolean(tw.author?.verification?.verified),
            text: (tw.text || '').trim(),
            images: [...photoUrls, ...videoThumbs],
            createdAt: tw.created_at || '',
            likes: typeof tw.likes === 'number' ? tw.likes : undefined,
            replies: typeof tw.replies === 'number' ? tw.replies : undefined,
          };
          res.json(payload);
          return;
        }
      }
    } catch {
      // Fall through to vxtwitter
    }

    // 2. Fallback to vxtwitter API
    try {
      const vxRes = await fetch(
        `https://api.vxtwitter.com/${encodeURIComponent(handle)}/status/${statusId}`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (vxRes.ok) {
        const vx = (await vxRes.json()) as {
          tweetURL?: string;
          text?: string;
          date?: string;
          likes?: number;
          replies?: number;
          user_name?: string;
          user_screen_name?: string;
          user_profile_image_url?: string;
          mediaURLs?: string[];
        };
        if (vx && (vx.text || vx.user_name)) {
          const images = Array.isArray(vx.mediaURLs)
            ? vx.mediaURLs.filter((u) => /\.(png|jpe?g|webp|gif)/i.test(u))
            : [];
          const cleanedText = (vx.text || '')
            .replace(/\s*https:\/\/t\.co\/[A-Za-z0-9]+$/g, '')
            .trim();
          const payload: XEmbedData = {
            url: vx.tweetURL || canonicalUrl,
            authorName: vx.user_name || handle,
            authorHandle: vx.user_screen_name || handle,
            avatarUrl: vx.user_profile_image_url || '',
            verified: false,
            text: cleanedText,
            images,
            createdAt: vx.date || '',
            likes: typeof vx.likes === 'number' ? vx.likes : undefined,
            replies: typeof vx.replies === 'number' ? vx.replies : undefined,
          };
          res.json(payload);
          return;
        }
      }
    } catch {
      // Fall through to oEmbed
    }

    // 3. Fallback to official publish.twitter.com oEmbed
    try {
      const oembedRes = await fetch(
        `https://publish.twitter.com/oembed?url=${encodeURIComponent(canonicalUrl)}&omit_script=true&lang=ja`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (oembedRes.ok) {
        const oe = (await oembedRes.json()) as {
          url?: string;
          author_name?: string;
          html?: string;
        };
        const pMatch = oe.html?.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
        const extractedText = (pMatch?.[1] || '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<a[^>]*>(.*?)<\/a>/gi, '$1')
          .replace(/<[^>]+>/g, '')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/\s*pic\.twitter\.com\/\S+/g, '')
          .trim();

        const payload: XEmbedData = {
          url: oe.url || canonicalUrl,
          authorName: oe.author_name || handle,
          authorHandle: handle,
          avatarUrl: '',
          verified: false,
          text: extractedText,
          images: [],
          createdAt: '',
        };
        res.json(payload);
        return;
      }
    } catch {
      // Final fallback
    }

    const fallbackPayload: XEmbedData = {
      url: canonicalUrl,
      authorName: handle === 'i' ? 'Xの投稿' : handle,
      authorHandle: handle === 'i' ? '' : handle,
      avatarUrl: '',
      verified: false,
      text: '',
      images: [],
      createdAt: '',
    };
    res.json(fallbackPayload);
  });

  // API: List posts with filtering & sorting
  app.get('/api/posts', (req, res) => {
    const { category, q, sort, audience } = req.query;
    let posts = readPosts();

    if (audience === 'reader') {
      posts = posts.filter((p) => !p.readerHidden);
    }

    if (typeof category === 'string' && category && category !== 'すべて') {
      posts = posts.filter((p) => p.category === category);
    }

    if (typeof q === 'string' && q.trim()) {
      const keyword = q.trim().toLowerCase();
      posts = posts.filter(
        (p) =>
          p.title.toLowerCase().includes(keyword) ||
          p.summary.toLowerCase().includes(keyword) ||
          p.content.toLowerCase().includes(keyword) ||
          p.author.toLowerCase().includes(keyword)
      );
    }

    if (sort === 'popular') {
      posts = [...posts].sort((a, b) => b.helpfulCount - a.helpfulCount);
    } else if (sort === 'oldest') {
      posts = [...posts].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    } else if (sort === 'newest') {
      posts = [...posts].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    // sort === 'custom' (or default): keep saved order in data/blog-data.json

    res.json({ posts });
  });

  // API: Get single post
  app.get('/api/posts/:id', (req, res) => {
    const posts = readPosts();
    const post = posts.find((p) => p.id === req.params.id);
    if (!post || (req.query.audience === 'reader' && post.readerHidden)) {
      res.status(404).json({ error: '記事が見つかりませんでした。' });
      return;
    }
    res.json({ post });
  });

  // API: Create new post
  app.post('/api/posts', (req, res) => {
    const body = req.body as Partial<PostDraftPayload>;
    if (!body.title?.trim() || !body.content?.trim() || !body.author?.trim()) {
      res.status(400).json({ error: 'タイトル・執筆者名・本文は必須項目です。' });
      return;
    }

    const posts = readPosts();
    const now = new Date().toISOString();
    const newPost: BlogPost = {
      id: `post-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: body.title.trim(),
      category: body.category || '戸籍調査',
      author: body.author.trim(),
      authorRole: body.authorRole?.trim() || '寄稿者',
      summary: body.summary?.trim() || generateSummaryFromContent(body.content),
      content: body.content.trim(),
      coverImage: body.coverImage || undefined,
      coverCaption: body.coverCaption?.trim() || undefined,
      readingTimeMinutes: estimateReadingMinutes(body.content),
      checklist: Array.isArray(body.checklist)
        ? body.checklist.map((item) => item.trim()).filter(Boolean)
        : [],
      sources: Array.isArray(body.sources)
        ? body.sources.map((item) => item.trim()).filter(Boolean)
        : [],
      treeDiagram: body.treeDiagram && body.treeDiagram.nodes.length > 0 ? body.treeDiagram : null,
      helpfulCount: 0,
      comments: [],
      featured: false,
      readerHidden: Boolean(body.readerHidden),
      createdAt: now,
      updatedAt: now,
    };

    posts.unshift(newPost);
    writePosts(posts);
    res.status(201).json({ post: newPost });
  });

  // API: Reorder posts manually
  app.put('/api/posts/reorder', (req, res) => {
    const { orderedIds } = req.body as { orderedIds?: unknown };
    if (!Array.isArray(orderedIds) || !orderedIds.every((id) => typeof id === 'string')) {
      res.status(400).json({ error: '並び順データが不正です。' });
      return;
    }

    const posts = readPosts();
    const postMap = new Map(posts.map((p) => [p.id, p]));
    const reordered: BlogPost[] = [];

    for (const id of orderedIds) {
      const found = postMap.get(id);
      if (found) {
        reordered.push(found);
        postMap.delete(id);
      }
    }
    for (const remaining of postMap.values()) {
      reordered.push(remaining);
    }

    writePosts(reordered);
    res.json({ posts: reordered });
  });

  // API: Update existing post
  app.put('/api/posts/:id', (req, res) => {
    const body = req.body as Partial<PostDraftPayload>;
    const posts = readPosts();
    const index = posts.findIndex((p) => p.id === req.params.id);

    if (index === -1) {
      res.status(404).json({ error: '更新対象の記事が見つかりませんでした。' });
      return;
    }

    if (!body.title?.trim() || !body.content?.trim() || !body.author?.trim()) {
      res.status(400).json({ error: 'タイトル・執筆者名・本文は必須項目です。' });
      return;
    }

    const existing = posts[index];
    const updated: BlogPost = {
      ...existing,
      title: body.title.trim(),
      category: body.category || existing.category,
      author: body.author.trim(),
      authorRole: body.authorRole?.trim() || existing.authorRole,
      summary: body.summary?.trim() || generateSummaryFromContent(body.content),
      content: body.content.trim(),
      coverImage: body.coverImage || undefined,
      coverCaption: body.coverCaption?.trim() || undefined,
      readingTimeMinutes: estimateReadingMinutes(body.content),
      checklist: Array.isArray(body.checklist)
        ? body.checklist.map((item) => item.trim()).filter(Boolean)
        : existing.checklist,
      sources: Array.isArray(body.sources)
        ? body.sources.map((item) => item.trim()).filter(Boolean)
        : existing.sources,
      treeDiagram:
        body.treeDiagram && body.treeDiagram.nodes.length > 0 ? body.treeDiagram : null,
      readerHidden:
        body.readerHidden !== undefined
          ? Boolean(body.readerHidden)
          : existing.readerHidden,
      updatedAt: new Date().toISOString(),
    };

    posts[index] = updated;
    writePosts(posts);
    res.json({ post: updated });
  });

  // API: Delete post
  app.delete('/api/posts/:id', (req, res) => {
    const posts = readPosts();
    const filtered = posts.filter((p) => p.id !== req.params.id);
    if (filtered.length === posts.length) {
      res.status(404).json({ error: '削除対象の記事が見つかりませんでした。' });
      return;
    }
    recordDeletedSeed(req.params.id);
    writePosts(filtered);
    res.json({ success: true });
  });

  // API: Restore/merge posts from client persistent IndexedDB backup after container restart
  app.post('/api/posts/restore', (req, res) => {
    const { posts: incoming, orderedIds, deletedIds } = req.body as {
      posts?: unknown;
      orderedIds?: unknown;
      deletedIds?: unknown;
    };

    let current = readPosts();
    const deletedSet = new Set<string>(
      Array.isArray(deletedIds)
        ? deletedIds.filter((id): id is string => typeof id === 'string')
        : []
    );

    if (deletedSet.size > 0) {
      for (const id of deletedSet) {
        recordDeletedSeed(id);
      }
      current = current.filter((p) => !deletedSet.has(p.id));
    }

    const postMap = new Map(current.map((p) => [p.id, p]));
    const newEntries: BlogPost[] = [];

    if (Array.isArray(incoming)) {
      for (const raw of incoming) {
        if (!raw || typeof raw !== 'object') continue;
        const candidate = raw as BlogPost;
        if (
          typeof candidate.id !== 'string' ||
          typeof candidate.title !== 'string' ||
          typeof candidate.content !== 'string' ||
          deletedSet.has(candidate.id)
        ) {
          continue;
        }

        const existing = postMap.get(candidate.id);
        if (!existing) {
          newEntries.push(candidate);
          postMap.set(candidate.id, candidate);
        } else {
          const existingTime = new Date(existing.updatedAt).getTime();
          const candidateTime = new Date(candidate.updatedAt).getTime();
          const base = candidateTime > existingTime ? candidate : existing;
          const commentMap = new Map<string, PostComment>();
          for (const c of existing.comments || []) commentMap.set(c.id, c);
          for (const c of candidate.comments || []) {
            if (!commentMap.has(c.id)) commentMap.set(c.id, c);
          }
          const mergedComments = Array.from(commentMap.values()).sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );

          const mergedPost: BlogPost = {
            ...base,
            helpfulCount: Math.max(
              existing.helpfulCount || 0,
              candidate.helpfulCount || 0
            ),
            comments: mergedComments,
          };
          postMap.set(candidate.id, mergedPost);
        }
      }
    }

    let mergedList: BlogPost[] = [
      ...newEntries,
      ...current.map((p) => postMap.get(p.id) || p),
    ];

    if (Array.isArray(orderedIds) && orderedIds.every((id) => typeof id === 'string')) {
      const reordered: BlogPost[] = [];
      const remainingMap = new Map(mergedList.map((p) => [p.id, p]));
      for (const id of orderedIds) {
        const found = remainingMap.get(id);
        if (found) {
          reordered.push(found);
          remainingMap.delete(id);
        }
      }
      for (const rem of remainingMap.values()) {
        reordered.push(rem);
      }
      mergedList = reordered;
    }

    writePosts(mergedList);
    res.json({ posts: mergedList });
  });

  // API: Increment helpful count
  app.post('/api/posts/:id/helpful', (req, res) => {
    const posts = readPosts();
    const index = posts.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: '記事が見つかりませんでした。' });
      return;
    }
    posts[index] = {
      ...posts[index],
      helpfulCount: posts[index].helpfulCount + 1,
    };
    writePosts(posts);
    res.json({ helpfulCount: posts[index].helpfulCount });
  });

  // API: Add comment
  app.post('/api/posts/:id/comments', (req, res) => {
    const { author, body } = req.body as { author?: string; body?: string };
    if (!author?.trim() || !body?.trim()) {
      res.status(400).json({ error: 'お名前とコメント本文を入力してください。' });
      return;
    }

    const posts = readPosts();
    const index = posts.findIndex((p) => p.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: '記事が見つかりませんでした。' });
      return;
    }

    const comment: PostComment = {
      id: `cmt-${Date.now().toString(36)}`,
      author: author.trim(),
      body: body.trim(),
      createdAt: new Date().toISOString(),
    };

    posts[index] = {
      ...posts[index],
      comments: [...posts[index].comments, comment],
    };
    writePosts(posts);
    res.status(201).json({ comment, comments: posts[index].comments });
  });

  // Vite middleware for dev, static files for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
