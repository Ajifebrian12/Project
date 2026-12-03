import { useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Order, OrderPeriod } from '../../types/koperasi';
import {
  calculatePayrollRecap,
  formatBulanIndonesia,
  formatRupiah,
} from '../../lib/koperasiEngine';
import {
  exportPayrollRecapExcel,
  exportPayrollRecapPdf,
} from '../../lib/exportHelpers';

interface AdminPayrollRecapProps {
  orders: Order[];
  periods: OrderPeriod[];
}

export function AdminPayrollRecap({ orders, periods }: AdminPayrollRecapProps) {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('ALL');

  const currentPeriod = periods.find((p) => p.id === selectedPeriodId);
  const periodLabel = currentPeriod ? currentPeriod.nama : 'Semua Periode';

  const rows = calculatePayrollRecap(orders, selectedPeriodId);
  const totalKeseluruhan = rows.reduce((s, r) => s + r.totalPotongan, 0);
  const totalOrderCount = rows.reduce((s, r) => s + r.jumlahPesanan, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Rekap Potongan Gaji (HRD / Payroll)</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Daftar potongan gaji karyawan per periode. Pesanan yang dibatalkan otomatis tidak masuk pemotongan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => exportPayrollRecapExcel(periodLabel, rows, 'xlsx')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor Excel</span>
          </button>

          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => exportPayrollRecapExcel(periodLabel, rows, 'csv')}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <FileText className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => exportPayrollRecapPdf(periodLabel, rows)}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor PDF</span>
          </button>
        </div>
      </div>

      {/* Filter Periode */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="payroll-period" className="text-sm font-medium text-slate-700">
            Filter Periode:
          </label>
          <select
            id="payroll-period"
            value={selectedPeriodId}
            onChange={(e) => setSelectedPeriodId(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          >
            <option value="ALL">Semua Periode (Gabungan Bulan Potongan)</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama} ({p.status})
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-600 tabular-nums">
          <strong>{rows.length} karyawan</strong> terpotong · Total{' '}
          <strong className="text-emerald-800">{formatRupiah(totalKeseluruhan)}</strong>
        </div>
      </div>

      {/* Tabel Rekap Potongan Gaji */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada data potongan gaji pada periode ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3.5 px-5">NIK</th>
                  <th className="py-3.5 px-4">Nama Karyawan</th>
                  <th className="py-3.5 px-4">Departemen</th>
                  <th className="py-3.5 px-4">Bulan Pemotongan</th>
                  <th className="py-3.5 px-4 text-center">Jml Order</th>
                  <th className="py-3.5 px-5 text-right">Total Potongan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rows.map((row) => (
                  <tr key={`${row.employeeId}-${row.bulanPemotongan}`} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5 font-mono text-xs font-medium text-slate-700 tabular-nums">
                      {row.nik}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{row.nama}</td>
                    <td className="py-3.5 px-4 text-slate-600">{row.departemen}</td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {formatBulanIndonesia(row.bulanPemotongan)}
                    </td>
                    <td className="py-3.5 px-4 text-center tabular-nums text-slate-600">
                      {row.jumlahPesanan}
                    </td>
                    <td className="py-3.5 px-5 text-right font-bold text-slate-900 tabular-nums">
                      {formatRupiah(row.totalPotongan)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-orange-50/70 border-t border-orange-200">
                <tr>
                  <td colSpan={4} className="py-4 px-5 text-sm font-bold text-orange-950">
                    TOTAL KESELURUHAN POTONGAN GAJI
                  </td>
                  <td className="py-4 px-4 text-center text-sm font-bold text-orange-950 tabular-nums">
                    {totalOrderCount}
                  </td>
                  <td className="py-4 px-5 text-right text-lg font-bold text-orange-700 tabular-nums whitespace-nowrap">
                    {formatRupiah(totalKeseluruhan)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
