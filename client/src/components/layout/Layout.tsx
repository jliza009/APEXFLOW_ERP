import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '../../context/AuthContext';
import NotificationPanel from '../NotificationPanel';
import { Search } from 'lucide-react';

export default function Layout() {
  const { currentCompany, currentRole } = useAuth();

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        {/* Topbar */}
        <header className="topbar">
          <div className="search-bar" style={{ flex: 1, maxWidth: 400 }}>
            <Search size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            <input type="text" placeholder="Search anything..." />
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 12 }}>
            <NotificationPanel />
            {currentCompany && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--border)',
                borderRadius: 10, padding: '6px 12px',
              }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent-emerald)', boxShadow: '0 0 6px var(--accent-emerald)' }} />
                <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>
                  {currentCompany.company.name}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', padding: '2px 6px', background: 'rgba(255,255,255,0.06)', borderRadius: 4 }}>
                  {currentRole === 'WAREHOUSE_OPERATIVE' ? 'Warehouse' : currentRole}
                </span>
              </div>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
