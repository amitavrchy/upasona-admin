'use client';

import { api } from './api';

export type MediaKind = 'image' | 'audio' | 'video' | 'pdf' | 'other';
export type MediaAsset = { id: string; key: string; kind: MediaKind; title: string | null; contentType: string; size: number; license: string; attribution: string | null; url?: string; createdAt: string; confirmed?: boolean; durationSeconds?: number | null };

export const kindOf = (type: string): MediaKind =>
  type.startsWith('image/') ? 'image' : type.startsWith('audio/') ? 'audio' : type.startsWith('video/') ? 'video' : type === 'application/pdf' ? 'pdf' : 'other';

async function audioDuration(file: File): Promise<number | undefined> {
  if (!file.type.startsWith('audio/') && !file.type.startsWith('video/')) return undefined;
  return new Promise((resolve) => {
    const el = document.createElement(file.type.startsWith('audio/') ? 'audio' : 'video');
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      resolve(Number.isFinite(el.duration) ? Math.round(el.duration) : undefined);
      URL.revokeObjectURL(el.src);
    };
    el.onerror = () => resolve(undefined);
    el.src = URL.createObjectURL(file);
  });
}

/** Presigned upload: ask the API for a URL, PUT the file straight to storage, then confirm. */
export async function uploadMedia(file: File, meta: { title?: string; license: string; attribution?: string }): Promise<MediaAsset> {
  const contentType = file.type || 'application/octet-stream';
  const { asset, upload } = await api<{ asset: MediaAsset; upload: { url: string; method: 'PUT'; headers: Record<string, string> } }>('/admin/media/uploads', {
    body: { kind: kindOf(contentType), filename: file.name, contentType, size: file.size, title: meta.title || undefined, license: meta.license, attribution: meta.attribution || undefined },
  });
  const put = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body: file });
  if (!put.ok) throw new Error(`Storage refused the upload (${put.status}). Check the bucket's CORS settings.`);
  const durationSeconds = await audioDuration(file);
  return api<MediaAsset>(`/admin/media/${asset.id}/confirm`, { body: durationSeconds ? { durationSeconds } : {} });
}
