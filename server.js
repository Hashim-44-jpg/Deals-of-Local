require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const Razorpay = require('razorpay');

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '15mb', verify: (req, res, buffer) => { req.rawBody = Buffer.from(buffer); } }));

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'citydeals.json');
const configuredMinimumPurchase = Number(process.env.MINIMUM_DISCOUNT_PURCHASE);
// The platform's minimum is ₹100. Hosting configuration may raise it, never lower it.
const MINIMUM_DISCOUNT_PURCHASE = Number.isFinite(configuredMinimumPurchase)
  ? Math.max(100, configuredMinimumPurchase)
  : 100;
fs.mkdirSync(DATA_DIR, { recursive: true });

function readDb() {
  try {
    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return { users: Array.isArray(data.users) ? data.users : [], pending: Array.isArray(data.pending) ? data.pending : [], subscriptions: Array.isArray(data.subscriptions) ? data.subscriptions : [], shops: Array.isArray(data.shops) ? data.shops : [], pendingSocialOwners: Array.isArray(data.pendingSocialOwners) ? data.pendingSocialOwners : [], pendingSocialCustomers: Array.isArray(data.pendingSocialCustomers) ? data.pendingSocialCustomers : [], verifications: Array.isArray(data.verifications) ? data.verifications : [], redemptions: Array.isArray(data.redemptions) ? data.redemptions : [] };
  } catch {
    return { users: [], pending: [], subscriptions: [], shops: [], pendingSocialOwners: [], pendingSocialCustomers: [], verifications: [], redemptions: [] };
  }
}
function writeDb(db) {
  const temp = DB_FILE + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(temp, DB_FILE);
}
function cleanString(value, max = 120) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function otpHash(code, id, channel) {
  const pepper = process.env.OTP_PEPPER || process.env.ADMIN_SESSION_SECRET || 'CHANGE_THIS_BEFORE_USE';
  return crypto.createHmac('sha256', pepper).update(`${id}:${channel}:${code}`).digest('hex');
}
function indiaDate(timestamp) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(timestamp));
}
async function sendEmailOtp(email, code) {
  // Gmail's free SMTP service works with a Google App Password (2-Step Verification required).
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 587);
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const from = process.env.SMTP_FROM || `Deals of Local <${user}>`;
  if (!user || !pass) {
    if (process.env.OTP_DEV_MODE === 'true' && process.env.NODE_ENV !== 'production') return { development: true };
    throw new Error('Gmail SMTP is not configured. Set SMTP_USER and SMTP_PASS in the backend .env file.');
  }
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000
  });
  try {
    await transporter.sendMail({
      from,
      to: email,
      subject: 'Your Deals of Local email verification code',
      text: `Your Deals of Local verification code is ${code}. This code is valid for 2 minutes only. Do not share this code with anyone.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto"><h2>Deals of Local</h2><p>Use this code to verify your email address:</p><p style="font-size:30px;font-weight:700;letter-spacing:8px">${code}</p><p>This code expires in <strong>2 minutes</strong>.</p><p>If you did not request this code, you can ignore this email.</p></div>`
    });
  } finally {
    transporter.close();
  }
}
function makeReferralCode() {
  return 'DOL-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}
function makeCustomerId(db) {
  let id;
  do { id = 'DOL-C' + crypto.randomInt(10000, 999999).toString(); }
  while (db.users.some(u => u.customerId === id));
  return id;
}
function makeUniqueReferralCode(db) {
  let code;
  do { code = 'DOLC-' + crypto.randomBytes(4).toString('hex').toUpperCase(); }
  while (db.users.some(u => u.referralCode === code));
  return code;
}
function ensureCustomerIdentity(db, user) {
  if (user.role !== 'customer') return;
  if (!user.customerId) user.customerId = makeCustomerId(db);
  if (!user.referralCode) user.referralCode = makeUniqueReferralCode(db);
  if (!user.registrationType) user.registrationType = 'direct';
  if (!Number.isFinite(user.initialDiscount)) user.initialDiscount = user.registrationType === 'referred' ? 2.5 : 2;
  if (!Number.isFinite(user.additionalDiscount)) user.additionalDiscount = 0;
  if (typeof user.referralRewardUnlocked !== 'boolean') user.referralRewardUnlocked = false;
}
function customerReferralProgress(db, customer) {
  ensureCustomerIdentity(db, customer);
  // A customer who originally joined with another customer's referral code
  // qualifies for their additional reward after 3 verified customer signups.
  // Direct customers retain the existing 5-referral requirement.
  const referrals = db.users.filter(u =>
    u.role === 'customer' &&
    u.id !== customer.id &&
    u.referredBy === customer.id &&
    u.emailVerified === true
  );
  const count = referrals.length;
  const target = customer.registrationType === 'referred' ? 3 : 5;
  const reward = customer.registrationType === 'referred' ? 2.5 : 1;
  const unlocked = customer.referralRewardUnlocked === true || count >= target;
  if (unlocked) {
    customer.referralRewardUnlocked = true;
    customer.additionalDiscount = reward;
  }
  return {
    customerId: customer.customerId, referralCode: customer.referralCode,
    registrationType: customer.registrationType === 'referred' ? 'Referred Customer' : 'Direct Customer',
    initialDiscount: customer.initialDiscount, successfulReferrals: count, target,
    additionalDiscount: unlocked ? reward : 0, currentDiscount: customer.initialDiscount + (unlocked ? reward : 0),
    rewardUnlocked: unlocked, referralsRemaining: Math.max(0, target-count)
  };
}
function customerDailyUsage(db, customerId) {
  const today = indiaDate(Date.now());
  return db.redemptions.filter(r => r.customerId === customerId && r.istDate === today);
}
function parseRupees(value) {
  const n = Number(String(value || '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

function getSessionSecret() {
  const configured = process.env.OWNER_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET || process.env.OTP_PEPPER || '';
  if (configured.length >= 32) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Set OWNER_SESSION_SECRET, ADMIN_SESSION_SECRET, or OTP_PEPPER to at least 32 characters for sign-in sessions.');
  }
  return crypto.createHash('sha256').update(configured || 'citydeals-local-dev-session-secret').digest('hex');
}
function createOwnerToken(userId) {
  const secret = getSessionSecret();
  const payload = Buffer.from(JSON.stringify({ userId, exp: Date.now() + 30 * 24 * 60 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
function isAccountVerifiedForPlatform(user) {
  // Email verification is the only platform account verification requirement.
  return user?.emailVerified === true;
}

function getSessionUser(req, role) {
  const cookieName = role === 'owner' ? 'dol_owner' : 'dol_customer';
  const cookie = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(`${cookieName}=`));
  if (!cookie) return null;
  try {
    const [payload, signature] = cookie.slice(cookieName.length + 1).split('.');
    const secret = getSessionSecret();
    if (!payload || !signature) return null;
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    if (!safeEqual(signature, expected)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.userId || !Number.isFinite(data.exp) || data.exp < Date.now()) return null;
    return readDb().users.find(u => u.id === data.userId && u.role === role && isAccountVerifiedForPlatform(u)) || null;
  } catch {
    return null;
  }
}

function requireOwner(req, res, next) {
  const cookie = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith('dol_owner='));
  if (!cookie) return res.status(401).json({ error: 'Shop owner login required.' });
  try {
    const [payload, signature] = cookie.slice('dol_owner='.length).split('.');
    const secret = getSessionSecret();
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    if (!signature || !safeEqual(signature, expected)) throw new Error('Invalid session');
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.userId || data.exp < Date.now()) throw new Error('Expired session');
    const user = readDb().users.find(u => u.id === data.userId && u.role === 'owner' && isAccountVerifiedForPlatform(u));
    if (!user) throw new Error('Owner not found');
    req.owner = user;
    next();
  } catch {
    res.status(401).json({ error: 'Owner session expired. Please sign in again.' });
  }
}
function requireCustomer(req, res, next) {
  const cookie = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith('dol_customer='));
  if (!cookie) return res.status(401).json({ error: 'Customer sign-in required.' });
  try {
    const [payload, signature] = cookie.slice('dol_customer='.length).split('.');
    const secret = getSessionSecret();
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    if (!signature || !safeEqual(signature, expected)) throw new Error('Invalid session');
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.userId || data.exp < Date.now()) throw new Error('Expired session');
    const user = readDb().users.find(u => u.id === data.userId && u.role === 'customer' && isAccountVerifiedForPlatform(u));
    if (!user) throw new Error('Customer not found');
    req.customer = user;
    next();
  } catch {
    res.status(401).json({ error: 'Customer session expired. Please sign in again.' });
  }
}
function requireSignedIn(req, res, next) {
  const ownerCookie = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith('dol_owner='));
  if (ownerCookie) return requireOwner(req, res, next);
  return requireCustomer(req, res, next);
}

function ownerInviteProgress(db, owner) {
  const referred = db.users.filter(u => u.referredBy === owner.id && isAccountVerifiedForPlatform(u));
  const shopOwners = referred.filter(u => u.role === 'owner').length;
  const customers = referred.filter(u => u.role === 'customer').length;
  const storedOwner = db.users.find(u => u.id === owner.id) || owner;
  const usedReferral = storedOwner.usedReferralCode === true || storedOwner.subscriptionReferralApplied === true;
  const ownerTarget = usedReferral ? 3 : 5;
  const customerTarget = usedReferral ? 7 : 10;
  const unlocked = storedOwner.offer2InviteUnlocked === true || (shopOwners >= ownerTarget && customers >= customerTarget);
  if (unlocked) storedOwner.offer2InviteUnlocked = true;
  return { shopOwners, customers, ownerTarget, customerTarget, unlocked, referralCode: owner.referralCode || null, usedReferralCode: usedReferral };
}
function createAdminToken() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('ADMIN_SESSION_SECRET must be at least 32 characters.');
  const payload = Buffer.from(JSON.stringify({ admin: true, exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
function requireAdmin(req, res, next) {
  const token = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith('cd_admin='));
  if (!token) return res.status(401).json({ error: 'Admin login required.' });
  try {
    const [payload, signature] = token.slice('cd_admin='.length).split('.');
    const expected = crypto.createHmac('sha256', process.env.ADMIN_SESSION_SECRET || '').update(payload).digest('base64url');
    if (!signature || !safeEqual(signature, expected)) throw new Error('Invalid session');
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.admin !== true || data.exp < Date.now()) throw new Error('Expired session');
    next();
  } catch {
    res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
  }
}

const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  ? new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET })
  : null;
const pendingSubscriptions = new Map();
const registrationStarts = new Map();


// Legacy direct registration is disabled so non-Google accounts cannot bypass email OTP.
app.post('/api/auth/direct', (req, res) => {
  res.status(410).json({ error: 'Please use email verification to create or access your account.' });
});

// Persist profile avatar changes
app.post('/api/user/avatar', requireSignedIn, (req, res) => {
  const avatar = typeof req.body?.avatar === 'string' && req.body.avatar.length <= 3_000_000
    ? req.body.avatar
    : '';
  if (!avatar) return res.status(400).json({ error: 'Valid profile image is required.' });
  const db = readDb();
  const currentUser = req.owner || req.customer;
  const user = db.users.find(u => u.id === currentUser.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  user.avatar = avatar;
  writeDb(db);
  res.json({ ok: true, avatar: user.avatar });
});

// Social sign-in configuration is public only for provider application IDs.
// Provider secrets remain on the server and are never sent to the browser.
app.post('/api/auth/logout', (req, res) => {
  res.setHeader('Set-Cookie', [
    'dol_owner=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0',
    'dol_customer=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
  ]);
  res.json({ ok: true });
});

app.get('/api/auth/config', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || ''
  });
});

async function verifyGoogleAccessToken(accessToken) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error('Google sign-in is not configured on the server.');

  const tokenInfoUrl = new URL('https://oauth2.googleapis.com/tokeninfo');
  tokenInfoUrl.searchParams.set('access_token', accessToken);
  const tokenInfoResponse = await fetch(tokenInfoUrl);
  if (!tokenInfoResponse.ok) throw new Error('Google login token is invalid or expired.');
  const tokenInfo = await tokenInfoResponse.json();

  // Google may return the email permission as either the short scope name or
  // its canonical URL. Access-token metadata can identify the client in aud,
  // azp, or issued_to depending on the token response format.
  const grantedScopes = String(tokenInfo.scope || '').split(/\s+/).filter(Boolean);
  const hasEmailScope = grantedScopes.some(scope =>
    scope === 'email' || scope === 'https://www.googleapis.com/auth/userinfo.email'
  );
  const clientIdentifiers = [tokenInfo.aud, tokenInfo.azp, tokenInfo.issued_to]
    .filter(value => typeof value === 'string');
  if (!clientIdentifiers.includes(clientId) || !hasEmailScope) {
    throw new Error('Google login token was not issued for this application or does not include email permission.');
  }
  if (tokenInfo.expires_in !== undefined && Number(tokenInfo.expires_in) <= 0) {
    throw new Error('Google login token has expired. Please try again.');
  }

  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!response.ok) throw new Error('Google could not verify this account. Please try again.');
  const profile = await response.json();
  if (!profile.sub || !profile.email || profile.email_verified !== true) {
    throw new Error('Google account must have a verified email address.');
  }
  return {
    provider: 'google',
    providerId: String(profile.sub),
    name: cleanString(profile.name || profile.given_name || 'Google user', 80),
    email: cleanString(profile.email, 160).toLowerCase(),
    avatar: typeof profile.picture === 'string' ? profile.picture.slice(0, 1000) : ''
  };
}



// Google sign-in: Google's verified email is the identity check.
// Google signup/login does not collect a mobile number or send an SMS OTP.
async function completeGoogleSignIn(req, res, role, loginOnly = false) {
  try {
    const accessToken = cleanString(req.body?.accessToken, 5000);
    const referralCode = cleanString(req.body?.referralCode, 40).toUpperCase();

    if (!accessToken) {
      return res.status(400).json({ error: 'A valid Google sign-in token is required.' });
    }

    const identity = await verifyGoogleAccessToken(accessToken);
    const db = readDb();

    const byEmail = db.users.find(u =>
      String(u.email || '').toLowerCase() === identity.email
    );
    const byGoogleId = db.users.find(u =>
      u.provider === 'google' && u.providerId === identity.providerId
    );
    if (byEmail && byGoogleId && byEmail.id !== byGoogleId.id) {
      return res.status(409).json({ error: 'This Google account is linked to conflicting CityDeals records. Please contact support.' });
    }
    const existing = byEmail || byGoogleId;
    if (loginOnly && !existing) return res.status(404).json({ error: 'No account was found for this Google email. Please choose Sign Up first.' });

    let user;
    if (existing) {
      // Never silently convert a password/other-provider account or switch roles.
      if (
        existing.role !== role ||
        existing.provider !== 'google' ||
        existing.providerId !== identity.providerId ||
        String(existing.email || '').toLowerCase() !== identity.email
      ) {
        return res.status(409).json({
          error: 'This Google email is already linked to a different account type or sign-in method. Please use the original sign-in method.'
        });
      }

      existing.emailVerified = true;
      existing.name = identity.name || existing.name;
      existing.avatar = identity.avatar || existing.avatar || '';
      user = existing;
    } else {
      let referredBy = null;
      let referredCustomer = false;
      let referralCodeUsed = null;
      if (referralCode) {
        const customerReferrer = role === 'customer'
          ? db.users.find(u => u.role === 'customer' && u.referralCode === referralCode && isAccountVerifiedForPlatform(u))
          : null;
        const ownerReferrer = db.users.find(u =>
          u.role === 'owner' &&
          u.referralCode === referralCode &&
          isAccountVerifiedForPlatform(u)
        );
        const referrer = customerReferrer || ownerReferrer;
        if (!referrer) {
          return res.status(400).json({ error: 'That referral code is invalid.' });
        }
        referredBy = referrer.id;
        referredCustomer = role === 'customer' && referrer.role === 'customer';
        referralCodeUsed = referralCode;
      }

      user = {
        id: crypto.randomUUID(),
        name: identity.name,
        email: identity.email,
        phone: '',
        location: '',
        role,
        provider: 'google',
        providerId: identity.providerId,
        avatar: identity.avatar || '',
        emailVerified: true,
        phoneVerified: false,
        referredBy,
        usedReferralCode: Boolean(referralCode),
        referralCodeUsed,
        registrationType: role === 'customer' ? (referredCustomer ? 'referred' : 'direct') : undefined,
        referralCode: role === 'owner' ? makeReferralCode() : null,
        subscriptionStatus: role === 'owner' ? 'locked' : null,
        createdAt: Date.now(),
        status: 'active'
      };

      if (role === 'owner') {
        while (db.users.some(u => u.referralCode === user.referralCode)) {
          user.referralCode = makeReferralCode();
        }
      } else {
        user.initialDiscount = user.registrationType === 'referred' ? 2.5 : 2;
        user.additionalDiscount = 0;
        user.referralRewardUnlocked = false;
        ensureCustomerIdentity(db, user);
      }

      db.users.push(user);
    }

    // Ensure every customer account (including older Google accounts) has its
    // own referral code and customer reward fields.
    if (role === 'customer') ensureCustomerIdentity(db, user);

    // Validate session configuration before persisting a newly created account.
    // This prevents a half-created account when the signing secret is missing.
    const token = createOwnerToken(user.id);
    writeDb(db);

    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const secureCookie = isHttps ? '; Secure' : '';
    const activeCookie = `${role === 'owner' ? 'dol_owner' : 'dol_customer'}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${secureCookie}`;
    const clearedCookie = `${role === 'owner' ? 'dol_customer' : 'dol_owner'}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureCookie}`;
    res.setHeader('Set-Cookie', [activeCookie, clearedCookie]);

    return res.json({
      verified: true,
      existing: Boolean(existing),
      role,
      referralCode: user.referralCode || null,
      user: {
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        provider: 'Google',
        avatar: user.avatar || ''
      }
    });
  } catch (error) {
    console.error('Google sign-in error:', error.message);
    return res.status(401).json({
      error: error.message || 'Google account verification failed.'
    });
  }
}

// Google sign-in is temporarily disabled until it is wired into the same
// mandatory email-OTP verification flow. These legacy routes must never
// create a session or mark an account verified on their own.
const rejectSocialSignInWithoutOtp = (req, res) => res.status(410).json({
  error: 'Google sign-in is temporarily unavailable. Use email verification to continue.'
});
app.post('/api/auth/google/login', (req, res) => {
  const role = req.body?.role === 'owner' ? 'owner' : 'customer';
  return completeGoogleSignIn(req, res, role, true);
});
app.post('/api/auth/social', rejectSocialSignInWithoutOtp);
app.post('/api/auth/social/customer/start', rejectSocialSignInWithoutOtp);
app.post('/api/auth/social/owner/start', rejectSocialSignInWithoutOtp);

// Restore the correct account role after a page refresh or returning visit.
app.get('/api/auth/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const owner = getSessionUser(req, 'owner');
  if (owner) {
    return res.json({ authenticated: true, role: 'owner', user: {
      name: owner.name, email: owner.email, location: owner.location || '', avatar: owner.avatar || '',
      referralCode: owner.referralCode || null
    }});
  }
  const customer = getSessionUser(req, 'customer');
  if (customer) {
    return res.json({ authenticated: true, role: 'customer', user: {
      name: customer.name, email: customer.email, location: customer.location || '', avatar: customer.avatar || '', customerId: customer.customerId || null, referralCode: customer.referralCode || null
    }});
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ authenticated: false });
});

// Old browser versions may still call these endpoints. They no longer accept OTPs.
app.post('/api/auth/social/customer/verify', (req, res) => {
  res.status(410).json({ error: 'Google email verification is complete at sign-in. Please refresh the page and sign in again.' });
});
app.post('/api/auth/social/owner/verify', (req, res) => {
  res.status(410).json({ error: 'Google email verification is complete at sign-in. Please refresh the page and sign in again.' });
});

app.post('/api/owner/referral/apply', requireOwner, (req, res) => {
  const code = cleanString(req.body?.referralCode, 40).toUpperCase();
  if (!code) return res.status(400).json({ valid: false, error: 'Enter a referral code.' });
  const db = readDb();
  const referrer = db.users.find(u => u.role === 'owner' && u.referralCode === code && u.id !== req.owner.id && isAccountVerifiedForPlatform(u));
  if (!referrer) return res.status(404).json({ valid: false, error: 'That referral code is invalid.' });
  const owner = db.users.find(u => u.id === req.owner.id);
  owner.subscriptionReferralApplied = true;
  owner.subscriptionReferralCode = code;
  writeDb(db);
  res.json({ valid: true, offer1Price: 1049, ownerTarget: 3, customerTarget: 7 });
});

// Existing-account login uses a fresh email OTP and the same signed session as registration.
app.post('/api/auth/login/start', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const role = req.body?.role === 'owner' ? 'owner' : 'customer';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (!process.env.OTP_PEPPER || process.env.OTP_PEPPER.length < 32) return res.status(503).json({ error: 'OTP_PEPPER must be configured with a random secret of at least 32 characters.' });
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const nowForLimit = Date.now();
    const recentStarts = (registrationStarts.get(ip) || []).filter(t => t > nowForLimit - 15 * 60 * 1000);
    if (recentStarts.length >= 5) return res.status(429).json({ error: 'Too many login attempts. Please try again later.' });
    recentStarts.push(nowForLimit);
    registrationStarts.set(ip, recentStarts);
    res.setHeader('Set-Cookie', [
      'dol_owner=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      'dol_customer=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'
    ]);
    const db = readDb();
    const user = db.users.find(u => String(u.email || '').toLowerCase() === email && u.role === role && u.emailVerified === true);
    if (!user) return res.status(404).json({ error: `No verified ${role === 'owner' ? 'Shop Owner' : 'Customer'} account was found for this email. Please sign up first.` });
    const now = Date.now();
    const id = crypto.randomUUID();
    const code = String(crypto.randomInt(100000, 1000000));
    db.pending = db.pending.filter(p => p.createdAt > now - 30 * 60 * 1000 && !(String(p.email || '').toLowerCase() === email && p.role === role));
    db.pending.push({ id, name: user.name, email, phone: user.phone || '', location: user.location || '', role, existingUserId: user.id, purpose: 'login', createdAt: now, expiresAt: now + 2 * 60 * 1000, emailHash: otpHash(code, id, 'email'), emailVerified: false, emailAttempts: 0 });
    writeDb(db);
    await sendEmailOtp(email, code);
    const response = { registrationId: id, expiresInSeconds: 120 };
    if (process.env.OTP_DEV_MODE === 'true' && process.env.NODE_ENV !== 'production') response.devCode = code;
    res.status(201).json(response);
  } catch (error) {
    console.error('Login OTP error:', error.message);
    res.status(503).json({ error: error.message || 'Could not send login OTP.' });
  }
});

// Registration: email OTP is required for both customers and shop owners.
app.post('/api/auth/register/start', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    // A new email signup must not inherit an older signed-in account.
    res.setHeader('Set-Cookie', [
      'dol_owner=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
      'dol_customer=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'
    ]);
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const nowForLimit = Date.now();
    const recentStarts = (registrationStarts.get(ip) || []).filter(t => t > nowForLimit - 15 * 60 * 1000);
    if (recentStarts.length >= 5) return res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
    recentStarts.push(nowForLimit);
    registrationStarts.set(ip, recentStarts);
    if (!process.env.OTP_PEPPER || process.env.OTP_PEPPER.length < 32) {
      return res.status(503).json({ error: 'OTP_PEPPER must be configured with a random secret of at least 32 characters.' });
    }
    const name = cleanString(req.body?.name, 80);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const location = cleanString(req.body?.location, 120);
    const role = req.body?.role === 'owner' ? 'owner' : 'customer';
    const referralCode = cleanString(req.body?.referralCode, 40).toUpperCase();
    if (!name || name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid name and email address.' });
    }
    const db = readDb();
    const existingUser = db.users.find(u => String(u.email || '').toLowerCase() === email);
    if (existingUser && existingUser.role !== role) {
      return res.status(409).json({ error: `This email is already registered as a ${existingUser.role === 'owner' ? 'Shop Owner' : 'Customer'}. Select that account type.` });
    }
    let referredBy = existingUser?.referredBy || null;
    let referralCategory = existingUser?.registrationType || null;
    let referralCodeUsed = existingUser?.referralCodeUsed || null;
    if (referralCode && !existingUser) {
      const customerReferrer = role === 'customer'
        ? db.users.find(u => u.role === 'customer' && u.referralCode === referralCode && String(u.email || '').toLowerCase() !== email && isAccountVerifiedForPlatform(u))
        : null;
      const ownerReferrer = db.users.find(u => u.role === 'owner' && u.referralCode === referralCode && String(u.email || '').toLowerCase() !== email && isAccountVerifiedForPlatform(u));
      const referrer = customerReferrer || ownerReferrer;
      if (!referrer) return res.status(400).json({ error: 'That referral code is invalid.' });
      referredBy = referrer.id;
      referralCodeUsed = referralCode;
      referralCategory = role === 'customer' && referrer.role === 'customer' ? 'referred' : (role === 'customer' ? 'direct' : null);
    } else if (role === 'customer' && !existingUser) {
      referralCategory = 'direct';
    }
    const now = Date.now();
    const id = crypto.randomUUID();
    const emailCode = String(crypto.randomInt(100000, 1000000));
    db.pending = db.pending.filter(p => p.createdAt > now - 30 * 60 * 1000 && !(String(p.email || '').toLowerCase() === email && p.role === role));
    db.pending.push({
      id, name, email, phone: '', location, role, existingUserId: existingUser?.id || null,
      referredBy, usedReferralCode: existingUser ? existingUser.usedReferralCode === true : Boolean(referralCode), registrationType: referralCategory, referralCodeUsed, createdAt: now,
      expiresAt: now + 2 * 60 * 1000,
      emailHash: otpHash(emailCode, id, 'email'),
      emailVerified: false, emailAttempts: 0
    });
    writeDb(db);
    try {
      await sendEmailOtp(email, emailCode);
    } catch (mailError) {
      const latestDb = readDb();
      latestDb.pending = latestDb.pending.filter(item => item.id !== id);
      writeDb(latestDb);
      throw mailError;
    }
    const response = { registrationId: id, expiresInSeconds: 120 };
    if (process.env.OTP_DEV_MODE === 'true' && process.env.NODE_ENV !== 'production') response.devCode = emailCode;
    res.status(201).json(response);
  } catch (error) {
    console.error('Registration start error:', error.message);
    res.status(503).json({ error: error.message || 'Could not send the email verification code. Check SMTP configuration.' });
  }
});

app.post('/api/auth/register/verify', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const id = cleanString(req.body?.registrationId, 80);
  const code = cleanString(req.body?.code, 6);
  if (!id || !/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the six-digit email verification code.' });
  const db = readDb();
  const pending = db.pending.find(p => p.id === id);
  if (!pending) return res.status(404).json({ error: 'Registration expired. Start again.' });
  if (pending.expiresAt <= Date.now()) {
    db.pending = db.pending.filter(p => p.id !== id); writeDb(db);
    return res.status(410).json({ error: 'Code expired. Start registration again.' });
  }
  if (pending.emailAttempts >= 5) return res.status(429).json({ error: 'Too many incorrect attempts. Start registration again.' });
  pending.emailAttempts += 1;
  if (!safeEqual(otpHash(code, id, 'email'), pending.emailHash)) {
    writeDb(db);
    return res.status(400).json({ error: 'Incorrect email verification code.' });
  }
  let newUser = pending.existingUserId
    ? db.users.find(u => u.id === pending.existingUserId && u.role === pending.role)
    : null;
  if (!newUser && db.users.some(u => String(u.email || '').toLowerCase() === pending.email)) {
    db.pending = db.pending.filter(p => p.id !== id); writeDb(db);
    return res.status(409).json({ error: 'This email is already registered. Please start again.' });
  }
  if (newUser) {
    newUser.emailVerified = true;
    newUser.name = pending.name || newUser.name;
    if (pending.location) newUser.location = pending.location;
  } else {
    newUser = {
      id: crypto.randomUUID(), name: pending.name, email: pending.email, phone: '',
      location: pending.location, role: pending.role, provider: 'direct',
      emailVerified: true, phoneVerified: false,
      referredBy: pending.referredBy || null, usedReferralCode: pending.usedReferralCode === true, referralCodeUsed: pending.referralCodeUsed || null,
      registrationType: pending.role === 'customer' ? (pending.registrationType || (pending.referredBy ? 'referred' : 'direct')) : undefined,
      referralCode: pending.role === 'owner' ? makeReferralCode() : null,
      subscriptionStatus: pending.role === 'owner' ? 'locked' : null,
      createdAt: Date.now(), status: 'active'
    };
    if (newUser.role === 'owner') {
      while (db.users.some(u => u.referralCode === newUser.referralCode)) newUser.referralCode = makeReferralCode();
    } else {
      newUser.registrationType = pending.registrationType || (pending.referredBy ? 'referred' : 'direct');
      newUser.initialDiscount = newUser.registrationType === 'referred' ? 2.5 : 2;
      newUser.additionalDiscount = 0;
      newUser.referralRewardUnlocked = false;
      ensureCustomerIdentity(db, newUser);
    }
  }
  // Validate session configuration before saving the account.
  const token = createOwnerToken(newUser.id);
  if (!pending.existingUserId) db.users.push(newUser);
  db.pending = db.pending.filter(p => p.id !== id);
  writeDb(db);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const secureCookie = isHttps ? '; Secure' : '';
  const cookieName = newUser.role === 'owner' ? 'dol_owner' : 'dol_customer';
  const otherCookieName = newUser.role === 'owner' ? 'dol_customer' : 'dol_owner';
  res.setHeader('Set-Cookie', [
    `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secureCookie}`,
    `${otherCookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureCookie}`
  ]);
  return res.json({
    verified: true, complete: true, existing: Boolean(pending.existingUserId), role: newUser.role,
    referralCode: newUser.referralCode || null,
    user: { name: newUser.name, email: newUser.email, location: newUser.location || '', phone: '', provider: 'Email', avatar: '', customerId: newUser.customerId || null, referralCode: newUser.referralCode || null }
  });
});

// Customer referral dashboard and purchase verification.
app.get('/api/customer/me', requireCustomer, (req, res) => {
  const db = readDb();
  const customer = db.users.find(u => u.id === req.customer.id);
  ensureCustomerIdentity(db, customer);
  const progress = customerReferralProgress(db, customer);
  const todayUsage = customerDailyUsage(db, customer.id);
  const pending = (db.verifications || []).filter(v => v.customerId === customer.id && v.status === 'pending' && v.expiresAt > Date.now())
    .map(v => ({ id: v.id, code: v.code, shopName: v.shopName, productName: v.productName, expiresAt: v.expiresAt }));
  writeDb(db);
  res.json({ ...progress, dailyLimit: 3, dailyUsed: new Set(todayUsage.map(r => `${r.shopId}:${r.productId}`)).size,
    dailyRemaining: Math.max(0, 3 - new Set(todayUsage.map(r => `${r.shopId}:${r.productId}`)).size), pendingVerifications: pending });
});

app.get('/api/customer/redemptions', requireCustomer, (req, res) => {
  const db = readDb();
  res.json({ redemptions: db.redemptions.filter(r => r.customerId === req.customer.id).slice(-100).reverse() });
});

app.post('/api/owner/verification/start', requireOwner, (req, res) => {
  const customerId = cleanString(req.body?.customerId, 40).toUpperCase();
  const productId = cleanString(req.body?.productId, 80);
  const db = readDb();
  const shop = db.shops.find(s => s.ownerId === req.owner.id);
  if (!shop) return res.status(404).json({ error: 'Create your Shop Card first.' });
  if (req.owner.subscriptionStatus !== 'active') return res.status(403).json({ error: 'An active subscription is required.' });
  const customer = db.users.find(u => u.role === 'customer' && u.customerId === customerId && u.emailVerified === true);
  if (!customer) return res.status(404).json({ error: 'Customer ID was not found or is not verified.' });
  const product = (shop.products || []).find(p => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Select a product from your own shop.' });
  ensureCustomerIdentity(db, customer);
  const progress = customerReferralProgress(db, customer);
  const productKey = `${shop.id}:${product.id}`;
  const usedToday = new Set(customerDailyUsage(db, customer.id).map(r => `${r.shopId}:${r.productId}`));
  const usedAtThisShopBefore = db.redemptions.some(r => r.customerId === customer.id && `${r.shopId}:${r.productId}` === productKey);
  if (usedAtThisShopBefore) return res.status(409).json({ error: 'This customer has already received a Deals of Local discount for this product at your shop.' });
  if (usedToday.size >= 3) return res.status(403).json({ error: 'This customer has used all 3 daily product discounts.' });
  const price = parseRupees(product.currentPrice);
  if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: 'This product does not have a valid price.' });
  if (price < MINIMUM_DISCOUNT_PURCHASE) return res.status(400).json({ error: `A minimum purchase of ₹${MINIMUM_DISCOUNT_PURCHASE} is required to receive a discount. This product costs ₹${price}.` });
  const code = String(crypto.randomInt(100000, 1000000));
  const now = Date.now();
  db.verifications = db.verifications.filter(v => !(v.customerId === customer.id && v.shopId === shop.id && v.status === 'pending'));
  const verification = {
    id: crypto.randomUUID(), customerId: customer.id, customerCode: customer.customerId,
    shopId: shop.id, shopName: shop.name, ownerId: req.owner.id,
    productId: product.id, productName: product.title, price,
    discountPercent: progress.currentDiscount, code,
    codeHash: otpHash(code, 'redeem', 'purchase'), expiresAt: now + 5 * 60 * 1000,
    attempts: 0, status: 'pending', createdAt: now
  };
  db.verifications.push(verification);
  writeDb(db);
  res.status(201).json({ verificationId: verification.id, customerName: customer.name, customerId: customer.customerId,
    registrationType: progress.registrationType, discountPercent: progress.currentDiscount,
    rewardUnlocked: progress.rewardUnlocked, expiresAt: verification.expiresAt,
    message: 'Ask the customer to open their Deals of Local profile and show the verification code.' });
});

app.post('/api/owner/verification/confirm', requireOwner, (req, res) => {
  const verificationId = cleanString(req.body?.verificationId, 80);
  const code = cleanString(req.body?.code, 6);
  const db = readDb();
  const v = db.verifications.find(x => x.id === verificationId && x.ownerId === req.owner.id && x.status === 'pending');
  if (!v) return res.status(404).json({ error: 'Verification not found or already used.' });
  if (!Number.isFinite(Number(v.price)) || Number(v.price) < MINIMUM_DISCOUNT_PURCHASE) { v.status = 'rejected'; writeDb(db); return res.status(400).json({ error: `A minimum purchase of ₹${MINIMUM_DISCOUNT_PURCHASE} is required to receive a discount.` }); }
  if (v.expiresAt <= Date.now()) { v.status = 'expired'; writeDb(db); return res.status(410).json({ error: 'Verification code expired. Start again.' }); }
  if (v.attempts >= 5) { v.status = 'locked'; writeDb(db); return res.status(429).json({ error: 'Too many incorrect verification attempts. Start a new verification.' }); }
  if (!/^\d{6}$/.test(code) || !safeEqual(otpHash(code, 'redeem', 'purchase'), v.codeHash)) {
    v.attempts = (v.attempts || 0) + 1;
    if (v.attempts >= 5) v.status = 'locked';
    writeDb(db);
    return res.status(400).json({ error: 'Incorrect verification code.' });
  }
  const shop = db.shops.find(s => s.id === v.shopId && s.ownerId === req.owner.id);
  const customer = db.users.find(u => u.id === v.customerId && u.role === 'customer' && u.emailVerified === true);
  if (!shop || !customer) return res.status(403).json({ error: 'Shop or customer is no longer eligible.' });
  const allCustomerRedemptions = db.redemptions.filter(r => r.customerId === customer.id);
  const usedToday = allCustomerRedemptions.filter(r => r.istDate === indiaDate(Date.now()));
  const key = `${v.shopId}:${v.productId}`;
  if (allCustomerRedemptions.some(r => `${r.shopId}:${r.productId}` === key)) return res.status(409).json({ error: 'This product was already discounted for this customer at this shop.' });
  if (new Set(usedToday.map(r => `${r.shopId}:${r.productId}`)).size >= 3) return res.status(403).json({ error: 'Daily limit of 3 discounted products has been reached.' });
  const progress = customerReferralProgress(db, customer);
  const discountAmount = Math.round(v.price * progress.currentDiscount) / 100;
  const finalPrice = Math.max(0, Math.round((v.price - discountAmount) * 100) / 100);
  const redemption = { id: crypto.randomUUID(), customerId: customer.id, customerCode: customer.customerId,
    shopId: shop.id, shopName: shop.name, ownerId: req.owner.id, productId: v.productId,
    productName: v.productName, originalPrice: v.price, discountPercent: progress.currentDiscount,
    discountAmount: Math.round(discountAmount * 100) / 100, finalPrice, istDate: indiaDate(Date.now()), createdAt: Date.now() };
  db.redemptions.push(redemption);
  v.status = 'completed'; v.completedAt = Date.now(); v.code = null;
  writeDb(db);
  res.json({ ok: true, redemption });
});

app.get('/api/owner/redemptions', requireOwner, (req, res) => {
  const db = readDb();
  const shop = db.shops.find(s => s.ownerId === req.owner.id);
  res.json({ redemptions: shop ? db.redemptions.filter(r => r.shopId === shop.id).slice(-100).reverse() : [] });
});

// Owner referral progress: only fully verified registrations are counted.
app.get('/api/owner/me', requireOwner, (req, res) => {
  res.json({ owner: { id: req.owner.id, name: req.owner.name, referralCode: req.owner.referralCode } });
});
app.get('/api/owner/progress', requireOwner, (req, res) => {
  const db = readDb();
  const progress = ownerInviteProgress(db, req.owner);
  if (progress.unlocked) writeDb(db);
  res.json(progress);
});
app.post('/api/referrals/validate', (req, res) => {
  const code = cleanString(req.body?.referralCode, 40).toUpperCase();
  if (!code) return res.status(400).json({ valid: false, error: 'Enter a referral code.' });
  const role = req.body?.role === 'owner' ? 'owner' : 'customer';
  const referrer = readDb().users.find(u => u.role === role && u.referralCode === code && isAccountVerifiedForPlatform(u));
  if (!referrer) return res.status(404).json({ valid: false, error: 'That referral code is invalid for this account type.' });
  res.json({ valid: true });
});

// Canonical business categories; map older saved values without losing existing shops.
const SHOP_CATEGORIES = new Set([
  'fashion_lifestyle', 'electronics_technology', 'food_beverages',
  'beauty_personal_care', 'home_living', 'automotive_accessories',
  'books_gifts_others', 'other'
]);
function normalizeShopCategory(category) {
  const value = String(category || '').trim().toLowerCase();
  const legacy = { cafe: 'food_beverages', fashion: 'fashion_lifestyle', hardware: 'home_living' };
  if (legacy[value]) return legacy[value];
  return SHOP_CATEGORIES.has(value) ? value : 'other';
}

// Persistent shop, product, offer, rating and chat data.
app.get('/api/shops', (req, res) => {
  const db = readDb();
  res.setHeader('Cache-Control', 'no-store');
  res.json({ shops: db.shops.map(({ chats, ratings, ...shop }) => ({ ...shop, category: normalizeShopCategory(shop.category) })) });
});
app.post('/api/owner/shop', requireOwner, (req, res) => {
  if (req.owner.subscriptionStatus !== 'active') return res.status(403).json({ error: 'An active subscription is required before saving your Shop Card.' });
  const body = req.body || {};
  const name = cleanString(body.name, 100);
  const address = cleanString(body.address, 240);
  const phone = cleanString(body.phone, 10);
  if (!name || !address || !/^\d{10}$/.test(phone)) return res.status(400).json({ error: 'Shop name, address and a valid 10-digit contact number are required.' });
  const db = readDb();
  let shop = db.shops.find(x => x.ownerId === req.owner.id);
  const now = Date.now();
  if (!shop) {
    shop = { id: crypto.randomUUID(), ownerId: req.owner.id, products: [], offers: [], videos: [], chats: {}, ratings: [], rating: 0, ratingCount: 0, createdAt: now };
    db.shops.push(shop);
  }
  Object.assign(shop, {
    name, tagline: cleanString(body.tagline, 300), address,
    location: `${address} | ${cleanString(body.openTime, 20)} - ${cleanString(body.closeTime, 20)}`,
    phone, category: normalizeShopCategory(body.category),
    hasDelivery: body.hasDelivery === true, image: typeof body.image === 'string' ? body.image.slice(0, 5_000_000) : (shop.image || ''),
    updatedAt: now, isOwner: true
  });
  writeDb(db);
  res.json({ shop });
});
app.post('/api/owner/products', requireOwner, (req, res) => {
  if (req.owner.subscriptionStatus !== 'active') return res.status(403).json({ error: 'An active subscription is required before adding products.' });
  const body = req.body || {};
  const title = cleanString(body.title, 120);
  if (!title) return res.status(400).json({ error: 'Product title is required.' });
  const db = readDb();
  const shop = db.shops.find(x => x.ownerId === req.owner.id);
  if (!shop) return res.status(404).json({ error: 'Create your shop card first.' });
  const inviteState = ownerInviteProgress(db, req.owner);
  if (req.owner.subscriptionOfferType === 2 && !inviteState.unlocked && (shop.products || []).length >= 3) return res.status(403).json({ error: 'Offer 2 limit: up to 3 products until invite eligibility is completed.' });
  const images = Array.isArray(body.images) ? body.images.filter(x => typeof x === 'string' && x.length <= 5_000_000).slice(0, 4) : [];
  const product = { id: crypto.randomUUID(), title, currentPrice: cleanString(body.currentPrice, 30), originalPrice: cleanString(body.originalPrice, 30), discount: cleanString(body.discount, 40), description: cleanString(body.description, 1000), images, createdAt: Date.now() };
  shop.products = Array.isArray(shop.products) ? shop.products : [];
  shop.products.push(product);
  writeDb(db);
  res.status(201).json({ product, shop });
});
app.post('/api/owner/videos', requireOwner, (req, res) => {
  if (req.owner.subscriptionStatus !== 'active') return res.status(403).json({ error: 'An active subscription is required.' });
  const video = typeof req.body?.video === 'string' && req.body.video.startsWith('data:video/') && req.body.video.length <= 12_000_000 ? req.body.video : '';
  if (!video) return res.status(400).json({ error: 'Choose a supported video under the upload size limit.' });
  const db = readDb();
  const shop = db.shops.find(x => x.ownerId === req.owner.id);
  if (!shop) return res.status(404).json({ error: 'Create your Shop Card first.' });
  shop.videos = Array.isArray(shop.videos) ? shop.videos : [];
  const progress = ownerInviteProgress(db, req.owner);
  if (req.owner.subscriptionOfferType === 2 && !progress.unlocked && shop.videos.length >= 1) return res.status(403).json({ error: 'Offer 2 limit: one video until invite eligibility is completed.' });
  shop.videos.push(video);
  writeDb(db);
  res.status(201).json({ videos: shop.videos });
});
app.post('/api/owner/offers', requireOwner, (req, res) => {
  if (req.owner.subscriptionStatus !== 'active') return res.status(403).json({ error: 'An active subscription is required before posting offers.' });
  const image = typeof req.body?.image === 'string' ? req.body.image.slice(0, 5_000_000) : '';
  if (!image) return res.status(400).json({ error: 'Offer image is required.' });
  const db = readDb();
  const shop = db.shops.find(x => x.ownerId === req.owner.id);
  if (!shop) return res.status(404).json({ error: 'Create your shop card first.' });
  shop.offers = Array.isArray(shop.offers) ? shop.offers : [];
  const inviteState = ownerInviteProgress(db, req.owner);
  if (req.owner.subscriptionOfferType === 2 && !inviteState.unlocked && shop.offers.length >= 1) return res.status(403).json({ error: 'Offer 2 limit: one offer post until invite eligibility is completed.' });
  shop.offers.push({ id: crypto.randomUUID(), image, createdAt: Date.now() });
  writeDb(db);
  res.status(201).json({ shop });
});
app.get('/api/shops/:shopId/rating/me', requireCustomer, (req, res) => {
  const shop = readDb().shops.find(x => x.id === req.params.shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found.' });
  const ratings = Array.isArray(shop.ratings) ? shop.ratings : [];
  res.json({ hasRated: ratings.some(x => x.userId === req.customer.id) });
});
app.post('/api/shops/:shopId/rating', requireCustomer, (req, res) => {
  const stars = Number(req.body?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.status(400).json({ error: 'Choose a rating from 1 to 5.' });
  const db = readDb();
  const shop = db.shops.find(x => x.id === req.params.shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found.' });
  shop.ratings = Array.isArray(shop.ratings) ? shop.ratings : [];
  if (shop.ratings.some(x => x.userId === req.customer.id)) return res.status(409).json({ error: 'You have already rated this shop.' });
  shop.ratings.push({ userId: req.customer.id, stars, createdAt: Date.now() });
  shop.ratingCount = shop.ratings.length;
  shop.rating = shop.ratings.reduce((sum, x) => sum + x.stars, 0) / shop.ratingCount;
  writeDb(db);
  res.json({ rating: shop.rating, ratingCount: shop.ratingCount });
});
app.get('/api/owner/messages', requireOwner, (req, res) => {
  const db = readDb();
  const shop = db.shops.find(x => x.ownerId === req.owner.id);
  if (!shop) return res.json({ threads: [] });
  const threads = Object.entries(shop.chats || {}).map(([customerId, messages]) => {
    const customer = db.users.find(u => u.id === customerId);
    const list = Array.isArray(messages) ? messages : [];
    return { customerId, customerName: customer?.name || list[0]?.name || 'Customer', messages: list, lastMessage: list[list.length - 1] || null };
  }).filter(x => x.messages.length).sort((a,b) => (b.lastMessage?.createdAt || 0) - (a.lastMessage?.createdAt || 0));
  res.json({ shopId: shop.id, threads });
});
app.get('/api/shops/:shopId/messages', requireSignedIn, (req, res) => {
  const db = readDb();
  const shop = db.shops.find(x => x.id === req.params.shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found.' });
  if (req.owner && shop.ownerId !== req.owner.id) return res.status(403).json({ error: 'You cannot view another shop’s messages.' });
  const threadId = req.owner ? cleanString(req.query.customerId, 80) : req.customer.id;
  const thread = (shop.chats || {})[threadId] || [];
  res.json({ messages: thread });
});
app.post('/api/shops/:shopId/messages', requireSignedIn, (req, res) => {
  const text = cleanString(req.body?.text, 2000);
  if (!text) return res.status(400).json({ error: 'Message cannot be empty.' });
  const db = readDb();
  const shop = db.shops.find(x => x.id === req.params.shopId);
  if (!shop) return res.status(404).json({ error: 'Shop not found.' });
  shop.chats = shop.chats || {};
  const user = req.owner || req.customer;
  if (req.owner && shop.ownerId !== req.owner.id) return res.status(403).json({ error: 'You cannot reply to another shop’s messages.' });
  const threadId = req.owner ? cleanString(req.body?.customerId, 80) : req.customer.id;
  if (!threadId) return res.status(400).json({ error: 'Message thread is missing.' });
  const thread = shop.chats[threadId] = shop.chats[threadId] || [];
  const sender = req.owner ? 'owner' : 'customer';
  thread.push({ sender, text, userId: user.id, name: user.name, avatar: user.avatar || '', createdAt: Date.now() });
  writeDb(db);
  res.status(201).json({ messages: thread });
});

// Admin authentication and dashboard APIs.
app.post('/api/admin/login', (req, res) => {
  const configured = process.env.ADMIN_PASSWORD || '';
  if (configured.length < 16 || !process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET.length < 32) {
    return res.status(503).json({ error: 'Admin login is not configured. Set a strong ADMIN_PASSWORD and ADMIN_SESSION_SECRET in .env.' });
  }
  const supplied = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!safeEqual(supplied, configured)) return res.status(401).json({ error: 'Incorrect admin password.' });
  const token = createAdminToken();
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', `cd_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${isHttps ? '; Secure' : ''}`);
  res.json({ ok: true });
});
app.post('/api/admin/logout', requireAdmin, (req, res) => {
  res.setHeader('Set-Cookie', 'cd_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const db = readDb();
  const users = db.users;
  const shops = db.shops;
  const subscriptions = db.subscriptions || [];
  const today = indiaDate(Date.now());
  const todayUsers = users.filter(u => indiaDate(u.createdAt) === today);
  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = indiaDate(d);
    last7.push({ date: key, count: users.filter(u => indiaDate(u.createdAt) === key).length });
  }
  res.json({
    totalUsers: users.length,
    today: todayUsers.length,
    customers: users.filter(u => u.role === 'customer').length,
    shopOwners: users.filter(u => u.role === 'owner').length,
    verifiedUsers: users.filter(u => isAccountVerifiedForPlatform(u)).length,
    todayCustomers: todayUsers.filter(u => u.role === 'customer').length,
    todayShopOwners: todayUsers.filter(u => u.role === 'owner').length,
    totalShops: shops.length,
    activeSubscriptions: users.filter(u => u.subscriptionStatus === 'active').length,
    pendingSubscriptions: users.filter(u => ['pending', 'pending_activation'].includes(u.subscriptionStatus)).length,
    last7
  });
});
app.get('/api/admin/referrals', requireAdmin, (req, res) => {
  const db = readDb();
  const customers = db.users.filter(u => u.role === 'customer');
  const progress = customers.map(u => ({ user: u, progress: customerReferralProgress(db, u) }));
  const shopSales = {};
  for (const r of db.redemptions) {
    shopSales[r.shopName] = shopSales[r.shopName] || { purchases: 0, sales: 0, discounts: 0 };
    shopSales[r.shopName].purchases += 1;
    shopSales[r.shopName].sales += r.finalPrice;
    shopSales[r.shopName].discounts += r.discountAmount;
  }
  res.json({
    totalCustomers: customers.length,
    referredCustomers: customers.filter(u => u.registrationType === 'referred').length,
    directCustomers: customers.filter(u => u.registrationType !== 'referred').length,
    successfulReferrals: progress.reduce((n, x) => n + x.progress.successfulReferrals, 0),
    completedReferralRewards: progress.filter(x => x.progress.rewardUnlocked).length,
    eligible5Percent: progress.filter(x => x.progress.currentDiscount === 5).length,
    eligible3Percent: progress.filter(x => x.progress.currentDiscount === 3).length,
    totalRedemptions: db.redemptions.length,
    totalSales: db.redemptions.reduce((n, r) => n + Number(r.finalPrice || 0), 0),
    totalDiscounts: db.redemptions.reduce((n, r) => n + Number(r.discountAmount || 0), 0),
    shopSales,
    customerActivity: progress.map(x => ({
      customerId: x.progress.customerId, name: x.user.name, email: x.user.email,
      registrationType: x.progress.registrationType, referrals: x.progress.successfulReferrals,
      discount: x.progress.currentDiscount, rewardUnlocked: x.progress.rewardUnlocked,
      referredBy: x.user.referredBy || null, referralCodeUsed: x.user.referralCodeUsed || null
    })),
    suspicious: db.users.filter(u => u.role === 'customer' && u.emailVerified !== true).length
  });
});
app.get('/api/admin/redemptions', requireAdmin, (req, res) => {
  const db = readDb();
  res.json({ redemptions: db.redemptions.slice(-500).reverse() });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const users = readDb().users
    .slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 500)
    .map(({ id, name, email, location, role, createdAt, emailVerified, phoneVerified, status, subscriptionStatus }) =>
      ({ id, name, email, location, role, createdAt, emailVerified, phoneVerified, status, subscriptionStatus }));
  res.json({ users });
});
app.get('/api/admin/shops', requireAdmin, (req, res) => {
  const db = readDb();
  const shops = db.shops.slice().sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
    .map(shop => {
      const owner = db.users.find(user => user.id === shop.ownerId);
      return {
        id: shop.id, name: shop.name || 'Unnamed shop', category: normalizeShopCategory(shop.category),
        address: shop.address || '', ownerName: owner?.name || 'Unknown owner',
        ownerEmail: owner?.email || '', rating: Number(shop.rating || 0),
        ratingCount: Number(shop.ratingCount || 0),
        products: Array.isArray(shop.products) ? shop.products.length : 0,
        updatedAt: shop.updatedAt || shop.createdAt || null
      };
    });
  res.json({ shops });
});
app.get('/api/admin/subscriptions', requireAdmin, (req, res) => {
  const db = readDb();
  const subscriptions = (db.subscriptions || []).slice()
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .map(item => {
      const owner = db.users.find(user => user.id === item.ownerId);
      return {
        id: item.id, ownerName: owner?.name || 'Unknown owner',
        ownerEmail: owner?.email || '', offerType: item.offerType || null,
        price: Number(item.price || 0), status: item.status || 'unknown',
        createdAt: item.createdAt || null
      };
    });
  res.json({ subscriptions });
});

app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

// Razorpay subscription endpoints. Invite completion and owner identity are checked server-side.
app.get('/api/config', (req, res) => {
  if (!process.env.RAZORPAY_KEY_ID) return res.status(503).json({ error: 'Payment gateway is not configured.' });
  res.json({ keyId: process.env.RAZORPAY_KEY_ID });
});

app.get('/api/owner/subscription-status', requireOwner, (req, res) => {
  const db = readDb();
  const owner = db.users.find(u => u.id === req.owner.id);
  res.json({ status: owner?.subscriptionStatus || 'locked', cardActive: owner?.subscriptionStatus === 'active', price: owner?.subscriptionPrice || null, offerType: owner?.subscriptionOfferType || null });
});

app.post('/api/subscriptions/create', requireOwner, async (req, res) => {
  try {
    if (!razorpay) return res.status(503).json({ error: 'Payment gateway is not configured on the server.' });
    const offerType = Number(req.body?.offerType);
    if (![1, 2].includes(offerType)) return res.status(400).json({ error: 'Choose a valid subscription offer.' });
    const db = readDb();
    const owner = db.users.find(u => u.id === req.owner.id);
    if (!owner) return res.status(401).json({ error: 'Please sign in again.' });
    if (['active', 'pending_activation'].includes(owner.subscriptionStatus)) {
      return res.status(409).json({ error: 'You already have a subscription in progress or active. Monthly renewal is handled automatically by Razorpay.' });
    }
    const progress = ownerInviteProgress(db, owner);
    const discounted = offerType === 1 && (owner.subscriptionReferralApplied === true || owner.usedReferralCode === true);
    const planId = offerType === 2
      ? process.env.RAZORPAY_PLAN_ID_OFFER2
      : (discounted
          ? (process.env.RAZORPAY_PLAN_ID_OFFER1_DISCOUNT || process.env.RAZORPAY_PLAN_ID_DISCOUNT)
          : (process.env.RAZORPAY_PLAN_ID_OFFER1 || process.env.RAZORPAY_PLAN_ID_STANDARD));
    const price = offerType === 2 ? 49 : (discounted ? 1049 : 1549);
    if (!planId) return res.status(503).json({ error: `Razorpay Plan ID for Offer ${offerType}${discounted ? ' discounted' : ''} is not configured on the server.` });
    const totalCount = Number.parseInt(process.env.RAZORPAY_TOTAL_COUNT || '120', 10);
    if (!Number.isInteger(totalCount) || totalCount < 1) return res.status(500).json({ error: 'Invalid subscription billing-cycle configuration.' });
    const created = await razorpay.subscriptions.create({
      plan_id: planId, total_count: totalCount, quantity: 1, customer_notify: 1,
      notes: { app: 'Deals of Local', owner_id: owner.id, offer_type: String(offerType), monthly_price_inr: String(price), owner_phone: owner.phone, owner_email: owner.email }
    });
    db.subscriptions = db.subscriptions || [];
    db.subscriptions = db.subscriptions.filter(item => item.ownerId !== owner.id || !['created', 'authenticated', 'active'].includes(item.status));
    db.subscriptions.push({ id: created.id, ownerId: owner.id, offerType, price, status: 'created', createdAt: Date.now() });
    owner.subscriptionStatus = 'pending';
    owner.subscriptionOfferType = offerType;
    owner.subscriptionPrice = price;
    owner.razorpaySubscriptionId = created.id;
    writeDb(db);
    res.json({ subscriptionId: created.id, keyId: process.env.RAZORPAY_KEY_ID, price, offerType });
  } catch (error) {
    console.error('Subscription creation failed:', error.message);
    res.status(502).json({ error: 'Unable to create a Razorpay subscription. Please try again.' });
  }
});

app.post('/api/subscriptions/verify', requireOwner, (req, res) => {
  try {
    const { razorpay_payment_id: paymentId, razorpay_subscription_id: subscriptionId, razorpay_signature: signature } = req.body || {};
    const db = readDb();
    const record = (db.subscriptions || []).find(item => item.id === subscriptionId && item.ownerId === req.owner.id);
    if (!record) return res.status(400).json({ verified: false, error: 'Subscription does not belong to this signed-in owner.' });
    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    if (!secret) return res.status(503).json({ verified: false, error: 'Payment verification is not configured.' });
    const expected = crypto.createHmac('sha256', secret).update(`${paymentId}|${subscriptionId}`).digest('hex');
    if (!paymentId || !signature || !safeEqual(expected, signature)) {
      return res.status(400).json({ verified: false, error: 'Payment signature is invalid.' });
    }
    const hasWebhookSecret = Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
    const nextStatus = hasWebhookSecret && record.status !== 'active' ? 'pending_activation' : 'active';
    record.status = nextStatus === 'active' ? 'active' : 'authenticated';
    record.paymentId = paymentId;
    record.verifiedAt = Date.now();
    const owner = db.users.find(u => u.id === req.owner.id);
    if (owner && owner.subscriptionStatus !== 'active') owner.subscriptionStatus = nextStatus;
    writeDb(db);
    res.json({
      verified: true,
      status: nextStatus,
      cardActive: nextStatus === 'active',
      message: nextStatus === 'active'
        ? 'Payment verified! Your subscription is active—create your Shop Card now.'
        : 'Payment authorisation verified. Your shop card activates once Razorpay confirms the subscription.'
    });
  } catch (error) {
    console.error('Payment verification failed:', error.message);
    res.status(500).json({ verified: false, error: 'Could not verify payment.' });
  }
});

// Configure the matching webhook secret in Razorpay Dashboard.
app.post('/api/razorpay/webhook', (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  const supplied = req.headers['x-razorpay-signature'];
  if (!webhookSecret || !supplied || !req.rawBody) return res.status(400).send('Webhook is not configured.');
  const expected = crypto.createHmac('sha256', webhookSecret).update(req.rawBody).digest('hex');
  if (!safeEqual(expected, supplied)) return res.status(400).send('Invalid webhook signature.');

  const event = req.body?.event;
  const subscriptionId = req.body?.payload?.subscription?.entity?.id;
  if (!subscriptionId) return res.json({ received: true });
  const activeEvents = new Set(['subscription.activated', 'subscription.charged', 'subscription.resumed']);
  const inactiveEvents = new Set(['subscription.halted', 'subscription.cancelled', 'subscription.paused', 'subscription.completed']);
  if (!activeEvents.has(event) && !inactiveEvents.has(event)) return res.json({ received: true });

  const db = readDb();
  const record = (db.subscriptions || []).find(item => item.id === subscriptionId);
  if (record) {
    record.status = activeEvents.has(event) ? 'active' : 'inactive';
    record.updatedAt = Date.now();
    const owner = db.users.find(u => u.id === record.ownerId);
    if (owner) owner.subscriptionStatus = record.status;
    writeDb(db);
  }
  res.json({ received: true });
});

app.use(express.static(__dirname, { etag: false, lastModified: false, maxAge: 0, setHeaders: (res, filePath) => {
  if (/\.(html|js|css)$/i.test(filePath)) res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
} }));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`CityDeals running at http://localhost:${port}`));
