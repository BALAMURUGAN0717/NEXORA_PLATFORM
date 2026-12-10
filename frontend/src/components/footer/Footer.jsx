import React from 'react';
import { Link } from 'react-router-dom';
import NexoraLogo from '../../assets/logos/NexoraLogo';

export default function Footer() {
  return (
    <footer className="nx-footer pt-5 pb-4 mt-auto">
      <div className="container">
        <div className="row g-4 pb-4 border-bottom border-secondary border-opacity-25">
          <div className="col-lg-4">
            <NexoraLogo light size={34} />
            <p className="mt-3 mb-2 small text-light opacity-75">
              One Platform. Every Service. Zero Hassle.
            </p>
            <p className="small text-light opacity-50 mb-0">
              Verified home engineers, certified vehicle care, curated event planners, milestone-tracked parcel delivery, and luxury beauty professionals.
            </p>
          </div>
          <div className="col-6 col-lg-2">
            <h6 className="text-white fw-semibold mb-3">Modules</h6>
            <ul className="list-unstyled d-grid gap-2 small">
              <li><Link to="/category/home-services">Home Services</Link></li>
              <li><Link to="/category/vehicle-services">Vehicle Services</Link></li>
              <li><Link to="/category/event-services">Event Services</Link></li>
              <li><Link to="/category/delivery-services">Delivery Services</Link></li>
              <li><Link to="/category/beauty-services">Beauty Services</Link></li>
            </ul>
          </div>
          <div className="col-6 col-lg-3">
            <h6 className="text-white fw-semibold mb-3">Platform</h6>
            <ul className="list-unstyled d-grid gap-2 small">
              <li><Link to="/">Introduction</Link></li>
              <li><Link to="/home">Marketplace Home</Link></li>
              <li><Link to="/how-it-works">How NEXORA Works</Link></li>
              <li><Link to="/services">Browse All Services</Link></li>
              <li><Link to="/delivery/track">Track a Shipment</Link></li>
              <li><Link to="/register/provider">Become a Provider</Link></li>
              <li><Link to="/support">Help &amp; Support Center</Link></li>
            </ul>
          </div>
          <div className="col-lg-3">
            <h6 className="text-white fw-semibold mb-3">Contact NEXORA</h6>
            <ul className="list-unstyled d-grid gap-2 small text-light opacity-75">
              <li><i className="bi bi-envelope me-2 text-warning" />concierge@nexora.com</li>
              <li><i className="bi bi-telephone me-2 text-warning" />+1 (800) 555-NEXORA</li>
              <li><i className="bi bi-geo-alt me-2 text-warning" />420 Lexington Ave, New York, NY</li>
            </ul>
          </div>
        </div>
        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center pt-3 small text-light opacity-50">
          <span>&copy; {new Date().getFullYear()} NEXORA Technologies Inc. All rights reserved.</span>
          <span>Secure Multi-Service Booking Platform</span>
        </div>
      </div>
    </footer>
  );
}
