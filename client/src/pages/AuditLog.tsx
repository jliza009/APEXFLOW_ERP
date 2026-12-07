import React, { useState, useEffect } from 'react';
import { auditApi, employeesApi } from '../lib/api';
import { AuditLog as AuditLogType, CompanyMembership } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { History, Search, Calendar, User, Eye, X, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuditLog() {
  const { currentRole } = useAuth();
  const [logs, setLogs] = useState<AuditLogType[]>([]);
  const [employees, setEmployees] = useState<CompanyMembership[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters State
  const [profileId, setProfileId] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Pagination State
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Modal State for Diff Viewer
  const [selectedChanges, setSelectedChanges] = useState<any>(null);
  const [isDiffOpen, setIsDiffOpen] = useState(false);

  const fetchEmployees = async () => {
    try {
      const { data } = await employeesApi.list();
      if (data.success) setEmployees(data.data);
    } catch (err) {
      console.error('Failed to load employee directory');
    }
  };

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const { data } = await auditApi.list({
        profileId: profileId || undefined,
        action: action || undefined,
        entityType: entityType || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: 20
      });

      if (data.success && data.data) {
        // Since backend pagination returns paginated structure
        setLogs(data.data);
        setTotalPages(data.totalPages || 1);
        setTotal(data.total || 0);
      }
    } catch (err) {
      toast.error('Failed to load system audit trails');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [profileId, action, entityType, from, to, page]);

  const viewDiff = (changes: any) => {
    setSelectedChanges(changes);
    setIsDiffOpen(true);
  };

  if (currentRole !== 'CEO') {
    return (
      <div className="glass-panel text-center" style={{ padding: 40, marginTop: 40 }}>
        <p style={{ color: 'var(--text-secondary)' }}>You must be the CEO to access the system audit logs.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>System Audit Trail</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
          Immutable, read-only ledger of database mutation events, actions, and profile session events.
        </p>
      </div>

      {/* Filters */}
      <div style={{
        display: 'flex', gap: 16, flexWrap: 'wrap',
        background: 'rgba(255,255,255,0.02)', padding: 16,
        border: '1px solid var(--border)', borderRadius: 12
      }}>
        <div className="form-group" style={{ minWidth: 160 }}>
          <label className="form-label" style={{ fontSize: 11 }}>Mutating User</label>
          <select
            className="form-input"
            style={{ height: 32, padding: '0 8px', fontSize: 12 }}
            value={profileId}
            onChange={e => { setProfileId(e.target.value); setPage(1); }}
          >
            <option value="">All Users</option>
            {employees.map(m => (
              <option key={m.profileId} value={m.profileId}>{m.profile?.name}</option>
            ))}
          </select>
        </div>

        <div className="form-group" style={{ minWidth: 130 }}>
          <label className="form-label" style={{ fontSize: 11 }}>Action</label>
          <select
            className="form-input"
            style={{ height: 32, padding: '0 8px', fontSize: 12 }}
            value={action}
            onChange={e => { setAction(e.target.value); setPage(1); }}
          >
            <option value="">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
          </select>
        </div>

        <div className="form-group" style={{ minWidth: 140 }}>
          <label className="form-label" style={{ fontSize: 11 }}>Entity Type</label>
          <select
            className="form-input"
            style={{ height: 32, padding: '0 8px', fontSize: 12 }}
            value={entityType}
            onChange={e => { setEntityType(e.target.value); setPage(1); }}
          >
            <option value="">All Entities</option>
            <option value="profile">Profile</option>
            <option value="company">Company</option>
            <option value="employee">Employee</option>
            <option value="client">Client</option>
            <option value="supplier">Supplier</option>
            <option value="price_item">Price Item</option>
            <option value="inbound_order">Inbound Order</option>
            <option value="purchase_order">Purchase Order</option>
            <option value="grn">GRN</option>
            <option value="invoice">Invoice</option>
            <option value="role_permissions">Role Permissions</option>
          </select>
        </div>

        <div className="form-group" style={{ minWidth: 130 }}>
          <label className="form-label" style={{ fontSize: 11 }}>From</label>
          <input
            type="date"
            className="form-input"
            style={{ height: 32, padding: '0 8px', fontSize: 12 }}
            value={from}
            onChange={e => { setFrom(e.target.value); setPage(1); }}
          />
        </div>

        <div className="form-group" style={{ minWidth: 130 }}>
          <label className="form-label" style={{ fontSize: 11 }}>To</label>
          <input
            type="date"
            className="form-input"
            style={{ height: 32, padding: '0 8px', fontSize: 12 }}
            value={to}
            onChange={e => { setTo(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '30vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : logs.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No audit events found.</p>
        </div>
      ) : (
        <>
          <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-responsive">
              <table className="table" style={{ fontSize: 13 }}>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Entity Record ID</th>
                    <th>IP Address</th>
                    <th style={{ textAlign: 'right' }}>Payload Diff</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id}>
                      <td style={{ color: 'var(--text-secondary)' }}>{new Date(log.createdAt).toLocaleString()}</td>
                      <td>
                        <strong>{log.profile?.name}</strong>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{log.profile?.email}</div>
                      </td>
                      <td>
                        <span className={`badge ${
                          log.action === 'CREATE' ? 'badge-success' :
                          log.action === 'UPDATE' ? 'badge-warning' : 'badge-danger'
                        }`}>
                          {log.action}
                        </span>
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>
                        <code>{log.entityType.replace('_', ' ')}</code>
                      </td>
                      <td>
                        <code style={{ fontSize: 11 }}>{log.entityId}</code>
                      </td>
                      <td>{log.ipAddress || '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        {log.changes ? (
                          <button
                            onClick={() => viewDiff(log.changes)}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '6px 10px', gap: 4 }}
                          >
                            <Eye size={13} /> View Diff
                          </button>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>None</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Showing Page {page} of {totalPages} ({total} entries total)
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={() => setPage(prev => Math.max(prev - 1, 1))}
                  className="btn btn-secondary"
                  disabled={page === 1}
                  style={{ padding: '8px 12px' }}
                >
                  <ChevronLeft size={16} /> Prev
                </button>
                <button
                  onClick={() => setPage(prev => Math.min(prev + 1, totalPages))}
                  className="btn btn-secondary"
                  disabled={page === totalPages}
                  style={{ padding: '8px 12px' }}
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Diff Modal */}
      {isDiffOpen && selectedChanges && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 550, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Database Audit Payload Diff</h3>
              <button onClick={() => setIsDiffOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ maxHeight: 400, overflowY: 'auto', background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
              <pre style={{ margin: 0, fontSize: 12, color: 'var(--text-primary)', whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>
                {JSON.stringify(selectedChanges, null, 2)}
              </pre>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setIsDiffOpen(false)} className="btn btn-secondary">
                Close Diff
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
