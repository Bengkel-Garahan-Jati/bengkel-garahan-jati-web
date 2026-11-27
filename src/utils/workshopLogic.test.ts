import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeIndonesianPhone,
  isValidIndonesianPhone,
  validateBookingForm,
  buildWhatsAppOrderUrl,
  buildGoogleMapsDirectionsUrl,
  filterRepairCases,
  clampSliderPercent,
  buildDrivePublicImageUrl,
  sanitizeRepairCaseInput,
  sanitizeWorkshopSettingsInput,
} from './workshopLogic';
import { INITIAL_REPAIR_CASES } from '../data/workshopData';

test('normalizeIndonesianPhone converts local and international formats cleanly', () => {
  assert.equal(normalizeIndonesianPhone('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeIndonesianPhone('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizeIndonesianPhone('6281234567890'), '6281234567890');
  assert.equal(normalizeIndonesianPhone('81234567890'), '6281234567890');
  assert.equal(normalizeIndonesianPhone(''), '');
});

test('isValidIndonesianPhone validates mobile numbers accurately', () => {
  assert.equal(isValidIndonesianPhone('081234567890'), true);
  assert.equal(isValidIndonesianPhone('+6285212345678'), true);
  assert.equal(isValidIndonesianPhone('0812'), false);
  assert.equal(isValidIndonesianPhone('1234567890'), false);
});

test('validateBookingForm catches missing and invalid fields', () => {
  const emptyErrors = validateBookingForm({
    customerName: '',
    customerPhone: '123',
    toolName: '',
    selectedMachines: [],
    damageDescription: 'rusak',
    preferredDate: '',
  });
  assert.ok(emptyErrors.customerName);
  assert.ok(emptyErrors.customerPhone);
  assert.ok(emptyErrors.toolName);
  assert.ok(emptyErrors.selectedMachines);
  assert.ok(emptyErrors.damageDescription);

  const validErrors = validateBookingForm({
    customerName: 'Budi Santoso',
    customerPhone: '081234567890',
    toolName: 'Poros Pompa Air',
    selectedMachines: ['mesin-bubut', 'las-listrik'],
    damageDescription: 'Poros patah di bagian drat ujung dan perlu dibubut ulang.',
    preferredDate: '2026-12-01',
  });
  assert.deepEqual(validErrors, {});
});

test('buildWhatsAppOrderUrl encodes order payload with machines and target number', () => {
  const { url, message } = buildWhatsAppOrderUrl(
    '0812-3456-7890',
    'Bengkel Garahan Jati',
    {
      customerName: 'Hendra Wijaya',
      customerPhone: '085211223344',
      toolName: 'Blok Silinder Genset 5kVA',
      selectedMachines: ['kolter-silinder', 'bor-duduk'],
      damageDescription: 'Dinding silinder baret dalam dan baut kepala silinder patah.',
      preferredDate: '2026-12-02',
    }
  );

  assert.ok(url.startsWith('https://wa.me/6281234567890?text='));
  assert.ok(message.includes('Bengkel Garahan Jati'));
  assert.ok(message.includes('Alat Kolter Silinder, Bor Duduk Presisi'));
  assert.ok(message.includes('Blok Silinder Genset 5kVA'));
});

test('buildGoogleMapsDirectionsUrl creates valid navigation URL with optional origin', () => {
  const urlNoOrigin = buildGoogleMapsDirectionsUrl({ lat: -8.2485, lng: 113.8842 });
  assert.ok(urlNoOrigin.includes('destination=-8.2485%2C113.8842'));
  assert.ok(urlNoOrigin.includes('travelmode=driving'));
  assert.ok(!urlNoOrigin.includes('origin='));

  const urlWithOrigin = buildGoogleMapsDirectionsUrl(
    { lat: -8.2485, lng: 113.8842 },
    'Alun-Alun Jember',
    'transit'
  );
  assert.ok(urlWithOrigin.includes('origin=Alun-Alun+Jember'));
  assert.ok(urlWithOrigin.includes('travelmode=transit'));
});

test('filterRepairCases filters by category and machinesUsed and returns all for semua', () => {
  const all = filterRepairCases(INITIAL_REPAIR_CASES, 'semua');
  assert.equal(all.length, INITIAL_REPAIR_CASES.length);

  const kolterOnly = filterRepairCases(INITIAL_REPAIR_CASES, 'kolter-silinder');
  assert.ok(kolterOnly.length >= 1);
  assert.ok(
    kolterOnly.every(
      (item) =>
        item.category === 'kolter-silinder' ||
        item.machinesUsed.includes('kolter-silinder')
    )
  );

  const borOnly = filterRepairCases(INITIAL_REPAIR_CASES, 'bor-duduk');
  assert.ok(borOnly.length >= 1);
  assert.ok(
    borOnly.every(
      (item) =>
        item.category === 'bor-duduk' || item.machinesUsed.includes('bor-duduk')
    )
  );
});

test('clampSliderPercent keeps values strictly within 0..100', () => {
  assert.equal(clampSliderPercent(-15), 0);
  assert.equal(clampSliderPercent(140), 100);
  assert.equal(clampSliderPercent(48.6), 49);
  assert.equal(clampSliderPercent(Number.NaN), 50);
});

test('buildDrivePublicImageUrl strips invalid characters and builds lh3 URL', () => {
  assert.equal(
    buildDrivePublicImageUrl(' 1AbCdEf_234-xyz!@# '),
    'https://lh3.googleusercontent.com/d/1AbCdEf_234-xyz=w1200'
  );
});

test('sanitizeRepairCaseInput accepts valid payload and rejects invalid URLs, short titles, or empty machines', () => {
  const valid = sanitizeRepairCaseInput({
    title: '  Rekondisi Poros Mesin Traktor  ',
    category: 'mesin-bubut',
    categoryLabel: 'Bubut & Kolter',
    machinesUsed: ['mesin-bubut', 'mesin-bubut', 'las-listrik'],
    beforeImageUrl: 'https://lh3.googleusercontent.com/d/before123=w1200',
    afterImageUrl: 'https://lh3.googleusercontent.com/d/after456=w1200',
    beforeDriveFileId: 'before123',
    afterDriveFileId: 'after456',
    beforeCondition: 'Poros aus dan oleng 0.4 mm.',
    afterResult: 'Dibubut ulang presisi ±0.02 mm.',
    toleranceAchieved: '±0.02 mm',
    turnaroundTime: '1 hari kerja',
  });

  assert.equal(valid.title, 'Rekondisi Poros Mesin Traktor');
  assert.deepEqual(valid.machinesUsed, ['mesin-bubut', 'las-listrik']);
  assert.equal(valid.beforeDriveFileId, 'before123');
  assert.equal(valid.afterDriveFileId, 'after456');

  assert.throws(
    () =>
      sanitizeRepairCaseInput({
        title: 'AB',
        category: 'mesin-bubut',
        categoryLabel: 'Bubut',
        machinesUsed: ['mesin-bubut'],
        beforeImageUrl: 'https://lh3.googleusercontent.com/d/a=w1200',
        afterImageUrl: 'https://lh3.googleusercontent.com/d/b=w1200',
        beforeCondition: '',
        afterResult: '',
      }),
    /minimal 3 karakter/i
  );

  assert.throws(
    () =>
      sanitizeRepairCaseInput({
        title: 'Poros Pompa',
        category: 'mesin-bubut',
        categoryLabel: 'Bubut',
        machinesUsed: [],
        beforeImageUrl: 'https://lh3.googleusercontent.com/d/a=w1200',
        afterImageUrl: 'https://lh3.googleusercontent.com/d/b=w1200',
        beforeCondition: '',
        afterResult: '',
      }),
    /minimal satu mesin/i
  );

  assert.throws(
    () =>
      sanitizeRepairCaseInput({
        title: 'Poros Pompa',
        category: 'mesin-bubut',
        categoryLabel: 'Bubut',
        machinesUsed: ['mesin-bubut'],
        beforeImageUrl: 'http://insecure.example/a.jpg',
        afterImageUrl: 'https://lh3.googleusercontent.com/d/b=w1200',
        beforeCondition: '',
        afterResult: '',
      }),
    /https:\/\//i
  );
});

test('sanitizeWorkshopSettingsInput normalizes valid profile and rejects bad phone or coordinates', () => {
  const clean = sanitizeWorkshopSettingsInput({
    name: 'Bengkel Garahan Jati',
    whatsappNumber: '0812-3456-7890',
    whatsappDisplay: '+62 812-3456-7890',
    address: 'Jl. Raya Garahan No. 48, Jember',
    landmark: 'Dekat Pasar Garahan',
    hoursWeekday: 'Senin – Sabtu, 08.00 – 17.00 WIB',
    hoursWeekend: 'Minggu libur',
    coordinates: { lat: -8.2485, lng: 113.8842 },
  });
  assert.equal(clean.whatsappNumber, '6281234567890');
  assert.equal(clean.lat, -8.2485);
  assert.equal(clean.lng, 113.8842);

  assert.throws(
    () =>
      sanitizeWorkshopSettingsInput({
        name: 'Bengkel',
        whatsappNumber: '123',
        whatsappDisplay: '123',
        address: 'Jl. Garahan',
        landmark: '',
        hoursWeekday: '08.00',
        hoursWeekend: '',
        coordinates: { lat: -8.2485, lng: 113.8842 },
      }),
    /WhatsApp/i
  );

  assert.throws(
    () =>
      sanitizeWorkshopSettingsInput({
        name: 'Bengkel',
        whatsappNumber: '081234567890',
        whatsappDisplay: '0812',
        address: 'Jl. Garahan',
        landmark: '',
        hoursWeekday: '08.00',
        hoursWeekend: '',
        coordinates: { lat: 120, lng: 113.8842 },
      }),
    /Koordinat GPS/i
  );
});
