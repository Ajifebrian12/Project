import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Check,
  PackageOpen,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  ItemMaster,
  MonthlyQuotaSummary,
  Order,
  OrderPeriod,
  PackageProduct,
  PeriodScheduleState,
} from '../../types/koperasi';
import {
  formatRupiah,
  formatTanggalIndonesia,
} from '../../lib/koperasiEngine';
import { QuotaBanner } from './QuotaBanner';

interface EmployeeCatalogProps {
  packages: PackageProduct[];
  items: ItemMaster[];
  activePeriod: OrderPeriod | null;
  periodScheduleState: PeriodScheduleState;
  quotaSummary: MonthlyQuotaSummary;
  selectedPackageId: string | null;
  onSelectPackage: (packageId: string | null) => void;
  onGoCheckout: () => void;
  onOpenInvoice: (order: Order) => void;
}

export function EmployeeCatalog({
  packages,
  items,
  activePeriod,
  periodScheduleState,
  quotaSummary,
  selectedPackageId,
  onSelectPackage,
  onGoCheckout,
  onOpenInvoice,
}: EmployeeCatalogProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const activePackages = packages.filter((p) => p.aktif);

  const selectedPkg = activePackages.find((p) => p.id === selectedPackageId) || null;
  const isPeriodOpen = periodScheduleState === 'Buka';
  const canOrder = isPeriodOpen && !quotaSummary.sudahOrder;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Katalog Paket Kebutuhan Pokok</h1>
          <p className="text-sm text-slate-600 mt-1">
            {activePeriod
              ? `${activePeriod.nama} · Setiap karyawan dibatasi 1 kali order (1 paket) per bulan.`
              : 'Belum ada periode pre-order yang dibuka saat ini.'}
          </p>
        </div>
        {selectedPkg && canOrder && (
          <button
            type="button"
            onClick={onGoCheckout}
            className="min-h-[46px] px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              Lanjut Checkout (1 Paket · {formatRupiah(selectedPkg.hargaJual)})
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Ringkasan Kuota Bulanan */}
      <QuotaBanner quota={quotaSummary} onOpenInvoice={onOpenInvoice} />

      {periodScheduleState === 'Belum Buka' && activePeriod && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
          <CalendarClock className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <strong>Jadwal Pemesanan Belum Dibuka.</strong> Order untuk periode ini mulai dibuka
            pada <strong>{formatTanggalIndonesia(activePeriod.tanggalBuka)}</strong> hingga{' '}
            <strong>{formatTanggalIndonesia(activePeriod.batasOrder)}</strong>.
          </div>
        </div>
      )}

      {periodScheduleState === 'Sudah Tutup' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <strong>Periode Pemesanan Ditutup.</strong> Pesanan baru hanya dapat dibuat pada jadwal
            buka order yang ditentukan oleh Admin.
          </div>
        </div>
      )}

      {activePackages.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-12 text-center">
          <PackageOpen className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">Belum ada paket sembako aktif.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activePackages.map((pkg) => {
            const isSelected = selectedPackageId === pkg.id && canOrder;
            const imgFailed = failedImages[pkg.id];

            return (
              <article
                key={pkg.id}
                className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors ${
                  isSelected
                    ? 'border-emerald-600 ring-1 ring-emerald-600/20'
                    : 'border-[#E2E8E5] hover:border-emerald-300'
                }`}
              >
                <div>
                  {/* Foto Paket */}
                  <div className="aspect-[4/3] w-full bg-[#F1F5F3] relative overflow-hidden">
                    {!imgFailed && pkg.fotoUrl ? (
                      <img
                        src={pkg.fotoUrl}
                        alt={pkg.nama}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [pkg.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 to-slate-100 text-emerald-700 p-4 text-center">
                        <PackageOpen className="w-10 h-10 mb-2 opacity-70" />
                        <span className="text-xs font-medium">{pkg.nama}</span>
                      </div>
                    )}
                  </div>

                  {/* Detail Paket & Daftar Isi */}
                  <div className="p-5 space-y-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{pkg.nama}</h2>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {pkg.deskripsi}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-xs font-semibold text-slate-700 mb-1.5">
                        Daftar Isi Paket:
                      </div>
                      <ul className="space-y-1 text-xs text-slate-600">
                        {pkg.komposisi.map((comp) => {
                          const master = items.find((i) => i.id === comp.itemId);
                          if (!master) return null;
                          return (
                            <li
                              key={comp.itemId}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="truncate">{master.nama}</span>
                              <span className="font-medium text-slate-800 tabular-nums shrink-0">
                                {comp.qty} {master.satuan}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Harga & Tombol Pilih 1 Paket */}
                <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-slate-500">Harga (Maks. 1 Paket)</span>
                    <span className="text-xl font-bold text-emerald-800 tabular-nums">
                      {formatRupiah(pkg.hargaJual)}
                    </span>
                  </div>

                  {!isSelected ? (
                    <button
                      type="button"
                      disabled={!canOrder}
                      onClick={() => onSelectPackage(pkg.id)}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span>
                        {quotaSummary.sudahOrder
                          ? 'Kuota Bulan Ini Terpakai'
                          : !isPeriodOpen
                          ? periodScheduleState === 'Belum Buka'
                            ? 'Belum Dibuka'
                            : 'Periode Ditutup'
                          : selectedPkg
                          ? 'Ganti ke Paket Ini'
                          : 'Pilih Paket Ini'}
                      </span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectPackage(null)}
                        aria-label={`Batalkan pilihan ${pkg.nama}`}
                        className="h-[46px] px-3 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                        <span>Batal</span>
                      </button>
                      <button
                        type="button"
                        onClick={onGoCheckout}
                        className="flex-1 min-h-[46px] px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-4 h-4" />
                        <span>Terpilih · Checkout</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
