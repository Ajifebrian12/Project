import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Employee } from '../../types/koperasi';
import {
  downloadEmployeeImportTemplateExcel,
  downloadEmployeesExcel,
  ImportedEmployeeRow,
  parseEmployeePlafonExcel,
} from '../../lib/exportHelpers';

interface AdminEmployeeImportProps {
  employees: Omit<Employee, 'password'>[];
  authToken: string;
  adminName: string;
  onRefreshStore: () => Promise<void>;
  onClose: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

interface PreviewRow extends ImportedEmployeeRow {
  mode: 'baru' | 'update' | 'invalid';
  reason?: string;
}

export function AdminEmployeeImport({
  employees,
  authToken,
  adminName,
  onRefreshStore,
  onClose,
  onNotify,
}: AdminEmployeeImportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);

  function classifyRows(rows: ImportedEmployeeRow[]): PreviewRow[] {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return rows.map((row) => {
      const nikUpper = row.nik.trim().toUpperCase();
      const cleanEmail = (row.email || '').trim();
      const hasInvalidEmail = cleanEmail.length > 0 && !emailRegex.test(cleanEmail);

      if (hasInvalidEmail) {
        return {
          ...row,
          nik: nikUpper,
          email: cleanEmail,
          mode: 'invalid',
          reason: 'Format email tidak valid (atau kosongkan jika menyusul)',
        };
      }

      const existing = employees.find((e) => e.nik.toUpperCase() === nikUpper);
      if (existing) {
        return { ...row, nik: nikUpper, email: cleanEmail || undefined, mode: 'update' };
      }
      if (!row.nama || !row.nama.trim()) {
        return {
          ...row,
          nik: nikUpper,
          email: cleanEmail || undefined,
          mode: 'invalid',
          reason: 'Nama wajib diisi untuk karyawan baru',
        };
      }
      return { ...row, nik: nikUpper, email: cleanEmail || undefined, mode: 'baru' };
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsing(true);
    try {
      const parsed = await parseEmployeePlafonExcel(file);
      if (parsed.length === 0) {
        onNotify(
          'Tidak ditemukan baris dengan kolom NIK pada file Excel ini. Periksa kembali template.',
          'error'
        );
        setPreviewRows([]);
        setFileName(null);
        return;
      }
      setFileName(file.name);
      setPreviewRows(classifyRows(parsed));
    } catch {
      onNotify(
        'Gagal membaca file. Pastikan berformat .xlsx, .xls, atau .csv yang valid.',
        'error'
      );
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  const validRows = previewRows.filter((r) => r.mode !== 'invalid');
  const newCount = previewRows.filter((r) => r.mode === 'baru').length;
  const updateCount = previewRows.filter((r) => r.mode === 'update').length;
  const invalidCount = previewRows.filter((r) => r.mode === 'invalid').length;

  async function handleConfirmImport() {
    if (validRows.length === 0) {
      onNotify('Tidak ada baris valid untuk diimpor.', 'error');
      return;
    }

    setImporting(true);
    try {
      const res = await fetch('/api/employees/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ rows: validRows, adminName }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Gagal memproses import data karyawan.', 'error');
        return;
      }

      await onRefreshStore();
      setPreviewRows([]);
      setFileName(null);
      onNotify(
        `Import berhasil: ${data.createdCount} karyawan baru, ${data.updatedCount} data diperbarui.`,
        'success'
      );
      onClose();
    } catch {
      onNotify('Terjadi kesalahan jaringan saat menyimpan data import.', 'error');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-emerald-200 p-5 sm:p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Import Data Karyawan via Excel
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Unduh template, isi atau ubah data karyawan (NIK &amp; Nama wajib; Email, Departemen, Golongan, Password, dan Status bersifat opsional / bisa menyusul), lalu unggah untuk pratinjau.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel import Excel"
          className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Tombol Template */}
        <div className="lg:col-span-5 bg-[#F8FAF9] rounded-xl border border-[#E2E8E5] p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-800">1. Siapkan File Excel</div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Gunakan template kosong untuk menambah karyawan baru atau ekspor data saat ini untuk memperbarui data karyawan secara massal.
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={downloadEmployeeImportTemplateExcel}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-emerald-700 text-emerald-800 hover:bg-emerald-50 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Template Karyawan Baru (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadEmployeesExcel(
                  employees.map((e) => ({ ...e, password: '' }))
                )
              }
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Data Saat Ini (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Upload Dropzone */}
        <div className="lg:col-span-7">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            disabled={parsing || importing}
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-full min-h-[140px] rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-600 hover:bg-emerald-50/40 transition-colors p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer disabled:opacity-60"
          >
            {parsing ? (
              <>
                <Loader2 className="w-7 h-7 text-emerald-700 animate-spin" />
                <span className="text-sm font-semibold text-slate-800">Membaca file Excel...</span>
              </>
            ) : (
              <>
                <Upload className="w-7 h-7 text-emerald-700" />
                <div className="text-sm font-semibold text-slate-900">
                  {fileName ? `File dipilih: ${fileName}` : '2. Klik untuk Unggah File Excel (.xlsx / .xls / .csv)'}
                </div>
                <div className="text-xs text-slate-500">
                  Pratinjau akan muncul sebelum data disimpan
                </div>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Pratinjau Data Sebelum Import */}
      {previewRows.length > 0 && (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-700 flex flex-wrap items-center gap-x-3 gap-y-1">
              <strong className="text-slate-900">Pratinjau ({previewRows.length} baris):</strong>
              <span className="text-emerald-700 font-semibold">{newCount} Baru</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-700 font-semibold">{updateCount} Perbarui</span>
              {invalidCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-700 font-semibold">{invalidCount} Tidak Valid</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewRows([]);
                  setFileName(null);
                }}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                disabled={validRows.length === 0 || importing}
                onClick={handleConfirmImport}
                className="h-9 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Mengimpor...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Proses Import ({validRows.length})</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left border-collapse">
              <thead className="bg-white border-b border-slate-200 text-xs font-semibold text-slate-600 sticky top-0">
                <tr>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-3">NIK</th>
                  <th className="py-2.5 px-3">Nama</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Departemen</th>
                  <th className="py-2.5 px-4 text-right">Golongan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {previewRows.map((row, idx) => (
                  <tr key={`${row.nik}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {row.mode === 'baru' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                          Baru
                        </span>
                      )}
                      {row.mode === 'update' && (
                        <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 font-semibold">
                          Perbarui
                        </span>
                      )}
                      {row.mode === 'invalid' && (
                        <span
                          title={row.reason}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-800 font-semibold"
                        >
                          <AlertCircle className="w-3 h-3" />
                          <span>Tidak Valid</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 tabular-nums">
                      {row.nik}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {row.nama || '-'}
                      {row.reason && (
                        <div className="text-[11px] text-rose-600">{row.reason}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {row.email ? (
                        row.email
                      ) : (
                        <span className="text-slate-400 italic">Menyusul</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{row.departemen || '-'}</td>
                    <td className="py-2.5 px-4 text-right text-slate-700">
                      {row.golongan || 'Golongan II'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
