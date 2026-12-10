import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { authAPI } from '../../services/api';
import { extractErrorMessage } from '../../utils/formatters';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authAPI.resetPassword({
        uid,
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      addToast('Password reset successful! You may now sign in.');
      navigate('/login');
    } catch (err) {
      addToast(extractErrorMessage(err, 'Invalid or expired reset link.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-5">
          <div className="nx-surface p-4 p-md-5">
            <h3 className="fw-bold mb-2">Reset Your Password</h3>
            <form onSubmit={handleSubmit} className="d-grid gap-3 mt-3">
              <input
                type="password"
                className="form-control"
                placeholder="New password (min 8 chars)"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <input
                type="password"
                className="form-control"
                placeholder="Confirm new password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              <button type="submit" className="btn nx-btn-accent" disabled={loading}>
                {loading ? 'Updating...' : 'Reset Password'}
              </button>
            </form>
            <div className="text-center small mt-3">
              <Link to="/login">Back to Sign In</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
