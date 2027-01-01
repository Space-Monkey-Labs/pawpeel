import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface FirebaseServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export interface PersistedOrderRecord {
  orderId: string;
  status: string;
  archived?: boolean;
  total: number;
  createdAt: string;
  styleId?: string;
  sheetCount?: number;
  stickerCount?: number;
  digitalPack?: boolean;
  catalogVersion?: string;
  paymentStatus?: string;
  paymentIntentId?: string | null;
  shippingMethod?: string;
  trackingProvider?: string | null;
  trackingReference?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  shippedEmailSentAt?: string | null;
  shippedEmailTrackingKey?: string | null;
  artworkApproved?: boolean;
  imageUrl?: string | null;
  promoCode?: string | null;
  referralSource?: string | null;
  utmData?: Record<string, unknown> | string | null;
  pricing?: Record<string, number>;
  items?: Array<{
    size: string;
    quantity: number;
    unit?: string;
    stickerSizeInches?: number;
    stickerCount?: number;
  }>;
  shipping?: {
    fullName?: string;
    email?: string;
    address?: string;
    address2?: string | null;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
  };
}

export interface AdminAuthHashDoc {
  salt: string;
  hash: string;
  claimedAt: string;
}

export type FirebaseErrorCode =
  | 'missing'
  | 'parse_error'
  | 'invalid_grant'
  | 'pem_error'
  | 'network_error'
  | null;

export interface FirebaseHealthStatus {
  configured: boolean;
  connected: boolean;
  projectId: string | null;
  storageBucket: string | null;
  credentialSource: 'env' | 'local-file' | 'none';
  errorCode: FirebaseErrorCode;
  error: string | null;
}

const FIRESTORE_SCOPE =
  'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/devstorage.read_write';

const SAFE_DOC_ID_RE = /^[A-Za-z0-9_-]{3,80}$/;

export function isValidFirestoreDocId(id: string): boolean {
  return SAFE_DOC_ID_RE.test(id);
}

/**
 * Reconstructs a cleanly wrapped PKCS#8 / RSA PEM private key even if newlines
 * were double-escaped (`\\n`), stripped, or turned into spaces by a single-line secret input.
 */
export function normalizePrivateKeyPem(rawKey: string): string {
  const unescaped = rawKey
    .replace(/\\\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .trim();

  const match = unescaped.match(
    /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----([\s\S]*?)-----END \1-----/
  );
  if (!match) {
    return unescaped;
  }

  const label = match[1];
  const base64Body = match[2].replace(/\s+/g, '');
  const wrappedLines = base64Body.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${wrappedLines.join('\n')}\n-----END ${label}-----\n`;
}

function tryExtractServiceAccountObject(candidate: string): FirebaseServiceAccount | null {
  try {
    let parsed: unknown = JSON.parse(candidate);
    // Handle double-encoded JSON string (e.g. copied from a JSON-escaped env value)
    if (typeof parsed === 'string') {
      parsed = JSON.parse(parsed);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const sa = parsed as Partial<FirebaseServiceAccount>;
    if (
      typeof sa.project_id === 'string' &&
      typeof sa.client_email === 'string' &&
      typeof sa.private_key === 'string' &&
      sa.project_id.trim() &&
      sa.client_email.trim() &&
      sa.private_key.includes('PRIVATE KEY')
    ) {
      return {
        project_id: sa.project_id.trim(),
        client_email: sa.client_email.trim(),
        private_key: normalizePrivateKeyPem(sa.private_key),
        token_uri:
          typeof sa.token_uri === 'string' && sa.token_uri.startsWith('https://')
            ? sa.token_uri
            : 'https://oauth2.googleapis.com/token',
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function parseServiceAccountString(raw: string): FirebaseServiceAccount | null {
  let trimmed = (raw || '').trim();
  if (!trimmed) return null;

  // Strip accidental surrounding single quotes (e.g. copied from .env)
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('`') && trimmed.endsWith('`'))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  const candidates: string[] = [trimmed];

  // If pasted into a secret field with literal newlines inside JSON strings, repair control chars
  if (trimmed.startsWith('{') && /[\r\n]/.test(trimmed)) {
    const repaired = trimmed.replace(/\r\n/g, '\n').replace(/\n/g, '\\n');
    candidates.push(repaired);
  }

  // Handle wrapped double quotes around a JSON object
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    candidates.push(trimmed.slice(1, -1).replace(/\\"/g, '"'));
  }

  // Handle base64-encoded JSON
  if (!trimmed.startsWith('{')) {
    try {
      const decoded = Buffer.from(trimmed.replace(/\s+/g, ''), 'base64').toString('utf8').trim();
      if (decoded.startsWith('{')) {
        candidates.push(decoded);
      }
    } catch {
      // ignore invalid base64
    }
  }

  for (const candidate of candidates) {
    const extracted = tryExtractServiceAccountObject(candidate);
    if (extracted) return extracted;
  }
  return null;
}

function loadServiceAccount(): {
  account: FirebaseServiceAccount | null;
  source: 'env' | 'local-file' | 'none';
  envPresentButUnparseable: boolean;
} {
  const envCreds = (process.env.FIREBASE_CREDENTIALS || '').trim();
  if (envCreds) {
    const parsed = parseServiceAccountString(envCreds);
    if (parsed) {
      return { account: parsed, source: 'env', envPresentButUnparseable: false };
    }
    return { account: null, source: 'env', envPresentButUnparseable: true };
  }

  const localPath = path.resolve(process.cwd(), 'backend', 'firebase-adminsdk.json');
  if (fs.existsSync(localPath)) {
    try {
      const content = fs.readFileSync(localPath, 'utf8');
      const parsed = parseServiceAccountString(content);
      if (parsed) {
        return { account: parsed, source: 'local-file', envPresentButUnparseable: false };
      }
    } catch {
      // ignore unreadable local file
    }
  }

  return { account: null, source: 'none', envPresentButUnparseable: false };
}

// --- Firestore REST Value Converters ---

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

export function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { doubleValue: 0 };
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val || 'nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((item) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function docFieldsToObject(fields?: Record<string, FirestoreValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

function objectToDocFields(
  obj: Record<string, unknown>,
  timestampKeys: string[] = []
): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  const tsSet = new Set(timestampKeys);
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    if (tsSet.has(k) && typeof v === 'string') {
      fields[k] = { timestampValue: v };
    } else {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

// --- Token & Connection Manager ---

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
  projectId: string;
  source: 'env' | 'local-file';
}

let cachedToken: CachedToken | null = null;
let lastAuthError: string | null = null;
let lastErrorCode: FirebaseErrorCode = null;
let resolvedBucketCache: string | null = null;

export function buildSignedJwt(sa: FirebaseServiceAccount, nowSec?: number): string {
  const now = nowSec ?? Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: FIRESTORE_SCOPE,
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(sa.private_key, 'base64url');
  return `${header}.${claim}.${signature}`;
}

async function getAccessToken(): Promise<{
  token: string;
  projectId: string;
  source: 'env' | 'local-file';
} | null> {
  const { account, source, envPresentButUnparseable } = loadServiceAccount();
  if (envPresentButUnparseable) {
    lastErrorCode = 'parse_error';
    lastAuthError =
      'FIREBASE_CREDENTIALS is set in Secrets, but could not be parsed as valid service account JSON. Re-paste the full JSON (or base64-encoded JSON) from Firebase Console.';
    cachedToken = null;
    return null;
  }

  if (!account || source === 'none') {
    lastErrorCode = 'missing';
    lastAuthError = 'Firebase service account credentials are not configured.';
    cachedToken = null;
    return null;
  }

  if (
    cachedToken &&
    cachedToken.projectId === account.project_id &&
    cachedToken.source === source &&
    Date.now() < cachedToken.expiresAtMs - 5 * 60_000
  ) {
    return {
      token: cachedToken.accessToken,
      projectId: cachedToken.projectId,
      source: cachedToken.source,
    };
  }

  let assertion: string;
  try {
    assertion = buildSignedJwt(account);
  } catch {
    lastErrorCode = 'pem_error';
    lastAuthError =
      'The private_key inside FIREBASE_CREDENTIALS could not be signed. Try pasting a base64-encoded copy of the service account JSON or a fresh JSON key.';
    cachedToken = null;
    return null;
  }

  try {
    const resp = await fetch(account.token_uri || 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!resp.ok || !data.access_token) {
      const desc = data.error_description || data.error || `HTTP ${resp.status}`;
      if (desc.toLowerCase().includes('invalid jwt') || data.error === 'invalid_grant') {
        lastErrorCode = 'invalid_grant';
        lastAuthError =
          source === 'local-file'
            ? 'The local Firebase key file is revoked or expired. Add a fresh FIREBASE_CREDENTIALS JSON key in Settings > Secrets.'
            : 'The service account key currently in FIREBASE_CREDENTIALS was rejected by Google (it was likely revoked or disabled). Generate a new private key in Firebase Console and update FIREBASE_CREDENTIALS in Settings > Secrets.';
      } else {
        lastErrorCode = 'network_error';
        lastAuthError = `Firebase auth failed: ${desc}`;
      }
      cachedToken = null;
      return null;
    }

    lastErrorCode = null;
    lastAuthError = null;
    cachedToken = {
      accessToken: data.access_token,
      expiresAtMs: Date.now() + (data.expires_in || 3600) * 1000,
      projectId: account.project_id,
      source,
    };
    return {
      token: cachedToken.accessToken,
      projectId: cachedToken.projectId,
      source,
    };
  } catch (err) {
    lastErrorCode = 'network_error';
    lastAuthError = err instanceof Error ? err.message : 'Unable to authenticate with Firebase.';
    cachedToken = null;
    return null;
  }
}

function getConfiguredBucket(projectId: string | null): string | null {
  const envBucket = (process.env.FIREBASE_STORAGE_BUCKET || '').trim();
  if (envBucket) return envBucket;
  if (resolvedBucketCache) return resolvedBucketCache;
  return projectId ? `${projectId}.firebasestorage.app` : null;
}

export async function getFirebaseHealth(): Promise<FirebaseHealthStatus> {
  const { account, source, envPresentButUnparseable } = loadServiceAccount();
  if (envPresentButUnparseable) {
    return {
      configured: true,
      connected: false,
      projectId: null,
      storageBucket: (process.env.FIREBASE_STORAGE_BUCKET || '').trim() || null,
      credentialSource: 'env',
      errorCode: 'parse_error',
      error:
        'FIREBASE_CREDENTIALS is set in Secrets, but could not be parsed as valid service account JSON. Re-paste the full JSON (or base64-encoded JSON) from Firebase Console.',
    };
  }

  if (!account || source === 'none') {
    return {
      configured: false,
      connected: false,
      projectId: null,
      storageBucket: (process.env.FIREBASE_STORAGE_BUCKET || '').trim() || null,
      credentialSource: 'none',
      errorCode: 'missing',
      error: 'Add FIREBASE_CREDENTIALS in Settings > Secrets to connect Firestore & Storage.',
    };
  }

  const auth = await getAccessToken();
  return {
    configured: true,
    connected: Boolean(auth),
    projectId: account.project_id,
    storageBucket: getConfiguredBucket(account.project_id),
    credentialSource: source,
    errorCode: auth ? null : lastErrorCode,
    error: auth ? null : lastAuthError,
  };
}

// --- Firebase Storage Upload ---

export async function uploadStickerToFirebaseStorage(
  pngBuffer: Buffer,
  contentType = 'image/png'
): Promise<string | null> {
  const auth = await getAccessToken();
  if (!auth) return null;

  const envBucket = (process.env.FIREBASE_STORAGE_BUCKET || '').trim();
  const candidates = envBucket
    ? [envBucket]
    : resolvedBucketCache
      ? [resolvedBucketCache]
      : [`${auth.projectId}.firebasestorage.app`, `${auth.projectId}.appspot.com`];

  const objectName = `stickers/${crypto.randomUUID()}.png`;
  const downloadToken = crypto.randomUUID();

  for (const bucketName of candidates) {
    try {
      const uploadUrl = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucketName)}/o?uploadType=media&name=${encodeURIComponent(objectName)}`;
      const uploadResp = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': contentType,
        },
        body: new Uint8Array(pngBuffer),
      });

      if (!uploadResp.ok) {
        continue;
      }

      resolvedBucketCache = bucketName;

      // Attach a Firebase download token so the URL works even if bucket uses uniform access control
      const metaUrl = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucketName)}/o/${encodeURIComponent(objectName)}`;
      const patchResp = await fetch(metaUrl, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          metadata: { firebaseStorageDownloadTokens: downloadToken },
        }),
      });

      if (patchResp.ok) {
        return `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucketName)}/o/${encodeURIComponent(objectName)}?alt=media&token=${downloadToken}`;
      }

      // Fallback: make object public if legacy ACLs are enabled
      await fetch(`${metaUrl}/acl`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ entity: 'allUsers', role: 'READER' }),
      }).catch(() => {});

      return `https://storage.googleapis.com/${bucketName}/${objectName}`;
    } catch {
      continue;
    }
  }

  return null;
}

// --- Firestore Orders Collection ---

function firestoreDocUrl(projectId: string, collection: string, docId: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
}

export async function createOrderInFirestore(
  order: PersistedOrderRecord
): Promise<{ saved: boolean; duplicate: boolean }> {
  if (!isValidFirestoreDocId(order.orderId)) {
    throw new Error('Invalid order identifier.');
  }
  const auth = await getAccessToken();
  if (!auth) {
    return { saved: false, duplicate: false };
  }

  const url = `${firestoreDocUrl(auth.projectId, 'orders', order.orderId)}?currentDocument.exists=false`;
  const fields = objectToDocFields(order as unknown as Record<string, unknown>, ['createdAt']);

  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  if (resp.status === 409 || resp.status === 400) {
    const errBody = await resp.text().catch(() => '');
    if (errBody.includes('ALREADY_EXISTS') || errBody.includes('FAILED_PRECONDITION')) {
      return { saved: true, duplicate: true };
    }
  }

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => '');
    throw new Error(`Firestore order save failed (${resp.status}): ${errBody.slice(0, 200)}`);
  }

  return { saved: true, duplicate: false };
}

export async function listOrdersFromFirestore(): Promise<PersistedOrderRecord[] | null> {
  const auth = await getAccessToken();
  if (!auth) return null;

  const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(auth.projectId)}/databases/(default)/documents:runQuery`;
  const resp = await fetch(queryUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'orders' }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit: 250,
      },
    }),
  });

  if (!resp.ok) {
    const listUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(auth.projectId)}/databases/(default)/documents/orders?pageSize=250`;
    const listResp = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    if (!listResp.ok) {
      throw new Error(`Failed to fetch Firestore orders (${listResp.status}).`);
    }
    const listJson = (await listResp.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, FirestoreValue> }>;
    };
    return (listJson.documents || [])
      .map((doc) => {
        const obj = docFieldsToObject(doc.fields);
        const docId = doc.name?.split('/').pop() || '';
        return {
          ...obj,
          orderId: String(obj.orderId || docId),
        } as PersistedOrderRecord;
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  const rows = (await resp.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }>;

  const orders: PersistedOrderRecord[] = [];
  for (const row of rows) {
    if (!row.document) continue;
    const obj = docFieldsToObject(row.document.fields);
    const docId = row.document.name?.split('/').pop() || '';
    orders.push({
      ...obj,
      orderId: String(obj.orderId || docId),
    } as PersistedOrderRecord);
  }
  return orders;
}

export async function getOrderFromFirestore(
  orderId: string
): Promise<PersistedOrderRecord | null | undefined> {
  if (!isValidFirestoreDocId(orderId)) return null;
  const auth = await getAccessToken();
  if (!auth) return undefined;

  const resp = await fetch(firestoreDocUrl(auth.projectId, 'orders', orderId), {
    headers: { Authorization: `Bearer ${auth.token}` },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    throw new Error(`Failed to load order (${resp.status}).`);
  }
  const doc = (await resp.json()) as { fields?: Record<string, FirestoreValue> };
  const obj = docFieldsToObject(doc.fields);
  return {
    ...obj,
    orderId: String(obj.orderId || orderId),
  } as PersistedOrderRecord;
}

export async function updateOrderInFirestore(
  orderId: string,
  updates: Record<string, unknown>,
  timestampKeys: string[] = []
): Promise<boolean | null> {
  if (!isValidFirestoreDocId(orderId)) return false;
  const auth = await getAccessToken();
  if (!auth) return null;

  const maskParams = Object.keys(updates)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join('&');
  const url = `${firestoreDocUrl(auth.projectId, 'orders', orderId)}?currentDocument.exists=true&${maskParams}`;
  const fields = objectToDocFields(updates, timestampKeys);

  const resp = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  });

  if (resp.status === 404 || resp.status === 400) {
    const body = await resp.text().catch(() => '');
    if (body.includes('NOT_FOUND')) return false;
  }
  if (!resp.ok) {
    throw new Error(`Failed to update order (${resp.status}).`);
  }
  return true;
}

export async function deleteOrderFromFirestore(orderId: string): Promise<boolean | null> {
  if (!isValidFirestoreDocId(orderId)) return false;
  const auth = await getAccessToken();
  if (!auth) return null;

  const url = `${firestoreDocUrl(auth.projectId, 'orders', orderId)}?currentDocument.exists=true`;
  const resp = await fetch(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${auth.token}` },
  });
  if (resp.status === 404) return false;
  if (!resp.ok) {
    throw new Error(`Failed to delete order (${resp.status}).`);
  }
  return true;
}

// --- Optional Persisted Admin Auth Hash (for first-run claim before ADMIN_SECRET is set) ---

export async function loadClaimedAdminHash(): Promise<AdminAuthHashDoc | null> {
  const auth = await getAccessToken();
  if (!auth) return null;

  try {
    const resp = await fetch(firestoreDocUrl(auth.projectId, '_pawpeel_system', 'admin_auth'), {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    if (!resp.ok) return null;
    const doc = (await resp.json()) as { fields?: Record<string, FirestoreValue> };
    const obj = docFieldsToObject(doc.fields);
    if (typeof obj.salt === 'string' && typeof obj.hash === 'string') {
      return {
        salt: obj.salt,
        hash: obj.hash,
        claimedAt: String(obj.claimedAt || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveClaimedAdminHashOnce(doc: AdminAuthHashDoc): Promise<boolean> {
  const auth = await getAccessToken();
  if (!auth) return false;

  try {
    const url = `${firestoreDocUrl(auth.projectId, '_pawpeel_system', 'admin_auth')}?currentDocument.exists=false`;
    const resp = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: objectToDocFields(doc as unknown as Record<string, unknown>, ['claimedAt']),
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

// --- Persisted Live Payment Test Promo Config (_pawpeel_system/live_test_promo) ---

export interface PersistedLiveTestPromoDoc {
  enabled: boolean;
  code: string;
  targetCents: number;
  autoDisableAfterUse: boolean;
  useCount: number;
  updatedAt: string;
}

export async function loadLiveTestPromoConfig(): Promise<PersistedLiveTestPromoDoc | null> {
  const auth = await getAccessToken();
  if (!auth) return null;

  try {
    const resp = await fetch(
      firestoreDocUrl(auth.projectId, '_pawpeel_system', 'live_test_promo'),
      {
        headers: { Authorization: `Bearer ${auth.token}` },
      }
    );
    if (!resp.ok) return null;
    const doc = (await resp.json()) as { fields?: Record<string, FirestoreValue> };
    const obj = docFieldsToObject(doc.fields);
    if (typeof obj.code === 'string' && obj.code.trim()) {
      return {
        enabled: Boolean(obj.enabled),
        code: obj.code.trim().toUpperCase(),
        targetCents: Math.max(50, Math.round(Number(obj.targetCents) || 50)),
        autoDisableAfterUse: obj.autoDisableAfterUse !== false,
        useCount: Math.max(0, Math.round(Number(obj.useCount) || 0)),
        updatedAt: String(obj.updatedAt || ''),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveLiveTestPromoConfig(
  doc: PersistedLiveTestPromoDoc
): Promise<boolean> {
  const auth = await getAccessToken();
  if (!auth) return false;

  try {
    const url = firestoreDocUrl(auth.projectId, '_pawpeel_system', 'live_test_promo');
    const resp = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: objectToDocFields(doc as unknown as Record<string, unknown>, ['updatedAt']),
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

// --- Firestore Leads Collection (Preview Recovery & Promo Captures) ---

export interface PersistedLeadRecord {
  leadId: string;
  email: string;
  petType: 'dog' | 'cat';
  styleId: string;
  sheets: number;
  promoCode: string;
  artworkUrl?: string | null;
  sourceUrl?: string | null;
  createdAt: string;
}

export async function saveLeadInFirestore(lead: PersistedLeadRecord): Promise<boolean> {
  if (!isValidFirestoreDocId(lead.leadId)) return false;
  const auth = await getAccessToken();
  if (!auth) return false;

  try {
    const url = firestoreDocUrl(auth.projectId, 'leads', lead.leadId);
    const resp = await fetch(url, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: objectToDocFields(lead as unknown as Record<string, unknown>, ['createdAt']),
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

