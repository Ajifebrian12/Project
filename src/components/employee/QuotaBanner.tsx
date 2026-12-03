import { CheckCircle2, FileText, PackageCheck } from 'lucide-react';
import { MonthlyQuotaSummary, Order } from '../../types/koperasi';
import { formatBulanIndonesia } from '../../lib/koperasiEngine';

interface QuotaBannerProps {
  quota: MonthlyQuotaSummary;
  onOpenInvoice?: (order: Order) => void;
}

export function QuotaBanner({ quota, onOpenInvoice }: QuotaBannerProps) {
  const activeOrder = quota.activeOrder;
  const activePkgName = activeOrder?.items[0]?.namaPaket;

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
        quota.sudahOrder
          ? 'bg-amber-50/70 border-amber-200'
          : 'bg-white border-[#E2E8E5]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              quota.sudahOrder
                ? 'bg-amber-100 text-amber-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {quota.sudahOrder ? (
              <PackageCheck className="w-5 h-5" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Kuota Pesanan · {formatBulanIndonesia(quota.bulanPemotongan)}
              </span>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  quota.sudahOrder ? 'text-amber-800' : 'text-emerald-700'
                }`}
              >
                {quota.sudahOrder
                  ? 'Terpakai (1/1 Paket)'
                  : 'Tersedia (Sisa 1 Paket)'}
              </span>
            </div>

            {quota.sudahOrder && activeOrder ? (
              <p className="text-xs sm:text-sm text-amber-900 mt-1 leading-relaxed">
                Anda sudah memesan <strong>{activePkgName || '1 Paket'}</strong> (
                <span className="font-mono font-semibold">{activeOrder.nomorInvoice}</span>).
                Setiap karyawan dibatasi 1 kali order (1 paket) per bulan.
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                Aturan pemesanan: maksimal <strong>1 kali order</strong> dan{' '}
                <strong>1 paket</strong> per karyawan dalam 1 bulan. Pembayaran melalui potong gaji bulanan.
              </p>
            )}
          </div>
        </div>

        {quota.sudahOrder && activeOrder && onOpenInvoice && (
          <button
            type="button"
            onClick={() => onOpenInvoice(activeOrder)}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-amber-300 bg-white hover:bg-amber-50 text-xs font-semibold text-amber-900 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span>Lihat Invoice</span>
          </button>
        )}
      </div>
    </div>
  );
}
