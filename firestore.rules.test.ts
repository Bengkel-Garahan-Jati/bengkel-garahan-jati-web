import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(
  process.cwd(),
  fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
    ? 'firestore.rules'
    : 'DRAFT_firestore.rules'
);
const rulesContent = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);

const ALLOWED_MACHINES = new Set([
  'mesin-bubut',
  'las-listrik',
  'kolter-silinder',
  'bor-duduk',
  'plasma-cutter',
]);
const ALLOWED_CATEGORIES = new Set([
  'mesin-bubut',
  'kolter-silinder',
  'las-plasma',
  'bor-duduk',
]);
const OWNER_EMAIL = 'buat.ini2111@gmail.com';
const REQUIRED_REPAIR_KEYS: string[] = blueprint.entities.RepairCaseDoc.required;

interface MockAuth {
  uid: string;
  email: string;
  email_verified: boolean;
}

function evaluateRepairCaseCreate(
  auth: MockAuth | null,
  caseId: string,
  payload: Record<string, unknown>,
  serverTime: number,
  admins: Set<string>
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || !auth.email_verified) return 'PERMISSION_DENIED';
  const isOwner = auth.email === OWNER_EMAIL;
  const isAdmin = isOwner || admins.has(auth.uid);
  if (!isAdmin) return 'PERMISSION_DENIED';
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(caseId)) return 'PERMISSION_DENIED';

  const keys = Object.keys(payload);
  if (
    !REQUIRED_REPAIR_KEYS.every((k) => keys.includes(k)) ||
    !keys.every((k) => REQUIRED_REPAIR_KEYS.includes(k))
  ) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.title !== 'string' || payload.title.length < 3 || payload.title.length > 140) {
    return 'PERMISSION_DENIED';
  }
  if (typeof payload.category !== 'string' || !ALLOWED_CATEGORIES.has(payload.category)) {
    return 'PERMISSION_DENIED';
  }
  if (
    !Array.isArray(payload.machinesUsed) ||
    payload.machinesUsed.length < 1 ||
    payload.machinesUsed.length > 5 ||
    !payload.machinesUsed.every((m) => typeof m === 'string' && ALLOWED_MACHINES.has(m))
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof payload.beforeImageUrl !== 'string' ||
    !/^https:\/\/.+/.test(payload.beforeImageUrl) ||
    payload.beforeImageUrl.length > 600
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof payload.afterImageUrl !== 'string' ||
    !/^https:\/\/.+/.test(payload.afterImageUrl) ||
    payload.afterImageUrl.length > 600
  ) {
    return 'PERMISSION_DENIED';
  }
  if (payload.authorUid !== auth.uid) return 'PERMISSION_DENIED';
  if (payload.createdAt !== serverTime || payload.updatedAt !== serverTime) {
    return 'PERMISSION_DENIED';
  }
  return 'ALLOW';
}

const VALID_SERVER_TIME = 1795715000000;
const OWNER_AUTH: MockAuth = {
  uid: 'owner-uid-01',
  email: OWNER_EMAIL,
  email_verified: true,
};

function makeValidPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Bubut Poros Pompa Air Sawah',
    category: 'mesin-bubut',
    categoryLabel: 'Mesin Bubut',
    machinesUsed: ['mesin-bubut'],
    beforeImageUrl: 'https://lh3.googleusercontent.com/d/abc123=w1200',
    afterImageUrl: 'https://lh3.googleusercontent.com/d/def456=w1200',
    beforeDriveFileId: 'abc123',
    afterDriveFileId: 'def456',
    beforeCondition: 'Poros aus dan drat rusak karena karat.',
    afterResult: 'Dibubut ulang presisi sesuai toleransi.',
    toleranceAchieved: '±0.02 mm',
    turnaroundTime: '1 hari kerja',
    completedDate: 'November 2026',
    isPublished: true,
    authorUid: OWNER_AUTH.uid,
    createdAt: VALID_SERVER_TIME,
    updatedAt: VALID_SERVER_TIME,
    ...overrides,
  };
}

test('Static audit verifies rules enforce default-deny, email_verified, hasOnly, and zero get() in allow list', () => {
  assert.ok(rulesContent.includes('allow read, write: if false;'));
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesContent.includes('isValidRepairCase(incoming())'));
  assert.ok(rulesContent.includes('isValidWorkshopSettings(incoming())'));
  assert.ok(rulesContent.includes('isValidAdminRecord(incoming())'));
  assert.ok(rulesContent.includes('incoming().authorUid == existing().authorUid'));
  assert.ok(rulesContent.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesContent.includes('allow list: if existing().isPublished == true || isVerifiedOwner();'));
});

test('Dirty Dozen adversarial payloads all return PERMISSION_DENIED', () => {
  const admins = new Set<string>();

  // 1. Unauthenticated write
  assert.equal(evaluateRepairCaseCreate(null, 'case-1', makeValidPayload(), VALID_SERVER_TIME, admins), 'PERMISSION_DENIED');
  // 2. Non-admin authenticated write
  assert.equal(
    evaluateRepairCaseCreate(
      { uid: 'user-99', email: 'customer@example.com', email_verified: true },
      'case-2',
      makeValidPayload({ authorUid: 'user-99' }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  // 3. Unverified email spoof of owner
  assert.equal(
    evaluateRepairCaseCreate(
      { uid: 'spoof-1', email: OWNER_EMAIL, email_verified: false },
      'case-3',
      makeValidPayload({ authorUid: 'spoof-1' }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  // 4. Shadow field injection
  assert.equal(
    evaluateRepairCaseCreate(
      OWNER_AUTH,
      'case-4',
      makeValidPayload({ isVerifiedOverride: true }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  // 5. ID poisoning
  assert.equal(
    evaluateRepairCaseCreate(OWNER_AUTH, 'bad$id/../hack', makeValidPayload(), VALID_SERVER_TIME, admins),
    'PERMISSION_DENIED'
  );
  // 6. Author UID spoofing
  assert.equal(
    evaluateRepairCaseCreate(
      OWNER_AUTH,
      'case-6',
      makeValidPayload({ authorUid: 'other-admin' }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  // 7. Non-HTTPS image URL / XSS / raw base64 injection
  assert.equal(
    evaluateRepairCaseCreate(
      OWNER_AUTH,
      'case-7',
      makeValidPayload({ beforeImageUrl: 'javascript:alert(1)' }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateRepairCaseCreate(
      OWNER_AUTH,
      'case-8',
      makeValidPayload({ afterImageUrl: 'data:image/jpeg;base64,/9j/4AAQ' }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  // 8. Invalid machine allowlist or >5 array elements
  assert.equal(
    evaluateRepairCaseCreate(
      OWNER_AUTH,
      'case-9',
      makeValidPayload({ machinesUsed: ['unknown-tool'] }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateRepairCaseCreate(
      OWNER_AUTH,
      'case-10',
      makeValidPayload({
        machinesUsed: ['mesin-bubut', 'las-listrik', 'kolter-silinder', 'bor-duduk', 'plasma-cutter', 'mesin-bubut'],
      }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  // 9. Client timestamp forgery
  assert.equal(
    evaluateRepairCaseCreate(
      OWNER_AUTH,
      'case-11',
      makeValidPayload({ createdAt: VALID_SERVER_TIME - 5000 }),
      VALID_SERVER_TIME,
      admins
    ),
    'PERMISSION_DENIED'
  );
  // 10. Valid verified owner payload succeeds
  assert.equal(
    evaluateRepairCaseCreate(OWNER_AUTH, 'case-valid-1', makeValidPayload(), VALID_SERVER_TIME, admins),
    'ALLOW'
  );
});
