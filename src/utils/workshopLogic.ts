import type { MachineId, RepairCase, RepairCategory } from '../data/workshopData';

export interface BookingFormData {
  customerName: string;
  customerPhone: string;
  toolName: string;
  selectedMachines: MachineId[];
  damageDescription: string;
  preferredDate: string;
}

export interface BookingValidationErrors {
  customerName?: string;
  customerPhone?: string;
  toolName?: string;
  selectedMachines?: string;
  damageDescription?: string;
}

export const MACHINE_DISPLAY_NAMES: Record<MachineId, string> = {
  'mesin-bubut': 'Mesin Bubut',
  'las-listrik': 'Las Listrik',
  'kolter-silinder': 'Alat Kolter Silinder',
  'bor-duduk': 'Bor Duduk Presisi',
  'plasma-cutter': 'Plasma Cutter',
};

/**
 * Normalize Indonesian phone numbers to WhatsApp-compatible E.164 digits without '+'.
 * Examples:
 * - "0812-3456-7890" -> "6281234567890"
 * - "+62 812 3456 7890" -> "6281234567890"
 * - "6281234567890" -> "6281234567890"
 */
export function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidIndonesianPhone(raw: string): boolean {
  const normalized = normalizeIndonesianPhone(raw);
  return /^628\d{7,12}$/.test(normalized);
}

export function validateBookingForm(data: BookingFormData): BookingValidationErrors {
  const errors: BookingValidationErrors = {};

  if (!data.customerName.trim() || data.customerName.trim().length < 2) {
    errors.customerName = 'Masukkan nama lengkap minimal 2 karakter.';
  }

  if (!data.customerPhone.trim()) {
    errors.customerPhone = 'Masukkan nomor WhatsApp yang aktif.';
  } else if (!isValidIndonesianPhone(data.customerPhone)) {
    errors.customerPhone = 'Format nomor tidak valid. Contoh: 081234567890 atau +6281234567890.';
  }

  if (!data.toolName.trim() || data.toolName.trim().length < 3) {
    errors.toolName = 'Sebutkan nama alat atau komponen yang akan diperbaiki.';
  }

  if (data.selectedMachines.length === 0) {
    errors.selectedMachines = 'Pilih minimal satu layanan mesin yang dibutuhkan.';
  }

  if (!data.damageDescription.trim() || data.damageDescription.trim().length < 10) {
    errors.damageDescription = 'Jelaskan kondisi kerusakan minimal 10 karakter agar estimasi lebih akurat.';
  }

  return errors;
}

export function formatWhatsAppOrderMessage(
  workshopName: string,
  data: BookingFormData
): string {
  const machineNames = data.selectedMachines
    .map((id) => MACHINE_DISPLAY_NAMES[id] ?? id)
    .join(', ');

  const scheduleLine = data.preferredDate.trim()
    ? `Rencana Kunjungan: ${data.preferredDate.trim()}`
    : 'Rencana Kunjungan: Menyesuaikan jadwal bengkel';

  return [
    `Halo ${workshopName}, saya ingin memesan layanan reparasi alat.`,
    '',
    `Nama: ${data.customerName.trim()}`,
    `No. WhatsApp: ${data.customerPhone.trim()}`,
    `Alat / Komponen: ${data.toolName.trim()}`,
    `Layanan Mesin: ${machineNames}`,
    `Keluhan / Kerusakan: ${data.damageDescription.trim()}`,
    scheduleLine,
    '',
    'Mohon informasi estimasi waktu pengerjaan dan biayanya. Terima kasih.',
  ].join('\n');
}

export function buildWhatsAppOrderUrl(
  workshopPhone: string,
  workshopName: string,
  data: BookingFormData
): { url: string; message: string } {
  const cleanTarget = normalizeIndonesianPhone(workshopPhone);
  const message = formatWhatsAppOrderMessage(workshopName, data);
  const url = `https://wa.me/${cleanTarget}?text=${encodeURIComponent(message)}`;
  return { url, message };
}

export type MapTravelMode = 'driving' | 'walking' | 'transit';

export function buildGoogleMapsDirectionsUrl(
  destination: { lat: number; lng: number; address?: string },
  origin?: string,
  travelMode: MapTravelMode = 'driving'
): string {
  const params = new URLSearchParams();
  params.set('api', '1');
  params.set('destination', `${destination.lat},${destination.lng}`);
  params.set('travelmode', travelMode);
  if (origin && origin.trim().length > 0) {
    params.set('origin', origin.trim());
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function buildGoogleMapsPlaceUrl(coordinates: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${coordinates.lat},${coordinates.lng}`
  )}`;
}

export function filterRepairCases(
  cases: RepairCase[],
  category: RepairCategory
): RepairCase[] {
  if (category === 'semua') {
    return cases;
  }
  return cases.filter((item) => {
    if (item.category === category) return true;
    if (category === 'las-plasma') {
      return (
        item.machinesUsed.includes('las-listrik') ||
        item.machinesUsed.includes('plasma-cutter')
      );
    }
    return item.machinesUsed.includes(category);
  });
}

export function clampSliderPercent(value: number): number {
  if (Number.isNaN(value)) return 50;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function buildDrivePublicImageUrl(fileId: string): string {
  const cleanId = fileId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return `https://lh3.googleusercontent.com/d/${cleanId}=w1200`;
}

export interface NewRepairCasePayloadInput {
  title: string;
  category: Exclude<RepairCategory, 'semua'>;
  categoryLabel: string;
  machinesUsed: MachineId[];
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeDriveFileId?: string;
  afterDriveFileId?: string;
  beforeCondition: string;
  afterResult: string;
  toleranceAchieved?: string;
  turnaroundTime?: string;
  completedDate?: string;
}

const VALID_MACHINE_IDS: readonly MachineId[] = [
  'mesin-bubut',
  'las-listrik',
  'kolter-silinder',
  'bor-duduk',
  'plasma-cutter',
];

const VALID_CATEGORIES: readonly Exclude<RepairCategory, 'semua'>[] = [
  'mesin-bubut',
  'kolter-silinder',
  'las-plasma',
  'bor-duduk',
];

export function sanitizeRepairCaseInput(input: NewRepairCasePayloadInput) {
  const title = input.title.trim().slice(0, 140);
  if (title.length < 3) {
    throw new Error('Judul pekerjaan minimal 3 karakter.');
  }

  const category = VALID_CATEGORIES.includes(input.category)
    ? input.category
    : 'mesin-bubut';

  const categoryLabel = (input.categoryLabel.trim() || 'Dokumentasi Bengkel').slice(0, 60);

  const uniqueMachines = Array.from(
    new Set(input.machinesUsed.filter((m) => VALID_MACHINE_IDS.includes(m)))
  ).slice(0, 5);
  if (uniqueMachines.length === 0) {
    throw new Error('Pilih minimal satu mesin bengkel yang digunakan.');
  }

  const beforeImageUrl = input.beforeImageUrl.trim().slice(0, 600);
  const afterImageUrl = input.afterImageUrl.trim().slice(0, 600);
  if (!/^https:\/\/.+/.test(beforeImageUrl) || !/^https:\/\/.+/.test(afterImageUrl)) {
    throw new Error('URL foto Sebelum dan Sesudah harus menggunakan protokol https://.');
  }

  const beforeDriveFileId = (input.beforeDriveFileId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
  const afterDriveFileId = (input.afterDriveFileId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);

  const beforeCondition = (
    input.beforeCondition.trim() ||
    'Komponen masuk dalam kondisi aus/rusak dan didokumentasikan sebelum pengerjaan.'
  ).slice(0, 500);
  const afterResult = (
    input.afterResult.trim() ||
    'Selesai diperbaiki dengan mesin presisi Bengkel Garahan Jati dan siap digunakan kembali.'
  ).slice(0, 500);

  const toleranceAchieved = (input.toleranceAchieved?.trim() || 'Presisi').slice(0, 40);
  const turnaroundTime = (input.turnaroundTime?.trim() || '1–2 hari kerja').slice(0, 40);
  const completedDate = (
    input.completedDate?.trim() ||
    new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  ).slice(0, 40);

  return {
    title,
    category,
    categoryLabel,
    machinesUsed: uniqueMachines,
    beforeImageUrl,
    afterImageUrl,
    beforeDriveFileId,
    afterDriveFileId,
    beforeCondition,
    afterResult,
    toleranceAchieved,
    turnaroundTime,
    completedDate,
  };
}

export function sanitizeWorkshopSettingsInput(profile: {
  name: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  address: string;
  landmark: string;
  hoursWeekday: string;
  hoursWeekend: string;
  coordinates: { lat: number; lng: number };
}) {
  const whatsappNumber = normalizeIndonesianPhone(profile.whatsappNumber).slice(0, 20);
  if (!/^[0-9]{9,20}$/.test(whatsappNumber)) {
    throw new Error('Nomor WhatsApp bengkel tidak valid.');
  }

  const lat = Number(profile.coordinates.lat);
  const lng = Number(profile.coordinates.lng);
  if (Number.isNaN(lat) || lat < -90 || lat > 90 || Number.isNaN(lng) || lng < -180 || lng > 180) {
    throw new Error('Koordinat GPS bengkel tidak valid.');
  }

  return {
    name: (profile.name.trim() || 'Bengkel Garahan Jati').slice(0, 100),
    whatsappNumber,
    whatsappDisplay: (profile.whatsappDisplay.trim() || `+${whatsappNumber}`).slice(0, 30),
    address: profile.address.trim().slice(0, 300),
    landmark: profile.landmark.trim().slice(0, 250),
    hoursWeekday: (profile.hoursWeekday.trim() || 'Senin – Sabtu, 08.00 – 17.00 WIB').slice(0, 120),
    hoursWeekend: profile.hoursWeekend.trim().slice(0, 120),
    lat,
    lng,
  };
}

