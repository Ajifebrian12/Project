import { Download, Mail, X } from 'lucide-react';
import { Order } from '../types/koperasi';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
} from '../lib/koperasiEngine';
import { downloadInvoicePdf } from '../lib/exportHelpers';
import { OrderStatusBadge } from './StatusBadge';

interface InvoiceModalProps {
  order: Order;
  onClose: () => void;
  onOpenEmailPreview?: (order: Order) => void;
}

export function InvoiceModal({ order, onClose, onOpenEmailPreview }: InvoiceModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
    >
      <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="bg-emerald-700 text-white px-6 py-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-emerald-100 font-medium">UCIL (Usaha Kecil)</p>
            <h3 id="invoice-modal-title" className="text-lg font-bold font-mono mt-0.5 tabular-nums">
              {order.nomorInvoice}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup invoice"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Tanggal Pesanan</div>
              <div className="text-sm font-medium text-slate-900 mt-0.5">
                {formatTanggalIndonesia(order.dibuatPada)}
              </div>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          {/* Info Karyawan & Pemotongan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAF9] p-4 rounded-xl border border-[#E2E8E5]">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Data Karyawan</div>
              <div className="text-sm font-semibold text-slate-900">{order.employeeNama}</div>
              <div className="text-xs text-slate-600 tabular-nums">
                NIK {order.employeeNik} · {order.employeeDepartemen}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {order.employeeEmail.trim() || 'Email belum diisi'}
              </div>
            </div>
            <div className="space-y-1 sm:border-l sm:border-[#E2E8E5] sm:pl-4">
              <div className="text-xs font-medium text-slate-500">Skema Pembayaran</div>
              <div className="text-sm font-semibold text-emerald-800">
                Potong Gaji {formatBulanIndonesia(order.bulanPemotongan)}
              </div>
              <div className="text-xs text-slate-600">{order.periodNama}</div>
              <div className="text-xs text-slate-500">Persetujuan potong gaji tercatat</div>
            </div>
          </div>

          {/* Rincian Item */}
          <div>
            <h4 className="text-sm font-semibold text-slate-900 mb-3">Rincian Paket Pesanan</h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3.5 font-medium">Paket &amp; Isi</th>
                    <th className="py-2.5 px-3 font-medium text-center">Qty</th>
                    <th className="py-2.5 px-3.5 font-medium text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {order.items.map((item) => (
                    <tr key={item.packageId}>
                      <td className="py-3 px-3.5">
                        <div className="font-semibold text-slate-900">{item.namaPaket}</div>
                        <div className="text-xs text-slate-500 mt-1">
                          {formatRupiah(item.hargaSatuan)} / paket · Isi:{' '}
                          {item.komposisiSnapshot
                            .map((c) => `${c.namaItem} (${c.qtyPerPaket * item.qty} ${c.satuan})`)
                            .join(', ')}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-medium tabular-nums">
                        {item.qty}
                      </td>
                      <td className="py-3 px-3.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Total */}
          <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-orange-900">
                Total Potongan Gaji ({formatBulanIndonesia(order.bulanPemotongan)})
              </div>
              <div className="text-xs text-orange-700 mt-0.5">
                Sudah disetujui oleh karyawan saat checkout
              </div>
            </div>
            <div className="text-xl font-bold text-orange-700 tabular-nums whitespace-nowrap">
              {formatRupiah(order.total)}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          {onOpenEmailPreview && (
            <button
              type="button"
              onClick={() => onOpenEmailPreview(order)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-4 h-4" />
              <span>Preview Email Invoice</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => downloadInvoicePdf(order)}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Unduh PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
