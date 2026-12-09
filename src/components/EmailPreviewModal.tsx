import { MailCheck, Paperclip, X } from 'lucide-react';
import { EmailLog, Order } from '../types/koperasi';
import { renderInvoiceEmailHtml } from '../lib/invoiceEmailTemplate';
import { formatTanggalIndonesia } from '../lib/koperasiEngine';

interface EmailPreviewModalProps {
  order: Order;
  emailLog?: EmailLog;
  onClose: () => void;
}

export function EmailPreviewModal({ order, emailLog, onClose }: EmailPreviewModalProps) {
  const html = emailLog?.htmlPreview || renderInvoiceEmailHtml(order);
  const subject =
    emailLog?.subject || `Invoice ${order.nomorInvoice} — Pre-Order UCIL (Usaha Kecil)`;
  const attachment = emailLog?.attachmentName || `${order.nomorInvoice}.pdf`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-preview-title"
    >
      <div className="bg-white w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <MailCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="email-preview-title" className="text-sm font-semibold text-slate-900 truncate">
                Preview Email Invoice
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {emailLog ? `${emailLog.status} · ${formatTanggalIndonesia(emailLog.sentAt)}` : 'Simulasi Template HTML Responsif'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup preview email"
            className="w-10 h-10 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Email Header Metadata */}
        <div className="px-5 py-3 bg-[#F8FAF9] border-b border-slate-200 text-xs space-y-1.5">
          <div className="flex flex-wrap gap-x-2">
            <span className="text-slate-500 w-16 shrink-0">Kepada:</span>
            <span className="font-medium text-slate-900">
              {order.employeeNama}{' '}
              {order.employeeEmail.trim()
                ? `<${order.employeeEmail}>`
                : '(Email belum diisi)'}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <span className="text-slate-500 w-16 shrink-0">Subjek:</span>
            <span className="font-medium text-slate-900">{subject}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="text-slate-500 w-16 shrink-0">Lampiran:</span>
            <span className="inline-flex items-center gap-1 font-mono text-emerald-800 font-medium">
              <Paperclip className="w-3.5 h-3.5" />
              {attachment}
            </span>
          </div>
        </div>

        {/* Sandboxed Responsive HTML Email Preview */}
        <div className="flex-1 bg-slate-100 p-3 sm:p-4 overflow-y-auto">
          <iframe
            title={`Email Invoice ${order.nomorInvoice}`}
            srcDoc={html}
            className="w-full h-[520px] bg-white rounded-xl border border-slate-200"
          />
        </div>
      </div>
    </div>
  );
}
