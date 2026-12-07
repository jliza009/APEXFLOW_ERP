import React, { useState, useEffect } from 'react';
import { inventoryApi } from '../lib/api';
import { StockLevel } from '@apexflow/shared';
import { notify } from '../lib/notify';
import { Warehouse, Search, AlertCircle, CheckCircle, RefreshCcw, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Inventory() {
  const { currentRole } = useAuth();
  const [stock, setStock] = useState<StockLevel[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [itemName, setItemName] = useState('');
  const [uom, setUom] = useState('pcs');
  const [unitPrice, setUnitPrice] = useState(0);
  const [vatCategory, setVatCategory] = useState<'VAT_16' | 'VAT_0'>('VAT_16');
  const [quantityOnHand, setQuantityOnHand] = useState(0);

  const canEdit = currentRole === 'CEO' || currentRole === 'ADMIN';

  const fetchStock = async () => {
    setIsLoading(true);
    try {
      const { data } = await inventoryApi.list({ search });
      if (data.success && data.data) setStock(data.data);
    } catch {
      notify.error('Failed to load inventory stock levels');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handler = setTimeout(fetchStock, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !uom.trim()) {
      notify.error('Item name and UOM are required');
      return;
    }
    setIsSubmitting(true);
    try {
      const { data } = await inventoryApi.createItem({ itemName, uom, unitPrice, vatCategory, quantityOnHand });
      if (data.success) {
        notify.success('Item added to inventory');
        setIsOpen(false);
        setItemName('');
        setUom('pcs');
        setUnitPrice(0);
        setQuantityOnHand(0);
        fetchStock();
      } else {
        notify.error(data.error || 'Failed to add item');
      }
    } catch (err: any) {
      notify.error(err.response?.data?.error || 'Failed to add item');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Inventory Stock Levels</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            View stock on hand. Add items manually or receive stock via GRNs.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchStock} className="btn btn-secondary" style={{ gap: 6 }}>
            <RefreshCcw size={16} /> Refresh
          </button>
          {canEdit && (
            <button onClick={() => setIsOpen(true)} className="btn btn-primary" style={{ gap: 6 }}>
              <Plus size={16} /> Add Item Manually
            </button>
          )}
        </div>
      </div>

      <div className="search-bar" style={{ maxWidth: 400 }}>
        <Search size={16} style={{ color: 'var(--text-muted)' }} />
        <input type="text" placeholder="Search items by name..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}><span className="spinner spinner-lg" /></div>
      ) : stock.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No items in stock ledger.</p>
          {canEdit && <button onClick={() => setIsOpen(true)} className="btn btn-primary" style={{ marginTop: 16 }}>Add first item</button>}
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>UOM</th>
                  <th>Selling Price</th>
                  <th>Qty On Hand</th>
                  <th>Status</th>
                  <th>Last Updated</th>
                </tr>
              </thead>
              <tbody>
                {stock.map(lvl => {
                  const qty = Number(lvl.quantityOnHand);
                  const isLow = qty <= 5;
                  return (
                    <tr key={lvl.id}>
                      <td><span style={{ fontWeight: 600 }}>{lvl.item?.itemName}</span></td>
                      <td><code>{lvl.item?.uom}</code></td>
                      <td>KES {Number(lvl.item?.unitPrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      <td style={{ fontSize: 15, fontWeight: 700 }}>{qty.toLocaleString()}</td>
                      <td>
                        {isLow ? (
                          <span className="badge badge-danger"><AlertCircle size={12} /> Low Stock</span>
                        ) : (
                          <span className="badge badge-success"><CheckCircle size={12} /> Healthy</span>
                        )}
                      </td>
                      <td>{new Date(lvl.updatedAt).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isOpen && (
        <div className="modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="modal-content glass-panel" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Add Inventory Item</h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label">Item Name</label>
                <input className="form-input" value={itemName} onChange={e => setItemName(e.target.value)} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">UOM</label>
                  <input className="form-input" value={uom} onChange={e => setUom(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Selling Price (KES)</label>
                  <input type="number" min="0" step="0.01" className="form-input" value={unitPrice} onChange={e => setUnitPrice(Number(e.target.value))} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">VAT Category</label>
                  <select className="form-select" value={vatCategory} onChange={e => setVatCategory(e.target.value as 'VAT_16' | 'VAT_0')}>
                    <option value="VAT_16">16% VAT</option>
                    <option value="VAT_0">0% VAT</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Initial Quantity</label>
                  <input type="number" min="0" step="0.0001" className="form-input" value={quantityOnHand} onChange={e => setQuantityOnHand(Number(e.target.value))} required />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? <span className="spinner" /> : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
