import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog, computeDiff } from '../services/audit.service';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

const lineSchema = z.object({
  itemId: z.string(),
  quantity: z.number().positive(),
  uom: z.string().min(1),
  unitPrice: z.number().min(0),
});

const orderSchema = z.object({
  clientId: z.string(),
  orderDate: z.string(),
  notes: z.string().optional(),
  lines: z.array(lineSchema).min(1),
});

router.get('/', requirePermission('inbound_orders', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, clientId, search } = req.query;
  const orders = await prisma.inboundOrder.findMany({
    where: {
      companyId: req.companyId!,
      ...(status ? { status: status as any } : {}),
      ...(clientId ? { clientId: String(clientId) } : {}),
    },
    include: {
      client: { select: { id: true, name: true } },
      createdByUser: { select: { id: true, name: true } },
      lines: { include: { item: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: orders });
});

router.get('/:id', requirePermission('inbound_orders', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const order = await prisma.inboundOrder.findFirst({
    where: { id: req.params.id, companyId: req.companyId! },
    include: {
      client: true,
      createdByUser: { select: { id: true, name: true } },
      lines: { include: { item: true } },
    },
  });
  if (!order) { res.status(404).json({ success: false, error: 'Order not found' }); return; }
  res.json({ success: true, data: order });
});

router.post('/', requirePermission('inbound_orders', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = orderSchema.parse(req.body);
    const order = await prisma.inboundOrder.create({
      data: {
        companyId: req.companyId!,
        clientId: body.clientId,
        orderDate: new Date(body.orderDate),
        notes: body.notes,
        createdBy: req.user!.id,
        lines: {
          create: body.lines.map(l => ({
            itemId: l.itemId,
            quantity: l.quantity,
            uom: l.uom,
            unitPrice: l.unitPrice,
          })),
        },
      },
      include: {
        client: { select: { id: true, name: true } },
        lines: { include: { item: true } },
      },
    });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'CREATE', entityType: 'inbound_order', entityId: order.id, ipAddress: req.ip });
    res.status(201).json({ success: true, data: order });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.put('/:id', requirePermission('inbound_orders', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, notes } = req.body;
    const old = await prisma.inboundOrder.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
    if (!old) { res.status(404).json({ success: false, error: 'Order not found' }); return; }
    const updated = await prisma.inboundOrder.update({
      where: { id: req.params.id },
      data: { ...(status ? { status } : {}), ...(notes !== undefined ? { notes } : {}) },
    });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'UPDATE', entityType: 'inbound_order', entityId: updated.id, changes: computeDiff(old as any, updated as any), ipAddress: req.ip });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.delete('/:id', requirePermission('inbound_orders', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const order = await prisma.inboundOrder.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!order) { res.status(404).json({ success: false, error: 'Order not found' }); return; }
  await prisma.inboundOrder.delete({ where: { id: req.params.id } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'DELETE', entityType: 'inbound_order', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true, message: 'Order deleted' });
});

export default router;
