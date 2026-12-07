import { Resend } from 'resend';

const FROM = process.env.EMAIL_FROM || 'ApexFlow <noreply@apexflow.app>';

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

interface SendInvoiceEmailParams {
  to: string;
  clientName: string;
  companyName: string;
  invoiceNumber: string;
  grandTotal: number;
  currency: string;
  dueDate?: string;
  pdfBuffer?: Buffer;
}

export const sendInvoiceEmail = async (params: SendInvoiceEmailParams): Promise<void> => {
  const { to, clientName, companyName, invoiceNumber, grandTotal, currency, dueDate, pdfBuffer } = params;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1a1a2e; background: #f8fafc; margin: 0; padding: 0; }
        .container { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
        .header { background: linear-gradient(135deg, #1e3a8a, #3b82f6); padding: 40px; text-align: center; }
        .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 700; }
        .header p { color: rgba(255,255,255,0.8); margin: 8px 0 0; }
        .body { padding: 40px; }
        .invoice-box { background: #f1f5f9; border-radius: 8px; padding: 24px; margin: 24px 0; }
        .invoice-row { display: flex; justify-content: space-between; margin: 8px 0; }
        .label { color: #64748b; font-size: 14px; }
        .value { font-weight: 600; color: #1e293b; }
        .amount { font-size: 28px; font-weight: 700; color: #3b82f6; }
        .footer { background: #f8fafc; padding: 24px 40px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 12px; }
        .btn { display: inline-block; background: #3b82f6; color: #ffffff; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 16px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${companyName}</h1>
          <p>Invoice</p>
        </div>
        <div class="body">
          <p>Dear ${clientName},</p>
          <p>Please find attached your invoice from <strong>${companyName}</strong>.</p>
          <div class="invoice-box">
            <div class="invoice-row">
              <span class="label">Invoice Number</span>
              <span class="value">${invoiceNumber}</span>
            </div>
            <div class="invoice-row">
              <span class="label">Amount Due</span>
              <span class="amount">${currency} ${grandTotal.toLocaleString('en-KE', { minimumFractionDigits: 2 })}</span>
            </div>
            ${dueDate ? `
            <div class="invoice-row">
              <span class="label">Due Date</span>
              <span class="value">${new Date(dueDate).toLocaleDateString('en-KE', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>` : ''}
          </div>
          <p>If you have any questions about this invoice, please don't hesitate to contact us.</p>
          <p>Thank you for your business!</p>
          <p>Best regards,<br><strong>${companyName}</strong></p>
        </div>
        <div class="footer">
          <p>This email was sent by ApexFlow ERP on behalf of ${companyName}.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const attachments = pdfBuffer ? [{
    filename: `Invoice-${invoiceNumber}.pdf`,
    content: pdfBuffer,
  }] : [];

  const resend = getResendClient();
  if (!resend) {
    console.warn('[email] RESEND_API_KEY not set; skipping invoice email');
    return;
  }

  await resend.emails.send({
    from: FROM,
    to: [to],
    subject: `Invoice ${invoiceNumber} from ${companyName}`,
    html,
    attachments,
  });
};

interface SendWelcomeEmailParams {
  to: string;
  name: string;
  companyName: string;
}

export const sendWelcomeEmail = async (params: SendWelcomeEmailParams): Promise<void> => {
  const { to, name, companyName } = params;

  const resend = getResendClient();
  if (!resend) {
    console.warn('[email] RESEND_API_KEY not set; skipping welcome email');
    return;
  }

  await resend.emails.send({
    from: FROM,
    to: [to],
    subject: `Welcome to ${companyName} on ApexFlow`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px;">
        <h2>Welcome, ${name}! 👋</h2>
        <p>You've been added to <strong>${companyName}</strong> on ApexFlow ERP.</p>
        <p>Log in at <a href="${process.env.CLIENT_URL}">${process.env.CLIENT_URL}</a> to get started.</p>
        <p>Best regards,<br>The ApexFlow Team</p>
      </div>
    `,
  });
};

export default { sendInvoiceEmail, sendWelcomeEmail };
