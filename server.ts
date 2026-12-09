import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  createInitialStoreState,
  DEFAULT_LOGIN_APPEARANCE,
  DEFAULT_LOGIN_BANNER_URL,
} from './src/data/seedData';
import {
  calculateMonthlyQuota,
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
  generateInvoiceNumber,
  getPeriodEffectiveStatus,
  resolveEmployeePlafon,
} from './src/lib/koperasiEngine';
import {
  Employee,
  ItemMaster,
  KoperasiStoreState,
  Order,
  OrderItemSnapshot,
  OrderPeriod,
  OrderStatus,
  PackageProduct,
  PlafonConfig,
} from './src/types/koperasi';
import { sendInvoiceEmail, sendPasswordResetEmail } from './server/emailService';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// In-memory store siap diganti adapter PostgreSQL/Firestore di tahap produksi
let store: KoperasiStoreState = createInitialStoreState();

// ==========================================
// Password Hashing (scrypt + constant-time)
// ==========================================
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plain: string, stored: string): boolean {
  if (!stored.startsWith('scrypt$')) return false;
  const parts = stored.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  const expectedBuf = Buffer.from(hashHex, 'hex');
  const actualBuf = crypto.scryptSync(plain, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function validatePersonalPassword(newPassword: string, nik: string): string | null {
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return 'Kata sandi baru minimal 8 karakter.';
  }
  if (newPassword.length > 128) {
    return 'Kata sandi maksimal 128 karakter.';
  }
  if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return 'Kata sandi harus menggabungkan minimal 1 huruf dan 1 angka.';
  }
  const lower = newPassword.trim().toLowerCase();
  if (lower === nik.trim().toLowerCase() || lower === '123' || lower === '12345678') {
    return 'Kata sandi tidak boleh sama dengan NIK atau kombinasi yang terlalu umum.';
  }
  return null;
}

function validateDefaultInitialPassword(pw: string): string | null {
  if (typeof pw !== 'string' || pw.trim().length < 6) {
    return 'Kata sandi awal default minimal 6 karakter.';
  }
  if (pw.length > 64) {
    return 'Kata sandi awal default maksimal 64 karakter.';
  }
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Kata sandi awal default harus menggabungkan minimal 1 huruf dan 1 angka (contoh: Ucil2026).';
  }
  const lower = pw.trim().toLowerCase();
  if (['123456', '12345678', 'password', 'password1', 'admin123', 'qwerty1'].includes(lower)) {
    return 'Kata sandi awal default terlalu umum. Gunakan kombinasi lain yang lebih unik.';
  }
  return null;
}

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidOptionalEmail(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed === '') return true;
  return trimmed.length <= 160 && EMAIL_FORMAT_REGEX.test(trimmed);
}

// Konfigurasi kata sandi awal default karyawan (hanya dapat diatur Admin, tidak pernah diekspos di /api/state)
let defaultPasswordMode: 'random' | 'custom' = 'random';
let defaultPasswordSecret: string | null = null;
let defaultPasswordUpdatedAt: string | null = null;
let defaultPasswordUpdatedBy: string | null = null;

function getDefaultPasswordMeta() {
  const pendingEmployeesCount = store.employees.filter(
    (e) => e.role === 'karyawan' && e.aktif && e.mustChangePassword
  ).length;
  return {
    mode: defaultPasswordMode,
    length: defaultPasswordSecret ? defaultPasswordSecret.length : 0,
    updatedAt: defaultPasswordUpdatedAt,
    updatedBy: defaultPasswordUpdatedBy,
    pendingEmployeesCount,
  };
}

function resolveInitialEmployeePassword(explicitPassword?: string): {
  plain: string;
  source: 'explicit' | 'default' | 'random';
} {
  if (explicitPassword && explicitPassword.trim()) {
    return { plain: explicitPassword.trim(), source: 'explicit' };
  }
  if (defaultPasswordMode === 'custom' && defaultPasswordSecret) {
    return { plain: defaultPasswordSecret, source: 'default' };
  }
  return { plain: crypto.randomBytes(6).toString('base64url'), source: 'random' };
}

// Hash seluruh kata sandi awal di memori server saat startup
function initializeSecurePasswords() {
  const envAdminPassword = process.env.ADMIN_INITIAL_PASSWORD?.trim();
  for (const emp of store.employees) {
    const initialPlain =
      emp.role === 'admin' && envAdminPassword ? envAdminPassword : emp.password;
    emp.password = hashPassword(initialPlain);
    // Karyawan yang belum punya riwayat order (contoh: 102404) wajib buat sandi pribadi saat login pertama
    if (emp.role === 'admin') {
      emp.mustChangePassword = false;
      emp.passwordUpdatedAt = new Date().toISOString();
    } else {
      const hasExistingOrder = store.orders.some((o) => o.employeeId === emp.id);
      emp.mustChangePassword = !hasExistingOrder;
      emp.passwordUpdatedAt = hasExistingOrder ? new Date().toISOString() : null;
    }
  }
}
initializeSecurePasswords();

// ==========================================
// Session Store, Lockout & Reset Token Store
// ==========================================
interface SessionRecord {
  employeeId: string;
  role: Employee['role'];
  expiresAt: number;
}
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const sessions = new Map<string, SessionRecord>();

interface FailedLoginRecord {
  count: number;
  lockedUntil: number;
}
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const failedLogins = new Map<string, FailedLoginRecord>();

interface PasswordResetTokenRecord {
  employeeId: string;
  expiresAt: number;
  used: boolean;
}
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const passwordResetTokens = new Map<string, PasswordResetTokenRecord>();
const forgotPasswordCooldown = new Map<string, number>();

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function createSessionToken(employee: Employee): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    employeeId: employee.id,
    role: employee.role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function revokeSessionsForEmployee(employeeId: string, exceptToken?: string) {
  for (const [token, record] of sessions.entries()) {
    if (record.employeeId === employeeId && token !== exceptToken) {
      sessions.delete(token);
    }
  }
}

function getBearerToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

function getSessionFromRequest(req: express.Request): { token: string; record: SessionRecord } | null {
  const token = getBearerToken(req);
  if (!token) return null;
  const record = sessions.get(token);
  if (!record) return null;
  if (Date.now() > record.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return { token, record };
}

function requireAuthenticatedSession(
  req: express.Request,
  res: express.Response
): { token: string; employee: Employee } | null {
  const found = getSessionFromRequest(req);
  if (!found) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return null;
  }
  const actor = store.employees.find((e) => e.id === found.record.employeeId);
  if (!actor || !actor.aktif) {
    sessions.delete(found.token);
    res.status(401).json({ error: 'Akun tidak aktif atau sesi tidak valid.' });
    return null;
  }
  return { token: found.token, employee: actor };
}

function requireAdminSession(req: express.Request, res: express.Response): Employee | null {
  const auth = requireAuthenticatedSession(req, res);
  if (!auth) return null;
  if (auth.employee.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini hanya tersedia untuk Admin.' });
    return null;
  }
  return auth.employee;
}

function buildSafeAppOrigin(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // fallback ke host request tervalidasi
    }
  }
  const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`)
    .split(',')[0]
    .trim();
  const safeHost = /^[a-zA-Z0-9.-]+(:[0-9]{1,5})?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const safeProto = rawProto === 'https' ? 'https' : 'http';
  return `${safeProto}://${safeHost}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

async function issuePasswordResetForEmployee(employee: Employee, req: express.Request) {
  // Batalkan token reset lama milik karyawan ini
  for (const [tokenHash, rec] of passwordResetTokens.entries()) {
    if (rec.employeeId === employee.id) {
      passwordResetTokens.delete(tokenHash);
    }
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = Date.now() + RESET_TOKEN_TTL_MS;

  passwordResetTokens.set(tokenHash, {
    employeeId: employee.id,
    expiresAt,
    used: false,
  });

  const resetUrl = `${buildSafeAppOrigin(req)}/?reset_token=${encodeURIComponent(rawToken)}`;
  const emailResult = await sendPasswordResetEmail({
    toEmail: employee.email,
    toNama: employee.nama,
    nik: employee.nik,
    resetUrl,
    expiresMinutes: Math.round(RESET_TOKEN_TTL_MS / 60000),
  });

  return { resetUrl, expiresAt, emailResult };
}

const SAFE_IMAGE_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function isValidImageUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim()) return false;
  if (url.startsWith('/src/assets/images/') && !url.includes('..')) return true;
  return SAFE_IMAGE_DATA_URL_REGEX.test(url);
}

// Seed initial email logs for existing orders so preview works right away
async function initSeedEmailLogs() {
  if (store.emailLogs.length === 0) {
    const sampleOrders = store.orders.slice(0, 3);
    for (const ord of sampleOrders) {
      const log = await sendInvoiceEmail(ord);
      store.emailLogs.push(log);
    }
  }
}

function sanitizeEmployee(emp: Employee): Omit<Employee, 'password'> {
  const { password: _pw, ...rest } = emp;
  return rest;
}

function sanitizeEmployees(employees: Employee[]): Omit<Employee, 'password'>[] {
  return employees.map(sanitizeEmployee);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/state', (req, res) => {
  const found = getSessionFromRequest(req);
  const actor = found ? store.employees.find((e) => e.id === found.record.employeeId && e.aktif) : null;

  // Pengunjung belum login hanya menerima tampilan sampul login (tanpa data karyawan atau pesanan)
  if (!actor) {
    res.json({
      items: [],
      packages: [],
      periods: [],
      employees: [],
      orders: [],
      plafonConfig: store.plafonConfig,
      plafonLogs: [],
      emailLogs: [],
      loginBannerUrl: store.loginBannerUrl,
      loginAppearance: store.loginAppearance,
    });
    return;
  }

  // Karyawan hanya melihat data miliknya sendiri + katalog & periode aktif
  if (actor.role !== 'admin') {
    const ownOrders = store.orders.filter((o) => o.employeeId === actor.id);
    const ownOrderIds = new Set(ownOrders.map((o) => o.id));
    res.json({
      items: store.items,
      packages: store.packages,
      periods: store.periods,
      employees: [sanitizeEmployee(actor)],
      orders: ownOrders,
      plafonConfig: store.plafonConfig,
      plafonLogs: [],
      emailLogs: store.emailLogs.filter((l) => ownOrderIds.has(l.orderId)),
      loginBannerUrl: store.loginBannerUrl,
      loginAppearance: store.loginAppearance,
    });
    return;
  }

  // Admin melihat seluruh data (kata sandi selalu disembunyikan)
  res.json({
    ...store,
    employees: sanitizeEmployees(store.employees),
  });
});

app.post('/api/auth/login', (req, res) => {
  const { nik, password } = req.body as { nik?: string; password?: string };
  if (!nik || !password) {
    res.status(400).json({ error: 'NIK dan kata sandi wajib diisi.' });
    return;
  }

  const normalizedNik = nik.trim().toUpperCase();
  const attempt = failedLogins.get(normalizedNik);
  if (attempt && attempt.lockedUntil > Date.now()) {
    const minutesLeft = Math.max(1, Math.ceil((attempt.lockedUntil - Date.now()) / 60000));
    res.status(429).json({
      error: `Terlalu banyak percobaan gagal. Akun dikunci sementara selama ${minutesLeft} menit atau gunakan fitur Lupa Kata Sandi.`,
    });
    return;
  }

  const user = store.employees.find((e) => e.nik.toUpperCase() === normalizedNik);
  const passwordValid = user ? verifyPassword(password, user.password) : false;

  if (!user || !passwordValid) {
    const expiredLockout = Boolean(attempt && attempt.lockedUntil > 0 && attempt.lockedUntil <= Date.now());
    const nextCount = (expiredLockout ? 0 : attempt?.count || 0) + 1;
    if (nextCount >= MAX_FAILED_LOGINS) {
      failedLogins.set(normalizedNik, {
        count: nextCount,
        lockedUntil: Date.now() + LOCKOUT_MS,
      });
      res.status(429).json({
        error:
          'Kata sandi salah 5 kali berturut-turut. Akun dikunci sementara selama 15 menit. Anda dapat menggunakan "Lupa kata sandi?" untuk reset melalui email.',
      });
      return;
    }
    failedLogins.set(normalizedNik, { count: nextCount, lockedUntil: 0 });
    res.status(401).json({
      error: `NIK atau kata sandi tidak sesuai. Sisa percobaan: ${MAX_FAILED_LOGINS - nextCount} kali.`,
    });
    return;
  }

  if (!user.aktif) {
    res.status(403).json({ error: 'Akun ini sedang dinonaktifkan. Hubungi Admin UCIL (Usaha Kecil).' });
    return;
  }

  failedLogins.delete(normalizedNik);
  const token = createSessionToken(user);
  res.json({ user: sanitizeEmployee(user), token });
});

app.post('/api/auth/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) {
    sessions.delete(token);
  }
  res.json({ ok: true });
});

app.post('/api/auth/change-password', (req, res) => {
  const auth = requireAuthenticatedSession(req, res);
  if (!auth) return;

  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: 'Kata sandi saat ini dan kata sandi baru wajib diisi.' });
    return;
  }

  if (!verifyPassword(currentPassword, auth.employee.password)) {
    res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
    return;
  }

  if (currentPassword === newPassword) {
    res.status(400).json({ error: 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.' });
    return;
  }

  const strengthError = validatePersonalPassword(newPassword, auth.employee.nik);
  if (strengthError) {
    res.status(400).json({ error: strengthError });
    return;
  }

  auth.employee.password = hashPassword(newPassword);
  auth.employee.mustChangePassword = false;
  auth.employee.passwordUpdatedAt = new Date().toISOString();
  failedLogins.delete(auth.employee.nik.toUpperCase());
  // Cabut sesi perangkat lain jika ada
  revokeSessionsForEmployee(auth.employee.id, auth.token);

  res.json({
    ok: true,
    user: sanitizeEmployee(auth.employee),
    message: 'Kata sandi pribadi Anda berhasil diperbarui.',
  });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const { nik, email } = req.body as { nik?: string; email?: string };
  if (!nik?.trim() || !email?.trim()) {
    res.status(400).json({ error: 'Masukkan NIK dan alamat email terdaftar Anda.' });
    return;
  }

  const normalizedNik = nik.trim().toUpperCase();
  const normalizedEmail = email.trim().toLowerCase();

  // Jawaban netral agar tidak membocorkan apakah NIK/email terdaftar
  const genericMessage =
    'Jika NIK dan email sesuai dengan data karyawan aktif, tautan reset kata sandi telah dikirim ke email terdaftar Anda (berlaku 30 menit).';

  const lastSentAt = forgotPasswordCooldown.get(normalizedNik) || 0;
  if (Date.now() - lastSentAt < 60 * 1000) {
    res.json({ ok: true, message: genericMessage });
    return;
  }

  const employee = store.employees.find(
    (e) =>
      e.aktif &&
      e.nik.toUpperCase() === normalizedNik &&
      e.email.trim().length > 0 &&
      e.email.trim().toLowerCase() === normalizedEmail
  );

  if (employee) {
    forgotPasswordCooldown.set(normalizedNik, Date.now());
    await issuePasswordResetForEmployee(employee, req);
  }

  res.json({ ok: true, message: genericMessage });
});

app.get('/api/auth/reset-password/verify', (req, res) => {
  const rawToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (!rawToken || rawToken.length < 32) {
    res.status(400).json({ error: 'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.' });
    return;
  }

  const tokenHash = hashResetToken(rawToken);
  const record = passwordResetTokens.get(tokenHash);
  if (!record || record.used || Date.now() > record.expiresAt) {
    if (record) passwordResetTokens.delete(tokenHash);
    res.status(400).json({ error: 'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.' });
    return;
  }

  const employee = store.employees.find((e) => e.id === record.employeeId && e.aktif);
  if (!employee) {
    passwordResetTokens.delete(tokenHash);
    res.status(400).json({ error: 'Akun karyawan tidak ditemukan atau sedang nonaktif.' });
    return;
  }

  res.json({
    valid: true,
    nik: employee.nik,
    nama: employee.nama,
    maskedEmail: maskEmail(employee.email),
    expiresAt: new Date(record.expiresAt).toISOString(),
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { token, newPassword } = req.body as { token?: string; newPassword?: string };
  if (!token?.trim() || !newPassword) {
    res.status(400).json({ error: 'Token reset dan kata sandi baru wajib diisi.' });
    return;
  }

  const tokenHash = hashResetToken(token.trim());
  const record = passwordResetTokens.get(tokenHash);
  if (!record || record.used || Date.now() > record.expiresAt) {
    if (record) passwordResetTokens.delete(tokenHash);
    res.status(400).json({ error: 'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.' });
    return;
  }

  const employee = store.employees.find((e) => e.id === record.employeeId && e.aktif);
  if (!employee) {
    passwordResetTokens.delete(tokenHash);
    res.status(400).json({ error: 'Akun karyawan tidak ditemukan atau sedang nonaktif.' });
    return;
  }

  const strengthError = validatePersonalPassword(newPassword, employee.nik);
  if (strengthError) {
    res.status(400).json({ error: strengthError });
    return;
  }

  employee.password = hashPassword(newPassword);
  employee.mustChangePassword = false;
  employee.passwordUpdatedAt = new Date().toISOString();

  // Token hanya berlaku sekali, hapus lockout, dan cabut seluruh sesi lama
  record.used = true;
  passwordResetTokens.delete(tokenHash);
  failedLogins.delete(employee.nik.toUpperCase());
  revokeSessionsForEmployee(employee.id);

  res.json({
    ok: true,
    message: 'Kata sandi baru berhasil disimpan. Silakan masuk menggunakan NIK dan kata sandi baru Anda.',
  });
});

app.post('/api/auth/admin/send-reset-link', async (req, res) => {
  if (!requireAdminSession(req, res)) return;

  const { employeeId } = req.body as { employeeId?: string };
  const employee = store.employees.find((e) => e.id === employeeId);
  if (!employee) {
    res.status(404).json({ error: 'Data karyawan tidak ditemukan.' });
    return;
  }
  if (!employee.aktif) {
    res.status(400).json({ error: 'Akun karyawan nonaktif. Aktifkan akun terlebih dahulu.' });
    return;
  }
  if (!employee.email.trim()) {
    res.status(400).json({
      error:
        'Karyawan ini belum memiliki alamat email terdaftar. Lengkapi email terlebih dahulu sebelum mengirim tautan reset kata sandi.',
    });
    return;
  }

  const { resetUrl, expiresAt, emailResult } = await issuePasswordResetForEmployee(employee, req);

  res.json({
    ok: true,
    toEmail: employee.email,
    toNama: employee.nama,
    nik: employee.nik,
    provider: emailResult.provider,
    status: emailResult.status,
    expiresAt: new Date(expiresAt).toISOString(),
    // Preview email simulasi hanya dikembalikan ke Admin terautentikasi saat provider belum dikonfigurasi
    ...(emailResult.provider === 'demo'
      ? {
          simulationPreview: {
            subject: emailResult.subject,
            resetUrl,
            htmlPreview: emailResult.htmlPreview,
          },
        }
      : {}),
  });
});

app.post('/api/orders', async (req, res) => {
  try {
    const auth = requireAuthenticatedSession(req, res);
    if (!auth) return;

    const employee = auth.employee;
    if (employee.mustChangePassword) {
      res.status(403).json({
        error: 'Buat kata sandi pribadi Anda terlebih dahulu sebelum melakukan pemesanan.',
      });
      return;
    }

    const {
      periodId,
      items,
      agreedPayrollDeduction,
    } = req.body as {
      periodId?: string;
      items?: { packageId: string; qty: number }[];
      agreedPayrollDeduction?: boolean;
    };

    if (!agreedPayrollDeduction) {
      res.status(400).json({
        error: 'Anda wajib mencentang persetujuan pemotongan gaji bulanan.',
      });
      return;
    }

    const period = store.periods.find((p) => p.id === periodId);
    if (!period) {
      res.status(404).json({ error: 'Periode pemesanan tidak ditemukan.' });
      return;
    }

    const scheduleState = getPeriodEffectiveStatus(period);
    if (scheduleState === 'Belum Buka') {
      res.status(400).json({
        error: `Periode pemesanan belum dibuka. Order mulai dibuka pada ${formatTanggalIndonesia(
          period.tanggalBuka
        )}.`,
      });
      return;
    }
    if (scheduleState === 'Sudah Tutup') {
      res.status(400).json({
        error:
          'Periode pemesanan sudah ditutup. Pesanan baru hanya dapat dibuat pada jadwal order yang sedang dibuka.',
      });
      return;
    }

    if (!Array.isArray(items) || items.length !== 1) {
      res.status(400).json({
        error: 'Setiap karyawan hanya diperbolehkan memesan 1 paket dalam 1 kali order per bulan.',
      });
      return;
    }

    const reqItem = items[0];
    const qty = Math.floor(Number(reqItem?.qty));
    if (qty !== 1) {
      res.status(400).json({
        error: 'Jumlah maksimal pemesanan adalah 1 paket per karyawan dalam 1 bulan.',
      });
      return;
    }

    // Validasi kuota 1 kali order (1 paket) per bulan di sisi server
    const quotaSummary = calculateMonthlyQuota(
      employee.id,
      store.orders,
      period.bulanPemotongan
    );
    if (quotaSummary.sudahOrder) {
      res.status(400).json({
        error: `Anda sudah melakukan pemesanan (${quotaSummary.activeOrder?.nomorInvoice}) untuk bulan ${formatBulanIndonesia(
          period.bulanPemotongan
        )}. Setiap karyawan hanya dapat memesan 1 kali (1 paket) dalam 1 bulan.`,
        quotaSummary,
      });
      return;
    }

    const pkg = store.packages.find((p) => p.id === reqItem.packageId && p.aktif);
    if (!pkg) {
      res.status(404).json({ error: 'Paket tidak ditemukan atau sedang nonaktif.' });
      return;
    }

    const komposisiSnapshot = pkg.komposisi.map((c) => {
      const masterItem = store.items.find((i) => i.id === c.itemId);
      return {
        itemId: c.itemId,
        namaItem: masterItem?.nama ?? 'Item UCIL',
        satuan: masterItem?.satuan ?? 'pcs',
        hargaBeliVendor: masterItem?.hargaBeliVendor ?? 0,
        qtyPerPaket: c.qty,
      };
    });

    const snapshotItems: OrderItemSnapshot[] = [
      {
        packageId: pkg.id,
        namaPaket: pkg.nama,
        hargaSatuan: pkg.hargaJual,
        qty: 1,
        subtotal: pkg.hargaJual,
        komposisiSnapshot,
      },
    ];

    const orderTotal = pkg.hargaJual;

    const now = new Date().toISOString();
    const nomorInvoice = generateInvoiceNumber(store.orders, period.bulanPemotongan);

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      nomorInvoice,
      periodId: period.id,
      periodNama: period.nama,
      bulanPemotongan: period.bulanPemotongan,
      employeeId: employee.id,
      employeeNik: employee.nik,
      employeeNama: employee.nama,
      employeeEmail: employee.email,
      employeeDepartemen: employee.departemen,
      items: snapshotItems,
      total: orderTotal,
      status: 'Dipesan',
      agreedPayrollDeduction: true,
      dibuatPada: now,
      diperbaruiPada: now,
    };

    store.orders.unshift(newOrder);

    let emailLog = null;
    if (newOrder.employeeEmail.trim()) {
      emailLog = await sendInvoiceEmail(newOrder);
      store.emailLogs.unshift(emailLog);
    }

    res.status(201).json({ order: newOrder, emailLog });
  } catch (err) {
    console.error('Error creating order:', err);
    res.status(500).json({ error: 'Terjadi kesalahan pada server saat memproses pesanan.' });
  }
});

app.post('/api/email/send-invoice', async (req, res) => {
  const auth = requireAuthenticatedSession(req, res);
  if (!auth) return;

  const { orderId } = req.body as { orderId?: string };
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    return;
  }
  if (auth.employee.role !== 'admin' && order.employeeId !== auth.employee.id) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke pesanan ini.' });
    return;
  }
  const emp = store.employees.find((e) => e.id === order.employeeId);
  if (!order.employeeEmail.trim() && emp?.email.trim()) {
    order.employeeEmail = emp.email.trim();
  }
  if (!order.employeeEmail.trim()) {
    res.status(400).json({
      error: 'Karyawan ini belum memiliki alamat email terdaftar. Lengkapi email terlebih dahulu untuk mengirim invoice.',
    });
    return;
  }
  const emailLog = await sendInvoiceEmail(order);
  store.emailLogs.unshift(emailLog);
  res.json({ emailLog });
});

app.post('/api/orders/:id/resend-invoice', async (req, res) => {
  const auth = requireAuthenticatedSession(req, res);
  if (!auth) return;

  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    return;
  }
  if (auth.employee.role !== 'admin' && order.employeeId !== auth.employee.id) {
    res.status(403).json({ error: 'Anda tidak memiliki akses ke pesanan ini.' });
    return;
  }
  const emp = store.employees.find((e) => e.id === order.employeeId);
  if (!order.employeeEmail.trim() && emp?.email.trim()) {
    order.employeeEmail = emp.email.trim();
  }
  if (!order.employeeEmail.trim()) {
    res.status(400).json({
      error: 'Karyawan ini belum memiliki alamat email terdaftar. Lengkapi email terlebih dahulu untuk mengirim ulang invoice.',
    });
    return;
  }
  const emailLog = await sendInvoiceEmail(order);
  store.emailLogs.unshift(emailLog);
  res.json({ emailLog });
});

app.patch('/api/orders/:id/status', (req, res) => {
  const auth = requireAuthenticatedSession(req, res);
  if (!auth) return;

  const { status } = req.body as { status?: OrderStatus };
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    return;
  }

  const period = store.periods.find((p) => p.id === order.periodId);

  if (auth.employee.role !== 'admin') {
    if (order.employeeId !== auth.employee.id) {
      res.status(403).json({ error: 'Anda hanya dapat mengelola pesanan milik akun Anda sendiri.' });
      return;
    }
    if (status !== 'Dibatalkan') {
      res.status(403).json({ error: 'Karyawan hanya dapat membatalkan pesanan saat periode masih buka.' });
      return;
    }
    if (!period || getPeriodEffectiveStatus(period) !== 'Buka') {
      res.status(400).json({ error: 'Periode sudah ditutup. Pesanan tidak dapat diubah atau dibatalkan.' });
      return;
    }
  }

  const validStatuses: OrderStatus[] = [
    'Dipesan',
    'Dipesan ke Vendor',
    'Siap Diambil',
    'Selesai',
    'Dibatalkan',
  ];
  if (!status || !validStatuses.includes(status)) {
    res.status(400).json({ error: 'Status pesanan tidak valid.' });
    return;
  }

  order.status = status;
  order.diperbaruiPada = new Date().toISOString();
  res.json({ order });
});

// Master Items CRUD (Admin only)
app.post('/api/items', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const { nama, satuan, hargaBeliVendor } = req.body as Partial<ItemMaster>;
  if (!nama || !satuan || hargaBeliVendor === undefined || Number(hargaBeliVendor) < 0) {
    res.status(400).json({ error: 'Nama item, satuan, dan harga beli vendor wajib diisi.' });
    return;
  }
  const newItem: ItemMaster = {
    id: `item-${Date.now()}`,
    nama: nama.trim(),
    satuan,
    hargaBeliVendor: Number(hargaBeliVendor),
  };
  store.items.push(newItem);
  res.status(201).json({ item: newItem });
});

app.patch('/api/items/:id', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const item = store.items.find((i) => i.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: 'Item tidak ditemukan.' });
    return;
  }
  const { nama, satuan, hargaBeliVendor } = req.body as Partial<ItemMaster>;
  if (nama !== undefined) item.nama = nama.trim();
  if (satuan !== undefined) item.satuan = satuan;
  if (hargaBeliVendor !== undefined) item.hargaBeliVendor = Number(hargaBeliVendor);
  res.json({ item });
});

app.delete('/api/items/:id', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const usedInPackage = store.packages.some((p) =>
    p.komposisi.some((c) => c.itemId === req.params.id)
  );
  if (usedInPackage) {
    res.status(400).json({ error: 'Item masih digunakan dalam komposisi paket aktif.' });
    return;
  }
  store.items = store.items.filter((i) => i.id !== req.params.id);
  res.json({ ok: true });
});

// Packages CRUD (Admin only)
app.post('/api/packages', (req, res) => {
  if (!requireAdminSession(req, res)) return;

  const { nama, deskripsi, fotoUrl, hargaJual, komposisi, aktif } = req.body as Partial<PackageProduct>;
  if (!nama || hargaJual === undefined || !Array.isArray(komposisi) || komposisi.length === 0) {
    res.status(400).json({ error: 'Nama paket, harga jual, dan minimal 1 item komposisi wajib diisi.' });
    return;
  }
  const resolvedFotoUrl =
    fotoUrl && isValidImageUrl(fotoUrl)
      ? fotoUrl
      : '/src/assets/images/paket_hemat_sembako_1794901717128.jpg';

  const newPkg: PackageProduct = {
    id: `pkg-${Date.now()}`,
    nama: nama.trim(),
    deskripsi: (deskripsi ?? '').trim(),
    fotoUrl: resolvedFotoUrl,
    hargaJual: Number(hargaJual),
    aktif: aktif ?? true,
    komposisi: komposisi.map((c) => ({ itemId: c.itemId, qty: Number(c.qty) })),
  };
  store.packages.push(newPkg);
  res.status(201).json({ pkg: newPkg });
});

app.patch('/api/packages/:id', (req, res) => {
  if (!requireAdminSession(req, res)) return;

  const pkg = store.packages.find((p) => p.id === req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Paket tidak ditemukan.' });
    return;
  }
  const { nama, deskripsi, fotoUrl, hargaJual, komposisi, aktif } = req.body as Partial<PackageProduct>;
  if (fotoUrl !== undefined) {
    if (!isValidImageUrl(fotoUrl)) {
      res.status(400).json({ error: 'Format gambar produk tidak valid (hanya JPG, PNG, atau WebP).' });
      return;
    }
    pkg.fotoUrl = fotoUrl;
  }
  if (nama !== undefined) pkg.nama = nama.trim();
  if (deskripsi !== undefined) pkg.deskripsi = deskripsi.trim();
  if (hargaJual !== undefined) pkg.hargaJual = Number(hargaJual);
  if (aktif !== undefined) pkg.aktif = aktif;
  if (Array.isArray(komposisi)) {
    pkg.komposisi = komposisi.map((c) => ({ itemId: c.itemId, qty: Number(c.qty) }));
  }
  res.json({ pkg });
});

// Periods CRUD (Admin only)
app.post('/api/periods', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const { nama, tanggalBuka, batasOrder, bulanPemotongan, status } =
    req.body as Partial<OrderPeriod>;
  if (!nama || !tanggalBuka || !batasOrder || !bulanPemotongan) {
    res.status(400).json({
      error: 'Nama periode, tanggal buka order, tanggal tutup order, dan bulan pemotongan wajib diisi.',
    });
    return;
  }
  const openMs = new Date(tanggalBuka).getTime();
  const closeMs = new Date(batasOrder).getTime();
  if (Number.isNaN(openMs) || Number.isNaN(closeMs) || openMs >= closeMs) {
    res.status(400).json({
      error: 'Tanggal buka order harus lebih awal daripada tanggal tutup order.',
    });
    return;
  }

  const newPeriod: OrderPeriod = {
    id: `per-${Date.now()}`,
    nama: nama.trim(),
    status: status ?? 'Buka',
    tanggalBuka,
    batasOrder,
    bulanPemotongan,
    dibuatPada: new Date().toISOString(),
  };
  store.periods.unshift(newPeriod);
  res.status(201).json({ period: newPeriod });
});

app.patch('/api/periods/:id', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const period = store.periods.find((p) => p.id === req.params.id);
  if (!period) {
    res.status(404).json({ error: 'Periode tidak ditemukan.' });
    return;
  }
  const { nama, status, tanggalBuka, batasOrder, bulanPemotongan } =
    req.body as Partial<OrderPeriod>;

  const nextOpen = tanggalBuka !== undefined ? tanggalBuka : period.tanggalBuka;
  const nextClose = batasOrder !== undefined ? batasOrder : period.batasOrder;
  const openMs = new Date(nextOpen).getTime();
  const closeMs = new Date(nextClose).getTime();
  if (Number.isNaN(openMs) || Number.isNaN(closeMs) || openMs >= closeMs) {
    res.status(400).json({
      error: 'Tanggal buka order harus lebih awal daripada tanggal tutup order.',
    });
    return;
  }

  if (nama !== undefined) period.nama = nama.trim();
  if (status !== undefined) period.status = status;
  if (tanggalBuka !== undefined) period.tanggalBuka = tanggalBuka;
  if (batasOrder !== undefined) period.batasOrder = batasOrder;
  if (bulanPemotongan !== undefined) period.bulanPemotongan = bulanPemotongan;
  res.json({ period });
});

// Employees & Plafon Audit Logging (Admin only)
app.post('/api/employees', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const {
    nik,
    password,
    nama,
    email,
    departemen,
    golongan,
    plafonOverride,
    adminName,
  } = req.body as Partial<Employee> & { adminName?: string };

  if (!nik || !nama || !departemen) {
    res.status(400).json({ error: 'NIK, nama, dan departemen wajib diisi.' });
    return;
  }
  if (!isValidOptionalEmail(email)) {
    res.status(400).json({ error: 'Format alamat email tidak valid. Kosongkan jika akan diisi menyusul.' });
    return;
  }
  if (store.employees.some((e) => e.nik.toUpperCase() === nik.trim().toUpperCase())) {
    res.status(400).json({ error: 'NIK karyawan sudah terdaftar.' });
    return;
  }

  const resolved = resolveInitialEmployeePassword(password);
  const newEmp: Employee = {
    id: `emp-${Date.now()}`,
    nik: nik.trim().toUpperCase(),
    password: hashPassword(resolved.plain),
    nama: nama.trim(),
    email: typeof email === 'string' ? email.trim() : '',
    departemen: departemen.trim(),
    golongan: golongan?.trim() || 'Golongan II',
    role: 'karyawan',
    plafonOverride: plafonOverride !== undefined && plafonOverride !== null ? Number(plafonOverride) : null,
    aktif: true,
    mustChangePassword: true,
    passwordUpdatedAt: null,
  };

  store.employees.push(newEmp);

  if (newEmp.plafonOverride !== null) {
    store.plafonLogs.unshift({
      id: `log-${Date.now()}`,
      employeeId: newEmp.id,
      employeeNama: newEmp.nama,
      employeeNik: newEmp.nik,
      diubahOleh: adminName || 'Admin UCIL (Usaha Kecil)',
      diubahPada: new Date().toISOString(),
      nilaiLama: 0,
      nilaiBaru: newEmp.plafonOverride,
      keterangan: 'Penetapan plafon khusus saat pendaftaran karyawan',
    });
  }

  res.status(201).json({
    employee: sanitizeEmployee(newEmp),
    passwordSource: resolved.source,
    ...(resolved.source === 'random' ? { initialPassword: resolved.plain } : {}),
  });
});

app.patch('/api/employees/:id', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const emp = store.employees.find((e) => e.id === req.params.id);
  if (!emp) {
    res.status(404).json({ error: 'Karyawan tidak ditemukan.' });
    return;
  }
  const {
    nama,
    email,
    departemen,
    golongan,
    plafonOverride,
    aktif,
    adminName,
    keterangan,
  } = req.body as Partial<Employee> & { adminName?: string; keterangan?: string };

  const prevResolved = resolveEmployeePlafon(emp, store.plafonConfig).plafon;

  if (email !== undefined && !isValidOptionalEmail(email)) {
    res.status(400).json({ error: 'Format alamat email tidak valid.' });
    return;
  }

  if (nama !== undefined) emp.nama = nama.trim();
  if (email !== undefined) emp.email = typeof email === 'string' ? email.trim() : '';
  if (departemen !== undefined) emp.departemen = departemen.trim();
  if (golongan !== undefined) emp.golongan = golongan.trim();
  if (aktif !== undefined) {
    emp.aktif = aktif;
    if (!aktif) {
      revokeSessionsForEmployee(emp.id);
    }
  }
  if (plafonOverride !== undefined) {
    emp.plafonOverride = plafonOverride === null ? null : Number(plafonOverride);
  }

  const nextResolved = resolveEmployeePlafon(emp, store.plafonConfig).plafon;
  if (prevResolved !== nextResolved) {
    store.plafonLogs.unshift({
      id: `log-${Date.now()}`,
      employeeId: emp.id,
      employeeNama: emp.nama,
      employeeNik: emp.nik,
      diubahOleh: adminName || 'Admin UCIL (Usaha Kecil)',
      diubahPada: new Date().toISOString(),
      nilaiLama: prevResolved,
      nilaiBaru: nextResolved,
      keterangan:
        keterangan ||
        (emp.plafonOverride === null
          ? 'Reset plafon mengikuti standar departemen/default'
          : 'Perubahan override plafon karyawan'),
    });
  }

  res.json({ employee: sanitizeEmployee(emp) });
});

app.post('/api/employees/import', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const { rows, adminName } = req.body as {
    rows?: {
      nik: string;
      nama?: string;
      email?: string;
      departemen?: string;
      golongan?: string;
      password?: string;
      plafonBulanan?: number;
      aktif?: boolean;
    }[];
    adminName?: string;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'Data impor Excel kosong atau format kolom tidak sesuai.' });
    return;
  }

  let updatedCount = 0;
  let createdCount = 0;
  let skippedCount = 0;

  for (const row of rows) {
    const cleanNik = String(row.nik || '').trim().toUpperCase();
    const cleanEmail = typeof row.email === 'string' ? row.email.trim() : '';
    if (!cleanNik || !isValidOptionalEmail(cleanEmail)) {
      skippedCount++;
      continue;
    }

    const existing = store.employees.find((e) => e.nik.toUpperCase() === cleanNik);
    if (existing) {
      const prevPlafon = resolveEmployeePlafon(existing, store.plafonConfig).plafon;
      if (row.nama && row.nama.trim()) existing.nama = row.nama.trim();
      if (cleanEmail) existing.email = cleanEmail;
      if (row.departemen && row.departemen.trim()) existing.departemen = row.departemen.trim();
      if (row.golongan && row.golongan.trim()) existing.golongan = row.golongan.trim();
      if (row.password && row.password.trim()) {
        existing.password = hashPassword(row.password.trim());
        existing.mustChangePassword = true;
        existing.passwordUpdatedAt = null;
        revokeSessionsForEmployee(existing.id);
      }
      if (row.aktif !== undefined) {
        existing.aktif = row.aktif;
        if (!row.aktif) revokeSessionsForEmployee(existing.id);
      }
      if (row.plafonBulanan !== undefined) {
        existing.plafonOverride = Number(row.plafonBulanan);
      }
      const nextPlafon = resolveEmployeePlafon(existing, store.plafonConfig).plafon;
      if (prevPlafon !== nextPlafon) {
        store.plafonLogs.unshift({
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          employeeId: existing.id,
          employeeNama: existing.nama,
          employeeNik: existing.nik,
          diubahOleh: adminName || 'Admin UCIL (Usaha Kecil)',
          diubahPada: new Date().toISOString(),
          nilaiLama: prevPlafon,
          nilaiBaru: nextPlafon,
          keterangan: 'Pembaruan plafon melalui impor Excel',
        });
      }
      updatedCount++;
    } else if (row.nama && row.nama.trim()) {
      const resolved = resolveInitialEmployeePassword(row.password);
      const created: Employee = {
        id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        nik: cleanNik,
        password: hashPassword(resolved.plain),
        nama: row.nama.trim(),
        email: cleanEmail,
        departemen: row.departemen?.trim() || 'Umum',
        golongan: row.golongan?.trim() || 'Golongan II',
        role: 'karyawan',
        plafonOverride: row.plafonBulanan !== undefined ? Number(row.plafonBulanan) : null,
        aktif: row.aktif ?? true,
        mustChangePassword: true,
        passwordUpdatedAt: null,
      };
      store.employees.push(created);
      if (created.plafonOverride !== null) {
        store.plafonLogs.unshift({
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          employeeId: created.id,
          employeeNama: created.nama,
          employeeNik: created.nik,
          diubahOleh: adminName || 'Admin UCIL (Usaha Kecil)',
          diubahPada: new Date().toISOString(),
          nilaiLama: 0,
          nilaiBaru: created.plafonOverride,
          keterangan: 'Impor karyawan baru & plafon dari Excel',
        });
      }
      createdCount++;
    } else {
      skippedCount++;
    }
  }

  res.json({ ok: true, updatedCount, createdCount, skippedCount });
});

app.patch('/api/plafon-config', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  const { defaultPlafon, byDepartemen, byGolongan, adminName } = req.body as Partial<PlafonConfig> & {
    adminName?: string;
  };
  const prevDefault = store.plafonConfig.defaultPlafon;

  if (defaultPlafon !== undefined) store.plafonConfig.defaultPlafon = Number(defaultPlafon);
  if (byDepartemen) store.plafonConfig.byDepartemen = byDepartemen;
  if (byGolongan) store.plafonConfig.byGolongan = byGolongan;

  if (defaultPlafon !== undefined && prevDefault !== store.plafonConfig.defaultPlafon) {
    store.plafonLogs.unshift({
      id: `log-${Date.now()}`,
      employeeId: 'GLOBAL',
      employeeNama: 'Seluruh Karyawan (Default)',
      employeeNik: 'GLOBAL',
      diubahOleh: adminName || 'Admin UCIL (Usaha Kecil)',
      diubahPada: new Date().toISOString(),
      nilaiLama: prevDefault,
      nilaiBaru: store.plafonConfig.defaultPlafon,
      keterangan: `Perubahan plafon default UCIL (Usaha Kecil) (${formatRupiah(prevDefault)} -> ${formatRupiah(
        store.plafonConfig.defaultPlafon
      )})`,
    });
  }

  res.json({ plafonConfig: store.plafonConfig });
});

app.get('/api/settings/default-password', (req, res) => {
  if (!requireAdminSession(req, res)) return;
  res.json(getDefaultPasswordMeta());
});

app.patch('/api/settings/default-password', (req, res) => {
  const admin = requireAdminSession(req, res);
  if (!admin) return;

  const { mode, defaultPassword, applyToPendingEmployees } = req.body as {
    mode?: 'random' | 'custom';
    defaultPassword?: string;
    applyToPendingEmployees?: boolean;
  };

  if (mode !== 'random' && mode !== 'custom') {
    res.status(400).json({ error: 'Mode kata sandi awal default tidak valid.' });
    return;
  }

  const now = new Date().toISOString();
  const actorLabel = `${admin.nama} (${admin.nik})`;

  if (mode === 'random') {
    defaultPasswordMode = 'random';
    defaultPasswordSecret = null;
    defaultPasswordUpdatedAt = now;
    defaultPasswordUpdatedBy = actorLabel;
    res.json({
      ok: true,
      appliedCount: 0,
      config: getDefaultPasswordMeta(),
      message: 'Pengaturan dikembalikan ke mode sandi awal acak unik otomatis per karyawan baru.',
    });
    return;
  }

  const cleanPassword = typeof defaultPassword === 'string' ? defaultPassword.trim() : '';
  const validationError = validateDefaultInitialPassword(cleanPassword);
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  defaultPasswordMode = 'custom';
  defaultPasswordSecret = cleanPassword;
  defaultPasswordUpdatedAt = now;
  defaultPasswordUpdatedBy = actorLabel;

  let appliedCount = 0;
  if (applyToPendingEmployees) {
    for (const emp of store.employees) {
      if (emp.role === 'karyawan' && emp.aktif && emp.mustChangePassword) {
        emp.password = hashPassword(cleanPassword);
        emp.passwordUpdatedAt = null;
        failedLogins.delete(emp.nik.toUpperCase());
        revokeSessionsForEmployee(emp.id);
        appliedCount++;
      }
    }
  }

  res.json({
    ok: true,
    appliedCount,
    config: getDefaultPasswordMeta(),
    message:
      appliedCount > 0
        ? `Kata sandi awal default disimpan dan diterapkan ke ${appliedCount} akun karyawan yang belum membuat sandi pribadi.`
        : 'Kata sandi awal default berhasil disimpan untuk seluruh pendaftaran dan impor karyawan baru.',
  });
});

app.patch('/api/settings/login-banner', (req, res) => {
  if (!requireAdminSession(req, res)) return;

  const { loginBannerUrl, reset } = req.body as {
    loginBannerUrl?: string;
    reset?: boolean;
  };

  if (reset) {
    store.loginBannerUrl = DEFAULT_LOGIN_BANNER_URL;
    store.loginAppearance.bannerUrl = DEFAULT_LOGIN_BANNER_URL;
    res.json({
      loginBannerUrl: store.loginBannerUrl,
      loginAppearance: store.loginAppearance,
    });
    return;
  }

  if (!isValidImageUrl(loginBannerUrl)) {
    res.status(400).json({
      error: 'Format gambar sampul tidak valid (hanya mendukung JPG, PNG, atau WebP).',
    });
    return;
  }

  store.loginBannerUrl = loginBannerUrl;
  store.loginAppearance.bannerUrl = loginBannerUrl;
  res.json({
    loginBannerUrl: store.loginBannerUrl,
    loginAppearance: store.loginAppearance,
  });
});

app.patch('/api/settings/login-appearance', (req, res) => {
  if (!requireAdminSession(req, res)) return;

  const {
    reset,
    bannerUrl,
    bannerOpacity,
    bannerFit,
    bannerScale,
    bannerPosition,
    logoText,
    logoImageUrl,
    organizationHeader,
    title,
    description,
    highlights,
  } = req.body as {
    reset?: boolean;
    bannerUrl?: string;
    bannerOpacity?: unknown;
    bannerFit?: unknown;
    bannerScale?: unknown;
    bannerPosition?: unknown;
    logoText?: string;
    logoImageUrl?: string | null;
    organizationHeader?: string;
    title?: string;
    description?: string;
    highlights?: unknown;
  };

  if (reset) {
    store.loginAppearance = structuredClone(DEFAULT_LOGIN_APPEARANCE);
    store.loginBannerUrl = store.loginAppearance.bannerUrl;
    res.json({
      loginBannerUrl: store.loginBannerUrl,
      loginAppearance: store.loginAppearance,
    });
    return;
  }

  if (bannerUrl !== undefined) {
    if (!isValidImageUrl(bannerUrl)) {
      res.status(400).json({
        error: 'Format gambar sampul tidak valid (hanya mendukung JPG, PNG, atau WebP).',
      });
      return;
    }
    store.loginAppearance.bannerUrl = bannerUrl;
    store.loginBannerUrl = bannerUrl;
  }

  if (bannerOpacity !== undefined) {
    const parsedOpacity = Number(bannerOpacity);
    if (!Number.isFinite(parsedOpacity) || parsedOpacity < 0 || parsedOpacity > 100) {
      res.status(400).json({ error: 'Nilai opacity gambar harus antara 0% hingga 100%.' });
      return;
    }
    store.loginAppearance.bannerOpacity = Math.round(parsedOpacity / 5) * 5;
  }

  if (bannerFit !== undefined) {
    const allowedFits = ['cover', 'contain', 'fill'] as const;
    if (typeof bannerFit !== 'string' || !allowedFits.includes(bannerFit as (typeof allowedFits)[number])) {
      res.status(400).json({ error: 'Mode ukuran gambar sampul tidak valid.' });
      return;
    }
    store.loginAppearance.bannerFit = bannerFit as (typeof allowedFits)[number];
  }

  if (bannerScale !== undefined) {
    const parsedScale = Number(bannerScale);
    if (!Number.isFinite(parsedScale) || parsedScale < 50 || parsedScale > 200) {
      res.status(400).json({ error: 'Nilai skala ukuran gambar harus antara 50% hingga 200%.' });
      return;
    }
    store.loginAppearance.bannerScale = Math.round(parsedScale / 10) * 10;
  }

  if (bannerPosition !== undefined) {
    const allowedPositions = [
      'top-left',
      'top',
      'top-right',
      'left',
      'center',
      'right',
      'bottom-left',
      'bottom',
      'bottom-right',
    ] as const;
    if (
      typeof bannerPosition !== 'string' ||
      !allowedPositions.includes(bannerPosition as (typeof allowedPositions)[number])
    ) {
      res.status(400).json({ error: 'Posisi fokus gambar sampul tidak valid.' });
      return;
    }
    store.loginAppearance.bannerPosition = bannerPosition as (typeof allowedPositions)[number];
  }

  if (logoImageUrl !== undefined) {
    if (logoImageUrl === null || logoImageUrl === '') {
      store.loginAppearance.logoImageUrl = null;
    } else if (!isValidImageUrl(logoImageUrl)) {
      res.status(400).json({
        error: 'Format gambar logo tidak valid (hanya mendukung JPG, PNG, atau WebP).',
      });
      return;
    } else {
      store.loginAppearance.logoImageUrl = logoImageUrl;
    }
  }

  if (logoText !== undefined) {
    const cleanLogo = String(logoText).trim().slice(0, 3);
    store.loginAppearance.logoText = cleanLogo || 'U';
  }

  if (organizationHeader !== undefined) {
    const cleanOrg = String(organizationHeader).trim();
    if (cleanOrg.length > 80) {
      res.status(400).json({ error: 'Teks organisasi/perusahaan maksimal 80 karakter.' });
      return;
    }
    store.loginAppearance.organizationHeader = cleanOrg;
  }

  if (title !== undefined) {
    const cleanTitle = String(title).trim();
    if (!cleanTitle) {
      res.status(400).json({ error: 'Judul utama halaman login wajib diisi.' });
      return;
    }
    if (cleanTitle.length > 60) {
      res.status(400).json({ error: 'Judul utama maksimal 60 karakter.' });
      return;
    }
    store.loginAppearance.title = cleanTitle;
  }

  if (description !== undefined) {
    const cleanDesc = String(description).trim();
    if (cleanDesc.length > 280) {
      res.status(400).json({ error: 'Deskripsi maksimal 280 karakter.' });
      return;
    }
    store.loginAppearance.description = cleanDesc;
  }

  if (highlights !== undefined) {
    if (!Array.isArray(highlights)) {
      res.status(400).json({ error: 'Format poin sorotan tidak valid.' });
      return;
    }
    const cleanHighlights = highlights
      .map((item) => String(item ?? '').trim().slice(0, 45))
      .filter((item) => item.length > 0)
      .slice(0, 4);
    store.loginAppearance.highlights = cleanHighlights;
  }

  res.json({
    loginBannerUrl: store.loginBannerUrl,
    loginAppearance: store.loginAppearance,
  });
});

async function startServer() {
  await initSeedEmailLogs();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UCIL (Usaha Kecil) server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
