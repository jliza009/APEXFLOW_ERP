import React, { useState, useEffect } from 'react';
import { employeesApi } from '../lib/api';
import { CompanyMembership, Role } from '@apexflow/shared';
import { notify } from '../lib/notify';
import { Users, Plus, Edit2, Trash2, X, Shield, ShieldAlert, Key } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Employees() {
  const { currentRole, user, companies, currentCompany } = useAuth();
  const [memberships, setMemberships] = useState<CompanyMembership[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal State
  const [isOpen, setIsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedMembership, setSelectedMembership] = useState<CompanyMembership | null>(null);

  // Add Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'WAREHOUSE_OPERATIVE'>('WAREHOUSE_OPERATIVE');
  const [selectedCompanyIds, setSelectedCompanyIds] = useState<string[]>([]);

  // Edit Form State
  const [editRole, setEditRole] = useState<Role>('WAREHOUSE_OPERATIVE');
  const [editActive, setEditActive] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchEmployees = async () => {
    setIsLoading(true);
    try {
      const { data } = await employeesApi.list();
      if (data.success && data.data) {
        setMemberships(data.data);
      }
    } catch (err) {
      notify.error('Failed to load employee list');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const openAddModal = () => {
    setName('');
    setEmail('');
    setPassword('');
    setRole('WAREHOUSE_OPERATIVE');
    setSelectedCompanyIds(currentCompany ? [currentCompany.companyId] : []);
    setIsOpen(true);
  };

  const openEditModal = (membership: CompanyMembership) => {
    setSelectedMembership(membership);
    setEditRole(membership.role);
    setEditActive(membership.isActive);
    setIsEditOpen(true);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      notify.error('Please fill in all fields');
      return;
    }
    if (password.length < 8) {
      notify.error('Password must be at least 8 characters long');
      return;
    }
    if (isCeo && selectedCompanyIds.length === 0) {
      notify.error('Select at least one company to assign');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await employeesApi.add({
        name, email, password, role,
        ...(isCeo && selectedCompanyIds.length > 0 ? { companyIds: selectedCompanyIds } : {}),
      });
      if (data.success) {
        notify.success('Employee registered successfully!');
        setIsOpen(false);
        fetchEmployees();
      } else {
        notify.error(data.error || 'Failed to add employee');
      }
    } catch (err: any) {
      notify.error(err.response?.data?.error || 'Failed to register employee');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMembership) return;
    if (!isCeo && editRole === 'CEO') {
      notify.error('Only CEOs can assign the CEO role');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await employeesApi.update(selectedMembership.profileId, {
        role: isCeo ? editRole : (editRole === 'CEO' ? selectedMembership.role : editRole),
        isActive: editActive,
      });
      if (data.success) {
        notify.success('Employee updated successfully');
        setIsEditOpen(false);
        fetchEmployees();
      } else {
        notify.error(data.error || 'Failed to update');
      }
    } catch (err: any) {
      notify.error(err.response?.data?.error || 'Failed to update employee');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async (profileId: string) => {
    if (!window.confirm('Are you sure you want to remove this employee from your company?')) return;

    try {
      const { data } = await employeesApi.remove(profileId);
      if (data.success) {
        notify.success('Employee removed from company');
        fetchEmployees();
      } else {
        notify.error(data.error || 'Failed to remove employee');
      }
    } catch (err: any) {
      notify.error(err.response?.data?.error || 'Failed to remove employee');
    }
  };

  const isEditable = currentRole === 'CEO' || currentRole === 'ADMIN';
  const isCeo = currentRole === 'CEO' || user?.isCeo;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Employee Directory</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Register new users and manage roles for this company.
          </p>
        </div>
        {isEditable && (
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Register Employee
          </button>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : memberships.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No employees registered in this company yet.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  {isEditable && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {memberships.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 32, height: 32, borderRadius: '50%',
                          background: m.role === 'CEO' ? '#8b5cf6' : m.role === 'ADMIN' ? '#3b82f6' : '#10b981',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 13, fontWeight: 700, color: '#fff'
                        }}>
                          {m.profile?.name.charAt(0).toUpperCase()}
                        </div>
                        <span style={{ fontWeight: 600 }}>{m.profile?.name}</span>
                      </div>
                    </td>
                    <td>{m.profile?.email}</td>
                    <td>
                      <span className={`badge ${
                        m.role === 'CEO' ? 'badge-info' :
                        m.role === 'ADMIN' ? 'badge-warning' : 'badge-success'
                      }`}>
                        {m.role === 'WAREHOUSE_OPERATIVE' ? 'Warehouse Operator' : m.role}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${m.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {m.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {isEditable && (
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => openEditModal(m)}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '6px 10px', gap: 4 }}
                            disabled={m.role === 'CEO' && !isCeo}
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          {isCeo && m.role !== 'CEO' && (
                            <button
                              onClick={() => handleRemove(m.profileId)}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '6px 10px', gap: 4, color: '#ef4444' }}
                            >
                              <Trash2 size={13} /> Remove
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 450, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Register New Employee</h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label" htmlFor="empName">Full Name</label>
                <input
                  id="empName"
                  type="text"
                  className="form-input"
                  placeholder="Jane Doe"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="empEmail">Email Address</label>
                <input
                  id="empEmail"
                  type="email"
                  className="form-input"
                  placeholder="jane@company.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="empPassword">Password</label>
                <div style={{ position: 'relative' }}>
                  <Key size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    id="empPassword"
                    type="password"
                    className="form-input"
                    style={{ paddingLeft: 38 }}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="empRole">Assign Role</label>
                <select id="empRole" className="form-select" value={role} onChange={e => setRole(e.target.value as 'ADMIN' | 'WAREHOUSE_OPERATIVE')}>
                  <option value="ADMIN">Company Administrator</option>
                  <option value="WAREHOUSE_OPERATIVE">Warehouse Operator</option>
                </select>
              </div>

              {isCeo && companies.length > 0 && (
                <div className="form-group">
                  <label className="form-label">Assign to Companies</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 160, overflowY: 'auto', padding: 12, border: '1px solid var(--border)', borderRadius: 10 }}>
                    {companies.map(m => (
                      <label key={m.companyId} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={selectedCompanyIds.includes(m.companyId)}
                          onChange={e => {
                            setSelectedCompanyIds(prev =>
                              e.target.checked ? [...prev, m.companyId] : prev.filter(id => id !== m.companyId)
                            );
                          }}
                        />
                        {m.company.name} ({m.role})
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? <span className="spinner" /> : 'Register User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditOpen && selectedMembership && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 450, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Edit Employee</h3>
              <button onClick={() => setIsEditOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="flex flex-col gap-4">
              <div style={{ padding: '8px 12px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{selectedMembership.profile?.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{selectedMembership.profile?.email}</div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="editRole">Change Role</label>
                <select
                  id="editRole"
                  className="form-select"
                  value={editRole}
                  onChange={e => setEditRole(e.target.value as Role)}
                  disabled={selectedMembership.role === 'CEO'}
                >
                  {isCeo && <option value="CEO">CEO</option>}
                  <option value="ADMIN">Company Administrator</option>
                  <option value="WAREHOUSE_OPERATIVE">Warehouse Operator</option>
                </select>
                {!isCeo && (
                  <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>Admins cannot assign or change CEO roles.</p>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={e => setEditActive(e.target.checked)}
                    disabled={selectedMembership.role === 'CEO'}
                  />
                  <span>User is Active</span>
                </label>
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsEditOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? <span className="spinner" /> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
