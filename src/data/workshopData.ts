export type MachineId =
  | 'mesin-bubut'
  | 'las-listrik'
  | 'kolter-silinder'
  | 'bor-duduk'
  | 'plasma-cutter';

export type RepairCategory =
  | 'semua'
  | 'mesin-bubut'
  | 'kolter-silinder'
  | 'las-plasma'
  | 'bor-duduk';

export interface MachineItem {
  id: MachineId;
  index: string;
  name: string;
  englishName: string;
  precisionMetric: string;
  capacitySpec: string;
  summary: string;
  applications: string[];
  featured?: boolean;
  image?: string;
  imageAlt?: string;
}

export interface RepairCase {
  id: string;
  title: string;
  category: Exclude<RepairCategory, 'semua'>;
  categoryLabel: string;
  machinesUsed: MachineId[];
  machineLabels: string[];
  beforeImage: string;
  afterImage: string;
  beforeAlt: string;
  afterAlt: string;
  beforeCondition: string;
  afterResult: string;
  toleranceAchieved: string;
  turnaroundTime: string;
  completedDate: string;
  source?: 'bengkel' | 'drive';
}

export interface WorkshopProfile {
  name: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  address: string;
  landmark: string;
  hoursWeekday: string;
  hoursWeekend: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

const assetBase =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
    ? (import.meta as { env?: { BASE_URL?: string } }).env!.BASE_URL!
    : '/';

const assetUrl = (relativePath: string) =>
  `${assetBase.endsWith('/') ? assetBase : `${assetBase}/`}${relativePath.replace(/^\/+/, '')}`;

export const WORKSHOP_IMAGES = {
  heroWorkshop: assetUrl('src/assets/images/hero_workshop_lathe_1795712840419.jpg'),
  beforeShaft: assetUrl('src/assets/images/before_shaft_worn_1795712842196.jpg'),
  afterShaft: assetUrl('src/assets/images/after_shaft_machined_1795712842797.jpg'),
  beforeWeld: assetUrl('src/assets/images/before_weld_frame_1795712843797.jpg'),
  afterWeld: assetUrl('src/assets/images/after_weld_plasma_1795712844143.jpg'),
} as const;

export const DEFAULT_WORKSHOP_PROFILE: WorkshopProfile = {
  name: 'Bengkel Garahan Jati',
  whatsappNumber: '6282144318235',
  whatsappDisplay: '+62 821-4431-8235',
  address: 'Jl. Banyuwangi, Kemisan - Silo, Kabupaten Jember, Jawa Timur',
  landmark: 'Jalur utama Jl. Banyuwangi, Kemisan, Kecamatan Silo, Jember',
  hoursWeekday: 'Senin – Sabtu, 08.00 – 17.00 WIB',
  hoursWeekend: 'Minggu tutup (perjanjian darurat via WhatsApp)',
  coordinates: {
    lat: -8.2195,
    lng: 113.8985,
  },
};

export const WORKSHOP_MACHINES: MachineItem[] = [
  {
    id: 'mesin-bubut',
    index: '01.',
    name: 'Mesin Bubut',
    englishName: 'Precision Metal Lathe',
    precisionMetric: 'Toleransi ±0.02 mm',
    capacitySpec: 'Panjang bed 1.500 mm · Swing 400 mm',
    summary:
      'Pembubutan poros penggerak, pembuatan ulang ulir drat luar dan dalam, pembentukan bushing, serta perataan permukaan piringan logam dengan konsentrisitas tinggi.',
    applications: [
      'Rekondisi as pompa, poros mesin pertanian, dan roda gigi',
      'Pembuatan drat metrik & inci yang aus atau patah',
      'Pembuatan bushing kuningan, baja S45C, dan stainless',
    ],
    featured: true,
    image: WORKSHOP_IMAGES.afterShaft,
    imageAlt: 'Poros baja dan silinder hasil pengerjaan mesin bubut presisi Bengkel Garahan Jati',
  },
  {
    id: 'plasma-cutter',
    index: '02.',
    name: 'Plasma Cutter',
    englishName: 'High-Density Plasma Cutting',
    precisionMetric: 'Potong pelat hingga 20 mm',
    capacitySpec: 'Baja karbon, besi cor, stainless & aluminium',
    summary:
      'Pemotongan pelat baja tebal dan pola dudukan mesin secara cepat dengan garis potong bersih, presisi, dan zona panas minimal.',
    applications: [
      'Pembuatan plat penguat rangka & dudukan mesin kustom',
      'Pemotongan baja struktural dan pola flange presisi',
      'Pembongkaran sambungan besi berat tanpa merusak komponen utama',
    ],
  },
  {
    id: 'kolter-silinder',
    index: '03.',
    name: 'Alat Kolter Silinder',
    englishName: 'Cylinder Boring & Honing',
    precisionMetric: 'Kebulatan ±0.01 mm',
    capacitySpec: 'Diameter boring 38 mm – 140 mm',
    summary:
      'Pengkolteran dan penghalusan dinding silinder (honing) untuk mengembalikan rasio kompresi optimal pada blok mesin motor, genset, kompresor, dan traktor.',
    applications: [
      'Oversize blok silinder mesin diesel, genset, dan sepeda motor',
      'Honing silinder baret agar ring piston rapat sempurna',
      'Penggantian liner silinder (tanam boring) presisi',
    ],
  },
  {
    id: 'las-listrik',
    index: '04.',
    name: 'Las Listrik',
    englishName: 'Heavy-Duty Electric Arc Welding',
    precisionMetric: 'Arus 40 A – 250 A',
    capacitySpec: 'Baja struktural, besi cor & tambah daging logam',
    summary:
      'Penyambungan struktur rangka retak, penguatan konstruksi alat berat ringan, serta penambalan material logam aus sebelum dibubut ulang.',
    applications: [
      'Perbaikan bracket mesin patah dan rangka alat kerja retak',
      'Tambah daging (build-up) poros aus sebelum pembubutan ulang',
      'Fabrikasi rangka dudukan pompa, kompresor, dan konveyor',
    ],
  },
  {
    id: 'bor-duduk',
    index: '05.',
    name: 'Bor Duduk Presisi',
    englishName: 'Precision Bench Drill Press',
    precisionMetric: 'Ketegaklurusan 90° terkalibrasi',
    capacitySpec: 'Chuck hingga 20 mm · Meja ragum presisi',
    summary:
      'Pengeboran lubang baut, pin dowel, dan dudukan bearing dengan sudut tegak lurus serta kedalaman seragam untuk perakitan komponen presisi.',
    applications: [
      'Pembuatan ulang lubang baut flange & rumah bearing',
      'Pencabutan baut patah dan re-tapping ulir baru',
      'Pengeboran pelat baja tebal hasil potongan plasma cutter',
    ],
  },
];

export const INITIAL_REPAIR_CASES: RepairCase[] = [
  {
    id: 'case-poros-kolter-01',
    title: 'Rekondisi Poros Penggerak & Kolter Silinder Pompa Industri',
    category: 'mesin-bubut',
    categoryLabel: 'Mesin Bubut & Kolter',
    machinesUsed: ['mesin-bubut', 'kolter-silinder'],
    machineLabels: ['Mesin Bubut', 'Alat Kolter Silinder'],
    beforeImage: WORKSHOP_IMAGES.beforeShaft,
    afterImage: WORKSHOP_IMAGES.afterShaft,
    beforeAlt: 'Poros baja dan selongsong silinder berkarat dan aus sebelum diperbaiki',
    afterAlt: 'Poros baja dan blok silinder mengilap presisi setelah dibubut dan dikolter',
    beforeCondition:
      'Permukaan poros tergerus karat dalam, drat ujung aus total, serta dinding dalam silinder baret sehingga kompresi bocor dan getaran tinggi.',
    afterResult:
      'Dinding silinder dikolter dan di-honing rata ke diameter 76.20 mm, poros ditambal dan dibubut ulang hingga ulir kembali presisi sesuai standar pabrik.',
    toleranceAchieved: '±0.02 mm',
    turnaroundTime: '2 hari kerja',
    completedDate: 'November 2026',
    source: 'bengkel',
  },
  {
    id: 'case-bracket-las-02',
    title: 'Rekonstruksi Dudukan Gearbox Patah dengan Las, Plasma & Bor Duduk',
    category: 'las-plasma',
    categoryLabel: 'Las Listrik, Plasma & Bor Duduk',
    machinesUsed: ['las-listrik', 'plasma-cutter', 'bor-duduk'],
    machineLabels: ['Las Listrik', 'Plasma Cutter', 'Bor Duduk'],
    beforeImage: WORKSHOP_IMAGES.beforeWeld,
    afterImage: WORKSHOP_IMAGES.afterWeld,
    beforeAlt: 'Dudukan rumah gearbox besi cor patah terbelah sebelum perbaikan',
    afterAlt: 'Dudukan gearbox selesai dilas listrik, dipotong penguat plasma cutter, dan dibor duduk presisi',
    beforeCondition:
      'Rumah dudukan gearbox patah terbelah akibat beban kejut, beberapa lubang baut lonjong sehingga poros penggerak tidak lagi sejajar.',
    afterResult:
      'Pelat penguat baja dipotong presisi dengan plasma cutter, disambung penuh dengan las listrik penetrasi dalam, dan 6 lubang baut dibor ulang tegak lurus memakai bor duduk.',
    toleranceAchieved: '±0.05 mm',
    turnaroundTime: '1 hari kerja',
    completedDate: 'November 2026',
    source: 'bengkel',
  },
];

export const REPAIR_CATEGORIES: { id: RepairCategory; label: string }[] = [
  { id: 'semua', label: 'Semua Pekerjaan' },
  { id: 'mesin-bubut', label: 'Mesin Bubut' },
  { id: 'kolter-silinder', label: 'Kolter Silinder' },
  { id: 'las-plasma', label: 'Las & Plasma' },
  { id: 'bor-duduk', label: 'Bor Duduk' },
];
