import type { BlogPost } from '../types.ts';
import { decodeXEmbedPayload } from './xEmbed.ts';

export function extractPlainSummary(text: string): string {
  const withoutEmbeds = text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[x-embed\]\(([^)]+)\)/g, ' ')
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

  if (withoutEmbeds) return withoutEmbeds;

  // Fallback to embedded X post text if the article only contains an X embed
  const xMatch = text.match(/\[x-embed\]\(([^)]+)\)/);
  if (xMatch) {
    const [, encoded] = xMatch[1].split('|');
    if (encoded) {
      const data = decodeXEmbedPayload(encoded);
      if (data?.text) {
        return data.text.replace(/\s+/g, ' ').trim();
      }
    }
  }

  return '';
}

export function getDisplaySummary(post: BlogPost): string {
  const raw = (post.summary || '').trim();
  const hasBrokenSyntax =
    /!\[[^\]]*\]\([^)]+\)/.test(raw) ||
    /\[link-card\]\([^)]+\)/.test(raw) ||
    /\[x-embed\]\([^)]+\)/.test(raw);

  if (!raw || hasBrokenSyntax) {
    const cleaned = extractPlainSummary(post.content);
    if (!cleaned) return '';
    return cleaned.length > 120 ? `${cleaned.slice(0, 120)}...` : cleaned;
  }

  return raw;
}

export function getPostThumbnail(post: BlogPost): string | undefined {
  if (post.coverImage) return post.coverImage;
  const imgMatch = post.content.match(/!\[[^\]]*\]\(([^)]+)\)/);
  if (imgMatch) return imgMatch[1];

  const xMatch = post.content.match(/\[x-embed\]\(([^)]+)\)/);
  if (xMatch) {
    const [, encoded] = xMatch[1].split('|');
    if (encoded) {
      const data = decodeXEmbedPayload(encoded);
      if (data?.images && data.images.length > 0) {
        return data.images[0];
      }
    }
  }
  return undefined;
}
