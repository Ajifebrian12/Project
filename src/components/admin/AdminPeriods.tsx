import { useState } from 'react';
import { CalendarClock, CalendarPlus, Check, Lock, Pencil, Unlock, X } from 'lucide-react';
import { Order, OrderPeriod } from '../../types/koperasi';
import {
  formatBulanIndonesia,
  formatTanggalIndonesia,
  getPeriodEffectiveStatus,
} from '../../lib/koperasiEngine';
import { PeriodStatusBadge } from '../StatusBadge';

interface AdminPeriodsProps {
  periods: OrderPeriod[];
  orders: Order[];
  authToken: string;
  onRefreshStore: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

function toLocalDateTimeInput(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminPeriods({
  periods,
  orders,
  authToken,
  onRefreshStore,
  onNotify,
}: AdminPeriodsProps) {
  const [nama, setNama] = useState('');
  const [tanggalBuka, setTanggalBuka] = useState('2026-12-01T08:00');
  const [batasOrder, setBatasOrder] = useState('2026-12-15T23:59');
  const [bulanPemotongan, setBulanPemotongan] = useState('2026-12');
  const [saving, setSaving] = useState(false);

  // Inline Edit Schedule State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editTanggalBuka, setEditTanggalBuka] = useState('');
  const [editBatasOrder, setEditBatasOrder] = useState('');
  const [editBulan, setEditBulan] = useState('');
  const [updatingEdit, setUpdatingEdit] = useState(false);

  async function handleCreatePeriod(e: React.FormEvent) {
    e.preventDefault();
    if (!nama.trim() || !tanggalBuka || !batasOrder || !bulanPemotongan) {
      onNotify(
        'Lengkapi nama periode, tanggal buka order, tanggal tutup order, dan bulan pemotongan.',
        'error'
      );
      return;
    }
    if (new Date(tanggalBuka).getTime() >= new Date(batasOrder).getTime()) {
      onNotify('Tanggal buka order harus lebih awal daripada tanggal tutup order.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/periods', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          nama,
          tanggalBuka: new Date(tanggalBuka).toISOString(),
          batasOrder: new Date(batasOrder).toISOString(),
          bulanPemotongan,
          status: 'Buka',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal membuat periode baru.', 'error');
        return;
      }
      setNama('');
      await onRefreshStore();
      onNotify('Jadwal periode pre-order baru berhasil dibuat.', 'success');
    } finally {
      setSaving(false);
    }
  }

  function startEditSchedule(period: OrderPeriod) {
    setEditingId(period.id);
    setEditNama(period.nama);
    setEditTanggalBuka(toLocalDateTimeInput(period.tanggalBuka));
    setEditBatasOrder(toLocalDateTimeInput(period.batasOrder));
    setEditBulan(period.bulanPemotongan);
  }

  async function handleSaveSchedule(periodId: string) {
    if (!editNama.trim() || !editTanggalBuka || !editBatasOrder || !editBulan) {
      onNotify('Lengkapi semua kolom jadwal periode.', 'error');
      return;
    }
    if (new Date(editTanggalBuka).getTime() >= new Date(editBatasOrder).getTime()) {
      onNotify('Tanggal buka order harus lebih awal daripada tanggal tutup order.', 'error');
      return;
    }

    setUpdatingEdit(true);
    try {
      const res = await fetch(`/api/periods/${periodId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          nama: editNama,
          tanggalBuka: new Date(editTanggalBuka).toISOString(),
          batasOrder: new Date(editBatasOrder).toISOString(),
          bulanPemotongan: editBulan,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal memperbarui jadwal periode.', 'error');
        return;
      }
      setEditingId(null);
      await onRefreshStore();
      onNotify('Jadwal buka & tutup order berhasil diperbarui.', 'success');
    } finally {
      setUpdatingEdit(false);
    }
  }

  async function handleToggleStatus(period: OrderPeriod) {
    const nextStatus = period.status === 'Buka' ? 'Tutup' : 'Buka';
    const res = await fetch(`/api/periods/${period.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) {
      onNotify('Gagal mengubah status periode.', 'error');
      return;
    }
    await onRefreshStore();
    onNotify(
      nextStatus === 'Tutup'
        ? `${period.nama} ditutup. Rekap Order Vendor siap dikirim ke pemasok.`
        : `${period.nama} diaktifkan kembali mengikuti jadwal tanggal buka & tutup order.`,
      'success'
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kelola Periode &amp; Jadwal Order</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Tentukan tanggal buka dan tutup pemesanan, atur bulan potong gaji, atau tutup periode secara manual.
        </p>
      </div>

      {/* Form Tambah Periode */}
      <form
        onSubmit={handleCreatePeriod}
        className="bg-white rounded-2xl border border-[#E2E8E5] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <CalendarPlus className="w-4 h-4 text-emerald-700" />
          <span>Buat Jadwal Periode Baru</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nama Periode
            </label>
            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Periode Desember 2026"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tanggal &amp; Jam Buka Order
            </label>
            <input
              type="datetime-local"
              value={tanggalBuka}
              onChange={(e) => setTanggalBuka(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Tanggal &amp; Jam Tutup Order
            </label>
            <input
              type="datetime-local"
              value={batasOrder}
              onChange={(e) => setBatasOrder(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Bulan Potong Gaji
            </label>
            <input
              type="month"
              value={bulanPemotongan}
              onChange={(e) => setBulanPemotongan(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Karyawan hanya bisa memesan 1 paket per bulan selama waktu berada di antara tanggal buka &amp; tutup order.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {saving ? 'Menyimpan...' : '+ Simpan Jadwal Periode'}
          </button>
        </div>
      </form>

      {/* Daftar Periode */}
      <div className="space-y-3">
        {periods.map((period) => {
          const orderCount = orders.filter(
            (o) => o.periodId === period.id && o.status !== 'Dibatalkan'
          ).length;
          const scheduleState = getPeriodEffectiveStatus(period);
          const isEditing = editingId === period.id;

          return (
            <div
              key={period.id}
              className="bg-white rounded-2xl border border-[#E2E8E5] p-5 space-y-4"
            >
              {isEditing ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <CalendarClock className="w-4 h-4 text-emerald-700" />
                      <span>Ubah Jadwal Periode</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-4">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Nama Periode
                      </label>
                      <input
                        type="text"
                        value={editNama}
                        onChange={(e) => setEditNama(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Tanggal Buka Order
                      </label>
                      <input
                        type="datetime-local"
                        value={editTanggalBuka}
                        onChange={(e) => setEditTanggalBuka(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Tanggal Tutup Order
                      </label>
                      <input
                        type="datetime-local"
                        value={editBatasOrder}
                        onChange={(e) => setEditBatasOrder(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Bulan Potong
                      </label>
                      <input
                        type="month"
                        value={editBulan}
                        onChange={(e) => setEditBulan(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="h-9 px-3.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={updatingEdit}
                      onClick={() => handleSaveSchedule(period.id)}
                      className="h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{updatingEdit ? 'Menyimpan...' : 'Simpan Jadwal'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-base font-bold text-slate-900">{period.nama}</h2>
                      <PeriodStatusBadge
                        status={period.status}
                        scheduleState={scheduleState}
                      />
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        Buka:{' '}
                        <strong className="text-slate-800 tabular-nums">
                          {formatTanggalIndonesia(period.tanggalBuka)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Tutup:{' '}
                        <strong className="text-slate-800 tabular-nums">
                          {formatTanggalIndonesia(period.batasOrder)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Potong Gaji:{' '}
                        <strong className="text-emerald-800">
                          {formatBulanIndonesia(period.bulanPemotongan)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-medium">{orderCount} pesanan aktif</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditSchedule(period)}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Ubah Jadwal</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleStatus(period)}
                      className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                        period.status === 'Buka'
                          ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'bg-emerald-700 text-white hover:bg-emerald-800'
                      }`}
                    >
                      {period.status === 'Buka' ? (
                        <>
                          <Lock className="w-4 h-4" />
                          <span>Tutup Periode</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="w-4 h-4" />
                          <span>Aktifkan Periode</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
