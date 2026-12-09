import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { Employee, LoginAppearanceConfig } from '../types/koperasi';
import { getBannerImageClasses } from '../lib/bannerStyle';

interface LoginScreenProps {
  appearance: LoginAppearanceConfig;
  initialResetToken?: string | null;
  onClearResetToken?: () => void;
  onLoginSuccess: (user: Omit<Employee, 'password'>, token: string) => void;
}

type AuthView = 'login' | 'forgot' | 'reset';

interface VerifiedResetInfo {
  nik: string;
  nama: string;
  maskedEmail: string;
  expiresAt: string;
}

export function LoginScreen({
  appearance,
  initialResetToken,
  onClearResetToken,
  onLoginSuccess,
}: LoginScreenProps) {
  const [view, setView] = useState<AuthView>(initialResetToken ? 'reset' : 'login');

  // Login state
  const [nik, setNik] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [appearance.bannerUrl]);

  useEffect(() => {
    setLogoImgError(false);
  }, [appearance.logoImageUrl]);

  // Forgot password state
  const [forgotNik, setForgotNik] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSentMsg, setForgotSentMsg] = useState<string | null>(null);

  // Reset password state
  const [resetToken, setResetToken] = useState(initialResetToken || '');
  const [verifyingToken, setVerifyingToken] = useState(Boolean(initialResetToken));
  const [verifiedReset, setVerifiedReset] = useState<VerifiedResetInfo | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  useEffect(() => {
    if (!initialResetToken) return;
    setResetToken(initialResetToken);
    setView('reset');
    setVerifyingToken(true);
    setResetError(null);

    fetch(`/api/auth/reset-password/verify?token=${encodeURIComponent(initialResetToken)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setResetError(data.error || 'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa.');
          setVerifiedReset(null);
          return;
        }
        setVerifiedReset({
          nik: data.nik,
          nama: data.nama,
          maskedEmail: data.maskedEmail,
          expiresAt: data.expiresAt,
        });
      })
      .catch(() => {
        setResetError('Tidak dapat memverifikasi tautan reset kata sandi. Periksa koneksi Anda.');
      })
      .finally(() => {
        setVerifyingToken(false);
      });
  }, [initialResetToken]);

  const hasMinLen = newPassword.length >= 8;
  const hasLetter = /[A-Za-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const isNewPasswordStrong = hasMinLen && hasLetter && hasNumber && passwordsMatch;

  async function handleSubmitLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!nik.trim() || !password) {
      setError('Mohon isi NIK dan kata sandi pribadi Anda terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nik: nik.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal masuk. Periksa kembali NIK dan kata sandi Anda.');
        return;
      }
      onLoginSuccess(data.user, data.token || '');
    } catch {
      setError('Tidak dapat terhubung ke server UCIL (Usaha Kecil). Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitForgot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setForgotSentMsg(null);

    if (!forgotNik.trim() || !forgotEmail.trim()) {
      setError('Masukkan NIK dan alamat email yang terdaftar di data karyawan.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nik: forgotNik.trim(),
          email: forgotEmail.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Permintaan reset kata sandi gagal diproses.');
        return;
      }
      setForgotSentMsg(
        data.message ||
          'Jika NIK dan email sesuai dengan data karyawan aktif, tautan reset kata sandi telah dikirim ke email Anda.'
      );
    } catch {
      setError('Tidak dapat terhubung ke server. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmitReset(e: React.FormEvent) {
    e.preventDefault();
    setResetError(null);

    if (!isNewPasswordStrong) {
      setResetError('Pastikan kata sandi baru memenuhi seluruh kriteria keamanan dan cocok.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetToken,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetError(data.error || 'Gagal memperbarui kata sandi.');
        return;
      }

      if (verifiedReset?.nik) {
        setNik(verifiedReset.nik);
      }
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setVerifiedReset(null);
      setResetToken('');
      onClearResetToken?.();
      setSuccessMsg(
        data.message || 'Kata sandi baru berhasil disimpan. Silakan masuk dengan kata sandi baru Anda.'
      );
      setView('login');
    } catch {
      setResetError('Terjadi gangguan koneksi saat menyimpan kata sandi baru.');
    } finally {
      setLoading(false);
    }
  }

  function switchToLogin() {
    setError(null);
    setResetError(null);
    setForgotSentMsg(null);
    onClearResetToken?.();
    setView('login');
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto bg-white rounded-3xl border border-[#E2E8E5] shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Visual Column */}
        <div className="lg:col-span-6 relative overflow-hidden bg-emerald-900 text-white flex flex-col justify-end min-h-[240px] lg:min-h-[600px]">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 to-emerald-950" />
          {!imgError && appearance.bannerUrl && (
            <img
              src={appearance.bannerUrl}
              alt={appearance.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`absolute inset-0 w-full h-full transition-all duration-200 ${getBannerImageClasses(
                appearance
              )}`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/45 to-emerald-950/30 pointer-events-none" />

          <div className="relative z-10 p-6 sm:p-8 space-y-3">
            <div className="flex items-center gap-4">
              <div
                className={`${
                  appearance.organizationHeader
                    ? 'w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl'
                    : 'w-11 h-11 sm:w-12 sm:h-12 rounded-xl'
                } bg-white text-emerald-800 font-bold flex items-center justify-center shadow-sm shrink-0 overflow-hidden ${
                  appearance.organizationHeader
                    ? (appearance.logoText || 'U').length > 1
                      ? 'text-xl sm:text-2xl'
                      : 'text-3xl sm:text-4xl'
                    : 'text-xl'
                }`}
              >
                {appearance.logoImageUrl && !logoImgError ? (
                  <img
                    src={appearance.logoImageUrl}
                    alt={`Logo ${appearance.title}`}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{appearance.logoText || 'U'}</span>
                )}
              </div>
              <div className="min-w-0">
                {appearance.organizationHeader && (
                  <div className="text-[11px] sm:text-xs font-semibold tracking-wide text-emerald-100/90 leading-snug whitespace-pre-line mb-0.5">
                    {appearance.organizationHeader}
                  </div>
                )}
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight whitespace-pre-line">
                  {appearance.title}
                </h1>
              </div>
            </div>
            {appearance.description && (
              <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed max-w-md">
                {appearance.description}
              </p>
            )}
            {appearance.highlights.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-100/80">
                {appearance.highlights.map((item, idx) => (
                  <span key={`${item}-${idx}`} className="inline-flex items-center gap-x-4">
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
          {/* VIEW 1: LOGIN */}
          {view === 'login' && (
            <>
              <div className="mb-7">
                <h2 className="text-2xl font-bold text-slate-900">Masuk ke Portal</h2>
                <p className="text-sm text-slate-600 mt-1.5">
                  Gunakan Nomor Induk Karyawan (NIK) dan kata sandi pribadi Anda.
                </p>
              </div>

              {successMsg && (
                <div
                  role="status"
                  className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-700" />
                  <span>{successMsg}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmitLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="nik-input"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    NIK Karyawan
                  </label>
                  <input
                    id="nik-input"
                    type="text"
                    value={nik}
                    onChange={(e) => setNik(e.target.value)}
                    placeholder="Masukkan NIK Anda"
                    autoComplete="username"
                    className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 transition-colors"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="password-input"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Kata Sandi Pribadi
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setSuccessMsg(null);
                        setForgotSentMsg(null);
                        setForgotNik(nik);
                        setView('forgot');
                      }}
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                    >
                      Lupa kata sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="password-input"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi pribadi"
                      autoComplete="current-password"
                      className="w-full h-12 pl-4 pr-12 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer"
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

              <div className="mt-8 pt-5 border-t border-slate-200 flex items-start gap-3 text-xs text-slate-600 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-800">Keamanan Akun Karyawan</p>
                  <p className="mt-0.5">
                    Jangan bagikan kata sandi pribadi Anda kepada siapa pun. Jika lupa sandi atau belum menerima sandi awal, klik{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setForgotSentMsg(null);
                        setForgotNik(nik);
                        setView('forgot');
                      }}
                      className="font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      Lupa kata sandi?
                    </button>{' '}
                    untuk menerima tautan reset ke email terdaftar Anda.
                  </p>
                </div>
              </div>
            </>
          )}

          {/* VIEW 2: FORGOT PASSWORD */}
          {view === 'forgot' && (
            <>
              <button
                type="button"
                onClick={switchToLogin}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-5 self-start cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Halaman Masuk</span>
              </button>

              <div className="mb-6">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mb-3">
                  <Mail className="w-5 h-5" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">Lupa Kata Sandi</h2>
                <p className="text-sm text-slate-600 mt-1.5">
                  Masukkan NIK dan alamat email karyawan Anda. Kami akan mengirimkan tautan reset kata sandi (berlaku 30 menit) ke email tersebut.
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

              {forgotSentMsg ? (
                <div className="space-y-5">
                  <div
                    role="status"
                    className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm space-y-2"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                      <span>Permintaan Reset Diproses</span>
                    </div>
                    <p className="leading-relaxed text-emerald-800">{forgotSentMsg}</p>
                    <p className="text-xs text-emerald-700">
                      Periksa kotak masuk atau folder spam email Anda. Bila tidak menerima email, hubungi Admin UCIL (Usaha Kecil) untuk memastikan alamat email terdaftar sudah benar.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={switchToLogin}
                    className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition-colors cursor-pointer"
                  >
                    Kembali ke Halaman Masuk
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitForgot} className="space-y-4">
                  <div>
                    <label
                      htmlFor="forgot-nik-input"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      NIK Karyawan
                    </label>
                    <input
                      id="forgot-nik-input"
                      type="text"
                      value={forgotNik}
                      onChange={(e) => setForgotNik(e.target.value)}
                      placeholder="Contoh: 102404"
                      className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="forgot-email-input"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Email Karyawan Terdaftar
                    </label>
                    <input
                      id="forgot-email-input"
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="nama@perusahaan.co.id"
                      className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Mengirim Tautan...</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-4 h-4" />
                        <span>Kirim Tautan Reset ke Email</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          )}

          {/* VIEW 3: RESET PASSWORD VIA TOKEN */}
          {view === 'reset' && (
            <>
              <div className="mb-6">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mb-3">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900">Atur Ulang Kata Sandi</h2>
                <p className="text-sm text-slate-600 mt-1.5">
                  Buat kata sandi pribadi baru untuk mengamankan akun UCIL Anda.
                </p>
              </div>

              {verifyingToken ? (
                <div className="py-10 text-center space-y-3">
                  <Loader2 className="w-7 h-7 animate-spin text-emerald-700 mx-auto" />
                  <p className="text-sm text-slate-600">Memverifikasi tautan reset kata sandi...</p>
                </div>
              ) : !verifiedReset ? (
                <div className="space-y-5">
                  <div
                    role="alert"
                    className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                    <span>
                      {resetError ||
                        'Tautan reset kata sandi tidak valid, sudah digunakan, atau telah kedaluwarsa.'}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onClearResetToken?.();
                        setResetError(null);
                        setView('forgot');
                      }}
                      className="flex-1 h-11 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm cursor-pointer"
                    >
                      Minta Tautan Baru
                    </button>
                    <button
                      type="button"
                      onClick={switchToLogin}
                      className="flex-1 h-11 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm cursor-pointer"
                    >
                      Kembali Masuk
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitReset} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 space-y-0.5">
                    <div className="font-semibold">
                      {verifiedReset.nama}{' '}
                      <span className="font-mono text-emerald-700">({verifiedReset.nik})</span>
                    </div>
                    <div className="text-emerald-800">Email terverifikasi: {verifiedReset.maskedEmail}</div>
                  </div>

                  {resetError && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2.5"
                    >
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
                      <span>{resetError}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reset-new-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Kata Sandi Baru
                    </label>
                    <div className="relative">
                      <input
                        id="reset-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 8 karakter (huruf & angka)"
                        autoComplete="new-password"
                        className="w-full h-12 pl-4 pr-12 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        aria-label={showNewPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500 hover:text-slate-700 rounded-lg cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reset-confirm-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Ulangi Kata Sandi Baru
                    </label>
                    <input
                      id="reset-confirm-password"
                      type={showNewPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Ketik ulang kata sandi baru"
                      autoComplete="new-password"
                      className="w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                    <div className="font-semibold text-slate-700">Ketentuan Kata Sandi Pribadi:</div>
                    <div className={hasMinLen ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                      {hasMinLen ? '✓' : '•'} Minimal 8 karakter
                    </div>
                    <div className={hasLetter ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                      {hasLetter ? '✓' : '•'} Mengandung minimal 1 huruf (A–Z)
                    </div>
                    <div className={hasNumber ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                      {hasNumber ? '✓' : '•'} Mengandung minimal 1 angka (0–9)
                    </div>
                    <div
                      className={passwordsMatch ? 'text-emerald-700 font-medium' : 'text-slate-500'}
                    >
                      {passwordsMatch ? '✓' : '•'} Konfirmasi kata sandi cocok
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !isNewPasswordStrong}
                    className="w-full h-12 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Menyimpan Kata Sandi...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>Simpan Kata Sandi Baru</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
