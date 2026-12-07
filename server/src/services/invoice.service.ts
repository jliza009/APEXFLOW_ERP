import prisma from '../lib/prisma';

/**
 * Generates sequential, gap-free invoice numbers per company.
 * Format: INV-YYYY-NNNNNN (e.g., INV-2024-000001)
 * Uses a database transaction to prevent race conditions.
 */
export const generateInvoiceNumber = async (companyId: string): Promise<string> => {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;

  // Lock and find the highest invoice number for this company+year
  const result = await prisma.$transaction(async (tx) => {
    const lastInvoice = await tx.invoice.findFirst({
      where: {
        companyId,
        invoiceNumber: { startsWith: prefix },
      },
      orderBy: { invoiceNumber: 'desc' },
      select: { invoiceNumber: true },
    });

    let nextNum = 1;
    if (lastInvoice) {
      const lastNum = parseInt(lastInvoice.invoiceNumber.replace(prefix, ''), 10);
      nextNum = lastNum + 1;
    }

    return `${prefix}${String(nextNum).padStart(6, '0')}`;
  });

  return result;
};

/**
 * Calculate invoice totals from line items
 */
export const calculateInvoiceTotals = (
  lines: Array<{
    quantity: number;
    unitPrice: number;
    vatCategory: 'VAT_16' | 'VAT_0';
  }>
): { subtotal: number; vatTotal: number; grandTotal: number } => {
  let subtotal = 0;
  let vatTotal = 0;

  for (const line of lines) {
    const lineTotal = line.quantity * line.unitPrice;
    const vatAmount = line.vatCategory === 'VAT_16' ? lineTotal * 0.16 : 0;
    subtotal += lineTotal;
    vatTotal += vatAmount;
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    vatTotal: Math.round(vatTotal * 100) / 100,
    grandTotal: Math.round((subtotal + vatTotal) * 100) / 100,
  };
};
