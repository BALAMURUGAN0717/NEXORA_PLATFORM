import React from 'react';
import { Link } from 'react-router-dom';

export default function CategoryCard({ category }) {
  return (
    <Link to={`/category/${category.slug}`} className="text-decoration-none d-block h-100">
      <div className="nx-card h-100 d-flex flex-column">
        <div className="position-relative">
          <img
            src={category.image_url}
            alt={category.name}
            className="nx-card-img"
            style={{ height: '155px' }}
            loading="lazy"
          />
          <span
            className="position-absolute bottom-0 start-0 m-2 rounded-3 d-inline-flex align-items-center justify-content-center shadow-sm"
            style={{
              width: '38px',
              height: '38px',
              backgroundColor: category.accent_color || '#FF8A35',
              color: '#FFFFFF',
            }}
          >
            <i className={`bi ${category.icon} fs-5`} />
          </span>
        </div>
        <div className="p-3 d-flex flex-column flex-grow-1">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <h6 className="fw-bold mb-0">{category.name}</h6>
            <span className="nx-badge-accent">{category.service_count || 0} services</span>
          </div>
          <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
            {category.tagline}
          </p>
        </div>
      </div>
    </Link>
  );
}
