import { useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  RefreshCw,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {
  EmailLog,
  ItemMaster,
  MonthlyQuotaSummary,
  Order,
  OrderPeriod,
  PackageProduct,
  PeriodScheduleState,
} from '../../types/koperasi';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
} from '../../lib/koperasiEngine';
import { downloadInvoicePdf } from '../../lib/exportHelpers';
import { QuotaBanner } from './QuotaBanner';

interface EmployeeCheckoutProps {
  authToken: string;
  employeeEmail: string;
  packages: PackageProduct[];
  items: ItemMaster[];
  activePeriod: OrderPeriod | null;
  periodScheduleState: PeriodScheduleState;
  quotaSummary: MonthlyQuotaSummary;
  selectedPackageId: string | null;
  onClearSelection: () => void;
  onOrderCreated: (order: Order, emailLog: EmailLog | null) => void;
  onOpenInvoice: (order: Order) => void;
  onOpenEmailPreview: (order: Order, emailLog?: EmailLog) => void;
  onBackToCatalog: () => void;
  onBackToHome: () => void;
}

export function EmployeeCheckout({
  authToken,
  employeeEmail,
  packages,
  items,
  activePeriod,
  periodScheduleState,
  quotaSummary,
  selectedPackageId,
  onClearSelection,
  onOrderCreated,
  onOpenInvoice,
  onOpenEmailPreview,
  onBackToCatalog,
  onBackToHome,
}: EmployeeCheckoutProps) {
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    order: Order;
    emailLog: EmailLog | null;
  } | null>(null);

  const selectedPkg =
    packages.find((p) => p.id === selectedPackageId && p.aktif) || null;
  const isPeriodOpen = periodScheduleState === 'Buka';
  const quotaUsed = quotaSummary.sudahOrder;

  async function handleSubmitOrder() {
    if (!activePeriod || !isPeriodOpen) {
      setError(
        periodScheduleState === 'Belum Buka' && activePeriod
          ? `Periode pemesanan belum dibuka. Order dibuka pada ${formatTanggalIndonesia(
              activePeriod.tanggalBuka
            )}.`
          : 'Periode pemesanan sedang ditutup.'
      );
      return;
    }
    if (quotaUsed) {
      setError(
        'Anda sudah mencapai batas maksimal 1 kali pemesanan (1 paket) pada bulan ini.'
      );
      return;
    }
    if (!selectedPkg) {
      setError('Silakan pilih 1 paket dari katalog terlebih dahulu.');
      return;
    }
    if (!agreed) {
      setError('Centang kotak persetujuan potong gaji sebelum membuat pesanan.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          periodId: activePeriod.id,
          items: [{ packageId: selectedPkg.id, qty: 1 }],
          agreedPayrollDeduction: agreed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Pesanan gagal dibuat. Silakan periksa kembali data Anda.');
        return;
      }

      setSubmittedResult({ order: data.order, emailLog: data.emailLog });
      onOrderCreated(data.order, data.emailLog);
    } catch {
      setError('Terjadi gangguan koneksi saat mengirim pesanan.');
    } finally {
      setSubmitting(false);
    }
  }

  // Halaman Sukses Setelah Submit
  if (submittedResult) {
    const { order, emailLog } = submittedResult;
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-[#E2E8E5] p-6 sm:p-10 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-slate-900">Pesanan Berhasil Dibuat!</h1>
          <p className="text-base font-medium text-emerald-800">
            {employeeEmail.trim()
              ? `Invoice telah dikirim ke email Anda (${employeeEmail}).`
              : 'Pesanan Anda telah tercatat. Unduh Invoice PDF di bawah sebagai bukti pemesanan.'}
          </p>
          <p className="text-sm text-slate-600">
            Nomor Invoice:{' '}
            <span className="font-mono font-bold text-slate-900">{order.nomorInvoice}</span> · Total{' '}
            <strong className="tabular-nums">{formatRupiah(order.total)}</strong> akan dipotong
            pada gaji bulan{' '}
            <strong>{formatBulanIndonesia(order.bulanPemotongan)}</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => downloadInvoicePdf(order)}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Invoice PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenEmailPreview(order, emailLog ?? undefined)}
            className="min-h-[48px] px-5 py-3 rounded-xl border border-emerald-600 text-emerald-800 hover:bg-emerald-50 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            <span>Lihat Preview Email</span>
          </button>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-4 text-sm">
          <button
            type="button"
            onClick={() => onOpenInvoice(order)}
            className="font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
          >
            Detail Invoice
          </button>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => {
              setSubmittedResult(null);
              onBackToHome();
            }}
            className="font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Checkout Pesanan</h1>
        <p className="text-sm text-slate-600 mt-1">
          Periksa rincian 1 paket pilihan Anda dan konfirmasi pemotongan gaji bulanan.
        </p>
      </div>

      {/* Ringkasan Kuota Bulanan */}
      <QuotaBanner quota={quotaSummary} onOpenInvoice={onOpenInvoice} />

      {!selectedPkg || quotaUsed ? (
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-10 text-center space-y-4">
          <ShoppingCart className="w-10 h-10 text-slate-400 mx-auto" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {quotaUsed
                ? 'Kuota pemesanan bulan ini sudah digunakan'
                : 'Belum ada paket yang dipilih'}
            </h2>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              {quotaUsed
                ? 'Setiap karyawan hanya dapat memesan 1 kali (1 paket) dalam 1 bulan. Anda dapat memeriksa detail pesanan Anda di Riwayat.'
                : 'Pilih 1 paket kebutuhan pokok dari katalog terlebih dahulu.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {quotaUsed && quotaSummary.activeOrder ? (
              <button
                type="button"
                onClick={() => onOpenInvoice(quotaSummary.activeOrder!)}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm cursor-pointer"
              >
                Lihat Invoice Pesanan Aktif
              </button>
            ) : (
              <button
                type="button"
                onClick={onBackToCatalog}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm cursor-pointer"
              >
                Buka Katalog Paket
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ringkasan 1 Paket Terpilih */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8E5] divide-y divide-slate-100">
            <div className="p-5 flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                Ringkasan Paket (1 Paket / Bulan)
              </h2>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ganti Paket</span>
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="text-base font-bold text-slate-900">{selectedPkg.nama}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedPkg.deskripsi}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="text-left sm:text-right">
                    <div className="text-xs text-slate-500">Jumlah: 1 Paket</div>
                    <div className="text-lg font-bold text-emerald-800 tabular-nums">
                      {formatRupiah(selectedPkg.hargaJual)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClearSelection}
                    aria-label={`Hapus pilihan ${selectedPkg.nama}`}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="bg-[#F8FAF9] rounded-xl border border-[#E2E8E5] p-4">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Rincian Isi Paket:
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {selectedPkg.komposisi.map((c) => {
                    const m = items.find((i) => i.id === c.itemId);
                    if (!m) return null;
                    return (
                      <li key={c.itemId} className="flex items-center justify-between gap-2">
                        <span>{m.nama}</span>
                        <span className="font-semibold text-slate-800 tabular-nums">
                          {c.qty} {m.satuan}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>

          {/* Panel Konfirmasi Potong Gaji */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6 space-y-5">
            <h2 className="text-base font-bold text-slate-900">Pembayaran &amp; Persetujuan</h2>

            {/* Metode Pembayaran Otomatis */}
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <CalendarCheck2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Potong Gaji Bulanan (Otomatis)</span>
              </div>
              <p className="text-xs text-emerald-800 leading-relaxed">
                Tidak ada pembayaran tunai. Total pesanan ini akan dipotong otomatis pada gaji bulan{' '}
                <strong>
                  {activePeriod ? formatBulanIndonesia(activePeriod.bulanPemotongan) : '-'}
                </strong>
                .
              </p>
            </div>

            <div className="space-y-2 text-sm pt-2 border-t border-slate-100">
              <div className="flex justify-between text-slate-600">
                <span>Kuota Bulanan</span>
                <span className="font-medium text-emerald-800">1 Paket (1× Order)</span>
              </div>
              <div className="flex justify-between items-baseline pt-2 border-t border-slate-100">
                <span className="font-semibold text-slate-900">Total Pesanan</span>
                <span className="text-2xl font-bold text-orange-600 tabular-nums">
                  {formatRupiah(selectedPkg.hargaJual)}
                </span>
              </div>
            </div>

            {!isPeriodOpen && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-2.5"
              >
                <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <span>
                  {periodScheduleState === 'Belum Buka' && activePeriod
                    ? `Jadwal order belum dibuka. Mulai dibuka pada ${formatTanggalIndonesia(
                        activePeriod.tanggalBuka
                      )}.`
                    : 'Periode pemesanan sudah ditutup.'}
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm"
              >
                {error}
              </div>
            )}

            {/* Checkbox Wajib */}
            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer select-none min-h-[52px]">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 w-5 h-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 shrink-0 cursor-pointer"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-800 leading-snug">
                Saya setuju total pesanan ini dipotong dari gaji saya.
              </span>
            </label>

            <button
              type="button"
              disabled={!isPeriodOpen || quotaUsed || !agreed || submitting}
              onClick={handleSubmitOrder}
              className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2 transition-all disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Membuat Pesanan...</span>
                </>
              ) : (
                <span>Buat Pesanan</span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
