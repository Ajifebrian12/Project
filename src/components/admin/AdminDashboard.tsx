import { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Employee,
  KoperasiStoreState,
  OrderStatus,
} from '../../types/koperasi';
import {
  calculateMonthlyQuota,
  formatBulanIndonesia,
  formatRupiah,
  selectPrimaryPeriod,
} from '../../lib/koperasiEngine';

interface AdminDashboardProps {
  store: Omit<KoperasiStoreState, 'employees'> & {
    employees: Omit<Employee, 'password'>[];
  };
  onGoVendorRecap: () => void;
  onGoEmployees: () => void;
}

export function AdminDashboard({
  store,
  onGoVendorRecap,
  onGoEmployees,
}: AdminDashboardProps) {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('ALL');

  const activeOrders = store.orders.filter(
    (o) =>
      o.status !== 'Dibatalkan' &&
      (selectedPeriodId === 'ALL' || o.periodId === selectedPeriodId)
  );

  const totalOrdersCount = activeOrders.length;
  const totalOmzet = activeOrders.reduce((s, o) => s + o.total, 0);

  let totalVendorCost = 0;
  const packageStats = new Map<string, { nama: string; qty: number; omzet: number }>();

  for (const order of activeOrders) {
    for (const item of order.items) {
      const existing = packageStats.get(item.namaPaket);
      if (existing) {
        existing.qty += item.qty;
        existing.omzet += item.subtotal;
      } else {
        packageStats.set(item.namaPaket, {
          nama: item.namaPaket,
          qty: item.qty,
          omzet: item.subtotal,
        });
      }

      for (const comp of item.komposisiSnapshot) {
        totalVendorCost += item.qty * comp.qtyPerPaket * comp.hargaBeliVendor;
      }
    }
  }

  const packageRanking = Array.from(packageStats.values()).sort((a, b) => b.qty - a.qty);
  const topPackage = packageRanking[0];
  const maxPackageOmzet = Math.max(...packageRanking.map((p) => p.omzet), 1);

  const statusOrderList: OrderStatus[] = [
    'Dipesan',
    'Dipesan ke Vendor',
    'Siap Diambil',
    'Selesai',
    'Dibatalkan',
  ];
  const statusCounts = statusOrderList.map((st) => ({
    status: st,
    count: store.orders.filter(
      (o) =>
        o.status === st &&
        (selectedPeriodId === 'ALL' || o.periodId === selectedPeriodId)
    ).length,
  }));

  // Status kuota pemesanan (maks. 1 order / 1 paket per bulan)
  const activePeriod = selectPrimaryPeriod(store.periods);
  const targetMonth = activePeriod?.bulanPemotongan || '2026-11';

  const activeEmployees = store.employees.filter((e) => e.role === 'karyawan' && e.aktif);
  const employeeQuotaRows = activeEmployees
    .map((emp) => ({
      emp,
      quota: calculateMonthlyQuota(emp.id, store.orders, targetMonth),
    }))
    .sort((a, b) => Number(b.quota.sudahOrder) - Number(a.quota.sudahOrder) || a.emp.nik.localeCompare(b.emp.nik));

  const orderedCount = employeeQuotaRows.filter((r) => r.quota.sudahOrder).length;
  const remainingCount = employeeQuotaRows.length - orderedCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ringkasan UCIL (Usaha Kecil)</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pantau omzet pre-order, paket terlaris, dan status kuota 1 paket per karyawan bulan ini.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dash-period" className="text-xs font-medium text-slate-500">
            Filter Periode:
          </label>
          <select
            id="dash-period"
            value={selectedPeriodId}
            onChange={(e) => setSelectedPeriodId(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
          >
            <option value="ALL">Semua Periode</option>
            {store.periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nama} ({p.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Pesanan Aktif</span>
            <ShoppingBag className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {totalOrdersCount} Pesanan
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {statusCounts.find((s) => s.status === 'Dibatalkan')?.count || 0} pesanan dibatalkan
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Omzet Potong Gaji</span>
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-emerald-800 mt-2 tabular-nums">
            {formatRupiah(totalOmzet)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Nilai penjualan paket aktif
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Estimasi Belanja Vendor</span>
            <Wallet className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
            {formatRupiah(totalVendorCost)}
          </div>
          <div className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
            Surplus UCIL: {formatRupiah(Math.max(0, totalOmzet - totalVendorCost))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8E5] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Paket Terlaris</span>
            <Package className="w-4 h-4 text-orange-600" />
          </div>
          <div className="text-lg font-bold text-slate-900 mt-2 truncate">
            {topPackage ? topPackage.nama : '-'}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {topPackage ? `${topPackage.qty} paket dipesan` : 'Belum ada transaksi'}
          </div>
        </div>
      </div>

      {/* Grafik Sederhana + Status Distribusi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-700" />
              <h2 className="text-base font-bold text-slate-900">Grafik Penjualan per Paket</h2>
            </div>
            <button
              type="button"
              onClick={onGoVendorRecap}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              Buka Rekap Vendor
            </button>
          </div>

          {packageRanking.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada data pesanan aktif pada filter periode ini.
            </div>
          ) : (
            <div className="space-y-4">
              {packageRanking.map((pkg) => {
                const widthPct = Math.max(8, Math.round((pkg.omzet / maxPackageOmzet) * 100));
                return (
                  <div key={pkg.nama} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm gap-2">
                      <span className="font-semibold text-slate-800 truncate">{pkg.nama}</span>
                      <span className="text-xs text-slate-600 tabular-nums shrink-0">
                        <strong>{pkg.qty} paket</strong> · {formatRupiah(pkg.omzet)}
                      </span>
                    </div>
                    <div className="h-3.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Distribusi Status Pesanan</h2>
          <div className="divide-y divide-slate-100">
            {statusCounts.map((row) => (
              <div
                key={row.status}
                className="py-3 flex items-center justify-between text-sm"
              >
                <span className="text-slate-700 font-medium">{row.status}</span>
                <span className="font-bold text-slate-900 tabular-nums">{row.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Status Kuota Pesanan Karyawan Bulan Ini (1 Paket / Bulan) */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Users className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Status Kuota Pesanan Karyawan ({formatBulanIndonesia(targetMonth)})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                <strong className="text-emerald-800">{orderedCount} sudah order (1/1)</strong> ·{' '}
                <strong className="text-slate-700">{remainingCount} belum order (0/1)</strong> dari{' '}
                {activeEmployees.length} karyawan aktif.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoEmployees}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
          >
            Kelola Data Karyawan
          </button>
        </div>

        {employeeQuotaRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada data karyawan aktif.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-5">NIK</th>
                  <th className="py-3 px-4">Nama Karyawan</th>
                  <th className="py-3 px-4">Departemen</th>
                  <th className="py-3 px-4">Status Kuota (1 Paket/Bln)</th>
                  <th className="py-3 px-5 text-right">Paket / Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {employeeQuotaRows.map(({ emp, quota }) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono text-xs font-medium text-slate-700 tabular-nums">
                      {emp.nik}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{emp.nama}</td>
                    <td className="py-3 px-4 text-slate-600">{emp.departemen}</td>
                    <td className="py-3 px-4">
                      {quota.sudahOrder ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Sudah Order (1/1)</span>
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">
                          Tersedia (0/1)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right text-xs text-slate-600">
                      {quota.activeOrder ? (
                        <div>
                          <span className="font-semibold text-slate-900">
                            {quota.activeOrder.items[0]?.namaPaket}
                          </span>{' '}
                          <span className="font-mono text-slate-500">
                            ({quota.activeOrder.nomorInvoice})
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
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
