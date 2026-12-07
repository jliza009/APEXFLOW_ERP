import { Router, Response } from 'express';
import prisma from '../lib/prisma';
import { authenticate, attachCompanyContext, requireCompany, AuthRequest } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';

const router = Router();
router.use(authenticate, attachCompanyContext, requireCompany);

// GET /reports/summary — KPI summary for CEO dashboard
router.get('/summary', requirePermission('reports', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { from, to } = req.query;
  const fromDate = from ? new Date(String(from)) : new Date(new Date().setDate(1)); // Start of current month
  const toDate = to ? new Date(String(to)) : new Date();

  const [
    totalInvoices,
    paidInvoices,
    pendingInvoices,
    overdueInvoices,
    totalOrders,
    totalPOs,
    totalStock,
    revenueData,
  ] = await Promise.all([
    prisma.invoice.count({ where: { companyId: req.companyId! } }),
    prisma.invoice.aggregate({
      where: { companyId: req.companyId!, status: 'PAID', createdAt: { gte: fromDate, lte: toDate } },
      _sum: { grandTotal: true },
      _count: true,
    }),
    prisma.invoice.count({ where: { companyId: req.companyId!, status: { in: ['DRAFT', 'SENT'] } } }),
    prisma.invoice.count({ where: { companyId: req.companyId!, status: 'OVERDUE' } }),
    prisma.inboundOrder.count({ where: { companyId: req.companyId!, createdAt: { gte: fromDate, lte: toDate } } }),
    prisma.purchaseOrder.count({ where: { companyId: req.companyId!, createdAt: { gte: fromDate, lte: toDate } } }),
    prisma.stockLevel.aggregate({ where: { companyId: req.companyId! }, _sum: { quantityOnHand: true }, _count: true }),
    // Monthly revenue for last 6 months
    prisma.invoice.findMany({
      where: { companyId: req.companyId!, status: 'PAID', createdAt: { gte: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) } },
      select: { grandTotal: true, createdAt: true },
    }),
  ]);

  // Aggregate revenue by month
  const revenueByMonth: Record<string, number> = {};
  for (const inv of revenueData) {
    const key = inv.createdAt.toISOString().substring(0, 7); // YYYY-MM
    revenueByMonth[key] = (revenueByMonth[key] || 0) + Number(inv.grandTotal);
  }

  // Recent orders
  const recentOrders = await prisma.inboundOrder.findMany({
    where: { companyId: req.companyId! },
    include: { client: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });

  // Order status breakdown
  const orderStatusBreakdown = await prisma.inboundOrder.groupBy({
    by: ['status'],
    where: { companyId: req.companyId! },
    _count: { status: true },
  });

  res.json({
    success: true,
    data: {
      revenue: { total: Number(paidInvoices._sum.grandTotal || 0), count: paidInvoices._count },
      invoices: { total: totalInvoices, pending: pendingInvoices, overdue: overdueInvoices },
      orders: { total: totalOrders },
      purchaseOrders: { total: totalPOs },
      inventory: { totalItems: totalStock._count, totalUnits: Number(totalStock._sum.quantityOnHand || 0) },
      revenueByMonth,
      recentOrders,
      orderStatusBreakdown,
    },
  });
});

// GET /reports/invoices — filterable invoice list
router.get('/invoices', requirePermission('reports', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, clientId, from, to, page = '1', limit = '50' } = req.query;
  const skip = (parseInt(String(page)) - 1) * parseInt(String(limit));

  const where: Record<string, unknown> = { companyId: req.companyId! };
  if (status) where.status = status;
  if (clientId) where.clientId = clientId;
  if (from || to) where.createdAt = { ...(from ? { gte: new Date(String(from)) } : {}), ...(to ? { lte: new Date(String(to)) } : {}) };

  const [data, total] = await Promise.all([
    prisma.invoice.findMany({ where: where as any, include: { client: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, skip, take: parseInt(String(limit)) }),
    prisma.invoice.count({ where: where as any }),
  ]);

  res.json({ success: true, data, total, page: parseInt(String(page)), limit: parseInt(String(limit)), totalPages: Math.ceil(total / parseInt(String(limit))) });
});

// GET /reports/orders — filterable orders list
router.get('/orders', requirePermission('reports', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const { status, clientId, from, to, page = '1', limit = '50' } = req.query;
  const skip = (parseInt(String(page)) - 1) * parseInt(String(limit));

  const where: Record<string, unknown> = { companyId: req.companyId! };
  if (status) where.status = status;
  if (clientId) where.clientId = clientId;
  if (from || to) where.createdAt = { ...(from ? { gte: new Date(String(from)) } : {}), ...(to ? { lte: new Date(String(to)) } : {}) };

  const [data, total] = await Promise.all([
    prisma.inboundOrder.findMany({ where: where as any, include: { client: { select: { name: true } }, createdByUser: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, skip, take: parseInt(String(limit)) }),
    prisma.inboundOrder.count({ where: where as any }),
  ]);

  res.json({ success: true, data, total, page: parseInt(String(page)), limit: parseInt(String(limit)), totalPages: Math.ceil(total / parseInt(String(limit))) });
});

// GET /reports/stock — stock report
router.get('/stock', requirePermission('reports', 'canView'), async (req: AuthRequest, res: Response): Promise<void> => {
  const stock = await prisma.stockLevel.findMany({
    where: { companyId: req.companyId! },
    include: { item: true },
    orderBy: { item: { itemName: 'asc' } },
  });
  res.json({ success: true, data: stock });
});

export default router;
