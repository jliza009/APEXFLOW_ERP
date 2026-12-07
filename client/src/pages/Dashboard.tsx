import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { reportsApi, inboundOrdersApi, inventoryApi } from '../lib/api';
import {
  TrendingUp, FileText, ShoppingCart, Truck, Boxes, Users,
  Plus, ArrowUpRight, ArrowDownRight, Warehouse, AlertCircle
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import { Link } from 'react-router-dom';

interface DashboardStats {
  revenue: { total: number; count: number };
  invoices: { total: number; pending: number; overdue: number };
  orders: { total: number };
  purchaseOrders: { total: number };
  inventory: { totalItems: number; totalUnits: number };
  revenueByMonth: Record<string, number>;
  recentOrders: any[];
  orderStatusBreakdown: any[];
}

export default function Dashboard() {
  const { currentRole, currentCompany } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [warehouseStock, setWarehouseStock] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasPermission, setHasPermission] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      setIsLoading(true);
      try {
        if (currentRole === 'CEO' || currentRole === 'ADMIN') {
          const { data } = await reportsApi.summary();
          if (data.success) {
            setStats(data.data);
            setHasPermission(true);
          }
        } else {
          // Warehouse Operative - fetch stock levels & orders instead of revenue
          const [stockRes, ordersRes] = await Promise.all([
            inventoryApi.list({ limit: 5 }),
            inboundOrdersApi.list({ limit: 5 })
          ]);
          if (stockRes.data.success) {
            setWarehouseStock(stockRes.data.data);
          }
          setHasPermission(false);
        }
      } catch (err: any) {
        console.error('Error fetching dashboard statistics:', err);
        if (err.response?.status === 403) {
          setHasPermission(false);
        }
      } finally {
        setIsLoading(false);
      }
    };

    if (currentCompany) {
      fetchStats();
    }
  }, [currentRole, currentCompany]);

  if (isLoading) {
    return (
      <div className="flex-center" style={{ minHeight: '60vh' }}>
        <div className="spinner spinner-lg" />
      </div>
    );
  }

  // Render Warehouse Operative Dashboard
  if (!hasPermission || currentRole === 'WAREHOUSE_OPERATIVE') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Welcome Section */}
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Warehouse Command Center</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Monitor real-time inventory levels, receive shipments, and process client shipments.
          </p>
        </div>

        {/* Operational Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 20
        }}>
          <div className="stat-card">
            <div className="stat-card-title">
              <span>Total Inventory Items</span>
              <Boxes size={18} style={{ color: 'var(--accent-emerald)' }} />
            </div>
            <div className="stat-card-value">Manage Stock</div>
            <div style={{ marginTop: 8 }}>
              <Link to="/inventory" className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
                Open Inventory <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-title">
              <span>Receive Shipments</span>
              <Truck size={18} style={{ color: 'var(--accent-blue)' }} />
            </div>
            <div className="stat-card-value">Process GRNs</div>
            <div style={{ marginTop: 8 }}>
              <Link to="/grn" className="btn btn-primary btn-sm" style={{ gap: 4 }}>
                <Plus size={14} /> Create GRN
              </Link>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-title">
              <span>Inbound Orders</span>
              <ShoppingCart size={18} style={{ color: 'var(--accent-purple)' }} />
            </div>
            <div className="stat-card-value">Client Requests</div>
            <div style={{ marginTop: 8 }}>
              <Link to="/inbound-orders" className="btn btn-secondary btn-sm" style={{ gap: 4 }}>
                View Inbound Orders <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        {/* Quick Lists */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 24 }}>
          <div className="glass-panel" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: 'var(--text-primary)' }}>Recent Stock Levels</h3>
            {warehouseStock.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No inventory records found.</p>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Item Name</th>
                      <th>UOM</th>
                      <th>Quantity On Hand</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {warehouseStock.map((stock: any) => {
                      const qty = Number(stock.quantityOnHand);
                      const isLow = qty <= 5;
                      return (
                        <tr key={stock.id}>
                          <td style={{ fontWeight: 600 }}>{stock.item?.itemName}</td>
                          <td>{stock.item?.uom}</td>
                          <td>{qty}</td>
                          <td>
                            <span className={`badge ${isLow ? 'badge-danger' : 'badge-success'}`}>
                              {isLow ? 'Low Stock' : 'Healthy'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // CEO / Admin Stats Data
  const chartData = stats?.revenueByMonth
    ? Object.keys(stats.revenueByMonth).sort().map(month => ({
        month,
        Revenue: stats.revenueByMonth[month]
      }))
    : [];

  const pieData = stats?.orderStatusBreakdown
    ? stats.orderStatusBreakdown.map(item => ({
        name: item.status,
        value: item._count.status
      }))
    : [];

  const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Dashboard Welcome */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Executive Command Center</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Overview of ApexFlow analytics, sales performance, and logistics tracking.
          </p>
        </div>
        <div>
          <Link to="/invoices" className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Create Invoice
          </Link>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 20
      }}>
        {/* Revenue Card */}
        <div className="stat-card">
          <div className="stat-card-title">
            <span>Revenue (This Month)</span>
            <TrendingUp size={18} style={{ color: 'var(--accent-blue)' }} />
          </div>
          <div className="stat-card-value">
            KES {stats?.revenue?.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="stat-card-desc">
            Based on {stats?.revenue?.count} settled invoice payments.
          </div>
        </div>

        {/* Invoices Pending/Overdue */}
        <div className="stat-card">
          <div className="stat-card-title">
            <span>Invoice Statuses</span>
            <FileText size={18} style={{ color: 'var(--accent-purple)' }} />
          </div>
          <div className="stat-card-value" style={{ display: 'flex', gap: 16, alignItems: 'baseline' }}>
            <span>{stats?.invoices?.pending} <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Pending</span></span>
            <span style={{ color: '#ef4444' }}>{stats?.invoices?.overdue} <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Overdue</span></span>
          </div>
          <div className="stat-card-desc">
            Out of {stats?.invoices?.total} total corporate invoices.
          </div>
        </div>

        {/* Inbound Orders */}
        <div className="stat-card">
          <div className="stat-card-title">
            <span>Inbound Orders (from Clients)</span>
            <ShoppingCart size={18} style={{ color: 'var(--accent-emerald)' }} />
          </div>
          <div className="stat-card-value">{stats?.orders?.total}</div>
          <div className="stat-card-desc">
            Client requests logged for fulfillment.
          </div>
        </div>

        {/* Inventory Units */}
        <div className="stat-card">
          <div className="stat-card-title">
            <span>Inventory Levels</span>
            <Warehouse size={18} style={{ color: 'var(--accent-blue)' }} />
          </div>
          <div className="stat-card-value">{stats?.inventory?.totalUnits} Units</div>
          <div className="stat-card-desc">
            Across {stats?.inventory?.totalItems} unique catalog items.
          </div>
        </div>
      </div>

      {/* Visual Graphs Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: 24 }}>
        {/* Sales Performance (Area Chart) */}
        <div className="glass-panel" style={{ padding: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20, color: 'var(--text-primary)' }}>Sales Revenue Performance</h3>
          <div style={{ width: '100%', height: 260 }}>
            {chartData.length === 0 ? (
              <div className="flex-center" style={{ height: '100%', color: 'var(--text-muted)' }}>
                No monthly sales history found.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="month" stroke="var(--text-secondary)" fontSize={11} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
                    labelStyle={{ color: 'var(--text-secondary)', fontWeight: 600 }}
                  />
                  <Area type="monotone" dataKey="Revenue" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Order Status (Pie Chart) */}
        <div className="glass-panel" style={{ padding: 20 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20, color: 'var(--text-primary)' }}>Inbound Order Status Breakdown</h3>
          <div style={{ width: '100%', height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {pieData.length === 0 ? (
              <div className="flex-center" style={{ height: '100%', color: 'var(--text-muted)' }}>
                No active orders recorded.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="45%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text-primary)' }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity lists */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24 }}>
        {/* Recent Orders */}
        <div className="glass-panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>Recent Inbound Orders</h3>
            <Link to="/inbound-orders" style={{ fontSize: 12, color: 'var(--accent-blue)', fontWeight: 600 }}>
              View All
            </Link>
          </div>
          {stats?.recentOrders?.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>No recent orders found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {stats?.recentOrders.map((order: any) => (
                <div key={order.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)',
                  borderRadius: 10, padding: '12px 14px'
                }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{order.client?.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {new Date(order.orderDate).toLocaleDateString()}
                    </div>
                  </div>
                  <span className={`badge ${
                    order.status === 'FULFILLED' ? 'badge-success' :
                    order.status === 'PROCESSING' ? 'badge-warning' : 'badge-info'
                  }`}>
                    {order.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Setup Check / Quick Tools */}
        <div className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--text-primary)' }}>System Quick Actions</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.5, marginBottom: 20 }}>
              Quickly jump to core settings, master lists, or run reports.
            </p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Link to="/employees" className="btn btn-secondary" style={{ justifyContent: 'center', fontSize: 13 }}>
              <Users size={16} /> Employees
            </Link>
            <Link to="/pricing" className="btn btn-secondary" style={{ justifyContent: 'center', fontSize: 13 }}>
              <Boxes size={16} /> Pricing Catalog
            </Link>
            <Link to="/reports" className="btn btn-secondary" style={{ justifyContent: 'center', fontSize: 13 }}>
              <TrendingUp size={16} /> Reports
            </Link>
            <Link to="/audit-log" className="btn btn-secondary" style={{ justifyContent: 'center', fontSize: 13 }}>
              <FileText size={16} /> Audit Trail
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
