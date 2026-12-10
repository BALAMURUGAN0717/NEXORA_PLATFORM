import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../utils/formatters';

export default function RegisterPage({ mode = 'customer' }) {
  const isProvider = mode === 'provider';
  const { registerCustomer, registerProvider } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    username: '',
    email: '',
    phone: '',
    city: 'New York',
    default_address: '',
    business_name: '',
    state: 'NY',
    service_area: '',
    experience_years: '3',
    bio: '',
    password: '',
    confirm_password: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isProvider) {
        await registerProvider(form);
        addToast('Provider account created! Upload your verification documents to go live.');
        navigate('/provider/dashboard');
      } else {
        await registerCustomer(form);
        addToast('Welcome to NEXORA! Your account is ready.');
        navigate('/customer/dashboard');
      }
    } catch (err) {
      addToast(extractErrorMessage(err, 'Registration failed.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-6">
          <div className="nx-surface p-4 p-md-5">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="fw-bold mb-0">
                {isProvider ? 'Partner With NEXORA' : 'Create Customer Account'}
              </h2>
              <Link
                to={isProvider ? '/register' : '/register/provider'}
                className="small fw-semibold text-decoration-none"
              >
                {isProvider ? 'Register as Customer' : 'Register as Provider'}
              </Link>
            </div>
            <p className="small mb-4" style={{ color: 'var(--nx-text-muted)' }}>
              {isProvider
                ? 'Join verified service professionals on NEXORA. Admin verification is required before accepting public bookings.'
                : 'Book home, vehicle, event, delivery & beauty services with one account.'}
            </p>

            <form onSubmit={handleSubmit} className="row g-3">
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">First Name *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  required
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Last Name *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                  required
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Username *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  required
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Phone *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  required
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Email Address *</label>
                <input
                  type="email"
                  className="form-control"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>

              {isProvider ? (
                <>
                  <div className="col-sm-8">
                    <label className="form-label small fw-semibold">Business Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.business_name}
                      onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-sm-4">
                    <label className="form-label small fw-semibold">Years Exp.</label>
                    <input
                      type="number"
                      min="0"
                      className="form-control"
                      value={form.experience_years}
                      onChange={(e) => setForm({ ...form, experience_years: e.target.value })}
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">City *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label small fw-semibold">Service Area</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Manhattan & Brooklyn"
                      value={form.service_area}
                      onChange={(e) => setForm({ ...form, service_area: e.target.value })}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Business Bio</label>
                    <textarea
                      rows="2"
                      className="form-control"
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="col-sm-4">
                    <label className="form-label small fw-semibold">City</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                  <div className="col-sm-8">
                    <label className="form-label small fw-semibold">Default Service Address</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.default_address}
                      onChange={(e) => setForm({ ...form, default_address: e.target.value })}
                    />
                  </div>
                </>
              )}

              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Password *</label>
                <input
                  type="password"
                  minLength={8}
                  className="form-control"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Confirm Password *</label>
                <input
                  type="password"
                  minLength={8}
                  className="form-control"
                  value={form.confirm_password}
                  onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                  required
                />
              </div>

              <div className="col-12 d-grid mt-2">
                <button type="submit" className="btn nx-btn-accent py-2" disabled={loading}>
                  {loading ? 'Creating account...' : isProvider ? 'Register Provider Account' : 'Create Account'}
                </button>
              </div>
            </form>

            <div className="text-center small mt-3">
              Already have an account?{' '}
              <Link to="/login" className="fw-semibold text-decoration-none">Sign In</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
