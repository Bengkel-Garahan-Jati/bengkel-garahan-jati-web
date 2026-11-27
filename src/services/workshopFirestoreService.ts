import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebaseClient';
import type {
  MachineId,
  RepairCase,
  RepairCategory,
  WorkshopProfile,
} from '../data/workshopData';
import {
  MACHINE_DISPLAY_NAMES,
  sanitizeRepairCaseInput,
  sanitizeWorkshopSettingsInput,
  type NewRepairCasePayloadInput,
} from '../utils/workshopLogic';

interface FirestoreRepairCaseRecord {
  title: string;
  category: Exclude<RepairCategory, 'semua'>;
  categoryLabel: string;
  machinesUsed: MachineId[];
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeDriveFileId: string;
  afterDriveFileId: string;
  beforeCondition: string;
  afterResult: string;
  toleranceAchieved: string;
  turnaroundTime: string;
  completedDate: string;
  isPublished: boolean;
  authorUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface FirestoreWorkshopSettingsRecord {
  name: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  address: string;
  landmark: string;
  hoursWeekday: string;
  hoursWeekend: string;
  lat: number;
  lng: number;
  updatedByUid: string;
  updatedAt?: Timestamp | null;
}

export function subscribePublishedRepairCases(
  onCases: (cases: RepairCase[]) => void,
  onError?: (message: string) => void
) {
  const path = 'repairCases';
  const q = query(
    collection(db, path),
    where('isPublished', '==', true),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const records: { caseItem: RepairCase; sortMs: number }[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as FirestoreRepairCaseRecord;
        const machinesUsed: MachineId[] =
          Array.isArray(data.machinesUsed) && data.machinesUsed.length > 0
            ? data.machinesUsed
            : ['mesin-bubut'];
        const sortMs = data.createdAt?.toMillis?.() ?? 0;

        records.push({
          sortMs,
          caseItem: {
            id: docSnap.id,
            title: data.title,
            category: data.category,
            categoryLabel: data.categoryLabel,
            machinesUsed,
            machineLabels: machinesUsed.map((m) => MACHINE_DISPLAY_NAMES[m] ?? m),
            beforeImage: data.beforeImageUrl,
            afterImage: data.afterImageUrl,
            beforeAlt: `Foto sebelum perbaikan: ${data.title}`,
            afterAlt: `Foto sesudah perbaikan: ${data.title}`,
            beforeCondition: data.beforeCondition,
            afterResult: data.afterResult,
            toleranceAchieved: data.toleranceAchieved,
            turnaroundTime: data.turnaroundTime,
            completedDate: data.completedDate,
            source: 'drive',
          },
        });
      });

      records.sort((a, b) => b.sortMs - a.sortMs);
      onCases(records.map((r) => r.caseItem));
    },
    (error) => {
      onError?.('Gagal memuat galeri permanen dari database.');
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createPublishedRepairCase(
  input: NewRepairCasePayloadInput,
  authorUid: string
): Promise<string> {
  const sanitized = sanitizeRepairCaseInput(input);
  const caseId = `case_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `repairCases/${caseId}`;

  try {
    await setDoc(doc(db, 'repairCases', caseId), {
      ...sanitized,
      isPublished: true,
      authorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return caseId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePublishedRepairCase(caseId: string): Promise<void> {
  const path = `repairCases/${caseId}`;
  try {
    await deleteDoc(doc(db, 'repairCases', caseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeWorkshopProfile(
  onProfile: (profile: WorkshopProfile | null) => void,
  onError?: (message: string) => void
) {
  const path = 'workshopSettings/profile';
  return onSnapshot(
    doc(db, 'workshopSettings', 'profile'),
    (docSnap) => {
      if (!docSnap.exists()) {
        onProfile(null);
        return;
      }
      const data = docSnap.data() as FirestoreWorkshopSettingsRecord;
      onProfile({
        name: data.name,
        whatsappNumber: data.whatsappNumber,
        whatsappDisplay: data.whatsappDisplay,
        address: data.address,
        landmark: data.landmark,
        hoursWeekday: data.hoursWeekday,
        hoursWeekend: data.hoursWeekend,
        coordinates: {
          lat: data.lat,
          lng: data.lng,
        },
      });
    },
    (error) => {
      onError?.('Gagal memuat profil bengkel tersimpan.');
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveWorkshopProfile(
  profile: WorkshopProfile,
  updatedByUid: string
): Promise<void> {
  const sanitized = sanitizeWorkshopSettingsInput(profile);
  const path = 'workshopSettings/profile';

  try {
    await setDoc(doc(db, 'workshopSettings', 'profile'), {
      ...sanitized,
      updatedByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
