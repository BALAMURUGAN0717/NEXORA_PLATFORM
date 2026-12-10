import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ProviderCard from '../../components/cards/ProviderCard';
import ServiceCard from '../../components/cards/ServiceCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { catalogAPI, providerAPI } from '../../services/api';

const MODULE_META = {
  home: {
    badge: 'Home Engineering & Care',
    highlights: ['Background-checked technicians', '30-day workmanship warranty', 'Flexible time-slot scheduling'],
    ctaText: 'Schedule a Home Specialist',
  },
  vehicle: {
    badge: 'Automotive & EV Care',
    highlights: ['Bike, Car, SUV & EV support', 'Live service stage progress tracking', 'Certified garages & detailing bays'],
    ctaText: 'Book Vehicle Appointment',
  },
  event: {
    badge: 'Bespoke Events & Celebrations',
    highlights: ['Custom guest count & budget inquiries', 'Venue & stage design specialists', 'Dedicated event coordinator'],
    ctaText: 'Submit Event Inquiry',
  },
  delivery: {
    badge: 'Urban Courier & Dispatch',
    highlights: ['Weight-based instant rate quote', 'Unique tracking ID (NXD-*)', 'Backend-simulated milestone timeline'],
    ctaText: 'Create Delivery Shipment',
  },
  beauty: {
    badge: 'Salon, Spa & Bridal Studio',
    highlights: ['Curated salons & master stylists', 'Combo salon packages & savings', 'Verified client ratings'],
    ctaText: 'Reserve Beauty Session',
  },
};

export default function CategoryModulePage() {
  const { slug } = useParams();
  const [category, setCategory] = useState(null);
  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      catalogAPI.getCategory(slug),
      catalogAPI.getServices({ category: slug, page_size: 24 }),
      providerAPI.listPublic({ category: slug }),
    ])
      .then(([catRes, svcRes, provRes]) => {
        if (!active) return;
        setCategory(catRes.data);
        setServices(svcRes.data.results || []);
        setProviders(provRes.data.results || []);
      })
      .catch(() => {
        if (active) setCategory(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) return <LoadingSpinner text="Loading service module..." />;
  if (!category) {
    return (
      <div className="container py-5 text-center">
        <h3>Category not found</h3>
        <Link to="/services" className="btn nx-btn-primary mt-2">Browse All Services</Link>
      </div>
    );
  }

  const meta = MODULE_META[category.module_type] || MODULE_META.home;

  return (
    <div>
      {/* Module Visual Identity Banner */}
      <section
        className="py-5 text-white"
        style={{
          backgroundColor: 'var(--nx-navy)',
          borderBottom: `4px solid ${category.accent_color || '#FF8A35'}`,
        }}
      >
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-lg-7">
              <span
                className="badge rounded-pill px-3 py-2 mb-3"
                style={{ backgroundColor: category.accent_color, color: '#FFFFFF' }}
              >
                <i className={`bi ${category.icon} me-2`} />
                {meta.badge}
              </span>
              <h1 className="display-6 fw-bold text-white mb-2">{category.name}</h1>
              <p className="lead opacity-75 mb-4">{category.description}</p>
              <div className="d-flex flex-wrap gap-3 mb-4">
                {meta.highlights.map((h) => (
                  <span key={h} className="small text-light">
                    <i className="bi bi-check-circle-fill me-1 text-warning" />
                    {h}
                  </span>
                ))}
              </div>
              <div className="d-flex flex-wrap gap-2">
                {services[0] && (
                  <Link to={`/book/${services[0].slug}`} className="btn nx-btn-accent">
                    {meta.ctaText}
                  </Link>
                )}
                {category.module_type === 'delivery' && (
                  <Link to="/delivery/track" className="btn btn-outline-light">
                    Track Existing Parcel
                  </Link>
                )}
              </div>
            </div>
            <div className="col-lg-5">
              <img
                src={category.image_url}
                alt={category.name}
                className="img-fluid rounded-4 shadow"
                style={{ height: '270px', width: '100%', objectFit: 'cover' }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Module Services */}
      <section className="py-5">
        <div className="container">
          <h3 className="fw-bold mb-4">Available {category.name}</h3>
          <div className="row g-4 row-cols-1 row-cols-md-2 row-cols-lg-3 row-cols-xl-4">
            {services.map((svc) => (
              <div className="col" key={svc.id}>
                <ServiceCard service={svc} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verified Module Providers */}
      {providers.length > 0 && (
        <section className="py-5 nx-section-muted">
          <div className="container">
            <h3 className="fw-bold mb-4">Verified {category.name} Specialists</h3>
            <div className="row g-4 row-cols-1 row-cols-md-2 row-cols-lg-3">
              {providers.map((p) => (
                <div className="col" key={p.id}>
                  <ProviderCard provider={p} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
