import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, ShieldCheck, Zap, ArrowRight, BarChart3, Truck } from 'lucide-react';

export default function Landing() {
  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-primary)',
      color: 'var(--text-primary)',
      position: 'relative',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* Decorative Blur Spheres */}
      <div style={{
        position: 'absolute',
        width: 400, height: 400,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(59,130,246,0.15) 0%, rgba(59,130,246,0) 70%)',
        top: '-10%', left: '-10%',
        filter: 'blur(40px)',
        pointerEvents: 'none'
      }} />
      <div style={{
        position: 'absolute',
        width: 500, height: 500,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(139,92,246,0.12) 0%, rgba(139,92,246,0) 70%)',
        bottom: '-10%', right: '-10%',
        filter: 'blur(50px)',
        pointerEvents: 'none'
      }} />

      {/* Header */}
      <header className="topbar" style={{
        position: 'relative',
        zIndex: 10,
        borderBottom: '1px solid var(--border)',
        padding: '0 2rem',
        background: 'rgba(10,17,31,0.7)',
        backdropFilter: 'blur(12px)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38,
            background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
            borderRadius: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, fontWeight: 800, color: '#fff'
          }}>A</div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.02em', background: 'linear-gradient(to right, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>ApexFlow</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: -2 }}>Supply Chain ERP</div>
          </div>
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 16 }}>
          <Link to="/login" className="btn btn-secondary" style={{ fontSize: 14 }}>Sign In</Link>
          <Link to="/register" className="btn btn-primary" style={{ fontSize: 14, gap: 6 }}>
            Register Company <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '4rem 2rem',
        position: 'relative',
        zIndex: 5,
        maxWidth: 1200,
        margin: '0 auto',
        textAlign: 'center'
      }}>
        <div className="badge" style={{ marginBottom: 20, padding: '6px 14px', fontSize: 12 }}>
          ✨ ApexFlow v2.0 is now live
        </div>

        <h1 style={{
          fontSize: '3.5rem',
          fontWeight: 800,
          lineHeight: 1.15,
          letterSpacing: '-0.03em',
          marginBottom: 20,
          background: 'linear-gradient(to bottom right, #ffffff 30%, #94a3b8 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          maxWidth: 800
        }}>
          Next-Generation Supply Chain ERP for Kenyan Enterprises
        </h1>

        <p style={{
          fontSize: '1.2rem',
          color: 'var(--text-secondary)',
          maxWidth: 600,
          lineHeight: 1.6,
          marginBottom: 40
        }}>
          Seamlessly manage multiple companies, employees, clients, suppliers, orders, inventory, and PDF invoices — all backed by immutable audit trails and live CEO insights.
        </p>

        <div style={{ display: 'flex', gap: 16, marginBottom: 60 }}>
          <Link to="/register" className="btn btn-primary btn-lg" style={{ padding: '12px 24px', fontSize: 16, gap: 8 }}>
            Get Started <ArrowRight size={18} />
          </Link>
          <Link to="/login" className="btn btn-secondary btn-lg" style={{ padding: '12px 24px', fontSize: 16 }}>
            Sign in to Account
          </Link>
        </div>

        {/* Features Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 24,
          width: '100%',
          marginTop: 20
        }}>
          <div className="card glass-panel" style={{ padding: 24, textAlign: 'left' }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6', marginBottom: 16 }}>
              <Building2 size={20} />
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Multi-Tenant Architecture</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5 }}>
              Register multiple companies and assign employees with distinct roles (CEO, Admin, Warehouse Operative) per-company.
            </p>
          </div>

          <div className="card glass-panel" style={{ padding: 24, textAlign: 'left' }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8b5cf6', marginBottom: 16 }}>
              <Truck size={20} />
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Full Supply Chain Lifecycle</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5 }}>
              Track clients, suppliers, inbound client orders, outbound POs, Goods Received Notes, and automatically adjust inventory.
            </p>
          </div>

          <div className="card glass-panel" style={{ padding: 24, textAlign: 'left' }}>
            <div style={{ width: 42, height: 42, borderRadius: 10, background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981', marginBottom: 16 }}>
              <ShieldCheck size={20} />
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: 'var(--text-primary)' }}>Immutable Audit Logs</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.5 }}>
              Every transaction, status update, and configuration change triggers an automatic, un-deletable audit trail.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid var(--border)',
        padding: '2rem',
        textAlign: 'center',
        fontSize: 13,
        color: 'var(--text-muted)',
        background: 'rgba(10,17,31,0.3)',
        marginTop: 'auto'
      }}>
        &copy; {new Date().getFullYear()} ApexFlow Technologies Ltd. All rights reserved.
      </footer>
    </div>
  );
}
