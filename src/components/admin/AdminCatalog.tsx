import { useRef, useState } from 'react';
import {
  Edit3,
  ImagePlus,
  Info,
  Loader2,
  PackageOpen,
  PackagePlus,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ItemMaster,
  PackageComposition,
  PackageProduct,
  UnitSatuan,
} from '../../types/koperasi';
import { formatRupiah } from '../../lib/koperasiEngine';

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file gambar maksimal 10 MB.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(outputMime, 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface AdminCatalogProps {
  items: ItemMaster[];
  packages: PackageProduct[];
  authToken: string;
  onRefreshStore: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const FOTO_PRESETS = [
  {
    label: 'Paket Hemat Sembako',
    url: '/src/assets/images/paket_hemat_sembako_1794901717128.jpg',
  },
  {
    label: 'Paket Keluarga Sehat',
    url: '/src/assets/images/paket_keluarga_sehat_1794901718009.jpg',
  },
  {
    label: 'Paket Dapur Praktis',
    url: '/src/assets/images/paket_dapur_praktis_1794901718716.jpg',
  },
];

export function AdminCatalog({
  items,
  packages,
  authToken,
  onRefreshStore,
  onNotify,
}: AdminCatalogProps) {
  const [subTab, setSubTab] = useState<'paket' | 'item'>('paket');

  // State Item Master Form
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemNama, setItemNama] = useState('');
  const [itemSatuan, setItemSatuan] = useState<UnitSatuan>('kg');
  const [itemHarga, setItemHarga] = useState('');

  // State Package Form
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgNama, setPkgNama] = useState('');
  const [pkgDeskripsi, setPkgDeskripsi] = useState('');
  const [pkgHarga, setPkgHarga] = useState('');
  const [pkgFoto, setPkgFoto] = useState(FOTO_PRESETS[0].url);
  const [pkgKomposisi, setPkgKomposisi] = useState<PackageComposition[]>([
    { itemId: items[0]?.id || '', qty: 1 },
  ]);
  const [uploadingFormPhoto, setUploadingFormPhoto] = useState(false);
  const [uploadingCardId, setUploadingCardId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const formPhotoInputRef = useRef<HTMLInputElement>(null);
  const cardPhotoInputRef = useRef<HTMLInputElement>(null);
  const [pendingCardPhotoPkgId, setPendingCardPhotoPkgId] = useState<string | null>(null);

  function resetItemForm() {
    setEditingItemId(null);
    setItemNama('');
    setItemSatuan('kg');
    setItemHarga('');
  }

  function startEditItem(item: ItemMaster) {
    setEditingItemId(item.id);
    setItemNama(item.nama);
    setItemSatuan(item.satuan);
    setItemHarga(String(item.hargaBeliVendor));
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemNama.trim() || !itemHarga) {
      onNotify('Lengkapi nama item dan harga beli vendor.', 'error');
      return;
    }

    const url = editingItemId ? `/api/items/${editingItemId}` : '/api/items';
    const method = editingItemId ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        nama: itemNama,
        satuan: itemSatuan,
        hargaBeliVendor: Number(itemHarga),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Gagal menyimpan item.', 'error');
      return;
    }
    resetItemForm();
    await onRefreshStore();
    onNotify(editingItemId ? 'Item berhasil diperbarui.' : 'Item baru ditambahkan.', 'success');
  }

  async function handleDeleteItem(id: string) {
    const res = await fetch(`/api/items/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Item tidak dapat dihapus.', 'error');
      return;
    }
    await onRefreshStore();
    onNotify('Item dihapus dari daftar master.', 'success');
  }

  function resetPkgForm() {
    setEditingPkgId(null);
    setPkgNama('');
    setPkgDeskripsi('');
    setPkgHarga('');
    setPkgFoto(FOTO_PRESETS[0].url);
    setPkgKomposisi([{ itemId: items[0]?.id || '', qty: 1 }]);
  }

  function startEditPkg(pkg: PackageProduct) {
    setEditingPkgId(pkg.id);
    setPkgNama(pkg.nama);
    setPkgDeskripsi(pkg.deskripsi);
    setPkgHarga(String(pkg.hargaJual));
    setPkgFoto(pkg.fotoUrl);
    setPkgKomposisi(structuredClone(pkg.komposisi));
  }

  async function handleSavePkg(e: React.FormEvent) {
    e.preventDefault();
    const validComp = pkgKomposisi.filter((c) => c.itemId && c.qty > 0);
    if (!pkgNama.trim() || !pkgHarga || validComp.length === 0) {
      onNotify('Lengkapi nama paket, harga jual, dan minimal 1 item komposisi.', 'error');
      return;
    }

    const url = editingPkgId ? `/api/packages/${editingPkgId}` : '/api/packages';
    const method = editingPkgId ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        nama: pkgNama,
        deskripsi: pkgDeskripsi,
        hargaJual: Number(pkgHarga),
        fotoUrl: pkgFoto,
        komposisi: validComp,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Gagal menyimpan paket.', 'error');
      return;
    }
    resetPkgForm();
    await onRefreshStore();
    onNotify(
      editingPkgId
        ? 'Paket diperbarui. Pesanan yang sudah masuk tetap memakai snapshot harga lama.'
        : 'Paket sembako baru berhasil ditambahkan.',
      'success'
    );
  }

  async function handleTogglePkgActive(pkg: PackageProduct) {
    const res = await fetch(`/api/packages/${pkg.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ aktif: !pkg.aktif }),
    });
    if (res.ok) {
      await onRefreshStore();
      onNotify(`Paket "${pkg.nama}" ${!pkg.aktif ? 'diaktifkan' : 'dinonaktifkan'}.`, 'success');
    }
  }

  async function handleFormPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFormPhoto(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPkgFoto(dataUrl);
      onNotify('Foto produk berhasil dimuat ke pratinjau. Klik Simpan Paket untuk menerapkan.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal mengunggah gambar.', 'error');
    } finally {
      setUploadingFormPhoto(false);
      if (formPhotoInputRef.current) formPhotoInputRef.current.value = '';
    }
  }

  async function handleCardPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const targetPkgId = pendingCardPhotoPkgId;
    if (!file || !targetPkgId) return;

    setUploadingCardId(targetPkgId);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const res = await fetch(`/api/packages/${targetPkgId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ fotoUrl: dataUrl }),
      });
      if (!res.ok) {
        onNotify('Gagal menyimpan foto produk baru.', 'error');
        return;
      }
      setFailedImages((prev) => ({ ...prev, [targetPkgId]: false }));
      if (editingPkgId === targetPkgId) {
        setPkgFoto(dataUrl);
      }
      await onRefreshStore();
      onNotify('Foto produk paket berhasil diperbarui.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memproses gambar.', 'error');
    } finally {
      setUploadingCardId(null);
      setPendingCardPhotoPkgId(null);
      if (cardPhotoInputRef.current) cardPhotoInputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kelola Paket &amp; Master Item</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Atur harga beli vendor per item serta komposisi paket kebutuhan pokok yang dijual ke karyawan.
          </p>
        </div>

        {/* Sub-tab Segmented Control */}
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setSubTab('paket')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'paket'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kelola Paket ({packages.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('item')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'item'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Master Item ({items.length})
          </button>
        </div>
      </div>

      {subTab === 'paket' ? (
        <div className="space-y-6">
          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>
              Perubahan komposisi atau harga paket hanya berlaku untuk pesanan baru dan tidak akan mengubah pesanan yang sudah masuk (tersimpan sebagai snapshot).
            </span>
          </div>

          {/* Form Tambah / Edit Paket */}
          <form
            onSubmit={handleSavePkg}
            className="bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <PackagePlus className="w-4 h-4 text-emerald-700" />
                <span>{editingPkgId ? 'Edit Paket Sembako' : 'Tambah Paket Baru'}</span>
              </div>
              {editingPkgId && (
                <button
                  type="button"
                  onClick={resetPkgForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nama Paket</label>
                <input
                  type="text"
                  value={pkgNama}
                  onChange={(e) => setPkgNama(e.target.value)}
                  placeholder="Contoh: Paket Ramadhan Berkah"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Harga Jual (Rp)</label>
                <input
                  type="number"
                  value={pkgHarga}
                  onChange={(e) => setPkgHarga(e.target.value)}
                  placeholder="150000"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Deskripsi Singkat</label>
              <input
                type="text"
                value={pkgDeskripsi}
                onChange={(e) => setPkgDeskripsi(e.target.value)}
                placeholder="Ringkasan isi dan kegunaan paket..."
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
              />
            </div>

            {/* Foto Produk Upload & Preset */}
            <div className="p-4 rounded-xl bg-[#F8FAF9] border border-[#E2E8E5] flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-full sm:w-40 aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                {pkgFoto ? (
                  <img
                    src={pkgFoto}
                    alt="Pratinjau foto paket"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <PackageOpen className="w-8 h-8 text-slate-400" />
                )}
              </div>

              <div className="flex-1 space-y-2.5">
                <div className="text-xs font-semibold text-slate-800">Foto Produk Paket</div>
                <p className="text-xs text-slate-500">
                  Unggah gambar dari perangkat Anda (JPG, PNG, WebP) atau pilih foto preset bawaan.
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={formPhotoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFormPhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingFormPhoto}
                    onClick={() => formPhotoInputRef.current?.click()}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {uploadingFormPhoto ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>{uploadingFormPhoto ? 'Memproses...' : 'Upload Gambar'}</span>
                  </button>

                  <select
                    aria-label="Pilih foto preset"
                    value={FOTO_PRESETS.some((f) => f.url === pkgFoto) ? pkgFoto : 'CUSTOM'}
                    onChange={(e) => {
                      if (e.target.value !== 'CUSTOM') setPkgFoto(e.target.value);
                    }}
                    className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700"
                  >
                    {!FOTO_PRESETS.some((f) => f.url === pkgFoto) && (
                      <option value="CUSTOM">Foto Upload Kustom</option>
                    )}
                    {FOTO_PRESETS.map((f) => (
                      <option key={f.url} value={f.url}>
                        Preset: {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Komposisi Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Komposisi Item per Paket
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setPkgKomposisi((prev) => [
                      ...prev,
                      { itemId: items[0]?.id || '', qty: 1 },
                    ])
                  }
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Baris Item</span>
                </button>
              </div>

              <div className="space-y-2">
                {pkgKomposisi.map((row, idx) => (
                  <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <select
                      value={row.itemId}
                      onChange={(e) =>
                        setPkgKomposisi((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, itemId: e.target.value } : r))
                        )
                      }
                      className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      {items.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.nama} ({it.satuan} · Modal {formatRupiah(it.hargaBeliVendor)})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={row.qty}
                      onChange={(e) =>
                        setPkgKomposisi((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, qty: Math.max(1, Number(e.target.value)) } : r
                          )
                        )
                      }
                      className="w-24 h-10 px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
                    />
                    {pkgKomposisi.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPkgKomposisi((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Hapus baris item"
                        className="w-10 h-10 rounded-xl text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm cursor-pointer"
              >
                {editingPkgId ? 'Simpan Perubahan Paket' : '+ Simpan Paket'}
              </button>
            </div>
          </form>

          {/* Hidden input untuk Ganti Foto langsung di kartu */}
          <input
            ref={cardPhotoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleCardPhotoUpload}
            className="hidden"
          />

          {/* Daftar Paket */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {packages.map((pkg) => {
              const modalVendor = pkg.komposisi.reduce((sum, c) => {
                const m = items.find((i) => i.id === c.itemId);
                return sum + (m ? m.hargaBeliVendor * c.qty : 0);
              }, 0);
              const imgFailed = failedImages[pkg.id];
              const isUploadingThis = uploadingCardId === pkg.id;

              return (
                <div
                  key={pkg.id}
                  className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between ${
                    pkg.aktif ? 'border-[#E2E8E5]' : 'border-slate-200 opacity-65'
                  }`}
                >
                  <div>
                    {/* Thumbnail Foto Produk + Tombol Upload Cepat */}
                    <div className="aspect-[4/3] w-full bg-[#F1F5F3] relative overflow-hidden">
                      {!imgFailed && pkg.fotoUrl ? (
                        <img
                          src={pkg.fotoUrl}
                          alt={pkg.nama}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [pkg.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-emerald-700 p-4 text-center">
                          <PackageOpen className="w-8 h-8 mb-1 opacity-70" />
                          <span className="text-xs font-medium">{pkg.nama}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isUploadingThis}
                        onClick={() => {
                          setPendingCardPhotoPkgId(pkg.id);
                          cardPhotoInputRef.current?.click();
                        }}
                        className="absolute bottom-3 right-3 min-h-[36px] px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-900 border border-slate-200 shadow-sm text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isUploadingThis ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                        ) : (
                          <ImagePlus className="w-3.5 h-3.5 text-emerald-700" />
                        )}
                        <span>{isUploadingThis ? 'Mengunggah...' : 'Ganti Foto'}</span>
                      </button>
                    </div>

                    <div className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-slate-900">{pkg.nama}</h3>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {pkg.aktif ? 'Aktif di Katalog' : 'Nonaktif'}
                          </div>
                        </div>
                        <span className="text-base font-bold text-emerald-800 tabular-nums">
                          {formatRupiah(pkg.hargaJual)}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1 bg-[#F8FAF9] p-3 rounded-xl border border-[#E2E8E5]">
                        {pkg.komposisi.map((c) => {
                          const m = items.find((i) => i.id === c.itemId);
                          return (
                            <div key={c.itemId} className="flex justify-between">
                              <span>{m?.nama || c.itemId}</span>
                              <span className="font-semibold tabular-nums">
                                {c.qty} {m?.satuan}
                              </span>
                            </div>
                          );
                        })}
                        <div className="pt-1.5 mt-1.5 border-t border-slate-200 flex justify-between text-slate-500 tabular-nums">
                          <span>Modal Vendor</span>
                          <span>{formatRupiah(modalVendor)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditPkg(pkg)}
                      className="flex-1 h-10 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePkgActive(pkg)}
                      className="flex-1 h-10 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      {pkg.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Tab Master Item */
        <div className="space-y-6">
          <form
            onSubmit={handleSaveItem}
            className="bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">
                {editingItemId ? 'Edit Master Item' : 'Tambah Item Kebutuhan Pokok'}
              </span>
              {editingItemId && (
                <button
                  type="button"
                  onClick={resetItemForm}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Item
                </label>
                <input
                  type="text"
                  value={itemNama}
                  onChange={(e) => setItemNama(e.target.value)}
                  placeholder="Contoh: Kecap Manis Botol"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Satuan
                </label>
                <select
                  value={itemSatuan}
                  onChange={(e) => setItemSatuan(e.target.value as UnitSatuan)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                >
                  <option value="kg">kg</option>
                  <option value="liter">liter</option>
                  <option value="pcs">pcs</option>
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Harga Beli Vendor (Rp)
                </label>
                <input
                  type="number"
                  value={itemHarga}
                  onChange={(e) => setItemHarga(e.target.value)}
                  placeholder="15000"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full h-11 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm cursor-pointer whitespace-nowrap"
                >
                  {editingItemId ? 'Simpan' : '+ Tambah'}
                </button>
              </div>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-[#E2E8E5] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3.5 px-5">Nama Item</th>
                    <th className="py-3.5 px-4 text-center">Satuan</th>
                    <th className="py-3.5 px-4 text-right">Harga Beli Vendor</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-5 font-semibold text-slate-900">{item.nama}</td>
                      <td className="py-3.5 px-4 text-center text-slate-600">{item.satuan}</td>
                      <td className="py-3.5 px-4 text-right font-medium text-slate-900 tabular-nums">
                        {formatRupiah(item.hargaBeliVendor)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => startEditItem(item)}
                            className="h-9 px-3 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="h-9 px-2.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-medium cursor-pointer"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
