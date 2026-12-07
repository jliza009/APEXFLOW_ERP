import React, { useState, useEffect } from 'react';
import { pricingApi } from '../lib/api';
import { PriceItem, VatCategory } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { Package, Plus, Edit2, Trash2, X, Search, Coins, ToggleLeft, ToggleRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Pricing() {
  const { currentRole } = useAuth();
  const [items, setItems] = useState<PriceItem[]>([]);
  const [search, setSearch] = useState('');
  const [activeOnly, setActiveOnly] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Modal State
  const [isOpen, setIsOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<PriceItem | null>(null);

  // Form Fields
  const [itemName, setItemName] = useState('');
  const [uom, setUom] = useState('');
  const [unitPrice, setUnitPrice] = useState<number | ''>('');
  const [vatCategory, setVatCategory] = useState<VatCategory>('VAT_16');
  const [currency, setCurrency] = useState('KES');
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchItems = async () => {
    setIsLoading(true);
    try {
      const { data } = await pricingApi.list({ search, activeOnly });
      if (data.success && data.data) {
        setItems(data.data);
      }
    } catch (err) {
      toast.error('Failed to load catalog items');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const handler = setTimeout(() => {
      fetchItems();
    }, 300);
    return () => clearTimeout(handler);
  }, [search, activeOnly]);

  const openAddModal = () => {
    setSelectedItem(null);
    setItemName('');
    setUom('');
    setUnitPrice('');
    setVatCategory('VAT_16');
    setCurrency('KES');
    setIsActive(true);
    setIsOpen(true);
  };

  const openEditModal = (item: PriceItem) => {
    setSelectedItem(item);
    setItemName(item.itemName);
    setUom(item.uom);
    setUnitPrice(Number(item.unitPrice));
    setVatCategory(item.vatCategory);
    setCurrency(item.currency || 'KES');
    setIsActive(item.isActive);
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName || !uom || unitPrice === '') {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        itemName,
        uom,
        unitPrice: Number(unitPrice),
        vatCategory,
        currency,
        isActive
      };

      if (selectedItem) {
        const { data } = await pricingApi.update(selectedItem.id, payload);
        if (data.success) {
          toast.success('Catalog item updated');
          setIsOpen(false);
          fetchItems();
        } else {
          toast.error(data.error || 'Failed to update item');
        }
      } else {
        const { data } = await pricingApi.create(payload);
        if (data.success) {
          toast.success('Item added to catalog');
          setIsOpen(false);
          fetchItems();
        } else {
          toast.error(data.error || 'Failed to add item');
        }
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to save item');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    if (!window.confirm('Are you sure you want to deactivate this item? (Deactivating preserves financial history but hides it from future invoice creation).')) return;
    try {
      const { data } = await pricingApi.delete(id);
      if (data.success) {
        toast.success('Item deactivated');
        fetchItems();
      } else {
        toast.error(data.error || 'Failed to deactivate');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to deactivate');
    }
  };

  const canEdit = currentRole === 'CEO' || currentRole === 'ADMIN';
  const canDelete = currentRole === 'CEO';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Pricing & Item Catalog</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Set standard selling prices, unit of measures (UOM), and VAT classes.
          </p>
        </div>
        {canEdit && (
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Add Catalog Item
          </button>
        )}
      </div>

      {/* Filter Row */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <div className="search-bar" style={{ maxWidth: 350, flex: 1 }}>
          <Search size={16} style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search items by name..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer', color: 'var(--text-secondary)' }}>
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={e => setActiveOnly(e.target.checked)}
          />
          <span>Show Active Only</span>
        </label>
      </div>

      {/* Catalog Grid */}
      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : items.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <p style={{ color: 'var(--text-muted)' }}>No items found in this catalog.</p>
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>UOM</th>
                  <th>Standard Unit Price</th>
                  <th>VAT Category</th>
                  <th>Currency</th>
                  <th>Status</th>
                  {canEdit && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.itemName}</span>
                    </td>
                    <td><code>{item.uom}</code></td>
                    <td>{Number(item.unitPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td>
                      <span className={`badge ${item.vatCategory === 'VAT_16' ? 'badge-info' : 'badge-secondary'}`}>
                        {item.vatCategory === 'VAT_16' ? '16% (Standard)' : '0% (Exempt)'}
                      </span>
                    </td>
                    <td>{item.currency}</td>
                    <td>
                      <span className={`badge ${item.isActive ? 'badge-success' : 'badge-danger'}`}>
                        {item.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {canEdit && (
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => openEditModal(item)}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '6px 10px', gap: 4 }}
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          {canDelete && item.isActive && (
                            <button
                              onClick={() => handleDeactivate(item.id)}
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '6px 10px', gap: 4, color: '#ef4444' }}
                            >
                              <Trash2 size={13} /> Deactivate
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
          <div className="modal-content glass-panel" style={{ maxWidth: 450, width: '100%' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {selectedItem ? 'Edit Item' : 'New Catalog Item'}
              </h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label" htmlFor="itemName">Item Description</label>
                <input
                  id="itemName"
                  type="text"
                  className="form-input"
                  placeholder="White Wheat Flour (Premium)"
                  value={itemName}
                  onChange={e => setItemName(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="uom">Unit of Measure (UOM)</label>
                  <input
                    id="uom"
                    type="text"
                    className="form-input"
                    placeholder="Bags, Kgs, Pcs"
                    value={uom}
                    onChange={e => setUom(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="currency">Currency</label>
                  <input
                    id="currency"
                    type="text"
                    className="form-input"
                    placeholder="KES"
                    value={currency}
                    onChange={e => setCurrency(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="price">Selling Unit Price</label>
                  <input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    className="form-input"
                    placeholder="1200.00"
                    value={unitPrice}
                    onChange={e => setUnitPrice(e.target.value === '' ? '' : Number(e.target.value))}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="vat">VAT Category</label>
                  <select
                    id="vat"
                    className="form-input"
                    value={vatCategory}
                    onChange={e => setVatCategory(e.target.value as VatCategory)}
                  >
                    <option value="VAT_16">16% (Standard Rate)</option>
                    <option value="VAT_0">0% (Zero Rated / Exempt)</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={e => setIsActive(e.target.checked)}
                  />
                  <span>Item is Active (Available for Sales)</span>
                </label>
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>
                  Cancel
                </button>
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
