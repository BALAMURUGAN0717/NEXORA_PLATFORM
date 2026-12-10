import React from 'react';

export default function LoadingSpinner({ text = 'Loading...' }) {
  return (
    <div className="d-flex flex-column align-items-center justify-content-center py-5">
      <div className="spinner-border" style={{ color: 'var(--nx-orange)' }} role="status">
        <span className="visually-hidden">{text}</span>
      </div>
      <span className="small mt-2" style={{ color: 'var(--nx-text-muted)' }}>{text}</span>
    </div>
  );
}
