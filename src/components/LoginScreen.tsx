import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Employee } from '../types/koperasi';

interface LoginScreenProps {
  onLoginSuccess: (user: Omit<Employee, 'password'>) => void;
}

const DEMO_ACCOUNTS = [
  {
    nik: '102401',
    password: '123',
    label: 'Budi Santoso',
    roleDesc: 'Karyawan Produksi · Kuota bulan ini terpakai (1/1)',
    type: 'karyawan' as const,
  },
  {
    nik: '102404',
    password: '123',
    label: 'Dewi Lestari',
    roleDesc: 'Karyawan HRD · Kuota bulan ini tersedia (0/1)',
    type: 'karyawan' as const,
  },
  {
    nik: 'ADMIN01',
    password: '123',
    label: 'Ratna Kartika',
    roleDesc: 'Admin UCIL (Usaha Kecil) · Kelola & Rekap',
    type: 'admin' as const,
  },
];

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [nik, setNik] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  async function handleLogin(targetNik: string, targetPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nik: targetNik, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal masuk. Periksa kembali NIK dan kata sandi Anda.');
        return;
      }
      onLoginSuccess(data.user);
    } catch {
      setError('Tidak dapat terhubung ke server UCIL (Usaha Kecil). Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nik.trim() || !password) {
      setError('Mohon isi NIK dan kata sandi terlebih dahulu.');
      return;
    }
    handleLogin(nik, password);
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto bg-white rounded-3xl border border-[#E2E8E5] shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Visual Column */}
        <div className="lg:col-span-6 relative bg-emerald-900 text-white flex flex-col justify-end min-h-[240px] lg:min-h-[600px]">
          {!imgError ? (
            <img
              src="/src/assets/images/koperasi_hero_banner_1794901718458.jpg"
              alt="Konter Pengambilan Paket UCIL (Usaha Kecil)"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 to-emerald-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/45 to-emerald-950/30" />

          <div className="relative z-10 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white text-emerald-800 font-bold flex items-center justify-center text-xl shadow-sm shrink-0">
                U
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                UCIL (Usaha Kecil)
              </h1>
            </div>
            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed max-w-md">
              Sistem pre-order khusus Usaha Kecil terjadwal oleh Admin, kuota 1 paket per karyawan setiap bulan, dan invoice resmi langsung ke email Anda.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-100/80">
              <span>Jadwal Buka-Tutup Order</span>
              <span aria-hidden="true">·</span>
              <span>1 Paket / Bulan</span>
              <span aria-hidden="true">·</span>
              <span>Invoice PDF Otomatis</span>
            </div>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-900">Masuk ke Portal</h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Gunakan Nomor Induk Karyawan (NIK) dan kata sandi UCIL (Usaha Kecil) Anda.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="nik-input" className="block text-sm font-medium text-slate-700 mb-1.5">
                NIK Karyawan
              </label>
              <input
                id="nik-input"
                type="text"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="Contoh: 102401 atau ADMIN01"
                autoComplete="username"
                className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="password-input"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  className="w-full h-12 pl-4 pr-12 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-lg"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white font-semibold text-base transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Memeriksa Akun...</span>
                </>
              ) : (
                <>
                  <span>Masuk Portal</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {/* Demo Quick Login */}
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Akses Cepat Demo (Sandi: 123)
              </span>
            </div>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.nik}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setNik(acc.nik);
                    setPassword(acc.password);
                    handleLogin(acc.nik, acc.password);
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        acc.type === 'admin'
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {acc.type === 'admin' ? (
                        <ShieldCheck className="w-4 h-4" />
                      ) : (
                        <UserCheck className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {acc.label} <span className="font-mono text-xs text-slate-500">({acc.nik})</span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">{acc.roleDesc}</div>
                    </div>
                  </div>
                  <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
