import React, { useEffect, useState } from 'react';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import { useToast } from '../../context/ToastContext';
import DashboardLayout from '../../layouts/DashboardLayout';
import {
  bookingAPI,
  catalogAPI,
  dashboardAPI,
  deliveryAPI,
  notificationAPI,
  providerAPI,
  reviewAPI,
} from '../../services/api';
import { extractErrorMessage, formatCurrency, formatDate, formatTime } from '../../utils/formatters';

export default function ProviderDashboard() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState(null);
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [myServices, setMyServices] = useState([]);
  const [allServices, setAllServices] = useState([]);
  const [slots, setSlots] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  const [serviceForm, setServiceForm] = useState({ service: '', custom_price: '', custom_description: '' });
  const [slotForm, setSlotForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    start_time: '09:00',
    end_time: '10:30',
  });
  const [docForm, setDocForm] = useState({ document_type: 'business_license', title: '', file: null });
  const [replyMap, setReplyMap] = useState({});

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dashRes, profRes, bookRes, mySvcRes, catSvcRes, slotRes, docRes, notifRes] = await Promise.all([
        dashboardAPI.provider(),
        providerAPI.getMyProfile(),
        bookingAPI.list(),
        providerAPI.getMyServices(),
        catalogAPI.getServices({ page_size: 80 }),
        bookingAPI.getMySlots(),
        providerAPI.getMyDocuments(),
        notificationAPI.list(),
      ]);
      setDashboard(dashRes.data);
      setProfile(profRes.data);
      setBookings(bookRes.data.results || bookRes.data || []);
      setMyServices(mySvcRes.data || []);
      setAllServices(catSvcRes.data.results || []);
      setSlots(slotRes.data || []);
      setDocuments(docRes.data || []);
      setReviews(dashRes.data.recent_reviews || []);
      setNotifications(notifRes.data.results || []);
      setUnreadNotifs(notifRes.data.unread_count || 0);
    } catch {
      addToast('Failed to load provider workspace.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleBookingAction = async (id, action) => {
    try {
      await bookingAPI.action(id, { action });
      addToast(`Booking ${action}ed.`);
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleVehicleStage = async (bookingId, stage) => {
    try {
      await bookingAPI.updateVehicleStage(bookingId, stage);
      addToast('Vehicle service stage updated.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleDeliveryAdvance = async (shipmentId, newStatus, city) => {
    try {
      await deliveryAPI.addEvent(shipmentId, {
        status: newStatus,
        location: city || 'Dispatch Hub',
        description: `Updated by provider to ${newStatus.replace(/_/g, ' ')}.`,
      });
      addToast('Delivery tracking milestone added.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleAddService = async (e) => {
    e.preventDefault();
    try {
      await providerAPI.upsertMyService(serviceForm);
      addToast('Service offering saved.');
      setServiceForm({ service: '', custom_price: '', custom_description: '' });
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleAddSlot = async (e) => {
    e.preventDefault();
    try {
      await bookingAPI.createSlot(slotForm);
      addToast('Availability slot published.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleUploadDoc = async (e) => {
    e.preventDefault();
    if (!docForm.file) return;
    const fd = new FormData();
    fd.append('document_type', docForm.document_type);
    fd.append('title', docForm.title);
    fd.append('file', docForm.file);
    try {
      await providerAPI.uploadDocument(fd);
      addToast('Document uploaded for verification.');
      setDocForm({ document_type: 'business_license', title: '', file: null });
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await providerAPI.updateMyProfile({
        business_name: profile.business_name,
        bio: profile.bio,
        city: profile.city,
        state: profile.state,
        service_area: profile.service_area,
        experience_years: profile.experience_years,
      });
      addToast('Business profile saved.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const handleReplyReview = async (reviewId) => {
    const reply = (replyMap[reviewId] || '').trim();
    if (!reply) return;
    try {
      await reviewAPI.reply(reviewId, reply);
      addToast('Reply posted.');
      loadAll();
    } catch (err) {
      addToast(extractErrorMessage(err), 'error');
    }
  };

  const tabs = [
    { key: 'overview', label: 'Overview', icon: 'bi-speedometer2' },
    { key: 'bookings', label: 'Booking Requests', icon: 'bi-inbox', badge: dashboard?.stats?.pending_requests || 0 },
    { key: 'services', label: 'Services & Pricing', icon: 'bi-briefcase' },
    { key: 'slots', label: 'Availability Slots', icon: 'bi-calendar3' },
    { key: 'verification', label: 'Docs & Verification', icon: 'bi-shield-check' },
    { key: 'reviews', label: 'Customer Reviews', icon: 'bi-star' },
    { key: 'notifications', label: 'Notifications', icon: 'bi-bell', badge: unreadNotifs },
    { key: 'profile', label: 'Business Profile', icon: 'bi-building' },
  ];

  if (loading && !dashboard) return <LoadingSpinner text="Loading provider workspace..." />;
  const stats = dashboard?.stats || {};

  return (
    <DashboardLayout
      title="Provider Console"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <h3 className="fw-bold mb-1">{dashboard?.business_name || 'Provider Workspace'}</h3>
          <span className="small text-muted">Manage requests, availability slots, pricing, and earnings.</span>
        </div>
        <StatusBadge status={dashboard?.verification_status} />
      </div>

      {dashboard?.verification_status !== 'approved' && (
        <div className="alert alert-warning border small mb-4">
          <i className="bi bi-exclamation-triangle-fill me-2" />
          <strong>Verification Required:</strong> Your provider status is{' '}
          <strong>{dashboard?.verification_status?.replace(/_/g, ' ')}</strong>. Unverified providers cannot appear in public listings or receive public bookings until approved by an administrator. Please upload your verification documents in the Docs &amp; Verification tab.
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="d-grid gap-4">
          <div className="row g-3 row-cols-2 row-cols-xl-4">
            {[
              { label: 'Pending Requests', val: stats.pending_requests || 0 },
              { label: 'Active Jobs', val: stats.active_jobs || 0 },
              { label: 'Completed Jobs', val: stats.completed_jobs || 0 },
              { label: 'Net Earnings', val: formatCurrency(stats.net_earnings) },
            ].map((s) => (
              <div className="col" key={s.label}>
                <div className="nx-stat-card">
                  <div className="small text-muted">{s.label}</div>
                  <div className="fs-3 fw-bold mt-1">{s.val}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="nx-surface p-4">
            <h5 className="fw-bold mb-3">Earnings &amp; Performance Summary</h5>
            <div className="row g-3 small">
              <div className="col-sm-3"><strong>Gross Completed Revenue:</strong> {formatCurrency(stats.gross_earnings)}</div>
              <div className="col-sm-3"><strong>Platform Commission:</strong> {stats.commission_rate}%</div>
              <div className="col-sm-3"><strong>Average Rating:</strong> ★ {Number(stats.average_rating || 0).toFixed(1)} ({stats.total_reviews} reviews)</div>
              <div className="col-sm-3"><strong>Open Slots:</strong> {stats.available_slots_count}</div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="nx-surface p-3">
          <h5 className="fw-bold mb-3">Incoming &amp; Active Bookings</h5>
          <div className="table-responsive">
            <table className="table align-middle small">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Customer &amp; Service</th>
                  <th>Schedule</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td><code>{b.booking_reference}</code></td>
                    <td>
                      <div className="fw-semibold">{b.service_name}</div>
                      <div className="text-muted">{b.customer_name} &middot; {b.city}</div>
                      {b.vehicle_detail && (
                        <div className="mt-1">
                          <select
                            className="form-select form-select-sm"
                            value={b.vehicle_detail.service_progress}
                            onChange={(e) => handleVehicleStage(b.id, e.target.value)}
                          >
                            <option value="scheduled">Vehicle: Scheduled</option>
                            <option value="inspection">Vehicle: Inspection</option>
                            <option value="servicing">Vehicle: In Servicing</option>
                            <option value="quality_check">Vehicle: Quality Check</option>
                            <option value="ready_for_pickup">Vehicle: Ready for Pickup</option>
                            <option value="completed">Vehicle: Completed</option>
                          </select>
                        </div>
                      )}
                      {b.delivery_shipment && (
                        <div className="mt-1 d-flex gap-1 align-items-center">
                          <span className="text-muted">Parcel {b.delivery_shipment.tracking_id}:</span>
                          <select
                            className="form-select form-select-sm w-auto"
                            value={b.delivery_shipment.current_status}
                            onChange={(e) =>
                              handleDeliveryAdvance(b.delivery_shipment.id, e.target.value, b.city)
                            }
                          >
                            <option value="shipment_created">Order Confirmed</option>
                            <option value="pickup_scheduled">Pickup Scheduled</option>
                            <option value="picked_up">Package Picked Up</option>
                            <option value="in_transit">In Transit</option>
                            <option value="reached_destination_hub">Reached Destination Hub</option>
                            <option value="out_for_delivery">Out for Delivery</option>
                            <option value="delivered">Delivered</option>
                          </select>
                        </div>
                      )}
                    </td>
                    <td>{b.booking_date} {b.start_time ? formatTime(b.start_time) : ''}</td>
                    <td className="fw-bold">{formatCurrency(b.total_amount)}</td>
                    <td><StatusBadge status={b.status} /></td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {['pending', 'rescheduled'].includes(b.status) && (
                          <>
                            <button type="button" className="btn btn-sm btn-success" onClick={() => handleBookingAction(b.id, 'accept')}>Accept</button>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleBookingAction(b.id, 'reject')}>Reject</button>
                          </>
                        )}
                        {b.status === 'confirmed' && (
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => handleBookingAction(b.id, 'start')}>Start Job</button>
                        )}
                        {['confirmed', 'in_progress'].includes(b.status) && (
                          <button type="button" className="btn btn-sm nx-btn-accent" onClick={() => handleBookingAction(b.id, 'complete')}>Complete</button>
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

      {activeTab === 'services' && (
        <div className="row g-4">
          <div className="col-lg-5">
            <form onSubmit={handleAddService} className="nx-surface p-4 d-grid gap-3">
              <h5 className="fw-bold mb-0">Add / Update Service Offering</h5>
              <select
                className="form-select"
                value={serviceForm.service}
                onChange={(e) => setServiceForm({ ...serviceForm, service: e.target.value })}
                required
              >
                <option value="">Select Catalog Service...</option>
                {allServices.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.category_name} — Base {formatCurrency(s.base_price)})</option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                className="form-control"
                placeholder="Your Custom Price ($)"
                value={serviceForm.custom_price}
                onChange={(e) => setServiceForm({ ...serviceForm, custom_price: e.target.value })}
                required
              />
              <textarea
                rows="2"
                className="form-control"
                placeholder="Service note / inclusions"
                value={serviceForm.custom_description}
                onChange={(e) => setServiceForm({ ...serviceForm, custom_description: e.target.value })}
              />
              <button type="submit" className="btn nx-btn-accent">Save Service Offering</button>
            </form>
          </div>
          <div className="col-lg-7">
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">Your Active Services ({myServices.length})</h5>
              <div className="d-grid gap-2">
                {myServices.map((ms) => (
                  <div key={ms.id} className="p-3 border rounded-3 d-flex justify-content-between align-items-center">
                    <div>
                      <div className="fw-bold small">{ms.service_name}</div>
                      <div className="small text-muted">{ms.category_name}</div>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="fw-bold">{formatCurrency(ms.custom_price)}</span>
                      <button
                        type="button"
                        className="btn btn-sm nx-btn-outline"
                        onClick={() =>
                          setServiceForm({
                            service: String(ms.service),
                            custom_price: ms.custom_price,
                            custom_description: ms.custom_description || '',
                          })
                        }
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={async () => {
                          await providerAPI.deleteMyService(ms.id);
                          loadAll();
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'slots' && (
        <div className="row g-4">
          <div className="col-lg-4">
            <form onSubmit={handleAddSlot} className="nx-surface p-4 d-grid gap-3">
              <h5 className="fw-bold mb-0">Publish Time Slot</h5>
              <div>
                <label className="form-label small fw-semibold">Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={slotForm.date}
                  onChange={(e) => setSlotForm({ ...slotForm, date: e.target.value })}
                  required
                />
              </div>
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small fw-semibold">Start</label>
                  <input
                    type="time"
                    className="form-control"
                    value={slotForm.start_time}
                    onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })}
                    required
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-semibold">End</label>
                  <input
                    type="time"
                    className="form-control"
                    value={slotForm.end_time}
                    onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })}
                    required
                  />
                </div>
              </div>
              <button type="submit" className="btn nx-btn-primary">Add Slot</button>
            </form>
          </div>
          <div className="col-lg-8">
            <div className="nx-surface p-3">
              <h5 className="fw-bold mb-3">Published Slots ({slots.length})</h5>
              <div className="table-responsive">
                <table className="table table-sm align-middle small">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Window</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slots.slice(0, 25).map((sl) => (
                      <tr key={sl.id}>
                        <td>{sl.date}</td>
                        <td>{formatTime(sl.start_time)} – {formatTime(sl.end_time)}</td>
                        <td><StatusBadge status={sl.is_booked ? 'completed' : 'confirmed'} /></td>
                        <td>
                          {!sl.is_booked && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={async () => {
                                await bookingAPI.deleteSlot(sl.id);
                                loadAll();
                              }}
                            >
                              Delete
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="row g-4">
          <div className="col-lg-5">
            <form onSubmit={handleUploadDoc} className="nx-surface p-4 d-grid gap-3">
              <h5 className="fw-bold mb-0">Submit Verification Document</h5>
              <select
                className="form-select"
                value={docForm.document_type}
                onChange={(e) => setDocForm({ ...docForm, document_type: e.target.value })}
              >
                <option value="business_license">Business License</option>
                <option value="id_proof">Government ID Proof</option>
                <option value="certification">Trade Certification</option>
                <option value="tax_document">Tax Registration</option>
              </select>
              <input
                type="text"
                className="form-control"
                placeholder="Document Title"
                value={docForm.title}
                onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
                required
              />
              <input
                type="file"
                className="form-control"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setDocForm({ ...docForm, file: e.target.files?.[0] || null })}
                required
              />
              <button type="submit" className="btn nx-btn-accent">Upload Document</button>
            </form>
          </div>
          <div className="col-lg-7">
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">Submitted Documents</h5>
              {documents.length === 0 ? (
                <p className="small text-muted mb-0">No documents uploaded yet.</p>
              ) : (
                <div className="d-grid gap-2">
                  {documents.map((doc) => (
                    <div key={doc.id} className="p-3 border rounded-3 d-flex justify-content-between align-items-center">
                      <div>
                        <div className="fw-semibold small">{doc.title}</div>
                        <div className="small text-muted">{doc.document_type} &middot; {formatDate(doc.uploaded_at)}</div>
                      </div>
                      <StatusBadge status={doc.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="nx-surface p-4">
          <h5 className="fw-bold mb-3">Customer Reviews</h5>
          {reviews.length === 0 ? (
            <p className="small text-muted mb-0">No customer reviews yet.</p>
          ) : (
            <div className="d-grid gap-3">
              {reviews.map((r) => (
                <div key={r.id} className="p-3 border rounded-3">
                  <div className="d-flex justify-content-between">
                    <strong>{r.title || r.service_name}</strong>
                    <span className="text-warning">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="small mb-2">{r.comment}</p>
                  {r.provider_reply ? (
                    <div className="small p-2 rounded bg-light text-dark">
                      <strong>Your Reply:</strong> {r.provider_reply}
                    </div>
                  ) : (
                    <div className="input-group input-group-sm mt-2">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Write a public reply..."
                        value={replyMap[r.id] || ''}
                        onChange={(e) => setReplyMap({ ...replyMap, [r.id]: e.target.value })}
                      />
                      <button type="button" className="btn nx-btn-primary" onClick={() => handleReplyReview(r.id)}>
                        Reply
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="nx-surface p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">Provider Notifications</h5>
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

      {activeTab === 'profile' && profile && (
        <form onSubmit={handleSaveProfile} className="nx-surface p-4 row g-3">
          <h5 className="fw-bold mb-1">Business Profile Settings</h5>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Business Name</label>
            <input
              type="text"
              className="form-control"
              value={profile.business_name}
              onChange={(e) => setProfile({ ...profile, business_name: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">City</label>
            <input
              type="text"
              className="form-control"
              value={profile.city}
              onChange={(e) => setProfile({ ...profile, city: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Experience (Years)</label>
            <input
              type="number"
              className="form-control"
              value={profile.experience_years}
              onChange={(e) => setProfile({ ...profile, experience_years: e.target.value })}
            />
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">Service Area</label>
            <input
              type="text"
              className="form-control"
              value={profile.service_area}
              onChange={(e) => setProfile({ ...profile, service_area: e.target.value })}
            />
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">Bio</label>
            <textarea
              rows="3"
              className="form-control"
              value={profile.bio}
              onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            />
          </div>
          <div className="col-12">
            <button type="submit" className="btn nx-btn-primary">Save Business Profile</button>
          </div>
        </form>
      )}
    </DashboardLayout>
  );
}
