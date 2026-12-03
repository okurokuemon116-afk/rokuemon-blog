import { useEffect, useRef, useState } from 'react';
import { Bold, Heading2, Heading3, ImagePlus } from 'lucide-react';
import {
  decodeXEmbedPayload,
  encodeXEmbedPayload,
  formatXDateJa,
  isXPostUrl,
  type XEmbedData,
} from '../utils/xEmbed.ts';
import { uploadImageWithBackup } from '../utils/imageUpload.ts';

interface UnifiedRichEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
  onError?: (message: string | null) => void;
}

type ActiveBlockFormat = 'p' | 'h2' | 'h3';

interface SelectionMenuPos {
  top: number;
  left: number;
  placement: 'above' | 'below';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(text: string): string {
  return escapeHtml(text);
}

function inlineMarkdownToHtml(text: string): string {
  const escaped = escapeHtml(text);
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>');
}

function getHostnameLabel(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function buildImageFigureHtml(url: string, caption = ''): string {
  return `<figure contenteditable="false" data-editor-node="image" data-url="${escapeAttr(
    url
  )}" class="my-5 relative group rounded-lg border border-[#E2DDD5] bg-[#F2EFE9]/40 p-2.5">
    <button type="button" data-action="remove-node" title="この写真を削除" aria-label="この写真を削除" class="absolute top-3.5 right-3.5 z-10 w-7 h-7 flex items-center justify-center rounded-full bg-[#1C1917]/75 hover:bg-[#7F1D1D] text-[#FBF9F5] text-sm leading-none transition-colors">×</button>
    <img src="${escapeAttr(url)}" alt="${escapeAttr(
    caption || '記事内の写真'
  )}" referrerpolicy="no-referrer" class="w-full max-h-[480px] object-contain rounded-md mx-auto bg-[#FBF9F5]" />
    <input type="text" data-role="caption" value="${escapeAttr(
      caption
    )}" placeholder="写真のキャプションを入力（任意）" class="mt-2 w-full text-center text-xs text-[#57534E] placeholder:text-[#A8A29E] bg-transparent border-b border-transparent focus:border-[#D6CEBE] focus:outline-none py-1" />
  </figure>`;
}

function buildLinkCardHtml(
  url: string,
  title: string,
  desc: string,
  cardId = ''
): string {
  const displayTitle = title || getHostnameLabel(url);
  const descBlock = desc
    ? `<p data-role="link-desc" class="mt-1 text-xs text-[#57534E] line-clamp-2">${escapeHtml(
        desc
      )}</p>`
    : `<p data-role="link-desc" class="hidden mt-1 text-xs text-[#57534E] line-clamp-2"></p>`;

  return `<div contenteditable="false" data-editor-node="link" data-card-id="${escapeAttr(
    cardId
  )}" data-url="${escapeAttr(url)}" data-title="${escapeAttr(
    displayTitle
  )}" data-desc="${escapeAttr(
    desc
  )}" class="my-4 relative p-4 pr-11 bg-[#F2EFE9] border border-[#E2DDD5] rounded-lg">
    <button type="button" data-action="remove-node" title="リンクカードを削除" aria-label="リンクカードを削除" class="absolute top-3 right-3 w-7 h-7 flex items-center justify-center rounded-full bg-[#E2DDD5]/80 hover:bg-[#7F1D1D] text-[#1C1917] hover:text-[#FBF9F5] text-sm leading-none transition-colors">×</button>
    <p data-role="link-title" class="font-editorial text-sm sm:text-base font-semibold text-[#1C1917] line-clamp-2">${escapeHtml(
      displayTitle
    )}</p>
    ${descBlock}
    <p class="mt-1.5 text-xs text-[#78716C] truncate">${escapeHtml(url)}</p>
  </div>`;
}

function buildXEmbedCardHtml(
  data: XEmbedData,
  embedId = '',
  isLoading = false
): string {
  const payload = encodeXEmbedPayload(data);
  const formattedDate = formatXDateJa(data.createdAt);

  const avatarHtml = data.avatarUrl
    ? `<img src="${escapeAttr(data.avatarUrl)}" alt="${escapeAttr(
        data.authorName
      )}" referrerpolicy="no-referrer" class="w-10 h-10 rounded-full object-cover bg-[#EFF3F4] shrink-0 border border-[#CFD9DE]/50" />`
    : `<div class="w-10 h-10 rounded-full bg-[#EFF3F4] text-[#536471] flex items-center justify-center font-bold text-sm shrink-0">${escapeHtml(
        (data.authorName || 'X').slice(0, 1)
      )}</div>`;

  const verifiedBadge = data.verified
    ? `<svg viewBox="0 0 22 22" class="w-4 h-4 text-[#1D9BF0] shrink-0 fill-current" aria-hidden="true"><path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z"/></svg>`
    : '';

  const imagesHtml =
    data.images.length > 0
      ? `<div class="px-4 pt-2 ${
          data.images.length > 1 ? 'grid grid-cols-2 gap-1.5' : ''
        }">${data.images
          .map(
            (imgUrl) =>
              `<div class="rounded-xl overflow-hidden border border-[#CFD9DE]/70 bg-[#F7F9F9]"><img src="${escapeAttr(
                imgUrl
              )}" alt="${escapeAttr(
                data.authorName
              )}の投稿画像" referrerpolicy="no-referrer" class="w-full max-h-[460px] object-cover block" /></div>`
          )
          .join('')}</div>`
      : '';

  const bodyHtml = isLoading
    ? `<div class="px-4 py-3 text-sm text-[#536471]">Xの投稿を読み込み中...</div>`
    : data.text
      ? `<div class="px-4 py-1.5 text-[15px] leading-[1.6] text-[#0F1419] whitespace-pre-wrap break-words">${escapeHtml(
          data.text
        )}</div>`
      : '';

  const dateHtml = formattedDate
    ? `<div class="px-4 pt-2.5 pb-2 text-[13px] text-[#536471]">${escapeHtml(
        formattedDate
      )}</div>`
    : '';

  const statsParts: string[] = [];
  if (typeof data.likes === 'number') {
    statsParts.push(`<span>♥ ${data.likes.toLocaleString()}</span>`);
  }
  if (typeof data.replies === 'number') {
    statsParts.push(`<span>💬 ${data.replies.toLocaleString()}</span>`);
  }

  return `<div contenteditable="false" data-editor-node="x-embed" data-embed-id="${escapeAttr(
    embedId
  )}" data-url="${escapeAttr(data.url)}" data-payload="${escapeAttr(
    payload
  )}" class="my-6 max-w-[540px] relative bg-white border border-[#CFD9DE] rounded-2xl overflow-hidden text-[#0F1419]">
    <button type="button" data-action="remove-node" title="Xの埋め込みを削除" aria-label="Xの埋め込みを削除" class="absolute top-3 right-11 z-10 w-7 h-7 flex items-center justify-center rounded-full bg-[#EFF3F4] hover:bg-[#7F1D1D] text-[#536471] hover:text-[#FBF9F5] text-sm leading-none transition-colors">×</button>
    <div class="px-4 pt-3.5 pb-2 flex items-start justify-between gap-3">
      <div class="flex items-center gap-2.5 min-w-0">
        ${avatarHtml}
        <div class="min-w-0 leading-tight">
          <div class="flex items-center gap-1">
            <span class="font-bold text-[15px] text-[#0F1419] truncate">${escapeHtml(
              data.authorName
            )}</span>
            ${verifiedBadge}
          </div>
          ${
            data.authorHandle
              ? `<p class="mt-0.5 text-[13px] text-[#536471] truncate">@${escapeHtml(
                  data.authorHandle
                )}</p>`
              : ''
          }
        </div>
      </div>
      <svg viewBox="0 0 24 24" class="w-5 h-5 fill-current text-[#0F1419] shrink-0 mt-1" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
    </div>
    ${bodyHtml}
    ${imagesHtml}
    ${dateHtml}
    <div class="mx-4 py-2.5 border-t border-[#EFF3F4] flex items-center justify-between gap-3 text-[13px] text-[#536471]">
      <div class="flex items-center gap-4 tabular-nums">${statsParts.join('')}</div>
      <span class="text-xs font-medium text-[#1D9BF0] truncate">${escapeHtml(
        data.url
      )}</span>
    </div>
  </div>`;
}

function markdownToEditorHtml(markdown: string): string {
  const chunks = markdown
    .split(/\n\s*\n/)
    .map((c) => c.trim())
    .filter(Boolean);

  if (chunks.length === 0) {
    return '<p><br></p>';
  }

  const htmlParts: string[] = [];

  for (const chunk of chunks) {
    const imgMatch = chunk.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      htmlParts.push(buildImageFigureHtml(imgMatch[2], imgMatch[1]));
      continue;
    }

    const xMatch = chunk.match(/^\[x-embed\]\(([^)]+)\)$/);
    if (xMatch) {
      const [rawUrl, encodedPayload = ''] = xMatch[1].split('|');
      const decoded = encodedPayload ? decodeXEmbedPayload(encodedPayload) : null;
      htmlParts.push(
        buildXEmbedCardHtml(
          decoded ?? {
            url: rawUrl,
            authorName: 'Xの投稿',
            authorHandle: '',
            text: rawUrl,
            images: [],
          }
        )
      );
      continue;
    }

    const cardMatch = chunk.match(/^\[link-card\]\(([^)]+)\)$/);
    if (cardMatch) {
      const [rawUrl, rawTitle = '', rawDesc = ''] = cardMatch[1].split('|');
      htmlParts.push(buildLinkCardHtml(rawUrl, rawTitle, rawDesc));
      continue;
    }

    if (/^https?:\/\/[^\s]+$/.test(chunk)) {
      htmlParts.push(buildLinkCardHtml(chunk, getHostnameLabel(chunk), ''));
      continue;
    }

    if (chunk.startsWith('## ')) {
      htmlParts.push(`<h2>${inlineMarkdownToHtml(chunk.slice(3).trim())}</h2>`);
      continue;
    }

    if (chunk.startsWith('### ')) {
      htmlParts.push(`<h3>${inlineMarkdownToHtml(chunk.slice(4).trim())}</h3>`);
      continue;
    }

    if (chunk.startsWith('> ')) {
      const quoteBody = chunk
        .split('\n')
        .map((l) => l.replace(/^>\s?/, ''))
        .join('\n');
      htmlParts.push(`<blockquote>${inlineMarkdownToHtml(quoteBody)}</blockquote>`);
      continue;
    }

    const lines = chunk.split('\n');
    if (lines.every((l) => l.trim().startsWith('- '))) {
      const lis = lines
        .map((l) => `<li>${inlineMarkdownToHtml(l.trim().slice(2))}</li>`)
        .join('');
      htmlParts.push(`<ul>${lis}</ul>`);
      continue;
    }

    if (lines.every((l) => /^\d+\.\s/.test(l.trim()))) {
      const lis = lines
        .map((l) => `<li>${inlineMarkdownToHtml(l.trim().replace(/^\d+\.\s/, ''))}</li>`)
        .join('');
      htmlParts.push(`<ol>${lis}</ol>`);
      continue;
    }

    htmlParts.push(`<p>${inlineMarkdownToHtml(chunk)}</p>`);
  }

  const lastChunk = chunks[chunks.length - 1];
  if (
    /^!\[([^\]]*)\]\(([^)]+)\)$/.test(lastChunk) ||
    /^\[x-embed\]\(([^)]+)\)$/.test(lastChunk) ||
    /^\[link-card\]\(([^)]+)\)$/.test(lastChunk) ||
    /^https?:\/\/[^\s]+$/.test(lastChunk)
  ) {
    htmlParts.push('<p><br></p>');
  }

  return htmlParts.join('');
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as HTMLElement;
  const tag = el.tagName;

  if (tag === 'BR') {
    return '\n';
  }

  if (el.dataset.editorNode) {
    return '';
  }

  const inner = Array.from(el.childNodes).map(serializeInlineNode).join('');

  if (tag === 'STRONG' || tag === 'B') {
    const trimmed = inner.trim();
    return trimmed ? `**${trimmed}**` : '';
  }

  if (tag === 'CODE') {
    const trimmed = inner.trim();
    return trimmed ? `\`${trimmed}\`` : '';
  }

  return inner;
}

function cleanBlockText(el: HTMLElement): string {
  return Array.from(el.childNodes)
    .map(serializeInlineNode)
    .join('')
    .replace(/\n+$/g, '')
    .trim();
}

function serializeEditorDomToMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = (child.textContent ?? '').replace(/\u00a0/g, ' ').trim();
      if (text) {
        blocks.push(text);
      }
      continue;
    }

    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as HTMLElement;

    const nodeType = el.dataset.editorNode;
    if (nodeType === 'image') {
      const url =
        el.dataset.url ||
        el.querySelector('img')?.getAttribute('src') ||
        '';
      const captionInput = el.querySelector<HTMLInputElement>(
        'input[data-role="caption"]'
      );
      const caption = (captionInput?.value ?? '').replace(/\]/g, '').trim();
      if (url) {
        blocks.push(`![${caption}](${url})`);
      }
      continue;
    }

    if (nodeType === 'x-embed') {
      const url = (el.dataset.url || '').trim();
      const payload = (el.dataset.payload || '').trim();
      if (url) {
        blocks.push(`[x-embed](${url}|${payload})`);
      }
      continue;
    }

    if (nodeType === 'link') {
      const url = (el.dataset.url || '').trim();
      if (url) {
        const title = (el.dataset.title || '').replace(/[|)]/g, ' ').trim();
        const desc = (el.dataset.desc || '').replace(/[|)]/g, ' ').trim();
        blocks.push(`[link-card](${url}|${title}|${desc})`);
      }
      continue;
    }

    const tag = el.tagName;

    if (tag === 'IMG') {
      const src = el.getAttribute('src');
      if (src) blocks.push(`![](${src})`);
      continue;
    }

    if (tag === 'H1' || tag === 'H2') {
      const text = cleanBlockText(el);
      if (text) blocks.push(`## ${text}`);
      continue;
    }

    if (tag === 'H3' || tag === 'H4') {
      const text = cleanBlockText(el);
      if (text) blocks.push(`### ${text}`);
      continue;
    }

    if (tag === 'BLOCKQUOTE') {
      const text = cleanBlockText(el);
      if (text) {
        blocks.push(
          text
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n')
        );
      }
      continue;
    }

    if (tag === 'UL') {
      const items = Array.from(el.querySelectorAll(':scope > li'))
        .map((li) => cleanBlockText(li as HTMLElement))
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push(items.map((item) => `- ${item}`).join('\n'));
      }
      continue;
    }

    if (tag === 'OL') {
      const items = Array.from(el.querySelectorAll(':scope > li'))
        .map((li) => cleanBlockText(li as HTMLElement))
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push(items.map((item, i) => `${i + 1}. ${item}`).join('\n'));
      }
      continue;
    }

    const embeddedMedia = el.querySelector<HTMLElement>('[data-editor-node]');
    if (embeddedMedia) {
      const nestedUrl = embeddedMedia.dataset.url || '';
      if (embeddedMedia.dataset.editorNode === 'image' && nestedUrl) {
        blocks.push(`![](${nestedUrl})`);
      } else if (embeddedMedia.dataset.editorNode === 'x-embed' && nestedUrl) {
        blocks.push(`[x-embed](${nestedUrl}|${embeddedMedia.dataset.payload || ''})`);
      } else if (embeddedMedia.dataset.editorNode === 'link' && nestedUrl) {
        blocks.push(
          `[link-card](${nestedUrl}|${embeddedMedia.dataset.title || ''}|${embeddedMedia.dataset.desc || ''})`
        );
      }
    }

    const nestedImg = el.querySelector('img');
    if (nestedImg && !embeddedMedia) {
      const src = nestedImg.getAttribute('src');
      if (src) blocks.push(`![](${src})`);
    }

    const text = cleanBlockText(el);
    if (text) {
      blocks.push(text);
    }
  }

  return blocks.join('\n\n');
}

function createDomElementFromHtml(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild as HTMLElement;
}

export function UnifiedRichEditor({
  value,
  onChange,
  onUploadingChange,
  onError,
}: UnifiedRichEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const isComposingRef = useRef(false);
  const lastSyncedMarkdownRef = useRef<string | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [activeFormat, setActiveFormat] = useState<ActiveBlockFormat>('p');
  const [isBoldActive, setIsBoldActive] = useState(false);
  const [selectionMenu, setSelectionMenu] = useState<SelectionMenuPos | null>(null);
  const [isEmpty, setIsEmpty] = useState(() => value.trim() === '');

  // Hydrate editor DOM when external value changes (initial mount or switching back from Preview)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (lastSyncedMarkdownRef.current === value) return;

    el.innerHTML = markdownToEditorHtml(value);
    lastSyncedMarkdownRef.current = value;
    setIsEmpty(value.trim() === '');
    setSelectionMenu(null);
  }, [value]);

  const syncFromDom = () => {
    const el = editorRef.current;
    if (!el) return;
    const md = serializeEditorDomToMarkdown(el);
    lastSyncedMarkdownRef.current = md;
    setIsEmpty(md.trim() === '' && !el.querySelector('[data-editor-node]'));
    onChange(md);
  };

  const getTopLevelBlock = (node: Node | null): HTMLElement | null => {
    const root = editorRef.current;
    if (!root || !node) return null;
    let cur: Node | null = node;
    while (cur && cur.parentNode !== root) {
      cur = cur.parentNode;
    }
    return cur && cur.nodeType === Node.ELEMENT_NODE ? (cur as HTMLElement) : null;
  };

  const updateSelectionState = () => {
    const root = editorRef.current;
    const container = containerRef.current;
    if (!root || !container) return;

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      setSelectionMenu(null);
      return;
    }

    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) {
      setSelectionMenu(null);
      return;
    }

    // Ignore selections inside non-editable media nodes (e.g. image captions)
    const startEl =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as HTMLElement)
        : range.startContainer.parentElement;
    if (startEl?.closest('[data-editor-node]')) {
      setSelectionMenu(null);
      return;
    }

    savedRangeRef.current = range.cloneRange();

    let cur: Node | null = range.startContainer;
    let detected: ActiveBlockFormat = 'p';
    while (cur && cur !== root) {
      if (cur.nodeType === Node.ELEMENT_NODE) {
        const tag = (cur as HTMLElement).tagName;
        if (tag === 'H2' || tag === 'H1') {
          detected = 'h2';
          break;
        }
        if (tag === 'H3' || tag === 'H4') {
          detected = 'h3';
          break;
        }
      }
      cur = cur.parentNode;
    }
    setActiveFormat(detected);

    try {
      setIsBoldActive(document.queryCommandState('bold'));
    } catch {
      setIsBoldActive(false);
    }

    // Show floating toolbar only when text is selected/highlighted
    if (sel.isCollapsed || sel.toString().trim().length === 0) {
      setSelectionMenu(null);
      return;
    }

    const rawRect = range.getBoundingClientRect();
    const rect =
      rawRect.width > 0 || rawRect.height > 0
        ? rawRect
        : range.getClientRects()[0];

    if (!rect || (rect.width === 0 && rect.height === 0)) {
      setSelectionMenu(null);
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const centerLeft = rect.left + rect.width / 2 - containerRect.left;
    const clampedLeft = Math.max(125, Math.min(containerRect.width - 125, centerLeft));

    // Place above selection unless too close to top of viewport
    const showBelow = rect.top < 120;
    const top = showBelow
      ? rect.bottom - containerRect.top + 8
      : rect.top - containerRect.top - 8;

    setSelectionMenu({
      top,
      left: clampedLeft,
      placement: showBelow ? 'below' : 'above',
    });
  };

  useEffect(() => {
    const onSelectionChange = () => updateSelectionState();
    const onScrollOrResize = () => {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
        updateSelectionState();
      }
    };
    document.addEventListener('selectionchange', onSelectionChange);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  const placeCaretInElement = (el: HTMLElement, atEnd = false) => {
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    if (atEnd && el.lastChild) {
      range.selectNodeContents(el);
      range.collapse(false);
    } else {
      range.setStart(el, 0);
      range.collapse(true);
    }
    sel.removeAllRanges();
    sel.addRange(range);
    savedRangeRef.current = range.cloneRange();
  };

  const selectAllInElement = (el: HTMLElement) => {
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
    savedRangeRef.current = range.cloneRange();
  };

  const ensureParagraphStructure = () => {
    const el = editorRef.current;
    if (!el) return;
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    } catch {
      // ignore unsupported
    }
    if (el.childNodes.length === 0) {
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      el.appendChild(p);
      placeCaretInElement(p);
    }
  };

  const restoreSelection = () => {
    const root = editorRef.current;
    if (!root) return;
    root.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (savedRangeRef.current && root.contains(savedRangeRef.current.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const applyHeadingOrParagraph = (targetTag: 'p' | 'h2' | 'h3') => {
    restoreSelection();
    ensureParagraphStructure();

    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return;

    const topBlock = getTopLevelBlock(sel.getRangeAt(0).startContainer);
    if (topBlock && !topBlock.dataset.editorNode) {
      const desiredUpper = targetTag.toUpperCase();
      // Clicking an already-active heading toggles it back to body paragraph <p>
      const nextTag = topBlock.tagName === desiredUpper ? 'P' : desiredUpper;
      const replacement = document.createElement(nextTag);
      replacement.innerHTML = topBlock.innerHTML || '<br>';
      topBlock.replaceWith(replacement);
      selectAllInElement(replacement);
    } else {
      document.execCommand('formatBlock', false, `<${targetTag}>`);
    }

    syncFromDom();
    updateSelectionState();
  };

  const applyBoldToggle = () => {
    restoreSelection();
    document.execCommand('bold');
    syncFromDom();
    updateSelectionState();
  };

  // Upload a data URL to /api/uploads and back up to IndexedDB
  const uploadDataUrl = async (
    dataUrl: string,
    filename?: string,
    mimeType?: string
  ): Promise<string> => {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
    const resolvedMime = mimeType || match?.[1] || 'image/png';

    return uploadImageWithBackup({
      filename: filename || 'pasted-image.png',
      mimeType: resolvedMime,
      dataBase64: dataUrl,
    });
  };

  const uploadImageFile = async (file: File): Promise<string> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('画像の読み込みに失敗しました。'));
        }
      };
      reader.onerror = () => reject(new Error('画像の読み込みに失敗しました。'));
      reader.readAsDataURL(file);
    });
    return uploadDataUrl(dataUrl, file.name, file.type);
  };

  const insertMediaNodeAtCursor = (mediaEl: HTMLElement) => {
    const root = editorRef.current;
    if (!root) return;

    const sel = window.getSelection();
    let currentRange: Range | null = null;
    if (sel && sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).startContainer)) {
      currentRange = sel.getRangeAt(0);
    } else if (savedRangeRef.current && root.contains(savedRangeRef.current.startContainer)) {
      currentRange = savedRangeRef.current;
    }

    const topBlock = currentRange ? getTopLevelBlock(currentRange.startContainer) : null;

    if (topBlock && root.contains(topBlock)) {
      const isBlockEmpty =
        !topBlock.dataset.editorNode &&
        topBlock.tagName !== 'UL' &&
        topBlock.tagName !== 'OL' &&
        (topBlock.textContent ?? '').replace(/\u00a0/g, '').trim() === '';

      if (isBlockEmpty) {
        topBlock.replaceWith(mediaEl);
      } else {
        topBlock.insertAdjacentElement('afterend', mediaEl);
      }
    } else {
      root.appendChild(mediaEl);
    }

    const nextSibling = mediaEl.nextElementSibling as HTMLElement | null;
    if (!nextSibling || Boolean(nextSibling.dataset.editorNode)) {
      const nextP = document.createElement('p');
      nextP.innerHTML = '<br>';
      mediaEl.insertAdjacentElement('afterend', nextP);
      placeCaretInElement(nextP);
    } else {
      placeCaretInElement(nextSibling);
    }

    setSelectionMenu(null);
    syncFromDom();
  };

  const insertImageFiles = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    onError?.(null);
    onUploadingChange?.(true);
    try {
      for (const file of imageFiles) {
        const url = await uploadImageFile(file);
        const figure = createDomElementFromHtml(buildImageFigureHtml(url, ''));
        insertMediaNodeAtCursor(figure);
      }
    } catch (err) {
      onError?.(
        err instanceof Error ? err.message : '写真の貼り付けに失敗しました。'
      );
    } finally {
      onUploadingChange?.(false);
    }
  };

  const insertDataUrlImage = async (dataUrl: string) => {
    onError?.(null);
    onUploadingChange?.(true);
    try {
      const url = await uploadDataUrl(dataUrl);
      const figure = createDomElementFromHtml(buildImageFigureHtml(url, ''));
      insertMediaNodeAtCursor(figure);
    } catch (err) {
      onError?.(
        err instanceof Error ? err.message : '写真の貼り付けに失敗しました。'
      );
    } finally {
      onUploadingChange?.(false);
    }
  };

  const insertImageUrl = (imageUrl: string) => {
    onError?.(null);
    const figure = createDomElementFromHtml(buildImageFigureHtml(imageUrl.trim(), ''));
    insertMediaNodeAtCursor(figure);
  };

  const isDirectImageUrl = (url: string): boolean =>
    /^https?:\/\/[^\s]+\.(png|jpe?g|webp|gif|avif)(\?[^\s]*)?$/i.test(url.trim());

  const extractImgSrcFromHtml = (html: string): string | null => {
    if (!html) return null;
    const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    return match ? match[1] : null;
  };

  const insertXEmbed = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!isXPostUrl(trimmed)) return;

    onError?.(null);
    const embedId = `x-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const loadingData: XEmbedData = {
      url: trimmed,
      authorName: 'Xの投稿',
      authorHandle: '',
      text: '',
      images: [],
    };
    const loadingEl = createDomElementFromHtml(
      buildXEmbedCardHtml(loadingData, embedId, true)
    );
    insertMediaNodeAtCursor(loadingEl);

    try {
      const res = await fetch('/api/x-embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      if (res.ok && editorRef.current) {
        const data = (await res.json()) as XEmbedData;
        const liveCard = editorRef.current.querySelector<HTMLElement>(
          `[data-embed-id="${embedId}"]`
        );
        if (liveCard) {
          const hydrated = createDomElementFromHtml(
            buildXEmbedCardHtml(data, embedId, false)
          );
          liveCard.replaceWith(hydrated);
          syncFromDom();
        }
      }
    } catch {
      if (editorRef.current) {
        const liveCard = editorRef.current.querySelector<HTMLElement>(
          `[data-embed-id="${embedId}"]`
        );
        if (liveCard) {
          const fallback = createDomElementFromHtml(
            buildXEmbedCardHtml(
              {
                ...loadingData,
                text: trimmed,
              },
              embedId,
              false
            )
          );
          liveCard.replaceWith(fallback);
          syncFromDom();
        }
      }
    }
  };

  const insertLinkCard = async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!/^https?:\/\/[^\s]+$/.test(trimmed)) return;

    if (isDirectImageUrl(trimmed)) {
      insertImageUrl(trimmed);
      return;
    }

    if (isXPostUrl(trimmed)) {
      await insertXEmbed(trimmed);
      return;
    }

    onError?.(null);
    const cardId = `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const fallbackTitle = getHostnameLabel(trimmed);
    const cardEl = createDomElementFromHtml(
      buildLinkCardHtml(trimmed, fallbackTitle, '', cardId)
    );
    insertMediaNodeAtCursor(cardEl);

    try {
      const res = await fetch('/api/link-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      if (res.ok && editorRef.current) {
        const data = (await res.json()) as {
          title?: string;
          description?: string;
        };
        const liveCard = editorRef.current.querySelector<HTMLElement>(
          `[data-card-id="${cardId}"]`
        );
        if (liveCard && (data.title || data.description)) {
          const nextTitle = data.title || fallbackTitle;
          const nextDesc = data.description || '';
          liveCard.dataset.title = nextTitle;
          liveCard.dataset.desc = nextDesc;
          const titleEl = liveCard.querySelector<HTMLElement>('[data-role="link-title"]');
          const descEl = liveCard.querySelector<HTMLElement>('[data-role="link-desc"]');
          if (titleEl) titleEl.textContent = nextTitle;
          if (descEl) {
            descEl.textContent = nextDesc;
            descEl.classList.toggle('hidden', !nextDesc);
          }
          syncFromDom();
        }
      }
    } catch {
      // Keep hostname fallback
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.dataset?.role === 'caption') return;

    // 1. Check pasted image files
    const directFiles = Array.from(e.clipboardData.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    const itemFiles = Array.from(e.clipboardData.items || [])
      .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
      .map((it) => it.getAsFile())
      .filter((f): f is File => Boolean(f));
    const imageFiles = directFiles.length > 0 ? directFiles : itemFiles;

    if (imageFiles.length > 0) {
      e.preventDefault();
      await insertImageFiles(imageFiles);
      return;
    }

    const pastedText = (e.clipboardData.getData('text/plain') || '').trim();
    const pastedHtml = e.clipboardData.getData('text/html') || '';

    // 2. Check pasted X (Twitter) post URL onto an empty paragraph or replacing the paragraph
    if (pastedText && isXPostUrl(pastedText)) {
      const sel = window.getSelection();
      const topBlock =
        sel && sel.rangeCount > 0
          ? getTopLevelBlock(sel.getRangeAt(0).startContainer)
          : null;
      const blockText = topBlock
        ? (topBlock.textContent ?? '').replace(/\u00a0/g, '').trim()
        : '';
      const selectedText = sel ? sel.toString().trim() : '';
      if (
        !topBlock ||
        (!topBlock.dataset.editorNode &&
          (blockText === '' || selectedText === blockText))
      ) {
        e.preventDefault();
        await insertXEmbed(pastedText);
        return;
      }
    }

    // 3. Check copied HTML <img> element
    const htmlImgSrc = extractImgSrcFromHtml(pastedHtml);
    if (htmlImgSrc && (!pastedText || /^https?:\/\/[^\s]+$/.test(pastedText))) {
      e.preventDefault();
      if (htmlImgSrc.startsWith('data:image/')) {
        await insertDataUrlImage(htmlImgSrc);
      } else if (/^https?:\/\/[^\s]+$/i.test(htmlImgSrc)) {
        insertImageUrl(htmlImgSrc);
      }
      return;
    }

    // 4. Check pasted data:image base64 string
    if (/^data:image\/[a-zA-Z0-9+.-]+;base64,/.test(pastedText)) {
      e.preventDefault();
      await insertDataUrlImage(pastedText);
      return;
    }

    // 5. Check direct image URL
    if (pastedText && isDirectImageUrl(pastedText)) {
      e.preventDefault();
      insertImageUrl(pastedText);
      return;
    }

    // 6. Check standalone webpage URL pasted into an empty paragraph -> link card
    if (pastedText && /^https?:\/\/[^\s]+$/.test(pastedText)) {
      const sel = window.getSelection();
      const topBlock =
        sel && sel.rangeCount > 0
          ? getTopLevelBlock(sel.getRangeAt(0).startContainer)
          : null;
      const blockText = topBlock
        ? (topBlock.textContent ?? '').replace(/\u00a0/g, '').trim()
        : '';
      const selectedText = sel ? sel.toString().trim() : '';
      if (
        !topBlock ||
        (!topBlock.dataset.editorNode &&
          (blockText === '' || selectedText === blockText))
      ) {
        e.preventDefault();
        await insertLinkCard(pastedText);
        return;
      }
    }

    // 6. Normalize pasted text as clean body paragraphs
    const rawPlain = e.clipboardData.getData('text/plain');
    if (rawPlain) {
      e.preventDefault();
      const paragraphs = rawPlain.replace(/\r\n/g, '\n').split(/\n\s*\n/);
      if (paragraphs.length === 1 && !paragraphs[0].includes('\n')) {
        document.execCommand('insertText', false, paragraphs[0]);
      } else {
        const html = paragraphs
          .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>') || '<br>'}</p>`)
          .join('');
        document.execCommand('insertHTML', false, html);
      }
      syncFromDom();
    }
  };

  const setSelectionAtDropPoint = (clientX: number, clientY: number) => {
    const root = editorRef.current;
    if (!root) return;
    const sel = window.getSelection();
    if (!sel) return;

    let range: Range | null = null;
    if ('caretRangeFromPoint' in document && typeof document.caretRangeFromPoint === 'function') {
      range = document.caretRangeFromPoint(clientX, clientY);
    } else if (
      'caretPositionFromPoint' in document &&
      typeof (document as Document & {
        caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      }).caretPositionFromPoint === 'function'
    ) {
      const pos = (document as Document & {
        caretPositionFromPoint: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      }).caretPositionFromPoint(clientX, clientY);
      if (pos) {
        range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        range.collapse(true);
      }
    }

    if (range && root.contains(range.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(range);
      savedRangeRef.current = range.cloneRange();
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);

    setSelectionAtDropPoint(e.clientX, e.clientY);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const imageFiles = Array.from(e.dataTransfer.files).filter((f) =>
        f.type.startsWith('image/')
      );
      if (imageFiles.length > 0) {
        await insertImageFiles(imageFiles);
        return;
      }
    }

    const html = e.dataTransfer.getData('text/html') || '';
    const imgSrc = extractImgSrcFromHtml(html);
    if (imgSrc) {
      if (imgSrc.startsWith('data:image/')) {
        await insertDataUrlImage(imgSrc);
        return;
      }
      if (/^https?:\/\/[^\s]+$/i.test(imgSrc)) {
        insertImageUrl(imgSrc);
        return;
      }
    }

    const uriList = e.dataTransfer.getData('text/uri-list')?.trim();
    const plain = e.dataTransfer.getData('text/plain')?.trim();
    const droppedText = (
      uriList && !uriList.startsWith('#') ? uriList.split(/\r?\n/)[0] : plain
    )?.trim();

    if (droppedText) {
      if (/^data:image\/[a-zA-Z0-9+.-]+;base64,/.test(droppedText)) {
        await insertDataUrlImage(droppedText);
        return;
      }
      if (isDirectImageUrl(droppedText)) {
        insertImageUrl(droppedText);
        return;
      }
      if (/^https?:\/\/[^\s]+$/.test(droppedText)) {
        await insertLinkCard(droppedText);
      }
    }
  };

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.dataset?.role === 'caption') {
      syncFromDom();
      return;
    }

    if (isComposingRef.current) return;

    const root = editorRef.current;
    if (!root) return;

    if (root.childNodes.length === 0) {
      ensureParagraphStructure();
      syncFromDom();
      return;
    }

    syncFromDom();
    updateSelectionState();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.dataset?.role === 'caption') return;
    if (e.nativeEvent.isComposing || isComposingRef.current) return;

    const root = editorRef.current;
    const sel = window.getSelection();
    if (!root || !sel || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    const topBlock = getTopLevelBlock(range.startContainer);
    if (!topBlock) return;

    // Enter inside H2 / H3 starts a normal body paragraph below
    if (
      (topBlock.tagName === 'H2' || topBlock.tagName === 'H3') &&
      e.key === 'Enter' &&
      !e.shiftKey
    ) {
      e.preventDefault();
      const newP = document.createElement('p');
      newP.innerHTML = '<br>';
      topBlock.insertAdjacentElement('afterend', newP);
      placeCaretInElement(newP);
      syncFromDom();
      updateSelectionState();
      return;
    }

    // Backspace at start of an empty paragraph right after a photo/link card deletes the card cleanly
    if (e.key === 'Backspace' && range.collapsed) {
      const blockText = (topBlock.textContent ?? '').replace(/\u00a0/g, '').trim();
      const atStart = range.startOffset === 0;
      const prevEl = topBlock.previousElementSibling as HTMLElement | null;

      if (
        blockText === '' &&
        atStart &&
        prevEl &&
        Boolean(prevEl.dataset.editorNode)
      ) {
        e.preventDefault();
        prevEl.remove();
        syncFromDom();
      }
    }
  };

  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const removeBtn = target.closest<HTMLElement>('[data-action="remove-node"]');
    if (removeBtn) {
      e.preventDefault();
      e.stopPropagation();
      const mediaNode = removeBtn.closest<HTMLElement>('[data-editor-node]');
      if (mediaNode) {
        const nextFocus =
          (mediaNode.nextElementSibling as HTMLElement | null) ||
          (mediaNode.previousElementSibling as HTMLElement | null);
        mediaNode.remove();
        ensureParagraphStructure();
        if (nextFocus && !nextFocus.dataset.editorNode) {
          placeCaretInElement(nextFocus);
        }
        syncFromDom();
      }
      return;
    }

    updateSelectionState();
  };

  const bubbleBtnClass = (active: boolean) =>
    `inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
      active
        ? 'bg-[#14532D] text-[#FBF9F5]'
        : 'text-[#F5F2EB] hover:bg-white/15'
    }`;

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingOver) setIsDraggingOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDraggingOver(false);
        }
      }}
      onDrop={handleDrop}
      className={`relative rounded-lg transition-colors ${
        isDraggingOver ? 'ring-2 ring-[#14532D] bg-[#14532D]/[0.03]' : ''
      }`}
    >
      {/* Minimalist Helper & Photo Trigger (no heading/format selector bar) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#E2DDD5] text-xs text-[#78716C]">
        <span>
          文字を選択（ドラッグ）すると「大見出し・小見出し・太字」に変更できます。その他はすべて本文として入力でき、写真の貼り付け・ドラッグ＆ドロップやX（旧Twitter）のリンク貼り付けにも対応しています。
        </span>
        <label
          onMouseDown={() => {
            const sel = window.getSelection();
            if (
              sel &&
              sel.rangeCount > 0 &&
              editorRef.current?.contains(sel.getRangeAt(0).startContainer)
            ) {
              savedRangeRef.current = sel.getRangeAt(0).cloneRange();
            }
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline underline-offset-4 cursor-pointer shrink-0"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>画像を追加</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={async (e) => {
              if (e.target.files) {
                await insertImageFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </label>
      </div>

      {/* Floating Selection Popover (appears when text/sentence is highlighted) */}
      {selectionMenu && (
        <div
          role="toolbar"
          aria-label="選択テキストの書式設定"
          style={{
            top: `${selectionMenu.top}px`,
            left: `${selectionMenu.left}px`,
            transform:
              selectionMenu.placement === 'above'
                ? 'translate(-50%, -100%)'
                : 'translate(-50%, 0)',
          }}
          className="absolute z-40 flex items-center gap-0.5 p-1 bg-[#1C1917] text-[#FBF9F5] rounded-md shadow-lg border border-[#44403C]"
        >
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyHeadingOrParagraph('h2');
            }}
            className={bubbleBtnClass(activeFormat === 'h2')}
            title="選択中の段落を大見出しにする（再度押すと本文へ戻ります）"
          >
            <Heading2 className="w-3.5 h-3.5" />
            <span>大見出し</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyHeadingOrParagraph('h3');
            }}
            className={bubbleBtnClass(activeFormat === 'h3')}
            title="選択中の段落を小見出しにする（再度押すと本文へ戻ります）"
          >
            <Heading3 className="w-3.5 h-3.5" />
            <span>小見出し</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyBoldToggle();
            }}
            className={bubbleBtnClass(isBoldActive)}
            title="選択した文字を太字にする"
          >
            <Bold className="w-3.5 h-3.5" />
            <span>太字</span>
          </button>

          {(activeFormat === 'h2' || activeFormat === 'h3') && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyHeadingOrParagraph('p');
              }}
              className="px-2 py-1.5 text-xs text-[#D6CEBE] hover:text-[#FBF9F5] hover:bg-white/10 rounded whitespace-nowrap"
            >
              本文に戻す
            </button>
          )}
        </div>
      )}

      {isDraggingOver && (
        <div className="mb-3 p-2.5 bg-[#14532D] text-[#FBF9F5] text-xs text-center rounded-md">
          ここにドロップすると、写真やURLカードを記事内へそのまま差し込めます
        </div>
      )}

      {/* Single Unified Canvas for Text, Headings, Photos, and Link Cards */}
      <div className="relative">
        {isEmpty && (
          <div className="pointer-events-none absolute top-0 left-0 right-0 text-[16px] leading-[1.75] text-[#A8A29E]">
            ここに本文を入力し、写真（貼り付け・ドラッグ＆ドロップ）やURLもそのまま入れられます...
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="記事の編集キャンバス"
          onFocus={() => {
            ensureParagraphStructure();
            updateSelectionState();
          }}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={() => {
            isComposingRef.current = false;
            handleInput({
              target: editorRef.current,
            } as unknown as React.FormEvent<HTMLDivElement>);
          }}
          onInput={handleInput}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onClick={handleEditorClick}
          onKeyUp={updateSelectionState}
          onMouseUp={updateSelectionState}
          className="unified-editor"
        />
      </div>
    </div>
  );
}
