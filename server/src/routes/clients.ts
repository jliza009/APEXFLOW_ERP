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
  branch: z.string().optional(),
  kraPin: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  billingAddress: z.string().optional(),
  paymentTerms: z.string().optional(),
});

router.get('/', requirePermission('clients', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { search } = req.query;
  const clients = await prisma.client.findMany({
    where: {
      companyId: req.companyId!,
      ...(search ? { name: { contains: String(search) } } : {}),
    },
    orderBy: { name: 'asc' },
  });
  res.json({ success: true, data: clients });
});

router.get('/:id', requirePermission('clients', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await prisma.client.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!client) { res.status(404).json({ success: false, error: 'Client not found' }); return; }
  res.json({ success: true, data: client });
});

router.post('/', requirePermission('clients', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = schema.parse(req.body);
    const client = await prisma.client.create({ data: { ...body, companyId: req.companyId! } });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'CREATE', entityType: 'client', entityId: client.id, ipAddress: req.ip });
    res.status(201).json({ success: true, data: client });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.put('/:id', requirePermission('clients', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = schema.partial().parse(req.body);
    const old = await prisma.client.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
    if (!old) { res.status(404).json({ success: false, error: 'Client not found' }); return; }
    const updated = await prisma.client.update({ where: { id: req.params.id }, data: body });
    await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'UPDATE', entityType: 'client', entityId: updated.id, changes: computeDiff(old as any, updated as any), ipAddress: req.ip });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

router.delete('/:id', requirePermission('clients', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await prisma.client.findFirst({ where: { id: req.params.id, companyId: req.companyId! } });
  if (!client) { res.status(404).json({ success: false, error: 'Client not found' }); return; }
  await prisma.client.delete({ where: { id: req.params.id } });
  await auditLog({ companyId: req.companyId!, profileId: req.user!.id, action: 'DELETE', entityType: 'client', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true, message: 'Client deleted' });
});

export default router;
