import {
  Employee,
  MonthlyQuotaSummary,
  Order,
  OrderPeriod,
  PayrollRecapRow,
  PeriodScheduleState,
  PlafonConfig,
  PlafonSummary,
  VendorRecapRow,
} from '../types/koperasi';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBulanIndonesia(yyyyMm: string): string {
  const [yearStr, monthStr] = yyyyMm.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  if (!year || monthIdx < 0 || monthIdx > 11) return yyyyMm;
  return `${bulan[monthIdx]} ${year}`;
}

export function formatTanggalIndonesia(isoString: string, includeTime = true): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(includeTime
      ? {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }
      : {}),
  };
  return new Intl.DateTimeFormat('id-ID', options).format(date);
}

/**
 * Menentukan plafon efektif karyawan:
 * 1. Override per karyawan
 * 2. Aturan per departemen
 * 3. Aturan per golongan
 * 4. Plafon default koperasi
 */
export function resolveEmployeePlafon(
  employee: Employee,
  config: PlafonConfig
): { plafon: number; sumber: string } {
  if (employee.plafonOverride !== null && employee.plafonOverride >= 0) {
    return { plafon: employee.plafonOverride, sumber: 'Override Khusus Karyawan' };
  }
  if (config.byDepartemen[employee.departemen] !== undefined) {
    return {
      plafon: config.byDepartemen[employee.departemen],
      sumber: `Standar Dept. ${employee.departemen}`,
    };
  }
  if (config.byGolongan[employee.golongan] !== undefined) {
    return {
      plafon: config.byGolongan[employee.golongan],
      sumber: `Standar ${employee.golongan}`,
    };
  }
  return { plafon: config.defaultPlafon, sumber: 'Default UCIL (Usaha Kecil)' };
}

/**
 * Menghitung plafon realtime untuk karyawan pada bulan pemotongan tertentu.
 * Menggabungkan seluruh pesanan aktif (status !== 'Dibatalkan') pada bulanPemotongan yang sama.
 */
export function calculatePlafonSummary(
  employee: Employee,
  orders: Order[],
  config: PlafonConfig,
  bulanPemotongan: string
): PlafonSummary {
  const { plafon, sumber } = resolveEmployeePlafon(employee, config);
  const terpakai = orders
    .filter(
      (o) =>
        o.employeeId === employee.id &&
        o.bulanPemotongan === bulanPemotongan &&
        o.status !== 'Dibatalkan'
    )
    .reduce((sum, o) => sum + o.total, 0);

  const sisa = Math.max(0, plafon - terpakai);
  const persentaseTerpakai = plafon > 0 ? Math.round((terpakai / plafon) * 100) : 0;

  return {
    plafon,
    sumberPlafon: sumber,
    terpakai,
    sisa,
    persentaseTerpakai,
  };
}

/**
 * Mengevaluasi status efektif periode berdasarkan status manual Admin
 * serta rentang jadwal tanggal buka dan tanggal tutup order.
 */
export function getPeriodEffectiveStatus(
  period: OrderPeriod,
  nowMs: number = Date.now()
): PeriodScheduleState {
  if (period.status === 'Tutup') {
    return 'Sudah Tutup';
  }
  const openMs = period.tanggalBuka ? new Date(period.tanggalBuka).getTime() : NaN;
  const closeMs = period.batasOrder ? new Date(period.batasOrder).getTime() : NaN;

  if (!Number.isNaN(openMs) && nowMs < openMs) {
    return 'Belum Buka';
  }
  if (!Number.isNaN(closeMs) && nowMs > closeMs) {
    return 'Sudah Tutup';
  }
  return 'Buka';
}

/**
 * Memilih periode utama untuk ditampilkan di portal karyawan:
 * 1. Periode yang sedang aktif dibuka (Buka)
 * 2. Periode terdekat yang dijadwalkan akan dibuka (Belum Buka)
 * 3. Periode terbaru sebagai fallback
 */
export function selectPrimaryPeriod(
  periods: OrderPeriod[],
  nowMs: number = Date.now()
): OrderPeriod | null {
  if (periods.length === 0) return null;

  const openPeriod = periods.find((p) => getPeriodEffectiveStatus(p, nowMs) === 'Buka');
  if (openPeriod) return openPeriod;

  const upcomingPeriods = periods
    .filter((p) => getPeriodEffectiveStatus(p, nowMs) === 'Belum Buka')
    .sort((a, b) => new Date(a.tanggalBuka).getTime() - new Date(b.tanggalBuka).getTime());
  if (upcomingPeriods.length > 0) return upcomingPeriods[0];

  return periods[0];
}

/**
 * Menghitung kuota bulanan karyawan (aturan: maksimal 1 kali order & 1 paket per bulan).
 * Pesanan berstatus 'Dibatalkan' otomatis mengembalikan kuota karyawan.
 */
export function calculateMonthlyQuota(
  employeeId: string,
  orders: Order[],
  bulanPemotongan: string
): MonthlyQuotaSummary {
  const activeOrder =
    orders.find(
      (o) =>
        o.employeeId === employeeId &&
        o.bulanPemotongan === bulanPemotongan &&
        o.status !== 'Dibatalkan'
    ) || null;

  return {
    bulanPemotongan,
    maksOrder: 1,
    maksPaket: 1,
    sudahOrder: Boolean(activeOrder),
    activeOrder,
    sisaKuota: activeOrder ? 0 : 1,
  };
}

/**
 * Rekap Order Vendor: menghitung kebutuhan total per item dari seluruh pesanan aktif
 * di suatu periode menggunakan snapshot komposisi pada saat pemesanan.
 */
export function calculateVendorRecap(orders: Order[], periodId?: string): VendorRecapRow[] {
  const filteredOrders = orders.filter(
    (o) => o.status !== 'Dibatalkan' && (!periodId || periodId === 'ALL' || o.periodId === periodId)
  );

  const map = new Map<string, VendorRecapRow>();

  for (const order of filteredOrders) {
    for (const orderItem of order.items) {
      for (const comp of orderItem.komposisiSnapshot) {
        const qtyNeeded = orderItem.qty * comp.qtyPerPaket;
        const existing = map.get(comp.itemId);
        if (existing) {
          existing.totalQty += qtyNeeded;
          existing.estimasiBiaya = existing.totalQty * existing.hargaBeliVendor;
        } else {
          map.set(comp.itemId, {
            itemId: comp.itemId,
            namaItem: comp.namaItem,
            satuan: comp.satuan,
            totalQty: qtyNeeded,
            hargaBeliVendor: comp.hargaBeliVendor,
            estimasiBiaya: qtyNeeded * comp.hargaBeliVendor,
          });
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.namaItem.localeCompare(b.namaItem));
}

/**
 * Rekap Potongan Gaji untuk HRD/Payroll: agregasi per karyawan dalam periode atau bulan pemotongan.
 * Pesanan berstatus 'Dibatalkan' otomatis dikecualikan.
 */
export function calculatePayrollRecap(orders: Order[], periodId?: string): PayrollRecapRow[] {
  const filteredOrders = orders.filter(
    (o) => o.status !== 'Dibatalkan' && (!periodId || periodId === 'ALL' || o.periodId === periodId)
  );

  const map = new Map<string, PayrollRecapRow>();

  for (const order of filteredOrders) {
    const key = `${order.employeeId}__${order.bulanPemotongan}`;
    const existing = map.get(key);
    if (existing) {
      existing.jumlahPesanan += 1;
      existing.totalPotongan += order.total;
    } else {
      map.set(key, {
        employeeId: order.employeeId,
        nik: order.employeeNik,
        nama: order.employeeNama,
        departemen: order.employeeDepartemen,
        bulanPemotongan: order.bulanPemotongan,
        jumlahPesanan: 1,
        totalPotongan: order.total,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.nik.localeCompare(b.nik));
}

/**
 * Menghasilkan nomor invoice unik berformat INV-YYYYMM-0001
 */
export function generateInvoiceNumber(orders: Order[], bulanPemotongan: string): string {
  const ym = bulanPemotongan.replace('-', '');
  const prefix = `INV-${ym}-`;
  let maxSeq = 0;
  for (const o of orders) {
    if (o.nomorInvoice.startsWith(prefix)) {
      const seqPart = Number(o.nomorInvoice.slice(prefix.length));
      if (!Number.isNaN(seqPart) && seqPart > maxSeq) {
        maxSeq = seqPart;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function buildVendorWhatsAppText(
  periodName: string,
  rows: VendorRecapRow[]
): string {
  const totalEstimasi = rows.reduce((s, r) => s + r.estimasiBiaya, 0);
  const lines = [
    `*ORDER PENGADAAN UCIL (USAHA KECIL)*`,
    `Periode: ${periodName}`,
    `Tanggal Rekap: ${formatTanggalIndonesia(new Date().toISOString(), false)}`,
    ``,
    `*Rincian Kebutuhan Barang:*`,
    ...rows.map(
      (r, idx) =>
        `${idx + 1}. ${r.namaItem}: *${r.totalQty} ${r.satuan}* (Est. ${formatRupiah(
          r.estimasiBiaya
        )})`
    ),
    ``,
    `Total Estimasi Nilai Belanja: *${formatRupiah(totalEstimasi)}*`,
    `Mohon konfirmasi ketersediaan & jadwal pengiriman ke gudang UCIL (Usaha Kecil). Terima kasih.`,
  ];
  return lines.join('\n');
}
