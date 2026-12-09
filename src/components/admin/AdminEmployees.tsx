import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  Employee,
  Order,
  OrderPeriod,
} from '../../types/koperasi';
import {
  calculateMonthlyQuota,
  formatBulanIndonesia,
  formatTanggalIndonesia,
  selectPrimaryPeriod,
} from '../../lib/koperasiEngine';
import { AdminEmployeeImport } from './AdminEmployeeImport';

interface AdminEmployeesProps {
  employees: Omit<Employee, 'password'>[];
  orders: Order[];
  periods: OrderPeriod[];
  authToken: string;
  adminName: string;
  onRefreshStore: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

interface ResetEmailPreviewState {
  toNama: string;
  toEmail: string;
  nik: string;
  subject: string;
  resetUrl: string;
  htmlPreview: string;
}

interface DefaultPasswordMeta {
  mode: 'random' | 'custom';
  length: number;
  updatedAt: string | null;
  updatedBy: string | null;
  pendingEmployeesCount: number;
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
  authToken,
  adminName,
  onRefreshStore,
  onNotify,
}: AdminEmployeesProps) {
  const [search, setSearch] = useState('');
  const [showExcelImport, setShowExcelImport] = useState(false);
  const [showDefaultPasswordPanel, setShowDefaultPasswordPanel] = useState(false);
  const [sendingResetId, setSendingResetId] = useState<string | null>(null);
  const [resetPreview, setResetPreview] = useState<ResetEmailPreviewState | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [newEmpCredentialBanner, setNewEmpCredentialBanner] = useState<{
    nik: string;
    nama: string;
    initialPassword?: string;
    passwordSource: 'explicit' | 'default' | 'random';
  } | null>(null);

  // Default password settings (Admin only)
  const [defaultPwMeta, setDefaultPwMeta] = useState<DefaultPasswordMeta | null>(null);
  const [customDefaultPw, setCustomDefaultPw] = useState('');
  const [showCustomDefaultPw, setShowCustomDefaultPw] = useState(false);
  const [applyToPending, setApplyToPending] = useState(false);
  const [savingDefaultPw, setSavingDefaultPw] = useState(false);

  // Add Employee form state
  const [newNik, setNewNik] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDept, setNewDept] = useState('Produksi');
  const [newGol, setNewGol] = useState('Golongan II');

  // Inline edit email state (untuk melengkapi email yang menyusul)
  const [editingEmailId, setEditingEmailId] = useState<string | null>(null);
  const [editingEmailValue, setEditingEmailValue] = useState('');
  const [savingEmailId, setSavingEmailId] = useState<string | null>(null);

  const fetchDefaultPasswordMeta = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/settings/default-password', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as DefaultPasswordMeta;
        setDefaultPwMeta(data);
      }
    } catch {
      // Abaikan jika gagal memuat metadata sementara
    }
  }, [authToken]);

  useEffect(() => {
    fetchDefaultPasswordMeta();
  }, [fetchDefaultPasswordMeta, employees.length]);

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

  async function handleSaveCustomDefaultPassword(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customDefaultPw.trim();
    if (trimmed.length < 6 || !/[A-Za-z]/.test(trimmed) || !/[0-9]/.test(trimmed)) {
      onNotify(
        'Kata sandi default minimal 6 karakter dan harus menggabungkan huruf serta angka.',
        'error'
      );
      return;
    }

    setSavingDefaultPw(true);
    try {
      const res = await fetch('/api/settings/default-password', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          mode: 'custom',
          defaultPassword: trimmed,
          applyToPendingEmployees: applyToPending,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal menyimpan pengaturan kata sandi default.', 'error');
        return;
      }
      setDefaultPwMeta(data.config);
      setCustomDefaultPw('');
      setApplyToPending(false);
      await onRefreshStore();
      onNotify(data.message || 'Kata sandi awal default berhasil disimpan.', 'success');
    } catch {
      onNotify('Terjadi gangguan jaringan saat menyimpan pengaturan.', 'error');
    } finally {
      setSavingDefaultPw(false);
    }
  }

  async function handleResetDefaultPasswordToRandom() {
    setSavingDefaultPw(true);
    try {
      const res = await fetch('/api/settings/default-password', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ mode: 'random' }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal mengembalikan pengaturan ke mode acak.', 'error');
        return;
      }
      setDefaultPwMeta(data.config);
      setCustomDefaultPw('');
      setApplyToPending(false);
      onNotify(data.message || 'Mode dikembalikan ke sandi awal acak unik otomatis.', 'success');
    } catch {
      onNotify('Terjadi gangguan jaringan saat memperbarui pengaturan.', 'error');
    } finally {
      setSavingDefaultPw(false);
    }
  }

  async function handleAddEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!newNik.trim() || !newNama.trim()) {
      onNotify('NIK dan nama karyawan wajib diisi.', 'error');
      return;
    }
    const cleanEmail = newEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify('Format alamat email tidak valid. Kosongkan jika akan diisi menyusul.', 'error');
      return;
    }
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        nik: newNik,
        nama: newNama,
        email: cleanEmail,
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
    if (data.employee) {
      setNewEmpCredentialBanner({
        nik: data.employee.nik,
        nama: data.employee.nama,
        initialPassword: data.initialPassword,
        passwordSource: data.passwordSource || 'random',
      });
    }
    setNewNik('');
    setNewNama('');
    setNewEmail('');
    await onRefreshStore();
    await fetchDefaultPasswordMeta();
    onNotify(
      data.passwordSource === 'default'
        ? 'Karyawan ditambahkan dengan kata sandi default Admin (wajib diganti saat login pertama).'
        : 'Karyawan ditambahkan dengan sandi awal unik otomatis (wajib diganti saat login pertama).',
      'success'
    );
  }

  async function handleToggleAktif(emp: Omit<Employee, 'password'>) {
    const res = await fetch(`/api/employees/${emp.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ aktif: !emp.aktif, adminName }),
    });
    if (res.ok) {
      await onRefreshStore();
      onNotify(
        `Akun ${emp.nama} ${!emp.aktif ? 'diaktifkan' : 'dinonaktifkan'}.`,
        'success'
      );
    } else {
      const data = await res.json().catch(() => ({}));
      onNotify(data.error || 'Gagal mengubah status akun karyawan.', 'error');
    }
  }

  async function handleSaveInlineEmail(emp: Omit<Employee, 'password'>) {
    const cleanEmail = editingEmailValue.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify('Format alamat email tidak valid.', 'error');
      return;
    }

    setSavingEmailId(emp.id);
    try {
      const res = await fetch(`/api/employees/${emp.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ email: cleanEmail, adminName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(data.error || 'Gagal memperbarui email karyawan.', 'error');
        return;
      }
      setEditingEmailId(null);
      setEditingEmailValue('');
      await onRefreshStore();
      onNotify(
        cleanEmail
          ? `Email ${emp.nama} berhasil disimpan.`
          : `Email ${emp.nama} dikosongkan (menyusul).`,
        'success'
      );
    } catch {
      onNotify('Terjadi gangguan jaringan saat menyimpan email.', 'error');
    } finally {
      setSavingEmailId(null);
    }
  }

  async function handleSendResetLink(emp: Omit<Employee, 'password'>) {
    setSendingResetId(emp.id);
    setCopiedUrl(false);
    try {
      const res = await fetch('/api/auth/admin/send-reset-link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ employeeId: emp.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal mengirim tautan reset kata sandi.', 'error');
        return;
      }

      if (data.simulationPreview) {
        setResetPreview({
          toNama: data.toNama,
          toEmail: data.toEmail,
          nik: data.nik,
          subject: data.simulationPreview.subject,
          resetUrl: data.simulationPreview.resetUrl,
          htmlPreview: data.simulationPreview.htmlPreview,
        });
        onNotify(
          `Tautan reset sandi untuk ${emp.nama} berhasil dibuat (mode simulasi email).`,
          'success'
        );
      } else {
        onNotify(
          `Tautan reset kata sandi telah dikirim ke email ${emp.email}.`,
          'success'
        );
      }
    } catch {
      onNotify('Terjadi gangguan jaringan saat mengirim tautan reset sandi.', 'error');
    } finally {
      setSendingResetId(null);
    }
  }

  async function handleCopyResetUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      onNotify('Tautan reset kata sandi disalin ke clipboard.', 'success');
    } catch {
      onNotify('Gagal menyalin tautan secara otomatis.', 'error');
    }
  }

  const isCustomDefaultActive = defaultPwMeta?.mode === 'custom';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Data Karyawan ({karyawanOnly.length})
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Kelola akun karyawan, default kata sandi awal, tautan reset email, impor Excel, dan pantau kuota 1 paket per bulan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowDefaultPasswordPanel((prev) => !prev)}
            className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              showDefaultPasswordPanel
                ? 'bg-emerald-700 border-emerald-700 text-white'
                : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>
              {showDefaultPasswordPanel ? 'Tutup Default Sandi' : 'Default Kata Sandi'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowExcelImport((prev) => !prev)}
            className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              showExcelImport
                ? 'bg-emerald-700 border-emerald-700 text-white'
                : 'bg-white border-emerald-700 text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{showExcelImport ? 'Tutup Import Excel' : 'Import Data via Excel'}</span>
          </button>
        </div>
      </div>

      {/* Panel Pengaturan Default Kata Sandi (Khusus Admin) */}
      {showDefaultPasswordPanel && (
        <div className="bg-white rounded-2xl border border-emerald-200 p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Pengaturan Default Kata Sandi Karyawan (Khusus Admin)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed max-w-2xl">
                  Tentukan kata sandi awal default untuk setiap pendaftaran karyawan baru maupun impor Excel tanpa kolom sandi. Karyawan tetap <strong>wajib menggantinya menjadi kata sandi pribadi</strong> saat pertama kali masuk.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDefaultPasswordPanel(false)}
              aria-label="Tutup pengaturan default kata sandi"
              className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Status Aktif Saat Ini */}
          <div className="p-4 rounded-xl bg-[#F8FAF9] border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-slate-800 flex items-center gap-2">
                {isCustomDefaultActive ? (
                  <>
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>
                      Status Aktif: Default Khusus Admin ({'•'.repeat(Math.min(defaultPwMeta?.length || 8, 12))}, {defaultPwMeta?.length} karakter)
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 text-slate-600" />
                    <span>Status Aktif: Acak Unik Otomatis per Karyawan Baru</span>
                  </>
                )}
              </div>
              {defaultPwMeta?.updatedAt && defaultPwMeta?.updatedBy ? (
                <div className="text-slate-500">
                  Terakhir diatur oleh <strong>{defaultPwMeta.updatedBy}</strong> pada{' '}
                  {formatTanggalIndonesia(defaultPwMeta.updatedAt)}.
                </div>
              ) : (
                <div className="text-slate-500">
                  Belum ada kata sandi default khusus. Masukkan kata sandi di bawah bila ingin menetapkan default seragam untuk karyawan baru.
                </div>
              )}
            </div>

            {isCustomDefaultActive && (
              <button
                type="button"
                disabled={savingDefaultPw}
                onClick={handleResetDefaultPasswordToRandom}
                className="h-9 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-center disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Pakai Acak Otomatis</span>
              </button>
            )}
          </div>

          {/* Form Tetapkan Default Kata Sandi */}
          <form onSubmit={handleSaveCustomDefaultPassword} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-7">
                <label
                  htmlFor="admin-default-pw"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {isCustomDefaultActive
                    ? 'Ubah Kata Sandi Awal Default'
                    : 'Tetapkan Kata Sandi Awal Default'}
                </label>
                <div className="relative">
                  <input
                    id="admin-default-pw"
                    type={showCustomDefaultPw ? 'text' : 'password'}
                    value={customDefaultPw}
                    onChange={(e) => setCustomDefaultPw(e.target.value)}
                    placeholder="Minimal 6 karakter (gabungan huruf & angka, mis. Ucil2026)"
                    autoComplete="new-password"
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustomDefaultPw(!showCustomDefaultPw)}
                    aria-label={showCustomDefaultPw ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer"
                  >
                    {showCustomDefaultPw ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="md:col-span-5">
                <button
                  type="submit"
                  disabled={savingDefaultPw || !customDefaultPw.trim()}
                  className="w-full h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
                >
                  {savingDefaultPw ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Simpan Default Kata Sandi</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {(defaultPwMeta?.pendingEmployeesCount || 0) > 0 && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={applyToPending}
                  onChange={(e) => setApplyToPending(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-amber-400 text-emerald-700 focus:ring-emerald-600 shrink-0 cursor-pointer"
                />
                <span className="leading-relaxed">
                  Terapkan juga ke{' '}
                  <strong>{defaultPwMeta?.pendingEmployeesCount} karyawan aktif</strong> yang belum membuat kata sandi pribadi (akun yang sudah memiliki kata sandi pribadi tidak akan berubah).
                </span>
              </label>
            )}
          </form>
        </div>
      )}

      {showExcelImport && (
        <AdminEmployeeImport
          employees={employees}
          authToken={authToken}
          adminName={adminName}
          onRefreshStore={async () => {
            await onRefreshStore();
            await fetchDefaultPasswordMeta();
          }}
          onClose={() => setShowExcelImport(false)}
          onNotify={onNotify}
        />
      )}

      {/* Banner Sandi Awal Karyawan Baru */}
      {newEmpCredentialBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs sm:text-sm text-emerald-950">
            <div className="font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-emerald-700" />
              <span>
                Akun Baru Siap — {newEmpCredentialBanner.nama} ({newEmpCredentialBanner.nik})
              </span>
            </div>
            {newEmpCredentialBanner.passwordSource === 'default' ? (
              <p className="text-emerald-900">
                Akun ini menggunakan <strong>kata sandi awal default yang ditentukan Admin</strong> dan wajib diganti menjadi kata sandi pribadi saat login pertama.
              </p>
            ) : (
              <p className="text-emerald-900">
                Sandi awal sementara:{' '}
                <code className="px-2 py-0.5 rounded bg-white border border-emerald-300 font-mono font-bold text-emerald-900">
                  {newEmpCredentialBanner.initialPassword}
                </code>{' '}
                (wajib diganti menjadi kata sandi pribadi saat karyawan login pertama kali, atau kirim tautan reset ke email karyawan).
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setNewEmpCredentialBanner(null)}
            className="h-9 px-3 rounded-lg border border-emerald-300 bg-white text-xs font-semibold text-emerald-900 hover:bg-emerald-100 self-start sm:self-center cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Form Tambah Karyawan */}
      <form
        onSubmit={handleAddEmployee}
        className="bg-white rounded-2xl border border-[#E2E8E5] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <UserPlus className="w-4 h-4 text-emerald-700" />
            <span>
              {isCustomDefaultActive
                ? 'Tambah Karyawan Baru (Pakai Default Kata Sandi Admin)'
                : 'Tambah Karyawan Baru (Sandi awal acak unik otomatis)'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowDefaultPasswordPanel(true)}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
          >
            {isCustomDefaultActive ? 'Ubah Default Sandi' : 'Atur Default Sandi'}
          </button>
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
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Email (Opsional / Menyusul)
            </label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Kosongkan jika menyusul"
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
                <th className="py-3.5 px-4">Keamanan Sandi</th>
                <th className="py-3.5 px-4">Kuota Bulan Ini</th>
                <th className="py-3.5 px-5 text-right">Aksi &amp; Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredEmployees.map((emp) => {
                const quota = calculateMonthlyQuota(emp.id, orders, targetMonth);
                const isSendingReset = sendingResetId === emp.id;

                return (
                  <tr key={emp.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-5 align-top">
                      <div className="font-semibold text-slate-900">
                        {emp.nama}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">
                          ({emp.nik})
                        </span>
                      </div>
                      {editingEmailId === emp.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            handleSaveInlineEmail(emp);
                          }}
                          className="mt-1.5 flex items-center gap-1.5"
                        >
                          <input
                            type="email"
                            value={editingEmailValue}
                            onChange={(e) => setEditingEmailValue(e.target.value)}
                            placeholder="nama@perusahaan.co.id"
                            autoFocus
                            className="h-7 px-2.5 rounded-lg border border-emerald-400 text-xs text-slate-900 w-48 focus:outline-none focus:ring-2 focus:ring-emerald-600/25"
                          />
                          <button
                            type="submit"
                            disabled={savingEmailId === emp.id}
                            aria-label="Simpan email"
                            className="h-7 px-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center cursor-pointer disabled:opacity-50"
                          >
                            {savingEmailId === emp.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmailId(null);
                              setEditingEmailValue('');
                            }}
                            aria-label="Batal ubah email"
                            className="h-7 px-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 text-xs inline-flex items-center cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </form>
                      ) : emp.email.trim() ? (
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                          <span>{emp.email}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmailId(emp.id);
                              setEditingEmailValue(emp.email);
                            }}
                            title="Ubah alamat email"
                            aria-label={`Ubah email ${emp.nama}`}
                            className="p-0.5 text-slate-400 hover:text-emerald-700 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs mt-0.5">
                          <span className="text-slate-400 italic">Email belum diisi</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmailId(emp.id);
                              setEditingEmailValue('');
                            }}
                            className="text-emerald-700 hover:text-emerald-800 font-semibold hover:underline cursor-pointer"
                          >
                            + Lengkapi
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-600">
                      <div className="font-medium text-slate-800">{emp.departemen}</div>
                      <div>{emp.golongan}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      {emp.mustChangePassword ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Wajib Ganti Sandi</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Sandi Pribadi Aktif</span>
                        </div>
                      )}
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
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={!emp.aktif || !emp.email.trim() || isSendingReset}
                          onClick={() => handleSendResetLink(emp)}
                          title={
                            !emp.email.trim()
                              ? 'Email belum diisi — lengkapi email terlebih dahulu untuk mengirim link reset'
                              : 'Kirim tautan reset kata sandi ke email karyawan'
                          }
                          className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                        >
                          {isSendingReset ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                          ) : (
                            <Mail className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                          <span>Link Reset</span>
                        </button>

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
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Preview Email Reset Sandi (khusus Admin saat mode simulasi email) */}
      {resetPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E2E8E5] shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Preview Email Reset Kata Sandi (Mode Simulasi)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tujuan: <strong>{resetPreview.toNama}</strong> ({resetPreview.toEmail}) · Berlaku 30 menit (1× pakai)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetPreview(null)}
                aria-label="Tutup preview email reset"
                className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
                <p className="leading-relaxed">
                  Layanan email masih dalam <strong>mode simulasi</strong> (kunci Resend belum diatur). Anda dapat menyalin tautan reset satu kali pakai di bawah ini untuk pengujian atau mengirimkannya secara pribadi ke karyawan terkait.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={resetPreview.resetUrl}
                    className="flex-1 h-9 px-3 rounded-lg border border-amber-300 bg-white font-mono text-[11px] text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopyResetUrl(resetPreview.resetUrl)}
                    className="h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Disalin' : 'Salin Link'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                <div className="px-4 py-2 border-b border-slate-200 text-xs text-slate-600 bg-white">
                  Subjek: <strong className="text-slate-900">{resetPreview.subject}</strong>
                </div>
                <iframe
                  title="Preview Email Reset Kata Sandi"
                  srcDoc={resetPreview.htmlPreview}
                  sandbox=""
                  className="w-full h-[380px] bg-white"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
