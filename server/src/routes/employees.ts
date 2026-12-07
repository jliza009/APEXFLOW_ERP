import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog } from '../services/audit.service';
import { DEFAULT_PERMISSIONS, MODULES } from '@apexflow/shared';

const router = Router();
router.use(authenticate);
router.use(attachCompanyContext);
router.use(requireCompany);

const addEmployeeSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(['ADMIN', 'WAREHOUSE_OPERATIVE']),
  companyIds: z.array(z.string()).optional(),
});

const updateEmployeeSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(['ADMIN', 'WAREHOUSE_OPERATIVE', 'CEO']).optional(),
  isActive: z.boolean().optional(),
});

// GET /employees — list all employees in company
router.get('/', requirePermission('employees', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const memberships = await prisma.companyMembership.findMany({
    where: { companyId: req.companyId! },
    include: { profile: { select: { id: true, name: true, email: true, isCeo: true, createdAt: true } } },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ success: true, data: memberships });
});

// POST /employees — CEO/Admin adds new employee
router.post('/', requirePermission('employees', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = addEmployeeSchema.parse(req.body);

    // Check if email already exists
    let profile = await prisma.profile.findUnique({ where: { email: body.email } });

    if (profile) {
      // Check if already in this company
      const existing = await prisma.companyMembership.findUnique({
        where: { profileId_companyId: { profileId: profile.id, companyId: req.companyId! } },
      });
      if (existing) {
        res.status(409).json({ success: false, error: 'This user is already in the company' });
        return;
      }
    } else {
      // Create new profile
      const passwordHash = await bcrypt.hash(body.password, 12);
      profile = await prisma.profile.create({
        data: { name: body.name, email: body.email, passwordHash, isCeo: false },
      });
    }

    const membership = await prisma.companyMembership.create({
      data: { profileId: profile.id, companyId: req.companyId!, role: body.role },
      include: { profile: { select: { id: true, name: true, email: true, isCeo: true, createdAt: true } } },
    });

    // Assign to additional companies if CEO provided companyIds
    if (body.companyIds?.length) {
      const actorMembership = await prisma.companyMembership.findUnique({
        where: { profileId_companyId: { profileId: req.user!.id, companyId: req.companyId! } },
      });
      if (actorMembership?.role !== 'CEO' && !req.user!.isCeo) {
        res.status(403).json({ success: false, error: 'Only CEOs can assign employees to multiple companies' });
        return;
      }
      for (const cid of body.companyIds) {
        if (cid === req.companyId) continue;
        const ceoAccess = await prisma.companyMembership.findFirst({
          where: { profileId: req.user!.id, companyId: cid, role: 'CEO', isActive: true },
        });
        if (!ceoAccess && !req.user!.isCeo) continue;
        await prisma.companyMembership.upsert({
          where: { profileId_companyId: { profileId: profile.id, companyId: cid } },
          update: { role: body.role, isActive: true },
          create: { profileId: profile.id, companyId: cid, role: body.role },
        });
      }
    }

    await auditLog({
      companyId: req.companyId!,
      profileId: req.user!.id,
      action: 'CREATE',
      entityType: 'employee',
      entityId: profile.id,
      changes: { role: { old: null, new: body.role } },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: membership });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ success: false, error: err.errors[0].message });
      return;
    }
    throw err;
  }
});

// PUT /employees/:profileId — update role or status
router.put('/:profileId', requirePermission('employees', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { profileId } = req.params;
    const body = updateEmployeeSchema.parse(req.body);

    // Prevent modifying self
    if (profileId === req.user!.id) {
      res.status(400).json({ success: false, error: 'Cannot modify your own membership' });
      return;
    }

    const membership = await prisma.companyMembership.findUnique({
      where: { profileId_companyId: { profileId, companyId: req.companyId! } },
    });
    if (!membership) { res.status(404).json({ success: false, error: 'Employee not found in this company' }); return; }

    if (membership.role === 'CEO') {
      res.status(403).json({ success: false, error: 'Cannot modify the CEO account' });
      return;
    }

    const actorMembership = await prisma.companyMembership.findUnique({
      where: { profileId_companyId: { profileId: req.user!.id, companyId: req.companyId! } },
    });
    const actorIsCeo = actorMembership?.role === 'CEO' || req.user!.isCeo;

    if (body.role === 'CEO' && !actorIsCeo) {
      res.status(403).json({ success: false, error: 'Only CEOs can assign the CEO role' });
      return;
    }
    if (body.role && body.role !== 'CEO' && !actorIsCeo && actorMembership?.role === 'ADMIN') {
      // Admin may edit non-CEO roles but never promote to CEO (handled above)
    }

    const updates: { role?: 'CEO' | 'ADMIN' | 'WAREHOUSE_OPERATIVE'; isActive?: boolean } = {};
    if (body.role) updates.role = body.role;
    if (body.isActive !== undefined) updates.isActive = body.isActive;

    const updated = await prisma.companyMembership.update({
      where: { profileId_companyId: { profileId, companyId: req.companyId! } },
      data: updates,
      include: { profile: { select: { id: true, name: true, email: true, isCeo: true, createdAt: true } } },
    });

    if (body.name) {
      await prisma.profile.update({ where: { id: profileId }, data: { name: body.name } });
    }

    await auditLog({
      companyId: req.companyId!,
      profileId: req.user!.id,
      action: 'UPDATE',
      entityType: 'employee',
      entityId: profileId,
      changes: updates as Record<string, { old: unknown; new: unknown }>,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

// DELETE /employees/:profileId — remove from company
router.delete('/:profileId', requirePermission('employees', 'canDelete'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { profileId } = req.params;

  if (profileId === req.user!.id) {
    res.status(400).json({ success: false, error: 'Cannot remove yourself from the company' });
    return;
  }

  await prisma.companyMembership.update({
    where: { profileId_companyId: { profileId, companyId: req.companyId! } },
    data: { isActive: false },
  });

  await auditLog({
    companyId: req.companyId!,
    profileId: req.user!.id,
    action: 'DELETE',
    entityType: 'employee',
    entityId: profileId,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Employee removed from company' });
});

// POST /employees/:profileId/assign — assign existing user to another company
router.post('/:profileId/assign', requirePermission('employees', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { profileId } = req.params;
  const { targetCompanyId, role } = req.body;

  if (role === 'CEO') {
    const actorMembership = await prisma.companyMembership.findUnique({
      where: { profileId_companyId: { profileId: req.user!.id, companyId: req.companyId! } },
    });
    if (actorMembership?.role !== 'CEO' && !req.user!.isCeo) {
      res.status(403).json({ success: false, error: 'Only CEOs can assign the CEO role' });
      return;
    }
  }

  if (!['ADMIN', 'WAREHOUSE_OPERATIVE', 'CEO'].includes(role)) {
    res.status(400).json({ success: false, error: 'Invalid role' });
    return;
  }

  const profile = await prisma.profile.findUnique({ where: { id: profileId } });
  if (!profile) { res.status(404).json({ success: false, error: 'User not found' }); return; }

  const membership = await prisma.companyMembership.upsert({
    where: { profileId_companyId: { profileId, companyId: targetCompanyId } },
    update: { role, isActive: true },
    create: { profileId, companyId: targetCompanyId, role },
    include: { profile: { select: { id: true, name: true, email: true, isCeo: true, createdAt: true } } },
  });

  await auditLog({
    companyId: targetCompanyId,
    profileId: req.user!.id,
    action: 'CREATE',
    entityType: 'employee',
    entityId: profileId,
    changes: { assignment: { old: null, new: { companyId: targetCompanyId, role } } },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: membership });
});

export default router;
