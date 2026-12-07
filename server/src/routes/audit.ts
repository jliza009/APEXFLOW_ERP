import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

// GET /audit — read-only audit log (immutable, no create/update/delete endpoints here)
router.get('/', requirePermission('audit_log', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { entityType, profileId, action, from, to, page = '1', limit = '50' } = req.query;
  const skip = (parseInt(String(page)) - 1) * parseInt(String(limit));

  const where: Record<string, unknown> = { companyId: req.companyId! };
  if (entityType) where.entityType = entityType;
  if (profileId) where.profileId = profileId;
  if (action) where.action = action;
  if (from || to) {
    where.createdAt = {
      ...(from ? { gte: new Date(String(from)) } : {}),
      ...(to ? { lte: new Date(String(to)) } : {}),
    };
  }

  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where: where as any,
      include: { profile: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      skip,
      take: parseInt(String(limit)),
    }),
    prisma.auditLog.count({ where: where as any }),
  ]);

  res.json({
    success: true,
    data,
    total,
    page: parseInt(String(page)),
    limit: parseInt(String(limit)),
    totalPages: Math.ceil(total / parseInt(String(limit))),
  });
});

export default router;
