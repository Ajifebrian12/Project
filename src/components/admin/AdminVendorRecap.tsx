import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Info,
  MessageSquare,
} from 'lucide-react';
import { Order, OrderPeriod } from '../../types/koperasi';
import {
  buildVendorWhatsAppText,
  calculateVendorRecap,
  formatRupiah,
} from '../../lib/koperasiEngine';
import {
  exportVendorRecapExcel,
  exportVendorRecapPdf,
} from '../../lib/exportHelpers';
import { PeriodStatusBadge } from '../StatusBadge';

interface AdminVendorRecapProps {
  orders: Order[];
  periods: OrderPeriod[];
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function AdminVendorRecap({
  orders,
  periods,
  onNotify,
}: AdminVendorRecapProps) {
  // Default pilih periode tutup pertama agar langsung menampilkan contoh rekap siap PO
  const defaultPeriod = periods.find((p) => p.status === 'Tutup') || periods[0];
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    defaultPeriod?.id || 'ALL'
  );
  const [copied, setCopied] = useState(false);

  const currentPeriod = periods.find((p) => p.id === selectedPeriodId);
  const periodLabel = currentPeriod ? currentPeriod.nama : 'Semua Periode';

  const recapRows = calculateVendorRecap(orders, selectedPeriodId);
  const activeOrdersCount = orders.filter(
    (o) =>
      o.status !== 'Dibatalkan' &&
      (selectedPeriodId === 'ALL' || o.periodId === selectedPeriodId)
  ).length;
  const totalEstimasi = recapRows.reduce((s, r) => s + r.estimasiBiaya, 0);
  const whatsappText = buildVendorWhatsAppText(periodLabel, recapRows);

  async function handleCopyWhatsApp() {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      onNotify('Teks rekap order vendor disalin. Siap ditempel ke WhatsApp vendor.', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify('Gagal menyalin otomatis. Anda dapat menyalin dari pratinjau teks di bawah.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Rekap Order Vendor</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Kalkulasi otomatis total kebutuhan barang per item (jumlah paket × isi item). Pesanan dibatalkan otomatis dikecualikan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={recapRows.length === 0}
            onClick={handleCopyWhatsApp}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Tersalin!' : 'Salin Teks WhatsApp'}</span>
          </button>

          <button
            type="button"
            disabled={recapRows.length === 0}
            onClick={() => exportVendorRecapExcel(periodLabel, recapRows)}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-emerald-700 text-emerald-800 hover:bg-emerald-50 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel</span>
          </button>

          <button
            type="button"
            disabled={recapRows.length === 0}
            onClick={() => exportVendorRecapPdf(periodLabel, recapRows)}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor PDF</span>
          </button>
        </div>
      </div>

      {/* Filter Periode & Status Banner */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="vendor-period" className="text-sm font-medium text-slate-700">
            Pilih Periode:
          </label>
          <select
            id="vendor-period"
            value={selectedPeriodId}
            onChange={(e) => setSelectedPeriodId(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama} ({p.status})
              </option>
            ))}
            <option value="ALL">Gabungan Semua Periode</option>
          </select>
          {currentPeriod && <PeriodStatusBadge status={currentPeriod.status} />}
        </div>

        <div className="text-xs text-slate-600 tabular-nums">
          Dihitung dari <strong>{activeOrdersCount} pesanan aktif</strong>
        </div>
      </div>

      {currentPeriod?.status === 'Buka' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm flex items-start gap-2.5">
          <Info className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
          <span>
            Periode ini masih berstatus <strong>Buka</strong>. Angka di bawah adalah estimasi sementara dan akan final setelah Anda menutup periode di menu Kelola Periode.
          </span>
        </div>
      )}

      {/* Tabel Rekap Kebutuhan Item Vendor */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden">
        {recapRows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada pesanan aktif pada periode yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 w-12">No</th>
                  <th className="py-3.5 px-4">Nama Item Kebutuhan Pokok</th>
                  <th className="py-3.5 px-4 text-right">Total Qty</th>
                  <th className="py-3.5 px-4 text-center">Satuan</th>
                  <th className="py-3.5 px-4 text-right">Harga Beli Vendor</th>
                  <th className="py-3.5 px-5 text-right">Estimasi Biaya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recapRows.map((row, idx) => (
                  <tr key={row.itemId} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5 text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{row.namaItem}</td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-800 tabular-nums">
                      {row.totalQty}
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-600">{row.satuan}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-slate-600">
                      {formatRupiah(row.hargaBeliVendor)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(row.estimasiBiaya)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F8FAF9] border-t border-slate-200">
                <tr>
                  <td colSpan={5} className="py-4 px-5 text-sm font-bold text-slate-900 text-right">
                    Total Estimasi Belanja ke Vendor
                  </td>
                  <td className="py-4 px-5 text-right text-lg font-bold text-orange-600 tabular-nums whitespace-nowrap">
                    {formatRupiah(totalEstimasi)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Pratinjau Teks WhatsApp */}
      {recapRows.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <MessageSquare className="w-4 h-4 text-emerald-700" />
              <span>Pratinjau Pesan WhatsApp untuk Vendor</span>
            </div>
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
            >
              {copied ? 'Berhasil Disalin' : 'Salin Teks'}
            </button>
          </div>
          <pre className="p-4 rounded-xl bg-[#F8FAF9] border border-[#E2E8E5] text-xs font-mono text-slate-700 whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {whatsappText}
          </pre>
        </div>
      )}
    </div>
  );
}
