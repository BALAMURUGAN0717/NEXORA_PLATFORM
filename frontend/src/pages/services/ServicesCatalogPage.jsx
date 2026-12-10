import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ServiceCard from '../../components/cards/ServiceCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { catalogAPI, customerAPI } from '../../services/api';

export default function ServicesCatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [count, setCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [wishlistIds, setWishlistIds] = useState(new Set());

  const [filters, setFilters] = useState({
    q: searchParams.get('q') || '',
    category: searchParams.get('category') || '',
    location: searchParams.get('location') || '',
    min_price: searchParams.get('min_price') || '',
    max_price: searchParams.get('max_price') || '',
    min_rating: searchParams.get('min_rating') || '',
    date: searchParams.get('date') || '',
    provider: searchParams.get('provider') || '',
    sort: searchParams.get('sort') || 'popular',
    page: Number(searchParams.get('page') || 1),
  });

  useEffect(() => {
    catalogAPI.getCategories().then((res) => {
      setCategories(res.data.results || res.data || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'customer') return;
    customerAPI.getWishlist().then((res) => {
      setWishlistIds(new Set((res.data || []).map((w) => w.service)));
    }).catch(() => {});
  }, [user]);

  const fetchServices = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    const params = { page_size: 12 };
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) params[k] = v;
    });

    try {
      const res = await catalogAPI.getServices(params);
      const list = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      setServices(list);
      setCount(typeof res.data?.count === 'number' ? res.data.count : list.length);
      setTotalPages(res.data?.total_pages || 1);
    } catch {
      setServices([]);
      setCount(0);
      setFetchError('Unable to connect to the NEXORA backend API. Ensure the Django server is running on port 8000.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const updateFilter = (key, value) => {
    const next = { ...filters, [key]: value, page: key === 'page' ? value : 1 };
    setFilters(next);
    const sp = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v && !(k === 'page' && v === 1)) sp.set(k, String(v));
    });
    setSearchParams(sp);
  };

  const resetFilters = () => {
    const cleared = {
      q: '',
      category: '',
      location: '',
      min_price: '',
      max_price: '',
      min_rating: '',
      date: '',
      provider: '',
      sort: 'popular',
      page: 1,
    };
    setFilters(cleared);
    setSearchParams({});
  };

  const handleWishlistToggle = async (serviceId) => {
    if (!user) {
      addToast('Please sign in as a customer to save services.', 'info');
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
      addToast('Failed to update wishlist.', 'error');
    }
  };

  return (
    <div className="container py-4 py-lg-5">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 gap-2">
        <div>
          <h1 className="h2 fw-bold mb-1">Explore NEXORA Services</h1>
          <p className="mb-0 small" style={{ color: 'var(--nx-text-muted)' }}>
            {fetchError
              ? 'Backend connection unavailable.'
              : `Showing ${count} service${count === 1 ? '' : 's'} matching your filters.`}
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          <label className="small fw-semibold text-nowrap" htmlFor="sortSelect">Sort by:</label>
          <select
            id="sortSelect"
            className="form-select form-select-sm"
            value={filters.sort}
            onChange={(e) => updateFilter('sort', e.target.value)}
          >
            <option value="popular">Most Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Latest Services</option>
          </select>
        </div>
      </div>

      <div className="row g-4">
        {/* Filter Sidebar */}
        <div className="col-lg-3">
          <div className="nx-surface p-3">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold mb-0">Filters</h6>
              <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none" onClick={resetFilters}>
                Reset
              </button>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Search Service Name</label>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="AC, Detailing, Bridal..."
                value={filters.q}
                onChange={(e) => updateFilter('q', e.target.value)}
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Category</label>
              <select
                className="form-select form-select-sm"
                value={filters.category}
                onChange={(e) => updateFilter('category', e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">City / Service Area</label>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="New York, Austin..."
                value={filters.location}
                onChange={(e) => updateFilter('location', e.target.value)}
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Available Date</label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={filters.date}
                onChange={(e) => updateFilter('date', e.target.value)}
              />
            </div>

            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label small fw-semibold">Min ($)</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  value={filters.min_price}
                  onChange={(e) => updateFilter('min_price', e.target.value)}
                />
              </div>
              <div className="col-6">
                <label className="form-label small fw-semibold">Max ($)</label>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  value={filters.max_price}
                  onChange={(e) => updateFilter('max_price', e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="form-label small fw-semibold">Minimum Rating</label>
              <select
                className="form-select form-select-sm"
                value={filters.min_rating}
                onChange={(e) => updateFilter('min_rating', e.target.value)}
              >
                <option value="">Any Rating</option>
                <option value="4.5">4.5★ &amp; up</option>
                <option value="4.0">4.0★ &amp; up</option>
              </select>
            </div>
          </div>
        </div>

        {/* Service Results Grid */}
        <div className="col-lg-9">
          {loading ? (
            <LoadingSpinner text="Fetching services..." />
          ) : fetchError ? (
            <div className="nx-surface p-5 text-center border-danger">
              <i className="bi bi-wifi-off fs-1 text-danger d-block mb-2" />
              <h5>Backend Connection Error</h5>
              <p className="small mb-3" style={{ color: 'var(--nx-text-muted)' }}>
                {fetchError}
              </p>
              <button type="button" className="btn nx-btn-primary btn-sm" onClick={fetchServices}>
                <i className="bi bi-arrow-clockwise me-1" /> Retry Connection
              </button>
            </div>
          ) : services.length === 0 ? (
            <div className="nx-surface p-5 text-center">
              <i className="bi bi-search fs-1 text-muted d-block mb-2" />
              <h5>No matching services found</h5>
              <p className="small" style={{ color: 'var(--nx-text-muted)' }}>
                Try widening your location, date, rating, or price range filters.
              </p>
              <button type="button" className="btn nx-btn-primary btn-sm" onClick={resetFilters}>
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="row g-4 row-cols-1 row-cols-md-2 row-cols-xl-3">
                {services.map((svc) => (
                  <div className="col" key={svc.id}>
                    <ServiceCard
                      service={svc}
                      onWishlistToggle={handleWishlistToggle}
                      isWishlisted={wishlistIds.has(svc.id)}
                    />
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <nav className="mt-4 d-flex justify-content-center" aria-label="Service pagination">
                  <ul className="pagination pagination-sm flex-wrap">
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pg) => (
                      <li className={`page-item ${pg === filters.page ? 'active' : ''}`} key={pg}>
                        <button
                          type="button"
                          className="page-link"
                          onClick={() => updateFilter('page', pg)}
                        >
                          {pg}
                        </button>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
