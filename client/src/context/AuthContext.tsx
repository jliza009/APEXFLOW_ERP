import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Profile, Company, CompanyMembership } from '@apexflow/shared';
import { authApi } from '../lib/api';

interface AuthContextType {
  user: Profile | null;
  companies: (CompanyMembership & { company: Company })[];
  currentCompany: (CompanyMembership & { company: Company }) | null;
  currentRole: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (data: { accessToken: string; refreshToken: string; profile: Profile; companies: (CompanyMembership & { company: Company })[] }) => void;
  logout: () => void;
  selectCompany: (companyId: string) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Profile | null>(null);
  const [companies, setCompanies] = useState<(CompanyMembership & { company: Company })[]>([]);
  const [currentCompanyId, setCurrentCompanyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const currentCompany = companies.find(m => m.companyId === currentCompanyId) ?? null;
  const currentRole = currentCompany?.role ?? null;

  const login = useCallback((data: {
    accessToken: string;
    refreshToken: string;
    profile: Profile;
    companies: (CompanyMembership & { company: Company })[];
  }) => {
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    setUser(data.profile);
    setCompanies(data.companies);

    // Auto-select company if only one
    if (data.companies.length === 1) {
      const id = data.companies[0].companyId;
      localStorage.setItem('currentCompanyId', id);
      setCurrentCompanyId(id);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.clear();
    setUser(null);
    setCompanies([]);
    setCurrentCompanyId(null);
  }, []);

  const selectCompany = useCallback((companyId: string) => {
    localStorage.setItem('currentCompanyId', companyId);
    setCurrentCompanyId(companyId);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await authApi.me();
      setUser(data.data.profile);
      setCompanies(data.data.companies);
    } catch {
      logout();
    }
  }, [logout]);

  // Bootstrap: check if user is already logged in
  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem('accessToken');
      if (!token) { setIsLoading(false); return; }

      try {
        const { data } = await authApi.me();
        setUser(data.data.profile);
        setCompanies(data.data.companies);

        const savedCompanyId = localStorage.getItem('currentCompanyId');
        if (savedCompanyId && data.data.companies.find((m: any) => m.companyId === savedCompanyId)) {
          setCurrentCompanyId(savedCompanyId);
        }
      } catch {
        localStorage.clear();
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      companies,
      currentCompany,
      currentRole,
      isLoading,
      isAuthenticated: !!user,
      login,
      logout,
      selectCompany,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
