import { useState } from 'react';
import { ExternalLink, Heart, MessageCircle } from 'lucide-react';
import { formatXDateJa, type XEmbedData } from '../utils/xEmbed.ts';

interface XEmbedCardProps {
  data: XEmbedData;
}

export function XEmbedCard({ data }: XEmbedCardProps) {
  const [avatarError, setAvatarError] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});

  const formattedDate = formatXDateJa(data.createdAt);
  const visibleImages = data.images.filter((_, idx) => !failedImages[idx]);

  return (
    <div className="my-6 max-w-[540px] bg-white border border-[#CFD9DE] rounded-2xl overflow-hidden text-[#0F1419]">
      {/* Header */}
      <div className="px-4 pt-3.5 pb-2 flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {data.avatarUrl && !avatarError ? (
            <img
              src={data.avatarUrl}
              alt={data.authorName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-10 h-10 rounded-full object-cover bg-[#EFF3F4] shrink-0 border border-[#CFD9DE]/50"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#EFF3F4] text-[#536471] flex items-center justify-center font-bold text-sm shrink-0">
              {(data.authorName || 'X').slice(0, 1)}
            </div>
          )}

          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1">
              <span className="font-bold text-[15px] text-[#0F1419] truncate">
                {data.authorName}
              </span>
              {data.verified && (
                <svg
                  viewBox="0 0 22 22"
                  aria-label="認証済みアカウント"
                  className="w-4 h-4 text-[#1D9BF0] shrink-0 fill-current"
                >
                  <path d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816zM9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z" />
                </svg>
              )}
            </div>
            {data.authorHandle && (
              <p className="mt-0.5 text-[13px] text-[#536471] truncate">
                @{data.authorHandle}
              </p>
            )}
          </div>
        </div>

        <a
          href={data.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Xで開く"
          className="text-[#0F1419] hover:opacity-70 transition-opacity shrink-0 p-1"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </a>
      </div>

      {/* Body Text */}
      {data.text && (
        <div className="px-4 py-1.5 text-[15px] leading-[1.6] text-[#0F1419] whitespace-pre-wrap break-words">
          {data.text}
        </div>
      )}

      {/* Attached Photos */}
      {visibleImages.length > 0 && (
        <div
          className={`px-4 pt-2 ${
            visibleImages.length > 1 ? 'grid grid-cols-2 gap-1.5' : ''
          }`}
        >
          {visibleImages.map((imgUrl, idx) => (
            <div
              key={`${imgUrl}-${idx}`}
              className="rounded-xl overflow-hidden border border-[#CFD9DE]/70 bg-[#F7F9F9]"
            >
              <img
                src={imgUrl}
                alt={`${data.authorName}の投稿画像`}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [idx]: true }))
                }
                className="w-full max-h-[460px] object-cover block"
              />
            </div>
          ))}
        </div>
      )}

      {/* Timestamp */}
      {formattedDate && (
        <div className="px-4 pt-2.5 pb-2 text-[13px] text-[#536471]">
          {formattedDate}
        </div>
      )}

      {/* Footer Engagement & Link */}
      <div className="mx-4 py-2.5 border-t border-[#EFF3F4] flex items-center justify-between gap-3 text-[13px] text-[#536471]">
        <div className="flex items-center gap-5 tabular-nums">
          {typeof data.likes === 'number' && (
            <span className="inline-flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-[#F91880]" />
              <span>{data.likes.toLocaleString()}</span>
            </span>
          )}
          {typeof data.replies === 'number' && (
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-[#1D9BF0]" />
              <span>{data.replies.toLocaleString()}</span>
            </span>
          )}
        </div>

        <a
          href={data.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D9BF0] hover:underline underline-offset-2 ml-auto"
        >
          <span>Xで投稿を見る</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
