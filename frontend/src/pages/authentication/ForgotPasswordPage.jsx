import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { authAPI } from '../../services/api';
import { extractErrorMessage } from '../../utils/formatters';

export default function ForgotPasswordPage() {
  const { addToast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authAPI.forgotPassword(email);
      setSent(true);
      addToast('Reset instructions sent if account exists.');
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-5">
          <div className="nx-surface p-4 p-md-5">
            <h3 className="fw-bold mb-2">Forgot Password</h3>
            <p className="small mb-4" style={{ color: 'var(--nx-text-muted)' }}>
              Enter your registered email and we will send a secure password reset link.
            </p>
            {sent ? (
              <div className="alert alert-success small">
                Check your inbox (or Django email console in development) for your reset link.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="d-grid gap-3">
                <input
                  type="email"
                  className="form-control"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <button type="submit" className="btn nx-btn-primary" disabled={loading}>
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </button>
              </form>
            )}
            <div className="text-center small mt-3">
              <Link to="/login">Back to Sign In</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
