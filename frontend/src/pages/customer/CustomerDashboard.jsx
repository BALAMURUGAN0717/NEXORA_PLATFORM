import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import DashboardLayout from '../../layouts/DashboardLayout';
import {
  authAPI,
  bookingAPI,
  customerAPI,
  dashboardAPI,
  notificationAPI,
  paymentAPI,
  reviewAPI,
  supportAPI,
} from '../../services/api';
import { extractErrorMessage, formatCurrency, formatDate, formatTime } from '../../utils/formatters';

export default function CustomerDashboard() {
  const { user, refreshProfile, setUnreadCount } = useAuth();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [payments, setPayments] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [profileForm, setProfileForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    default_address: '',
    city: '',
    state: '',
    postal_code: '',
  });
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  // Modals / Inline drawers
  const [bookingDetailTarget, setBookingDetailTarget] = useState(null);
  const [invoiceData, setInvoiceData] = useState(null);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'booking', priority: 'medium', description: '' });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dashRes, bookRes, wishRes, notifRes, payRes, tktRes, profRes] = await Promise.all([
        dashboardAPI.customer(),
        bookingAPI.list(),
        customerAPI.getWishlist(),
        notificationAPI.list(),
        paymentAPI.list(),
        supportAPI.listTickets(),
        customerAPI.getProfile(),
      ]);
      setDashboard(dashRes.data);
      setBookings(bookRes.data.results || bookRes.data || []);
      setWishlist(wishRes.data || []);
      setNotifications(notifRes.data.results || []);
      setUnreadCount(notifRes.data.unread_count || 0);
      setPayments(payRes.data.results || payRes.data || []);
      setTickets(tktRes.data.results || tktRes.data || []);
      setProfileForm({
        first_name: profRes.data.first_name || '',
        last_name: profRes.data.last_name || '',
        phone: profRes.data.phone || '',
        default_address: profRes.data.default_address || '',
        city: profRes.data.city || '',
        state: profRes.data.state || '',
        postal_code: profRes.data.postal_code || '',
      });
    } catch {
      addToast('Failed to load customer dashboard data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleBookingAction = async (bookingId, action, extra = {}) => {
    try {
      await bookingAPI.action(bookingId, { action, ...extra });
      addToast(`Booking ${action}ed successfully.`);
      setRescheduleTarget(null);
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handlePayOnline = async (bookingId) => {
    try {
      const init = await paymentAPI.initiate(bookingId);
      const { payment, verification_challenge } = init.data;
      await paymentAPI.verify({
        transaction_reference: payment.transaction_reference,
        signature: verification_challenge,
        outcome: 'success',
      });
      addToast('Online test payment verified & booking confirmed!');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err, 'Payment failed.'), 'error');
    }
  };

  const handleOpenInvoice = async (bookingId) => {
    try {
      const res = await bookingAPI.getInvoice(bookingId);
      setInvoiceData(res.data);
    } catch {
      addToast('Could not load invoice.', 'error');
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    try {
      await reviewAPI.create({
        booking: reviewTarget.id,
        rating: Number(reviewForm.rating),
        title: reviewForm.title,
        comment: reviewForm.comment,
      });
      addToast('Thank you! Your verified review has been published.');
      setReviewTarget(null);
      setReviewForm({ rating: 5, title: '', comment: '' });
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleMarkAllRead = async () => {
    await notificationAPI.markAllRead();
    setUnreadCount(0);
    loadAll();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await Promise.all([
        authAPI.updateMe({
          first_name: profileForm.first_name,
          last_name: profileForm.last_name,
          phone: profileForm.phone,
        }),
        customerAPI.updateProfile({
          default_address: profileForm.default_address,
          city: profileForm.city,
          state: profileForm.state,
          postal_code: profileForm.postal_code,
        }),
      ]);
      await refreshProfile();
      addToast('Profile settings updated.');
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await authAPI.changePassword(passwordForm);
      addToast('Password changed successfully.');
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    try {
      await supportAPI.createTicket(ticketForm);
      addToast('Support ticket submitted.');
      setTicketForm({ subject: '', category: 'booking', priority: 'medium', description: '' });
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const tabs = [
    { key: 'overview', label: 'Overview', icon: 'bi-grid' },
    { key: 'bookings', label: 'My Bookings', icon: 'bi-calendar2-check' },
    { key: 'wishlist', label: 'Saved & Wishlist', icon: 'bi-heart' },
    { key: 'payments', label: 'Payments & Receipts', icon: 'bi-credit-card' },
    { key: 'notifications', label: 'Notifications', icon: 'bi-bell', badge: dashboard?.stats?.unread_notifications || 0 },
    { key: 'support', label: 'Support Tickets', icon: 'bi-headset' },
    { key: 'settings', label: 'Profile Settings', icon: 'bi-gear' },
  ];

  if (loading && !dashboard) return <LoadingSpinner text="Loading your dashboard..." />;

  const stats = dashboard?.stats || {};

  return (
    <DashboardLayout
      title="Customer Workspace"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* Welcome Banner */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 gap-2">
        <div>
          <h3 className="fw-bold mb-1">Welcome back, {user?.full_name}</h3>
          <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
            Manage your appointments, saved services, invoices, and notifications.
          </p>
        </div>
        <Link to="/services" className="btn nx-btn-accent btn-sm">
          <i className="bi bi-plus-lg me-1" /> Book New Service
        </Link>
      </div>

      {activeTab === 'overview' && (
        <div className="d-grid gap-4">
          <div className="row g-3 row-cols-2 row-cols-xl-4">
            {[
              { label: 'Total Bookings', val: stats.total_bookings || 0, icon: 'bi-journal-check' },
              { label: 'Active Bookings', val: stats.active_bookings || 0, icon: 'bi-hourglass-split' },
              { label: 'Completed', val: stats.completed_bookings || 0, icon: 'bi-check2-all' },
              { label: 'Cancelled', val: stats.cancelled_bookings || 0, icon: 'bi-x-circle' },
            ].map((c) => (
              <div className="col" key={c.label}>
                <div className="nx-stat-card">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="small" style={{ color: 'var(--nx-text-muted)' }}>{c.label}</span>
                    <i className={`bi ${c.icon}`} style={{ color: 'var(--nx-orange)' }} />
                  </div>
                  <div className="fs-3 fw-bold">{c.val}</div>
                </div>
              </div>
            ))}
          </div>

          {dashboard?.booking_reminders?.length > 0 && (
            <div className="alert alert-info border small mb-0">
              <strong><i className="bi bi-alarm me-2" />Upcoming Booking Reminders:</strong>{' '}
              {dashboard.booking_reminders.map((r) => `${r.service_name} on ${r.booking_date}`).join(' • ')}
            </div>
          )}

          <div className="row g-4">
            <div className="col-lg-7">
              <div className="nx-surface p-3 h-100">
                <h6 className="fw-bold mb-3">Upcoming Appointments</h6>
                {dashboard?.upcoming_appointments?.length === 0 ? (
                  <p className="small text-muted mb-0">No upcoming appointments scheduled.</p>
                ) : (
                  <div className="d-grid gap-2">
                    {dashboard.upcoming_appointments.map((b) => (
                      <div key={b.id} className="p-3 border rounded-3 d-flex justify-content-between align-items-center gap-2">
                        <div>
                          <div className="fw-semibold small">{b.service_name}</div>
                          <div className="small text-muted">
                            {b.booking_date} {b.start_time ? `at ${formatTime(b.start_time)}` : ''} &middot; {b.provider_name || 'NEXORA Assigned'}
                          </div>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-lg-5">
              <div className="nx-surface p-3 h-100">
                <h6 className="fw-bold mb-3">Recent Activities</h6>
                {dashboard?.recent_activities?.length === 0 ? (
                  <p className="small text-muted mb-0">No recent booking activities yet.</p>
                ) : (
                  <div className="nx-timeline">
                    {dashboard.recent_activities.map((a) => (
                      <div className="nx-timeline-item" key={a.id}>
                        <div className="small fw-semibold">
                          {a.booking_reference} &rarr; {a.new_status.replace(/_/g, ' ')}
                        </div>
                        <div className="small text-muted">{a.notes}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {dashboard?.recently_viewed?.length > 0 && (
            <div className="nx-surface p-3">
              <h6 className="fw-bold mb-3">Recently Viewed Services</h6>
              <div className="row g-3">
                {dashboard.recently_viewed.map((rv) => (
                  <div className="col-sm-6 col-md-3" key={rv.id}>
                    <Link to={`/services/${rv.slug}`} className="text-decoration-none d-block border rounded-3 p-2 h-100">
                      <img src={rv.image_url} alt={rv.name} className="rounded-2 w-100 mb-2" style={{ height: '90px', objectFit: 'cover' }} />
                      <div className="fw-semibold small">{rv.name}</div>
                      <div className="small text-muted">{formatCurrency(rv.base_price)}</div>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}

          {dashboard?.submitted_reviews?.length > 0 && (
            <div className="nx-surface p-3">
              <h6 className="fw-bold mb-3">Your Submitted Reviews ({dashboard.submitted_reviews.length})</h6>
              <div className="row g-3">
                {dashboard.submitted_reviews.map((rev) => (
                  <div className="col-md-6" key={rev.id}>
                    <div className="border rounded-3 p-3 h-100 small">
                      <div className="d-flex justify-content-between mb-1">
                        <strong>{rev.service_name}</strong>
                        <span className="text-warning">{'★'.repeat(rev.rating)}</span>
                      </div>
                      <div className="fw-semibold">{rev.title}</div>
                      <p className="text-muted mb-0">{rev.comment}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="nx-surface p-3">
          <h5 className="fw-bold mb-3">Booking History &amp; Actions</h5>
          <div className="table-responsive">
            <table className="table align-middle small">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Service</th>
                  <th>Schedule</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td><code>{b.booking_reference}</code></td>
                    <td>
                      <div className="fw-semibold">{b.service_name}</div>
                      <div className="text-muted">{b.provider_name || 'NEXORA Fulfilment'}</div>
                      {b.vehicle_detail && (
                        <div className="text-info">Vehicle Stage: {b.vehicle_detail.service_progress.replace(/_/g, ' ')}</div>
                      )}
                      {b.delivery_shipment && (
                        <Link to={`/delivery/track?id=${b.delivery_shipment.tracking_id}`} className="text-decoration-none">
                          Track {b.delivery_shipment.tracking_id}
                        </Link>
                      )}
                    </td>
                    <td>{b.booking_date} {b.start_time ? formatTime(b.start_time) : ''}</td>
                    <td className="fw-semibold">{formatCurrency(b.total_amount)}</td>
                    <td><StatusBadge status={b.status} /></td>
                    <td><StatusBadge status={b.payment_status} /></td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <button type="button" className="btn btn-sm nx-btn-outline" onClick={() => setBookingDetailTarget(b)}>
                          Details
                        </button>
                        <button type="button" className="btn btn-sm nx-btn-outline" onClick={() => handleOpenInvoice(b.id)}>
                          Invoice
                        </button>
                        {b.payment_status !== 'paid' && !['cancelled', 'rejected', 'completed'].includes(b.status) && (
                          <button type="button" className="btn btn-sm btn-success" onClick={() => handlePayOnline(b.id)}>
                            Pay Online
                          </button>
                        )}
                        {['pending', 'confirmed'].includes(b.status) && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => {
                                setRescheduleTarget(b);
                                setRescheduleDate(b.booking_date);
                              }}
                            >
                              Reschedule
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleBookingAction(b.id, 'cancel', { notes: 'Cancelled by customer.' })}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {b.status === 'completed' && !b.has_review && (
                          <button
                            type="button"
                            className="btn btn-sm nx-btn-accent"
                            onClick={() => setReviewTarget(b)}
                          >
                            Review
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

      {activeTab === 'wishlist' && (
        <div className="nx-surface p-4">
          <h5 className="fw-bold mb-3">Saved Services ({wishlist.length})</h5>
          {wishlist.length === 0 ? (
            <p className="small text-muted mb-0">No saved services yet.</p>
          ) : (
            <div className="row g-3">
              {wishlist.map((w) => (
                <div className="col-md-6 col-lg-4" key={w.id}>
                  <div className="border rounded-3 p-3 d-flex flex-column justify-content-between h-100">
                    <div>
                      <h6 className="fw-bold">{w.service_detail?.name}</h6>
                      <p className="small text-muted">{w.service_detail?.short_description}</p>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <strong>{formatCurrency(w.service_detail?.base_price)}</strong>
                      <div className="d-flex gap-2">
                        <Link to={`/book/${w.service_detail?.slug}`} className="btn btn-sm nx-btn-accent">Book</Link>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={async () => {
                            await customerAPI.toggleWishlist(w.service);
                            loadAll();
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="nx-surface p-3">
          <h5 className="fw-bold mb-3">Transaction History &amp; Receipts</h5>
          <div className="table-responsive">
            <table className="table align-middle small">
              <thead>
                <tr>
                  <th>Transaction</th>
                  <th>Booking</th>
                  <th>Method / Mode</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td><code>{p.transaction_reference}</code></td>
                    <td>{p.booking_reference} ({p.service_name})</td>
                    <td>{p.payment_method.replace(/_/g, ' ')} / {p.payment_mode.replace(/_/g, ' ')}</td>
                    <td className="fw-bold">{formatCurrency(p.amount)}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td>{p.receipt_number || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="nx-surface p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">Notifications &amp; Reminders</h5>
            <button type="button" className="btn btn-sm nx-btn-outline" onClick={handleMarkAllRead}>
              Mark All Read
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="small text-muted mb-0">All caught up!</p>
          ) : (
            <div className="d-grid gap-2">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 border rounded-3 ${n.is_read ? '' : 'border-warning'}`}
                >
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

      {activeTab === 'support' && (
        <div className="row g-4">
          <div className="col-lg-5">
            <form onSubmit={handleCreateTicket} className="nx-surface p-4 d-grid gap-3">
              <h5 className="fw-bold mb-0">Open Support Ticket</h5>
              <input
                type="text"
                className="form-control"
                placeholder="Subject *"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                required
              />
              <select
                className="form-select"
                value={ticketForm.category}
                onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
              >
                <option value="booking">Booking Issue</option>
                <option value="payment">Payment &amp; Refund</option>
                <option value="delivery">Delivery &amp; Tracking</option>
                <option value="other">Other</option>
              </select>
              <textarea
                rows="3"
                className="form-control"
                placeholder="Describe your issue..."
                value={ticketForm.description}
                onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                required
              />
              <button type="submit" className="btn nx-btn-accent">Submit Ticket</button>
            </form>
          </div>
          <div className="col-lg-7">
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">Your Tickets</h5>
              <div className="d-grid gap-2">
                {tickets.map((t) => (
                  <div key={t.id} className="p-3 border rounded-3">
                    <div className="d-flex justify-content-between mb-1">
                      <code>{t.ticket_number}</code>
                      <StatusBadge status={t.status} />
                    </div>
                    <div className="fw-semibold small">{t.subject}</div>
                    {t.admin_response && (
                      <div className="small text-success mt-1">Admin Response: {t.admin_response}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="row g-4">
          <div className="col-lg-7">
            <form onSubmit={handleSaveProfile} className="nx-surface p-4 row g-3">
              <h5 className="fw-bold mb-1">Profile &amp; Default Address</h5>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">First Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.first_name}
                  onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Last Name</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.last_name}
                  onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Phone</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">City</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.city}
                  onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Default Address</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.default_address}
                  onChange={(e) => setProfileForm({ ...profileForm, default_address: e.target.value })}
                />
              </div>
              <div className="col-12">
                <button type="submit" className="btn nx-btn-primary">Save Profile</button>
              </div>
            </form>
          </div>
          <div className="col-lg-5">
            <form onSubmit={handleChangePassword} className="nx-surface p-4 d-grid gap-3">
              <h5 className="fw-bold mb-0">Change Password</h5>
              <input
                type="password"
                className="form-control"
                placeholder="Current Password"
                value={passwordForm.current_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                required
              />
              <input
                type="password"
                className="form-control"
                placeholder="New Password"
                minLength={8}
                value={passwordForm.new_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                required
              />
              <input
                type="password"
                className="form-control"
                placeholder="Confirm New Password"
                minLength={8}
                value={passwordForm.confirm_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                required
              />
              <button type="submit" className="btn nx-btn-accent">Update Password</button>
            </form>
          </div>
        </div>
      )}

      {/* Booking Details Modal */}
      {bookingDetailTarget && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Booking Details &mdash; {bookingDetailTarget.booking_reference}</h5>
                <button type="button" className="btn-close" onClick={() => setBookingDetailTarget(null)} />
              </div>
              <div className="row g-3 small mb-3">
                <div className="col-sm-6"><strong>Service:</strong> {bookingDetailTarget.service_name} ({bookingDetailTarget.category_name})</div>
                <div className="col-sm-6"><strong>Provider:</strong> {bookingDetailTarget.provider_name || 'NEXORA Fulfilment'}</div>
                <div className="col-sm-6"><strong>Schedule:</strong> {bookingDetailTarget.booking_date} {bookingDetailTarget.start_time ? formatTime(bookingDetailTarget.start_time) : ''}</div>
                <div className="col-sm-6"><strong>Status:</strong> <StatusBadge status={bookingDetailTarget.status} /></div>
                <div className="col-12"><strong>Address:</strong> {bookingDetailTarget.service_address}, {bookingDetailTarget.city}</div>
                {bookingDetailTarget.notes && <div className="col-12"><strong>Notes:</strong> {bookingDetailTarget.notes}</div>}
                {bookingDetailTarget.vehicle_detail && (
                  <div className="col-12 p-2 rounded border">
                    <strong>Vehicle:</strong> {bookingDetailTarget.vehicle_detail.make} {bookingDetailTarget.vehicle_detail.model} ({bookingDetailTarget.vehicle_detail.registration_number}) &middot; Stage: {bookingDetailTarget.vehicle_detail.service_progress.replace(/_/g, ' ')}
                  </div>
                )}
                {bookingDetailTarget.event_detail && (
                  <div className="col-12 p-2 rounded border">
                    <strong>Event:</strong> {bookingDetailTarget.event_detail.event_type} at {bookingDetailTarget.event_detail.venue_name} ({bookingDetailTarget.event_detail.guest_count} guests, Budget: {formatCurrency(bookingDetailTarget.event_detail.estimated_budget)})
                  </div>
                )}
                {bookingDetailTarget.delivery_shipment && (
                  <div className="col-12 p-2 rounded border">
                    <strong>Delivery:</strong> {bookingDetailTarget.delivery_shipment.tracking_id} ({bookingDetailTarget.delivery_shipment.pickup_city} &rarr; {bookingDetailTarget.delivery_shipment.delivery_city})
                  </div>
                )}
              </div>
              {bookingDetailTarget.status_history?.length > 0 && (
                <div>
                  <h6 className="fw-bold small mb-2">Status Timeline</h6>
                  <div className="nx-timeline">
                    {bookingDetailTarget.status_history.map((h) => (
                      <div className="nx-timeline-item small" key={h.id}>
                        <strong>{h.new_status.replace(/_/g, ' ')}</strong> &mdash; {h.notes}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Invoice Modal */}
      {invoiceData && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Invoice {invoiceData.invoice_number}</h5>
                <button type="button" className="btn-close" onClick={() => setInvoiceData(null)} />
              </div>
              <div className="small d-grid gap-2 mb-3">
                <div><strong>Booking:</strong> {invoiceData.booking_reference}</div>
                <div><strong>Customer:</strong> {invoiceData.customer.name} ({invoiceData.customer.email})</div>
                <div><strong>Provider:</strong> {invoiceData.provider.business_name}</div>
                <hr className="my-1" />
                {invoiceData.items.map((it, idx) => (
                  <div className="d-flex justify-content-between" key={idx}>
                    <span>{it.title} &times; {it.quantity}</span>
                    <span>{formatCurrency(it.total_price)}</span>
                  </div>
                ))}
                <div className="d-flex justify-content-between text-muted">
                  <span>Discount</span>
                  <span>-{formatCurrency(invoiceData.discount_amount)}</span>
                </div>
                <div className="d-flex justify-content-between text-muted">
                  <span>Tax (8%)</span>
                  <span>{formatCurrency(invoiceData.tax_amount)}</span>
                </div>
                <div className="d-flex justify-content-between fw-bold fs-6 border-top pt-2">
                  <span>Total</span>
                  <span>{formatCurrency(invoiceData.total_amount)}</span>
                </div>
                <div className="text-muted">Payment: {invoiceData.payment.method} ({invoiceData.payment.status})</div>
              </div>
              <button type="button" className="btn nx-btn-primary btn-sm" onClick={() => window.print()}>
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content p-4">
              <h5 className="fw-bold mb-3">Reschedule {rescheduleTarget.booking_reference}</h5>
              <label className="form-label small fw-semibold">New Date</label>
              <input
                type="date"
                className="form-control mb-3"
                min={new Date().toISOString().slice(0, 10)}
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
              />
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-sm nx-btn-outline" onClick={() => setRescheduleTarget(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm nx-btn-accent"
                  onClick={() => handleBookingAction(rescheduleTarget.id, 'reschedule', { booking_date: rescheduleDate })}
                >
                  Confirm New Date
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewTarget && (
        <div className="modal d-block" style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <form onSubmit={handleSubmitReview} className="modal-content p-4 d-grid gap-3">
              <div className="d-flex justify-content-between">
                <h5 className="fw-bold mb-0">Review {reviewTarget.service_name}</h5>
                <button type="button" className="btn-close" onClick={() => setReviewTarget(null)} />
              </div>
              <select
                className="form-select"
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: e.target.value })}
              >
                <option value="5">5 Stars — Exceptional</option>
                <option value="4">4 Stars — Very Good</option>
                <option value="3">3 Stars — Good</option>
                <option value="2">2 Stars — Fair</option>
                <option value="1">1 Star — Poor</option>
              </select>
              <input
                type="text"
                className="form-control"
                placeholder="Headline"
                value={reviewForm.title}
                onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                required
              />
              <textarea
                rows="3"
                className="form-control"
                placeholder="Share your experience..."
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                required
              />
              <button type="submit" className="btn nx-btn-accent">Publish Verified Review</button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
