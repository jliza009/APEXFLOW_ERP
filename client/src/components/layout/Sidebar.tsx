import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Building2, Users, Shield, UserCheck,
  Package, ShoppingCart, Truck, ClipboardList, Warehouse,
  FileText, BarChart3, History, LogOut, ChevronDown,
  Boxes, Settings
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  to: string;
  icon: React.ReactNode;
  label: string;
  roles?: string[];
}

const navSections: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
    ],
  },
  {
    label: 'Management',
    items: [
      { to: '/companies', icon: <Building2 size={18} />, label: 'Companies', roles: ['CEO'] },
      { to: '/employees', icon: <Users size={18} />, label: 'Employees', roles: ['CEO', 'ADMIN'] },
      { to: '/role-permissions', icon: <Shield size={18} />, label: 'Role Permissions', roles: ['CEO'] },
    ],
  },
  {
    label: 'Master Data',
    items: [
      { to: '/clients', icon: <UserCheck size={18} />, label: 'Clients' },
      { to: '/suppliers', icon: <Truck size={18} />, label: 'Suppliers' },
      { to: '/pricing', icon: <Package size={18} />, label: 'Pricing Catalog' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/inbound-orders', icon: <ShoppingCart size={18} />, label: 'Inbound Orders' },
      { to: '/purchase-orders', icon: <ClipboardList size={18} />, label: 'Purchase Orders' },
      { to: '/grn', icon: <Boxes size={18} />, label: 'Goods Received' },
      { to: '/inventory', icon: <Warehouse size={18} />, label: 'Inventory' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/invoices', icon: <FileText size={18} />, label: 'Invoices', roles: ['CEO', 'ADMIN'] },
    ],
  },
  {
    label: 'Analytics',
    items: [
      { to: '/reports', icon: <BarChart3 size={18} />, label: 'Reports', roles: ['CEO', 'ADMIN'] },
      { to: '/audit-log', icon: <History size={18} />, label: 'Audit Log', roles: ['CEO'] },
    ],
  },
];

const roleLabel: Record<string, { label: string; color: string }> = {
  CEO: { label: 'CEO', color: '#8b5cf6' },
  ADMIN: { label: 'Admin', color: '#3b82f6' },
  WAREHOUSE_OPERATIVE: { label: 'Warehouse', color: '#10b981' },
};

export default function Sidebar() {
  const { user, currentCompany, currentRole, companies, selectCompany, logout } = useAuth();
  const navigate = useNavigate();
  const [showCompanySwitch, setShowCompanySwitch] = React.useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const rl = currentRole ? roleLabel[currentRole] : null;

  return (
    <nav className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36,
            background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
            borderRadius: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 800, color: '#fff',
            flexShrink: 0,
          }}>A</div>
          <div>
            <div className="logo-text">ApexFlow</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -2 }}>ERP v2.0</div>
          </div>
        </div>
      </div>

      {/* Company Selector */}
      {currentCompany && (
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          <button
            onClick={() => setShowCompanySwitch(!showCompanySwitch)}
            style={{
              width: '100%',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid var(--border)',
              borderRadius: 10,
              padding: '10px 12px',
              display: 'flex', alignItems: 'center', gap: 8,
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            {currentCompany.company.logoUrl ? (
              <img src={currentCompany.company.logoUrl} alt="" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }} />
            ) : (
              <div style={{ width: 28, height: 28, borderRadius: 6, background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                {currentCompany.company.name.charAt(0)}
              </div>
            )}
            <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentCompany.company.name}
              </div>
              {rl && (
                <div style={{ fontSize: 11, color: rl.color, fontWeight: 600 }}>{rl.label}</div>
              )}
            </div>
            <ChevronDown size={14} style={{ color: 'var(--text-muted)', flexShrink: 0, transform: showCompanySwitch ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
          </button>

          {showCompanySwitch && companies.length > 1 && (
            <div style={{ marginTop: 8, background: 'var(--bg-tertiary)', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
              {companies.map(m => (
                <button
                  key={m.companyId}
                  onClick={() => { selectCompany(m.companyId); setShowCompanySwitch(false); navigate('/dashboard'); }}
                  style={{
                    width: '100%', padding: '10px 12px', background: 'none',
                    border: 'none', cursor: 'pointer', textAlign: 'left',
                    display: 'flex', alignItems: 'center', gap: 8,
                    color: m.companyId === currentCompany.companyId ? 'var(--accent-blue)' : 'var(--text-primary)',
                    fontSize: 13, fontWeight: m.companyId === currentCompany.companyId ? 600 : 400,
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.05)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                >
                  <div style={{ width: 22, height: 22, borderRadius: 5, background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                    {m.company.name.charAt(0)}
                  </div>
                  {m.company.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Navigation */}
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 16 }}>
        {navSections.map(section => {
          // Filter items by role
          const visibleItems = section.items.filter(item => {
            if (!item.roles) return true;
            if (item.to === '/companies' && user?.isCeo) return true;
            if (!currentRole) return false;
            return item.roles.includes(currentRole);
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={section.label} className="sidebar-section">
              <div className="sidebar-section-label">{section.label}</div>
              {visibleItems.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `sidebar-item${isActive ? ' active' : ''}`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="sidebar-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div style={{ width: 34, height: 34, borderRadius: 10, background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
            {user?.name.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.email}</div>
          </div>
        </div>
        <button onClick={handleLogout} className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', gap: 8, fontSize: 13 }}>
          <LogOut size={15} /> Sign out
        </button>
      </div>
    </nav>
  );
}
