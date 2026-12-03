import type { BlogPost } from '../types.ts';

const DB_NAME = 'rokue-blog-archive-v1';
const DB_VERSION = 1;
const STORE_POSTS = 'posts';
const STORE_DELETED = 'deleted';
const STORE_UPLOADS = 'uploads';
const STORE_META = 'meta';

export interface StoredUploadBackup {
  url: string;
  filename: string;
  mimeType: string;
  dataBase64: string;
  updatedAt: string;
}

interface DeletedRecord {
  id: string;
  deletedAt: string;
}

interface CustomOrderMeta {
  key: 'customOrder';
  orderedIds: string[];
  updatedAt: string;
}

function openBackupDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_POSTS)) {
          db.createObjectStore(STORE_POSTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_DELETED)) {
          db.createObjectStore(STORE_DELETED, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_UPLOADS)) {
          db.createObjectStore(STORE_UPLOADS, { keyPath: 'url' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openBackupDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function getFromStore<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openBackupDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putIntoStore<T>(storeName: string, items: T[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openBackupDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteFromStore(storeName: string, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = await openBackupDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const key of keys) {
        store.delete(key);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function savePostBackup(post: BlogPost): Promise<void> {
  await putIntoStore<BlogPost>(STORE_POSTS, [post]);
  await deleteFromStore(STORE_DELETED, [post.id]);
}

export async function savePostsBackup(posts: BlogPost[]): Promise<void> {
  await putIntoStore<BlogPost>(STORE_POSTS, posts);
}

export async function recordDeletedPostBackup(id: string): Promise<void> {
  await deleteFromStore(STORE_POSTS, [id]);
  await putIntoStore<DeletedRecord>(STORE_DELETED, [
    { id, deletedAt: new Date().toISOString() },
  ]);
}

export async function saveCustomOrderBackup(orderedIds: string[]): Promise<void> {
  await putIntoStore<CustomOrderMeta>(STORE_META, [
    {
      key: 'customOrder',
      orderedIds,
      updatedAt: new Date().toISOString(),
    },
  ]);
}

export async function saveUploadBackup(
  url: string,
  filename: string,
  mimeType: string,
  dataBase64: string
): Promise<void> {
  if (!url.startsWith('/uploads/')) return;
  await putIntoStore<StoredUploadBackup>(STORE_UPLOADS, [
    {
      url,
      filename,
      mimeType,
      dataBase64,
      updatedAt: new Date().toISOString(),
    },
  ]);
}

function extractUploadUrlsFromPost(post: BlogPost): string[] {
  const urls = new Set<string>();
  if (post.coverImage && post.coverImage.startsWith('/uploads/')) {
    urls.add(post.coverImage);
  }
  const regex = /!\[[^\]]*\]\((\/uploads\/[^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(post.content || '')) !== null) {
    if (match[1]) {
      urls.add(match[1]);
    }
  }
  return Array.from(urls);
}

function mergeComments(
  a: BlogPost['comments'],
  b: BlogPost['comments']
): BlogPost['comments'] {
  const map = new Map<string, BlogPost['comments'][number]>();
  for (const c of a || []) map.set(c.id, c);
  for (const c of b || []) {
    if (!map.has(c.id)) map.set(c.id, c);
  }
  return Array.from(map.values()).sort(
    (x, y) => new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime()
  );
}

let hasReconciledThisSession = false;

/**
 * Ensures any articles, edits, custom ordering, and uploaded images saved
 * in this browser's IndexedDB are automatically restored to the server
 * if the server container restarted and reset its ephemeral /data folder.
 */
export async function reconcileAndRestoreWithServer(
  serverPosts: BlogPost[],
  isReaderView: boolean
): Promise<BlogPost[]> {
  try {
    const [localPosts, deletedRecords, customOrderMeta, localUploads] =
      await Promise.all([
        getAllFromStore<BlogPost>(STORE_POSTS),
        getAllFromStore<DeletedRecord>(STORE_DELETED),
        getFromStore<CustomOrderMeta>(STORE_META, 'customOrder'),
        getAllFromStore<StoredUploadBackup>(STORE_UPLOADS),
      ]);

    const deletedMap = new Map(deletedRecords.map((d) => [d.id, d.deletedAt]));
    const serverMap = new Map(serverPosts.map((p) => [p.id, p]));
    const postsToRestore: BlogPost[] = [];
    const deletedIdsToApply: string[] = [];

    // Check if any locally saved post was deleted on this device more recently than server update
    for (const [id, deletedAt] of deletedMap.entries()) {
      const sp = serverMap.get(id);
      if (sp && new Date(deletedAt).getTime() >= new Date(sp.updatedAt).getTime()) {
        deletedIdsToApply.push(id);
      }
    }

    // Check for locally saved posts that are missing from server or newer than server
    for (const lp of localPosts) {
      const deletedAt = deletedMap.get(lp.id);
      if (deletedAt && new Date(deletedAt).getTime() >= new Date(lp.updatedAt).getTime()) {
        continue;
      }

      const sp = serverMap.get(lp.id);
      if (!sp) {
        postsToRestore.push(lp);
      } else {
        const localUpdated = new Date(lp.updatedAt).getTime();
        const serverUpdated = new Date(sp.updatedAt).getTime();
        const localCommentCount = lp.comments?.length || 0;
        const serverCommentCount = sp.comments?.length || 0;

        if (
          localUpdated > serverUpdated ||
          (lp.helpfulCount || 0) > (sp.helpfulCount || 0) ||
          localCommentCount > serverCommentCount
        ) {
          const base = localUpdated >= serverUpdated ? lp : sp;
          postsToRestore.push({
            ...base,
            helpfulCount: Math.max(lp.helpfulCount || 0, sp.helpfulCount || 0),
            comments: mergeComments(sp.comments, lp.comments),
          });
        }
      }
    }

    // Check if server lost our saved custom ordering (e.g. after container reset)
    let orderedIdsToRestore: string[] | undefined;
    let newServerIdsNotInLocalOrder: string[] = [];
    if (customOrderMeta && customOrderMeta.orderedIds.length > 0) {
      const serverOrder = serverPosts.map((p) => p.id);
      const localOrderSet = new Set(customOrderMeta.orderedIds);
      newServerIdsNotInLocalOrder = serverOrder.filter(
        (id) => !localOrderSet.has(id)
      );
      const combinedOrder = [
        ...newServerIdsNotInLocalOrder,
        ...customOrderMeta.orderedIds,
      ];
      const hasOverlap = serverOrder.some((id) => localOrderSet.has(id));
      const samePrefixOrder =
        serverOrder.length === combinedOrder.length &&
        serverOrder.every((id, idx) => id === combinedOrder[idx]);
      if (hasOverlap && !samePrefixOrder && !hasReconciledThisSession) {
        orderedIdsToRestore = combinedOrder;
      }
    }

    // Check and restore any missing uploaded images referenced by posts
    const uploadMap = new Map(localUploads.map((u) => [u.url, u]));
    const referencedUrls = new Set<string>();
    for (const p of [...serverPosts, ...postsToRestore]) {
      for (const u of extractUploadUrlsFromPost(p)) {
        if (uploadMap.has(u)) referencedUrls.add(u);
      }
    }

    if (referencedUrls.size > 0 && !hasReconciledThisSession) {
      try {
        const checkRes = await fetch('/api/uploads/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls: Array.from(referencedUrls) }),
        });
        if (checkRes.ok) {
          const { missingUrls } = (await checkRes.json()) as { missingUrls?: string[] };
          if (Array.isArray(missingUrls) && missingUrls.length > 0) {
            await Promise.all(
              missingUrls.map(async (missingUrl) => {
                const backup = uploadMap.get(missingUrl);
                if (!backup) return;
                const preferredFilename = missingUrl.split('/').pop();
                await fetch('/api/uploads', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    filename: backup.filename,
                    mimeType: backup.mimeType,
                    dataBase64: backup.dataBase64,
                    preferredFilename,
                  }),
                }).catch(() => {});
              })
            );
          }
        }
      } catch {
        // Ignore upload check error
      }
    }

    hasReconciledThisSession = true;

    let finalPosts = serverPosts;
    if (
      postsToRestore.length > 0 ||
      deletedIdsToApply.length > 0 ||
      orderedIdsToRestore
    ) {
      const restoreRes = await fetch('/api/posts/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          posts: postsToRestore,
          deletedIds: deletedIdsToApply,
          orderedIds: orderedIdsToRestore,
        }),
      });
      if (restoreRes.ok) {
        const data = (await restoreRes.json()) as { posts?: BlogPost[] };
        if (Array.isArray(data.posts)) {
          finalPosts = data.posts;
        }
      }
    }

    // Keep local IndexedDB synchronized with current server state in author mode
    if (!isReaderView && finalPosts.length > 0) {
      await savePostsBackup(finalPosts);
      if (
        (orderedIdsToRestore === undefined && customOrderMeta === null) ||
        newServerIdsNotInLocalOrder.length > 0
      ) {
        await saveCustomOrderBackup(finalPosts.map((p) => p.id));
      }
    }

    return finalPosts;
  } catch {
    return serverPosts;
  }
}
