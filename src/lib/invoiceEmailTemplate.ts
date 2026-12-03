import { Order } from '../types/koperasi';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
} from './koperasiEngine';

/**
 * Komponen Template Email HTML Responsif untuk Invoice Pesanan Koperasi Karyawan.
 * Digunakan oleh API route sendInvoiceEmail() serta preview demo di aplikasi.
 */
export function renderInvoiceEmailHtml(order: Order): string {
  const itemRowsHtml = order.items
    .map((item) => {
      const komposisiText = item.komposisiSnapshot
        .map((c) => `${c.namaItem} (${c.qtyPerPaket * item.qty} ${c.satuan})`)
        .join(', ');

      return `
        <tr>
          <td style="padding: 14px 12px; border-bottom: 1px solid #E2E8E5; vertical-align: top;">
            <div style="font-weight: 600; color: #0F172A; font-size: 14px;">${item.namaPaket}</div>
            <div style="font-size: 12px; color: #64748B; margin-top: 4px; line-height: 1.4;">
              Isi: ${komposisiText}
            </div>
          </td>
          <td style="padding: 14px 12px; border-bottom: 1px solid #E2E8E5; text-align: center; color: #334155; font-size: 14px; vertical-align: top;">
            ${item.qty}
          </td>
          <td style="padding: 14px 12px; border-bottom: 1px solid #E2E8E5; text-align: right; color: #334155; font-size: 14px; vertical-align: top; white-space: nowrap;">
            ${formatRupiah(item.hargaSatuan)}
          </td>
          <td style="padding: 14px 12px; border-bottom: 1px solid #E2E8E5; text-align: right; font-weight: 600; color: #0F172A; font-size: 14px; vertical-align: top; white-space: nowrap;">
            ${formatRupiah(item.subtotal)}
          </td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoice ${order.nomorInvoice} — UCIL (Usaha Kecil)</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F7F5; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F4F7F5; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 620px; background-color: #FFFFFF; border-radius: 16px; border: 1px solid #DCE5DF; overflow: hidden;">
          <!-- Header UCIL (Usaha Kecil) -->
          <tr>
            <td style="background-color: #15803D; padding: 24px 28px; color: #FFFFFF;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <div style="display: inline-block; vertical-align: middle; width: 38px; height: 38px; background-color: #FFFFFF; border-radius: 10px; text-align: center; line-height: 38px; font-weight: 700; color: #15803D; font-size: 18px;">
                      U
                    </div>
                    <span style="display: inline-block; vertical-align: middle; margin-left: 10px; font-size: 18px; font-weight: 700; letter-spacing: -0.02em;">
                      UCIL (Usaha Kecil)
                    </span>
                  </td>
                  <td align="right" style="vertical-align: middle;">
                    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85;">Invoice Resmi</div>
                    <div style="font-size: 15px; font-weight: 700; font-family: monospace; margin-top: 2px;">${order.nomorInvoice}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Ringkasan Pesanan -->
          <tr>
            <td style="padding: 28px;">
              <p style="margin: 0 0 8px; font-size: 15px; color: #0F172A;">
                Halo <strong>${order.employeeNama}</strong>,
              </p>
              <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #475569;">
                Terima kasih telah melakukan pre-order paket kebutuhan pokok di UCIL (Usaha Kecil). Pesanan Anda telah tercatat dan akan diproses melalui skema <strong>Potong Gaji Bulanan</strong>.
              </p>

              <!-- Info Karyawan & Periode -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAF9; border: 1px solid #E2E8E5; border-radius: 12px; margin-bottom: 24px;">
                <tr>
                  <td style="padding: 16px; width: 50%; vertical-align: top;">
                    <div style="font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.05em;">Data Karyawan</div>
                    <div style="font-size: 14px; font-weight: 600; color: #0F172A; margin-top: 4px;">${order.employeeNama}</div>
                    <div style="font-size: 13px; color: #475569; margin-top: 2px;">NIK: ${order.employeeNik} &middot; ${order.employeeDepartemen}</div>
                  </td>
                  <td style="padding: 16px; width: 50%; vertical-align: top; border-left: 1px solid #E2E8E5;">
                    <div style="font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.05em;">Detail Pemotongan</div>
                    <div style="font-size: 14px; font-weight: 600; color: #15803D; margin-top: 4px;">Potong Gaji ${formatBulanIndonesia(order.bulanPemotongan)}</div>
                    <div style="font-size: 13px; color: #475569; margin-top: 2px;">Tanggal: ${formatTanggalIndonesia(order.dibuatPada)}</div>
                  </td>
                </tr>
              </table>

              <!-- Tabel Rincian Paket -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse: collapse; margin-bottom: 20px;">
                <thead>
                  <tr style="background-color: #F1F5F3;">
                    <th align="left" style="padding: 10px 12px; font-size: 12px; font-weight: 600; color: #475569; border-bottom: 1px solid #DCE5DF;">Paket &amp; Rincian Item</th>
                    <th align="center" style="padding: 10px 12px; font-size: 12px; font-weight: 600; color: #475569; border-bottom: 1px solid #DCE5DF;">Qty</th>
                    <th align="right" style="padding: 10px 12px; font-size: 12px; font-weight: 600; color: #475569; border-bottom: 1px solid #DCE5DF;">Harga</th>
                    <th align="right" style="padding: 10px 12px; font-size: 12px; font-weight: 600; color: #475569; border-bottom: 1px solid #DCE5DF;">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemRowsHtml}
                </tbody>
              </table>

              <!-- Total Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FFF7ED; border: 1px solid #FED7AA; border-radius: 12px;">
                <tr>
                  <td style="padding: 16px 18px;">
                    <div style="font-size: 13px; color: #9A3412;">Total Potongan Gaji (${formatBulanIndonesia(order.bulanPemotongan)})</div>
                    <div style="font-size: 12px; color: #C2410C; margin-top: 2px;">Status Pesanan: <strong>${order.status}</strong></div>
                  </td>
                  <td align="right" style="padding: 16px 18px;">
                    <div style="font-size: 22px; font-weight: 700; color: #EA580C;">${formatRupiah(order.total)}</div>
                  </td>
                </tr>
              </table>

              <!-- Lampiran Info -->
              <p style="margin: 22px 0 0; font-size: 12px; color: #64748B; line-height: 1.5;">
                Lampiran PDF: <strong>${order.nomorInvoice}.pdf</strong> telah disertakan bersama email ini sebagai bukti persetujuan potong gaji karyawan.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8FAF9; padding: 18px 28px; border-top: 1px solid #E2E8E5; text-align: center; font-size: 12px; color: #64748B;">
              UCIL (Usaha Kecil) &middot; Periode ${order.periodNama}<br/>
              Email ini dikirim otomatis oleh sistem pre-order UCIL (Usaha Kecil).
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
