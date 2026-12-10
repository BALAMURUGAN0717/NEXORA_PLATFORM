import React, { useEffect, useState } from 'react';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import { useToast } from '../../context/ToastContext';
import DashboardLayout from '../../layouts/DashboardLayout';
import {
  bookingAPI,
  catalogAPI,
  customerAPI,
  dashboardAPI,
  deliveryAPI,
  notificationAPI,
  paymentAPI,
  providerAPI,
  reviewAPI,
  supportAPI,
} from '../../services/api';
import { extractErrorMessage, formatCurrency, formatDate } from '../../utils/formatters';

export default function AdminDashboard() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('analytics');
  const [loading, setLoading] = useState(true);

  const [analytics, setAnalytics] = useState(null);
  const [providers, setProviders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [offers, setOffers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  // Creation forms
  const [editingServiceSlug, setEditingServiceSlug] = useState(null);
  const [newService, setNewService] = useState({
    category: '',
    name: '',
    slug: '',
    short_description: '',
    description: '',
    base_price: '',
    duration_minutes: '60',
  });
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discount_type: 'percent',
    discount_value: '10',
    min_order_amount: '25',
  });
  const [newOffer, setNewOffer] = useState({
    title: '',
    subtitle: '',
    badge_text: 'PROMO',
    coupon_code: '',
    discount_label: '15% OFF',
  });
  const [ticketReplyMap, setTicketReplyMap] = useState({});

  const loadAll = async () => {
    setLoading(true);
    try {
      const [
        dashRes,
        provRes,
        custRes,
        catRes,
        svcRes,
        bookRes,
        delRes,
        payRes,
        refRes,
        coupRes,
        offRes,
        revRes,
        tktRes,
        notifRes,
      ] = await Promise.all([
        dashboardAPI.admin(),
        providerAPI.adminListAll(),
        customerAPI.adminListAll(),
        catalogAPI.getCategories(),
        catalogAPI.getServices({ page_size: 100 }),
        bookingAPI.list({ page_size: 50 }),
        deliveryAPI.list(),
        paymentAPI.list(),
        paymentAPI.listRefunds(),
        paymentAPI.listCoupons(),
        catalogAPI.getOffers(),
        reviewAPI.list({ page_size: 40 }),
        supportAPI.listTickets(),
        notificationAPI.list(),
      ]);
      setAnalytics(dashRes.data);
      setProviders(provRes.data.results || provRes.data || []);
      setCustomers(custRes.data.results || []);
      setCategories(catRes.data.results || catRes.data || []);
      setServices(svcRes.data.results || []);
      setBookings(bookRes.data.results || []);
      setDeliveries(delRes.data.results || delRes.data || []);
      setPayments(payRes.data.results || payRes.data || []);
      setRefunds(refRes.data.results || refRes.data || []);
      setCoupons(coupRes.data.results || coupRes.data || []);
      setOffers(offRes.data.results || offRes.data || []);
      setReviews(revRes.data.results || []);
      setTickets(tktRes.data.results || []);
      setNotifications(notifRes.data.results || []);
      setUnreadNotifs(notifRes.data.unread_count || 0);
    } catch {
      addToast('Failed to load admin console.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleProviderVerify = async (id, action, extra = {}) => {
    try {
      await providerAPI.adminVerify(id, { action, ...extra });
      addToast(`Provider updated (${action}).`);
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleToggleCustomer = async (userId, currentActive) => {
    try {
      await customerAPI.adminToggleStatus(userId, !currentActive);
      addToast('Customer status updated.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateOrUpdateService = async (e) => {
    e.preventDefault();
    try {
      const slug = newService.slug || newService.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (editingServiceSlug) {
        await catalogAPI.updateService(editingServiceSlug, { ...newService, slug });
        addToast('Service updated.');
      } else {
        await catalogAPI.createService({ ...newService, slug });
        addToast('Service created.');
      }
      setEditingServiceSlug(null);
      setNewService({ category: '', name: '', slug: '', short_description: '', description: '', base_price: '', duration_minutes: '60' });
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await paymentAPI.createCoupon({ ...newCoupon, code: newCoupon.code.toUpperCase() });
      addToast('Coupon created.');
      setNewCoupon({ code: '', description: '', discount_type: 'percent', discount_value: '10', min_order_amount: '25' });
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    try {
      await catalogAPI.createOffer(newOffer);
      addToast('Offer published.');
      setNewOffer({ title: '', subtitle: '', badge_text: 'PROMO', coupon_code: '', discount_label: '15% OFF' });
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleTicketUpdate = async (id, statusVal) => {
    try {
      await supportAPI.updateTicket(id, {
        status: statusVal,
        admin_response: ticketReplyMap[id] || '',
      });
      addToast('Support ticket updated.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleDeliveryUpdate = async (id, statusVal, city) => {
    try {
      await deliveryAPI.addEvent(id, {
        status: statusVal,
        location: city,
        description: `Admin updated milestone to ${statusVal.replace(/_/g, ' ')}.`,
      });
      addToast('Delivery tracking updated.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const tabs = [
    { key: 'analytics', label: 'Analytics & Reports', icon: 'bi-graph-up' },
    { key: 'providers', label: 'Providers & Verification', icon: 'bi-patch-check', badge: analytics?.stats?.pending_verifications || 0 },
    { key: 'customers', label: 'Customers', icon: 'bi-people' },
    { key: 'catalog', label: 'Categories & Services', icon: 'bi-grid-3x3-gap' },
    { key: 'bookings', label: 'Bookings & Deliveries', icon: 'bi-calendar2-week' },
    { key: 'finance', label: 'Payments, Coupons & Refunds', icon: 'bi-cash-stack' },
    { key: 'engagement', label: 'Reviews, Offers & Support', icon: 'bi-chat-square-text', badge: analytics?.stats?.open_tickets || 0 },
    { key: 'notifications', label: 'Notifications', icon: 'bi-bell', badge: unreadNotifs },
  ];

  if (loading && !analytics) return <LoadingSpinner text="Loading admin console..." />;
  const stats = analytics?.stats || {};

  return (
    <DashboardLayout
      title="NEXORA Admin Console"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Platform Administration</h3>
          <span className="small text-muted">Real-time operational analytics and role-guarded controls.</span>
        </div>
        <button type="button" className="btn btn-sm nx-btn-outline" onClick={loadAll}>
          <i className="bi bi-arrow-clockwise me-1" /> Refresh Data
        </button>
      </div>

      {activeTab === 'analytics' && (
        <div className="d-grid gap-4">
          <div className="row g-3 row-cols-2 row-cols-md-4">
            {[
              { label: 'Total Customers', val: stats.total_customers || 0 },
              { label: 'Total Providers', val: `${stats.verified_providers || 0}/${stats.total_providers || 0} Verified` },
              { label: 'Total Services', val: stats.total_services || 0 },
              { label: 'Total Bookings', val: stats.total_bookings || 0 },
              { label: 'Verified Revenue', val: formatCurrency(stats.total_revenue) },
              { label: 'Pending Bookings', val: stats.pending_bookings || 0 },
              { label: 'Completed Bookings', val: stats.completed_bookings || 0 },
              { label: 'Cancelled / Refunds', val: `${stats.cancelled_bookings || 0} / ${stats.pending_refunds || 0}` },
            ].map((k) => (
              <div className="col" key={k.label}>
                <div className="nx-stat-card">
                  <div className="small text-muted">{k.label}</div>
                  <div className="fs-4 fw-bold mt-1">{k.val}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="row g-4">
            <div className="col-lg-6">
              <div className="nx-surface p-4 h-100">
                <h5 className="fw-bold mb-3">Category-Wise Bookings &amp; Revenue</h5>
                <div className="table-responsive">
                  <table className="table table-sm small">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Bookings</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(analytics?.category_wise_bookings || []).map((row) => (
                        <tr key={row.module_type}>
                          <td className="fw-semibold">{row.category}</td>
                          <td>{row.bookings}</td>
                          <td>{formatCurrency(row.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="nx-surface p-4 h-100">
                <h5 className="fw-bold mb-3">Monthly Paid Revenue</h5>
                {(analytics?.monthly_revenue || []).length === 0 ? (
                  <p className="small text-muted mb-0">No settled payments recorded yet.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm small">
                      <thead>
                        <tr>
                          <th>Month</th>
                          <th>Transactions</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.monthly_revenue.map((m) => (
                          <tr key={m.month}>
                            <td>{m.month}</td>
                            <td>{m.transactions}</td>
                            <td className="fw-bold">{formatCurrency(m.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {analytics?.popular_services?.length > 0 && (
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">Popular Services</h5>
              <div className="table-responsive">
                <table className="table table-sm small align-middle">
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Category</th>
                      <th>Base Price</th>
                      <th>Rating</th>
                      <th>Bookings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.popular_services.map((ps) => (
                      <tr key={ps.id}>
                        <td className="fw-semibold">{ps.name}</td>
                        <td>{ps.category}</td>
                        <td>{formatCurrency(ps.base_price)}</td>
                        <td>★ {Number(ps.average_rating).toFixed(1)}</td>
                        <td className="fw-bold">{ps.total_bookings}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'providers' && (
        <div className="nx-surface p-3">
          <h5 className="fw-bold mb-3">Provider Management &amp; Verification</h5>
          <div className="table-responsive">
            <table className="table align-middle small">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>City</th>
                  <th>Status</th>
                  <th>Docs</th>
                  <th>Rating</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {providers.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="fw-bold">{p.business_name}</div>
                      <div className="text-muted">{p.owner_name} ({p.email})</div>
                    </td>
                    <td>{p.city}</td>
                    <td><StatusBadge status={p.verification_status} /></td>
                    <td>{p.documents?.length || 0}</td>
                    <td>★ {Number(p.average_rating).toFixed(1)}</td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {p.verification_status !== 'approved' && (
                          <button type="button" className="btn btn-sm btn-success" onClick={() => handleProviderVerify(p.id, 'approve', { is_featured: true })}>
                            Approve
                          </button>
                        )}
                        {p.verification_status !== 'rejected' && (
                          <button type="button" className="btn btn-sm btn-outline-warning" onClick={() => handleProviderVerify(p.id, 'reject')}>
                            Reject
                          </button>
                        )}
                        {p.verification_status !== 'suspended' && (
                          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleProviderVerify(p.id, 'suspend')}>
                            Suspend
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'customers' && (
        <div className="nx-surface p-3">
          <h5 className="fw-bold mb-3">Registered Customers ({customers.length})</h5>
          <div className="table-responsive">
            <table className="table align-middle small">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>City</th>
                  <th>Bookings</th>
                  <th>Total Booked</th>
                  <th>Account</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="fw-semibold">{c.full_name}</div>
                      <div className="text-muted">{c.email}</div>
                    </td>
                    <td>{c.city || '—'}</td>
                    <td>{c.booking_count}</td>
                    <td>{formatCurrency(c.total_spent)}</td>
                    <td><StatusBadge status={c.is_active ? 'approved' : 'suspended'} /></td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${c.is_active ? 'btn-outline-danger' : 'btn-outline-success'}`}
                        onClick={() => handleToggleCustomer(c.id, c.is_active)}
                      >
                        {c.is_active ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'catalog' && (
        <div className="d-grid gap-4">
          <div className="nx-surface p-3">
            <h5 className="fw-bold mb-3">Service Categories ({categories.length})</h5>
            <div className="table-responsive">
              <table className="table table-sm small align-middle mb-0">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Module</th>
                    <th>Services</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td className="fw-semibold">{cat.name}</td>
                      <td><code>{cat.module_type}</code></td>
                      <td>{cat.service_count}</td>
                      <td><StatusBadge status={cat.is_active ? 'approved' : 'suspended'} /></td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn-sm ${cat.is_active ? 'btn-outline-warning' : 'btn-outline-success'}`}
                          onClick={async () => {
                            await catalogAPI.updateCategory(cat.slug, { is_active: !cat.is_active });
                            addToast(`Category "${cat.name}" updated.`);
                            loadAll();
                          }}
                        >
                          {cat.is_active ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-lg-5">
              <form onSubmit={handleCreateOrUpdateService} className="nx-surface p-4 d-grid gap-2">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h5 className="fw-bold mb-0">{editingServiceSlug ? 'Edit Service' : 'Create New Service'}</h5>
                  {editingServiceSlug && (
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0"
                      onClick={() => {
                        setEditingServiceSlug(null);
                        setNewService({ category: '', name: '', slug: '', short_description: '', description: '', base_price: '', duration_minutes: '60' });
                      }}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <select
                  className="form-select form-select-sm"
                  value={newService.category}
                  onChange={(e) => setNewService({ ...newService, category: e.target.value })}
                  required
                >
                  <option value="">Select Category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Service Name *"
                  value={newService.name}
                  onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                  required
                />
                <input
                  type="number"
                  step="0.01"
                  className="form-control form-control-sm"
                  placeholder="Base Price ($) *"
                  value={newService.base_price}
                  onChange={(e) => setNewService({ ...newService, base_price: e.target.value })}
                  required
                />
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Short Description *"
                  value={newService.short_description}
                  onChange={(e) => setNewService({ ...newService, short_description: e.target.value })}
                  required
                />
                <textarea
                  rows="2"
                  className="form-control form-control-sm"
                  placeholder="Full Description *"
                  value={newService.description}
                  onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                  required
                />
                <button type="submit" className="btn nx-btn-accent btn-sm">
                  {editingServiceSlug ? 'Save Changes' : 'Add Service'}
                </button>
              </form>
            </div>
            <div className="col-lg-7">
              <div className="nx-surface p-3">
                <h5 className="fw-bold mb-3">Catalog Services ({services.length})</h5>
                <div className="table-responsive" style={{ maxHeight: '420px' }}>
                  <table className="table table-sm small align-middle">
                    <thead>
                      <tr>
                        <th>Service</th>
                        <th>Category</th>
                        <th>Base Price</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {services.map((s) => (
                        <tr key={s.id}>
                          <td className="fw-semibold">{s.name}</td>
                          <td>{s.category_name}</td>
                          <td>{formatCurrency(s.base_price)}</td>
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                type="button"
                                className="btn btn-sm nx-btn-outline"
                                onClick={async () => {
                                  const det = await catalogAPI.getService(s.slug);
                                  setEditingServiceSlug(s.slug);
                                  setNewService({
                                    category: String(det.data.category),
                                    name: det.data.name,
                                    slug: det.data.slug,
                                    short_description: det.data.short_description,
                                    description: det.data.description || det.data.short_description,
                                    base_price: det.data.base_price,
                                    duration_minutes: String(det.data.duration_minutes || 60),
                                  });
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={async () => {
                                  await catalogAPI.deleteService(s.slug);
                                  loadAll();
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="d-grid gap-4">
          <div className="nx-surface p-3">
            <h5 className="fw-bold mb-3">All Platform Bookings</h5>
            <div className="table-responsive">
              <table className="table table-sm align-middle small">
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Customer</th>
                    <th>Service</th>
                    <th>Date</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Admin Action</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id}>
                      <td><code>{b.booking_reference}</code></td>
                      <td>{b.customer_name}</td>
                      <td>{b.service_name}</td>
                      <td>{b.booking_date}</td>
                      <td>{formatCurrency(b.total_amount)}</td>
                      <td><StatusBadge status={b.status} /></td>
                      <td>
                        <div className="d-flex gap-1">
                          {b.status === 'pending' && (
                            <button type="button" className="btn btn-sm btn-success" onClick={async () => { await bookingAPI.action(b.id, { action: 'accept' }); loadAll(); }}>
                              Confirm
                            </button>
                          )}
                          {!['completed', 'cancelled', 'rejected'].includes(b.status) && (
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={async () => { await bookingAPI.action(b.id, { action: 'cancel' }); loadAll(); }}>
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="nx-surface p-3">
            <h5 className="fw-bold mb-3">Delivery Shipments &amp; Tracking Control</h5>
            <div className="table-responsive">
              <table className="table table-sm align-middle small">
                <thead>
                  <tr>
                    <th>Tracking ID</th>
                    <th>Route</th>
                    <th>Current Status</th>
                    <th>Update Milestone</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.map((d) => (
                    <tr key={d.id}>
                      <td><code>{d.tracking_id}</code></td>
                      <td>{d.pickup_city} &rarr; {d.delivery_city}</td>
                      <td><StatusBadge status={d.current_status} /></td>
                      <td>
                        <select
                          className="form-select form-select-sm w-auto"
                          value={d.current_status}
                          onChange={(e) => handleDeliveryUpdate(d.id, e.target.value, d.delivery_city)}
                        >
                          <option value="shipment_created">Order Confirmed</option>
                          <option value="pickup_scheduled">Pickup Scheduled</option>
                          <option value="picked_up">Package Picked Up</option>
                          <option value="in_transit">In Transit</option>
                          <option value="reached_destination_hub">Reached Destination Hub</option>
                          <option value="out_for_delivery">Out for Delivery</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'finance' && (
        <div className="d-grid gap-4">
          <div className="row g-4">
            <div className="col-lg-5">
              <form onSubmit={handleCreateCoupon} className="nx-surface p-4 d-grid gap-2">
                <h5 className="fw-bold mb-2">Create Promo Coupon</h5>
                <input type="text" className="form-control form-control-sm" placeholder="Code (e.g. SAVE25)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} required />
                <input type="text" className="form-control form-control-sm" placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })} />
                <div className="row g-2">
                  <div className="col-6">
                    <select className="form-select form-select-sm" value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })}>
                      <option value="percent">Percent (%)</option>
                      <option value="fixed">Fixed ($)</option>
                    </select>
                  </div>
                  <div className="col-6">
                    <input type="number" step="0.01" className="form-control form-control-sm" placeholder="Value" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} required />
                  </div>
                </div>
                <button type="submit" className="btn nx-btn-accent btn-sm">Create Coupon</button>
              </form>
            </div>
            <div className="col-lg-7">
              <div className="nx-surface p-3">
                <h5 className="fw-bold mb-3">Active Coupons ({coupons.length})</h5>
                <div className="d-grid gap-2">
                  {coupons.map((c) => (
                    <div key={c.id} className="p-2 border rounded d-flex justify-content-between align-items-center small">
                      <div>
                        <code>{c.code}</code> &mdash; {c.description} ({c.discount_type}: {c.discount_value})
                      </div>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={async () => { await paymentAPI.deleteCoupon(c.id); loadAll(); }}>
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="nx-surface p-3">
            <h5 className="fw-bold mb-3">Refund Requests ({refunds.length})</h5>
            <div className="table-responsive">
              <table className="table table-sm small align-middle">
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Booking</th>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((r) => (
                    <tr key={r.id}>
                      <td><code>{r.refund_reference}</code></td>
                      <td>{r.booking_reference}</td>
                      <td>{r.customer_email}</td>
                      <td>{formatCurrency(r.amount)}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td>
                        {r.status === 'requested' && (
                          <div className="d-flex gap-1">
                            <button type="button" className="btn btn-sm btn-success" onClick={async () => { await paymentAPI.processRefund(r.id, 'process'); loadAll(); }}>Process</button>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={async () => { await paymentAPI.processRefund(r.id, 'reject'); loadAll(); }}>Reject</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="nx-surface p-3">
            <h5 className="fw-bold mb-3">Payments Ledger ({payments.length})</h5>
            <div className="table-responsive">
              <table className="table table-sm small align-middle">
                <thead>
                  <tr>
                    <th>Txn Ref</th>
                    <th>Customer</th>
                    <th>Booking</th>
                    <th>Amount</th>
                    <th>Mode</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td><code>{p.transaction_reference}</code></td>
                      <td>{p.customer_email}</td>
                      <td>{p.booking_reference}</td>
                      <td className="fw-bold">{formatCurrency(p.amount)}</td>
                      <td>{p.payment_mode}</td>
                      <td><StatusBadge status={p.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'engagement' && (
        <div className="d-grid gap-4">
          <div className="row g-4">
            <div className="col-lg-5">
              <form onSubmit={handleCreateOffer} className="nx-surface p-4 d-grid gap-2">
                <h5 className="fw-bold mb-2">Publish Homepage Offer</h5>
                <input type="text" className="form-control form-control-sm" placeholder="Offer Title *" value={newOffer.title} onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })} required />
                <input type="text" className="form-control form-control-sm" placeholder="Subtitle" value={newOffer.subtitle} onChange={(e) => setNewOffer({ ...newOffer, subtitle: e.target.value })} />
                <div className="row g-2">
                  <div className="col-6">
                    <input type="text" className="form-control form-control-sm" placeholder="Coupon Code" value={newOffer.coupon_code} onChange={(e) => setNewOffer({ ...newOffer, coupon_code: e.target.value })} />
                  </div>
                  <div className="col-6">
                    <input type="text" className="form-control form-control-sm" placeholder="Label (e.g. 15% OFF)" value={newOffer.discount_label} onChange={(e) => setNewOffer({ ...newOffer, discount_label: e.target.value })} required />
                  </div>
                </div>
                <button type="submit" className="btn nx-btn-primary btn-sm">Publish Offer</button>
              </form>
            </div>
            <div className="col-lg-7">
              <div className="nx-surface p-3">
                <h5 className="fw-bold mb-3">Active Offers ({offers.length})</h5>
                {offers.map((o) => (
                  <div key={o.id} className="p-2 border rounded d-flex justify-content-between align-items-center mb-2 small">
                    <div><strong>{o.title}</strong> ({o.discount_label})</div>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={async () => { await catalogAPI.deleteOffer(o.id); loadAll(); }}>
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="nx-surface p-3">
            <h5 className="fw-bold mb-3">Support Tickets ({tickets.length})</h5>
            <div className="d-grid gap-3">
              {tickets.map((t) => (
                <div key={t.id} className="p-3 border rounded-3 small">
                  <div className="d-flex justify-content-between mb-1">
                    <strong>{t.ticket_number}: {t.subject}</strong>
                    <StatusBadge status={t.status} />
                  </div>
                  <p className="text-muted mb-2">{t.user_email} &middot; {t.description} &middot; {formatDate(t.created_at)}</p>
                  <div className="input-group input-group-sm">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Write admin response..."
                      value={ticketReplyMap[t.id] ?? t.admin_response ?? ''}
                      onChange={(e) => setTicketReplyMap({ ...ticketReplyMap, [t.id]: e.target.value })}
                    />
                    <button type="button" className="btn btn-primary" onClick={() => handleTicketUpdate(t.id, 'in_progress')}>In Progress</button>
                    <button type="button" className="btn btn-success" onClick={() => handleTicketUpdate(t.id, 'resolved')}>Resolve</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="nx-surface p-3">
            <h5 className="fw-bold mb-3">Customer Reviews Moderation ({reviews.length})</h5>
            {reviews.map((r) => (
              <div key={r.id} className="p-2 border rounded d-flex justify-content-between align-items-center mb-2 small">
                <div>
                  <strong>{r.service_name}</strong> ({r.rating}★) by {r.customer_name}: {r.comment}
                </div>
                <div className="d-flex gap-1">
                  <button
                    type="button"
                    className="btn btn-sm nx-btn-outline"
                    onClick={async () => {
                      await reviewAPI.moderate(r.id, !r.is_published);
                      loadAll();
                    }}
                  >
                    {r.is_published ? 'Hide' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={async () => {
                      await reviewAPI.remove(r.id);
                      loadAll();
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {activeTab === 'notifications' && (
        <div className="nx-surface p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">Platform Notifications</h5>
            <button
              type="button"
              className="btn btn-sm nx-btn-outline"
              onClick={async () => {
                await notificationAPI.markAllRead();
                loadAll();
              }}
            >
              Mark All Read
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="small text-muted mb-0">No notifications yet.</p>
          ) : (
            <div className="d-grid gap-2">
              {notifications.map((n) => (
                <div key={n.id} className={`p-3 border rounded-3 ${n.is_read ? '' : 'border-warning'}`}>
                  <div className="d-flex justify-content-between">
                    <strong className="small">{n.title}</strong>
                    <span className="small text-muted">{formatDate(n.created_at)}</span>
                  </div>
                  <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
