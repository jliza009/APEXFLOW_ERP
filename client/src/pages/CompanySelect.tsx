import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Building2, ChevronRight, LogOut } from 'lucide-react';

export default function CompanySelect() {
  const { user, companies, selectCompany, logout } = useAuth();
  const navigate = useNavigate();

  const handleSelect = (companyId: string) => {
    selectCompany(companyId);
    navigate('/dashboard');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-primary)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Decorative Blur Spheres */}
      <div style={{
        position: 'absolute',
        width: 300, height: 300,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(59,130,246,0.08) 0%, rgba(59,130,246,0) 70%)',
        top: '10%', left: '10%',
        filter: 'blur(40px)',
        pointerEvents: 'none'
      }} />

      <div className="card glass-panel" style={{
        width: '100%',
        maxWidth: 480,
        padding: '2.5rem',
        zIndex: 5
      }}>
        {/* Header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 28, textAlign: 'center' }}>
          <div style={{
            width: 44, height: 44,
            background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
            borderRadius: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 20, fontWeight: 800, color: '#fff',
            marginBottom: 12
          }}>A</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>Select Company Workspace</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            Logged in as <strong style={{ color: 'var(--text-primary)' }}>{user?.name}</strong> ({user?.email})
          </p>
        </div>

        {/* Workspace List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
          {companies.length === 0 ? (
            <div style={{
              padding: 24, textAlign: 'center', background: 'rgba(255,255,255,0.02)',
              border: '1px dashed var(--border)', borderRadius: 12
            }}>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 16 }}>
                You are not currently assigned to any company workspaces.
              </p>
              {user?.isCeo && (
                <button className="btn btn-primary" onClick={() => navigate('/register')} style={{ margin: '0 auto' }}>
                  Register a Company
                </button>
              )}
            </div>
          ) : (
            companies.map(m => (
              <button
                key={m.companyId}
                onClick={() => handleSelect(m.companyId)}
                style={{
                  width: '100%',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: '16px',
                  display: 'flex', alignItems: 'center', gap: 14,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  textAlign: 'left'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                  e.currentTarget.style.borderColor = 'var(--accent-blue)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
                  e.currentTarget.style.borderColor = 'var(--border)';
                  e.currentTarget.style.transform = 'none';
                }}
              >
                {m.company.logoUrl ? (
                  <img src={m.company.logoUrl} alt="" style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover' }} />
                ) : (
                  <div style={{
                    width: 36, height: 36, borderRadius: 8,
                    background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 15, fontWeight: 700, color: '#fff', flexShrink: 0
                  }}>
                    {m.company.name.charAt(0)}
                  </div>
                )}

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                    {m.company.name}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 2 }}>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Branch: {m.company.branchName}</span>
                    <span style={{ width: 3, height: 3, borderRadius: '50%', background: 'rgba(255,255,255,0.2)' }} />
                    <span style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: m.role === 'CEO' ? '#8b5cf6' : m.role === 'ADMIN' ? '#3b82f6' : '#10b981'
                    }}>{m.role}</span>
                  </div>
                </div>

                <ChevronRight size={18} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </button>
            ))
          )}
        </div>

        {/* Footer actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border)', paddingTop: 16 }}>
          <button onClick={handleLogout} className="btn btn-secondary" style={{ gap: 8, fontSize: 13 }}>
            <LogOut size={15} /> Sign Out
          </button>
          {user?.isCeo && (
            <Link to="/companies" style={{ fontSize: 13, color: 'var(--accent-blue)', fontWeight: 600, textDecoration: 'none' }}>
              Add another company
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
