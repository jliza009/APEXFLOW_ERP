import React, { useState, useEffect } from 'react';
import { companiesApi } from '../lib/api';
import { Company } from '@apexflow/shared';
import { notify } from '../lib/notify';
import { Building2, Plus, Edit3, Image, Upload, Phone, Mail, Hash, MapPin, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Companies() {
  const { user, currentRole, currentCompany, refreshUser } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [name, setName] = useState('');
  const [kraPin, setKraPin] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [branchName, setBranchName] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const canManageCompanies = user?.isCeo || currentRole === 'CEO';

  const fetchCompanies = async () => {
    setIsLoading(true);
    try {
      const { data } = await companiesApi.list();
      if (data.success && data.data) {
        const mapped: Company[] = data.data.map((m: { company: Company }) => m.company);
        setCompanies(mapped);
      }
    } catch {
      notify.error('Failed to load companies');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (canManageCompanies) fetchCompanies();
  }, [canManageCompanies]);

  const openAddModal = () => {
    setEditingCompany(null);
    setName('');
    setKraPin('');
    setPhone('');
    setEmail('');
    setBranchName('');
    setLogoFile(null);
    setIsOpen(true);
  };

  const openEditModal = (company: Company) => {
    setEditingCompany(company);
    setName(company.name);
    setKraPin(company.kraPin);
    setPhone(company.phone);
    setEmail(company.email);
    setBranchName(company.branchName);
    setLogoFile(null);
    setIsOpen(true);
  };

  const openEditCurrent = () => {
    if (currentCompany?.company) openEditModal(currentCompany.company);
  };

  const handleLogoUpload = async (companyId: string) => {
    if (!logoFile) return;
    try {
      await companiesApi.uploadLogo(companyId, logoFile);
    } catch {
      notify.error('Logo upload failed, but company details were saved.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !kraPin || !phone || !email || !branchName) {
      notify.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = { name, kraPin, phone, email, branchName };
      if (editingCompany) {
        const { data } = await companiesApi.update(editingCompany.id, payload);
        if (data.success) {
          if (logoFile) await handleLogoUpload(editingCompany.id);
          notify.success('Company updated successfully!');
          setIsOpen(false);
          fetchCompanies();
          refreshUser();
        } else {
          notify.error(data.error || 'Failed to update company');
        }
      } else {
        const { data } = await companiesApi.create(payload);
        if (data.success && data.data) {
          const newId = data.data.company?.id ?? data.data.companyId;
          if (logoFile && newId) await handleLogoUpload(newId);
          notify.success('Company registered successfully!');
          setIsOpen(false);
          fetchCompanies();
          refreshUser();
        } else {
          notify.error(data.error || 'Failed to register company');
        }
      }
    } catch (err: any) {
      notify.error(err.response?.data?.error || 'An error occurred during submission');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canManageCompanies) {
    return (
      <div className="glass-panel text-center" style={{ padding: 40, marginTop: 40 }}>
        <p style={{ color: 'var(--text-secondary)' }}>You must be a CEO to access Company settings.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Company Profiles</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Register and manage your corporate entities and branches.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {currentCompany && (
            <button onClick={openEditCurrent} className="btn btn-secondary" style={{ gap: 6 }}>
              <Edit3 size={16} /> Edit Current Company
            </button>
          )}
          <button onClick={openAddModal} className="btn btn-primary" style={{ gap: 6 }}>
            <Plus size={16} /> Add Company
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : companies.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: 40 }}>
          <Building2 size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
          <p style={{ color: 'var(--text-muted)' }}>No companies registered yet.</p>
          <button onClick={openAddModal} className="btn btn-primary" style={{ marginTop: 16 }}>Add your first company</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          {companies.map(company => (
            <div key={company.id} className="card glass-panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  {company.logoUrl ? (
                    <img src={company.logoUrl} alt="" style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)' }} />
                  ) : (
                    <div style={{
                      width: 48, height: 48, borderRadius: 10,
                      background: 'linear-gradient(135deg, #1e3a8a, #3b82f6)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 18, fontWeight: 700, color: '#fff', flexShrink: 0,
                    }}>
                      {company.name.charAt(0)}
                    </div>
                  )}
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{company.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)', fontSize: 12, marginTop: 2 }}>
                      <MapPin size={12} /> {company.branchName}
                    </div>
                  </div>
                </div>
                <button onClick={() => openEditModal(company)} className="btn btn-icon btn-secondary" style={{ padding: 6 }}>
                  <Edit3 size={14} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--border)', paddingTop: 16, fontSize: 13 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-secondary)' }}>
                  <Hash size={15} style={{ color: 'var(--text-muted)' }} />
                  <span>PIN: {company.kraPin}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-secondary)' }}>
                  <Phone size={15} style={{ color: 'var(--text-muted)' }} />
                  <span>{company.phone}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-secondary)' }}>
                  <Mail size={15} style={{ color: 'var(--text-muted)' }} />
                  <span>{company.email}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {isOpen && (
        <div className="modal-overlay" onClick={() => setIsOpen(false)}>
          <div className="modal-content glass-panel" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {editingCompany ? 'Edit Company' : 'Register New Company'}
              </h3>
              <button onClick={() => setIsOpen(false)} className="btn-icon" style={{ background: 'none', border: 'none', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label">Company Logo</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 50, height: 50, border: '1px dashed var(--border)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {logoFile ? (
                      <img src={URL.createObjectURL(logoFile)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : editingCompany?.logoUrl ? (
                      <img src={editingCompany.logoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <Image size={18} style={{ color: 'var(--text-muted)' }} />
                    )}
                  </div>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', gap: 6 }}>
                    <Upload size={14} /> Choose Logo
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => setLogoFile(e.target.files?.[0] || null)} />
                  </label>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="name">Company Name</label>
                <input id="name" type="text" className="form-input" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="kraPin">KRA PIN</label>
                <input id="kraPin" type="text" className="form-input" value={kraPin} onChange={e => setKraPin(e.target.value)} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="phone">Phone</label>
                  <input id="phone" type="tel" className="form-input" value={phone} onChange={e => setPhone(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="email">Email</label>
                  <input id="email" type="email" className="form-input" value={email} onChange={e => setEmail(e.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="branch">Branch Name</label>
                <input id="branch" type="text" className="form-input" value={branchName} onChange={e => setBranchName(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 12, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? <span className="spinner" /> : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
