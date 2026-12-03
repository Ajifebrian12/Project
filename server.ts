import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createInitialStoreState } from './src/data/seedData';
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
import { sendInvoiceEmail } from './server/emailService';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// In-memory store siap diganti adapter PostgreSQL/Firestore di tahap produksi
let store: KoperasiStoreState = createInitialStoreState();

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

function sanitizeEmployees(employees: Employee[]): Omit<Employee, 'password'>[] {
  return employees.map(({ password: _pw, ...rest }) => rest);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/state', (_req, res) => {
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
  const user = store.employees.find(
    (e) => e.nik.toUpperCase() === normalizedNik && e.password === password
  );

  if (!user) {
    res.status(401).json({ error: 'NIK atau kata sandi tidak sesuai.' });
    return;
  }

  if (!user.aktif) {
    res.status(403).json({ error: 'Akun ini sedang dinonaktifkan. Hubungi Admin UCIL (Usaha Kecil).' });
    return;
  }

  const { password: _pw, ...safeUser } = user;
  res.json({ user: safeUser });
});

app.post('/api/orders', async (req, res) => {
  try {
    const {
      employeeId,
      periodId,
      items,
      agreedPayrollDeduction,
    } = req.body as {
      employeeId?: string;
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

    const employee = store.employees.find((e) => e.id === employeeId);
    if (!employee) {
      res.status(404).json({ error: 'Data karyawan tidak ditemukan.' });
      return;
    }
    if (!employee.aktif) {
      res.status(403).json({ error: 'Status karyawan tidak aktif untuk pemesanan.' });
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

    const emailLog = await sendInvoiceEmail(newOrder);
    store.emailLogs.unshift(emailLog);

    res.status(201).json({ order: newOrder, emailLog });
  } catch (err) {
    console.error('Error creating order:', err);
    res.status(500).json({ error: 'Terjadi kesalahan pada server saat memproses pesanan.' });
  }
});

app.post('/api/email/send-invoice', async (req, res) => {
  const { orderId } = req.body as { orderId?: string };
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    return;
  }
  const emailLog = await sendInvoiceEmail(order);
  store.emailLogs.unshift(emailLog);
  res.json({ emailLog });
});

app.post('/api/orders/:id/resend-invoice', async (req, res) => {
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    return;
  }
  const emailLog = await sendInvoiceEmail(order);
  store.emailLogs.unshift(emailLog);
  res.json({ emailLog });
});

app.patch('/api/orders/:id/status', (req, res) => {
  const { status, actorRole } = req.body as { status?: OrderStatus; actorRole?: 'admin' | 'karyawan' };
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    return;
  }

  const period = store.periods.find((p) => p.id === order.periodId);

  if (actorRole === 'karyawan') {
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

// Master Items CRUD
app.post('/api/items', (req, res) => {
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

// Packages CRUD
app.post('/api/packages', (req, res) => {
  const { nama, deskripsi, fotoUrl, hargaJual, komposisi, aktif } = req.body as Partial<PackageProduct>;
  if (!nama || hargaJual === undefined || !Array.isArray(komposisi) || komposisi.length === 0) {
    res.status(400).json({ error: 'Nama paket, harga jual, dan minimal 1 item komposisi wajib diisi.' });
    return;
  }
  const newPkg: PackageProduct = {
    id: `pkg-${Date.now()}`,
    nama: nama.trim(),
    deskripsi: (deskripsi ?? '').trim(),
    fotoUrl: fotoUrl || '/src/assets/images/paket_hemat_sembako_1794901717128.jpg',
    hargaJual: Number(hargaJual),
    aktif: aktif ?? true,
    komposisi: komposisi.map((c) => ({ itemId: c.itemId, qty: Number(c.qty) })),
  };
  store.packages.push(newPkg);
  res.status(201).json({ pkg: newPkg });
});

app.patch('/api/packages/:id', (req, res) => {
  const pkg = store.packages.find((p) => p.id === req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Paket tidak ditemukan.' });
    return;
  }
  const { nama, deskripsi, fotoUrl, hargaJual, komposisi, aktif } = req.body as Partial<PackageProduct>;
  if (nama !== undefined) pkg.nama = nama.trim();
  if (deskripsi !== undefined) pkg.deskripsi = deskripsi.trim();
  if (fotoUrl !== undefined) pkg.fotoUrl = fotoUrl;
  if (hargaJual !== undefined) pkg.hargaJual = Number(hargaJual);
  if (aktif !== undefined) pkg.aktif = aktif;
  if (Array.isArray(komposisi)) {
    pkg.komposisi = komposisi.map((c) => ({ itemId: c.itemId, qty: Number(c.qty) }));
  }
  res.json({ pkg });
});

// Periods CRUD
app.post('/api/periods', (req, res) => {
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

// Employees & Plafon Audit Logging
app.post('/api/employees', (req, res) => {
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

  if (!nik || !nama || !email || !departemen) {
    res.status(400).json({ error: 'NIK, nama, email, dan departemen wajib diisi.' });
    return;
  }
  if (store.employees.some((e) => e.nik.toUpperCase() === nik.trim().toUpperCase())) {
    res.status(400).json({ error: 'NIK karyawan sudah terdaftar.' });
    return;
  }

  const newEmp: Employee = {
    id: `emp-${Date.now()}`,
    nik: nik.trim().toUpperCase(),
    password: password || '123',
    nama: nama.trim(),
    email: email.trim(),
    departemen: departemen.trim(),
    golongan: golongan?.trim() || 'Golongan II',
    role: 'karyawan',
    plafonOverride: plafonOverride !== undefined && plafonOverride !== null ? Number(plafonOverride) : null,
    aktif: true,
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

  const { password: _pw, ...safeEmp } = newEmp;
  res.status(201).json({ employee: safeEmp });
});

app.patch('/api/employees/:id', (req, res) => {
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

  if (nama !== undefined) emp.nama = nama.trim();
  if (email !== undefined) emp.email = email.trim();
  if (departemen !== undefined) emp.departemen = departemen.trim();
  if (golongan !== undefined) emp.golongan = golongan.trim();
  if (aktif !== undefined) emp.aktif = aktif;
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

  const { password: _pw, ...safeEmp } = emp;
  res.json({ employee: safeEmp });
});

app.post('/api/employees/import', (req, res) => {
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
    if (!cleanNik) {
      skippedCount++;
      continue;
    }

    const existing = store.employees.find((e) => e.nik.toUpperCase() === cleanNik);
    if (existing) {
      const prevPlafon = resolveEmployeePlafon(existing, store.plafonConfig).plafon;
      if (row.nama) existing.nama = row.nama;
      if (row.email) existing.email = row.email;
      if (row.departemen) existing.departemen = row.departemen;
      if (row.golongan) existing.golongan = row.golongan;
      if (row.password) existing.password = row.password;
      if (row.aktif !== undefined) existing.aktif = row.aktif;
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
    } else if (row.nama && row.email) {
      const created: Employee = {
        id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        nik: cleanNik,
        password: row.password || '123',
        nama: row.nama,
        email: row.email,
        departemen: row.departemen || 'Umum',
        golongan: row.golongan || 'Golongan II',
        role: 'karyawan',
        plafonOverride: row.plafonBulanan !== undefined ? Number(row.plafonBulanan) : null,
        aktif: row.aktif ?? true,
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
