import React from 'react';
import Navbar from '../components/navbar/Navbar';

export default function DashboardLayout({ title, tabs, activeTab, onTabChange, children }) {
  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar />
      <div className="nx-dashboard-shell">
        <aside className="nx-sidebar">
          <div className="px-2 mb-3">
            <span className="small text-uppercase fw-bold" style={{ color: 'var(--nx-text-muted)', fontSize: '0.72rem' }}>
              {title}
            </span>
          </div>
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`nx-sidebar-link ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => onTabChange(tab.key)}
            >
              <i className={`bi ${tab.icon}`} />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="badge rounded-pill bg-danger ms-auto">{tab.badge}</span>
              )}
            </button>
          ))}
        </aside>

        <main className="nx-dashboard-main">
          {/* Mobile Tab Bar */}
          <div className="d-lg-none mb-3 overflow-auto pb-1">
            <div className="d-flex gap-2">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onTabChange(tab.key)}
                  className={`btn btn-sm text-nowrap ${activeTab === tab.key ? 'nx-btn-primary' : 'nx-btn-outline'}`}
                >
                  <i className={`bi ${tab.icon} me-1`} />
                  {tab.label}
                  {tab.badge > 0 && <span className="badge bg-danger ms-1">{tab.badge}</span>}
                </button>
              ))}
            </div>
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
