import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Employee,
  Order,
  PayrollRecapRow,
  PlafonConfig,
  VendorRecapRow,
} from '../types/koperasi';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
  resolveEmployeePlafon,
} from './koperasiEngine';

export function downloadInvoicePdf(order: Order): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header band
  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, 210, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('UCIL (USAHA KECIL)', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Bukti Pemesanan Pre-Order & Persetujuan Potong Gaji Bulanan', 14, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(order.nomorInvoice, 196, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Status: ${order.status}`, 196, 22, { align: 'right' });

  // Metadata cards
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Data Karyawan', 14, 44);
  doc.text('Informasi Pemotongan', 112, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Nama       : ${order.employeeNama}`, 14, 51);
  doc.text(`NIK        : ${order.employeeNik}`, 14, 57);
  doc.text(`Departemen : ${order.employeeDepartemen}`, 14, 63);
  doc.text(`Email      : ${order.employeeEmail}`, 14, 69);

  doc.text(`Periode Order   : ${order.periodNama}`, 112, 51);
  doc.text(`Potong Gaji     : ${formatBulanIndonesia(order.bulanPemotongan)}`, 112, 57);
  doc.text(`Tanggal Pesan   : ${formatTanggalIndonesia(order.dibuatPada)}`, 112, 63);
  doc.text(`Metode Bayar    : Potong Gaji Bulanan`, 112, 69);

  const tableBody = order.items.map((item, idx) => {
    const rincian = item.komposisiSnapshot
      .map((c) => `${c.namaItem} (${c.qtyPerPaket * item.qty} ${c.satuan})`)
      .join(', ');
    return [
      String(idx + 1),
      `${item.namaPaket}\nIsi: ${rincian}`,
      String(item.qty),
      formatRupiah(item.hargaSatuan),
      formatRupiah(item.subtotal),
    ];
  });

  autoTable(doc, {
    startY: 78,
    head: [['No', 'Paket & Rincian Item', 'Qty', 'Harga Satuan', 'Subtotal']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [21, 128, 61],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    styles: {
      fontSize: 9,
      cellPadding: 3.5,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 92 },
      2: { cellWidth: 16, halign: 'center' },
      3: { cellWidth: 32, halign: 'right' },
      4: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 130;

  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(254, 215, 170);
  doc.roundedRect(14, finalY + 8, 182, 20, 3, 3, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(154, 52, 18);
  doc.text(`Total Potongan Gaji (${formatBulanIndonesia(order.bulanPemotongan)})`, 20, finalY + 16);
  doc.setFontSize(8.5);
  doc.text('Karyawan telah menyetujui pemotongan gaji sesuai nominal tertera.', 20, finalY + 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(234, 88, 12);
  doc.text(formatRupiah(order.total), 190, finalY + 20, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Dokumen ini dibuat otomatis oleh sistem UCIL (Usaha Kecil) dan sah sebagai bukti potong gaji.',
    14,
    284
  );

  doc.save(`${order.nomorInvoice}.pdf`);
}

export function exportVendorRecapExcel(periodName: string, rows: VendorRecapRow[]): void {
  const totalBiaya = rows.reduce((s, r) => s + r.estimasiBiaya, 0);
  const sheetData = [
    ['REKAP ORDER VENDOR — UCIL (USAHA KECIL)'],
    [`Periode: ${periodName}`],
    [`Dicetak: ${formatTanggalIndonesia(new Date().toISOString())}`],
    [],
    ['No', 'Nama Item', 'Total Qty', 'Satuan', 'Harga Beli Vendor', 'Estimasi Biaya'],
    ...rows.map((r, i) => [
      i + 1,
      r.namaItem,
      r.totalQty,
      r.satuan,
      r.hargaBeliVendor,
      r.estimasiBiaya,
    ]),
    [],
    ['', 'TOTAL ESTIMASI BELANJA VENDOR', '', '', '', totalBiaya],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 32 },
    { wch: 12 },
    { wch: 10 },
    { wch: 20 },
    { wch: 22 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Vendor');
  XLSX.writeFile(wb, `Rekap-Vendor-${periodName.replace(/[^a-zA-Z0-9]+/g, '-')}.xlsx`);
}

export function exportVendorRecapPdf(periodName: string, rows: VendorRecapRow[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalBiaya = rows.reduce((s, r) => s + r.estimasiBiaya, 0);

  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('REKAP ORDER KEBUTUHAN VENDOR', 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`UCIL (Usaha Kecil) · ${periodName}`, 14, 19);

  autoTable(doc, {
    startY: 34,
    head: [['No', 'Nama Item', 'Total Qty', 'Satuan', 'Harga Vendor', 'Estimasi Biaya']],
    body: rows.map((r, i) => [
      String(i + 1),
      r.namaItem,
      String(r.totalQty),
      r.satuan,
      formatRupiah(r.hargaBeliVendor),
      formatRupiah(r.estimasiBiaya),
    ]),
    foot: [['', 'TOTAL ESTIMASI BELANJA VENDOR', '', '', '', formatRupiah(totalBiaya)]],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 9 },
    footStyles: { fillColor: [241, 245, 243], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'center' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  doc.save(`Rekap-Vendor-${periodName.replace(/[^a-zA-Z0-9]+/g, '-')}.pdf`);
}

export function exportPayrollRecapExcel(
  periodName: string,
  rows: PayrollRecapRow[],
  format: 'xlsx' | 'csv' = 'xlsx'
): void {
  const totalPotongan = rows.reduce((s, r) => s + r.totalPotongan, 0);
  const sheetData = [
    ['NIK', 'Nama Karyawan', 'Departemen', 'Bulan Pemotongan', 'Jumlah Pesanan', 'Total Potongan (Rp)'],
    ...rows.map((r) => [
      r.nik,
      r.nama,
      r.departemen,
      formatBulanIndonesia(r.bulanPemotongan),
      r.jumlahPesanan,
      r.totalPotongan,
    ]),
    ['', 'TOTAL POTONGAN GAJI', '', '', rows.reduce((s, r) => s + r.jumlahPesanan, 0), totalPotongan],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 18 },
    { wch: 20 },
    { wch: 16 },
    { wch: 22 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Potongan Gaji');
  const safeName = periodName.replace(/[^a-zA-Z0-9]+/g, '-');
  if (format === 'csv') {
    XLSX.writeFile(wb, `Rekap-Potongan-Gaji-${safeName}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `Rekap-Potongan-Gaji-${safeName}.xlsx`);
  }
}

export function exportPayrollRecapPdf(periodName: string, rows: PayrollRecapRow[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalPotongan = rows.reduce((s, r) => s + r.totalPotongan, 0);

  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('REKAP POTONGAN GAJI KARYAWAN (HRD / PAYROLL)', 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`UCIL (Usaha Kecil) · ${periodName}`, 14, 19);

  autoTable(doc, {
    startY: 34,
    head: [['NIK', 'Nama Karyawan', 'Departemen', 'Bulan Potongan', 'Order', 'Total Potongan']],
    body: rows.map((r) => [
      r.nik,
      r.nama,
      r.departemen,
      formatBulanIndonesia(r.bulanPemotongan),
      String(r.jumlahPesanan),
      formatRupiah(r.totalPotongan),
    ]),
    foot: [['', 'TOTAL KESELURUHAN POTONGAN GAJI', '', '', '', formatRupiah(totalPotongan)]],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61], textColor: 255, fontSize: 9 },
    footStyles: { fillColor: [255, 247, 237], textColor: [154, 52, 18], fontStyle: 'bold', fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: {
      4: { halign: 'center' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  doc.save(`Rekap-Potongan-Gaji-${periodName.replace(/[^a-zA-Z0-9]+/g, '-')}.pdf`);
}

export function downloadEmployeesExcel(employees: Employee[]): void {
  const rows = employees
    .filter((e) => e.role === 'karyawan')
    .map((e) => ({
      NIK: e.nik,
      Nama: e.nama,
      Email: e.email,
      Departemen: e.departemen,
      Golongan: e.golongan,
      Status: e.aktif ? 'Aktif' : 'Nonaktif',
    }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 34 },
    { wch: 18 },
    { wch: 15 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Karyawan');
  XLSX.writeFile(wb, 'Data-Karyawan-UCIL.xlsx');
}

export function downloadPlafonTemplateExcel(
  employees: Employee[],
  config: PlafonConfig
): void {
  const rows = employees
    .filter((e) => e.role === 'karyawan')
    .map((e) => {
      const resolved = resolveEmployeePlafon(e, config);
      return {
        NIK: e.nik,
        Nama: e.nama,
        Email: e.email,
        Departemen: e.departemen,
        Golongan: e.golongan,
        PlafonBulanan: resolved.plafon,
        Status: e.aktif ? 'Aktif' : 'Nonaktif',
      };
    });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 34 },
    { wch: 18 },
    { wch: 15 },
    { wch: 16 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template Plafon');
  XLSX.writeFile(wb, 'Template-Plafon-Karyawan.xlsx');
}

export function downloadEmployeeImportTemplateExcel(): void {
  const sampleRows = [
    {
      NIK: '102411',
      Nama: 'Andi Saputra',
      Email: 'andi.saputra@perusahaan.co.id',
      Departemen: 'Produksi',
      Golongan: 'Golongan II',
      Password: '123',
      Status: 'Aktif',
    },
    {
      NIK: '102412',
      Nama: 'Lina Marlina',
      Email: 'lina.marlina@perusahaan.co.id',
      Departemen: 'Keuangan',
      Golongan: 'Golongan III',
      Password: '123',
      Status: 'Aktif',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 32 },
    { wch: 18 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Karyawan');
  XLSX.writeFile(wb, 'Template-Import-Data-Karyawan.xlsx');
}

export interface ImportedEmployeeRow {
  nik: string;
  nama?: string;
  email?: string;
  departemen?: string;
  golongan?: string;
  password?: string;
  plafonBulanan?: number;
  aktif?: boolean;
}

function getField(row: Record<string, unknown>, candidates: string[]): unknown {
  const entries = Object.entries(row);
  for (const key of candidates) {
    const found = entries.find(([k]) => k.trim().toLowerCase() === key.toLowerCase());
    if (found && found[1] !== undefined && String(found[1]).trim() !== '') {
      return found[1];
    }
  }
  return undefined;
}

export async function parseEmployeePlafonExcel(file: File): Promise<ImportedEmployeeRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

  return rawRows
    .map((row) => {
      const nikRaw = getField(row, ['NIK', 'No Induk', 'Nomor Induk']);
      const nik = nikRaw !== undefined ? String(nikRaw).trim() : '';
      if (!nik) return null;

      const namaRaw = getField(row, ['Nama', 'Nama Karyawan', 'Nama Lengkap']);
      const emailRaw = getField(row, ['Email', 'Alamat Email']);
      const deptRaw = getField(row, ['Departemen', 'Divisi', 'Bagian']);
      const golRaw = getField(row, ['Golongan', 'Grade']);
      const passRaw = getField(row, ['Password', 'Kata Sandi', 'Sandi']);
      const plafonRaw = getField(row, ['PlafonBulanan', 'Plafon', 'Plafon Bulanan', 'Limit']);
      const statusRaw = String(getField(row, ['Status', 'Aktif']) ?? 'Aktif').toLowerCase();

      const cleanedPlafonNum =
        plafonRaw !== undefined
          ? Number(String(plafonRaw).replace(/[^0-9.-]/g, ''))
          : NaN;
      const parsedPlafon =
        plafonRaw !== undefined && !Number.isNaN(cleanedPlafonNum)
          ? cleanedPlafonNum
          : undefined;

      return {
        nik,
        nama: namaRaw !== undefined ? String(namaRaw).trim() : undefined,
        email: emailRaw !== undefined ? String(emailRaw).trim() : undefined,
        departemen: deptRaw !== undefined ? String(deptRaw).trim() : undefined,
        golongan: golRaw !== undefined ? String(golRaw).trim() : undefined,
        password: passRaw !== undefined ? String(passRaw).trim() : undefined,
        plafonBulanan: parsedPlafon,
        aktif: statusRaw !== 'nonaktif' && statusRaw !== 'false' && statusRaw !== '0',
      } as ImportedEmployeeRow;
    })
    .filter((r): r is ImportedEmployeeRow => r !== null);
}
