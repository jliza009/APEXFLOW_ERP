import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog, computeDiff } from '../services/audit.service';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

const lineSchema = z.object({
  itemName: z.string().min(1),
  quantity: z.number().positive(),
  uom: z.string().min(1),
  unitPrice: z.number().min(0),
});

const poSchema = z.object({
  supplierId: z.string(),
  dateRequired: z.string(),
  notes: z.string().optional(),
  currency: z.string().default('KES'),
  linkedInboundOrderId: z.string().optional(),
  lines: z.array(lineSchema).min(1),
});

router.get('/', requirePermission('purchase_orders', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, supplierId } = req.query;
  const pos = await prisma.purchaseOrder.findMany({
    where: {
      companyId: req.companyId!,
      ...(status ? { status: status as any } : {}),
      ...(supplierId ? { supplierId: String(supplierId) } : {}),
    },
    include: {
      supplier: { select: { id: true, name: true } },
      createdByUser: { select: { id: true, name: true } },
      lines: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: pos });
});

router.get('/:id', requirePermission('purchase_orders', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const po = await prisma.purchaseOrder.findFirst({
    where: { id: req.params.id, companyId: req.companyId! },
    include: {
      supplier: true,
      createdByUser: { select: { id: true, name: true } },
      lines: true,
      grns: { include: { loggedByUser: { select: { id: true, name: true } }, lines: true } },
    },
  });
  if (!po) { res.status(404).json({ success: false, error: 'PO not found' }); return; }
  res.json({ success: true, data: po });
});

router.post('/', requirePermission('purchase_orders', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = poSchema.parse(req.body);
    const po = await prisma.purchaseOrder.create({
      data: {
        companyId: req.companyId!,
        supplierId: body.supplierId,
        dateRequired: new Date(body.dateRequired),
        notes: body.notes,
        currency: body.currency,
        linkedInboundOrderId: body.linkedInboundOrderId,
        createdBy: req.user!.id,
        lines: { create: body.lines },
      },
      include: { supplier: { select: { id: true, name: true } }, lines: true },
    });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'CREATE', entityType: 'purchase_order', entityId: po.id, ipAddress: req.ip });
    res.status(201).json({ success: true, data: po });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.put('/:id', requirePermission('purchase_orders', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, notes } = req.body;
    const old = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
    if (!old) { res.status(404).json({ success: false, error: 'PO not found' }); return; }
    const updated = await prisma.purchaseOrder.update({
      where: { id: req.params.id },
      data: { ...(status ? { status } : {}), ...(notes !== undefined ? { notes } : {}) },
    });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'UPDATE', entityType: 'purchase_order', entityId: updated.id, changes: computeDiff(old as any, updated as any), ipAddress: req.ip });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.delete('/:id', requirePermission('purchase_orders', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const po = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, companyId: req.companyId!, status: 'DRAFT' } });
  if (!po) { res.status(404).json({ success: false, error: 'PO not found or cannot be deleted (not in DRAFT)' }); return; }
  await prisma.purchaseOrder.delete({ where: { id: req.params.id } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'DELETE', entityType: 'purchase_order', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true, message: 'PO deleted' });
});

export default router;
