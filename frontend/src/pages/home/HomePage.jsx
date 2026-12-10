import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import CategoryCard from '../../components/cards/CategoryCard';
import ProviderCard from '../../components/cards/ProviderCard';
import ServiceCard from '../../components/cards/ServiceCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { catalogAPI, customerAPI, providerAPI, reviewAPI, supportAPI } from '../../services/api';

export default function HomePage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [popularServices, setPopularServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [offers, setOffers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [wishlistIds, setWishlistIds] = useState(new Set());
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const [searchCategory, setSearchCategory] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const debouncedQuery = useDebounce(searchQuery, 250);

  useEffect(() => {
    let active = true;
    async function loadHomepage() {
      try {
        const [catRes, svcRes, provRes, offRes, revRes, faqRes] = await Promise.all([
          catalogAPI.getCategories(),
          catalogAPI.getServices({ popular: true, page_size: 8 }),
          providerAPI.listPublic({ featured: true, page_size: 6 }),
          catalogAPI.getOffers(),
          reviewAPI.list({ page_size: 3 }),
          supportAPI.getFaqs(),
        ]);
        if (!active) return;
        setCategories(catRes.data.results || catRes.data || []);
        setPopularServices(svcRes.data.results || svcRes.data || []);
        setProviders(provRes.data.results || provRes.data || []);
        setOffers(offRes.data.results || offRes.data || []);
        setReviews(revRes.data.results || revRes.data || []);
        setFaqs(faqRes.data.results || faqRes.data || []);
      } catch {
        // handled cleanly with empty states
      } finally {
        if (active) setLoading(false);
      }
    }
    loadHomepage();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'customer') return;
    customerAPI.getWishlist().then((res) => {
      const ids = new Set((res.data || []).map((w) => w.service));
      setWishlistIds(ids);
    }).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) {
      setSuggestions(null);
      return;
    }
    catalogAPI.getSuggestions(debouncedQuery).then((res) => setSuggestions(res.data)).catch(() => {});
  }, [debouncedQuery]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (searchLocation.trim()) params.set('location', searchLocation.trim());
    if (searchCategory) params.set('category', searchCategory);
    navigate(`/services?${params.toString()}`);
  };

  const handleWishlistToggle = async (serviceId) => {
    if (!user) {
      addToast('Sign in as a customer to save services to your wishlist.', 'info');
      navigate('/login');
      return;
    }
    try {
      const res = await customerAPI.toggleWishlist(serviceId);
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (res.data.wishlisted) next.add(serviceId);
        else next.delete(serviceId);
        return next;
      });
      addToast(res.data.wishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.');
    } catch {
      addToast('Unable to update wishlist.', 'error');
    }
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="nx-hero">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-lg-7">
              <span className="badge rounded-pill px-3 py-2 mb-3" style={{ backgroundColor: 'rgba(255,138,53,0.2)', color: '#FFAA66' }}>
                One Platform. Every Service. Zero Hassle.
              </span>
              <h1 className="display-5 fw-bold mb-3">
                Everything You Need, Booked in One Place.
              </h1>
              <p className="lead opacity-75 mb-4">
                Book vetted home technicians, certified auto care, bespoke event planners, milestone-tracked parcel delivery, and top beauty professionals in minutes.
              </p>

              {/* Search Bar */}
              <form onSubmit={handleSearchSubmit} className="nx-hero-search position-relative">
                <div className="row g-2 align-items-center">
                  <div className="col-md-4">
                    <div className="input-group">
                      <span className="input-group-text bg-transparent border-0">
                        <i className="bi bi-search text-muted" />
                      </span>
                      <input
                        type="text"
                        className="form-control border-0 shadow-none"
                        placeholder="Service (e.g. AC Repair, Facial)"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <div className="input-group">
                      <span className="input-group-text bg-transparent border-0">
                        <i className="bi bi-geo-alt text-muted" />
                      </span>
                      <input
                        type="text"
                        className="form-control border-0 shadow-none"
                        placeholder="City (e.g. New York)"
                        value={searchLocation}
                        onChange={(e) => setSearchLocation(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="col-md-3">
                    <select
                      className="form-select border-0 shadow-none"
                      value={searchCategory}
                      onChange={(e) => setSearchCategory(e.target.value)}
                      aria-label="Select category"
                    >
                      <option value="">All Categories</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-2 d-grid">
                    <button type="submit" className="btn nx-btn-accent">
                      Search
                    </button>
                  </div>
                </div>

                {suggestions && (suggestions.services?.length > 0 || suggestions.locations?.length > 0) && (
                  <div
                    className="position-absolute start-0 end-0 mt-2 p-2 nx-surface shadow-lg"
                    style={{ zIndex: 1050 }}
                  >
                    <div className="d-flex justify-content-between align-items-center px-2 pb-1">
                      <span className="small fw-semibold text-muted">Suggestions</span>
                      <button
                        type="button"
                        className="btn-close btn-sm"
                        aria-label="Close suggestions"
                        onClick={() => setSuggestions(null)}
                      />
                    </div>
                    <div className="d-flex flex-wrap gap-2 p-1">
                      {suggestions.services?.map((s) => (
                        <Link
                          key={s.id}
                          to={`/services/${s.slug}`}
                          className="btn btn-sm nx-btn-outline"
                        >
                          {s.name}
                        </Link>
                      ))}
                      {suggestions.locations?.map((city) => (
                        <button
                          key={city}
                          type="button"
                          className="btn btn-sm btn-light border"
                          onClick={() => {
                            setSearchLocation(city);
                            setSuggestions(null);
                          }}
                        >
                          <i className="bi bi-geo-alt me-1" />{city}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </form>

              <div className="d-flex flex-wrap gap-3 mt-4 align-items-center">
                <Link to="/services" className="btn nx-btn-accent px-4 py-2">
                  Book a Service <i className="bi bi-arrow-right ms-1" />
                </Link>
                <Link to="/delivery/track" className="btn btn-outline-light px-4 py-2">
                  <i className="bi bi-box-seam me-2" />Track Delivery
                </Link>
              </div>
            </div>

            <div className="col-lg-5 d-none d-lg-block">
              <div className="rounded-4 overflow-hidden shadow-lg border border-light border-opacity-10">
                <img
                  src="https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=1000&q=80"
                  alt="NEXORA multi-service professionals"
                  className="img-fluid w-100"
                  style={{ height: '380px', objectFit: 'cover' }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Five Category Cards */}
      <section className="py-5" id="modules">
        <div className="container">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-4 gap-2">
            <div>
              <span className="nx-badge-accent mb-2 d-inline-block">5 Core Modules</span>
              <h2 className="fw-bold mb-1">Explore Service Categories</h2>
              <p className="mb-0" style={{ color: 'var(--nx-text-muted)' }}>
                Dedicated workflows tailored to every service type.
              </p>
            </div>
            <Link to="/services" className="btn btn-sm nx-btn-outline">
              Browse Full Catalog
            </Link>
          </div>

          {loading ? (
            <LoadingSpinner text="Loading categories..." />
          ) : (
            <div className="row g-3 row-cols-1 row-cols-sm-2 row-cols-lg-5">
              {categories.map((cat) => (
                <div className="col" key={cat.id}>
                  <CategoryCard category={cat} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Popular Services */}
      <section className="py-5 nx-section-muted">
        <div className="container">
          <div className="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 className="fw-bold mb-1">Popular Services</h2>
              <p className="mb-0" style={{ color: 'var(--nx-text-muted)' }}>
                Most booked services with verified transparent pricing.
              </p>
            </div>
            <Link to="/services" className="fw-semibold text-decoration-none" style={{ color: 'var(--nx-orange)' }}>
              View all <i className="bi bi-arrow-right" />
            </Link>
          </div>
          <div className="row g-4 row-cols-1 row-cols-md-2 row-cols-lg-4">
            {popularServices.slice(0, 8).map((svc) => (
              <div className="col" key={svc.id}>
                <ServiceCard
                  service={svc}
                  onWishlistToggle={handleWishlistToggle}
                  isWishlisted={wishlistIds.has(svc.id)}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Providers */}
      <section className="py-5">
        <div className="container">
          <div className="d-flex justify-content-between align-items-end mb-4">
            <div>
              <h2 className="fw-bold mb-1">Featured Verified Providers</h2>
              <p className="mb-0" style={{ color: 'var(--nx-text-muted)' }}>
                Background-checked partners rated highly by NEXORA customers.
              </p>
            </div>
            <Link to="/register/provider" className="btn btn-sm nx-btn-outline">
              Become a Provider
            </Link>
          </div>
          <div className="row g-4 row-cols-1 row-cols-md-2 row-cols-lg-3">
            {providers.map((prov) => (
              <div className="col" key={prov.id}>
                <ProviderCard provider={prov} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-5 nx-section-muted">
        <div className="container">
          <div className="text-center mb-5">
            <h2 className="fw-bold">How NEXORA Works</h2>
            <p className="mb-0" style={{ color: 'var(--nx-text-muted)' }}>
              Four simple steps from discovery to verified completion.
            </p>
          </div>
          <div className="row g-4">
            {[
              { step: '01', icon: 'bi-grid', title: 'Select Category & Service', desc: 'Pick from Home, Vehicle, Event, Delivery, or Beauty services.' },
              { step: '02', icon: 'bi-calendar2-check', title: 'Choose Provider & Slot', desc: 'Compare verified ratings and lock an available time window.' },
              { step: '03', icon: 'bi-shield-check', title: 'Confirm & Pay Securely', desc: 'Pay online with verified confirmation or choose Cash on Service.' },
              { step: '04', icon: 'bi-award', title: 'Track & Rate Experience', desc: 'Monitor progress from your dashboard and leave verified feedback.' },
            ].map((item) => (
              <div className="col-md-6 col-lg-3" key={item.step}>
                <div className="nx-surface p-4 h-100">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="rounded-3 p-2 text-white" style={{ backgroundColor: 'var(--nx-navy)' }}>
                      <i className={`bi ${item.icon} fs-5`} />
                    </span>
                    <span className="fw-bold fs-4" style={{ color: 'var(--nx-orange)' }}>{item.step}</span>
                  </div>
                  <h6 className="fw-bold">{item.title}</h6>
                  <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose NEXORA */}
      <section className="py-5">
        <div className="container">
          <div className="row g-4 align-items-center">
            <div className="col-lg-5">
              <span className="nx-badge-accent mb-2 d-inline-block">Why NEXORA</span>
              <h2 className="fw-bold mb-3">Built for Reliability, Security &amp; Speed</h2>
              <p style={{ color: 'var(--nx-text-muted)' }}>
                Every booking is protected by atomic slot reservation to prevent double-bookings, transparent server-validated pricing, and verified specialist onboarding.
              </p>
            </div>
            <div className="col-lg-7">
              <div className="row g-3">
                {[
                  { icon: 'bi-patch-check', title: 'Admin-Vetted Providers', desc: 'Only document-verified providers appear for public bookings.' },
                  { icon: 'bi-lock', title: 'Zero Double Bookings', desc: 'Database row locking guarantees exclusive time slot allocation.' },
                  { icon: 'bi-receipt', title: 'Instant Digital Invoices', desc: 'Downloadable booking receipts and tax-itemized invoices.' },
                  { icon: 'bi-headset', title: 'Dedicated Ticket Support', desc: 'Trackable support resolution tied directly to your bookings.' },
                ].map((f) => (
                  <div className="col-sm-6" key={f.title}>
                    <div className="nx-surface p-3 h-100 d-flex gap-3">
                      <i className={`bi ${f.icon} fs-4`} style={{ color: 'var(--nx-orange)' }} />
                      <div>
                        <h6 className="fw-bold mb-1">{f.title}</h6>
                        <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>{f.desc}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Offers & Discounts */}
      {offers.length > 0 && (
        <section className="py-5 nx-section-muted">
          <div className="container">
            <h2 className="fw-bold mb-4">Exclusive Offers &amp; Promo Codes</h2>
            <div className="row g-4">
              {offers.map((offer) => (
                <div className="col-md-4" key={offer.id}>
                  <div className="nx-surface p-4 h-100 d-flex flex-column justify-content-between border-start border-4" style={{ borderLeftColor: 'var(--nx-orange) !important' }}>
                    <div>
                      <span className="nx-badge-accent mb-2 d-inline-block">{offer.badge_text}</span>
                      <h5 className="fw-bold mt-1">{offer.title}</h5>
                      <p className="small" style={{ color: 'var(--nx-text-muted)' }}>{offer.subtitle}</p>
                    </div>
                    <div className="d-flex justify-content-between align-items-center pt-3 border-top" style={{ borderColor: 'var(--nx-border)' }}>
                      <code className="px-2 py-1 rounded bg-light text-dark fw-bold border">
                        {offer.coupon_code || offer.discount_label}
                      </code>
                      <Link to="/services" className="btn btn-sm nx-btn-primary">
                        Redeem Now
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Customer Testimonials */}
      {reviews.length > 0 && (
        <section className="py-5">
          <div className="container">
            <h2 className="fw-bold mb-4">Verified Customer Testimonials</h2>
            <div className="row g-4">
              {reviews.map((rev) => (
                <div className="col-md-4" key={rev.id}>
                  <div className="nx-surface p-4 h-100">
                    <div className="text-warning mb-2">
                      {'★'.repeat(rev.rating)}
                      <span className="ms-2 small fw-semibold" style={{ color: 'var(--nx-text-muted)' }}>
                        {rev.service_name}
                      </span>
                    </div>
                    <h6 className="fw-bold">{rev.title || 'Verified Service Review'}</h6>
                    <p className="small mb-3" style={{ color: 'var(--nx-text-muted)' }}>
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <div className="small fw-semibold">
                      {rev.customer_name} &middot; <span className="text-success">Verified Booking</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ Accordion */}
      <section className="py-5 nx-section-muted">
        <div className="container">
          <div className="row g-4">
            <div className="col-lg-5">
              <h2 className="fw-bold mb-2">Frequently Asked Questions</h2>
              <p className="mb-3" style={{ color: 'var(--nx-text-muted)' }}>
                Clear answers about provider verification, cancellations, delivery tracking, and payments.
              </p>
              <Link to="/support" className="btn nx-btn-primary">
                Visit Support Center
              </Link>
            </div>
            <div className="col-lg-7">
              <div className="accordion" id="homeFaqAccordion">
                {faqs.slice(0, 5).map((faq, idx) => (
                  <div className="accordion-item mb-2 border rounded-3 overflow-hidden" key={faq.id}>
                    <h2 className="accordion-header">
                      <button
                        className={`accordion-button fw-semibold ${idx !== 0 ? 'collapsed' : ''}`}
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target={`#faqCollapse${faq.id}`}
                      >
                        {faq.question}
                      </button>
                    </h2>
                    <div
                      id={`faqCollapse${faq.id}`}
                      className={`accordion-collapse collapse ${idx === 0 ? 'show' : ''}`}
                      data-bs-parent="#homeFaqAccordion"
                    >
                      <div className="accordion-body small" style={{ color: 'var(--nx-text-muted)' }}>
                        {faq.answer}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-5">
        <div className="container">
          <div className="nx-surface p-4 p-md-5 d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-4">
            <div>
              <h3 className="fw-bold mb-1">Need Help Planning a Booking or Enterprise Dispatch?</h3>
              <p className="mb-0" style={{ color: 'var(--nx-text-muted)' }}>
                Reach our concierge desk at concierge@nexora.com or open a tracked support ticket anytime.
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/support" className="btn nx-btn-accent">
                Open Support Ticket
              </Link>
              <Link to="/register/provider" className="btn nx-btn-outline">
                Partner With NEXORA
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
