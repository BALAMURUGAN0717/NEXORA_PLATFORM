import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { deliveryAPI } from '../../services/api';
import { extractErrorMessage, formatCurrency, formatDate } from '../../utils/formatters';

const TRACKING_STEPS = [
  { key: 'shipment_created', label: 'Order Confirmed', icon: 'bi-check2-square' },
  { key: 'pickup_scheduled', label: 'Pickup Scheduled', icon: 'bi-calendar-event' },
  { key: 'picked_up', label: 'Package Picked Up', icon: 'bi-box-arrow-up' },
  { key: 'in_transit', label: 'In Transit', icon: 'bi-truck' },
  { key: 'reached_destination_hub', label: 'Reached Destination Hub', icon: 'bi-building' },
  { key: 'out_for_delivery', label: 'Out for Delivery', icon: 'bi-geo-alt' },
  { key: 'delivered', label: 'Delivered', icon: 'bi-house-check' },
];

export default function DeliveryTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { addToast } = useToast();

  const [trackingId, setTrackingId] = useState(searchParams.get('id') || 'NXD-DEMO2026');
  const [shipment, setShipment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newParcel, setNewParcel] = useState({
    delivery_type: 'local_parcel',
    sender_name: '',
    sender_phone: '',
    pickup_address: '',
    pickup_city: 'New York',
    receiver_name: '',
    receiver_phone: '',
    delivery_address: '',
    delivery_city: 'New York',
    package_weight_kg: '1.5',
    package_description: '',
  });

  const lookupTracking = async (idToFind) => {
    const clean = (idToFind || '').trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await deliveryAPI.track(clean);
      setShipment(res.data);
      setSearchParams({ id: res.data.tracking_id });
    } catch (err) {
      setShipment(null);
      setError(extractErrorMessage(err, 'Tracking ID not found.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    lookupTracking(trackingId);
  }, []);

  const handleCreateShipment = async (e) => {
    e.preventDefault();
    try {
      const res = await deliveryAPI.create(newParcel);
      addToast(`Shipment ${res.data.tracking_id} created!`);
      setShowCreateForm(false);
      setTrackingId(res.data.tracking_id);
      setShipment(res.data);
      setSearchParams({ id: res.data.tracking_id });
    } catch (err) {
      addToast(extractErrorMessage(err, 'Failed to create shipment.'), 'error');
    }
  };

  const activeIdx = shipment
    ? TRACKING_STEPS.findIndex((s) => s.key === shipment.current_status)
    : -1;

  return (
    <div className="container py-4 py-lg-5">
      <div className="row g-4">
        <div className="col-lg-10 mx-auto">
          <div className="text-center mb-4">
            <span className="nx-badge-accent mb-2 d-inline-block">
              Backend-Simulated Milestone Tracking (Not Live GPS)
            </span>
            <h1 className="h2 fw-bold">NEXORA Delivery Tracking</h1>
            <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
              Enter your NXD tracking ID (sample: <code>NXD-DEMO2026</code>) to inspect simulated dispatch milestones and delivery estimates.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupTracking(trackingId);
            }}
            className="nx-surface p-3 mb-4"
          >
            <div className="row g-2 align-items-center">
              <div className="col-sm-9">
                <div className="input-group">
                  <span className="input-group-text bg-transparent border-0">
                    <i className="bi bi-box-seam" />
                  </span>
                  <input
                    type="text"
                    className="form-control border-0 shadow-none"
                    placeholder="Enter Tracking ID (e.g. NXD-DEMO2026)"
                    value={trackingId}
                    onChange={(e) => setTrackingId(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-sm-3 d-grid">
                <button type="submit" className="btn nx-btn-accent" disabled={loading}>
                  {loading ? 'Searching...' : 'Track Parcel'}
                </button>
              </div>
            </div>
          </form>

          {user && (
            <div className="d-flex justify-content-end mb-3">
              <button
                type="button"
                className="btn btn-sm nx-btn-outline"
                onClick={() => setShowCreateForm((v) => !v)}
              >
                <i className="bi bi-plus-circle me-1" />
                {showCreateForm ? 'Close Dispatch Form' : 'Quick Create Parcel Shipment'}
              </button>
            </div>
          )}

          {showCreateForm && (
            <form onSubmit={handleCreateShipment} className="nx-surface p-4 mb-4">
              <h5 className="fw-bold mb-3">Create New Delivery Shipment</h5>
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Delivery Type</label>
                  <select
                    className="form-select form-select-sm"
                    value={newParcel.delivery_type}
                    onChange={(e) => setNewParcel({ ...newParcel, delivery_type: e.target.value })}
                  >
                    <option value="local_parcel">Local Parcel Delivery</option>
                    <option value="same_day">Same-Day Delivery</option>
                    <option value="document">Document Delivery</option>
                    <option value="package_pickup">Package Pickup</option>
                    <option value="business">Business Delivery</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    className="form-control form-control-sm"
                    value={newParcel.package_weight_kg}
                    onChange={(e) => setNewParcel({ ...newParcel, package_weight_kg: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Contents</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={newParcel.package_description}
                    onChange={(e) => setNewParcel({ ...newParcel, package_description: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Sender Name *"
                    value={newParcel.sender_name}
                    onChange={(e) => setNewParcel({ ...newParcel, sender_name: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Sender Phone *"
                    value={newParcel.sender_phone}
                    onChange={(e) => setNewParcel({ ...newParcel, sender_phone: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-8">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Pickup Address *"
                    value={newParcel.pickup_address}
                    onChange={(e) => setNewParcel({ ...newParcel, pickup_address: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Pickup City *"
                    value={newParcel.pickup_city}
                    onChange={(e) => setNewParcel({ ...newParcel, pickup_city: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Receiver Name *"
                    value={newParcel.receiver_name}
                    onChange={(e) => setNewParcel({ ...newParcel, receiver_name: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Receiver Phone *"
                    value={newParcel.receiver_phone}
                    onChange={(e) => setNewParcel({ ...newParcel, receiver_phone: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-8">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Delivery Address *"
                    value={newParcel.delivery_address}
                    onChange={(e) => setNewParcel({ ...newParcel, delivery_address: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Delivery City *"
                    value={newParcel.delivery_city}
                    onChange={(e) => setNewParcel({ ...newParcel, delivery_city: e.target.value })}
                    required
                  />
                </div>
              </div>
              <button type="submit" className="btn nx-btn-primary btn-sm mt-3">
                Generate Tracking ID &amp; Schedule Pickup
              </button>
            </form>
          )}

          {error && <div className="alert alert-danger">{error}</div>}

          {shipment && (
            <div className="nx-surface p-3 p-md-4">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 mb-3 border-bottom">
                <div>
                  <span className="small text-muted d-block">Tracking Number</span>
                  <h4 className="fw-bold mb-0">{shipment.tracking_id}</h4>
                </div>
                <div className="text-sm-end">
                  <StatusBadge status={shipment.current_status} />
                  <div className="small text-muted mt-1">{shipment.tracking_mode}</div>
                </div>
              </div>

              {/* 7-Stage Animated Milestone Bar */}
              {shipment.current_status !== 'cancelled' && (
                <div className="row g-2 mb-4 text-center">
                  {TRACKING_STEPS.map((step, i) => {
                    const done = i <= activeIdx;
                    const isCurrent = i === activeIdx;
                    return (
                      <div className="col-6 col-sm-4 col-lg" key={step.key}>
                        <div
                          className="p-2 rounded-3 border small h-100 d-flex flex-column justify-content-center align-items-center"
                          style={{
                            backgroundColor: done ? 'rgba(255, 138, 50, 0.14)' : 'transparent',
                            borderColor: isCurrent ? 'var(--nx-orange)' : done ? 'rgba(255, 138, 50, 0.5)' : 'var(--nx-border)',
                          }}
                        >
                          <i
                            className={`bi ${done ? step.icon : 'bi-circle'} fs-5 mb-1`}
                            style={{ color: done ? 'var(--nx-orange)' : 'var(--nx-text-muted)' }}
                          />
                          <span style={{ fontSize: '0.72rem' }} className="fw-semibold">
                            {step.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="row g-3 small mb-4">
                <div className="col-sm-6">
                  <div className="text-muted">From</div>
                  <div className="fw-semibold">{shipment.sender_name} ({shipment.pickup_city})</div>
                  <div className="text-muted">{shipment.pickup_address}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">To</div>
                  <div className="fw-semibold">{shipment.receiver_name} ({shipment.delivery_city})</div>
                  <div className="text-muted">{shipment.delivery_address}</div>
                </div>
                <div className="col-6 col-sm-3">
                  <div className="text-muted">Service Type</div>
                  <div className="fw-semibold">{shipment.delivery_type_label}</div>
                </div>
                <div className="col-6 col-sm-3">
                  <div className="text-muted">Weight</div>
                  <div className="fw-semibold">{shipment.package_weight_kg} kg</div>
                </div>
                <div className="col-6 col-sm-3">
                  <div className="text-muted">Estimated Delivery</div>
                  <div className="fw-semibold">
                    {shipment.estimated_delivery_date ? formatDate(shipment.estimated_delivery_date) : 'Pending'}
                  </div>
                </div>
                <div className="col-6 col-sm-3">
                  <div className="text-muted">Delivery Charge</div>
                  <div className="fw-semibold">{formatCurrency(shipment.delivery_charge)}</div>
                </div>
              </div>

              <h6 className="fw-bold mb-3">Simulated Dispatch History</h6>
              <div className="nx-timeline">
                {(shipment.tracking_events || []).map((ev) => (
                  <div className="nx-timeline-item" key={ev.id}>
                    <div className="d-flex flex-wrap justify-content-between gap-2">
                      <strong className="small">{ev.status_label} &mdash; {ev.location}</strong>
                      <span className="small text-muted">
                        {new Date(ev.event_time).toLocaleString()}
                      </span>
                    </div>
                    <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
                      {ev.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
