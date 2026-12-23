import express from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { db, logActivity, createNotification } from '../db.js';
import { config } from '../config.js';
import {
  hashPassword,
  verifyPassword,
  signToken,
  generateResetToken,
  hashToken,
  slugify,
} from '../utils/security.js';
import { buildSafeUser, requireAuth } from '../middleware/auth.js';
import { sendPasswordResetEmail } from '../services/email.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again in a few minutes.' },
});

function setAuthCookie(res, token) {
  res.cookie(config.tokenCookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: config.tokenTtlSeconds * 1000,
    path: '/',
  });
}

function redirectForRole(role) {
  switch (role) {
    case 'admin': return '/admin';
    case 'manager': return '/manager';
    case 'vendor': return '/vendor';
    default: return '/';
  }
}

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

router.post('/login', authLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please provide a valid email and password.' });
  }
  const email = parsed.data.email.toLowerCase();
  const row = db.prepare(`
    SELECT u.id, u.name, u.email, u.password_hash, u.status, r.name as role
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE lower(u.email) = ?
  `).get(email);

  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (row.status === 'inactive') {
    return res.status(403).json({ error: 'Your account has been deactivated by an administrator.' });
  }
  if (row.status === 'rejected') {
    return res.status(403).json({ error: 'Your account registration was rejected. Please contact support.' });
  }

  const user = buildSafeUser(row.id);
  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  setAuthCookie(res, token);

  logActivity({ user, action: 'LOGIN', entityType: 'user', entityId: user.id, details: 'Signed in successfully', ip: req.ip });
  return res.json({
    user,
    token,
    redirectTo: redirectForRole(user.role),
  });
});

const registerCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(100),
  phone: z.string().trim().max(30).optional().default(''),
});

router.post('/register', authLimiter, (req, res) => {
  const parsed = registerCustomerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
  }
  const email = parsed.data.email.toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email);
  if (exists) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const role = db.prepare("SELECT id FROM roles WHERE name = 'customer'").get();
  const hash = hashPassword(parsed.data.password);
  const info = db.prepare(`
    INSERT INTO users (role_id, name, email, password_hash, phone, status)
    VALUES (?, ?, ?, ?, ?, 'active')
  `).run(role.id, parsed.data.name, email, hash, parsed.data.phone || '');
  const userId = Number(info.lastInsertRowid);
  db.prepare('INSERT INTO customers (user_id, loyalty_points) VALUES (?, 100)').run(userId);

  const user = buildSafeUser(userId);
  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  setAuthCookie(res, token);

  createNotification({
    userId,
    roleTarget: 'customer',
    type: 'success',
    title: 'Welcome to StyleLane',
    message: 'You received 100 bonus loyalty points! Enjoy 15% off with code WELCOME15.',
    link: '/shop',
  });
  logActivity({ user, action: 'REGISTER_CUSTOMER', entityType: 'user', entityId: userId, details: `New customer registered: ${email}`, ip: req.ip });

  return res.status(201).json({
    user,
    token,
    redirectTo: '/',
    message: 'Account created successfully! Welcome to StyleLane.',
  });
});

const registerVendorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(100),
  phone: z.string().trim().min(6).max(30),
  store_name: z.string().trim().min(2).max(120),
  business_email: z.string().trim().email().optional().or(z.literal('')),
  gst_number: z.string().trim().max(40).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
  payout_upi: z.string().trim().max(100).optional().default(''),
});

router.post('/register-vendor', authLimiter, (req, res) => {
  const parsed = registerVendorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid vendor registration details.' });
  }
  const email = parsed.data.email.toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email);
  if (exists) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  let baseSlug = slugify(parsed.data.store_name) || 'vendor-store';
  let slug = baseSlug;
  let suffix = 1;
  while (db.prepare('SELECT id FROM vendors WHERE slug = ?').get(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const defaultComm = Number(db.prepare("SELECT value FROM settings WHERE key = 'default_commission_rate'").get()?.value || 12);
  const role = db.prepare("SELECT id FROM roles WHERE name = 'vendor'").get();
  const hash = hashPassword(parsed.data.password);

  const info = db.prepare(`
    INSERT INTO users (role_id, name, email, password_hash, phone, status)
    VALUES (?, ?, ?, ?, ?, 'pending')
  `).run(role.id, parsed.data.name, email, hash, parsed.data.phone);
  const userId = Number(info.lastInsertRowid);

  const vInfo = db.prepare(`
    INSERT INTO vendors (
      user_id, store_name, slug, business_email, phone, gst_number, address,
      description, commission_rate, approval_status, payout_upi
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    userId,
    parsed.data.store_name,
    slug,
    parsed.data.business_email || email,
    parsed.data.phone,
    parsed.data.gst_number || '',
    parsed.data.address || '',
    parsed.data.description || '',
    defaultComm,
    parsed.data.payout_upi || ''
  );

  // Notify admins
  const admins = db.prepare("SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin'").all();
  for (const adm of admins) {
    createNotification({
      userId: adm.id,
      roleTarget: 'admin',
      type: 'warning',
      title: 'New Vendor Application',
      message: `${parsed.data.store_name} (${email}) applied to become a StyleLane vendor.`,
      link: '/admin/vendors',
    });
  }

  const user = buildSafeUser(userId);
  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  setAuthCookie(res, token);

  logActivity({
    user,
    action: 'REGISTER_VENDOR',
    entityType: 'vendor',
    entityId: Number(vInfo.lastInsertRowid),
    details: `Vendor submitted registration: ${parsed.data.store_name}`,
    ip: req.ip,
  });

  return res.status(201).json({
    user,
    token,
    redirectTo: '/vendor',
    message: 'Vendor application submitted! Your store is pending Admin approval.',
  });
});

router.post('/logout', (req, res) => {
  if (req.user) {
    logActivity({ user: req.user, action: 'LOGOUT', entityType: 'user', entityId: req.user.id, details: 'Signed out', ip: req.ip });
  }
  res.clearCookie(config.tokenCookieName, { path: '/' });
  return res.json({ message: 'Logged out successfully.' });
});

router.get('/me', (req, res) => {
  if (!req.user) {
    return res.json({ user: null });
  }
  return res.json({ user: req.user, redirectTo: redirectForRole(req.user.role) });
});

router.put('/profile', requireAuth, (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().max(30).optional().default(''),
    avatar: z.string().trim().max(400).optional().default(''),
    gender: z.string().trim().max(20).optional(),
    dob: z.string().trim().max(30).optional(),
    newsletter_opt_in: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
  }

  db.prepare(`
    UPDATE users SET name = ?, phone = ?, avatar = ?, updated_at = datetime('now') WHERE id = ?
  `).run(parsed.data.name, parsed.data.phone || '', parsed.data.avatar || req.user.avatar || '', req.user.id);

  if (req.user.role === 'customer') {
    db.prepare(`
      UPDATE customers
      SET gender = COALESCE(?, gender),
          dob = COALESCE(?, dob),
          newsletter_opt_in = COALESCE(?, newsletter_opt_in)
      WHERE user_id = ?
    `).run(
      parsed.data.gender ?? null,
      parsed.data.dob ?? null,
      parsed.data.newsletter_opt_in !== undefined ? (parsed.data.newsletter_opt_in ? 1 : 0) : null,
      req.user.id
    );
  }

  const updated = buildSafeUser(req.user.id);
  logActivity({ user: updated, action: 'PROFILE_UPDATE', entityType: 'user', entityId: updated.id, details: 'Updated account profile', ip: req.ip });
  return res.json({ user: updated, message: 'Profile updated successfully.' });
});

router.put('/change-password', requireAuth, (req, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(6).max(100),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
  }

  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  const newHash = hashPassword(parsed.data.newPassword);
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(newHash, req.user.id);
  logActivity({ user: req.user, action: 'PASSWORD_CHANGE', entityType: 'user', entityId: req.user.id, details: 'Password updated', ip: req.ip });
  return res.json({ message: 'Password updated successfully.' });
});

router.post('/forgot-password', authLimiter, async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ error: 'Please enter your registered email address.' });
  }
  const user = db.prepare('SELECT id, name, email FROM users WHERE lower(email) = ?').get(email);
  if (!user) {
    return res.json({
      message: 'If an account matches that email, a password reset link has been generated.',
    });
  }
  const rawToken = generateResetToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  db.prepare('UPDATE users SET reset_token_hash = ?, reset_expires_at = ? WHERE id = ?').run(tokenHash, expiresAt, user.id);

  const resetUrl = `/reset-password?token=${rawToken}`;
  const emailResult = await sendPasswordResetEmail({ to: user.email, name: user.name, resetUrl });

  logActivity({ user: { id: user.id, name: user.name, role: 'user' }, action: 'PASSWORD_RESET_REQUESTED', entityType: 'user', entityId: user.id, details: `Reset requested for ${email} (${emailResult.mode})`, ip: req.ip });
  return res.json({
    message: emailResult.sent
      ? 'Password reset email sent! Please check your inbox.'
      : 'Password reset link generated! Configure SMTP in .env for email delivery, or use the demo link below.',
    // Returned in dev/demo mode so users can complete the flow without SMTP
    ...(config.isProd && emailResult.sent ? {} : { resetToken: rawToken, resetUrl }),
  });
});

router.post('/reset-password', authLimiter, (req, res) => {
  const schema = z.object({
    token: z.string().min(10),
    newPassword: z.string().min(6).max(100),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid token or password (minimum 6 characters).' });
  }
  const tokenHash = hashToken(parsed.data.token);
  const user = db.prepare(`
    SELECT id, name, email, reset_expires_at FROM users WHERE reset_token_hash = ?
  `).get(tokenHash);
  if (!user || !user.reset_expires_at || new Date(user.reset_expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Reset token is invalid or has expired.' });
  }
  db.prepare(`
    UPDATE users
    SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL, updated_at = datetime('now')
    WHERE id = ?
  `).run(hashPassword(parsed.data.newPassword), user.id);
  logActivity({ user: { id: user.id, name: user.name, role: 'user' }, action: 'PASSWORD_RESET_COMPLETED', entityType: 'user', entityId: user.id, details: 'Password reset completed', ip: req.ip });
  return res.json({ message: 'Password has been reset successfully. You can now sign in.' });
});

export default router;
