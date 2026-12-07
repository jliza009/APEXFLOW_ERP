import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog, computeDiff } from '../services/audit.service';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

const schema = z.object({
  itemName: z.string().min(1).max(255),
  uom: z.string().min(1).max(50),
  unitPrice: z.number().min(0),
  vatCategory: z.enum(['VAT_16', 'VAT_0']),
  currency: z.string().min(3).max(10).default('KES'),
  isActive: z.boolean().default(true),
});

router.get('/', requirePermission('pricing', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { search, activeOnly } = req.query;
  const items = await prisma.priceItem.findMany({
    where: {
      companyId: req.companyId!,
      ...(activeOnly === 'true' ? { isActive: true } : {}),
      ...(search ? { itemName: { contains: String(search) } } : {}),
    },
    orderBy: { itemName: 'asc' },
  });
  res.json({ success: true, data: items });
});

router.get('/:id', requirePermission('pricing', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const item = await prisma.priceItem.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!item) { res.status(404).json({ success: false, error: 'Price item not found' }); return; }
  res.json({ success: true, data: item });
});

router.post('/', requirePermission('pricing', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = schema.parse(req.body);
    const item = await prisma.priceItem.create({ data: { ...body, companyId: req.companyId! } });

    // Auto-create stock level entry
    await prisma.stockLevel.upsert({
      where: { companyId_itemId: { companyId: req.companyId!, itemId: item.id } },
      create: { companyId: req.companyId!, itemId: item.id, quantityOnHand: 0 },
      update: {},
    });

    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'CREATE', entityType: 'price_item', entityId: item.id, ipAddress: req.ip });
    res.status(201).json({ success: true, data: item });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.put('/:id', requirePermission('pricing', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = schema.partial().parse(req.body);
    const old = await prisma.priceItem.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
    if (!old) { res.status(404).json({ success: false, error: 'Price item not found' }); return; }
    const updated = await prisma.priceItem.update({ where: { id: req.params.id }, data: body });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'UPDATE', entityType: 'price_item', entityId: updated.id, changes: computeDiff(old as any, updated as any), ipAddress: req.ip });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.delete('/:id', requirePermission('pricing', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const item = await prisma.priceItem.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!item) { res.status(404).json({ success: false, error: 'Price item not found' }); return; }
  await prisma.priceItem.update({ where: { id: req.params.id }, data: { isActive: false } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'DELETE', entityType: 'price_item', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true, message: 'Item deactivated' });
});

export default router;
