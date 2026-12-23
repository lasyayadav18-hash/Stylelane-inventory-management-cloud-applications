import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { db } from '../db.js';
import { config, UPLOADS_DIR } from '../config.js';
import { verifyToken } from '../utils/security.js';

export function buildSafeUser(userId) {
  const user = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.avatar, u.status, u.created_at, u.updated_at, r.name as role
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE u.id = ?
  `).get(userId);
  if (!user) return null;

  const result = { ...user };
  if (user.role === 'vendor') {
    result.vendor = db.prepare(`
      SELECT id, store_name, slug, business_email, phone, gst_number, address, description,
             logo, banner, commission_rate, approval_status, rejection_reason,
             bank_account_last4, bank_ifsc, payout_upi, created_at
      FROM vendors WHERE user_id = ?
    `).get(userId) || null;
  } else if (user.role === 'customer') {
    result.customer = db.prepare(`
      SELECT id, gender, dob, loyalty_points, newsletter_opt_in
      FROM customers WHERE user_id = ?
    `).get(userId) || null;
  } else if (user.role === 'manager') {
    const mgr = db.prepare(`
      SELECT id, department, employee_code, permissions_json
      FROM managers WHERE user_id = ?
    `).get(userId);
    if (mgr) {
      result.manager = {
        ...mgr,
        permissions: (() => {
          try { return JSON.parse(mgr.permissions_json || '{}'); } catch { return {}; }
        })(),
      };
    }
  }
  return result;
}

function extractToken(req) {
  if (req.cookies && req.cookies[config.tokenCookieName]) {
    return req.cookies[config.tokenCookieName];
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function attachUser(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  const payload = verifyToken(token);
  if (!payload || !payload.sub) {
    req.user = null;
    return next();
  }
  const user = buildSafeUser(payload.sub);
  if (!user || user.status === 'inactive') {
    req.user = null;
    return next();
  }
  req.user = user;
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  if (req.user.status === 'inactive') {
    return res.status(403).json({ error: 'Your account has been deactivated. Contact support.' });
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

export function requireVendorRecord(req, res, next) {
  if (!req.user || req.user.role !== 'vendor' || !req.user.vendor) {
    return res.status(403).json({ error: 'Vendor profile required.' });
  }
  next();
}

export function requireApprovedVendor(req, res, next) {
  if (!req.user || req.user.role !== 'vendor' || !req.user.vendor) {
    return res.status(403).json({ error: 'Vendor account required.' });
  }
  if (req.user.vendor.approval_status !== 'approved') {
    return res.status(403).json({
      error: `Your vendor account is currently "${req.user.vendor.approval_status}". Admin approval is required before managing live catalog items.`,
    });
  }
  next();
}

const ALLOWED_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME.get(file.mimetype) || path.extname(file.originalname).toLowerCase() || '.jpg';
    const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, name);
  },
});

export const uploadImages = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 8 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error('Only JPG, PNG, WebP, and GIF images are allowed (max 5MB each).'));
    }
    cb(null, true);
  },
});
