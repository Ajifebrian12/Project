import { renderInvoiceEmailHtml } from '../src/lib/invoiceEmailTemplate';
import { EmailLog, Order } from '../src/types/koperasi';

/**
 * Layanan pengiriman email invoice.
 * Mendukung Resend via RESEND_API_KEY, SMTP (env vars), atau mode demo simulasi
 * yang menghasilkan HTML responsif penuh untuk preview di antarmuka.
 */
export async function sendInvoiceEmail(order: Order): Promise<EmailLog> {
  const htmlPreview = renderInvoiceEmailHtml(order);
  const subject = `Invoice ${order.nomorInvoice} — Pre-Order UCIL (Usaha Kecil)`;
  const attachmentName = `${order.nomorInvoice}.pdf`;
  const sentAt = new Date().toISOString();

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.EMAIL_FROM?.trim() || 'UCIL (Usaha Kecil) <ucil@usahakecil.co.id>';
  const providerPref = process.env.EMAIL_PROVIDER?.trim() || 'demo';

  const recipientEmail = order.employeeEmail?.trim() || '';

  if (providerPref === 'resend' && resendApiKey && recipientEmail) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [recipientEmail],
          subject,
          html: htmlPreview,
        }),
      });

      if (res.ok) {
        return {
          id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          orderId: order.id,
          nomorInvoice: order.nomorInvoice,
          toEmail: order.employeeEmail,
          toNama: order.employeeNama,
          subject,
          provider: 'resend',
          status: 'Terkirim',
          sentAt,
          htmlPreview,
          attachmentName,
        };
      }
    } catch (err) {
      console.error('Resend API fallback to demo simulation:', err);
    }
  }

  // Mode simulasi demo (atau fallback aman bila kredensial SMTP/Resend belum diisi)
  return {
    id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    orderId: order.id,
    nomorInvoice: order.nomorInvoice,
    toEmail: order.employeeEmail,
    toNama: order.employeeNama,
    subject,
    provider: 'demo',
    status: 'Terkirim (Simulasi)',
    sentAt,
    htmlPreview,
    attachmentName,
  };
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PasswordResetEmailPayload {
  toEmail: string;
  toNama: string;
  nik: string;
  resetUrl: string;
  expiresMinutes: number;
}

export interface PasswordResetEmailResult {
  provider: 'demo' | 'resend';
  status: 'Terkirim' | 'Terkirim (Simulasi)';
  sentAt: string;
  subject: string;
  htmlPreview: string;
}

function renderPasswordResetEmailHtml(payload: PasswordResetEmailPayload): string {
  const safeNama = escapeHtml(payload.toNama);
  const safeNik = escapeHtml(payload.nik);
  const safeUrl = escapeHtml(payload.resetUrl);
  const safeExp = escapeHtml(String(payload.expiresMinutes));

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Kata Sandi — UCIL (Usaha Kecil)</title>
</head>
<body style="margin:0;padding:24px;background-color:#F8FAF9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8E5;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#047857;padding:24px 28px;color:#FFFFFF;">
        <div style="font-size:18px;font-weight:700;letter-spacing:-0.01em;">UCIL (Usaha Kecil)</div>
        <div style="font-size:13px;color:#D1FAE5;margin-top:4px;">Permintaan Reset Kata Sandi Akun Karyawan</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Halo <strong>${safeNama}</strong> (NIK: <span style="font-family:monospace;">${safeNik}</span>),</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
          Kami menerima permintaan untuk mengatur ulang kata sandi akun portal UCIL (Usaha Kecil) Anda. Klik tombol di bawah ini untuk membuat kata sandi pribadi baru:
        </p>
        <div style="text-align:center;margin:24px 0;">
          <a href="${safeUrl}" style="display:inline-block;background:#EA580C;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:13px 26px;border-radius:10px;">
            Atur Ulang Kata Sandi
          </a>
        </div>
        <p style="margin:0 0 12px;font-size:12px;line-height:1.6;color:#64748B;">
          Tautan ini hanya berlaku satu kali selama <strong>${safeExp} menit</strong>. Demi keamanan, jangan bagikan tautan ini kepada siapa pun.
        </p>
        <p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:#64748B;word-break:break-all;">
          Jika tombol tidak berfungsi, salin tautan berikut ke browser Anda:<br />
          <span style="color:#047857;">${safeUrl}</span>
        </p>
        <hr style="border:none;border-top:1px solid #E2E8E5;margin:20px 0;" />
        <p style="margin:0;font-size:12px;color:#94A3B8;line-height:1.5;">
          Jika Anda tidak pernah meminta reset kata sandi, abaikan email ini. Kata sandi akun Anda tetap aman dan tidak berubah.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendPasswordResetEmail(
  payload: PasswordResetEmailPayload
): Promise<PasswordResetEmailResult> {
  const htmlPreview = renderPasswordResetEmailHtml(payload);
  const subject = `Reset Kata Sandi Akun UCIL (${payload.nik})`;
  const sentAt = new Date().toISOString();

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.EMAIL_FROM?.trim() || 'UCIL (Usaha Kecil) <ucil@usahakecil.co.id>';
  const providerPref = process.env.EMAIL_PROVIDER?.trim() || 'demo';

  if (providerPref === 'resend' && resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [payload.toEmail],
          subject,
          html: htmlPreview,
        }),
      });

      if (res.ok) {
        return {
          provider: 'resend',
          status: 'Terkirim',
          sentAt,
          subject,
          htmlPreview,
        };
      }
    } catch (err) {
      console.error('Resend password reset fallback to simulation:', err);
    }
  }

  return {
    provider: 'demo',
    status: 'Terkirim (Simulasi)',
    sentAt,
    subject,
    htmlPreview,
  };
}

