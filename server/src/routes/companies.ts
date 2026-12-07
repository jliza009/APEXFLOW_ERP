import { Router, Response } from 'express';
import { z } from 'zod';
import path from 'path';
import fs from 'fs';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { auditLog, computeDiff } from '../services/audit.service';
import { uploadLogo } from '../lib/upload';
import { DEFAULT_PERMISSIONS, MODULES } from '@apexflow/shared';

const router = Router();
router.use(authenticate);
router.use(attachCompanyContext);

const companySchema = z.object({
  name: z.string().min(2).max(255),
  kraPin: z.string().min(3),
  phone: z.string().min(7),
  email: z.string().email(),
  branchName: z.string().min(1),
});

// GET /companies — all companies for logged-in user
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const memberships = await prisma.companyMembership.findMany({
    where: { profileId: req.user!.id, isActive: true },
    include: { company: true },
    orderBy: { createdAt: 'asc' },
  });
  res.json({ success: true, data: memberships });
});

// POST /companies — CEO adds a new company (links to their profile)
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user!.isCeo) {
      res.status(403).json({ success: false, error: 'Only CEOs can create companies' });
      return;
    }
    const body = companySchema.parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({ data: body });
      const membership = await tx.companyMembership.create({
        data: { profileId: req.user!.id, companyId: company.id, role: 'CEO' },
        include: { company: true },
      });
      return membership;
    });

    // Seed default permissions
    const roles: Array<'CEO' | 'ADMIN' | 'WAREHOUSE_OPERATIVE'> = ['CEO', 'ADMIN', 'WAREHOUSE_OPERATIVE'];
    const permData = roles.flatMap(role =>
      MODULES.map(module => ({
        companyId: result.companyId,
        role,
        module,
        canView: DEFAULT_PERMISSIONS[role][module].canView,
        canEdit: DEFAULT_PERMISSIONS[role][module].canEdit,
        canDelete: DEFAULT_PERMISSIONS[role][module].canDelete,
      }))
    );
    await prisma.rolePermission.createMany({ data: permData, skipDuplicates: true });

    await auditLog({
      companyId: result.companyId,
      profileId: req.user!.id,
      action: 'CREATE',
      entityType: 'company',
      entityId: result.companyId,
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

// GET /companies/:companyId — single company details
router.get('/:companyId', requireCompany, requirePermission('companies', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const company = await prisma.company.findUnique({ where: { id: req.companyId } });
  if (!company) { res.status(404).json({ success: false, error: 'Company not found' }); return; }
  res.json({ success: true, data: company });
});

// PUT /companies/:companyId — edit company details
router.put('/:companyId', requireCompany, requirePermission('companies', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = companySchema.partial().parse(req.body);
    const old = await prisma.company.findUnique({ where: { id: req.companyId! } });
    const updated = await prisma.company.update({ where: { id: req.companyId! }, data: body });
    await auditLog({
      companyId: req.companyId!,
      profileId: req.user!.id,
      action: 'UPDATE',
      entityType: 'company',
      entityId: req.companyId!,
      changes: computeDiff(old as Record<string, unknown>, updated as Record<string, unknown>),
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    if (err instanceof z.ZodError) { res.status(400).json({ success: false, error: err.errors[0].message }); return; }
    throw err;
  }
});

// POST /companies/:companyId/logo — upload logo
router.post('/:companyId/logo', requireCompany, requirePermission('companies', 'canEdit'), (req: AuthRequest, res: Response): void => {
  uploadLogo(req as any, res as any, async (err) => {
    if (err) { res.status(400).json({ success: false, error: err.message }); return; }
    if (!req.file) { res.status(400).json({ success: false, error: 'No file uploaded' }); return; }

    const logoUrl = `/uploads/logos/${req.file.filename}`;
    const updated = await prisma.company.update({
      where: { id: req.companyId! },
      data: { logoUrl },
    });
    await auditLog({
      companyId: req.companyId!,
      profileId: req.user!.id,
      action: 'UPDATE',
      entityType: 'company',
      entityId: req.companyId!,
      changes: { logoUrl: { old: null, new: logoUrl } },
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  });
});

// GET /companies/:companyId/permissions — get role permissions
router.get('/:companyId/permissions', requireCompany, async (req: AuthRequest, res: Response): Promise<void> => {
  const permissions = await prisma.rolePermission.findMany({
    where: { companyId: req.companyId! },
    orderBy: [{ role: 'asc' }, { module: 'asc' }],
  });
  res.json({ success: true, data: permissions });
});

// PUT /companies/:companyId/permissions — CEO updates role permissions
router.put('/:companyId/permissions', requireCompany, requirePermission('role_permissions', 'canEdit'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { permissions } = req.body as {
    permissions: Array<{
      role: 'ADMIN' | 'WAREHOUSE_OPERATIVE';
      module: string;
      canView: boolean;
      canEdit: boolean;
      canDelete: boolean;
    }>;
  };

  for (const perm of permissions) {
    await prisma.rolePermission.upsert({
      where: {
        companyId_role_module: {
          companyId: req.companyId!,
          role: perm.role,
          module: perm.module,
        },
      },
      update: { canView: perm.canView, canEdit: perm.canEdit, canDelete: perm.canDelete },
      create: {
        companyId: req.companyId!,
        role: perm.role,
        module: perm.module,
        canView: perm.canView,
        canEdit: perm.canEdit,
        canDelete: perm.canDelete,
      },
    });
  }

  await auditLog({
    companyId: req.companyId!,
    profileId: req.user!.id,
    action: 'UPDATE',
    entityType: 'role_permissions',
    entityId: req.companyId!,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Permissions updated' });
});

export default router;
