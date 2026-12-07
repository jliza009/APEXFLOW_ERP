import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../lib/api';
import toast from 'react-hot-toast';
import { Building2, User, Mail, Lock, Phone, MapPin, Hash, ArrowRight, ArrowLeft } from 'lucide-react';

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();

  // Wizard Step: 1 = Company Details, 2 = CEO Details
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [companyName, setCompanyName] = useState('');
  const [companyKra, setCompanyKra] = useState('');
  const [companyPhone, setCompanyPhone] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyBranch, setCompanyBranch] = useState('');

  const [ceoName, setCeoName] = useState('');
  const [ceoEmail, setCeoEmail] = useState('');
  const [ceoPassword, setCeoPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName || !companyKra || !companyPhone || !companyEmail || !companyBranch) {
      toast.error('Please fill in all company details');
      return;
    }
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ceoName || !ceoEmail || !ceoPassword || !confirmPassword) {
      toast.error('Please fill in all administrator details');
      return;
    }

    if (ceoPassword.length < 8) {
      toast.error('Password must be at least 8 characters long');
      return;
    }

    if (ceoPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authApi.register({
        name: ceoName,
        email: ceoEmail,
        password: ceoPassword,
        company: {
          name: companyName,
          kraPin: companyKra,
          phone: companyPhone,
          email: companyEmail,
          branchName: companyBranch
        }
      });

      const { success, data, error } = response.data;
      if (success && data) {
        login(data);
        toast.success('Company registered successfully!');
        navigate('/dashboard');
      } else {
        toast.error(error || 'Registration failed');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to register. Email might already exist.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg-primary)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Decorative Blur Spheres */}
      <div style={{
        position: 'absolute',
        width: 350, height: 350,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(139,92,246,0.1) 0%, rgba(139,92,246,0) 70%)',
        bottom: '15%', right: '10%',
        filter: 'blur(40px)',
        pointerEvents: 'none'
      }} />

      <div className="card glass-panel" style={{
        width: '100%',
        maxWidth: 480,
        padding: '2.5rem',
        zIndex: 5
      }}>
        {/* Progress Bar */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 24 }}>
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: 'var(--accent-blue)' }} />
          <div style={{ flex: 1, height: 4, borderRadius: 2, background: step === 2 ? 'var(--accent-blue)' : 'rgba(255,255,255,0.1)' }} />
        </div>

        {/* Brand */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 28 }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            {step === 1 ? 'Register your Company' : 'Create CEO Account'}
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {step === 1 ? 'Enter your legal business details' : 'Set up credentials to manage your enterprise'}
          </p>
        </div>

        {step === 1 ? (
          <form onSubmit={handleNext} className="flex flex-col gap-4">
            {/* Company Name */}
            <div className="form-group">
              <label className="form-label" htmlFor="companyName">Company Name</label>
              <div style={{ position: 'relative' }}>
                <Building2 size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="companyName"
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="Apexflow Logistics Ltd"
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* KRA PIN */}
            <div className="form-group">
              <label className="form-label" htmlFor="companyKra">KRA PIN</label>
              <div style={{ position: 'relative' }}>
                <Hash size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="companyKra"
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="P05XXXXXXXX"
                  value={companyKra}
                  onChange={e => setCompanyKra(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Phone & Email Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="companyPhone">Phone Number</label>
                <div style={{ position: 'relative' }}>
                  <Phone size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    id="companyPhone"
                    type="tel"
                    className="form-input"
                    style={{ paddingLeft: 38 }}
                    placeholder="+254 700..."
                    value={companyPhone}
                    onChange={e => setCompanyPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="companyEmail">Email Address</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    id="companyEmail"
                    type="email"
                    className="form-input"
                    style={{ paddingLeft: 38 }}
                    placeholder="info@company.com"
                    value={companyEmail}
                    onChange={e => setCompanyEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Branch Name */}
            <div className="form-group">
              <label className="form-label" htmlFor="companyBranch">Primary Branch</label>
              <div style={{ position: 'relative' }}>
                <MapPin size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="companyBranch"
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="Nairobi Headquarters"
                  value={companyBranch}
                  onChange={e => setCompanyBranch(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Next Button */}
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px', justifyContent: 'center', gap: 8, marginTop: 12 }}
            >
              Continue to Owner Details <ArrowRight size={16} />
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* CEO Name */}
            <div className="form-group">
              <label className="form-label" htmlFor="ceoName">CEO / Director Name</label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="ceoName"
                  type="text"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="John Doe"
                  value={ceoName}
                  onChange={e => setCeoName(e.target.value)}
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {/* CEO Email */}
            <div className="form-group">
              <label className="form-label" htmlFor="ceoEmail">Account Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  id="ceoEmail"
                  type="email"
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder="ceo@company.com"
                  value={ceoEmail}
                  onChange={e => setCeoEmail(e.target.value)}
                  required
                  disabled={isSubmitting}
                />
              </div>
            </div>

            {/* Passwords */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="ceoPassword">Password</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    id="ceoPassword"
                    type="password"
                    className="form-input"
                    style={{ paddingLeft: 38 }}
                    placeholder="••••••••"
                    value={ceoPassword}
                    onChange={e => setCeoPassword(e.target.value)}
                    required
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="confirmPassword">Confirm</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    id="confirmPassword"
                    type="password"
                    className="form-input"
                    style={{ paddingLeft: 38 }}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                    disabled={isSubmitting}
                  />
                </div>
              </div>
            </div>

            {/* Buttons Row */}
            <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleBack}
                disabled={isSubmitting}
                style={{ flex: 1, justifyContent: 'center', gap: 6 }}
              >
                <ArrowLeft size={16} /> Back
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
                style={{ flex: 2, justifyContent: 'center', gap: 8 }}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner" style={{ width: 16, height: 16 }} />
                    Registering...
                  </>
                ) : (
                  <>
                    Complete Registration <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        <div style={{ marginTop: 24, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent-blue)', fontWeight: 600, textDecoration: 'none' }}>
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
