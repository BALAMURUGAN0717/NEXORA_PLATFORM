import React from 'react';
import { Link } from 'react-router-dom';

export default function ProviderCard({ provider }) {
  return (
    <div className="nx-card p-3 h-100 d-flex flex-column">
      <div className="d-flex align-items-center gap-3 mb-2">
        <div
          className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
          style={{ width: '48px', height: '48px', backgroundColor: 'var(--nx-navy)' }}
        >
          {provider.business_name?.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="d-flex align-items-center gap-1">
            <h6 className="fw-bold mb-0 text-truncate">{provider.business_name}</h6>
            <i className="bi bi-patch-check-fill text-primary small" title="Verified Provider" />
          </div>
          <span className="small" style={{ color: 'var(--nx-text-muted)' }}>
            <i className="bi bi-geo-alt me-1" />
            {provider.city}{provider.state ? `, ${provider.state}` : ''}
          </span>
        </div>
      </div>
      <p className="small flex-grow-1 mb-3" style={{ color: 'var(--nx-text-muted)' }}>
        {provider.bio}
      </p>
      <div className="d-flex justify-content-between align-items-center pt-2 border-top small" style={{ borderColor: 'var(--nx-border)' }}>
        <span>
          <i className="bi bi-star-fill text-warning me-1" />
          <strong>{Number(provider.average_rating || 4.8).toFixed(1)}</strong> ({provider.total_reviews} reviews)
        </span>
        <Link to={`/services?provider=${provider.id}`} className="fw-semibold text-decoration-none" style={{ color: 'var(--nx-orange)' }}>
          View Services <i className="bi bi-arrow-right" />
        </Link>
      </div>
    </div>
  );
}
