import { useEffect, useRef, useState } from 'react';
import { FileUp, PenLine, X } from 'lucide-react';
import type { PostDraftPayload } from '../types.ts';
import { importArticleFromFile } from '../utils/articleFile.ts';

interface PostStartChoiceModalProps {
  open: boolean;
  onClose: () => void;
  onCreateNew: () => void;
  onImportFromFile: (draft: PostDraftPayload, filename: string) => void;
}

export function PostStartChoiceModal({
  open,
  onClose,
  onCreateNew,
  onImportFromFile,
}: PostStartChoiceModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setFileError(null);
      setIsDragging(false);
      setIsLoadingFile(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const processSelectedFile = async (file: File) => {
    setFileError(null);
    setIsLoadingFile(true);
    try {
      const { draft, filename } = await importArticleFromFile(file);
      onImportFromFile(draft, filename);
    } catch (err) {
      setFileError(
        err instanceof Error
          ? err.message
          : '記事ファイルの読み込みに失敗しました。'
      );
    } finally {
      setIsLoadingFile(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-choice-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/45 backdrop-blur-[2px] animate-editorial-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[640px] bg-[#FBF9F5] border border-[#DFD8CA] rounded-xl shadow-2xl overflow-hidden animate-editorial-up"
      >
        <div className="px-6 py-5 border-b border-[#E2DDD5] flex items-start justify-between gap-4">
          <div>
            <h2
              id="post-choice-title"
              className="font-editorial text-xl sm:text-2xl font-bold text-[#1C1917]"
            >
              記事を投稿する
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#57534E]">
              保存したファイルから読み込むか、新しく記事を作成するかを選択してください。
            </p>
          </div>
          <button
            type="button"
            aria-label="閉じる"
            onClick={onClose}
            className="p-1.5 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F2EFE9] rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {fileError && (
            <div
              role="alert"
              className="p-3.5 bg-[#FEF2F2] border border-[#FCA5A5] rounded-md text-xs sm:text-sm text-[#991B1B]"
            >
              {fileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Choice 1: Post from downloaded file */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (!isLoadingFile) fileInputRef.current?.click();
              }}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isLoadingFile) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setIsDragging(false);
                }
              }}
              onDrop={async (e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  await processSelectedFile(file);
                }
              }}
              className={`group text-left p-5 rounded-lg border-2 cursor-pointer transition-all flex flex-col justify-between min-h-[190px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] ${
                isDragging
                  ? 'border-[#14532D] bg-[#14532D]/[0.05]'
                  : 'border-[#D6CEBE] hover:border-[#14532D] bg-[#F2EFE9]/60 hover:bg-[#F2EFE9]'
              }`}
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#14532D]/10 text-[#14532D] flex items-center justify-center mb-4">
                  <FileUp className="w-5 h-5" />
                </div>
                <h3 className="font-editorial text-lg font-bold text-[#1C1917] group-hover:text-[#14532D] transition-colors">
                  ファイルから投稿する
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                  事前にダウンロードした記事ファイル（.json）を選択、またはここにドラッグ＆ドロップして投稿します。
                </p>
              </div>

              <span className="mt-4 inline-flex items-center text-xs font-medium text-[#14532D]">
                {isLoadingFile ? 'ファイルを読み込み中...' : 'ファイルを選択する →'}
              </span>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.md,.txt,application/json,text/markdown,text/plain"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    await processSelectedFile(file);
                    e.target.value = '';
                  }
                }}
              />
            </div>

            {/* Choice 2: Create a new article */}
            <button
              type="button"
              onClick={onCreateNew}
              className="group text-left p-5 rounded-lg border border-[#D6CEBE] hover:border-[#14532D] bg-[#FBF9F5] hover:bg-[#F2EFE9]/70 transition-all flex flex-col justify-between min-h-[190px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D]"
            >
              <div>
                <div className="w-10 h-10 rounded-lg bg-[#14532D] text-[#FBF9F5] flex items-center justify-center mb-4">
                  <PenLine className="w-5 h-5" />
                </div>
                <h3 className="font-editorial text-lg font-bold text-[#1C1917] group-hover:text-[#14532D] transition-colors">
                  記事を作る
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                  タイトルや本文、写真、Xのリンクなどを入力して、新しく記事を作成します。
                </p>
              </div>

              <span className="mt-4 inline-flex items-center text-xs font-medium text-[#14532D]">
                作成画面へ進む →
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
