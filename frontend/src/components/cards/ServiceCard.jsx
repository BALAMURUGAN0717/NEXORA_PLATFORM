import React from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatters';

const FALLBACK_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='800' height='500'><rect width='100%25' height='100%25' fill='%2314243A'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23FF8A32' font-family='sans-serif' font-size='28' font-weight='bold'>NEXORA SERVICE</text></svg>";

export default function ServiceCard({ service, onWishlistToggle, isWishlisted = false }) {
  const isVerified = Boolean(service.is_verified);
  const slotsCount = Number(service.available_slots_count || 0);

  return (
    <div className="nx-card h-100 d-flex flex-column">
      <div className="position-relative">
        <img
          src={service.image_url || FALLBACK_SVG}
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_SVG) {
              e.currentTarget.src = FALLBACK_SVG;
            }
          }}
          alt={service.name}
          className="nx-card-img"
          loading="lazy"
        />
        <span className="position-absolute top-0 start-0 m-2 badge bg-dark bg-opacity-75">
          {service.category_name}
        </span>
        {onWishlistToggle && (
          <button
            type="button"
            className="btn btn-sm btn-light position-absolute top-0 end-0 m-2 rounded-circle shadow-sm"
            onClick={() => onWishlistToggle(service.id)}
            aria-label="Save to wishlist"
          >
            <i className={`bi ${isWishlisted ? 'bi-heart-fill text-danger' : 'bi-heart'}`} />
          </button>
        )}
      </div>
      <div className="p-3 d-flex flex-column flex-grow-1">
        <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
          <h6 className="fw-bold mb-0">{service.name}</h6>
          <span className="small fw-semibold text-warning text-nowrap">
            <i className="bi bi-star-fill me-1" />
            {Number(service.average_rating || 4.7).toFixed(1)}
          </span>
        </div>

        <div className="d-flex flex-wrap gap-2 mb-2" style={{ fontSize: '0.73rem' }}>
          {isVerified ? (
            <span className="text-success fw-semibold">
              <i className="bi bi-patch-check-fill me-1" />
              Verified ({service.verified_provider_count})
            </span>
          ) : (
            <span className="text-muted">
              <i className="bi bi-clock me-1" />
              Awaiting verified provider
            </span>
          )}
          <span style={{ color: 'var(--nx-text-muted)' }}>
            &middot; {slotsCount > 0 ? `${slotsCount} slots open` : 'Flexible schedule'}
          </span>
        </div>

        <p className="small mb-3 flex-grow-1" style={{ color: 'var(--nx-text-muted)' }}>
          {service.short_description}
        </p>
        <div className="d-flex justify-content-between align-items-center pt-2 border-top gap-2" style={{ borderColor: 'var(--nx-border)' }}>
          <div>
            <span className="small d-block" style={{ color: 'var(--nx-text-muted)', fontSize: '0.72rem' }}>
              Starting from
            </span>
            <span className="fw-bold">{formatCurrency(service.base_price)}</span>
          </div>
          <div className="d-flex gap-2">
            <Link to={`/services/${service.slug}`} className="btn btn-sm nx-btn-outline">
              View Details
            </Link>
            <Link to={`/book/${service.slug}`} className="btn btn-sm nx-btn-accent">
              Book Now
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
