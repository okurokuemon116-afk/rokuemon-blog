import { saveUploadBackup } from './localBackup.ts';

export async function uploadImageWithBackup(params: {
  filename: string;
  mimeType: string;
  dataBase64: string;
  preferredFilename?: string;
}): Promise<string> {
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || '画像のアップロードに失敗しました。');
  }

  const data = (await res.json()) as { url: string };
  await saveUploadBackup(
    data.url,
    params.filename,
    params.mimeType,
    params.dataBase64
  ).catch(() => {});

  return data.url;
}
