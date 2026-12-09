import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { DEFAULT_LOGIN_APPEARANCE } from '../../data/seedData';
import { getBannerImageClasses, normalizeBannerOpacity, normalizeBannerScale } from '../../lib/bannerStyle';
import { compressImageToDataUrl } from '../../lib/imageUpload';
import { BannerFitMode, BannerPosition, LoginAppearanceConfig } from '../../types/koperasi';

const BANNER_FIT_OPTIONS: { value: BannerFitMode; label: string; hint: string }[] = [
  { value: 'cover', label: 'Penuh (Cover)', hint: 'Penuhi bingkai' },
  { value: 'contain', label: 'Utuh (Contain)', hint: 'Tanpa terpotong' },
  { value: 'fill', label: 'Regangkan (Fill)', hint: 'Ikuti bingkai' },
];

const BANNER_POSITION_OPTIONS: { value: BannerPosition; label: string }[] = [
  { value: 'top-left', label: 'Kiri Atas' },
  { value: 'top', label: 'Atas' },
  { value: 'top-right', label: 'Kanan Atas' },
  { value: 'left', label: 'Kiri' },
  { value: 'center', label: 'Tengah' },
  { value: 'right', label: 'Kanan' },
  { value: 'bottom-left', label: 'Kiri Bawah' },
  { value: 'bottom', label: 'Bawah' },
  { value: 'bottom-right', label: 'Kanan Bawah' },
];

interface AdminBannerSettingsProps {
  appearance: LoginAppearanceConfig;
  authToken: string;
  onRefreshStore: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function AdminBannerSettings({
  appearance,
  authToken,
  onRefreshStore,
  onNotify,
}: AdminBannerSettingsProps) {
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [bannerUrl, setBannerUrl] = useState(appearance.bannerUrl);
  const [bannerOpacity, setBannerOpacity] = useState(
    normalizeBannerOpacity(appearance.bannerOpacity)
  );
  const [bannerFit, setBannerFit] = useState<BannerFitMode>(appearance.bannerFit || 'cover');
  const [bannerScale, setBannerScale] = useState(normalizeBannerScale(appearance.bannerScale));
  const [bannerPosition, setBannerPosition] = useState<BannerPosition>(
    appearance.bannerPosition || 'center'
  );
  const [logoText, setLogoText] = useState(appearance.logoText);
  const [logoImageUrl, setLogoImageUrl] = useState<string | null>(appearance.logoImageUrl);
  const [organizationHeader, setOrganizationHeader] = useState(appearance.organizationHeader || '');
  const [title, setTitle] = useState(appearance.title);
  const [description, setDescription] = useState(appearance.description);
  const [highlights, setHighlights] = useState<string[]>([
    appearance.highlights[0] || '',
    appearance.highlights[1] || '',
    appearance.highlights[2] || '',
  ]);

  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);

  useEffect(() => {
    setBannerUrl(appearance.bannerUrl);
    setBannerOpacity(normalizeBannerOpacity(appearance.bannerOpacity));
    setBannerFit(appearance.bannerFit || 'cover');
    setBannerScale(normalizeBannerScale(appearance.bannerScale));
    setBannerPosition(appearance.bannerPosition || 'center');
    setLogoText(appearance.logoText);
    setLogoImageUrl(appearance.logoImageUrl);
    setOrganizationHeader(appearance.organizationHeader || '');
    setTitle(appearance.title);
    setDescription(appearance.description);
    setHighlights([
      appearance.highlights[0] || '',
      appearance.highlights[1] || '',
      appearance.highlights[2] || '',
    ]);
    setImgError(false);
    setLogoImgError(false);
  }, [appearance]);

  const previewHighlights = highlights.map((h) => h.trim()).filter(Boolean);

  const isBannerStyleModified =
    bannerOpacity !== DEFAULT_LOGIN_APPEARANCE.bannerOpacity ||
    bannerFit !== DEFAULT_LOGIN_APPEARANCE.bannerFit ||
    bannerScale !== DEFAULT_LOGIN_APPEARANCE.bannerScale ||
    bannerPosition !== DEFAULT_LOGIN_APPEARANCE.bannerPosition;

  const isModifiedFromDefault =
    bannerUrl !== DEFAULT_LOGIN_APPEARANCE.bannerUrl ||
    isBannerStyleModified ||
    logoText !== DEFAULT_LOGIN_APPEARANCE.logoText ||
    Boolean(logoImageUrl) ||
    organizationHeader !== DEFAULT_LOGIN_APPEARANCE.organizationHeader ||
    title !== DEFAULT_LOGIN_APPEARANCE.title ||
    description !== DEFAULT_LOGIN_APPEARANCE.description ||
    JSON.stringify(previewHighlights) !== JSON.stringify(DEFAULT_LOGIN_APPEARANCE.highlights);

  async function handleBannerFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingBanner(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1400);
      setBannerUrl(dataUrl);
      setImgError(false);
      onNotify('Gambar sampul siap disimpan. Klik "Simpan Perubahan" untuk menerapkan.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memproses file gambar sampul.',
        'error'
      );
    } finally {
      setUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = '';
    }
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 320);
      setLogoImageUrl(dataUrl);
      setLogoImgError(false);
      onNotify('Logo gambar siap disimpan. Klik "Simpan Perubahan" untuk menerapkan.', 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Gagal memproses file gambar logo.',
        'error'
      );
    } finally {
      setUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  }

  async function handleSaveAppearance(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      onNotify('Judul utama halaman login wajib diisi.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/settings/login-appearance', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          bannerUrl,
          bannerOpacity,
          bannerFit,
          bannerScale,
          bannerPosition,
          logoText: logoText.trim() || 'U',
          logoImageUrl,
          organizationHeader: organizationHeader.trim(),
          title: title.trim(),
          description: description.trim(),
          highlights: previewHighlights,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal menyimpan tampilan halaman login.', 'error');
        return;
      }
      await onRefreshStore();
      onNotify('Tampilan halaman login berhasil diperbarui.', 'success');
    } catch {
      onNotify('Terjadi gangguan koneksi saat menyimpan perubahan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetAll() {
    setSaving(true);
    try {
      const res = await fetch('/api/settings/login-appearance', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ reset: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal mengembalikan tampilan bawaan.', 'error');
        return;
      }
      await onRefreshStore();
      onNotify('Seluruh detail tampilan login dikembalikan ke bawaan.', 'success');
    } finally {
      setSaving(false);
    }
  }

  function updateHighlight(index: number, value: string) {
    setHighlights((prev) => prev.map((item, i) => (i === index ? value : item)));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tampilan Halaman Login</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Sesuaikan logo, judul, deskripsi, poin sorotan, dan gambar sampul pada halaman masuk portal.
          </p>
        </div>

        {isModifiedFromDefault && (
          <button
            type="button"
            disabled={saving}
            onClick={handleResetAll}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset ke Bawaan</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Preview persis seperti kolom kiri LoginScreen */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E2E8E5] p-5 space-y-3 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900">Pratinjau Langsung</span>
            <span className="text-xs text-slate-500">Halaman Masuk Karyawan</span>
          </div>

          <div className="relative rounded-2xl overflow-hidden bg-emerald-900 text-white flex flex-col justify-end min-h-[360px] sm:min-h-[460px]">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 to-emerald-950" />
            {!imgError && bannerUrl && (
              <img
                src={bannerUrl}
                alt={title || 'Pratinjau Sampul'}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className={`absolute inset-0 w-full h-full transition-all duration-200 ${getBannerImageClasses(
                  { bannerOpacity, bannerFit, bannerScale, bannerPosition }
                )}`}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/45 to-emerald-950/30 pointer-events-none" />

            <div className="relative z-10 p-6 sm:p-7 space-y-3">
              <div className="flex items-center gap-4">
                <div
                  className={`${
                    organizationHeader.trim()
                      ? 'w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl'
                      : 'w-11 h-11 sm:w-12 sm:h-12 rounded-xl'
                  } bg-white text-emerald-800 font-bold flex items-center justify-center shadow-sm shrink-0 overflow-hidden ${
                    organizationHeader.trim()
                      ? (logoText.trim() || 'U').length > 1
                        ? 'text-xl sm:text-2xl'
                        : 'text-3xl sm:text-4xl'
                      : 'text-xl'
                  }`}
                >
                  {logoImageUrl && !logoImgError ? (
                    <img
                      src={logoImageUrl}
                      alt="Pratinjau Logo"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{logoText.trim() || 'U'}</span>
                  )}
                </div>
                <div className="min-w-0">
                  {organizationHeader.trim() && (
                    <div className="text-[11px] sm:text-xs font-semibold tracking-wide text-emerald-100/90 leading-snug whitespace-pre-line mb-0.5">
                      {organizationHeader}
                    </div>
                  )}
                  <div className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight whitespace-pre-line">
                    {title.trim() || 'UCIL (Usaha Kecil)'}
                  </div>
                </div>
              </div>

              {description.trim() && (
                <p className="text-sm text-emerald-100/90 leading-relaxed max-w-md">
                  {description}
                </p>
              )}

              {previewHighlights.length > 0 && (
                <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-100/80">
                  {previewHighlights.map((item, idx) => (
                    <span key={`${item}-${idx}`} className="inline-flex items-center gap-x-4">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              Hanya Admin yang dapat mengubah tampilan halaman login. Perubahan akan langsung terlihat oleh semua pengguna setelah disimpan.
            </span>
          </div>
        </div>

        {/* Form Pengaturan Detail Tampilan Login */}
        <form
          onSubmit={handleSaveAppearance}
          className="lg:col-span-6 bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6 space-y-6"
        >
          {/* Bagian 1: Logo & Judul */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Type className="w-4 h-4 text-emerald-700" />
              <span>Identitas &amp; Teks Utama</span>
            </div>

            {/* Logo Inisial / Gambar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label
                  htmlFor="login-logo-text"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Inisial Logo (1–3 huruf)
                </label>
                <input
                  id="login-logo-text"
                  type="text"
                  maxLength={3}
                  value={logoText}
                  onChange={(e) => setLogoText(e.target.value)}
                  placeholder="U"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm font-bold text-center uppercase"
                />
              </div>

              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Atau Gunakan Logo Gambar (Opsional)
                </label>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingLogo || saving}
                    onClick={() => logoInputRef.current?.click()}
                    className="flex-1 h-11 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {uploadingLogo ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                    ) : (
                      <Upload className="w-4 h-4 text-emerald-700" />
                    )}
                    <span>{logoImageUrl ? 'Ganti Logo Gambar' : 'Unggah Logo (JPG/PNG)'}</span>
                  </button>
                  {logoImageUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoImageUrl(null)}
                      title="Hapus logo gambar dan gunakan inisial teks"
                      aria-label="Hapus logo gambar"
                      className="h-11 w-11 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Teks Kecil Organisasi / Perusahaan di Atas Judul */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-org-header"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Teks Kecil Atas (Organisasi / Perusahaan)
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {organizationHeader.length}/80
                </span>
              </div>
              <textarea
                id="login-org-header"
                rows={2}
                maxLength={80}
                value={organizationHeader}
                onChange={(e) => setOrganizationHeader(e.target.value)}
                placeholder={'SP LEM SPSI\nPT. Andhana Kirana Yasa'}
                className="w-full p-3 rounded-xl border border-slate-300 text-xs leading-snug focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 resize-none"
              />
            </div>

            {/* Judul */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Judul Utama *
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {title.length}/60
                </span>
              </div>
              <input
                id="login-title"
                type="text"
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="UCIL (Usaha Kecil)"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
              />
            </div>

            {/* Deskripsi */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-desc"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Deskripsi Singkat
                </label>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {description.length}/280
                </span>
              </div>
              <textarea
                id="login-desc"
                rows={3}
                maxLength={280}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan secara singkat layanan pre-order karyawan Anda..."
                className="w-full p-3.5 rounded-xl border border-slate-300 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600 resize-none"
              />
            </div>

            {/* 3 Poin Sorotan Bawah */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Poin Sorotan Bawah (Kosongkan jika tidak ingin ditampilkan)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {highlights.map((item, idx) => (
                  <input
                    key={idx}
                    type="text"
                    maxLength={45}
                    value={item}
                    onChange={(e) => updateHighlight(idx, e.target.value)}
                    placeholder={`Poin ${idx + 1}`}
                    aria-label={`Poin sorotan ${idx + 1}`}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                  />
                ))}
              </div>
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Bagian 2: Gambar Sampul */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ImagePlus className="w-4 h-4 text-emerald-700" />
                <span>Gambar Latar Sampul</span>
              </div>
              {bannerUrl !== DEFAULT_LOGIN_APPEARANCE.bannerUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setBannerUrl(DEFAULT_LOGIN_APPEARANCE.bannerUrl);
                    setImgError(false);
                  }}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
                >
                  Pakai Foto Bawaan
                </button>
              )}
            </div>

            <input
              ref={bannerInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleBannerFileChange}
              className="hidden"
            />

            <button
              type="button"
              disabled={uploadingBanner || saving}
              onClick={() => bannerInputRef.current?.click()}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/40 hover:bg-emerald-50 text-emerald-900 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {uploadingBanner ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                  <span>Memproses Gambar Sampul...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-emerald-700" />
                  <span>Pilih &amp; Ganti Gambar Sampul (JPG, PNG, WebP)</span>
                </>
              )}
            </button>

            {/* Pengaturan Opacity, Ukuran & Posisi Media */}
            <div className="rounded-xl bg-[#F8FAF9] border border-[#E2E8E5] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Penyesuaian Opacity &amp; Ukuran Media
                </span>
                {isBannerStyleModified && (
                  <button
                    type="button"
                    onClick={() => {
                      setBannerOpacity(DEFAULT_LOGIN_APPEARANCE.bannerOpacity);
                      setBannerFit(DEFAULT_LOGIN_APPEARANCE.bannerFit);
                      setBannerScale(DEFAULT_LOGIN_APPEARANCE.bannerScale);
                      setBannerPosition(DEFAULT_LOGIN_APPEARANCE.bannerPosition);
                    }}
                    className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                  >
                    Reset Ukuran &amp; Opacity
                  </button>
                )}
              </div>

              {/* Opacity Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="banner-opacity-range" className="font-semibold text-slate-700">
                    Opacity Gambar Latar
                  </label>
                  <span className="font-mono font-bold text-emerald-800 tabular-nums">
                    {bannerOpacity}%
                  </span>
                </div>
                <input
                  id="banner-opacity-range"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={bannerOpacity}
                  onChange={(e) => setBannerOpacity(Number(e.target.value))}
                  className="w-full accent-emerald-700 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>0% (Sembunyikan)</span>
                  <span>50%</span>
                  <span>100% (Jelas)</span>
                </div>
              </div>

              {/* Mode Ukuran / Fit */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-700">
                  Mode Pas di Media
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {BANNER_FIT_OPTIONS.map((opt) => {
                    const active = bannerFit === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setBannerFit(opt.value)}
                        className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Skala / Zoom Slider */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="banner-scale-range" className="font-semibold text-slate-700">
                    Skala / Ukuran Gambar
                  </label>
                  <span className="font-mono font-bold text-emerald-800 tabular-nums">
                    {bannerScale}%
                  </span>
                </div>
                <input
                  id="banner-scale-range"
                  type="range"
                  min={50}
                  max={200}
                  step={10}
                  value={bannerScale}
                  onChange={(e) => setBannerScale(Number(e.target.value))}
                  className="w-full accent-emerald-700 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>50% (Perkecil)</span>
                  <span>100% (Asli)</span>
                  <span>200% (Perbesar)</span>
                </div>
              </div>

              {/* Posisi Fokus 3x3 */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                  <span className="block text-xs font-semibold text-slate-700">
                    Posisi Fokus Gambar
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Aktif:{' '}
                    <strong className="text-slate-700">
                      {BANNER_POSITION_OPTIONS.find((p) => p.value === bannerPosition)?.label ||
                        'Tengah'}
                    </strong>
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Pilih posisi fokus gambar sampul"
                  className="grid grid-cols-3 gap-1 w-28 shrink-0"
                >
                  {BANNER_POSITION_OPTIONS.map((pos) => {
                    const active = bannerPosition === pos.value;
                    return (
                      <button
                        key={pos.value}
                        type="button"
                        title={pos.label}
                        aria-label={`Posisi ${pos.label}`}
                        onClick={() => setBannerPosition(pos.value)}
                        className={`h-7 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-slate-300 bg-white hover:bg-emerald-50 text-slate-400'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            active ? 'bg-white' : 'bg-slate-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Tombol Simpan */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving || uploadingBanner || uploadingLogo}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Menyimpan Perubahan...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Simpan Perubahan Tampilan Login</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
