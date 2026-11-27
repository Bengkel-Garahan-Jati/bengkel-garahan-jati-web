import {
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { auth } from './firebaseClient';
import { buildDrivePublicImageUrl } from '../utils/workshopLogic';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
] as const;

export const WORKSHOP_DRIVE_FOLDER_NAME = 'Bengkel Garahan Jati - Galeri Reparasi';

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}

// Keep OAuth access token strictly in memory (never localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  thumbnailLink?: string;
}

export const initDriveAuth = (
  onAuthState?: (user: User | null, token: string | null) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthState?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthState?.(user, null);
      }
    } else {
      cachedAccessToken = null;
      onAuthState?.(null, null);
    }
  });
};

export const signInWithGoogleDrive = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google Drive tidak diterima. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getDriveAccessToken = (): string | null => cachedAccessToken;

export const signOutGoogleDrive = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

async function driveFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Sesi Google Drive berakhir. Silakan masuk kembali dengan Google.');
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Permintaan Google Drive gagal (${res.status}). ${detail.slice(0, 140)}`);
  }

  return res;
}

/**
 * Resize and compress large mobile camera photos cleanly before uploading to Google Drive
 * so uploads over mobile data are fast while preserving sharp mechanical details.
 */
export async function compressImageForUpload(file: File, maxDimension = 1280): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const targetWidth = Math.max(1, Math.round(img.width * scale));
      const targetHeight = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      canvas.toBlob(
        (blob) => {
          resolve(blob ?? file);
        },
        'image/jpeg',
        0.84
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export async function findOrCreateWorkshopFolder(accessToken: string): Promise<string> {
  const q = `mimeType='application/vnd.google-apps.folder' and name='${WORKSHOP_DRIVE_FOLDER_NAME}' and trashed=false`;
  const listUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q
  )}&fields=files(id,name)&pageSize=5`;

  const listRes = await driveFetch(listUrl, accessToken);
  const listData = (await listRes.json()) as { files?: { id: string; name: string }[] };
  if (listData.files && listData.files.length > 0) {
    return listData.files[0].id;
  }

  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files', accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: WORKSHOP_DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listDriveRepairImages(
  accessToken: string,
  searchQuery = ''
): Promise<DriveFileItem[]> {
  const baseQuery = "mimeType contains 'image/' and trashed=false";
  const safeTerm = searchQuery.trim().replace(/'/g, "\\'");
  const q = safeTerm ? `${baseQuery} and name contains '${safeTerm}'` : baseQuery;

  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q
  )}&orderBy=modifiedTime desc&pageSize=24&fields=files(id,name,mimeType,modifiedTime,size,webViewLink,thumbnailLink)`;

  const res = await driveFetch(url, accessToken);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return data.files ?? [];
}

export async function makeDriveFilePublic(
  accessToken: string,
  fileId: string
): Promise<string> {
  try {
    await driveFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'reader',
          type: 'anyone',
        }),
      }
    );
  } catch (err) {
    // Some Drive files imported via readonly scope may already be shared publicly;
    // surface the error only if needed, while still returning the public CDN URL.
    console.warn('Could not update Drive file public permission:', err);
  }
  return buildDrivePublicImageUrl(fileId);
}

export async function uploadRepairPhotoToDrive(
  accessToken: string,
  file: File,
  customName: string,
  folderId: string
): Promise<{ file: DriveFileItem; publicImageUrl: string }> {
  const compressedBlob = await compressImageForUpload(file);
  const metadata = {
    name: customName.endsWith('.jpg') ? customName : `${customName}.jpg`,
    mimeType: 'image/jpeg',
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json; charset=UTF-8' })
  );
  form.append('file', compressedBlob, metadata.name);

  const url =
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink,thumbnailLink';

  const res = await driveFetch(url, accessToken, {
    method: 'POST',
    body: form,
  });

  const uploaded = (await res.json()) as DriveFileItem;
  const publicImageUrl = await makeDriveFilePublic(accessToken, uploaded.id);
  return { file: uploaded, publicImageUrl };
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`;
  await driveFetch(url, accessToken, { method: 'DELETE' });
}
