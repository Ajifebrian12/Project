import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Package,
} from 'lucide-react';
import {
  MonthlyQuotaSummary,
  Order,
  OrderPeriod,
  PeriodScheduleState,
} from '../../types/koperasi';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
} from '../../lib/koperasiEngine';
import { OrderStatusBadge, PeriodStatusBadge } from '../StatusBadge';
import { QuotaBanner } from './QuotaBanner';

interface EmployeeHomeProps {
  employeeName: string;
  activePeriod: OrderPeriod | null;
  periodScheduleState: PeriodScheduleState;
  quotaSummary: MonthlyQuotaSummary;
  myOrders: Order[];
  onGoCatalog: () => void;
  onGoHistory: () => void;
  onOpenInvoice: (order: Order) => void;
}

function useCountdown(targetIso: string | undefined) {
  const [remaining, setRemaining] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    expired: false,
  });

  useEffect(() => {
    if (!targetIso) return;
    const update = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) {
        setRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / (1000 * 60)) % 60);
      const seconds = Math.floor((diff / 1000) % 60);
      setRemaining({ days, hours, minutes, seconds, expired: false });
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [targetIso]);

  return remaining;
}

export function EmployeeHome({
  employeeName,
  activePeriod,
  periodScheduleState,
  quotaSummary,
  myOrders,
  onGoCatalog,
  onGoHistory,
  onOpenInvoice,
}: EmployeeHomeProps) {
  const countdownTarget =
    periodScheduleState === 'Belum Buka'
      ? activePeriod?.tanggalBuka
      : periodScheduleState === 'Buka'
      ? activePeriod?.batasOrder
      : undefined;

  const countdown = useCountdown(countdownTarget);
  const recentOrders = myOrders.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Hero / Active Period Banner */}
      <div className="bg-white rounded-3xl border border-[#E2E8E5] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {activePeriod ? (
                <PeriodStatusBadge
                  status={activePeriod.status}
                  scheduleState={periodScheduleState}
                />
              ) : (
                <PeriodStatusBadge status="Tutup" scheduleState="Sudah Tutup" />
              )}
              <span className="text-xs text-slate-500">
                Selamat datang, <strong className="text-slate-800">{employeeName}</strong>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight text-balance">
              {activePeriod
                ? activePeriod.nama
                : 'Belum Ada Periode Pre-Order yang Dibuka'}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              {activePeriod && periodScheduleState === 'Buka'
                ? `Pesan 1 paket kebutuhan pokok pilihan Anda sebelum jadwal order ditutup. Pembayaran otomatis dipotong dari gaji bulan ${formatBulanIndonesia(
                    activePeriod.bulanPemotongan
                  )}.`
                : activePeriod && periodScheduleState === 'Belum Buka'
                ? `Periode pemesanan akan dibuka pada ${formatTanggalIndonesia(
                    activePeriod.tanggalBuka
                  )}. Siapkan pilihan paket Anda dari katalog.`
                : 'Saat ini seluruh periode pemesanan sedang ditutup. Anda tetap dapat memantau status pesanan dan mengunduh invoice di menu Riwayat.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={onGoCatalog}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              <Package className="w-5 h-5" />
              <span>Lihat Katalog Paket</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onGoHistory}
              className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Riwayat Pesanan ({myOrders.length})</span>
            </button>
          </div>
        </div>

        {/* Countdown & Schedule Panel */}
        <div className="lg:col-span-5 bg-emerald-800 text-white p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-2 text-emerald-100 text-sm font-medium">
            <CalendarClock className="w-4 h-4 shrink-0" />
            <span>
              {periodScheduleState === 'Belum Buka'
                ? 'Hitung Mundur Pembukaan Order'
                : 'Hitung Mundur Batas Tutup Order'}
            </span>
          </div>

          {activePeriod &&
          (periodScheduleState === 'Buka' || periodScheduleState === 'Belum Buka') &&
          !countdown.expired ? (
            <div className="grid grid-cols-4 gap-2.5 text-center">
              {[
                { label: 'Hari', val: countdown.days },
                { label: 'Jam', val: countdown.hours },
                { label: 'Menit', val: countdown.minutes },
                { label: 'Detik', val: countdown.seconds },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="bg-white/10 border border-white/15 rounded-2xl py-3 px-2"
                >
                  <div className="text-2xl sm:text-3xl font-bold tabular-nums font-mono">
                    {String(unit.val).padStart(2, '0')}
                  </div>
                  <div className="text-[11px] text-emerald-100 mt-1">{unit.label}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4 text-sm text-emerald-50">
              {activePeriod
                ? 'Jadwal pemesanan periode ini telah ditutup oleh Admin.'
                : 'Menunggu jadwal periode baru ditentukan oleh Admin UCIL (Usaha Kecil).'}
            </div>
          )}

          {activePeriod && (
            <div className="pt-3 border-t border-white/15 text-xs text-emerald-100 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span>Buka Order</span>
                <span className="font-medium text-white tabular-nums">
                  {formatTanggalIndonesia(activePeriod.tanggalBuka)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Tutup Order</span>
                <span className="font-medium text-white tabular-nums">
                  {formatTanggalIndonesia(activePeriod.batasOrder)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                <span>Potong Gaji</span>
                <span className="font-semibold text-white">
                  {formatBulanIndonesia(activePeriod.bulanPemotongan)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Ringkasan Kuota Bulanan */}
      <QuotaBanner quota={quotaSummary} onOpenInvoice={onOpenInvoice} />

      {/* Pesanan Terbaru */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Pesanan Terbaru Anda</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau status pengadaan hingga paket siap diambil di konter UCIL (Usaha Kecil).
            </p>
          </div>
          {myOrders.length > 0 && (
            <button
              type="button"
              onClick={onGoHistory}
              className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
            >
              Lihat Semua
            </button>
          )}
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Anda belum memiliki riwayat pesanan. Mulai pilih paket kebutuhan pokok di Katalog.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {order.nomorInvoice}
                    </span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {order.items.map((i) => `${i.namaPaket} ×${i.qty}`).join(', ')} ·{' '}
                    {formatTanggalIndonesia(order.dibuatPada, false)}
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatRupiah(order.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenInvoice(order)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Lihat Invoice
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info Cara Kerja Singkat */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            title: '1. Pilih 1 Paket per Bulan',
            desc: 'Setiap karyawan dapat memilih 1 paket kebutuhan pokok sesuai jadwal buka dan tutup order dari Admin.',
          },
          {
            title: '2. Potong Gaji Bulanan',
            desc: 'Pembayaran otomatis dipotong melalui gaji bulan berjalan tanpa transaksi tunai, lengkap dengan invoice PDF.',
          },
          {
            title: '3. Ambil Paket di UCIL (Usaha Kecil)',
            desc: 'Setelah periode ditutup & barang datang dari vendor, ambil paket Anda di konter UCIL.',
          },
        ].map((step) => (
          <div
            key={step.title}
            className="bg-white rounded-2xl border border-[#E2E8E5] p-5 flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{step.title}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
