export type UserRole = 'karyawan' | 'admin';

export type UnitSatuan = 'kg' | 'liter' | 'pcs';

export type PeriodStatus = 'Buka' | 'Tutup';

export type PeriodScheduleState = 'Buka' | 'Belum Buka' | 'Sudah Tutup';

export type OrderStatus =
  | 'Dipesan'
  | 'Dipesan ke Vendor'
  | 'Siap Diambil'
  | 'Selesai'
  | 'Dibatalkan';

export interface ItemMaster {
  id: string;
  nama: string;
  satuan: UnitSatuan;
  hargaBeliVendor: number;
}

export interface PackageComposition {
  itemId: string;
  qty: number;
}

export interface PackageProduct {
  id: string;
  nama: string;
  deskripsi: string;
  fotoUrl: string;
  hargaJual: number;
  aktif: boolean;
  komposisi: PackageComposition[];
}

export interface OrderPeriod {
  id: string;
  nama: string;
  status: PeriodStatus;
  tanggalBuka: string; // ISO string — jadwal mulai buka order
  batasOrder: string; // ISO string — jadwal batas akhir/tutup order
  bulanPemotongan: string; // YYYY-MM
  dibuatPada: string;
}

export interface Employee {
  id: string;
  nik: string;
  password: string;
  nama: string;
  email: string;
  departemen: string;
  golongan: string;
  role: UserRole;
  plafonOverride: number | null; // null = ikuti aturan departemen/default
  aktif: boolean;
  mustChangePassword?: boolean;
  passwordUpdatedAt?: string | null;
}

export interface PlafonConfig {
  defaultPlafon: number;
  byDepartemen: Record<string, number>;
  byGolongan: Record<string, number>;
}

export interface PlafonAuditLog {
  id: string;
  employeeId: string;
  employeeNama: string;
  employeeNik: string;
  diubahOleh: string;
  diubahPada: string;
  nilaiLama: number;
  nilaiBaru: number;
  keterangan: string;
}

export interface OrderItemSnapshot {
  packageId: string;
  namaPaket: string;
  hargaSatuan: number;
  qty: number;
  subtotal: number;
  komposisiSnapshot: {
    itemId: string;
    namaItem: string;
    satuan: UnitSatuan;
    hargaBeliVendor: number;
    qtyPerPaket: number;
  }[];
}

export interface Order {
  id: string;
  nomorInvoice: string; // INV-YYYYMM-0001
  periodId: string;
  periodNama: string;
  bulanPemotongan: string; // YYYY-MM
  employeeId: string;
  employeeNik: string;
  employeeNama: string;
  employeeEmail: string;
  employeeDepartemen: string;
  items: OrderItemSnapshot[];
  total: number;
  status: OrderStatus;
  agreedPayrollDeduction: boolean;
  dibuatPada: string;
  diperbaruiPada: string;
}

export interface EmailLog {
  id: string;
  orderId: string;
  nomorInvoice: string;
  toEmail: string;
  toNama: string;
  subject: string;
  provider: 'demo' | 'resend' | 'smtp';
  status: 'Terkirim (Simulasi)' | 'Terkirim' | 'Gagal';
  sentAt: string;
  htmlPreview: string;
  attachmentName: string;
}

export type BannerFitMode = 'cover' | 'contain' | 'fill';

export type BannerPosition =
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'left'
  | 'center'
  | 'right'
  | 'bottom-left'
  | 'bottom'
  | 'bottom-right';

export interface LoginAppearanceConfig {
  bannerUrl: string;
  bannerOpacity: number;
  bannerFit: BannerFitMode;
  bannerScale: number;
  bannerPosition: BannerPosition;
  logoText: string;
  logoImageUrl: string | null;
  organizationHeader: string;
  title: string;
  description: string;
  highlights: string[];
}

export interface KoperasiStoreState {
  items: ItemMaster[];
  packages: PackageProduct[];
  periods: OrderPeriod[];
  employees: Employee[];
  orders: Order[];
  plafonConfig: PlafonConfig;
  plafonLogs: PlafonAuditLog[];
  emailLogs: EmailLog[];
  loginBannerUrl: string;
  loginAppearance: LoginAppearanceConfig;
}

export interface PlafonSummary {
  plafon: number;
  sumberPlafon: string;
  terpakai: number;
  sisa: number;
  persentaseTerpakai: number;
}

export interface MonthlyQuotaSummary {
  bulanPemotongan: string;
  maksOrder: number;
  maksPaket: number;
  sudahOrder: boolean;
  activeOrder: Order | null;
  sisaKuota: number;
}

export interface VendorRecapRow {
  itemId: string;
  namaItem: string;
  satuan: UnitSatuan;
  totalQty: number;
  hargaBeliVendor: number;
  estimasiBiaya: number;
}

export interface PayrollRecapRow {
  employeeId: string;
  nik: string;
  nama: string;
  departemen: string;
  bulanPemotongan: string;
  jumlahPesanan: number;
  totalPotongan: number;
}
