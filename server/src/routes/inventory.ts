import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog } from '../services/audit.service';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

router.get('/', requirePermission('inventory', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { search } = req.query;
  const stock = await prisma.stockLevel.findMany({
    where: { companyId: req.companyId! },
    include: { item: true },
    orderBy: { item: { itemName: 'asc' } },
  });

  const filtered = search
    ? stock.filter(s => s.item.itemName.toLowerCase().includes(String(search).toLowerCase()))
    : stock;

  res.json({ success: true, data: filtered });
});

const manualItemSchema = z.object({
  itemName: z.string().min(1).max(255),
  uom: z.string().min(1).max(50),
  unitPrice: z.number().min(0).default(0),
  vatCategory: z.enum(['VAT_16', 'VAT_0']).default('VAT_16'),
  quantityOnHand: z.number().min(0),
});

router.post('/items', requirePermission('inventory', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = manualItemSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.priceItem.create({
        data: {
          companyId: req.companyId!,
          itemName: body.itemName,
          uom: body.uom,
          unitPrice: body.unitPrice,
          vatCategory: body.vatCategory,
        },
      });

      const stock = await tx.stockLevel.upsert({
        where: { companyId_itemId: { companyId: req.companyId!, itemId: item.id } },
        create: { companyId: req.companyId!, itemId: item.id, quantityOnHand: body.quantityOnHand },
        update: { quantityOnHand: body.quantityOnHand },
        include: { item: true },
      });

      return stock;
    });

    await auditLog({
      companyId: req.companyId!,
      profileId: req.user!.id,
      action: 'CREATE',
      entityType: 'inventory_item',
      entityId: result.itemId,
      changes: { quantityOnHand: { old: 0, new: body.quantityOnHand } },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ success: false, error: err.errors[0].message });
      return;
    }
    throw err;
  }
});

const adjustSchema = z.object({
  itemId: z.string(),
  quantityOnHand: z.number().min(0),
});

router.post('/adjust', requirePermission('inventory', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = adjustSchema.parse(req.body);

    const existing = await prisma.stockLevel.findUnique({
      where: { companyId_itemId: { companyId: req.companyId!, itemId: body.itemId } },
    });

    const updated = await prisma.stockLevel.upsert({
      where: { companyId_itemId: { companyId: req.companyId!, itemId: body.itemId } },
      create: { companyId: req.companyId!, itemId: body.itemId, quantityOnHand: body.quantityOnHand },
      update: { quantityOnHand: body.quantityOnHand },
      include: { item: true },
    });

    await auditLog({
      companyId: req.companyId!,
      profileId: req.user!.id,
      action: 'UPDATE',
      entityType: 'stock_level',
      entityId: body.itemId,
      changes: { quantityOnHand: { old: existing?.quantityOnHand ?? 0, new: body.quantityOnHand } },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ success: false, error: err.errors[0].message });
      return;
    }
    throw err;
  }
});

export default router;
