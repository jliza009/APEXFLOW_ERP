import React, { useState, useEffect } from 'react';
import { inboundOrdersApi, clientsApi, pricingApi, inventoryApi } from '../lib/api';
import { InboundOrder, Client, PriceItem, InboundOrderStatus, StockLevel } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { ShoppingCart, Plus, Edit2, Trash2, X, Eye, Calendar, User, FileText, CheckCircle, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Chatter from '../components/Chatter';

interface OrderLineInput {
  itemId: string;
  quantity: number;
  uom: string;
  unitPrice: number;
}

export default function InboundOrders() {
  const { currentRole } = useAuth();
  const [orders, setOrders] = useState<InboundOrder[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [catalogItems, setCatalogItems] = useState<PriceItem[]>([]);
  const [stockLevels, setStockLevels] = useState<StockLevel[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [isOpen, setIsOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<InboundOrder | null>(null);

  // Form Fields
  const [clientId, setClientId] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().substring(0, 10));
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<OrderLineInput[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const { data } = await inboundOrdersApi.list({ status: statusFilter || undefined });
      if (data.success && data.data) {
        setOrders(data.data);
      }
    } catch (err) {
      toast.error('Failed to load inbound orders');
    } finally {
      setIsLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      const [clientsRes, pricingRes, stockRes] = await Promise.all([
        clientsApi.list(),
        pricingApi.list({ activeOnly: true }),
        inventoryApi.list(),
      ]);
      if (clientsRes.data.success) setClients(clientsRes.data.data);
      if (pricingRes.data.success) setCatalogItems(pricingRes.data.data);
      if (stockRes.data.success) setStockLevels(stockRes.data.data);
    } catch (err) {
      console.error('Failed to load clients or pricing dependencies');
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  useEffect(() => {
    loadDependencies();
  }, []);

  const openAddModal = () => {
    setClientId('');
    setOrderDate(new Date().toISOString().substring(0, 10));
    setNotes('');
    setLines([{ itemId: '', quantity: 1, uom: '', unitPrice: 0 }]);
    setIsOpen(true);
  };

  const handleLineItemChange = (index: number, itemId: string) => {
    const item = catalogItems.find(i => i.id === itemId);
    if (!item) return;

    setLines(prev =>
      prev.map((line, idx) => {
        if (idx === index) {
          return {
            ...line,
            itemId,
            uom: item.uom,
            unitPrice: Number(item.unitPrice),
          };
        }
        return line;
      })
    );
  };

  const handleLineQtyChange = (index: number, quantity: number) => {
    setLines(prev =>
      prev.map((line, idx) => {
        if (idx === index) return { ...line, quantity };
        return line;
      })
    );
  };

  const addLine = () => {
    setLines(prev => [...prev, { itemId: '', quantity: 1, uom: '', unitPrice: 0 }]);
  };

  const removeLine = (index: number) => {
    if (lines.length === 1) return;
    setLines(prev => prev.filter((_, idx) => idx !== index));
  };

  const openDetailModal = async (orderId: string) => {
    try {
      const { data } = await inboundOrdersApi.get(orderId);
      if (data.success && data.data) {
        setDetailOrder(data.data);
        setIsDetailOpen(true);
      }
    } catch (err) {
      toast.error('Failed to load order details');
    }
  };

  const handleStatusChange = async (newStatus: InboundOrderStatus) => {
    if (!detailOrder) return;
    try {
      const { data } = await inboundOrdersApi.update(detailOrder.id, { status: newStatus });
      if (data.success) {
        toast.success(`Order status updated to ${newStatus}`);
        openDetailModal(detailOrder.id);
        fetchOrders();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update status');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      toast.error('Please select a client');
      return;
    }

    const invalidLines = lines.some(l => !l.itemId || l.quantity <= 0);
    if (invalidLines) {
      toast.error('All lines must have a valid item and quantity greater than zero');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await inboundOrdersApi.create({
        clientId,
        orderDate,
        notes,
        lines,
      });

      if (data.success) {
        toast.success('Inbound order logged successfully!');
        setIsOpen(false);
        fetchOrders();
      } else {
        toast.error(data.error || 'Failed to submit order');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to log order');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this inbound order?')) return;
    try {
      const { data } = await inboundOrdersApi.delete(id);
      if (data.success) {
        toast.success('Order deleted');
        fetchOrders();
      } else {
        toast.error(data.error || 'Failed to delete');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to delete order');
    }
  };

  const canEdit = currentRole === 'CEO' || currentRole === 'ADMIN' || currentRole === 'WAREHOUSE_OPERATIVE';
  const canDelete = currentRole === 'CEO';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Inbound Orders</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Register incoming client requests and track fulfillment schedules.
          </p>
        </div>
        {canEdit && (
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Log Order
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
          <option value="RECEIVED">Received</option>
          <option value="PROCESSING">Processing</option>
          <option value="FULFILLED">Fulfilled</option>
        </select>
      </div>

      {/* Orders Grid */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : orders.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No inbound orders found.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Order Date</th>
                  <th>Status</th>
                  <th>Created By</th>
                  <th>Items</th>
                  {canEdit && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {orders.map(order => {
                  const lineCount = order.lines?.length || 0;
                  return (
                    <tr
                      key={order.id}
                      onClick={() => openDetailModal(order.id)}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'none'}
                    >
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{order.client?.name}</span>
                      </td>
                      <td>{new Date(order.orderDate).toLocaleDateString()}</td>
                      <td>
                        <span className={`badge ${
                          order.status === 'FULFILLED' ? 'badge-success' :
                          order.status === 'PROCESSING' ? 'badge-warning' : 'badge-info'
                        }`}>
                          {order.status}
                        </span>
                      </td>
                      <td>{order.createdByUser?.name || 'System'}</td>
                      <td>{lineCount} {lineCount === 1 ? 'item' : 'items'}</td>
                      {canEdit && (
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                              onClick={(e) => { e.stopPropagation(); openDetailModal(order.id); }}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '6px 10px', gap: 4 }}
                            >
                              <Eye size={13} /> View
                            </button>
                            {canDelete && (
                              <button
                                onClick={(e) => handleDelete(order.id, e)}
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

      {/* Add Order Modal */}
      {isOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 650, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Log Inbound Order</h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="orderClient">Select Client</label>
                  <select
                    id="orderClient"
                    className="form-input"
                    value={clientId}
                    onChange={e => setClientId(e.target.value)}
                    required
                  >
                    <option value="">Choose Client...</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>{c.name} {c.branch ? `(${c.branch})` : ''}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="orderDate">Order Date</label>
                  <input
                    id="orderDate"
                    type="date"
                    className="form-input"
                    value={orderDate}
                    onChange={e => setOrderDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Line items list */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label">Order Items</label>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addLine}>
                    + Add Item
                  </button>
                </div>

                {lines.map((line, index) => (
                  <div key={index} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ flex: 3 }}>
                      <select
                        className="form-select"
                        value={line.itemId}
                        onChange={e => handleLineItemChange(index, e.target.value)}
                        required
                      >
                        <option value="">Select from catalog / inventory...</option>
                        {catalogItems.map(item => {
                          const stock = stockLevels.find(s => s.itemId === item.id);
                          const qty = stock ? Number(stock.quantityOnHand) : 0;
                          return (
                            <option key={item.id} value={item.id}>
                              {item.itemName} ({item.uom}) — KES {Number(item.unitPrice).toLocaleString()} · Stock: {qty}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="form-group" style={{ flex: 1.5 }}>
                      <input
                        type="number"
                        min="1"
                        step="0.0001"
                        className="form-input"
                        placeholder="Qty"
                        value={line.quantity}
                        onChange={e => handleLineQtyChange(index, Number(e.target.value))}
                        required
                      />
                    </div>

                    <div className="form-group" style={{ flex: 1.5 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {line.uom || '—'}
                      </span>
                    </div>

                    <div className="form-group" style={{ flex: 2 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        KES {line.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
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
                <label className="form-label" htmlFor="orderNotes">Internal Notes</label>
                <textarea
                  id="orderNotes"
                  className="form-input"
                  rows={2}
                  placeholder="Notes about transport, delivery constraints..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? <span className="spinner" /> : 'Log Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Slideout Modal with Status flow & Chatter */}
      {isDetailOpen && detailOrder && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 650, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Inbound Order Details</h3>
              <button onClick={() => setIsDetailOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Detailed view metadata */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <User size={12} /> Client
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailOrder.client?.name}</div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <Calendar size={12} /> Order Date
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {new Date(detailOrder.orderDate).toLocaleDateString()}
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
                      value={detailOrder.status}
                      onChange={e => handleStatusChange(e.target.value as InboundOrderStatus)}
                    >
                      <option value="RECEIVED">Received</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="FULFILLED">Fulfilled</option>
                    </select>
                  ) : (
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailOrder.status}</div>
                  )}
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <FileText size={12} /> Logged By
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {detailOrder.createdByUser?.name || 'System'}
                  </div>
                </div>
                {detailOrder.notes && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Internal Remarks</div>
                    <div style={{ fontSize: 13, color: 'var(--text-primary)', marginTop: 4 }}>{detailOrder.notes}</div>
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
                        <th>Unit Rate</th>
                        <th style={{ textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailOrder.lines?.map(line => {
                        const total = Number(line.quantity) * Number(line.unitPrice);
                        return (
                          <tr key={line.id}>
                            <td>{line.item?.itemName}</td>
                            <td>{Number(line.quantity)}</td>
                            <td>{line.uom}</td>
                            <td>KES {Number(line.unitPrice).toLocaleString()}</td>
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>KES {total.toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Embedded Chatter Component */}
              <Chatter entityType="inbound_order" entityId={detailOrder.id} />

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
