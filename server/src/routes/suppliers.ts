import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog, computeDiff } from '../services/audit.service';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

const schema = z.object({
  name: z.string().min(1).max(255),
  contactPerson: z.string().optional(),
  kraPin: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  paymentTerms: z.string().optional(),
  leadTimeDays: z.number().int().min(0).optional(),
});

router.get('/', requirePermission('suppliers', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { search } = req.query;
  const suppliers = await prisma.supplier.findMany({
    where: { companyId: req.companyId!, ...(search ? { name: { contains: String(search) } } : {}) },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: suppliers });
});

router.get('/:id', requirePermission('suppliers', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const s = await prisma.supplier.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!s) { res.status(404).json({ success: false, error: 'Supplier not found' }); return; }
  res.json({ success: true, data: s });
});

router.post('/', requirePermission('suppliers', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = schema.parse(req.body);
    const supplier = await prisma.supplier.create({ data: { ...body, companyId: req.companyId! } });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'CREATE', entityType: 'supplier', entityId: supplier.id, ipAddress: req.ip });
    res.status(201).json({ success: true, data: supplier });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.put('/:id', requirePermission('suppliers', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = schema.partial().parse(req.body);
    const old = await prisma.supplier.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
    if (!old) { res.status(404).json({ success: false, error: 'Supplier not found' }); return; }
    const updated = await prisma.supplier.update({ where: { id: req.params.id }, data: body });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'UPDATE', entityType: 'supplier', entityId: updated.id, changes: computeDiff(old as any, updated as any), ipAddress: req.ip });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.delete('/:id', requirePermission('suppliers', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const s = await prisma.supplier.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!s) { res.status(404).json({ success: false, error: 'Supplier not found' }); return; }
  await prisma.supplier.delete({ where: { id: req.params.id } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'DELETE', entityType: 'supplier', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true, message: 'Supplier deleted' });
});

export default router;
