import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { auditLog } from '../services/audit.service';
import { DEFAULT_PERMISSIONS, MODULES } from '@apexflow/shared';

const router = Router();

// ─── Schemas ────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8),
  company: z.object({
    name: z.string().min(2).max(255),
    kraPin: z.string().min(3),
    phone: z.string().min(7),
    email: z.string().email(),
    branchName: z.string().min(1),
  }),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// ─── Helpers ────────────────────────────────────────────────────────────────

function signTokens(profileId: string, email: string, name: string, isCeo: boolean) {
  const payload = { id: profileId, email, name, isCeo };
  const accessOptions: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRES_IN || '15m') as SignOptions['expiresIn'],
  };
  const refreshOptions: SignOptions = {
    expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
  };
  const accessToken = jwt.sign(payload, process.env.JWT_SECRET!, accessOptions);
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET!, refreshOptions);
  return { accessToken, refreshToken };
}

/** Seed default role permissions for a company */
async function seedDefaultPermissions(companyId: string) {
  const roles: Array<'CEO' | 'ADMIN' | 'WAREHOUSE_OPERATIVE'> = ['CEO', 'ADMIN', 'WAREHOUSE_OPERATIVE'];
  const data: Array<{
    companyId: string;
    role: 'CEO' | 'ADMIN' | 'WAREHOUSE_OPERATIVE';
    module: string;
    canView: boolean;
    canEdit: boolean;
    canDelete: boolean;
  }> = [];

  for (const role of roles) {
    for (const module of MODULES) {
      const perms = DEFAULT_PERMISSIONS[role][module];
      data.push({
        companyId,
        role,
        module,
        canView: perms.canView,
        canEdit: perms.canEdit,
        canDelete: perms.canDelete,
      });
    }
  }

  await prisma.rolePermission.createMany({ data, skipDuplicates: true });
}

// ─── POST /auth/register ─────────────────────────────────────────────────────

router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const body = registerSchema.parse(req.body);

    // Check email uniqueness
    const exists = await prisma.profile.findUnique({ where: { email: body.email } });
    if (exists) {
      res.status(409).json({ success: false, error: 'Email already registered' });
      return;
    }

    const passwordHash = await bcrypt.hash(body.password, 12);

    // Create profile, company, membership, and default permissions in one transaction
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.profile.create({
        data: {
          name: body.name,
          email: body.email,
          passwordHash,
          isCeo: true,
        },
      });

      const company = await tx.company.create({
        data: {
          name: body.company.name,
          kraPin: body.company.kraPin,
          phone: body.company.phone,
          email: body.company.email,
          branchName: body.company.branchName,
        },
      });

      const membership = await tx.companyMembership.create({
        data: {
          profileId: profile.id,
          companyId: company.id,
          role: 'CEO',
        },
      });

      return { profile, company, membership };
    });

    // Seed default permissions (outside transaction for performance)
    await seedDefaultPermissions(result.company.id);

    const { accessToken, refreshToken } = signTokens(
      result.profile.id,
      result.profile.email,
      result.profile.name,
      result.profile.isCeo,
    );

    await auditLog({
      profileId: result.profile.id,
      action: 'CREATE',
      entityType: 'profile',
      entityId: result.profile.id,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        profile: {
          id: result.profile.id,
          name: result.profile.name,
          email: result.profile.email,
          isCeo: result.profile.isCeo,
          createdAt: result.profile.createdAt,
        },
        companies: [{
          ...result.membership,
          company: result.company,
        }],
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ success: false, error: err.errors[0].message });
      return;
    }
    throw err;
  }
});

// ─── POST /auth/login ────────────────────────────────────────────────────────

router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const body = loginSchema.parse(req.body);

    const profile = await prisma.profile.findUnique({
      where: { email: body.email },
    });

    if (!profile || !(await bcrypt.compare(body.password, profile.passwordHash))) {
      res.status(401).json({ success: false, error: 'Invalid email or password' });
      return;
    }

    const memberships = await prisma.companyMembership.findMany({
      where: { profileId: profile.id, isActive: true },
      include: { company: true },
      orderBy: { createdAt: 'asc' },
    });

    const { accessToken, refreshToken } = signTokens(
      profile.id,
      profile.email,
      profile.name,
      profile.isCeo,
    );

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        profile: {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          isCeo: profile.isCeo,
          createdAt: profile.createdAt,
        },
        companies: memberships,
      },
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ success: false, error: err.errors[0].message });
      return;
    }
    throw err;
  }
});

// ─── POST /auth/refresh ──────────────────────────────────────────────────────

router.post('/refresh', async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      res.status(401).json({ success: false, error: 'Refresh token required' });
      return;
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as {
      id: string; email: string; name: string; isCeo: boolean;
    };

    const profile = await prisma.profile.findUnique({ where: { id: decoded.id } });
    if (!profile) {
      res.status(401).json({ success: false, error: 'Account not found' });
      return;
    }

    const tokens = signTokens(profile.id, profile.email, profile.name, profile.isCeo);
    res.json({ success: true, data: tokens });
  } catch {
    res.status(401).json({ success: false, error: 'Invalid or expired refresh token' });
  }
});

// ─── GET /auth/me ────────────────────────────────────────────────────────────

router.get('/me', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const profile = await prisma.profile.findUnique({
    where: { id: req.user!.id },
    select: { id: true, name: true, email: true, isCeo: true, createdAt: true },
  });

  const memberships = await prisma.companyMembership.findMany({
    where: { profileId: req.user!.id, isActive: true },
    include: { company: true },
    orderBy: { createdAt: 'asc' },
  });

  res.json({ success: true, data: { profile, companies: memberships } });
});

// ─── PUT /auth/profile ───────────────────────────────────────────────────────

router.put('/profile', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const { name, currentPassword, newPassword } = req.body;
  const updates: { name?: string; passwordHash?: string } = {};

  if (name) updates.name = name;

  if (currentPassword && newPassword) {
    const profile = await prisma.profile.findUnique({ where: { id: req.user!.id } });
    if (!profile || !(await bcrypt.compare(currentPassword, profile.passwordHash))) {
      res.status(401).json({ success: false, error: 'Current password is incorrect' });
      return;
    }
    updates.passwordHash = await bcrypt.hash(newPassword, 12);
  }

  const updated = await prisma.profile.update({
    where: { id: req.user!.id },
    data: updates,
    select: { id: true, name: true, email: true, isCeo: true, createdAt: true },
  });

  res.json({ success: true, data: updated });
});

export default router;
