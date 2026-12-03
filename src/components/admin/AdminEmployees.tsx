import { useState } from 'react';
import {
  CheckCircle2,
  FileSpreadsheet,
  Search,
  UserPlus,
} from 'lucide-react';
import {
  Employee,
  Order,
  OrderPeriod,
} from '../../types/koperasi';
import {
  calculateMonthlyQuota,
  formatBulanIndonesia,
  selectPrimaryPeriod,
} from '../../lib/koperasiEngine';
import { AdminEmployeeImport } from './AdminEmployeeImport';

interface AdminEmployeesProps {
  employees: Omit<Employee, 'password'>[];
  orders: Order[];
  periods: OrderPeriod[];
  adminName: string;
  onRefreshStore: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const DEFAULT_DEPARTMENTS = [
  'Produksi',
  'Logistik',
  'Keuangan',
  'HRD & Umum',
  'IT & Sistem',
  'Pemasaran',
  'Umum',
];

export function AdminEmployees({
  employees,
  orders,
  periods,
  adminName,
  onRefreshStore,
  onNotify,
}: AdminEmployeesProps) {
  const [search, setSearch] = useState('');
  const [showExcelImport, setShowExcelImport] = useState(false);

  // Add Employee form state
  const [newNik, setNewNik] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDept, setNewDept] = useState('Produksi');
  const [newGol, setNewGol] = useState('Golongan II');

  const activePeriod = selectPrimaryPeriod(periods);
  const targetMonth = activePeriod?.bulanPemotongan || '2026-11';

  const karyawanOnly = employees.filter((e) => e.role === 'karyawan');
  const filteredEmployees = karyawanOnly.filter((e) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      e.nik.toLowerCase().includes(q) ||
      e.nama.toLowerCase().includes(q) ||
      e.departemen.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q)
    );
  });

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!newNik.trim() || !newNama.trim() || !newEmail.trim()) {
      onNotify('NIK, nama, dan email karyawan wajib diisi.', 'error');
      return;
    }
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nik: newNik,
        nama: newNama,
        email: newEmail,
        departemen: newDept,
        golongan: newGol,
        adminName,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Gagal menambah karyawan.', 'error');
      return;
    }
    setNewNik('');
    setNewNama('');
    setNewEmail('');
    await onRefreshStore();
    onNotify('Karyawan berhasil ditambahkan.', 'success');
  }

  async function handleToggleAktif(emp: Omit<Employee, 'password'>) {
    const res = await fetch(`/api/employees/${emp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aktif: !emp.aktif, adminName }),
    });
    if (res.ok) {
      await onRefreshStore();
      onNotify(
        `Akun ${emp.nama} ${!emp.aktif ? 'diaktifkan' : 'dinonaktifkan'}.`,
        'success'
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Data Karyawan ({karyawanOnly.length})
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Kelola akun karyawan, email invoice, impor Excel, dan pantau kuota 1 paket per bulan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowExcelImport((prev) => !prev)}
          className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto ${
            showExcelImport
              ? 'bg-emerald-700 border-emerald-700 text-white'
              : 'bg-white border-emerald-700 text-emerald-800 hover:bg-emerald-50'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{showExcelImport ? 'Tutup Import Excel' : 'Import Data via Excel'}</span>
        </button>
      </div>

      {showExcelImport && (
        <AdminEmployeeImport
          employees={employees}
          adminName={adminName}
          onRefreshStore={onRefreshStore}
          onClose={() => setShowExcelImport(false)}
          onNotify={onNotify}
        />
      )}

      {/* Form Tambah Karyawan */}
      <form
        onSubmit={handleAddEmployee}
        className="bg-white rounded-2xl border border-[#E2E8E5] p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <UserPlus className="w-4 h-4 text-emerald-700" />
          <span>Tambah Karyawan Baru (Sandi awal: 123)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">NIK *</label>
            <input
              type="text"
              value={newNik}
              onChange={(e) => setNewNik(e.target.value)}
              placeholder="102411"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nama Lengkap *</label>
            <input
              type="text"
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              placeholder="Nama Karyawan"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email (Wajib) *</label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="nama@perusahaan.co.id"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Departemen</label>
            <select
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
            >
              {DEFAULT_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Golongan</label>
            <select
              value={newGol}
              onChange={(e) => setNewGol(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
            >
              <option value="Golongan I">Golongan I</option>
              <option value="Golongan II">Golongan II</option>
              <option value="Golongan III">Golongan III</option>
              <option value="Golongan IV">Golongan IV</option>
            </select>
          </div>
          <div>
            <button
              type="submit"
              className="w-full h-10 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm cursor-pointer"
            >
              + Tambah
            </button>
          </div>
        </div>
      </form>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIK, nama, email, atau departemen..."
            className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="text-xs text-slate-500">
          Status kuota (1 paket/bulan) untuk{' '}
          <strong className="text-slate-800">{formatBulanIndonesia(targetMonth)}</strong>
        </div>
      </div>

      {/* Tabel Karyawan */}
      <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-3.5 px-5">Karyawan</th>
                <th className="py-3.5 px-4">Departemen / Gol.</th>
                <th className="py-3.5 px-4">Kuota Bulan Ini</th>
                <th className="py-3.5 px-5 text-right">Status Akun</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredEmployees.map((emp) => {
                const quota = calculateMonthlyQuota(emp.id, orders, targetMonth);

                return (
                  <tr key={emp.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5 align-top">
                      <div className="font-semibold text-slate-900">
                        {emp.nama}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">
                          ({emp.nik})
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">{emp.email}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{emp.departemen}</div>
                      <div>{emp.golongan}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      {quota.sudahOrder && quota.activeOrder ? (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Sudah Order (1/1 Paket)</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {quota.activeOrder.items[0]?.namaPaket} ·{' '}
                            <span className="font-mono">{quota.activeOrder.nomorInvoice}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">
                          Tersedia (0/1 Paket)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 align-top text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleAktif(emp)}
                        className={`h-8 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                          emp.aktif
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        {emp.aktif ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
