import puppeteer from 'puppeteer';
import { Invoice, Company, Client } from '@apexflow/shared';

interface GenerateInvoicePDFParams {
  invoice: Invoice & { lines: NonNullable<Invoice['lines']>; client: Client };
  company: Company;
}

export const generateInvoicePDF = async (params: GenerateInvoicePDFParams): Promise<Buffer> => {
  const { invoice, company } = params;

  const logoHtml = company.logoUrl
    ? `<img src="${company.logoUrl}" alt="${company.name}" style="max-height: 70px; max-width: 200px; object-fit: contain;" />`
    : `<div style="font-size: 28px; font-weight: 800; color: #1e3a8a;">${company.name}</div>`;

  const vatRate = 0.16;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1a1a2e; background: #fff; padding: 0; }
        .page { padding: 48px; max-width: 800px; margin: 0 auto; }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; padding-bottom: 24px; border-bottom: 3px solid #1e3a8a; }
        .company-info { text-align: right; }
        .company-info p { font-size: 13px; color: #475569; margin: 2px 0; }
        .invoice-title { margin-bottom: 32px; }
        .invoice-title h1 { font-size: 36px; font-weight: 800; color: #1e3a8a; text-transform: uppercase; letter-spacing: 2px; }
        .invoice-title .number { font-size: 18px; color: #64748b; margin-top: 4px; }
        .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px; }
        .meta-box { background: #f8fafc; border-radius: 8px; padding: 16px; }
        .meta-box h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #94a3b8; margin-bottom: 8px; }
        .meta-box p { font-size: 14px; color: #1e293b; margin: 2px 0; }
        .meta-box .name { font-weight: 700; font-size: 16px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
        thead tr { background: #1e3a8a; color: #ffffff; }
        thead th { padding: 12px 16px; text-align: left; font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
        tbody tr { border-bottom: 1px solid #e2e8f0; }
        tbody tr:nth-child(even) { background: #f8fafc; }
        tbody td { padding: 12px 16px; font-size: 14px; color: #334155; }
        .text-right { text-align: right; }
        .totals { margin-left: auto; width: 300px; }
        .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; color: #475569; border-bottom: 1px solid #e2e8f0; }
        .total-row.grand { font-size: 20px; font-weight: 800; color: #1e3a8a; border-bottom: none; padding-top: 12px; }
        .footer { margin-top: 48px; padding-top: 24px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #94a3b8; }
        .status-badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; }
        .status-DRAFT { background: #f1f5f9; color: #64748b; }
        .status-SENT { background: #dbeafe; color: #1d4ed8; }
        .status-PAID { background: #dcfce7; color: #16a34a; }
        .status-OVERDUE { background: #fee2e2; color: #dc2626; }
      </style>
    </head>
    <body>
      <div class="page">
        <div class="header">
          <div>${logoHtml}</div>
          <div class="company-info">
            <p><strong>${company.name}</strong></p>
            <p>${company.branchName}</p>
            <p>KRA PIN: ${company.kraPin}</p>
            <p>${company.phone}</p>
            <p>${company.email}</p>
          </div>
        </div>

        <div class="invoice-title">
          <h1>Invoice</h1>
          <div class="number">${invoice.invoiceNumber}</div>
          <div style="margin-top: 8px;">
            <span class="status-badge status-${invoice.status}">${invoice.status}</span>
          </div>
        </div>

        <div class="meta">
          <div class="meta-box">
            <h3>Bill To</h3>
            <p class="name">${invoice.client?.name}</p>
            ${invoice.client?.branch ? `<p>${invoice.client.branch}</p>` : ''}
            ${invoice.client?.kraPin ? `<p>KRA PIN: ${invoice.client.kraPin}</p>` : ''}
            ${invoice.client?.email ? `<p>${invoice.client.email}</p>` : ''}
            ${invoice.client?.billingAddress ? `<p>${invoice.client.billingAddress}</p>` : ''}
          </div>
          <div class="meta-box">
            <h3>Invoice Details</h3>
            <p><strong>Date:</strong> ${new Date(invoice.createdAt).toLocaleDateString('en-KE')}</p>
            ${invoice.dueDate ? `<p><strong>Due:</strong> ${new Date(invoice.dueDate).toLocaleDateString('en-KE')}</p>` : ''}
            <p><strong>Currency:</strong> ${invoice.currency}</p>
            ${invoice.client?.paymentTerms ? `<p><strong>Terms:</strong> ${invoice.client.paymentTerms}</p>` : ''}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Item / Description</th>
              <th>UOM</th>
              <th class="text-right">Qty</th>
              <th class="text-right">Unit Price</th>
              <th class="text-right">VAT</th>
              <th class="text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            ${invoice.lines?.map((line, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${line.description || line.item?.itemName || ''}</td>
                <td>${line.item?.uom || ''}</td>
                <td class="text-right">${Number(line.quantity).toFixed(2)}</td>
                <td class="text-right">${invoice.currency} ${Number(line.unitPrice).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</td>
                <td class="text-right">${line.vatCategory === 'VAT_16' ? '16%' : '0%'}</td>
                <td class="text-right">${invoice.currency} ${Number(line.lineTotal).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="totals">
          <div class="total-row">
            <span>Subtotal</span>
            <span>${invoice.currency} ${Number(invoice.subtotal).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="total-row">
            <span>VAT (16%)</span>
            <span>${invoice.currency} ${Number(invoice.vatTotal).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</span>
          </div>
          <div class="total-row grand">
            <span>Grand Total</span>
            <span>${invoice.currency} ${Number(invoice.grandTotal).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>

        ${invoice.notes ? `
          <div style="margin-top: 32px; padding: 16px; background: #f8fafc; border-radius: 8px; border-left: 4px solid #3b82f6;">
            <strong style="font-size: 13px; color: #475569; text-transform: uppercase; letter-spacing: 1px;">Notes</strong>
            <p style="margin-top: 8px; font-size: 14px; color: #334155;">${invoice.notes}</p>
          </div>
        ` : ''}

        <div class="footer">
          <p>Thank you for your business! • Generated by ApexFlow ERP</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
};

export default { generateInvoicePDF };
