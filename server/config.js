import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export const DATA_DIR = path.join(__dirname, 'data');
export const UPLOADS_DIR = path.join(__dirname, 'uploads');
export const BACKUPS_DIR = path.join(__dirname, 'backups');
export const DB_PATH = path.join(DATA_DIR, 'stylelane.db');
const SECRET_FILE = path.join(DATA_DIR, '.secret');

for (const dir of [DATA_DIR, UPLOADS_DIR, BACKUPS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function resolveJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 24) {
    return process.env.JWT_SECRET.trim();
  }
  if (fs.existsSync(SECRET_FILE)) {
    const saved = fs.readFileSync(SECRET_FILE, 'utf8').trim();
    if (saved.length >= 32) return saved;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

export const config = {
  rootDir: ROOT_DIR,
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  jwtSecret: resolveJwtSecret(),
  tokenCookieName: 'sl_token',
  tokenTtlSeconds: 60 * 60 * 24 * 7, // 7 days
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  get razorpayEnabled() {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  },
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: (process.env.SMTP_PASS || '').trim(),
  smtpFrom: (process.env.SMTP_FROM || 'StyleLane <concierge@stylelane.com>').trim(),
  get smtpEnabled() {
    return Boolean(this.smtpHost && this.smtpUser && this.smtpPass);
  },
};
