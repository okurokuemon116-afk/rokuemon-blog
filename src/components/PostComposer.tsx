import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  ImagePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  BLOG_CATEGORIES,
  COVER_GALLERY_OPTIONS,
  type BlogCategory,
  type BlogPost,
  type PostDraftPayload,
  type TreeDiagram,
  type TreeNodeItem,
} from '../types.ts';
import { exportArticleToFile } from '../utils/articleFile.ts';
import { uploadImageWithBackup } from '../utils/imageUpload.ts';
import { ArchivalImage } from './ArchivalImage.tsx';
import { FamilyTreeDiagram } from './FamilyTreeDiagram.tsx';
import { ProseRenderer } from './ProseRenderer.tsx';
import { UnifiedRichEditor } from './UnifiedRichEditor.tsx';

interface PostComposerProps {
  initialPost?: BlogPost | null;
  importedDraft?: PostDraftPayload | null;
  importedFileName?: string | null;
  presetCategory?: BlogCategory;
  presetTitle?: string;
  presetCoverImage?: string;
  onCancel: () => void;
  onSubmit: (payload: PostDraftPayload, editingId?: string) => Promise<void>;
}

const DEFAULT_TREE_NODES: TreeNodeItem[] = [
  {
    id: 't1',
    name: '祖先の氏名（仮名）',
    generation: 1,
    relation: '高祖父',
    years: '1865年〜1932年',
    spouse: '配偶者名',
    note: '明治期の戸籍で最初に確認できた筆頭者',
  },
  {
    id: 't2',
    name: '次代の氏名（仮名）',
    generation: 2,
    relation: '曾祖父（長男）',
    years: '1895年〜1970年',
    spouse: '配偶者名',
    parentId: 't1',
    note: '家督相続または分家の記録',
  },
];

function AutoResizeTitle({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  const localRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={localRef}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length > 0) {
          e.preventDefault();
        }
      }}
      placeholder={placeholder}
      className="w-full resize-none overflow-hidden bg-transparent focus:outline-none font-editorial text-3xl sm:text-4xl font-bold text-[#1C1917] placeholder:text-[#A8A29E] leading-tight"
    />
  );
}

export function PostComposer({
  initialPost,
  importedDraft,
  importedFileName,
  presetCategory,
  presetTitle,
  presetCoverImage,
  onCancel,
  onSubmit,
}: PostComposerProps) {
  const isEditing = Boolean(initialPost && initialPost.id);
  const seed = initialPost ?? importedDraft ?? null;

  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [title, setTitle] = useState(seed?.title ?? presetTitle ?? '');
  const [content, setContent] = useState(seed?.content ?? '');

  const [category, setCategory] = useState<BlogCategory>(
    seed?.category ?? presetCategory ?? '戸籍調査'
  );
  const [author, setAuthor] = useState(
    seed?.author || '六右衛門/先祖の想いを繋いで系図研究'
  );
  const [summary, setSummary] = useState(seed?.summary ?? '');

  const [coverImage, setCoverImage] = useState<string>(
    seed?.coverImage ?? presetCoverImage ?? ''
  );
  const [coverCaption, setCoverCaption] = useState<string>(
    seed?.coverCaption ?? ''
  );
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [readerHidden, setReaderHidden] = useState<boolean>(
    Boolean(seed?.readerHidden)
  );

  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  const [checklistText, setChecklistText] = useState(
    seed?.checklist?.join('\n') ?? ''
  );
  const [sourcesText, setSourcesText] = useState(
    seed?.sources?.join('\n') ?? ''
  );

  const [includeDiagram, setIncludeDiagram] = useState<boolean>(
    Boolean(seed?.treeDiagram && seed.treeDiagram.nodes.length > 0)
  );
  const [diagramTitle, setDiagramTitle] = useState(
    seed?.treeDiagram?.title ?? '記事内で紹介する系図レイアウト例'
  );
  const [diagramStyle, setDiagramStyle] = useState<'vertical' | 'horizontal'>(
    seed?.treeDiagram?.style ?? 'vertical'
  );
  const [diagramCaption, setDiagramCaption] = useState(
    seed?.treeDiagram?.caption ?? '図：公開用に仮名・伏せ字処理を行った3世代モデル'
  );
  const [diagramNodes, setDiagramNodes] = useState<TreeNodeItem[]>(
    seed?.treeDiagram?.nodes?.length
      ? seed.treeDiagram.nodes
      : DEFAULT_TREE_NODES
  );

  const [uploadingImage, setUploadingImage] = useState(false);
  const [downloadingFile, setDownloadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileNotice, setFileNotice] = useState<string | null>(
    importedFileName
      ? `ファイル「${importedFileName}」を読み込みました。内容を確認して「公開する」を押してください。`
      : null
  );

  const uploadCoverFile = async (file: File): Promise<string> => {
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

    return uploadImageWithBackup({
      filename: file.name,
      mimeType: file.type,
      dataBase64: dataUrl,
    });
  };

  const handleCoverDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setUploadingImage(true);
      try {
        const url = await uploadCoverFile(file);
        setCoverImage(url);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : '見出し画像の登録に失敗しました。'
        );
      } finally {
        setUploadingImage(false);
      }
    }
  };

  const handleAddNode = () => {
    const newId = `node-${Date.now().toString(36)}`;
    setDiagramNodes((prev) => [
      ...prev,
      {
        id: newId,
        name: '新しい人物（仮名）',
        generation: 3,
        relation: '孫',
        years: '1925年〜1998年',
        spouse: '',
        note: '',
        parentId: prev[prev.length - 1]?.id,
      },
    ]);
  };

  const handleUpdateNode = (
    id: string,
    field: keyof TreeNodeItem,
    value: string | number
  ) => {
    setDiagramNodes((prev) =>
      prev.map((node) => (node.id === id ? { ...node, [field]: value } : node))
    );
  };

  const handleRemoveNode = (id: string) => {
    setDiagramNodes((prev) => prev.filter((node) => node.id !== id));
  };

  const buildDiagramPayload = (): TreeDiagram | null => {
    if (!includeDiagram || diagramNodes.length === 0) return null;
    return {
      title: diagramTitle.trim() || '添付家系図サンプル',
      style: diagramStyle,
      caption: diagramCaption.trim() || '図：家系図サンプル',
      nodes: diagramNodes,
    };
  };

  const buildDraftPayload = (): PostDraftPayload => ({
    title: title.trim(),
    category,
    author: author.trim() || '六右衛門/先祖の想いを繋いで系図研究',
    summary: summary.trim(),
    content: content.trim(),
    coverImage: coverImage || undefined,
    coverCaption: coverImage ? coverCaption.trim() : undefined,
    checklist: checklistText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
    sources: sourcesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean),
    treeDiagram: buildDiagramPayload(),
    readerHidden,
  });

  const handleDownloadFile = async () => {
    setError(null);
    if (!title.trim() && !content.trim() && !coverImage) {
      setError('ダウンロードする前にタイトルまたは本文を入力してください。');
      return;
    }

    setDownloadingFile(true);
    try {
      const filename = await exportArticleToFile(buildDraftPayload());
      setFileNotice(
        `「${filename}」をダウンロードしました。「記事を投稿する」→「ファイルから投稿する」でいつでも読み込んで投稿できます。`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'ファイルのダウンロードに失敗しました。'
      );
    } finally {
      setDownloadingFile(false);
    }
  };

  const publishArticle = async () => {
    setError(null);

    if (!title.trim()) {
      setError('記事タイトルを入力してください。');
      return;
    }
    if (!author.trim()) {
      setError('執筆者名を入力してください。');
      return;
    }
    if (!content.trim()) {
      setError('記事の内容（文章または写真）を入力してください。');
      return;
    }

    const payload = buildDraftPayload();

    setSubmitting(true);
    try {
      await onSubmit(payload, isEditing ? initialPost?.id : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : '記事の保存に失敗しました。');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await publishArticle();
  };

  const previewDiagram = buildDiagramPayload();

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FBF9F5]">
      {/* note-style Sticky Editor Subbar */}
      <div className="sticky top-16 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E2DDD5]">
        <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#57534E] hover:text-[#1C1917] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>一覧へ戻る</span>
          </button>

          <div className="flex items-center gap-3">
            {uploadingImage && (
              <span className="text-xs text-[#14532D] font-medium">
                写真をアップロード中...
              </span>
            )}

            <div
              role="group"
              aria-label="編集とプレビューの切り替え"
              className="inline-flex items-center p-0.5 bg-[#F2EFE9] border border-[#E2DDD5] rounded-md"
            >
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  mode === 'edit'
                    ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                執筆
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  mode === 'preview'
                    ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                プレビュー
              </button>
            </div>

            <button
              type="button"
              disabled={downloadingFile}
              onClick={handleDownloadFile}
              title="投稿前に記事データをファイルとしてダウンロードします"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] bg-[#F2EFE9] hover:bg-[#E7E2D8] border border-[#D6CEBE] rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#14532D]" />
              <span>{downloadingFile ? '作成中...' : 'ファイルに保存'}</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#14532D] hover:bg-[#166534] text-[#FBF9F5] rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {submitting
                ? '保存中...'
                : isEditing
                  ? '変更を保存'
                  : '公開する'}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {fileNotice && (
          <div
            role="status"
            className="mb-6 p-4 bg-[#14532D]/[0.06] border border-[#14532D]/25 rounded-md flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#14532D]"
          >
            <span>{fileNotice}</span>
            {importedFileName && !isEditing && (
              <button
                type="button"
                disabled={submitting}
                onClick={publishArticle}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#14532D] hover:bg-[#166534] text-[#FBF9F5] rounded-md transition-colors shrink-0 disabled:opacity-50"
              >
                {submitting ? '公開中...' : 'このまま公開する'}
              </button>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 p-4 bg-[#FEF2F2] border border-[#FCA5A5] rounded-md text-sm text-[#991B1B]"
          >
            {error}
          </div>
        )}

        {mode === 'preview' ? (
          <article className="bg-[#FBF9F5] border border-[#E2DDD5] rounded-lg p-6 sm:p-10">
            {coverImage ? (
              <figure className="mb-10">
                <div className="relative w-full min-h-[260px] sm:min-h-[340px] rounded-xl overflow-hidden border border-[#DFD8CA] bg-[#1C1917] flex items-center justify-center">
                  <img
                    src={coverImage}
                    alt={title || '見出し画像'}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-black/35"
                  />
                  <header className="relative z-10 w-full px-6 sm:px-10 py-10 flex flex-col items-center justify-center text-center">
                    <div className="flex items-center justify-center gap-2 text-xs text-white/85">
                      <span className="font-medium text-white">{category}</span>
                      <span aria-hidden="true">·</span>
                      <span>執筆：{author || '（未入力）'}</span>
                    </div>
                    <h1 className="mt-3 font-editorial text-2xl sm:text-4xl font-bold text-white max-w-2xl leading-[1.3] drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
                      {title || '（タイトル未入力）'}
                    </h1>
                  </header>
                </div>
                {coverCaption && (
                  <figcaption className="mt-2.5 text-xs font-editorial italic text-[#57534E] text-center">
                    {coverCaption}
                  </figcaption>
                )}
              </figure>
            ) : (
              <header className="mb-8 pb-6 border-b border-[#E2DDD5] max-w-2xl mx-auto text-center">
                <div className="flex items-center justify-center gap-2 text-xs text-[#57534E]">
                  <span className="font-medium text-[#14532D]">{category}</span>
                  <span aria-hidden="true">·</span>
                  <span>執筆：{author || '（未入力）'}</span>
                </div>
                <h1 className="mt-3 font-editorial text-3xl sm:text-4xl font-bold text-[#1C1917]">
                  {title || '（タイトル未入力）'}
                </h1>
              </header>
            )}
            <div className="max-w-2xl mx-auto">
              {summary && (
                <p className="mb-8 pb-6 border-b border-[#E2DDD5] text-base text-[#44403C] leading-relaxed text-center">
                  {summary}
                </p>
              )}
              <ProseRenderer content={content} />
              {previewDiagram && (
                <div className="mt-10">
                  <FamilyTreeDiagram diagram={previewDiagram} />
                </div>
              )}
            </div>
          </article>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Cover Image Dropzone (note-style top header image) */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleCoverDrop}
              className="space-y-3"
            >
              {coverImage ? (
                <div className="relative group">
                  <ArchivalImage
                    src={coverImage}
                    alt={title || '見出し画像'}
                    fallbackTitle={title || '見出し画像'}
                    fit="natural"
                    className="rounded-lg"
                  />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={coverCaption}
                      onChange={(e) => setCoverCaption(e.target.value)}
                      placeholder="見出し画像のキャプションを入力（任意）"
                      className="flex-1 min-w-[200px] text-xs text-[#57534E] bg-transparent border-b border-transparent focus:border-[#D6CEBE] focus:outline-none py-1"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCoverPicker((prev) => !prev)}
                        className="px-2.5 py-1 text-xs text-[#57534E] hover:text-[#1C1917] border border-[#E2DDD5] rounded bg-[#F2EFE9]"
                      >
                        画像を変更
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCoverImage('');
                          setCoverCaption('');
                        }}
                        className="px-2.5 py-1 text-xs text-[#7F1D1D] hover:bg-[#FEE2E2]/40 border border-[#E2DDD5] rounded"
                      >
                        外す
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#57534E] hover:text-[#1C1917] bg-[#F2EFE9] border border-[#E2DDD5] rounded-md cursor-pointer transition-colors">
                    <ImagePlus className="w-4 h-4" />
                    <span>見出し画像を追加（ドラッグ＆ドロップ対応）</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setUploadingImage(true);
                          try {
                            const url = await uploadCoverFile(file);
                            setCoverImage(url);
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : '見出し画像の登録に失敗しました。'
                            );
                          } finally {
                            setUploadingImage(false);
                          }
                        }
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowCoverPicker((prev) => !prev)}
                    className="text-xs text-[#57534E] hover:text-[#14532D] underline underline-offset-4"
                  >
                    用意された図版から選ぶ
                  </button>
                </div>
              )}

              {showCoverPicker && (
                <div className="p-4 bg-[#F2EFE9] border border-[#E2DDD5] rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {COVER_GALLERY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCoverImage(opt.url);
                        setCoverCaption(opt.defaultCaption);
                        setShowCoverPicker(false);
                      }}
                      className="text-left p-1.5 rounded border border-[#E2DDD5] hover:border-[#14532D] bg-[#FBF9F5]"
                    >
                      <div className="aspect-[4/3] overflow-hidden rounded-sm">
                        <img
                          src={opt.url}
                          alt={opt.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-[#1C1917] truncate">
                        {opt.label}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Large Borderless Title Input */}
            <div className="pt-2 pb-4 border-b border-[#E2DDD5]">
              <AutoResizeTitle
                value={title}
                onChange={setTitle}
                placeholder="記事タイトル"
              />
            </div>

            {/* Unified Rich-Text & Media Canvas (Text, Headings, Images, URLs all in one) */}
            <UnifiedRichEditor
              value={content}
              onChange={setContent}
              onUploadingChange={setUploadingImage}
              onError={setError}
            />

            {/* Publishing Metadata & Optional Genealogy Details */}
            <div className="bg-[#F2EFE9] border border-[#E2DDD5] rounded-lg p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="post-category"
                    className="block text-xs font-medium text-[#57534E] mb-1.5"
                  >
                    カテゴリ
                  </label>
                  <select
                    id="post-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as BlogCategory)}
                    className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md text-[#1C1917] focus:outline-none focus:border-[#14532D]"
                  >
                    {BLOG_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="post-author"
                    className="block text-xs font-medium text-[#57534E] mb-1.5"
                  >
                    執筆者名
                  </label>
                  <input
                    id="post-author"
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md text-[#1C1917] focus:outline-none focus:border-[#14532D]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs sm:text-sm text-[#1C1917] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={readerHidden}
                  onChange={(e) => setReaderHidden(e.target.checked)}
                  className="w-4 h-4 accent-[#14532D]"
                />
                <span>閲覧者用サイトでは非公開にする（投稿者専用サイトのみ表示）</span>
              </label>

              <button
                type="button"
                onClick={() => setShowAdvancedSettings((prev) => !prev)}
                className="w-full flex items-center justify-between pt-3 border-t border-[#E2DDD5] text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                <span>詳細設定（概要・チェックリスト・参考文献・家系図ミニ図解の添付）</span>
                {showAdvancedSettings ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showAdvancedSettings && (
                <div className="pt-2 space-y-5">
                  <div>
                    <label
                      htmlFor="post-summary"
                      className="block text-xs font-medium text-[#57534E] mb-1.5"
                    >
                      リード文・概要（空欄の場合は本文冒頭から自動生成されます）
                    </label>
                    <textarea
                      id="post-summary"
                      rows={2}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="post-checklist"
                        className="block text-xs font-medium text-[#57534E] mb-1.5"
                      >
                        実践チェックリスト（1行1項目）
                      </label>
                      <textarea
                        id="post-checklist"
                        rows={3}
                        value={checklistText}
                        onChange={(e) => setChecklistText(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="post-sources"
                        className="block text-xs font-medium text-[#57534E] mb-1.5"
                      >
                        参照資料・参考文献（1行1件）
                      </label>
                      <textarea
                        id="post-sources"
                        rows={3}
                        value={sourcesText}
                        onChange={(e) => setSourcesText(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded-md"
                      />
                    </div>
                  </div>

                  {/* Embedded Family Tree Diagram Builder */}
                  <div className="pt-4 border-t border-[#E2DDD5]">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h3 className="font-editorial text-sm font-semibold text-[#1C1917]">
                          記事に家系図ミニ図解を添付する（任意）
                        </h3>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1C1917] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeDiagram}
                          onChange={(e) => setIncludeDiagram(e.target.checked)}
                          className="w-4 h-4 accent-[#14532D]"
                        />
                        <span>添付する</span>
                      </label>
                    </div>

                    {includeDiagram && (
                      <div className="mt-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <label className="block text-[11px] text-[#57534E] mb-1">
                              図解タイトル
                            </label>
                            <input
                              type="text"
                              value={diagramTitle}
                              onChange={(e) => setDiagramTitle(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#57534E] mb-1">
                              初期表示
                            </label>
                            <select
                              value={diagramStyle}
                              onChange={(e) =>
                                setDiagramStyle(
                                  e.target.value as 'vertical' | 'horizontal'
                                )
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded"
                            >
                              <option value="vertical">世代帯（縦系図）</option>
                              <option value="horizontal">並列カード（横展開）</option>
                            </select>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[#57534E]">
                              人物ノード（{diagramNodes.length}名）
                            </span>
                            <button
                              type="button"
                              onClick={handleAddNode}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded"
                            >
                              <Plus className="w-3 h-3" />
                              <span>追加</span>
                            </button>
                          </div>

                          {diagramNodes.map((node, idx) => (
                            <div
                              key={node.id}
                              className="bg-[#FBF9F5] border border-[#E2DDD5] rounded p-3 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end"
                            >
                              <div className="sm:col-span-2">
                                <label className="block text-[10px] text-[#78716C]">
                                  氏名 #{idx + 1}
                                </label>
                                <input
                                  type="text"
                                  value={node.name}
                                  onChange={(e) =>
                                    handleUpdateNode(node.id, 'name', e.target.value)
                                  }
                                  className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-[#78716C]">
                                  世代
                                </label>
                                <select
                                  value={node.generation}
                                  onChange={(e) =>
                                    handleUpdateNode(
                                      node.id,
                                      'generation',
                                      Number(e.target.value) as 1 | 2 | 3 | 4
                                    )
                                  }
                                  className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                                >
                                  <option value={1}>第1世代</option>
                                  <option value={2}>第2世代</option>
                                  <option value={3}>第3世代</option>
                                  <option value={4}>第4世代</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] text-[#78716C]">
                                  続柄
                                </label>
                                <input
                                  type="text"
                                  value={node.relation}
                                  onChange={(e) =>
                                    handleUpdateNode(node.id, 'relation', e.target.value)
                                  }
                                  className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-[#78716C]">
                                  生没年
                                </label>
                                <input
                                  type="text"
                                  value={node.years}
                                  onChange={(e) =>
                                    handleUpdateNode(node.id, 'years', e.target.value)
                                  }
                                  className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                                />
                              </div>
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={node.spouse ?? ''}
                                  onChange={(e) =>
                                    handleUpdateNode(node.id, 'spouse', e.target.value)
                                  }
                                  placeholder="配偶者"
                                  className="w-full px-2 py-1 text-xs border border-[#D6CEBE] rounded"
                                />
                                <button
                                  type="button"
                                  aria-label="人物を削除"
                                  onClick={() => handleRemoveNode(node.id)}
                                  className="p-1 text-[#7F1D1D]"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <input
                          type="text"
                          value={diagramCaption}
                          onChange={(e) => setDiagramCaption(e.target.value)}
                          placeholder="図解キャプション"
                          className="w-full px-2.5 py-1.5 text-xs bg-[#FBF9F5] border border-[#D6CEBE] rounded"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
