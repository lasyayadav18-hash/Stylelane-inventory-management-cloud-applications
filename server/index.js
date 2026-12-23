import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { config, UPLOADS_DIR } from './config.js';
import { initSchema } from './db.js';
import { runMigrations } from './migrations/migrate.js';
import { seedDatabase } from './seed.js';
import { attachUser } from './middleware/auth.js';

import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import customerRoutes from './routes/customer.js';
import vendorRoutes from './routes/vendor.js';
import operationsRoutes from './routes/operations.js';
import adminRoutes from './routes/admin.js';
import reportsRoutes from './routes/reports.js';

// Initialize schema, run pending migrations, and auto-seed on first run
initSchema();
runMigrations({ silent: false });
seedDatabase({ reset: false });

const app = express();

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}));

app.use(cors({
  origin: config.isProd ? config.clientUrl : true,
  credentials: true,
}));

app.use(cookieParser());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Uploaded product images
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));

// Attach authenticated user (if cookie or Bearer token valid)
app.use(attachUser);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'StyleLane API',
    database: 'sqlite',
    razorpayMode: config.razorpayEnabled ? 'live' : 'test',
    smtpMode: config.smtpEnabled ? 'smtp' : 'console_log',
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/ops', operationsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/reports', reportsRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve production Vite build when present
const distDir = path.join(config.rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler (including multer upload errors)
app.use((err, _req, res, _next) => {
  console.error('API Error:', err);
  const status = err.status || (err.name === 'MulterError' ? 400 : 500);
  res.status(status).json({ error: err.message || 'An unexpected server error occurred.' });
});

app.listen(config.port, () => {
  console.log(`StyleLane API server running on http://localhost:${config.port}`);
});
