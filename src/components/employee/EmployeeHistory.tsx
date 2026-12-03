import { useState } from 'react';
import { ClipboardList, Download, FileText, Loader2, XCircle } from 'lucide-react';
import { Order, OrderPeriod } from '../../types/koperasi';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
  getPeriodEffectiveStatus,
} from '../../lib/koperasiEngine';
import { downloadInvoicePdf } from '../../lib/exportHelpers';
import { OrderStatusBadge } from '../StatusBadge';

interface EmployeeHistoryProps {
  orders: Order[];
  periods: OrderPeriod[];
  onOpenInvoice: (order: Order) => void;
  onCancelOrder: (orderId: string) => Promise<void>;
}

export function EmployeeHistory({
  orders,
  periods,
  onOpenInvoice,
  onCancelOrder,
}: EmployeeHistoryProps) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  async function handleCancel(order: Order) {
    setCancellingId(order.id);
    try {
      await onCancelOrder(order.id);
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Riwayat Pesanan</h1>
        <p className="text-sm text-slate-600 mt-1">
          Daftar seluruh pesanan Anda beserta status pengadaan dan unduhan invoice PDF.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-12 text-center">
          <ClipboardList className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700">Belum ada riwayat pesanan.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const period = periods.find((p) => p.id === order.periodId);
            const isPeriodOpen = period ? getPeriodEffectiveStatus(period) === 'Buka' : false;
            const canCancel = isPeriodOpen && order.status !== 'Dibatalkan';

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-[#E2E8E5] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {order.nomorInvoice}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {order.periodNama} · {formatTanggalIndonesia(order.dibuatPada)} · Potong Gaji{' '}
                      {formatBulanIndonesia(order.bulanPemotongan)}
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-xs text-slate-500">Total Potongan</div>
                    <div className="text-lg font-bold text-slate-900 tabular-nums">
                      {formatRupiah(order.total)}
                    </div>
                  </div>
                </div>

                {/* Paket Snapshot */}
                <div className="bg-[#F8FAF9] rounded-xl border border-[#E2E8E5] p-3.5 space-y-2">
                  {order.items.map((item) => (
                    <div
                      key={item.packageId}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">{item.namaPaket}</span>{' '}
                        <span className="text-slate-500 tabular-nums">× {item.qty}</span>
                      </div>
                      <span className="font-medium text-slate-900 tabular-nums">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-slate-500">
                    {!isPeriodOpen && order.status !== 'Dibatalkan'
                      ? 'Periode sudah ditutup — pesanan tidak dapat diubah.'
                      : order.status === 'Dibatalkan'
                      ? 'Dibatalkan — kuota 1 paket bulan ini telah dikembalikan.'
                      : 'Masih dapat dibatalkan selama jadwal order masih dibuka.'}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancel(order)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {cancellingId === order.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                        <span>Batalkan Pesanan</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenInvoice(order)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Lihat Invoice</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadInvoicePdf(order)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Unduh PDF</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
