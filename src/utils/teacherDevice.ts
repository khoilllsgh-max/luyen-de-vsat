const DEVICE_KEY_STORAGE_KEY = 'vsat_teacher_device_key_v1';
const IDB_DB_NAME = 'vsat-teacher-device-auth';
const IDB_STORE_NAME = 'keys';
const IDB_RECORD_KEY = 'primary_teacher_device_key';
const DEVICE_KEY_HEX_PATTERN = /^[a-f0-9]{64}$/;

export function isValidDeviceKeyHex(val: unknown): val is string {
  return typeof val === 'string' && DEVICE_KEY_HEX_PATTERN.test(val.trim().toLowerCase());
}

function generateRandomHexKey(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function openKeyDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
          db.createObjectStore(IDB_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readKeyFromIdb(): Promise<string | null> {
  const db = await openKeyDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const val = typeof req.result === 'string' ? req.result.trim().toLowerCase() : '';
        db.close();
        resolve(isValidDeviceKeyHex(val) ? val : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeKeyToIdb(hexKey: string): Promise<void> {
  const db = await openKeyDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      store.put(hexKey, IDB_RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

function readKeyFromLocalStorage(): string | null {
  try {
    const val = window.localStorage.getItem(DEVICE_KEY_STORAGE_KEY)?.trim().toLowerCase() ?? '';
    return isValidDeviceKeyHex(val) ? val : null;
  } catch {
    return null;
  }
}

function writeKeyToLocalStorage(hexKey: string): void {
  try {
    window.localStorage.setItem(DEVICE_KEY_STORAGE_KEY, hexKey);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Reads the persisted device key from localStorage or IndexedDB without creating a new one.
 */
export async function getExistingLocalDeviceKey(): Promise<string | null> {
  const fromLs = readKeyFromLocalStorage();
  if (fromLs) {
    void writeKeyToIdb(fromLs);
    return fromLs;
  }
  const fromIdb = await readKeyFromIdb();
  if (fromIdb) {
    writeKeyToLocalStorage(fromIdb);
    return fromIdb;
  }
  return null;
}

/**
 * Returns the persistent 256-bit device key for this browser, generating and storing one
 * in both localStorage and IndexedDB if none exists yet.
 */
export async function getOrCreateLocalDeviceKey(): Promise<string> {
  const existing = await getExistingLocalDeviceKey();
  if (existing) return existing;
  const fresh = generateRandomHexKey();
  writeKeyToLocalStorage(fresh);
  await writeKeyToIdb(fresh);
  return fresh;
}

/**
 * Stores a validated 64-hex teacher device key (from a backup file) on this browser.
 */
export async function saveImportedLocalDeviceKey(rawKey: string): Promise<string> {
  const normalized = rawKey.trim().toLowerCase();
  if (!isValidDeviceKeyHex(normalized)) {
    throw new Error('Mã khóa thiết bị không hợp lệ.');
  }
  writeKeyToLocalStorage(normalized);
  await writeKeyToIdb(normalized);
  return normalized;
}

// Pure-TS SHA-256 fallback in case crypto.subtle is unavailable in an insecure context
function sha256FallbackHex(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(utf8);
  padded[utf8.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
      const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H, (word) => word.toString(16).padStart(8, '0')).join('');
}

export async function sha256Hex(value: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const bytes = new TextEncoder().encode(value);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback below
    }
  }
  return sha256FallbackHex(value);
}

export function getCurrentDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Thiết bị trình duyệt';
  const ua = navigator.userAgent || '';

  let browser = 'Trình duyệt';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/CocCoc/i.test(ua)) browser = 'Cốc Cốc';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Máy tính';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/CrOS/i.test(ua)) os = 'ChromeOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} trên ${os}`.slice(0, 120);
}

export function buildTeacherDeviceBackupPayload(deviceKey: string, deviceLabel: string): string {
  return JSON.stringify(
    {
      type: 'vsat-teacher-device-key',
      version: 1,
      deviceKey,
      deviceLabel,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseTeacherDeviceBackupPayload(rawText: string): {
  deviceKey: string;
  deviceLabel?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Tệp khóa không đúng định dạng JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Tệp khóa thiết bị không hợp lệ.');
  }

  const rec = parsed as Record<string, unknown>;
  if (rec.type !== 'vsat-teacher-device-key' || !isValidDeviceKeyHex(rec.deviceKey)) {
    throw new Error('Tệp này không phải là tệp khóa thiết bị giáo viên hợp lệ.');
  }

  return {
    deviceKey: rec.deviceKey.trim().toLowerCase(),
    deviceLabel: typeof rec.deviceLabel === 'string' ? rec.deviceLabel.slice(0, 120) : undefined,
  };
}
