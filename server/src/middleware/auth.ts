import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    name: string;
    isCeo: boolean;
  };
  companyId?: string;
  companyRole?: string;
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ success: false, error: 'No token provided' });
      return;
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET not configured');

    const decoded = jwt.verify(token, secret) as {
      id: string;
      email: string;
      name: string;
      isCeo: boolean;
    };

    // Verify profile still exists
    const profile = await prisma.profile.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, name: true, isCeo: true },
    });

    if (!profile) {
      res.status(401).json({ success: false, error: 'Account not found' });
      return;
    }

    req.user = profile;
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      res.status(401).json({ success: false, error: 'Token expired' });
    } else if (err instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ success: false, error: 'Invalid token' });
    } else {
      next(err);
    }
  }
};

export const attachCompanyContext = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const companyId = req.headers['x-company-id'] as string || req.params.companyId;

    if (!companyId || !req.user) {
      next();
      return;
    }

    // Verify user is a member of this company
    const membership = await prisma.companyMembership.findUnique({
      where: {
        profileId_companyId: {
          profileId: req.user.id,
          companyId,
        },
      },
    });

    if (!membership || !membership.isActive) {
      res.status(403).json({ success: false, error: 'Access denied to this company' });
      return;
    }

    req.companyId = companyId;
    req.companyRole = membership.role;
    next();
  } catch (err) {
    next(err);
  }
};

export const requireCompany = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.companyId) {
    res.status(400).json({ success: false, error: 'Company context required. Set X-Company-Id header.' });
    return;
  }
  next();
};
