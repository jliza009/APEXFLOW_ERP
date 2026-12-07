import React, { useState, useEffect } from 'react';
import { grnsApi, purchaseOrdersApi, pricingApi } from '../lib/api';
import { GRN, PurchaseOrder, PriceItem } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { Boxes, Plus, X, Eye, Calendar, User, FileText, Truck, ArrowRight, Clipboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Chatter from '../components/Chatter';

interface GRNLineInput {
  poLineIndex: number;
  poLineItemName: string;
  poLineQty: number;
  itemId: string;
  quantityReceived: number;
  included: boolean;
}

export default function GRNPage() {
  const { currentRole } = useAuth();
  const [grns, setGrns] = useState<GRN[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [catalogItems, setCatalogItems] = useState<PriceItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [isOpen, setIsOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailGRN, setDetailGRN] = useState<GRN | null>(null);

  // Form Fields
  const [selectedPOId, setSelectedPOId] = useState('');
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [dateReceived, setDateReceived] = useState(new Date().toISOString().substring(0, 10));
  const [notes, setNotes] = useState('');
  const [grnLines, setGrnLines] = useState<GRNLineInput[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchGRNs = async () => {
    setIsLoading(true);
    try {
      const { data } = await grnsApi.list();
      if (data.success && data.data) {
        setGrns(data.data);
      }
    } catch (err) {
      toast.error('Failed to load GRNs');
    } finally {
      setIsLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      const [posRes, pricingRes] = await Promise.all([
        purchaseOrdersApi.list(),
        pricingApi.list({ activeOnly: true }),
      ]);
      if (posRes.data.success) {
        // Filter out POs that are in DRAFT status
        setPurchaseOrders(posRes.data.data.filter((po: any) => po.status !== 'DRAFT'));
      }
      if (pricingRes.data.success) {
        setCatalogItems(pricingRes.data.data);
      }
    } catch (err) {
      console.error('Failed to load POs or catalog items');
    }
  };

  useEffect(() => {
    fetchGRNs();
    loadDependencies();
  }, []);

  const openAddModal = () => {
    setSelectedPOId('');
    setSelectedPO(null);
    setDateReceived(new Date().toISOString().substring(0, 10));
    setNotes('');
    setGrnLines([]);
    setIsOpen(true);
  };

  // When PO is selected, load its lines and set default grnLines
  const handlePOSelect = async (poId: string) => {
    setSelectedPOId(poId);
    if (!poId) {
      setSelectedPO(null);
      setGrnLines([]);
      return;
    }

    try {
      const { data } = await purchaseOrdersApi.get(poId);
      if (data.success && data.data) {
        const po = data.data;
        setSelectedPO(po);

        // Prepopulate GRN lines by matching PO lines to potential catalog items by description
        const newLines: GRNLineInput[] = (po.lines || []).map((line: any, index: number) => {
          // Attempt exact matching by itemName
          const match = catalogItems.find(item => item.itemName.toLowerCase() === line.itemName.toLowerCase());
          return {
            poLineIndex: index,
            poLineItemName: line.itemName,
            poLineQty: Number(line.quantity),
            itemId: match ? match.id : '',
            quantityReceived: Number(line.quantity),
            included: true,
          };
        });
        setGrnLines(newLines);
      }
    } catch (err) {
      toast.error('Failed to load PO details');
    }
  };

  const handleLineChange = (index: number, itemId: string) => {
    setGrnLines(prev =>
      prev.map((line, idx) => {
        if (idx === index) return { ...line, itemId };
        return line;
      })
    );
  };

  const handleQtyChange = (index: number, quantityReceived: number) => {
    setGrnLines(prev =>
      prev.map((line, idx) => {
        if (idx === index) return { ...line, quantityReceived };
        return line;
      })
    );
  };

  const openDetailModal = async (grnId: string) => {
    try {
      const { data } = await grnsApi.get(grnId);
      if (data.success && data.data) {
        setDetailGRN(data.data);
        setIsDetailOpen(true);
      }
    } catch (err) {
      toast.error('Failed to load GRN details');
    }
  };

  const receiveAll = () => {
    setGrnLines(prev => prev.map(line => ({
      ...line,
      included: true,
      quantityReceived: line.poLineQty,
    })));
  };

  const toggleIncluded = (index: number, included: boolean) => {
    setGrnLines(prev => prev.map((line, idx) => {
      if (idx !== index) return line;
      return {
        ...line,
        included,
        quantityReceived: included ? (line.quantityReceived || line.poLineQty) : 0,
      };
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPOId) {
      toast.error('Please select a purchase order');
      return;
    }

    const activeLines = grnLines.filter(l => l.included && l.quantityReceived > 0);
    const invalid = activeLines.some(l => !l.itemId);
    if (activeLines.length === 0) {
      toast.error('Select at least one item and enter a quantity received');
      return;
    }
    if (invalid) {
      toast.error('Please map all included items to catalog products');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await grnsApi.create({
        poId: selectedPOId,
        dateReceived,
        notes,
        lines: activeLines.map(l => ({
          itemId: l.itemId,
          quantityReceived: l.quantityReceived,
        })),
      });

      if (data.success) {
        toast.success('Goods Received Note saved and stock levels updated!');
        setIsOpen(false);
        fetchGRNs();
      } else {
        toast.error(data.error || 'Failed to create GRN');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to submit GRN');
    } finally {
      setIsSubmitting(false);
    }
  };

  const canEdit = currentRole === 'CEO' || currentRole === 'ADMIN' || currentRole === 'WAREHOUSE_OPERATIVE';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Goods Received Notes (GRNs)</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Log inbound supplier deliveries to automatically adjust inventory counts.
          </p>
        </div>
        {canEdit && (
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Log Shipment Receipt
          </button>
        )}
      </div>

      {/* GRN Table */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : grns.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No shipment logs found.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>GRN Log ID</th>
                  <th>PO Reference</th>
                  <th>Supplier</th>
                  <th>Date Received</th>
                  <th>Logged By</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {grns.map(grn => (
                  <tr
                    key={grn.id}
                    onClick={() => openDetailModal(grn.id)}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.01)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--accent-emerald)' }}>{grn.id.substring(0, 8).toUpperCase()}...</span>
                    </td>
                    <td><code>PO-{grn.poId.substring(0, 6).toUpperCase()}</code></td>
                    <td>{grn.po?.supplier?.name}</td>
                    <td>{new Date(grn.dateReceived).toLocaleDateString()}</td>
                    <td>{grn.loggedByUser?.name || 'System'}</td>
                    <td>
                      <button
                        onClick={(e) => { e.stopPropagation(); openDetailModal(grn.id); }}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '6px 10px', gap: 4 }}
                      >
                        <Eye size={13} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add GRN Modal */}
      {isOpen && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 750, width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Log Inbound Shipment Receipt</h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="grnPO">Select Purchase Order</label>
                  <select
                    id="grnPO"
                    className="form-input"
                    value={selectedPOId}
                    onChange={e => handlePOSelect(e.target.value)}
                    required
                  >
                    <option value="">Choose Pending PO...</option>
                    {purchaseOrders.map(po => (
                      <option key={po.id} value={po.id}>
                        PO to {po.supplier?.name} - Required by {new Date(po.dateRequired).toLocaleDateString()} ({po.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="grnDate">Date Received</label>
                  <input
                    id="grnDate"
                    type="date"
                    className="form-input"
                    value={dateReceived}
                    onChange={e => setDateReceived(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Items mapping list */}
              {selectedPO && grnLines.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="form-label" style={{ margin: 0 }}>Verify Inbound Quantities & Map Items</label>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={receiveAll}>
                      Receive All (Full Shipment)
                    </button>
                  </div>
                  {grnLines.map((line, index) => (
                    <div key={index} style={{
                      display: 'grid', gridTemplateColumns: 'auto 2fr 2fr 1.2fr', gap: 12,
                      background: line.included ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.005)',
                      border: `1px solid ${line.included ? 'var(--border)' : 'rgba(255,255,255,0.04)'}`,
                      borderRadius: 10, padding: 14, alignItems: 'center', opacity: line.included ? 1 : 0.6,
                    }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={line.included}
                          onChange={e => toggleIncluded(index, e.target.checked)}
                        />
                        Receive
                      </label>
                      <div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Supplier Quote Item</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                          {line.poLineItemName} (Ordered Qty: {line.poLineQty})
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 11 }}>Map to Catalog Product</label>
                        <select
                          className="form-select"
                          style={{ height: 36, fontSize: 12 }}
                          value={line.itemId}
                          onChange={e => handleLineChange(index, e.target.value)}
                          required={line.included}
                          disabled={!line.included}
                        >
                          <option value="">Select Catalog Item...</option>
                          {catalogItems.map(item => (
                            <option key={item.id} value={item.id}>{item.itemName} ({item.uom})</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: 11 }}>Qty Received</label>
                        <input
                          type="number"
                          min="0"
                          step="0.0001"
                          max={line.poLineQty}
                          className="form-input"
                          style={{ height: 36, fontSize: 12 }}
                          value={line.quantityReceived}
                          onChange={e => handleQtyChange(index, Number(e.target.value))}
                          disabled={!line.included}
                          required={line.included}
                        />
                        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>Max: {line.poLineQty}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="grnNotes">Delivery Notes / Remarks</label>
                <textarea
                  id="grnNotes"
                  className="form-input"
                  rows={2}
                  placeholder="Note any discrepancies, damaged items, carrier remarks..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting || !selectedPOId}>
                  {isSubmitting ? <span className="spinner" /> : 'Log Shipment Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Slideout Modal with Chatter */}
      {isDetailOpen && detailGRN && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: 600, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>GRN Summary Details</h3>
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
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{detailGRN.po?.supplier?.name}</div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <Calendar size={12} /> Date Received
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {new Date(detailGRN.dateReceived).toLocaleDateString()}
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <Clipboard size={12} /> PO Reference
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    PO-Ref ID: {detailGRN.poId}
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                    <User size={12} /> Logged By
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {detailGRN.loggedByUser?.name || 'System'}
                  </div>
                </div>
                {detailGRN.notes && (
                  <div style={{ gridColumn: 'span 2' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Delivery Notes</div>
                    <div style={{ fontSize: 13, color: 'var(--text-primary)', marginTop: 4 }}>{detailGRN.notes}</div>
                  </div>
                )}
              </div>

              {/* Items List */}
              <div className="glass-panel" style={{ padding: 16 }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: 14, fontWeight: 700 }}>Line Items Received</h4>
                <div className="table-responsive">
                  <table className="table" style={{ fontSize: 13 }}>
                    <thead>
                      <tr>
                        <th>Item ID</th>
                        <th style={{ textAlign: 'right' }}>Qty Received</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailGRN.lines?.map(line => (
                        <tr key={line.id}>
                          <td>{line.itemId}</td>
                          <td style={{ textAlign: 'right', fontWeight: 600 }}>{Number(line.quantityReceived)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Embedded Chatter Component */}
              <Chatter entityType="grn" entityId={detailGRN.id} />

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
