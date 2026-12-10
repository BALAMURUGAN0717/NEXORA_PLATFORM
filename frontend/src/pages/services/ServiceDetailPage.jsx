import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ServiceCard from '../../components/cards/ServiceCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { catalogAPI, customerAPI, reviewAPI } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function ServiceDetailPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [service, setService] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    catalogAPI.getService(slug)
      .then(async (res) => {
        if (!active) return;
        setService(res.data);
        const revRes = await reviewAPI.list({ service: res.data.id });
        if (active) setReviews(revRes.data.results || []);
      })
      .catch(() => {
        if (active) setService(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const toggleWishlist = async () => {
    if (!user) {
      addToast('Sign in to save services.', 'info');
      return;
    }
    try {
      const res = await customerAPI.toggleWishlist(service.id);
      setWishlisted(res.data.wishlisted);
      addToast(res.data.wishlisted ? 'Added to wishlist.' : 'Removed from wishlist.');
    } catch {
      addToast('Could not update wishlist.', 'error');
    }
  };

  const handleShareService = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${service.name} — NEXORA`,
          text: service.short_description,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      addToast('Service link copied to clipboard!');
    } catch {
      addToast('Copy the URL from your browser address bar to share.', 'info');
    }
  };

  if (loading) return <LoadingSpinner text="Loading service details..." />;
  if (!service) {
    return (
      <div className="container py-5 text-center">
        <h3>Service not found</h3>
        <Link to="/services" className="btn nx-btn-primary mt-2">Back to Services</Link>
      </div>
    );
  }

  return (
    <div className="container py-4 py-lg-5">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb small mb-0">
            <li className="breadcrumb-item"><Link to="/home">Home</Link></li>
            <li className="breadcrumb-item">
              <Link to={`/category/${service.category_slug}`}>{service.category_name}</Link>
            </li>
            <li className="breadcrumb-item active">{service.name}</li>
          </ol>
        </nav>
        <Link to="/services" className="btn btn-sm nx-btn-outline">
          <i className="bi bi-arrow-left me-1" /> Back to Services
        </Link>
      </div>

      <div className="row g-4">
        <div className="col-lg-7">
          <img
            src={service.image_url}
            alt={service.name}
            className="img-fluid rounded-4 shadow-sm w-100 mb-4"
            style={{ maxHeight: '380px', objectFit: 'cover' }}
          />
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="nx-badge-accent">{service.category_name}</span>
            {service.is_verified ? (
              <span className="badge bg-success-subtle text-success border border-success-subtle">
                <i className="bi bi-patch-check-fill me-1" /> Verified Service
              </span>
            ) : (
              <span className="badge bg-secondary-subtle text-secondary">Unverified / Pending Provider</span>
            )}
          </div>
          <h1 className="h2 fw-bold mb-2">{service.name}</h1>
          <div className="d-flex flex-wrap gap-3 small mb-3" style={{ color: 'var(--nx-text-muted)' }}>
            <span><i className="bi bi-star-fill text-warning me-1" />{Number(service.average_rating).toFixed(1)} rating</span>
            <span><i className="bi bi-clock me-1" />Duration: {service.duration_minutes} mins</span>
            <span><i className="bi bi-calendar-check me-1" />{service.available_slots_count || 0} open slots</span>
            <span><i className="bi bi-check2-circle me-1" />{service.total_bookings} completed bookings</span>
          </div>
          <p className="mb-4">{service.description}</p>

          {service.highlights?.length > 0 && (
            <div className="nx-surface p-3 mb-4">
              <h6 className="fw-bold mb-2">Included Guarantees</h6>
              <ul className="list-unstyled mb-0 d-grid gap-2 small">
                {service.highlights.map((item) => (
                  <li key={item}>
                    <i className="bi bi-check-circle-fill text-success me-2" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Service Packages */}
          {service.packages?.length > 0 && (
            <div className="mb-4">
              <h5 className="fw-bold mb-3">Available Packages</h5>
              <div className="row g-3">
                {service.packages.map((pkg) => (
                  <div className="col-md-6" key={pkg.id}>
                    <div className="nx-surface p-3 h-100 d-flex flex-column justify-content-between">
                      <div>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <h6 className="fw-bold mb-0">{pkg.name}</h6>
                          <span className="fw-bold" style={{ color: 'var(--nx-orange)' }}>
                            {formatCurrency(pkg.price)}
                          </span>
                        </div>
                        <p className="small mb-2" style={{ color: 'var(--nx-text-muted)' }}>
                          {pkg.description}
                        </p>
                        <ul className="list-unstyled small mb-3">
                          {(pkg.features || []).map((f) => (
                            <li key={f}><i className="bi bi-dot" />{f}</li>
                          ))}
                        </ul>
                      </div>
                      <Link
                        to={`/book/${service.slug}?package=${pkg.id}`}
                        className="btn btn-sm nx-btn-primary w-100"
                      >
                        Book {pkg.name}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Terms & Conditions */}
          {service.terms_and_conditions?.length > 0 && (
            <div className="nx-surface p-3 mb-4">
              <h6 className="fw-bold mb-2">Terms &amp; Conditions</h6>
              <ul className="mb-0 ps-3 small" style={{ color: 'var(--nx-text-muted)' }}>
                {service.terms_and_conditions.map((t) => (
                  <li key={t} className="mb-1">{t}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Customer Reviews */}
          <div>
            <h5 className="fw-bold mb-3">Verified Customer Reviews ({reviews.length})</h5>
            {reviews.length === 0 ? (
              <p className="small" style={{ color: 'var(--nx-text-muted)' }}>
                No published reviews yet for this service.
              </p>
            ) : (
              <div className="d-grid gap-3">
                {reviews.map((r) => (
                  <div className="nx-surface p-3" key={r.id}>
                    <div className="d-flex justify-content-between mb-1">
                      <strong>{r.title || 'Verified Review'}</strong>
                      <span className="text-warning">{'★'.repeat(r.rating)}</span>
                    </div>
                    <p className="small mb-1" style={{ color: 'var(--nx-text-muted)' }}>{r.comment}</p>
                    <span className="small text-muted">
                      {r.customer_name} &middot; {formatDate(r.created_at)}
                    </span>
                    {r.provider_reply && (
                      <div className="mt-2 p-2 rounded bg-light text-dark small">
                        <strong>Provider Reply:</strong> {r.provider_reply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Booking Summary Sidebar */}
        <div className="col-lg-5">
          <div className="nx-surface p-4 position-sticky" style={{ top: '86px' }}>
            <span className="small" style={{ color: 'var(--nx-text-muted)' }}>Starting price</span>
            <h2 className="fw-bold mb-3">{formatCurrency(service.base_price)}</h2>
            <div className="d-grid gap-2 mb-4">
              <Link to={`/book/${service.slug}`} className="btn nx-btn-accent py-2">
                Book This Service <i className="bi bi-arrow-right ms-1" />
              </Link>
              <div className="row g-2">
                <div className="col-6 d-grid">
                  <button type="button" onClick={toggleWishlist} className="btn nx-btn-outline btn-sm">
                    <i className={`bi ${wishlisted ? 'bi-heart-fill text-danger' : 'bi-heart'}`} />
                    <span>{wishlisted ? 'Saved' : 'Add to Wishlist'}</span>
                  </button>
                </div>
                <div className="col-6 d-grid">
                  <button type="button" onClick={handleShareService} className="btn nx-btn-outline btn-sm">
                    <i className="bi bi-share" />
                    <span>Share Service</span>
                  </button>
                </div>
              </div>
            </div>

            <h6 className="fw-bold mb-2">Verified Providers Offering This Service</h6>
            {service.providers?.length === 0 ? (
              <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
                No verified providers assigned yet.
              </p>
            ) : (
              <div className="d-grid gap-2">
                {service.providers.map((po) => (
                  <div key={po.id} className="p-2 border rounded-3 d-flex justify-content-between align-items-center">
                    <div>
                      <div className="fw-semibold small">{po.business_name}</div>
                      <div className="small" style={{ color: 'var(--nx-text-muted)', fontSize: '0.78rem' }}>
                        {po.city} &middot; ★ {Number(po.average_rating).toFixed(1)}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="fw-bold small">{formatCurrency(po.custom_price)}</div>
                      <Link
                        to={`/book/${service.slug}?provider=${po.provider_id}`}
                        className="small text-decoration-none fw-semibold"
                        style={{ color: 'var(--nx-orange)' }}
                      >
                        Select
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Services */}
      {service.related_services?.length > 0 && (
        <section className="mt-5 pt-4 border-top" style={{ borderColor: 'var(--nx-border)' }}>
          <h4 className="fw-bold mb-3">Related {service.category_name}</h4>
          <div className="row g-4 row-cols-1 row-cols-md-2 row-cols-lg-4">
            {service.related_services.map((rel) => (
              <div className="col" key={rel.id}>
                <ServiceCard service={rel} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
