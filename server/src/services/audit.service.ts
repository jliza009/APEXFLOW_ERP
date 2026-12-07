import prisma from '../lib/prisma';

interface AuditParams {
  companyId?: string;
  profileId: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  entityType: string;
  entityId: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  ipAddress?: string;
}

/**
 * Immutable audit log writer.
 * This service only appends — no update or delete operations exist.
 * The AuditLog table has no update/delete API routes.
 */
export const auditLog = async (params: AuditParams): Promise<void> => {
  try {
    await prisma.auditLog.create({
      data: {
        companyId: params.companyId ?? null,
        profileId: params.profileId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        changes: params.changes ? (params.changes as object) : undefined,
        ipAddress: params.ipAddress,
      },
    });
  } catch (err) {
    // Never let audit log failure crash the main operation
    console.error('[AuditLog] Failed to write audit entry:', err);
  }
};

/**
 * Helper to compute diff between old and new objects for audit logging
 */
export function computeDiff(
  oldObj: Record<string, unknown>,
  newObj: Record<string, unknown>
): Record<string, { old: unknown; new: unknown }> {
  const diff: Record<string, { old: unknown; new: unknown }> = {};
  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

  for (const key of allKeys) {
    // Skip audit/timestamp fields
    if (['createdAt', 'updatedAt', 'passwordHash'].includes(key)) continue;
    if (JSON.stringify(oldObj[key]) !== JSON.stringify(newObj[key])) {
      diff[key] = { old: oldObj[key], new: newObj[key] };
    }
  }

  return diff;
}

export default { auditLog, computeDiff };
