import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/layout/Layout';

// Public pages
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import CompanySelect from './pages/CompanySelect';

// App pages
import Dashboard from './pages/Dashboard';
import Companies from './pages/Companies';
import Employees from './pages/Employees';
import RolePermissions from './pages/RolePermissions';
import Clients from './pages/Clients';
import Suppliers from './pages/Suppliers';
import Pricing from './pages/Pricing';
import InboundOrders from './pages/InboundOrders';
import PurchaseOrders from './pages/PurchaseOrders';
import GRN from './pages/GRN';
import Inventory from './pages/Inventory';
import Invoices from './pages/Invoices';
import Reports from './pages/Reports';
import AuditLog from './pages/AuditLog';

// ─── Shared loading UI ────────────────────────────────────────────────────────

function LoadingScreen() {
  return (
    <div className="flex-center" style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <div className="flex flex-col items-center gap-4">
        <div className="spinner spinner-lg" />
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Loading ApexFlow...</p>
      </div>
    </div>
  );
}

// ─── Route Guards ─────────────────────────────────────────────────────────────

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, currentCompany, companies } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  // Authenticated but no company selected — send to picker when multiple companies exist
  if (!currentCompany && companies.length > 1) {
    return <Navigate to="/select-company" replace />;
  }

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, currentCompany } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (isAuthenticated && currentCompany) return <Navigate to="/dashboard" replace />;
  if (isAuthenticated && !currentCompany) return <Navigate to="/select-company" replace />;

  return <>{children}</>;
}

function CompanySelectRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return <CompanySelect />;
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<PublicRoute><Landing /></PublicRoute>} />
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />

      {/* Company selector (authenticated, no company yet) */}
      <Route path="/select-company" element={<CompanySelectRoute />} />

      {/* Protected app routes */}
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="companies" element={<Companies />} />
        <Route path="employees" element={<Employees />} />
        <Route path="role-permissions" element={<RolePermissions />} />
        <Route path="clients" element={<Clients />} />
        <Route path="suppliers" element={<Suppliers />} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="inbound-orders" element={<InboundOrders />} />
        <Route path="purchase-orders" element={<PurchaseOrders />} />
        <Route path="grn" element={<GRN />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="invoices" element={<Invoices />} />
        <Route path="reports" element={<Reports />} />
        <Route path="audit-log" element={<AuditLog />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
