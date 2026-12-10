import React, { Suspense, lazy } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import NexoraLogo from '../../assets/logos/NexoraLogo';
import { useAuth } from '../../context/AuthContext';

const HeroCharacterCanvas = lazy(() => import('../../components/intro/HeroCharacterCanvas'));

const FLOATING_BADGES = [
  {
    icon: 'bi-house-gear',
    label: 'Home Services',
    slug: 'home-services',
    posClass: 'nx-orbit-pos-1',
    delay: '0s',
  },
  {
    icon: 'bi-car-front',
    label: 'Vehicle Services',
    slug: 'vehicle-services',
    posClass: 'nx-orbit-pos-2',
    delay: '0.8s',
  },
  {
    icon: 'bi-stars',
    label: 'Event Services',
    slug: 'event-services',
    posClass: 'nx-orbit-pos-3',
    delay: '1.5s',
  },
  {
    icon: 'bi-box-seam',
    label: 'Delivery Services',
    slug: 'delivery-services',
    posClass: 'nx-orbit-pos-4',
    delay: '2.1s',
  },
  {
    icon: 'bi-gem',
    label: 'Beauty Services',
    slug: 'beauty-services',
    posClass: 'nx-orbit-pos-5',
    delay: '2.8s',
  },
];

export default function IntroPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleEnterNexora = () => {
    navigate(user ? '/home' : '/login');
  };

  return (
    <section className="nx-intro-wrapper" aria-label="NEXORA Introduction">
      <div className="nx-intro-grid-bg" aria-hidden="true" />
      <div className="nx-glow-orb" style={{ top: '-90px', right: '8%' }} aria-hidden="true" />
      <div className="nx-glow-orb" style={{ bottom: '-120px', left: '-70px', opacity: 0.45 }} aria-hidden="true" />

      <div className="container position-relative pt-2 pt-lg-3 pb-3 pb-lg-4" style={{ maxWidth: '1240px' }}>
        <div className="row align-items-center g-4 g-lg-5">
          {/* Left Column: Brand, Tagline, Headline, Description & Primary CTAs */}
          <div className="col-lg-6 nx-fade-up">
            <div className="nx-logo-animate d-flex flex-wrap align-items-center gap-2 gap-sm-3 mb-4">
              <NexoraLogo light size={38} />
              <span className="nx-intro-tagline">
                One Platform. Every Service. Zero Hassle.
              </span>
            </div>

            <h1 className="nx-intro-headline text-white mb-3">
              Everything You Need,{' '}
              <span className="d-inline-block" style={{ color: '#FF8A32' }}>
                One Platform.
              </span>
            </h1>

            <p className="nx-intro-lead mb-4">
              NEXORA unifies home maintenance, automotive care, bespoke event orchestration,
              milestone-tracked parcel delivery, and luxury beauty bookings into a single
              verified marketplace built for speed, transparency, and trust.
            </p>

            <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-3 mb-4">
              <button
                type="button"
                onClick={handleEnterNexora}
                className="btn nx-intro-cta-primary"
              >
                <i className="bi bi-box-arrow-in-right" />
                <span>Enter NEXORA</span>
              </button>
              <Link
                to="/how-it-works"
                className="btn nx-intro-cta-secondary text-decoration-none"
              >
                <i className="bi bi-compass" />
                <span>Discover How It Works</span>
              </Link>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-3 gap-md-4 small" style={{ color: 'rgba(226, 232, 240, 0.85)' }}>
              <span>
                <i className="bi bi-patch-check-fill me-1" style={{ color: '#FF8A32' }} />
                Admin-Verified Providers
              </span>
              <span>
                <i className="bi bi-shield-lock-fill me-1" style={{ color: '#FF8A32' }} />
                Atomic Slot Locking
              </span>
              <Link to="/home" className="text-decoration-none fw-semibold" style={{ color: '#FFB070' }}>
                Preview Marketplace <i className="bi bi-arrow-right ms-1" />
              </Link>
            </div>
          </div>

          {/* Right Column: Animated 3D Service Specialist Character + Floating Service Badges */}
          <div className="col-lg-6">
            <div className="nx-character-stage">
              <div className="nx-character-aura" aria-hidden="true" />

              <Suspense
                fallback={
                  <div className="nx-3d-fallback text-center p-4">
                    <div className="spinner-border" style={{ color: '#FF8A32' }} role="status" />
                    <div className="small text-light opacity-75 mt-2">Initializing 3D Specialist...</div>
                  </div>
                }
              >
                <HeroCharacterCanvas />
              </Suspense>

              {/* Floating Glassmorphism Service Category Badges */}
              <div className="nx-orbit-badges">
                {FLOATING_BADGES.map((badge) => (
                  <Link
                    key={badge.slug}
                    to={`/category/${badge.slug}`}
                    className={`nx-orbit-pill ${badge.posClass} text-decoration-none`}
                    style={{ animationDelay: badge.delay }}
                  >
                    <span className="nx-orbit-icon">
                      <i className={`bi ${badge.icon}`} />
                    </span>
                    <span className="nx-orbit-label">{badge.label}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
