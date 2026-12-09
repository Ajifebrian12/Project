import { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { Employee } from '../types/koperasi';

interface ForceChangePasswordScreenProps {
  currentUser: Omit<Employee, 'password'>;
  authToken: string;
  onPasswordUpdated: (updatedUser: Omit<Employee, 'password'>) => void;
  onLogout: () => void;
}

export function ForceChangePasswordScreen({
  currentUser,
  authToken,
  onPasswordUpdated,
  onLogout,
}: ForceChangePasswordScreenProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMinLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit =
    currentPassword.length > 0 && hasMinLen && hasLetter && hasNumber && passwordsMatch;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!canSubmit) {
      setError('Pastikan seluruh kolom terisi dan kata sandi baru memenuhi kriteria keamanan.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui kata sandi.');
        return;
      }
      onPasswordUpdated(data.user);
    } catch {
      setError('Gagal terhubung ke server. Silakan coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-center py-8 px-4">
      <div className="max-w-lg w-full mx-auto bg-white rounded-3xl border border-[#E2E8E5] shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 pt-1">
              Buat Kata Sandi Pribadi
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Halo <strong>{currentUser.nama}</strong> ({currentUser.nik}). Demi melindungi akun dan transaksi potong gaji Anda, silakan ganti kata sandi awal dengan kata sandi pribadi sebelum melanjutkan.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="force-current-pw"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Kata Sandi Awal / Saat Ini
            </label>
            <div className="relative">
              <input
                id="force-current-pw"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Masukkan kata sandi yang baru saja Anda pakai masuk"
                autoComplete="current-password"
                className="w-full h-11 pl-4 pr-11 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                aria-label={showPasswords ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="force-new-pw"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Kata Sandi Pribadi Baru
            </label>
            <input
              id="force-new-pw"
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter, kombinasi huruf & angka"
              autoComplete="new-password"
              className="w-full h-11 px-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="force-confirm-pw"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Ulangi Kata Sandi Pribadi Baru
            </label>
            <input
              id="force-confirm-pw"
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang kata sandi baru"
              autoComplete="new-password"
              className="w-full h-11 px-4 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div className="font-semibold text-slate-700 mb-1">Kriteria Kata Sandi Pribadi:</div>
            <div className={hasMinLen ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
              {hasMinLen ? '✓' : '•'} Minimal 8 karakter
            </div>
            <div className={hasLetter ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
              {hasLetter ? '✓' : '•'} Mengandung minimal 1 huruf (A–Z)
            </div>
            <div className={hasNumber ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
              {hasNumber ? '✓' : '•'} Mengandung minimal 1 angka (0–9)
            </div>
            <div className={passwordsMatch ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
              {passwordsMatch ? '✓' : '•'} Konfirmasi kata sandi cocok
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving || !canSubmit}
              className="flex-1 h-12 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>Aktifkan Kata Sandi Pribadi</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="h-12 px-4 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
