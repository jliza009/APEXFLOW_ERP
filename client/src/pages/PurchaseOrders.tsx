import React, { useState, useEffect } from 'react';
import { purchaseOrdersApi, suppliersApi, inboundOrdersApi, pricingApi } from '../lib/api';
import { PurchaseOrder, Supplier, InboundOrder, POStatus, PriceItem } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { ClipboardList, Plus, Edit2, Trash2, X, Eye, Calendar, User, FileText, Clock, ShoppingBag, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Chatter from '../components/Chatter';

interface POLineInput {
  itemName: string;
  quantity: number;
  uom: string;
  unitPrice: number;
}

export default function PurchaseOrders() {
  const { currentRole } = useAuth();
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [inboundOrders, setInboundOrders] = useState<InboundOrder[]>([]);
  const [catalogItems, setCatalogItems] = useState<PriceItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [isOpen, setIsOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailPO, setDetailPO] = useState<PurchaseOrder | null>(null);

  // Form Fields
  const [supplierId, setSupplierId] = useState('');
  const [dateRequired, setDateRequired] = useState(new Date().toISOString().substring(0, 10));
  const [notes, setNotes] = useState('');
  const [currency, setCurrency] = useState('KES');
  const [linkedInboundOrderId, setLinkedInboundOrderId] = useState('');
  const [lines, setLines] = useState<POLineInput[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchPOs = async () => {
    setIsLoading(true);
    try {
      const { data } = await purchaseOrdersApi.list({ status: statusFilter || undefined });
      if (data.success && data.data) {
        setPos(data.data);
      }
    } catch (err) {
      toast.error('Failed to load purchase orders');
    } finally {
      setIsLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      const [suppliersRes, inboundRes, pricingRes] = await Promise.all([
        suppliersApi.list(),
        inboundOrdersApi.list(),
        pricingApi.list({ activeOnly: true }),
      ]);
      if (suppliersRes.data.success) setSuppliers(suppliersRes.data.data);
      if (inboundRes.data.success) setInboundOrders(inboundRes.data.data);
      if (pricingRes.data.success) setCatalogItems(pricingRes.data.data);
    } catch (err) {
      console.error('Failed to load suppliers or inbound orders list');
    }
  };

  useEffect(() => {
    fetchPOs();
  }, [statusFilter]);

  useEffect(() => {
    loadDependencies();
  }, []);

  const openAddModal = () => {
    setSupplierId('');
    setDateRequired(new Date().toISOString().substring(0, 10));
    setNotes('');
    setCurrency('KES');
    setLinkedInboundOrderId('');
    setLines([{ itemName: '', quantity: 1, uom: 'pcs', unitPrice: 0 }]);
    setIsOpen(true);
  };

  const handleLineChange = (index: number, field: keyof POLineInput, value: string | number) => {
    setLines(prev =>
      prev.map((line, idx) => {
        if (idx === index) {
          return { ...line, [field]: value };
        }
        return line;
      })
    );
  };

  const handleCatalogSelect = (index: number, itemId: string) => {
    const item = catalogItems.find(i => i.id === itemId);
    if (!item) return;
    setLines(prev => prev.map((line, idx) => idx === index ? {
      ...line,
      itemName: item.itemName,
      uom: item.uom,
      unitPrice: Number(item.unitPrice),
    } : line));
  };

  const addLine = () => {
    setLines(prev => [...prev, { itemName: '', quantity: 1, uom: 'pcs', unitPrice: 0 }]);
  };

  const removeLine = (index: number) => {
    if (lines.length === 1) return;
    setLines(prev => prev.filter((_, idx) => idx !== index));
  };

  const openDetailModal = async (id: string) => {
    try {
      const { data } = await purchaseOrdersApi.get(id);
      if (data.success && data.data) {
        setDetailPO(data.data);
        setIsDetailOpen(true);
      }
    } catch (err) {
      toast.error('Failed to load purchase order details');
    }
  };

  const handleStatusChange = async (newStatus: POStatus) => {
    if (!detailPO) return;
    try {
      const { data } = await purchaseOrdersApi.update(detailPO.id, { status: newStatus });
      if (data.success) {
        toast.success(`PO status updated to ${newStatus}`);
        openDetailModal(detailPO.id);
        fetchPOs();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update status');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error('Please select a supplier');
      return;
    }

    const invalidLines = lines.some(l => !l.itemName.trim() || l.quantity <= 0 || l.unitPrice < 0);
    if (invalidLines) {
      toast.error('All lines must have an item name, quantity > 0 and unit price >= 0');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await purchaseOrdersApi.create({
        supplierId,
        dateRequired,
        notes,
        currency,
        linkedInboundOrderId: linkedInboundOrderId || undefined,
        lines,
      });

      if (data.success) {
        toast.success('Purchase order created as DRAFT!');
        setIsOpen(false);
        fetchPOs();
      } else {
        toast.error(data.error || 'Failed to create PO');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to create PO');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this purchase order? (Only DRAFT POs can be deleted).')) return;
    try {
      const { data } = await purchaseOrdersApi.delete(id);
      if (data.success) {
        toast.success('Purchase order deleted');
        fetchPOs();
      } else {
        toast.error(data.error || 'Failed to delete');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to delete purchase order');
    }
  };

  const canEdit = currentRole === 'CEO' || currentRole === 'ADMIN' || currentRole === 'WAREHOUSE_OPERATIVE';
  const canDelete = currentRole === 'CEO';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Purchase Orders (POs)</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Generate outbound purchase logs for raw materials or stock replenishment.
          </p>
        </div>
        {canEdit && (
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Create PO
          </button>
        )}
      </div>

      {/* Filter Row */}
      <div style={{ display: 'flex', gap: 16 }}>
        <select
          className="form-input"
          style={{ maxWidth: 220 }}
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="SENT">Sent</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="DELIVERED">Delivered</option>
        </select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : pos.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No purchase orders logged.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Date Required</th>
                  <th>Status</th>
                  <th>Currency</th>
                  <th>Created By</th>
                  <th>Lines</th>
                  {canEdit && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {pos.map(po => {
                  const lineCount = po.lines?.length || 0;
                  return (
                    <tr
                      key={po.id}
                      onClick={() => openDetailModal(po.id)}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'none'}
                    >
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{po.supplier?.name}</span>
                      </td>
                      <td>{new Date(po.dateRequired).toLocaleDateString()}</td>
                      <td>
                        <span className={`badge ${
                          po.status === 'DELIVERED' ? 'badge-success' :
                          po.status === 'CONFIRMED' ? 'badge-info' :
                          po.status === 'SENT' ? 'badge-warning' : 'badge-secondary'
                        }`}>
                          {po.status}
                        </span>
                      </td>
                      <td><code>{po.currency}</code></td>
                      <td>{po.createdByUser?.name || 'System'}</td>
                      <td>{lineCount} {lineCount === 1 ? 'line' : 'lines'}</td>
                      {canEdit && (
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                              onClick={(e) => { e.stopPropagation(); openDetailModal(po.id); }}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '6px 10px', gap: 4 }}
                            >
                              <Eye size={13} /> View
                            </button>
                            {canDelete && po.status === 'DRAFT' && (
                              <button
                                onClick={(e) => handleDelete(po.id, e)}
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add PO Modal */}
      {isOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 700, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Create Purchase Order</h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="poSupplier">Supplier Vendor</label>
                  <select
                    id="poSupplier"
                    className="form-input"
                    value={supplierId}
                    onChange={e => setSupplierId(e.target.value)}
                    required
                  >
                    <option value="">Choose Supplier...</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="poRequired">Delivery Required By</label>
                  <input
                    id="poRequired"
                    type="date"
                    className="form-input"
                    value={dateRequired}
                    onChange={e => setDateRequired(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="poCurrency">Currency</label>
                  <input
                    id="poCurrency"
                    type="text"
                    className="form-input"
                    value={currency}
                    onChange={e => setCurrency(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="poLink">Link Inbound Order (Optional)</label>
                  <select
                    id="poLink"
                    className="form-input"
                    value={linkedInboundOrderId}
                    onChange={e => setLinkedInboundOrderId(e.target.value)}
                  >
                    <option value="">No Link</option>
                    {inboundOrders.map(io => (
                      <option key={io.id} value={io.id}>
                        {io.client?.name} - {new Date(io.orderDate).toLocaleDateString()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic Line Input */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label">Quotation Item Breakdown</label>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addLine}>
                    + Add Row
                  </button>
                </div>

                {lines.map((line, index) => (
                  <div key={index} style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ flex: '2 1 180px' }}>
                      <select
                        className="form-select"
                        value=""
                        onChange={e => { if (e.target.value) handleCatalogSelect(index, e.target.value); e.target.value = ''; }}
                      >
                        <option value="">Pick from catalog / inventory...</option>
                        {catalogItems.map(item => (
                          <option key={item.id} value={item.id}>{item.itemName} ({item.uom}) — KES {Number(item.unitPrice).toLocaleString()}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group" style={{ flex: '3 1 200px' }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Item description"
                        value={line.itemName}
                        onChange={e => handleLineChange(index, 'itemName', e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group" style={{ flex: 1.5 }}>
                      <input
                        type="number"
                        min="0.0001"
                        step="0.0001"
                        className="form-input"
                        placeholder="Qty"
                        value={line.quantity}
                        onChange={e => handleLineChange(index, 'quantity', Number(e.target.value))}
                        required
                      />
                    </div>

                    <div className="form-group" style={{ flex: 1.2 }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="UOM"
                        value={line.uom}
                        onChange={e => handleLineChange(index, 'uom', e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group" style={{ flex: 2.2 }}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="form-input"
                        placeholder="Quote Unit Price"
                        value={line.unitPrice}
                        onChange={e => handleLineChange(index, 'unitPrice', Number(e.target.value))}
                        required
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeLine(index)}
                      className="btn btn-icon btn-secondary"
                      style={{ padding: 8, color: '#ef4444' }}
                      disabled={lines.length === 1}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="poNotes">Supplier Instructions</label>
                <textarea
                  id="poNotes"
                  className="form-input"
                  rows={2}
                  placeholder="Terms, quotation reference details, etc."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? <span className="spinner" /> : 'Create PO (Draft)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Slideout Modal with status flow, linked Inbound Order, GRNs received list, and Chatter */}
      {isDetailOpen && detailPO && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 650, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Purchase Order Details</h3>
              <button onClick={() => setIsDetailOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Detailed view metadata */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <Truck size={12} /> Supplier Vendor
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailPO.supplier?.name}</div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <Calendar size={12} /> Date Required
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {new Date(detailPO.dateRequired).toLocaleDateString()}
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <Clock size={12} /> Status Workflow
                  </div>
                  {currentRole === 'WAREHOUSE_OPERATIVE' || currentRole === 'ADMIN' || currentRole === 'CEO' ? (
                    <select
                      className="form-input"
                      style={{ height: 32, padding: '0 8px', fontSize: 13, marginTop: 4 }}
                      value={detailPO.status}
                      onChange={e => handleStatusChange(e.target.value as POStatus)}
                    >
                      <option value="DRAFT">Draft</option>
                      <option value="SENT">Sent</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="DELIVERED">Delivered</option>
                    </select>
                  ) : (
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailPO.status}</div>
                  )}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <User size={12} /> Created By
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {detailPO.createdByUser?.name || 'System'}
                  </div>
                </div>
                {detailPO.linkedInboundOrderId && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                      <ShoppingBag size={12} /> Linked Client Inbound Order
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--accent-blue)', fontWeight: 600, marginTop: 4 }}>
                      Linked Order Ref ID: {detailPO.linkedInboundOrderId}
                    </div>
                  </div>
                )}
                {detailPO.notes && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Supplier Remarks</div>
                    <div style={{ fontSize: 13, color: 'var(--text-primary)', marginTop: 4 }}>{detailPO.notes}</div>
                  </div>
                )}
              </div>

              {/* Items List */}
              <div className="glass-panel" style={{ padding: 16 }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: 14, fontWeight: 700 }}>Line Items</h4>
                <div className="table-responsive">
                  <table className="table" style={{ fontSize: 13 }}>
                    <thead>
                      <tr>
                        <th>Item Description</th>
                        <th>Qty</th>
                        <th>UOM</th>
                        <th>Unit Quote Rate</th>
                        <th style={{ textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailPO.lines?.map(line => {
                        const total = Number(line.quantity) * Number(line.unitPrice);
                        return (
                          <tr key={line.id}>
                            <td>{line.itemName}</td>
                            <td>{Number(line.quantity)}</td>
                            <td>{line.uom}</td>
                            <td>{detailPO.currency} {Number(line.unitPrice).toLocaleString()}</td>
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>{detailPO.currency} {total.toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* GRNs list received against this PO */}
              {detailPO.grns && detailPO.grns.length > 0 && (
                <div className="glass-panel" style={{ padding: 16 }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: 14, fontWeight: 700, color: 'var(--accent-emerald)' }}>Received Goods Receipts (GRNs)</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {detailPO.grns.map(g => (
                      <div key={g.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '8px 10px', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 8 }}>
                        <div>
                          <strong>GRN Log ID:</strong> <code>{g.id}</code>
                          <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>Received on {new Date(g.dateReceived).toLocaleDateString()} by {g.loggedByUser?.name}</div>
                        </div>
                        <span className="badge badge-success">Stock Updated</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Embedded Chatter Component */}
              <Chatter entityType="purchase_order" entityId={detailPO.id} />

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
