import type { ReactNode } from 'react';
import { ExternalLink, Link2 } from 'lucide-react';
import { ArchivalImage } from './ArchivalImage.tsx';
import { XEmbedCard } from './XEmbedCard.tsx';
import { decodeXEmbedPayload } from '../utils/xEmbed.ts';

interface ProseRendererProps {
  content: string;
}

function renderInlineFormatting(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#1C1917]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 text-xs font-mono bg-[#F2EFE9] border border-[#E2DDD5] rounded text-[#1C1917]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^https?:\/\/[^\s)]+$/.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#14532D] underline underline-offset-4 break-all hover:text-[#166534]"
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

export function ProseRenderer({ content }: ProseRendererProps) {
  const blocks = content.split(/\n\s*\n/).filter((b) => b.trim().length > 0);

  return (
    <div className="space-y-3.5 text-[16px] leading-[1.8] text-[#292524] max-w-2xl mx-auto">
      {blocks.map((block, index) => {
        const trimmed = block.trim();

        // Image block: ![caption](url)
        const imageMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imageMatch) {
          const [, caption, url] = imageMatch;
          return (
            <figure key={index} className="my-6">
              <ArchivalImage
                src={url}
                alt={caption || '記事内の写真'}
                fallbackTitle={caption || '記事内の写真'}
                fit="natural"
                className="rounded-lg"
              />
              {caption && (
                <figcaption className="mt-2 text-xs font-editorial italic text-[#57534E] text-center">
                  {caption}
                </figcaption>
              )}
            </figure>
          );
        }

        // X (Twitter) embed card block: [x-embed](url|base64_json)
        const xEmbedMatch = trimmed.match(/^\[x-embed\]\(([^)]+)\)$/);
        if (xEmbedMatch) {
          const [rawUrl, encodedPayload = ''] = xEmbedMatch[1].split('|');
          const decoded = encodedPayload
            ? decodeXEmbedPayload(encodedPayload)
            : null;
          if (decoded) {
            return <XEmbedCard key={index} data={decoded} />;
          }
          return (
            <XEmbedCard
              key={index}
              data={{
                url: rawUrl,
                authorName: 'Xの投稿',
                authorHandle: '',
                text: rawUrl,
                images: [],
              }}
            />
          );
        }

        // Link card block: [link-card](url|title|desc) or standalone URL line
        const linkCardMatch = trimmed.match(/^\[link-card\]\(([^)]+)\)$/);
        if (linkCardMatch) {
          const [rawUrl, rawTitle = '', rawDesc = ''] = linkCardMatch[1].split('|');
          let hostname = rawUrl;
          try {
            hostname = new URL(rawUrl).hostname;
          } catch {
            // keep rawUrl
          }
          return (
            <a
              key={index}
              href={rawUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block my-5 p-4 bg-[#F2EFE9] hover:bg-[#ECE7DD] border border-[#E2DDD5] rounded-lg transition-colors group"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-editorial text-base font-semibold text-[#1C1917] group-hover:text-[#14532D] transition-colors line-clamp-2">
                    {rawTitle || hostname}
                  </p>
                  {rawDesc && (
                    <p className="mt-1 text-xs text-[#57534E] line-clamp-2">
                      {rawDesc}
                    </p>
                  )}
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-[#78716C] truncate">
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{rawUrl}</span>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-[#78716C] group-hover:text-[#14532D] shrink-0 mt-1" />
              </div>
            </a>
          );
        }

        if (/^https?:\/\/[^\s]+$/.test(trimmed)) {
          let hostname = trimmed;
          try {
            hostname = new URL(trimmed).hostname;
          } catch {
            // keep trimmed
          }
          return (
            <a
              key={index}
              href={trimmed}
              target="_blank"
              rel="noopener noreferrer"
              className="block my-5 p-4 bg-[#F2EFE9] hover:bg-[#ECE7DD] border border-[#E2DDD5] rounded-lg transition-colors group"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-editorial text-base font-semibold text-[#1C1917] group-hover:text-[#14532D] transition-colors truncate">
                    {hostname}
                  </p>
                  <p className="mt-1 text-xs text-[#78716C] truncate">{trimmed}</p>
                </div>
                <ExternalLink className="w-4 h-4 text-[#78716C] group-hover:text-[#14532D] shrink-0" />
              </div>
            </a>
          );
        }

        // 大見出し (H2)
        if (trimmed.startsWith('## ')) {
          return (
            <h2
              key={index}
              className="font-editorial text-2xl sm:text-[26px] font-bold text-[#1C1917] pt-5 pb-2 border-b border-[#E2DDD5]"
            >
              {renderInlineFormatting(trimmed.slice(3))}
            </h2>
          );
        }

        // 小見出し (H3)
        if (trimmed.startsWith('### ')) {
          return (
            <h3
              key={index}
              className="font-editorial text-lg sm:text-xl font-semibold text-[#1C1917] pt-2"
            >
              {renderInlineFormatting(trimmed.slice(4))}
            </h3>
          );
        }

        // 引用
        if (trimmed.startsWith('> ')) {
          const quoteText = trimmed
            .split('\n')
            .map((line) => line.replace(/^>\s?/, ''))
            .join(' ');
          return (
            <blockquote
              key={index}
              className="py-5 px-2 my-6 border-y border-[#D6CEBE] font-editorial text-lg sm:text-xl italic text-[#1C1917] leading-relaxed"
            >
              {renderInlineFormatting(quoteText)}
            </blockquote>
          );
        }

        const lines = trimmed.split('\n');
        if (lines.every((l) => l.trim().startsWith('- '))) {
          return (
            <ul key={index} className="space-y-2.5 pl-5 list-disc marker:text-[#14532D]">
              {lines.map((line, i) => (
                <li key={i}>{renderInlineFormatting(line.trim().slice(2))}</li>
              ))}
            </ul>
          );
        }

        if (lines.every((l) => /^\d+\.\s/.test(l.trim()))) {
          return (
            <ol
              key={index}
              className="space-y-2.5 pl-5 list-decimal marker:font-mono marker:text-sm marker:text-[#14532D]"
            >
              {lines.map((line, i) => (
                <li key={i}>
                  {renderInlineFormatting(line.trim().replace(/^\d+\.\s/, ''))}
                </li>
              ))}
            </ol>
          );
        }

        return <p key={index}>{renderInlineFormatting(trimmed)}</p>;
      })}
    </div>
  );
}
