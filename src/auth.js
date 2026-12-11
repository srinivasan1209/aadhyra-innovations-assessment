const crypto = require('crypto');

const COOKIE_NAME = 'aadhyra_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function getAdminEmail() {
  return (process.env.ADMIN_EMAIL || 'aadhyrainnovations@gmail.com').trim().toLowerCase();
}

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || 'Aadhyra@2026';
}

function getSessionSecret() {
  return process.env.SESSION_SECRET || 'aadhyra-dev-fallback-secret-change-in-env';
}

/**
 * Constant-time credential verification using SHA-256 digests.
 */
function verifyAdminCredentials(email, password) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return false;
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail !== getAdminEmail()) {
    return false;
  }
  const inputHash = crypto.createHash('sha256').update(password).digest();
  const expectedHash = crypto.createHash('sha256').update(getAdminPassword()).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function createSessionToken(email) {
  const payload = {
    email,
    exp: Date.now() + SESSION_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || !payload.email || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    if (String(payload.email).toLowerCase() !== getAdminEmail()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  return verifySessionToken(token);
}

function setAdminSessionCookie(res, email) {
  const token = createSessionToken(email);
  const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}`
  );
}

function clearAdminSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
  );
}

function requireAdmin(req, res, next) {
  const admin = getAuthenticatedAdmin(req);
  if (!admin) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  req.admin = admin;
  next();
}

module.exports = {
  getAdminEmail,
  verifyAdminCredentials,
  getAuthenticatedAdmin,
  setAdminSessionCookie,
  clearAdminSessionCookie,
  requireAdmin
};
