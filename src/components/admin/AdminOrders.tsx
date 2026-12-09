import { useState } from 'react';
import { FileText, Mail, Search, Send } from 'lucide-react';
import { EmailLog, Order, OrderPeriod, OrderStatus } from '../../types/koperasi';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
} from '../../lib/koperasiEngine';
import { OrderStatusBadge } from '../StatusBadge';

interface AdminOrdersProps {
  orders: Order[];
  periods: OrderPeriod[];
  authToken: string;
  onRefreshStore: () => Promise<void>;
  onOpenInvoice: (order: Order) => void;
  onOpenEmailPreview: (order: Order, emailLog?: EmailLog) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const ALL_STATUSES: OrderStatus[] = [
  'Dipesan',
  'Dipesan ke Vendor',
  'Siap Diambil',
  'Selesai',
  'Dibatalkan',
];

export function AdminOrders({
  orders,
  periods,
  authToken,
  onRefreshStore,
  onOpenInvoice,
  onOpenEmailPreview,
  onNotify,
}: AdminOrdersProps) {
  const [periodFilter, setPeriodFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredOrders = orders
    .filter((o) => {
      if (periodFilter !== 'ALL' && o.periodId !== periodFilter) return false;
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          o.nomorInvoice.toLowerCase().includes(q) ||
          o.employeeNama.toLowerCase().includes(q) ||
          o.employeeNik.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => new Date(b.dibuatPada).getTime() - new Date(a.dibuatPada).getTime());

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal memperbarui status pesanan.', 'error');
        return;
      }
      await onRefreshStore();
      onNotify(
        nextStatus === 'Dibatalkan'
          ? 'Pesanan dibatalkan. Kuota 1 paket bulan ini dikembalikan dan pesanan dikeluarkan dari rekap.'
          : `Status pesanan diubah menjadi "${nextStatus}".`,
        'success'
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleResendInvoice(order: Order) {
    setBusyId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}/resend-invoice`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal mengirim ulang email invoice.', 'error');
        return;
      }
      await onRefreshStore();
      onNotify(`Invoice ${order.nomorInvoice} berhasil dikirim ulang ke ${order.employeeEmail}.`, 'success');
      onOpenEmailPreview(order, data.emailLog);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Daftar Pesanan</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Kelola status pemenuhan order, batalkan pesanan bermasalah, atau kirim ulang invoice email ke karyawan.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari invoice, nama, atau NIK karyawan..."
              className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            >
              <option value="ALL">Semua Periode</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            >
              <option value="ALL">Semua Status</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada pesanan yang cocok dengan filter pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3.5 px-5">Invoice &amp; Tanggal</th>
                  <th className="py-3.5 px-4">Karyawan</th>
                  <th className="py-3.5 px-4">Paket Dipesan</th>
                  <th className="py-3.5 px-4 text-right">Total</th>
                  <th className="py-3.5 px-4">Ubah Status</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5 align-top">
                      <div className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        {order.nomorInvoice}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatTanggalIndonesia(order.dibuatPada, false)}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
                        Potong: {formatBulanIndonesia(order.bulanPemotongan)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-slate-900">{order.employeeNama}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        NIK {order.employeeNik} · {order.employeeDepartemen}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-0.5 text-xs text-slate-700">
                        {order.items.map((i) => (
                          <div key={i.packageId}>
                            <span className="font-medium text-slate-900">{i.namaPaket}</span>{' '}
                            <span className="tabular-nums">× {i.qty}</span>
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right align-top font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(order.total)}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <div className="space-y-1.5">
                        <OrderStatusBadge status={order.status} />
                        <select
                          aria-label={`Ubah status ${order.nomorInvoice}`}
                          disabled={busyId === order.id}
                          value={order.status}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className="block w-40 h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>

                    <td className="py-3.5 px-5 align-top text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(order)}
                          title="Lihat & Unduh Invoice"
                          className="h-9 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Invoice</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleResendInvoice(order)}
                          title="Kirim Ulang Email Invoice"
                          className="h-9 px-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          {busyId === order.id ? (
                            <Send className="w-3.5 h-3.5 animate-pulse" />
                          ) : (
                            <Mail className="w-3.5 h-3.5" />
                          )}
                          <span>Kirim Ulang</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
