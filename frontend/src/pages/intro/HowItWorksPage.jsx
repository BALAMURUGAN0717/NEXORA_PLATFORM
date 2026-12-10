import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { catalogAPI } from '../../services/api';

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: 'bi-compass',
    title: 'Discover & Filter Services',
    text: 'Browse across 5 core verticals with live search, city matching, date availability, price ranges, and ratings.',
  },
  {
    step: '02',
    icon: 'bi-calendar2-check',
    title: 'Pick Verified Provider & Time Slot',
    text: 'Choose an admin-verified provider and lock an open time window. Database row-level locking prevents double bookings.',
  },
  {
    step: '03',
    icon: 'bi-credit-card-2-front',
    title: 'Pay Safely or Choose Cash',
    text: 'Use Cash on Service, Cash on Delivery, or Online Payment verified server-side (or test simulation mode when offline).',
  },
  {
    step: '04',
    icon: 'bi-box-seam',
    title: 'Track Milestones & Rate Service',
    text: 'Follow provider status transitions or NXD delivery milestones, download itemized invoices, and leave verified reviews.',
  },
];

const PLATFORM_PILLARS = [
  {
    num: '1',
    icon: 'bi-layers',
    title: 'What is NEXORA?',
    body: 'NEXORA is a full-stack multi-service booking and management platform connecting customers, verified service providers, and operations administrators in one unified React + Django REST + MySQL architecture.',
  },
  {
    num: '2',
    icon: 'bi-search',
    title: 'How Customers Discover Services',
    body: 'Customers search by keyword, filter by category, city, available date, price range, and minimum rating, and sort by popularity, rating, price, or newest listings with real database pagination.',
  },
  {
    num: '3',
    icon: 'bi-journal-check',
    title: 'How Customers Book Services',
    body: 'Inside the booking flow, customers pick a package, verified provider, date, and open time slot, enter category-specific specs (vehicle reg, event venue/guests, or delivery addresses), apply promo coupons, and confirm atomically.',
  },
  {
    num: '4',
    icon: 'bi-briefcase',
    title: 'How Providers Manage Bookings',
    body: 'Verified providers configure custom pricing, publish availability slots, accept or reject incoming booking requests, mark jobs In Progress and Completed, and track gross vs. net earnings after commission.',
  },
  {
    num: '5',
    icon: 'bi-shield-check',
    title: 'How Payments Work',
    body: 'NEXORA supports Cash on Service, Cash on Delivery, and Online Payments. Online transactions require server-side HMAC verification—and when gateway credentials are absent, clearly run in labeled Simulation / Test Mode without storing card numbers.',
  },
  {
    num: '6',
    icon: 'bi-truck',
    title: 'How Delivery Tracking Works',
    body: 'Each parcel order generates a unique NXD-* tracking ID. Dispatchers and admins advance 7 backend-simulated milestones (Order Confirmed through Delivered)—providing transparent status history without false live GPS claims.',
  },
  {
    num: '7',
    icon: 'bi-star-half',
    title: 'How Customers Submit Reviews',
    body: 'Only customers with Completed bookings can submit verified star ratings and feedback. Submitting a review recalculates provider and service ratings automatically, and providers can publish replies.',
  },
  {
    num: '8',
    icon: 'bi-sliders',
    title: 'How Administrators Manage the Platform',
    body: 'Admins access a dedicated console with real database analytics (revenue, monthly trends, category demand), verify or suspend providers, manage categories/services/coupons/refunds, moderate reviews, and resolve support tickets.',
  },
];

export default function HowItWorksPage() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    catalogAPI.getCategories()
      .then((res) => setCategories(res.data.results || res.data || []))
      .catch(() => {});
  }, []);

  return (
    <div>
      {/* Top Banner */}
      <section className="nx-hero">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-lg-8">
              <span className="nx-badge-accent mb-2 d-inline-block">Platform Architecture &amp; Guide</span>
              <h1 className="display-5 fw-bold text-white mb-3">How NEXORA Works</h1>
              <p className="lead opacity-75 mb-4">
                Understand the complete end-to-end journey across customers, verified service providers, delivery milestones, secure payments, and platform administration.
              </p>
              <div className="d-flex flex-wrap gap-2">
                <Link to="/services" className="btn nx-btn-accent">
                  <i className="bi bi-grid" /> Explore Services
                </Link>
                <Link to="/register" className="btn btn-outline-light">
                  <i className="bi bi-person-plus" /> Get Started
                </Link>
                <Link to="/" className="btn btn-outline-light">
                  <i className="bi bi-arrow-left" /> Back to Introduction
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Step-by-Step Animated Timeline */}
      <section className="py-5 nx-section-muted">
        <div className="container">
          <div className="text-center mb-5">
            <h2 className="fw-bold">End-to-End Booking Timeline</h2>
            <p className="mb-0" style={{ color: 'var(--nx-text-muted)' }}>
              From service discovery to verified completion in four clear stages.
            </p>
          </div>
          <div className="row g-4">
            {WORKFLOW_STEPS.map((item, idx) => (
              <div className="col-md-6 col-lg-3 nx-fade-up" style={{ animationDelay: `${idx * 90}ms` }} key={item.step}>
                <div className="nx-surface p-4 h-100 d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="rounded-3 p-2 text-white" style={{ backgroundColor: 'var(--nx-navy)' }}>
                      <i className={`bi ${item.icon} fs-5`} />
                    </span>
                    <span className="fw-bold fs-4" style={{ color: 'var(--nx-orange)' }}>{item.step}</span>
                  </div>
                  <h6 className="fw-bold">{item.title}</h6>
                  <p className="small mb-0 flex-grow-1" style={{ color: 'var(--nx-text-muted)' }}>
                    {item.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Service Categories Overview */}
      <section className="py-5">
        <div className="container">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-4 gap-2">
            <div>
              <h2 className="fw-bold mb-1">Available Service Categories</h2>
              <p className="mb-0 small" style={{ color: 'var(--nx-text-muted)' }}>
                Five specialized modules loaded directly from our backend catalog.
              </p>
            </div>
            <Link to="/services" className="btn btn-sm nx-btn-primary">Browse Catalog</Link>
          </div>
          <div className="row g-3 row-cols-1 row-cols-sm-2 row-cols-lg-5">
            {categories.map((cat) => (
              <div className="col" key={cat.id}>
                <Link to={`/category/${cat.slug}`} className="text-decoration-none d-block h-100">
                  <div className="nx-card p-3 h-100">
                    <div
                      className="rounded-3 d-inline-flex align-items-center justify-content-center mb-2 text-white"
                      style={{ width: '40px', height: '40px', backgroundColor: cat.accent_color || '#FF8A32' }}
                    >
                      <i className={`bi ${cat.icon}`} />
                    </div>
                    <h6 className="fw-bold mb-1">{cat.name}</h6>
                    <p className="small mb-2" style={{ color: 'var(--nx-text-muted)' }}>{cat.tagline}</p>
                    <span className="nx-badge-accent">{cat.service_count || 0} services</span>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Complete 9-Part Platform Breakdown */}
      <section className="py-5 nx-section-muted">
        <div className="container">
          <h2 className="fw-bold mb-4">Complete System Guide</h2>
          <div className="row g-4">
            {PLATFORM_PILLARS.map((p) => (
              <div className="col-md-6" key={p.num}>
                <div className="nx-surface p-4 h-100 d-flex gap-3">
                  <div
                    className="rounded-3 d-flex align-items-center justify-content-center flex-shrink-0 text-white"
                    style={{ width: '44px', height: '44px', backgroundColor: 'var(--nx-navy)' }}
                  >
                    <i className={`bi ${p.icon} fs-5`} />
                  </div>
                  <div>
                    <h6 className="fw-bold mb-1">{p.title}</h6>
                    <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>{p.body}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="nx-surface p-4 mt-5 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
            <div>
              <h5 className="fw-bold mb-1">Ready to experience NEXORA?</h5>
              <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
                Explore verified services or create your customer or provider account in seconds.
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Link to="/services" className="btn nx-btn-accent">Explore Services</Link>
              <Link to="/register" className="btn nx-btn-primary">Get Started</Link>
              <Link to="/" className="btn nx-btn-outline">Back to Introduction</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
