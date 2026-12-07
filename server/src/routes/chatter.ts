import { Router, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

const messageSchema = z.object({
  entityType: z.string().min(1),
  entityId: z.string().min(1),
  message: z.string().min(1).max(2000),
});

// GET /chatter?entityType=invoice&entityId=xxx
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const { entityType, entityId } = req.query;
  if (!entityType || !entityId) {
    res.status(400).json({ success: false, error: 'entityType and entityId are required' });
    return;
  }

  const messages = await prisma.chatterMessage.findMany({
    where: {
      companyId: req.companyId!,
      entityType: String(entityType),
      entityId: String(entityId),
    },
    include: {
      profile: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  res.json({ success: true, data: messages });
});

// POST /chatter — append-only, no edit/delete
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = messageSchema.parse(req.body);
    const message = await prisma.chatterMessage.create({
      data: {
        entityType: body.entityType,
        entityId: body.entityId,
        companyId: req.companyId!,
        profileId: req.user!.id,
        message: body.message,
      },
      include: {
        profile: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(201).json({ success: true, data: message });
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ success: false, error: err.errors[0].message });
      return;
    }
    throw err;
  }
});

export default router;
