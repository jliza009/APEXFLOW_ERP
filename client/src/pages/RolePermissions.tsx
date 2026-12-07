import React, { useState, useEffect } from 'react';
import { companiesApi } from '../lib/api';
import { RolePermission, Role, Module } from '@apexflow/shared';
import toast from 'react-hot-toast';
import { Shield, ShieldCheck, Save, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function RolePermissions() {
  const { currentCompany, currentRole } = useAuth();
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchPermissions = async () => {
    if (!currentCompany) return;
    setIsLoading(true);
    try {
      const { data } = await companiesApi.getPermissions(currentCompany.companyId);
      if (data.success && data.data) {
        setPermissions(data.data);
      }
    } catch (err) {
      toast.error('Failed to load role permissions');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPermissions();
  }, [currentCompany]);

  const handleCheckboxChange = (role: Role, module: string, field: 'canView' | 'canEdit' | 'canDelete', checked: boolean) => {
    setPermissions(prev =>
      prev.map(p => {
        if (p.role === role && p.module === module) {
          return { ...p, [field]: checked };
        }
        return p;
      })
    );
  };

  const handleSave = async () => {
    if (!currentCompany) return;
    setIsSaving(true);
    try {
      // Filter out CEO permissions since CEO permissions are immutable/always true
      const targetPermissions = permissions.filter(p => p.role !== 'CEO');

      const { data } = await companiesApi.updatePermissions(currentCompany.companyId, targetPermissions);
      if (data.success) {
        toast.success('Permissions updated successfully!');
        fetchPermissions();
      } else {
        toast.error(data.error || 'Failed to save permissions');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to save permissions');
    } finally {
      setIsSaving(false);
    }
  };

  if (currentRole !== 'CEO') {
    return (
      <div className="glass-panel text-center" style={{ padding: 40, marginTop: 40 }}>
        <p style={{ color: 'var(--text-secondary)' }}>You must be the CEO to manage role permissions.</p>
      </div>
    );
  }

  // Group permissions by module, containing info for ADMIN and WAREHOUSE_OPERATIVE
  const modulesList = Array.from(new Set(permissions.map(p => p.module))).sort();
  const rolesList: Exclude<Role, 'CEO'>[] = ['ADMIN', 'WAREHOUSE_OPERATIVE'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>Access Control & Permissions</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
            Tailor permission access settings for each role in your organization. CEO permissions are fully authorized by default.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button onClick={fetchPermissions} className="btn btn-secondary" style={{ gap: 6 }}>
            <RotateCcw size={16} /> Reset
          </button>
          <button onClick={handleSave} className="btn btn-primary" style={{ gap: 6 }} disabled={isSaving}>
            {isSaving ? <span className="spinner" /> : <Save size={16} />} Save Matrix
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex-center" style={{ minHeight: '40vh' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: '25%' }}>Module</th>
                  {rolesList.map(role => (
                    <React.Fragment key={role}>
                      <th style={{ textAlign: 'center', background: 'rgba(255,255,255,0.01)', borderLeft: '1px solid var(--border)' }}>
                        {role === 'WAREHOUSE_OPERATIVE' ? 'Warehouse Operator' : role} (View)
                      </th>
                      <th style={{ textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                        {role === 'WAREHOUSE_OPERATIVE' ? 'Warehouse Operator' : role} (Edit)
                      </th>
                      <th style={{ textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                        {role === 'WAREHOUSE_OPERATIVE' ? 'Warehouse Operator' : role} (Delete)
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {modulesList.map(module => (
                  <tr key={module}>
                    <td style={{ fontWeight: 600, textTransform: 'capitalize' }}>
                      {module.replace('_', ' ')}
                    </td>
                    {rolesList.map(role => {
                      const perm = permissions.find(p => p.role === role && p.module === module);
                      return (
                        <React.Fragment key={`${role}-${module}`}>
                          {/* View checkbox */}
                          <td style={{ textAlign: 'center', background: 'rgba(255,255,255,0.01)', borderLeft: '1px solid var(--border)' }}>
                            <input
                              type="checkbox"
                              checked={perm?.canView || false}
                              onChange={e => handleCheckboxChange(role, module, 'canView', e.target.checked)}
                            />
                          </td>
                          {/* Edit checkbox */}
                          <td style={{ textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                            <input
                              type="checkbox"
                              checked={perm?.canEdit || false}
                              onChange={e => handleCheckboxChange(role, module, 'canEdit', e.target.checked)}
                            />
                          </td>
                          {/* Delete checkbox */}
                          <td style={{ textAlign: 'center', background: 'rgba(255,255,255,0.01)' }}>
                            <input
                              type="checkbox"
                              checked={perm?.canDelete || false}
                              onChange={e => handleCheckboxChange(role, module, 'canDelete', e.target.checked)}
                            />
                          </td>
                        </React.Fragment>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
