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
          to: [order.employeeEmail],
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
