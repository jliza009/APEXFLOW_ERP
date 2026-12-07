import React, { useState, useEffect } from 'react';
import { clientsApi } from '../lib/api';
import { Client } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { UserCheck, Plus, Edit2, Trash2, X, Search, Phone, Mail, Hash, MapPin, FileText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Chatter from '../components/Chatter';

export default function Clients() {
  const { currentRole } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [isOpen, setIsOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailClient, setDetailClient] = useState<Client | null>(null);

  // Form Field State
  const [name, setName] = useState('');
  const [branch, setBranch] = useState('');
  const [kraPin, setKraPin] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchClients = async () => {
    setIsLoading(true);
    try {
      const { data } = await clientsApi.list({ search });
      if (data.success && data.data) {
        setClients(data.data);
      }
    } catch (err) {
      toast.error('Failed to load clients');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchClients();
    }, 3000 - 2700); // 300ms debounce
    return () => clearTimeout(handler);
  }, [search]);

  const openAddModal = () => {
    setSelectedClient(null);
    setName('');
    setBranch('');
    setKraPin('');
    setPhone('');
    setEmail('');
    setBillingAddress('');
    setPaymentTerms('');
    setIsOpen(true);
  };

  const openEditModal = (client: Client, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedClient(client);
    setName(client.name);
    setBranch(client.branch || '');
    setKraPin(client.kraPin || '');
    setPhone(client.phone || '');
    setEmail(client.email || '');
    setBillingAddress(client.billingAddress || '');
    setPaymentTerms(client.paymentTerms || '');
    setIsOpen(true);
  };

  const openDetailModal = (client: Client) => {
    setDetailClient(client);
    setIsDetailOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) {
      toast.error('Client name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = { name, branch, kraPin, phone, email, billingAddress, paymentTerms };
      if (selectedClient) {
        const { data } = await clientsApi.update(selectedClient.id, payload);
        if (data.success) {
          toast.success('Client updated successfully');
          setIsOpen(false);
          fetchClients();
        } else {
          toast.error(data.error || 'Failed to update client');
        }
      } else {
        const { data } = await clientsApi.create(payload);
        if (data.success) {
          toast.success('Client added successfully');
          setIsOpen(false);
          fetchClients();
        } else {
          toast.error(data.error || 'Failed to add client');
        }
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to submit form');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this client?')) return;
    try {
      const { data } = await clientsApi.delete(id);
      if (data.success) {
        toast.success('Client deleted');
        fetchClients();
      } else {
        toast.error(data.error || 'Failed to delete client');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to delete client');
    }
  };

  const canEdit = currentRole === 'CEO' || currentRole === 'ADMIN';
  const canDelete = currentRole === 'CEO';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Client Master</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Register corporate clients, set billing records, and customize payment terms.
          </p>
        </div>
        {canEdit && (
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Add Client
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="search-bar" style={{ maxWidth: 400 }}>
        <Search size={16} style={{ color: 'var(--text-muted)' }} />
        <input
          type="text"
          placeholder="Search client name, PIN, email..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Clients list/table */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : clients.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No clients found.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Client Name</th>
                  <th>Branch</th>
                  <th>KRA PIN</th>
                  <th>Phone</th>
                  <th>Email</th>
                  {canEdit && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {clients.map(client => (
                  <tr
                    key={client.id}
                    onClick={() => openDetailModal(client)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{client.name}</span>
                    </td>
                    <td>{client.branch || '—'}</td>
                    <td><code>{client.kraPin || '—'}</code></td>
                    <td>{client.phone || '—'}</td>
                    <td>{client.email || '—'}</td>
                    {canEdit && (
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            onClick={(e) => openEditModal(client, e)}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '6px 10px', gap: 4 }}
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          {canDelete && (
                            <button
                              onClick={(e) => handleDelete(client.id, e)}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '6px 10px', gap: 4, color: '#ef4444' }}
                            >
                              <Trash2 size={13} /> Delete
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

      {/* Add / Edit Client Modal */}
      {isOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 500, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {selectedClient ? 'Edit Client Details' : 'Add Client to Master'}
              </h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label" htmlFor="clName">Client Corporate Name</label>
                <input
                  id="clName"
                  type="text"
                  className="form-input"
                  placeholder="KCB Bank Group"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="clBranch">Branch Office</label>
                <input
                  id="clBranch"
                  type="text"
                  className="form-input"
                  placeholder="Upper Hill Branch"
                  value={branch}
                  onChange={e => setBranch(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="clPin">KRA PIN</label>
                <input
                  id="clPin"
                  type="text"
                  className="form-input"
                  placeholder="A00XXXXXXXX"
                  value={kraPin}
                  onChange={e => setKraPin(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="clPhone">Phone Contact</label>
                  <input
                    id="clPhone"
                    type="tel"
                    className="form-input"
                    placeholder="+254 711..."
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="clEmail">Email Address</label>
                  <input
                    id="clEmail"
                    type="email"
                    className="form-input"
                    placeholder="billing@kcbgroup.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="clAddress">Billing Address</label>
                <textarea
                  id="clAddress"
                  className="form-input"
                  rows={2}
                  placeholder="Kencom House, Moi Avenue, Nairobi"
                  value={billingAddress}
                  onChange={e => setBillingAddress(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="clTerms">Payment Terms</label>
                <select
                  id="clTerms"
                  className="form-input"
                  value={paymentTerms}
                  onChange={e => setPaymentTerms(e.target.value)}
                >
                  <option value="">Select terms...</option>
                  <option value="COD">Cash On Delivery (COD)</option>
                  <option value="Net 15">Net 15 Days</option>
                  <option value="Net 30">Net 30 Days</option>
                  <option value="Net 60">Net 60 Days</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? <span className="spinner" /> : 'Save Client'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Slideout/Modal with Chatter */}
      {isDetailOpen && detailClient && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 600, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Client Record: {detailClient.name}</h3>
              <button onClick={() => setIsDetailOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Detailed view */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Branch Office</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailClient.branch || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>KRA PIN</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}><code>{detailClient.kraPin || '—'}</code></div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Phone Contact</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailClient.phone || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Email Address</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailClient.email || '—'}</div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Billing Address</div>
                  <div style={{ fontSize: 14, color: 'var(--text-primary)', marginTop: 4, whiteSpace: 'pre-wrap' }}>{detailClient.billingAddress || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Payment Terms</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailClient.paymentTerms || '—'}</div>
                </div>
              </div>

              {/* Embedded Chatter Component */}
              <Chatter entityType="client" entityId={detailClient.id} />

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button onClick={() => setIsDetailOpen(false)} className="btn btn-secondary">
                  Close Window
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
