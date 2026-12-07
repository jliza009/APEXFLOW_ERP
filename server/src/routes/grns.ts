import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog } from '../services/audit.service';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

const grnLineSchema = z.object({
  itemId: z.string(),
  quantityReceived: z.number().min(0),
});

const grnSchema = z.object({
  poId: z.string(),
  dateReceived: z.string(),
  notes: z.string().optional(),
  lines: z.array(grnLineSchema).min(1),
});

router.get('/', requirePermission('grns', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { poId } = req.query;
  const grns = await prisma.gRN.findMany({
    where: { companyId: req.companyId!, ...(poId ? { poId: String(poId) } : {}) },
    include: {
      po: { include: { supplier: { select: { id: true, name: true } } } },
      loggedByUser: { select: { id: true, name: true } },
      lines: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ success: true, data: grns });
});

router.get('/:id', requirePermission('grns', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const grn = await prisma.gRN.findFirst({
    where: { id: req.params.id, companyId: req.companyId! },
    include: {
      po: { include: { supplier: true, lines: true } },
      loggedByUser: { select: { id: true, name: true } },
      lines: true,
    },
  });
  if (!grn) { res.status(404).json({ success: false, error: 'GRN not found' }); return; }
  res.json({ success: true, data: grn });
});

router.post('/', requirePermission('grns', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = grnSchema.parse(req.body);
    const receivedLines = body.lines.filter(l => l.quantityReceived > 0);
    if (receivedLines.length === 0) {
      res.status(400).json({ success: false, error: 'At least one line must have a quantity received greater than 0' });
      return;
    }

    // Verify PO belongs to this company
    const po = await prisma.purchaseOrder.findFirst({
      where: { id: body.poId, companyId: req.companyId! },
      include: { lines: true, grns: { include: { lines: true } } },
    });
    if (!po) { res.status(404).json({ success: false, error: 'Purchase order not found' }); return; }

    // Create GRN + update stock levels in one transaction
    const grn = await prisma.$transaction(async (tx) => {
      const newGrn = await tx.gRN.create({
        data: {
          poId: body.poId,
          companyId: req.companyId!,
          dateReceived: new Date(body.dateReceived),
          notes: body.notes,
          loggedBy: req.user!.id,
          lines: { create: receivedLines },
        },
        include: { lines: true },
      });

      for (const line of receivedLines) {
        await tx.stockLevel.upsert({
          where: { companyId_itemId: { companyId: req.companyId!, itemId: line.itemId } },
          create: { companyId: req.companyId!, itemId: line.itemId, quantityOnHand: line.quantityReceived },
          update: { quantityOnHand: { increment: line.quantityReceived } },
        });
      }

      // Calculate total received per PO line (existing GRNs + this receipt)
      const priorReceived = po.grns.flatMap(g => g.lines);
      const allReceived = [...priorReceived, ...receivedLines];

      const poLineTotals = po.lines.map(poLine => {
        const matching = allReceived.filter(r => {
          // Match by itemId if PO line was catalog-linked; fallback by order index not stored on PO line
          return true;
        });
        return matching.reduce((sum, l) => sum + Number(l.quantityReceived), 0);
      });

      const orderedTotal = po.lines.reduce((s, l) => s + Number(l.quantity), 0);
      const receivedTotal = receivedLines.reduce((s, l) => s + Number(l.quantityReceived), 0)
        + priorReceived.reduce((s, l) => s + Number(l.quantityReceived), 0);

      const newStatus = receivedTotal >= orderedTotal ? 'DELIVERED' : 'CONFIRMED';
      await tx.purchaseOrder.update({ where: { id: body.poId }, data: { status: newStatus } });

      return newGrn;
    });

    await auditLog({
      companyId: req.companyId!,
      profileId: req.user!.id,
      action: 'CREATE',
      entityType: 'grn',
      entityId: grn.id,
      changes: { stockUpdated: { old: null, new: receivedLines } },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: grn });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

export default router;
