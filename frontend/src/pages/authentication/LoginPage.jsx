import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractErrorMessage } from '../../utils/formatters';

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await login({ email, password });
      addToast(`Welcome back, ${data.user.full_name}!`);
      const redirect = location.state?.from;
      if (redirect) {
        navigate(redirect, { replace: true });
      } else if (data.user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (data.user.role === 'provider') {
        navigate('/provider/dashboard', { replace: true });
      } else {
        navigate('/customer/dashboard', { replace: true });
      }
    } catch (err) {
      addToast(extractErrorMessage(err, 'Invalid credentials.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="nx-surface p-4 p-md-5">
            <h2 className="fw-bold mb-1">Sign In to NEXORA</h2>
            <p className="small mb-4" style={{ color: 'var(--nx-text-muted)' }}>
              Access your bookings, provider workspace, or admin console.
            </p>

            <form onSubmit={handleSubmit} className="d-grid gap-3">
              <div>
                <label className="form-label small fw-semibold">Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label small fw-semibold mb-0">Password</label>
                  <Link to="/forgot-password" className="small text-decoration-none">
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn nx-btn-accent py-2" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-4 pt-3 border-top">
              <div className="small fw-semibold mb-2 text-muted">Demo Accounts (Quick Fill)</div>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-sm nx-btn-outline"
                  onClick={() => fillDemo('customer@nexora.com', 'NexoraUser@123')}
                >
                  Customer Demo
                </button>
                <button
                  type="button"
                  className="btn btn-sm nx-btn-outline"
                  onClick={() => fillDemo('provider@nexora.com', 'NexoraPro@123')}
                >
                  Provider Demo
                </button>
                <button
                  type="button"
                  className="btn btn-sm nx-btn-outline"
                  onClick={() => fillDemo('admin@nexora.com', 'NexoraAdmin@123')}
                >
                  Admin Demo
                </button>
              </div>
            </div>

            <div className="text-center small mt-4">
              New to NEXORA?{' '}
              <Link to="/register" className="fw-semibold text-decoration-none">
                Create Customer Account
              </Link>{' '}
              or{' '}
              <Link to="/register/provider" className="fw-semibold text-decoration-none">
                Register as Provider
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
