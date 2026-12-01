import crypto from 'node:crypto';

export interface FirebaseJwtClaims {
  aud?: string;
  iss?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean;
  exp?: number;
  iat?: number;
  auth_time?: number;
}

export interface DecodedJwt {
  header: { alg?: string; kid?: string; typ?: string };
  payload: FirebaseJwtClaims;
  signingInput: string;
  signature: Buffer;
}

const MAX_AGE_REGEX = /max-age=(\d+)/i;

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

export function parseJwtToken(token: string): DecodedJwt | null {
  if (typeof token !== 'string' || token.length > 8192) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  try {
    const header = JSON.parse(
      decodeBase64UrlToBuffer(headerB64).toString('utf8'),
    ) as DecodedJwt['header'];
    const payload = JSON.parse(
      decodeBase64UrlToBuffer(payloadB64).toString('utf8'),
    ) as FirebaseJwtClaims;
    const signature = decodeBase64UrlToBuffer(sigB64);

    if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') {
      return null;
    }

    return {
      header,
      payload,
      signingInput: `${headerB64}.${payloadB64}`,
      signature,
    };
  } catch {
    return null;
  }
}

export function validateFirebaseJwtClaims(
  payload: FirebaseJwtClaims,
  projectId: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): { ok: true; uid: string; email: string } | { ok: false; reason: string } {
  if (!projectId) {
    return { ok: false, reason: 'Missing Firebase project configuration.' };
  }
  if (payload.aud !== projectId) {
    return { ok: false, reason: 'Invalid token audience.' };
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    return { ok: false, reason: 'Invalid token issuer.' };
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { ok: false, reason: 'Token expired.' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    return { ok: false, reason: 'Invalid token issued-at time.' };
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return { ok: false, reason: 'Invalid subject UID.' };
  }
  if (payload.email_verified !== true || typeof payload.email !== 'string' || !payload.email) {
    return { ok: false, reason: 'Verified email is required.' };
  }
  return { ok: true, uid: payload.sub, email: payload.email.toLowerCase() };
}

export function verifyRs256Signature(
  signingInput: string,
  signature: Buffer,
  x509CertPem: string,
): boolean {
  try {
    return crypto.verify(
      'RSA-SHA256',
      Buffer.from(signingInput, 'utf8'),
      x509CertPem,
      signature,
    );
  } catch {
    return false;
  }
}

export function isAllowedAudioMime(mimeType: string): boolean {
  const lower = mimeType.toLowerCase().split(';')[0].trim();
  return (
    lower.startsWith('audio/') ||
    lower === 'video/webm' ||
    lower === 'application/ogg'
  );
}

export function isAllowedVideoMime(mimeType: string): boolean {
  const lower = mimeType.toLowerCase().split(';')[0].trim();
  return lower.startsWith('video/');
}

let cachedCerts: Record<string, string> = {};
let certsExpireAtMs = 0;

async function getGoogleFirebaseCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpireAtMs && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase signing certificates.');
  }
  const data = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const match = cacheControl.match(MAX_AGE_REGEX);
  const maxAgeSec = match ? Math.max(60, Number(match[1])) : 3600;
  cachedCerts = data;
  certsExpireAtMs = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

export async function verifyFirebaseIdTokenAndWorkspaceAccess(params: {
  authHeader: string | undefined;
  projectId: string;
  firestoreDatabaseId: string;
}): Promise<
  | { ok: true; uid: string; email: string }
  | { ok: false; status: 401 | 403; error: string }
> {
  const header = params.authHeader || '';
  if (!header.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }
  const token = header.slice('Bearer '.length).trim();
  const decoded = parseJwtToken(token);
  if (!decoded || decoded.header.alg !== 'RS256' || !decoded.header.kid) {
    return { ok: false, status: 401, error: 'Invalid authentication token.' };
  }

  const claimCheck = validateFirebaseJwtClaims(decoded.payload, params.projectId);
  if (!claimCheck.ok) {
    return { ok: false, status: 401, error: claimCheck.reason };
  }

  let certs: Record<string, string>;
  try {
    certs = await getGoogleFirebaseCerts();
  } catch {
    return { ok: false, status: 401, error: 'Unable to verify token signature.' };
  }

  const certPem = certs[decoded.header.kid];
  if (!certPem || !verifyRs256Signature(decoded.signingInput, decoded.signature, certPem)) {
    return { ok: false, status: 401, error: 'Invalid authentication signature.' };
  }

  // Delegate RBAC & active/suspended/expired license enforcement to Firestore rules
  const dbId = encodeURIComponent(params.firestoreDatabaseId || '(default)');
  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(params.projectId)}/databases/${dbId}/documents/workspaces/primary`;
  try {
    const fsResp = await fetch(firestoreUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (fsResp.status === 403 || fsResp.status === 401) {
      return {
        ok: false,
        status: 403,
        error: 'This account is not authorized or the license is suspended.',
      };
    }
    if (!fsResp.ok && fsResp.status !== 404) {
      return {
        ok: false,
        status: 403,
        error: 'Unable to confirm workspace access permissions.',
      };
    }
  } catch {
    return {
      ok: false,
      status: 403,
      error: 'Unable to verify workspace authorization.',
    };
  }

  return { ok: true, uid: claimCheck.uid, email: claimCheck.email };
}
