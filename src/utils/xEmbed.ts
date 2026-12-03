export interface XEmbedData {
  url: string;
  authorName: string;
  authorHandle: string;
  avatarUrl?: string;
  verified?: boolean;
  text: string;
  images: string[];
  createdAt?: string;
  likes?: number;
  replies?: number;
}

const X_STATUS_URL_REGEX =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]+|i\/web|i)\/status\/(\d+)(?:[/?#][^\s]*)?$/i;

export function isXPostUrl(rawUrl: string): boolean {
  return X_STATUS_URL_REGEX.test(rawUrl.trim());
}

export function parseXPostUrl(
  rawUrl: string
): { handle: string; statusId: string; canonicalUrl: string } | null {
  const match = rawUrl.trim().match(X_STATUS_URL_REGEX);
  if (!match) return null;
  const rawHandle = match[1];
  const statusId = match[2];
  const handle = rawHandle.startsWith('i') ? 'i' : rawHandle;
  return {
    handle,
    statusId,
    canonicalUrl: `https://x.com/${handle}/status/${statusId}`,
  };
}

export function formatXDateJa(raw?: string): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  const hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const period = hours < 12 ? '午前' : '午後';
  const hour12 = hours % 12 === 0 ? (hours === 0 ? 0 : 12) : hours % 12;
  return `${period}${hour12}:${minutes} · ${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function encodeXEmbedPayload(data: XEmbedData): string {
  const json = JSON.stringify(data);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeXEmbedPayload(encoded: string): XEmbedData | null {
  try {
    const binary = atob(encoded.trim());
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<XEmbedData>;
    if (!parsed || !parsed.url) return null;
    return {
      url: parsed.url,
      authorName: parsed.authorName || 'Xユーザー',
      authorHandle: parsed.authorHandle || '',
      avatarUrl: parsed.avatarUrl || '',
      verified: Boolean(parsed.verified),
      text: parsed.text || '',
      images: Array.isArray(parsed.images) ? parsed.images : [],
      createdAt: parsed.createdAt || '',
      likes: typeof parsed.likes === 'number' ? parsed.likes : undefined,
      replies: typeof parsed.replies === 'number' ? parsed.replies : undefined,
    };
  } catch {
    return null;
  }
}
