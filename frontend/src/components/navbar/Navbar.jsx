import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import NexoraLogo from '../../assets/logos/NexoraLogo';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export default function Navbar() {
  const { user, unreadCount, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin/dashboard'
      : user?.role === 'provider'
        ? '/provider/dashboard'
        : '/customer/dashboard';

  return (
    <nav className="navbar navbar-expand-lg nx-navbar py-2">
      <div className="container">
        <Link className="navbar-brand" to="/" aria-label="NEXORA Introduction">
          <NexoraLogo light={theme === 'dark'} />
        </Link>

        <div className="d-flex align-items-center gap-2 d-lg-none">
          <button
            type="button"
            className="btn btn-sm nx-btn-outline"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon'}`} />
          </button>
          <button
            className="navbar-toggler border-0"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#nexoraMainNav"
            aria-controls="nexoraMainNav"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <i className="bi bi-list fs-3" style={{ color: 'var(--nx-text)' }} />
          </button>
        </div>

        <div className="collapse navbar-collapse nx-navbar-collapse" id="nexoraMainNav">
          <ul className="navbar-nav mx-auto mb-2 mb-lg-0 gap-lg-1">
            <li className="nav-item">
              <NavLink className="nav-link fw-medium" to="/home">
                Home
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link fw-medium" to="/services">
                Explore Services
              </NavLink>
            </li>
            <li className="nav-item dropdown">
              <a
                className="nav-link dropdown-toggle fw-medium"
                href="#modules"
                role="button"
                data-bs-toggle="dropdown"
                aria-expanded="false"
              >
                Categories
              </a>
              <ul className="dropdown-menu shadow-sm border">
                <li><Link className="dropdown-item" to="/category/home-services"><i className="bi bi-house-gear me-2" />Home Services</Link></li>
                <li><Link className="dropdown-item" to="/category/vehicle-services"><i className="bi bi-car-front me-2" />Vehicle Services</Link></li>
                <li><Link className="dropdown-item" to="/category/event-services"><i className="bi bi-stars me-2" />Event Services</Link></li>
                <li><Link className="dropdown-item" to="/category/delivery-services"><i className="bi bi-box-seam me-2" />Delivery Services</Link></li>
                <li><Link className="dropdown-item" to="/category/beauty-services"><i className="bi bi-gem me-2" />Beauty Services</Link></li>
              </ul>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link fw-medium" to="/how-it-works">
                How It Works
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link fw-medium" to="/delivery/track">
                Track Delivery
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className="nav-link fw-medium" to="/support">
                Support
              </NavLink>
            </li>
          </ul>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-sm nx-btn-outline d-none d-lg-inline-flex align-items-center"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle light or dark theme"
            >
              <i className={`bi ${theme === 'dark' ? 'bi-sun' : 'bi-moon'}`} />
            </button>

            {user ? (
              <>
                <Link
                  to={dashboardPath}
                  className="btn btn-sm nx-btn-outline position-relative d-inline-flex align-items-center gap-1"
                >
                  <i className="bi bi-speedometer2" />
                  <span>Dashboard</span>
                  {unreadCount > 0 && (
                    <span className="badge rounded-pill bg-danger ms-1">{unreadCount}</span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-sm nx-btn-primary"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-sm nx-btn-outline">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-sm nx-btn-accent">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
