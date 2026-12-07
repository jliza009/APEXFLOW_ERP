import { Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { AuthRequest } from './auth';
import { DEFAULT_PERMISSIONS, Module } from '@apexflow/shared';

type Permission = 'canView' | 'canEdit' | 'canDelete';

export const requirePermission = (module: Module, permission: Permission) => {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user || !req.companyId || !req.companyRole) {
        res.status(403).json({ success: false, error: 'Unauthorized' });
        return;
      }

      const role = req.companyRole as keyof typeof DEFAULT_PERMISSIONS;

      // CEO always has full access to everything
      if (role === 'CEO') {
        next();
        return;
      }

      // Check custom role permissions first (set by CEO)
      const customPerm = await prisma.rolePermission.findUnique({
        where: {
          companyId_role_module: {
            companyId: req.companyId,
            role: role as any,
            module,
          },
        },
      });

      if (customPerm) {
        if (!customPerm[permission]) {
          res.status(403).json({
            success: false,
            error: `You do not have ${permission} permission for ${module}`,
          });
          return;
        }
        next();
        return;
      }

      // Fall back to default permissions
      const defaults = DEFAULT_PERMISSIONS[role];
      const modulePerms = defaults?.[module as Module];

      if (!modulePerms || !modulePerms[permission]) {
        res.status(403).json({
          success: false,
          error: `You do not have ${permission} permission for ${module}`,
        });
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};

export const requireCeo = (req: AuthRequest, res: Response, next: NextFunction): void => {
  if (!req.user?.isCeo) {
    res.status(403).json({ success: false, error: 'CEO access required' });
    return;
  }
  next();
};
