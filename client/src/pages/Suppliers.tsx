import React, { useState, useEffect } from 'react';
import { suppliersApi } from '../lib/api';
import { Supplier } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { Truck, Plus, Edit2, Trash2, X, Search, Phone, Mail, Hash, MapPin, User, Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Chatter from '../components/Chatter';

export default function Suppliers() {
  const { currentRole } = useAuth();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [isOpen, setIsOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailSupplier, setDetailSupplier] = useState<Supplier | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [kraPin, setKraPin] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState<number | ''>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSuppliers = async () => {
    setIsLoading(true);
    try {
      const { data } = await suppliersApi.list({ search });
      if (data.success && data.data) {
        setSuppliers(data.data);
      }
    } catch (err) {
      toast.error('Failed to load suppliers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchSuppliers();
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const openAddModal = () => {
    setSelectedSupplier(null);
    setName('');
    setContactPerson('');
    setKraPin('');
    setPhone('');
    setEmail('');
    setAddress('');
    setPaymentTerms('');
    setLeadTimeDays('');
    setIsOpen(true);
  };

  const openEditModal = (supplier: Supplier, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedSupplier(supplier);
    setName(supplier.name);
    setContactPerson(supplier.contactPerson || '');
    setKraPin(supplier.kraPin || '');
    setPhone(supplier.phone || '');
    setEmail(supplier.email || '');
    setAddress(supplier.address || '');
    setPaymentTerms(supplier.paymentTerms || '');
    setLeadTimeDays(supplier.leadTimeDays || '');
    setIsOpen(true);
  };

  const openDetailModal = (supplier: Supplier) => {
    setDetailSupplier(supplier);
    setIsDetailOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) {
      toast.error('Supplier name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name,
        contactPerson,
        kraPin,
        phone,
        email,
        address,
        paymentTerms,
        leadTimeDays: leadTimeDays === '' ? undefined : Number(leadTimeDays)
      };

      if (selectedSupplier) {
        const { data } = await suppliersApi.update(selectedSupplier.id, payload);
        if (data.success) {
          toast.success('Supplier updated successfully');
          setIsOpen(false);
          fetchSuppliers();
        } else {
          toast.error(data.error || 'Failed to update supplier');
        }
      } else {
        const { data } = await suppliersApi.create(payload);
        if (data.success) {
          toast.success('Supplier added successfully');
          setIsOpen(false);
          fetchSuppliers();
        } else {
          toast.error(data.error || 'Failed to add supplier');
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
    if (!window.confirm('Are you sure you want to delete this supplier?')) return;
    try {
      const { data } = await suppliersApi.delete(id);
      if (data.success) {
        toast.success('Supplier deleted');
        fetchSuppliers();
      } else {
        toast.error(data.error || 'Failed to delete supplier');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to delete supplier');
    }
  };

  const canEdit = currentRole === 'CEO' || currentRole === 'ADMIN';
  const canDelete = currentRole === 'CEO';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Supplier Master</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Manage vendors, supplier lead times, and contact accounts.
          </p>
        </div>
        {canEdit && (
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Add Supplier
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="search-bar" style={{ maxWidth: 400 }}>
        <Search size={16} style={{ color: 'var(--text-muted)' }} />
        <input
          type="text"
          placeholder="Search supplier name, email, contact..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Suppliers Table */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : suppliers.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No suppliers found.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Supplier Name</th>
                  <th>Contact Person</th>
                  <th>Lead Time</th>
                  <th>KRA PIN</th>
                  <th>Phone</th>
                  <th>Email</th>
                  {canEdit && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {suppliers.map(supplier => (
                  <tr
                    key={supplier.id}
                    onClick={() => openDetailModal(supplier)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{supplier.name}</span>
                    </td>
                    <td>{supplier.contactPerson || '—'}</td>
                    <td>
                      <span className="badge badge-info">
                        {supplier.leadTimeDays ? `${supplier.leadTimeDays} Days` : 'Not specified'}
                      </span>
                    </td>
                    <td><code>{supplier.kraPin || '—'}</code></td>
                    <td>{supplier.phone || '—'}</td>
                    <td>{supplier.email || '—'}</td>
                    {canEdit && (
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            onClick={(e) => openEditModal(supplier, e)}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '6px 10px', gap: 4 }}
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          {canDelete && (
                            <button
                              onClick={(e) => handleDelete(supplier.id, e)}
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

      {/* Add / Edit Modal */}
      {isOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 500, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {selectedSupplier ? 'Edit Supplier Details' : 'Add Supplier to Master'}
              </h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label" htmlFor="supName">Supplier / Vendor Name</label>
                <input
                  id="supName"
                  type="text"
                  className="form-input"
                  placeholder="East African Breweries"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="supContact">Contact Person</label>
                  <input
                    id="supContact"
                    type="text"
                    className="form-input"
                    placeholder="Charles Ndegwa"
                    value={contactPerson}
                    onChange={e => setContactPerson(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="supLead">Lead Time (Days)</label>
                  <input
                    id="supLead"
                    type="number"
                    min="0"
                    className="form-input"
                    placeholder="7"
                    value={leadTimeDays}
                    onChange={e => setLeadTimeDays(e.target.value === '' ? '' : Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="supPin">KRA PIN</label>
                <input
                  id="supPin"
                  type="text"
                  className="form-input"
                  placeholder="P00XXXXXXXX"
                  value={kraPin}
                  onChange={e => setKraPin(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="supPhone">Phone Contact</label>
                  <input
                    id="supPhone"
                    type="tel"
                    className="form-input"
                    placeholder="+254 722..."
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="supEmail">Email Address</label>
                  <input
                    id="supEmail"
                    type="email"
                    className="form-input"
                    placeholder="sales@eabl.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="supAddress">Physical Address</label>
                <textarea
                  id="supAddress"
                  className="form-input"
                  rows={2}
                  placeholder="EABL Complex, Thika Road, Nairobi"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="supTerms">Payment Terms</label>
                <select
                  id="supTerms"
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
                  {isSubmitting ? <span className="spinner" /> : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Slideout/Modal with Chatter */}
      {isDetailOpen && detailSupplier && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 600, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Supplier Record: {detailSupplier.name}</h3>
              <button onClick={() => setIsDetailOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Detailed view */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <User size={12} /> Contact Person
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailSupplier.contactPerson || '—'}</div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <Calendar size={12} /> Lead Time
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {detailSupplier.leadTimeDays ? `${detailSupplier.leadTimeDays} Days` : 'Not specified'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>KRA PIN</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}><code>{detailSupplier.kraPin || '—'}</code></div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Payment Terms</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailSupplier.paymentTerms || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Phone Contact</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailSupplier.phone || '—'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Email Address</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailSupplier.email || '—'}</div>
                </div>
                <div style={{ gridColumn: 'span 2' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Physical Address</div>
                  <div style={{ fontSize: 14, color: 'var(--text-primary)', marginTop: 4, whiteSpace: 'pre-wrap' }}>{detailSupplier.address || '—'}</div>
                </div>
              </div>

              {/* Embedded Chatter Component */}
              <Chatter entityType="supplier" entityId={detailSupplier.id} />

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
