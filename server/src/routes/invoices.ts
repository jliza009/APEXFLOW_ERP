import { Router, Response } from 'express';
import { z } from 'zod';
import path from 'path';
import fs from 'fs';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog, computeDiff } from '../services/audit.service';
import { generateInvoiceNumber, calculateInvoiceTotals } from '../services/invoice.service';
import { generateInvoicePDF } from '../services/pdf.service';
import { sendInvoiceEmail } from '../services/email.service';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

const lineSchema = z.object({
  itemId: z.string(),
  description: z.string().optional(),
  quantity: z.number().positive(),
  unitPrice: z.number().min(0),
  vatCategory: z.enum(['VAT_16', 'VAT_0']),
});

const invoiceSchema = z.object({
  clientId: z.string(),
  dueDate: z.string().optional(),
  notes: z.string().optional(),
  currency: z.string().default('KES'),
  lines: z.array(lineSchema).min(1),
});

router.get('/', requirePermission('invoices', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, clientId } = req.query;
  const invoices = await prisma.invoice.findMany({
    where: {
      companyId: req.companyId!,
      ...(status ? { status: status as any } : {}),
      ...(clientId ? { clientId: String(clientId) } : {}),
    },
    include: {
      client: { select: { id: true, name: true } },
      createdByUser: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: invoices });
});

router.get('/:id', requirePermission('invoices', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const invoice = await prisma.invoice.findFirst({
    where: { id: req.params.id, companyId: req.companyId! },
    include: {
      client: true,
      createdByUser: { select: { id: true, name: true } },
      lines: { include: { item: true } },
    },
  });
  if (!invoice) { res.status(404).json({ success: false, error: 'Invoice not found' }); return; }
  res.json({ success: true, data: invoice });
});

router.post('/', requirePermission('invoices', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = invoiceSchema.parse(req.body);
    const totals = calculateInvoiceTotals(body.lines);
    const invoiceNumber = await generateInvoiceNumber(req.companyId!);

    const invoice = await prisma.invoice.create({
      data: {
        companyId: req.companyId!,
        clientId: body.clientId,
        invoiceNumber,
        currency: body.currency,
        dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
        notes: body.notes,
        subtotal: totals.subtotal,
        vatTotal: totals.vatTotal,
        grandTotal: totals.grandTotal,
        createdBy: req.user!.id,
        lines: {
          create: body.lines.map(l => {
            const lineTotal = l.quantity * l.unitPrice;
            const vatAmount = l.vatCategory === 'VAT_16' ? lineTotal * 0.16 : 0;
            return {
              itemId: l.itemId,
              description: l.description,
              quantity: l.quantity,
              unitPrice: l.unitPrice,
              vatCategory: l.vatCategory,
              lineTotal,
              vatAmount,
            };
          }),
        },
      },
      include: {
        client: true,
        lines: { include: { item: true } },
      },
    });

    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'CREATE', entityType: 'invoice', entityId: invoice.id, ipAddress: req.ip });
    res.status(201).json({ success: true, data: invoice });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.put('/:id/status', requirePermission('invoices', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { status } = req.body;
  const old = await prisma.invoice.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!old) { res.status(404).json({ success: false, error: 'Invoice not found' }); return; }
  const updated = await prisma.invoice.update({ where: { id: req.params.id }, data: { status } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'UPDATE', entityType: 'invoice', entityId: updated.id, changes: { status: { old: old.status, new: status } }, ipAddress: req.ip });
  res.json({ success: true, data: updated });
});

// GET /invoices/:id/pdf — generate and download PDF
router.get('/:id/pdf', requirePermission('invoices', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const invoice = await prisma.invoice.findFirst({
    where: { id: req.params.id, companyId: req.companyId! },
    include: { client: true, lines: { include: { item: true } } },
  });
  if (!invoice) { res.status(404).json({ success: false, error: 'Invoice not found' }); return; }

  const company = await prisma.company.findUnique({ where: { id: req.companyId! } });
  if (!company) { res.status(404).json({ success: false, error: 'Company not found' }); return; }

  const pdfBuffer = await generateInvoicePDF({ invoice: invoice as any, company: company as any });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Invoice-${invoice.invoiceNumber}.pdf"`);
  res.send(pdfBuffer);
});

// POST /invoices/:id/send — email invoice to client
router.post('/:id/send', requirePermission('invoices', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const invoice = await prisma.invoice.findFirst({
    where: { id: req.params.id, companyId: req.companyId! },
    include: { client: true, lines: { include: { item: true } } },
  });
  if (!invoice) { res.status(404).json({ success: false, error: 'Invoice not found' }); return; }
  if (!invoice.client?.email) { res.status(400).json({ success: false, error: 'Client has no email address' }); return; }

  const company = await prisma.company.findUnique({ where: { id: req.companyId! } });
  if (!company) { res.status(404).json({ success: false, error: 'Company not found' }); return; }

  const pdfBuffer = await generateInvoicePDF({ invoice: invoice as any, company: company as any });

  await sendInvoiceEmail({
    to: invoice.client.email,
    clientName: invoice.client.name,
    companyName: company.name,
    invoiceNumber: invoice.invoiceNumber,
    grandTotal: Number(invoice.grandTotal),
    currency: invoice.currency,
    dueDate: invoice.dueDate?.toISOString(),
    pdfBuffer,
  });

  await prisma.invoice.update({ where: { id: req.params.id }, data: { status: 'SENT' } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'UPDATE', entityType: 'invoice', entityId: req.params.id, changes: { emailSent: { old: null, new: invoice.client.email } }, ipAddress: req.ip });

  res.json({ success: true, message: `Invoice emailed to ${invoice.client.email}` });
});

router.delete('/:id', requirePermission('invoices', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const invoice = await prisma.invoice.findFirst({ where: { id: req.params.id, companyId: req.companyId!, status: 'DRAFT' } });
  if (!invoice) { res.status(404).json({ success: false, error: 'Invoice not found or cannot delete (not DRAFT)' }); return; }
  await prisma.invoice.delete({ where: { id: req.params.id } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'DELETE', entityType: 'invoice', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true, message: 'Invoice deleted' });
});

export default router;
