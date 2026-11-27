import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  WORKSHOP_DRIVE_FOLDER_NAME,
  deleteDriveFile,
  findOrCreateWorkshopFolder,
  getDriveAccessToken,
  listDriveRepairImages,
  makeDriveFilePublic,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  uploadRepairPhotoToDrive,
  type DriveFileItem,
} from '../services/googleDriveService';
import {
  createPublishedRepairCase,
  deletePublishedRepairCase,
} from '../services/workshopFirestoreService';
import {
  WORKSHOP_MACHINES,
  type MachineId,
  type RepairCase,
  type RepairCategory,
} from '../data/workshopData';
import { OWNER_ADMIN_EMAIL } from '../services/firebaseClient';

interface DriveGalleryPanelProps {
  user: User | null;
  isAdmin: boolean;
  publishedCloudCases: RepairCase[];
  onAuthChanged: (user: User | null, isAdmin: boolean) => void;
  onPublishedNewCase: () => void;
}

const CATEGORY_LABELS: Record<Exclude<RepairCategory, 'semua'>, string> = {
  'mesin-bubut': 'Mesin Bubut',
  'kolter-silinder': 'Kolter Silinder',
  'las-plasma': 'Las Listrik & Plasma',
  'bor-duduk': 'Bor Duduk Presisi',
};

export function DriveGalleryPanel({
  user,
  isAdmin,
  publishedCloudCases,
  onAuthChanged,
  onPublishedNewCase,
}: DriveGalleryPanelProps) {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Upload Before & After pair state
  const [caseTitle, setCaseTitle] = useState('');
  const [caseCategory, setCaseCategory] = useState<Exclude<RepairCategory, 'semua'>>('mesin-bubut');
  const [selectedMachines, setSelectedMachines] = useState<MachineId[]>(['mesin-bubut']);
  const [toleranceAchieved, setToleranceAchieved] = useState('±0.02 mm');
  const [turnaroundTime, setTurnaroundTime] = useState('1 hari kerja');
  const [beforeCondition, setBeforeCondition] = useState('');
  const [afterResult, setAfterResult] = useState('');
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Import existing Drive photos as Before/After pair
  const [pickedBeforeId, setPickedBeforeId] = useState<string | null>(null);
  const [pickedAfterId, setPickedAfterId] = useState<string | null>(null);
  const [isImportingPair, setIsImportingPair] = useState(false);

  // Explicit confirmation modals for destructive actions
  const [filePendingDelete, setFilePendingDelete] = useState<DriveFileItem | null>(null);
  const [casePendingDelete, setCasePendingDelete] = useState<RepairCase | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const hasDriveToken = Boolean(getDriveAccessToken());

  const loadFiles = async (tokenOverride?: string, queryOverride?: string) => {
    const accessToken = tokenOverride ?? getDriveAccessToken();
    if (!accessToken) {
      return;
    }

    setIsLoadingFiles(true);
    setDriveError(null);
    try {
      const items = await listDriveRepairImages(
        accessToken,
        queryOverride !== undefined ? queryOverride : searchQuery
      );
      setFiles(items);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memuat berkas dari Google Drive.';
      setDriveError(message);
    } finally {
      setIsLoadingFiles(false);
    }
  };

  useEffect(() => {
    if (user && isAdmin && getDriveAccessToken()) {
      void loadFiles(getDriveAccessToken()!, '');
    }
  }, [user, isAdmin]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    setStatusMessage(null);
    try {
      const { user: signedInUser, accessToken } = await signInWithGoogleDrive();
      const verifiedAdmin =
        Boolean(signedInUser.emailVerified) &&
        signedInUser.email?.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase();
      onAuthChanged(signedInUser, verifiedAdmin);
      if (verifiedAdmin) {
        await loadFiles(accessToken, '');
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan pop-up browser diizinkan.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleDrive();
    onAuthChanged(null, false);
    setFiles([]);
    setPickedBeforeId(null);
    setPickedAfterId(null);
    setStatusMessage(null);
  };

  const toggleMachine = (id: MachineId) => {
    setSelectedMachines((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleUploadPair = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setStatusMessage(null);

    if (!user || !isAdmin) {
      setUploadError('Hanya akun admin bengkel yang dapat mempublikasikan foto.');
      return;
    }

    const accessToken = getDriveAccessToken();
    if (!accessToken) {
      setUploadError('Sesi Google Drive belum aktif. Klik "Hubungkan Ulang Google Drive" terlebih dahulu.');
      return;
    }

    if (caseTitle.trim().length < 3) {
      setUploadError('Masukkan judul pekerjaan perbaikan minimal 3 karakter.');
      return;
    }
    if (!beforeFile || !afterFile) {
      setUploadError('Pilih kedua foto: foto Sebelum dan foto Sesudah perbaikan.');
      return;
    }
    if (selectedMachines.length === 0) {
      setUploadError('Pilih minimal satu mesin bengkel yang digunakan.');
      return;
    }

    setIsUploading(true);
    try {
      const folderId = await findOrCreateWorkshopFolder(accessToken);
      const timestamp = new Date().toISOString().slice(0, 10);
      const safeTitle = caseTitle.trim().replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 40);

      const [beforeUploaded, afterUploaded] = await Promise.all([
        uploadRepairPhotoToDrive(
          accessToken,
          beforeFile,
          `SEBELUM_${safeTitle}_${timestamp}`,
          folderId
        ),
        uploadRepairPhotoToDrive(
          accessToken,
          afterFile,
          `SESUDAH_${safeTitle}_${timestamp}`,
          folderId
        ),
      ]);

      await createPublishedRepairCase(
        {
          title: caseTitle.trim(),
          category: caseCategory,
          categoryLabel: CATEGORY_LABELS[caseCategory],
          machinesUsed: selectedMachines,
          beforeImageUrl: beforeUploaded.publicImageUrl,
          afterImageUrl: afterUploaded.publicImageUrl,
          beforeDriveFileId: beforeUploaded.file.id,
          afterDriveFileId: afterUploaded.file.id,
          beforeCondition:
            beforeCondition.trim() ||
            'Komponen masuk dalam kondisi aus/rusak dan didokumentasikan sebelum pengerjaan.',
          afterResult:
            afterResult.trim() ||
            'Selesai diperbaiki dengan mesin presisi Bengkel Garahan Jati dan siap dipakai kembali.',
          toleranceAchieved: toleranceAchieved.trim() || 'Presisi',
          turnaroundTime: turnaroundTime.trim() || '1 hari kerja',
        },
        user.uid
      );

      setCaseTitle('');
      setBeforeCondition('');
      setAfterResult('');
      setBeforeFile(null);
      setAfterFile(null);
      setStatusMessage(
        `Foto tersimpan ke Google Drive ("${WORKSHOP_DRIVE_FOLDER_NAME}") dan dipublikasikan PERMANEN ke galeri publik untuk semua pelanggan.`
      );
      onPublishedNewCase();
      await loadFiles(accessToken);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Gagal mengunggah dan menyimpan dokumentasi.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleImportSelectedDrivePair = async () => {
    if (!user || !isAdmin) return;
    const accessToken = getDriveAccessToken();
    if (!accessToken || !pickedBeforeId || !pickedAfterId) return;

    const beforeItem = files.find((f) => f.id === pickedBeforeId);
    const afterItem = files.find((f) => f.id === pickedAfterId);
    if (!beforeItem || !afterItem) return;

    setIsImportingPair(true);
    setDriveError(null);
    setStatusMessage(null);
    try {
      const [beforePublicUrl, afterPublicUrl] = await Promise.all([
        makeDriveFilePublic(accessToken, beforeItem.id),
        makeDriveFilePublic(accessToken, afterItem.id),
      ]);

      const importMachines: MachineId[] =
        selectedMachines.length > 0 ? selectedMachines : ['mesin-bubut'];

      await createPublishedRepairCase(
        {
          title:
            caseTitle.trim().length >= 3
              ? caseTitle.trim()
              : `Dokumentasi Bengkel: ${afterItem.name.replace(/\.[^/.]+$/, '').slice(0, 80)}`,
          category: caseCategory,
          categoryLabel: CATEGORY_LABELS[caseCategory],
          machinesUsed: importMachines,
          beforeImageUrl: beforePublicUrl,
          afterImageUrl: afterPublicUrl,
          beforeDriveFileId: beforeItem.id,
          afterDriveFileId: afterItem.id,
          beforeCondition:
            beforeCondition.trim() || `Dokumentasi kondisi awal (${beforeItem.name}).`,
          afterResult:
            afterResult.trim() || `Dokumentasi hasil akhir (${afterItem.name}).`,
          toleranceAchieved: toleranceAchieved.trim() || 'Presisi',
          turnaroundTime: turnaroundTime.trim() || '1 hari kerja',
        },
        user.uid
      );

      setPickedBeforeId(null);
      setPickedAfterId(null);
      setCaseTitle('');
      setStatusMessage(
        'Pasangan foto dari Google Drive berhasil dipublikasikan PERMANEN ke galeri Sebelum & Sesudah.'
      );
      onPublishedNewCase();
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Gagal mempublikasikan foto dari Google Drive.'
      );
    } finally {
      setIsImportingPair(false);
    }
  };

  const confirmDeleteDriveFile = async () => {
    if (!filePendingDelete) return;
    const accessToken = getDriveAccessToken();
    if (!accessToken) {
      setFilePendingDelete(null);
      return;
    }

    setIsDeleting(true);
    setDriveError(null);
    try {
      await deleteDriveFile(accessToken, filePendingDelete.id);
      setFiles((prev) => prev.filter((item) => item.id !== filePendingDelete.id));
      if (pickedBeforeId === filePendingDelete.id) setPickedBeforeId(null);
      if (pickedAfterId === filePendingDelete.id) setPickedAfterId(null);
      setStatusMessage(`Berkas "${filePendingDelete.name}" telah dihapus dari Google Drive.`);
      setFilePendingDelete(null);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Gagal menghapus berkas dari Google Drive.'
      );
      setFilePendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDeleteCloudCase = async () => {
    if (!casePendingDelete) return;
    setIsDeleting(true);
    setDriveError(null);
    try {
      await deletePublishedRepairCase(casePendingDelete.id);
      setStatusMessage(
        `Dokumentasi "${casePendingDelete.title}" telah dihapus dari galeri publik permanen.`
      );
      setCasePendingDelete(null);
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : 'Gagal menghapus dokumentasi dari database.'
      );
      setCasePendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section id="galeri-drive" className="py-20 sm:py-24 border-t border-slate-200 bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#B45309] mb-2">
              Panel Admin Bengkel &amp; Arsip Google Drive
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Unggah foto dari HP, langsung tampil permanen untuk semua pelanggan
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Admin Bengkel Garahan Jati dapat masuk dengan akun Google untuk mengunggah pasangan
              foto sebelum &amp; sesudah ke Google Drive sekaligus menyimpannya secara permanen di
              database agar langsung dilihat seluruh pengunjung web.
            </p>
          </div>

          {user && (
            <div className="flex items-center gap-3 self-start md:self-auto">
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-900">
                  {user.displayName ?? 'Akun Google'}
                </p>
                <p className="text-xs text-slate-500">
                  {isAdmin ? 'Admin Terverifikasi' : 'Pengunjung'} · {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>

        {statusMessage && (
          <div
            role="status"
            className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
            <span>{statusMessage}</span>
          </div>
        )}

        {(authError || driveError) && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            {authError ?? driveError}
          </div>
        )}

        {!user ? (
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <ShieldCheck className="w-4 h-4 text-[#B45309]" />
                <span>Khusus Pemilik / Admin Bengkel Garahan Jati</span>
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                Masuk Admin untuk Unggah Foto &amp; Kelola Galeri Permanen
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Pelanggan tidak perlu masuk untuk melihat galeri perbaikan. Login Google di sini
                khusus digunakan admin bengkel untuk memotret atau memilih foto dari HP, menyimpan
                arsip ke Google Drive, dan mempublikasikannya permanen ke halaman utama.
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-1">
                <span>Otomatis kompres foto HP agar cepat terunggah</span>
                <span aria-hidden="true">·</span>
                <span>Tersimpan permanen di database cloud</span>
                <span aria-hidden="true">·</span>
                <span>Hanya admin terverifikasi yang dapat mengubah data</span>
              </div>
            </div>

            <div className="lg:col-span-5 flex lg:justify-end">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isLoggingIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isLoggingIn ? 'Menghubungkan...' : 'Sign in with Google'}
                  </span>
                </div>
              </button>
            </div>
          </div>
        ) : !isAdmin ? (
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                Akun ini bukan admin Bengkel Garahan Jati
              </h3>
              <p className="text-sm text-slate-600">
                Anda masuk sebagai <span className="font-medium text-slate-900">{user.email}</span>.
                Untuk mengunggah foto permanen ke galeri publik, silakan keluar dan masuk menggunakan
                akun Google admin bengkel.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ganti Akun Google
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {!hasDriveToken && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-amber-950">
                  Anda sudah masuk sebagai Admin. Klik tombol di samping untuk mengaktifkan izin sesi
                  unggah Google Drive sebelum memilih atau mengunggah foto baru.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={isLoggingIn}
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-[#B45309] hover:bg-[#92400E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isLoggingIn ? 'Menghubungkan...' : 'Hubungkan Ulang Google Drive'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left column: Upload Before & After directly from phone/desktop -> Drive + Firestore */}
              <form
                onSubmit={handleUploadPair}
                className="lg:col-span-5 bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-slate-900">
                  <Upload className="w-5 h-5 text-[#B45309]" />
                  <h3 className="text-lg font-bold">Unggah Foto Sebelum &amp; Sesudah</h3>
                </div>

                {uploadError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2"
                  >
                    {uploadError}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="drive-case-title"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Judul Pekerjaan
                  </label>
                  <input
                    id="drive-case-title"
                    type="text"
                    maxLength={140}
                    value={caseTitle}
                    onChange={(e) => setCaseTitle(e.target.value)}
                    placeholder="Contoh: Bubut Poros Pompa Air Sawah"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="drive-case-category"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kategori
                    </label>
                    <select
                      id="drive-case-category"
                      value={caseCategory}
                      onChange={(e) =>
                        setCaseCategory(e.target.value as Exclude<RepairCategory, 'semua'>)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="mesin-bubut">Mesin Bubut</option>
                      <option value="kolter-silinder">Kolter Silinder</option>
                      <option value="las-plasma">Las &amp; Plasma</option>
                      <option value="bor-duduk">Bor Duduk</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="drive-tolerance"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Toleransi
                    </label>
                    <input
                      id="drive-tolerance"
                      type="text"
                      maxLength={40}
                      value={toleranceAchieved}
                      onChange={(e) => setToleranceAchieved(e.target.value)}
                      placeholder="±0.02 mm"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="drive-duration"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Lama Kerja
                    </label>
                    <input
                      id="drive-duration"
                      type="text"
                      maxLength={40}
                      value={turnaroundTime}
                      onChange={(e) => setTurnaroundTime(e.target.value)}
                      placeholder="1 hari kerja"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mesin yang Digunakan
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {WORKSHOP_MACHINES.map((m) => {
                      const active = selectedMachines.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => toggleMachine(m.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="drive-before-file"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Foto Sebelum (dari HP/PC)
                    </label>
                    <input
                      id="drive-before-file"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setBeforeFile(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:text-xs file:font-semibold file:text-slate-800 hover:file:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="drive-after-file"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Foto Sesudah (dari HP/PC)
                    </label>
                    <input
                      id="drive-after-file"
                      type="file"
                      accept="image/*"
                      onChange={(e) => setAfterFile(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:text-xs file:font-semibold file:text-slate-800 hover:file:bg-slate-50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="drive-before-note"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Catatan Kondisi Awal
                    </label>
                    <input
                      id="drive-before-note"
                      type="text"
                      maxLength={500}
                      value={beforeCondition}
                      onChange={(e) => setBeforeCondition(e.target.value)}
                      placeholder="Contoh: Drat aus & berkarat"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="drive-after-note"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Catatan Hasil Akhir
                    </label>
                    <input
                      id="drive-after-note"
                      type="text"
                      maxLength={500}
                      value={afterResult}
                      onChange={(e) => setAfterResult(e.target.value)}
                      placeholder="Contoh: Dibubut ulang presisi"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isUploading || !hasDriveToken}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengunggah &amp; Menyimpan Permanen...</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-4 h-4" />
                      <span>Unggah ke Drive &amp; Publikasikan Permanen</span>
                    </>
                  )}
                </button>
              </form>

              {/* Right column: Browse Google Drive photos + Manage Published Permanent Gallery */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-5 h-5 text-[#B45309]" />
                      <h3 className="text-lg font-bold text-slate-900">
                        Foto di Google Drive Admin
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void loadFiles();
                            }
                          }}
                          placeholder="Cari nama foto..."
                          aria-label="Cari foto di Google Drive"
                          className="rounded-lg border border-slate-300 bg-white pl-3 pr-8 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadFiles()}
                        disabled={isLoadingFiles || !hasDriveToken}
                        aria-label="Muat ulang daftar foto Google Drive"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isLoadingFiles ? 'animate-spin' : ''}`}
                        />
                        <span>Muat</span>
                      </button>
                    </div>
                  </div>

                  {(pickedBeforeId || pickedAfterId) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white border border-slate-200 px-4 py-3 text-xs">
                      <div className="text-slate-700">
                        Pilih 1 foto <strong>Sebelum</strong> &amp; 1 foto <strong>Sesudah</strong>{' '}
                        untuk dipublikasikan permanen:
                        <span className="ml-2 font-mono text-slate-500">
                          ({pickedBeforeId ? 'Sebelum ✓' : 'Sebelum belum'} ·{' '}
                          {pickedAfterId ? 'Sesudah ✓' : 'Sesudah belum'})
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!pickedBeforeId || !pickedAfterId || isImportingPair}
                        onClick={handleImportSelectedDrivePair}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#B45309] hover:bg-[#92400E] disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {isImportingPair ? 'Mempublikasikan...' : 'Publikasikan Permanen'}
                      </button>
                    </div>
                  )}

                  {isLoadingFiles ? (
                    <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-600">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengambil daftar foto dari Google Drive...</span>
                    </div>
                  ) : files.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500 bg-white border border-slate-200 rounded-lg px-4">
                      Belum ada foto dimuat dari Google Drive. Unggah foto baru di formulir sebelah
                      kiri atau klik tombol Muat.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg max-h-[280px] overflow-y-auto">
                      {files.map((file) => {
                        const isBefore = pickedBeforeId === file.id;
                        const isAfter = pickedAfterId === file.id;
                        return (
                          <li
                            key={file.id}
                            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {file.name}
                              </p>
                              <p className="text-xs text-slate-500 font-mono tabular-nums">
                                {file.modifiedTime
                                  ? new Date(file.modifiedTime).toLocaleDateString('id-ID')
                                  : 'Google Drive'}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPickedBeforeId(isBefore ? null : file.id)}
                                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                                  isBefore
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                {isBefore ? 'Sebelum ✓' : 'Pilih Sebelum'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPickedAfterId(isAfter ? null : file.id)}
                                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                                  isAfter
                                    ? 'bg-[#B45309] text-white border-[#B45309]'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                {isAfter ? 'Sesudah ✓' : 'Pilih Sesudah'}
                              </button>

                              {file.webViewLink && (
                                <a
                                  href={file.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Buka ${file.name} di Google Drive`}
                                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              )}

                              <button
                                type="button"
                                aria-label={`Hapus ${file.name} dari Google Drive`}
                                onClick={() => setFilePendingDelete(file)}
                                className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Manage Permanently Published Cloud Gallery Items */}
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Dokumentasi Tersimpan Permanen ({publishedCloudCases.length})
                    </h3>
                    <span className="text-xs text-slate-500">Tampil ke semua pelanggan</span>
                  </div>

                  {publishedCloudCases.length === 0 ? (
                    <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-lg p-4">
                      Belum ada dokumentasi tambahan di database cloud. Unggah pasangan foto pertama
                      Anda dari formulir sebelah kiri agar langsung tayang permanen.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
                      {publishedCloudCases.map((item) => (
                        <li
                          key={item.id}
                          className="p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500">
                              {item.categoryLabel} · {item.completedDate}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Hapus publikasi ${item.title}`}
                            onClick={() => setCasePendingDelete(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-md transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Explicit confirmation dialog before deleting a Google Drive file */}
      {filePendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-drive-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 id="confirm-delete-drive-title" className="text-lg font-bold text-slate-900">
              Hapus berkas dari Google Drive?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Anda akan menghapus berkas{' '}
              <span className="font-semibold text-slate-900">“{filePendingDelete.name}”</span>{' '}
              secara permanen dari Google Drive Anda. Tindakan ini tidak dapat dibatalkan.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setFilePendingDelete(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteDriveFile}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus Berkas'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit confirmation dialog before deleting a permanently published case */}
      {casePendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-case-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 id="confirm-delete-case-title" className="text-lg font-bold text-slate-900">
              Hapus dari galeri publik?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Dokumentasi{' '}
              <span className="font-semibold text-slate-900">“{casePendingDelete.title}”</span>{' '}
              akan dihapus dari database dan tidak lagi ditampilkan ke pelanggan.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setCasePendingDelete(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteCloudCase}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {isDeleting ? 'Menghapus...' : 'Ya, Hapus dari Galeri'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
