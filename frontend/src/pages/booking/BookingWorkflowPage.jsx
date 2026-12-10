import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { bookingAPI, catalogAPI, paymentAPI } from '../../services/api';
import { extractErrorMessage, formatCurrency, formatTime } from '../../utils/formatters';

export default function BookingWorkflowPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshNotificationsCount } = useAuth();
  const { addToast } = useToast();

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [selectedPackageId, setSelectedPackageId] = useState(searchParams.get('package') || '');
  const [selectedProviderId, setSelectedProviderId] = useState(searchParams.get('provider') || '');
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slots, setSlots] = useState([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');

  const [serviceAddress, setServiceAddress] = useState('');
  const [city, setCity] = useState('New York');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash_on_service');

  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');

  // Module-specific state
  const [vehicleDetail, setVehicleDetail] = useState({
    vehicle_type: 'car',
    make: '',
    model: '',
    year: '2023',
    registration_number: '',
    fuel_type: 'Petrol',
    service_center_name: '',
  });
  const [eventDetail, setEventDetail] = useState({
    event_type: '',
    event_date: new Date().toISOString().slice(0, 10),
    venue_name: '',
    venue_address: '',
    guest_count: 50,
    estimated_budget: '500',
    custom_requirements: '',
  });
  const [deliveryDetail, setDeliveryDetail] = useState({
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

  // Confirmation & Online Payment Verification state
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [paymentSession, setPaymentSession] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  useEffect(() => {
    setLoading(true);
    catalogAPI.getService(slug)
      .then((res) => {
        const svc = res.data;
        setService(svc);
        if (!selectedProviderId && svc.providers?.length > 0) {
          setSelectedProviderId(String(svc.providers[0].provider_id));
        }
        if (svc.module_type === 'delivery') {
          setPaymentMethod('cash_on_delivery');
        }
        setEventDetail((prev) => ({ ...prev, event_type: svc.name }));
      })
      .catch(() => setService(null))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (user) {
      setDeliveryDetail((prev) => ({
        ...prev,
        sender_name: prev.sender_name || user.full_name || '',
        sender_phone: prev.sender_phone || user.phone || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (!selectedProviderId || !bookingDate) {
      setSlots([]);
      return;
    }
    bookingAPI.getAvailability({
      provider: selectedProviderId,
      date: bookingDate,
      available_only: 'true',
    })
      .then((res) => {
        const list = res.data || [];
        setSlots(list);
        setSelectedSlotId(list[0] ? String(list[0].id) : '');
      })
      .catch(() => setSlots([]));
  }, [selectedProviderId, bookingDate]);

  const subtotal = useMemo(() => {
    if (!service) return 0;
    let base = Number(service.base_price || 0);
    if (selectedPackageId) {
      const pkg = service.packages?.find((p) => String(p.id) === String(selectedPackageId));
      if (pkg) base = Number(pkg.price);
    } else if (selectedProviderId) {
      const prov = service.providers?.find((p) => String(p.provider_id) === String(selectedProviderId));
      if (prov) base = Number(prov.custom_price);
    }
    if (service.module_type === 'delivery') {
      const weight = Math.max(1, Number(deliveryDetail.package_weight_kg || 1));
      base += (weight - 1) * 3.5;
    }
    return Number(base.toFixed(2));
  }, [service, selectedPackageId, selectedProviderId, deliveryDetail.package_weight_kg]);

  const taxable = Math.max(0, subtotal - couponDiscount);
  const tax = Number((taxable * 0.08).toFixed(2));
  const total = Number((taxable + tax).toFixed(2));

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      const res = await paymentAPI.validateCoupon({
        code: couponCode.trim(),
        subtotal,
        service_id: service.id,
      });
      setCouponDiscount(Number(res.data.discount_amount));
      setAppliedCoupon(res.data.code);
      addToast(`Coupon ${res.data.code} applied (-${formatCurrency(res.data.discount_amount)}).`);
    } catch (err) {
      setCouponDiscount(0);
      setAppliedCoupon('');
      addToast(extractErrorMessage(err, 'Invalid coupon code.'), 'error');
    }
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Please sign in as a customer to complete your booking.', 'info');
      navigate('/login', { state: { from: `/book/${slug}` } });
      return;
    }
    if (user.role === 'provider') {
      addToast('Providers cannot place bookings from a provider account. Please use a customer account.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        service_id: service.id,
        package_id: selectedPackageId ? Number(selectedPackageId) : null,
        provider_id: selectedProviderId ? Number(selectedProviderId) : null,
        availability_slot_id: selectedSlotId ? Number(selectedSlotId) : null,
        booking_date: bookingDate,
        service_address:
          service.module_type === 'delivery'
            ? deliveryDetail.pickup_address || serviceAddress || 'Pickup Address'
            : serviceAddress,
        city: service.module_type === 'delivery' ? deliveryDetail.pickup_city || city : city,
        postal_code: postalCode,
        notes,
        coupon_code: appliedCoupon,
        payment_method: paymentMethod,
      };

      if (service.module_type === 'vehicle') {
        payload.vehicle_detail = vehicleDetail;
      } else if (service.module_type === 'event') {
        payload.event_detail = eventDetail;
      } else if (service.module_type === 'delivery') {
        payload.delivery_detail = deliveryDetail;
      }

      const res = await bookingAPI.create(payload);
      setConfirmedBooking(res.data);
      refreshNotificationsCount();
      addToast(`Booking ${res.data.booking_reference} created!`);

      if (paymentMethod === 'online') {
        const payInit = await paymentAPI.initiate(res.data.id);
        setPaymentSession(payInit.data);
      }
    } catch (err) {
      addToast(extractErrorMessage(err, 'Unable to create booking.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOnlinePayment = async (outcome = 'success') => {
    if (!paymentSession) return;
    setVerifyingPayment(true);
    try {
      const res = await paymentAPI.verify({
        transaction_reference: paymentSession.payment.transaction_reference,
        signature: paymentSession.verification_challenge,
        outcome,
      });
      setPaymentSession((prev) => ({ ...prev, payment: res.data.payment, completed: true }));
      const refreshed = await bookingAPI.get(confirmedBooking.id);
      setConfirmedBooking(refreshed.data);
      refreshNotificationsCount();
      addToast('Payment verified and booking confirmed!');
    } catch (err) {
      addToast(extractErrorMessage(err, 'Payment verification failed.'), 'error');
    } finally {
      setVerifyingPayment(false);
    }
  };

  if (loading) return <LoadingSpinner text="Preparing booking workflow..." />;
  if (!service) {
    return (
      <div className="container py-5 text-center">
        <h3>Service unavailable</h3>
        <Link to="/services" className="btn nx-btn-primary mt-2">Browse Services</Link>
      </div>
    );
  }

  // Confirmation Screen
  if (confirmedBooking) {
    return (
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-lg-8">
            <div className="nx-surface p-4 p-md-5">
              <div className="text-center mb-4">
                <i className="bi bi-check-circle-fill text-success display-4" />
                <h2 className="fw-bold mt-2">Booking Confirmed Reference</h2>
                <p className="mb-1">
                  Reference: <code className="fs-5 fw-bold">{confirmedBooking.booking_reference}</code>
                </p>
                {confirmedBooking.delivery_shipment && (
                  <p className="mb-0">
                    Tracking ID:{' '}
                    <Link
                      to={`/delivery/track?id=${confirmedBooking.delivery_shipment.tracking_id}`}
                      className="fw-bold"
                    >
                      {confirmedBooking.delivery_shipment.tracking_id}
                    </Link>
                  </p>
                )}
              </div>

              {paymentSession && !paymentSession.completed && (
                <div className="alert alert-warning border mb-4">
                  <div className="fw-bold mb-1">
                    <i className="bi bi-shield-lock me-2" />
                    {paymentSession.mode_label}
                  </div>
                  <p className="small mb-3">
                    Transaction <code>{paymentSession.payment.transaction_reference}</code> for{' '}
                    <strong>{formatCurrency(paymentSession.payment.amount)}</strong> is awaiting server-side verification.
                    {paymentSession.is_simulation && ' (Simulation Mode: no real card is charged.)'}
                  </p>
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      disabled={verifyingPayment}
                      onClick={() => handleVerifyOnlinePayment('success')}
                    >
                      {verifyingPayment ? 'Verifying...' : 'Verify & Complete Test Payment'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      disabled={verifyingPayment}
                      onClick={() => handleVerifyOnlinePayment('failed')}
                    >
                      Simulate Failed Payment
                    </button>
                  </div>
                </div>
              )}

              {paymentSession?.completed && (
                <div className="alert alert-success mb-4 small">
                  <i className="bi bi-patch-check-fill me-2" />
                  Verified Receipt: <strong>{paymentSession.payment.receipt_number}</strong> &middot; Paid{' '}
                  {formatCurrency(paymentSession.payment.amount)}
                </div>
              )}

              <div className="row g-3 small border-top border-bottom py-3 mb-4">
                <div className="col-sm-6">
                  <div className="text-muted">Service</div>
                  <div className="fw-semibold">{confirmedBooking.service_name}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Provider</div>
                  <div className="fw-semibold">{confirmedBooking.provider_name || 'NEXORA Assigned'}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Scheduled Date &amp; Time</div>
                  <div className="fw-semibold">
                    {confirmedBooking.booking_date}{' '}
                    {confirmedBooking.start_time ? `at ${formatTime(confirmedBooking.start_time)}` : ''}
                  </div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Total Amount</div>
                  <div className="fw-bold">{formatCurrency(confirmedBooking.total_amount)}</div>
                </div>
              </div>

              <div className="d-flex flex-wrap justify-content-center gap-2">
                <Link to="/customer/dashboard" className="btn nx-btn-primary">
                  Go to Customer Dashboard
                </Link>
                <Link to="/services" className="btn nx-btn-outline">
                  Book Another Service
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <div className="mb-4">
        <span className="nx-badge-accent">{service.category_name}</span>
        <h1 className="h2 fw-bold mt-2 mb-1">Book {service.name}</h1>
        <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
          Complete the details below. Available slots are locked atomically to prevent double bookings.
        </p>
      </div>

      <form onSubmit={handleConfirmBooking}>
        <div className="row g-4">
          <div className="col-lg-8 d-grid gap-4">
            {/* Step 1: Package & Provider */}
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">1. Select Package &amp; Verified Provider</h5>
              <div className="row g-3">
                {service.packages?.length > 0 && (
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Service Package (Optional)</label>
                    <select
                      className="form-select"
                      value={selectedPackageId}
                      onChange={(e) => setSelectedPackageId(e.target.value)}
                    >
                      <option value="">Standard Service ({formatCurrency(service.base_price)})</option>
                      {service.packages.map((pkg) => (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.name} — {formatCurrency(pkg.price)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Verified Provider</label>
                  <select
                    className="form-select"
                    value={selectedProviderId}
                    onChange={(e) => setSelectedProviderId(e.target.value)}
                  >
                    <option value="">Auto-assign NEXORA Verified Partner</option>
                    {service.providers?.map((p) => (
                      <option key={p.provider_id} value={p.provider_id}>
                        {p.business_name} ({p.city}) — {formatCurrency(p.custom_price)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2: Date & Time Slot */}
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">2. Schedule Date &amp; Available Time Slot</h5>
              <div className="row g-3">
                <div className="col-md-5">
                  <label className="form-label small fw-semibold">Preferred Date</label>
                  <input
                    type="date"
                    className="form-control"
                    min={new Date().toISOString().slice(0, 10)}
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-7">
                  <label className="form-label small fw-semibold">Available Time Slots</label>
                  {slots.length === 0 ? (
                    <div className="p-2 border rounded small" style={{ color: 'var(--nx-text-muted)' }}>
                      {selectedProviderId
                        ? 'No fixed slots published for this date; flexible dispatch request will be submitted.'
                        : 'Select a provider above to view live bookable time slots.'}
                    </div>
                  ) : (
                    <div className="d-flex flex-wrap gap-2">
                      {slots.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlotId(String(slot.id))}
                          className={`btn btn-sm ${
                            String(selectedSlotId) === String(slot.id)
                              ? 'nx-btn-accent'
                              : 'nx-btn-outline'
                          }`}
                        >
                          {formatTime(slot.start_time)} – {formatTime(slot.end_time)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Step 3: Module-Specific Details */}
            {service.module_type === 'vehicle' && (
              <div className="nx-surface p-4">
                <h5 className="fw-bold mb-3">3. Vehicle Details</h5>
                <div className="row g-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Vehicle Type</label>
                    <select
                      className="form-select"
                      value={vehicleDetail.vehicle_type}
                      onChange={(e) => setVehicleDetail({ ...vehicleDetail, vehicle_type: e.target.value })}
                    >
                      <option value="car">Sedan / Hatchback</option>
                      <option value="bike">Two-Wheeler / Bike</option>
                      <option value="suv">SUV / MPV</option>
                      <option value="ev">Electric Vehicle</option>
                      <option value="commercial">Commercial</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Make *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Toyota, Honda"
                      value={vehicleDetail.make}
                      onChange={(e) => setVehicleDetail({ ...vehicleDetail, make: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Model *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Camry, Civic"
                      value={vehicleDetail.model}
                      onChange={(e) => setVehicleDetail({ ...vehicleDetail, model: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Registration Number *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. TX-9821-NX"
                      value={vehicleDetail.registration_number}
                      onChange={(e) => setVehicleDetail({ ...vehicleDetail, registration_number: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Fuel Type</label>
                    <input
                      type="text"
                      className="form-control"
                      value={vehicleDetail.fuel_type}
                      onChange={(e) => setVehicleDetail({ ...vehicleDetail, fuel_type: e.target.value })}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Model Year</label>
                    <input
                      type="number"
                      className="form-control"
                      value={vehicleDetail.year}
                      onChange={(e) => setVehicleDetail({ ...vehicleDetail, year: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}

            {service.module_type === 'event' && (
              <div className="nx-surface p-4">
                <h5 className="fw-bold mb-3">3. Event Specification &amp; Inquiry</h5>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Event Type *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={eventDetail.event_type}
                      onChange={(e) => setEventDetail({ ...eventDetail, event_type: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Event Date *</label>
                    <input
                      type="date"
                      className="form-control"
                      value={eventDetail.event_date}
                      onChange={(e) => setEventDetail({ ...eventDetail, event_date: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Venue Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Grand Ballroom / Residence"
                      value={eventDetail.venue_name}
                      onChange={(e) => setEventDetail({ ...eventDetail, venue_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Guest Count *</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      value={eventDetail.guest_count}
                      onChange={(e) => setEventDetail({ ...eventDetail, guest_count: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Budget ($) *</label>
                    <input
                      type="number"
                      min="50"
                      className="form-control"
                      value={eventDetail.estimated_budget}
                      onChange={(e) => setEventDetail({ ...eventDetail, estimated_budget: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label small fw-semibold">Custom Package Requirements</label>
                    <textarea
                      rows="2"
                      className="form-control"
                      placeholder="Theme colors, catering dietary notes, stage specs..."
                      value={eventDetail.custom_requirements}
                      onChange={(e) => setEventDetail({ ...eventDetail, custom_requirements: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}

            {service.module_type === 'delivery' && (
              <div className="nx-surface p-4">
                <h5 className="fw-bold mb-3">3. Parcel &amp; Dispatch Details</h5>
                <div className="row g-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Delivery Type</label>
                    <select
                      className="form-select"
                      value={deliveryDetail.delivery_type}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, delivery_type: e.target.value })}
                    >
                      <option value="local_parcel">Local Parcel Delivery</option>
                      <option value="same_day">Same-Day Delivery</option>
                      <option value="document">Document Delivery</option>
                      <option value="package_pickup">Package Pickup</option>
                      <option value="business">Business Delivery</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Package Weight (kg) *</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      className="form-control"
                      value={deliveryDetail.package_weight_kg}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, package_weight_kg: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Package Contents</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Documents, electronics..."
                      value={deliveryDetail.package_description}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, package_description: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Sender Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.sender_name}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, sender_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Sender Phone *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.sender_phone}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, sender_phone: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-8">
                    <label className="form-label small fw-semibold">Pickup Address *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.pickup_address}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, pickup_address: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Pickup City *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.pickup_city}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, pickup_city: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Receiver Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.receiver_name}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, receiver_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Receiver Phone *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.receiver_phone}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, receiver_phone: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-8">
                    <label className="form-label small fw-semibold">Delivery Address *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.delivery_address}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, delivery_address: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Delivery City *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={deliveryDetail.delivery_city}
                      onChange={(e) => setDeliveryDetail({ ...deliveryDetail, delivery_city: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Address & Payment Method */}
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">
                {['vehicle', 'event', 'delivery'].includes(service.module_type) ? '4.' : '3.'} Service Location &amp; Payment Method
              </h5>
              {service.module_type !== 'delivery' && (
                <div className="row g-3 mb-3">
                  <div className="col-md-12">
                    <label className="form-label small fw-semibold">Service Address *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Street address, apartment or suite"
                      value={serviceAddress}
                      onChange={(e) => setServiceAddress(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">City *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">Postal Code</label>
                    <input
                      type="text"
                      className="form-control"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="mb-3">
                <label className="form-label small fw-semibold">Additional Instructions (Optional)</label>
                <textarea
                  rows="2"
                  className="form-control"
                  placeholder="Gate code, parking info, preferred products..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <label className="form-label small fw-semibold">Select Payment Method</label>
              <div className="row g-2">
                <div className="col-md-4">
                  <label className="d-flex align-items-center gap-2 p-3 border rounded-3 cursor-pointer h-100">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cash_on_service"
                      checked={paymentMethod === 'cash_on_service'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="small fw-semibold">Cash on Service</span>
                  </label>
                </div>
                <div className="col-md-4">
                  <label className="d-flex align-items-center gap-2 p-3 border rounded-3 cursor-pointer h-100">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cash_on_delivery"
                      checked={paymentMethod === 'cash_on_delivery'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="small fw-semibold">Cash on Delivery</span>
                  </label>
                </div>
                <div className="col-md-4">
                  <label className="d-flex align-items-center gap-2 p-3 border rounded-3 cursor-pointer h-100">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="online"
                      checked={paymentMethod === 'online'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="small fw-semibold">Online Payment (Verified)</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Price Review Sidebar */}
          <div className="col-lg-4">
            <div className="nx-surface p-4 position-sticky" style={{ top: '86px' }}>
              <h5 className="fw-bold mb-3">Booking Summary</h5>
              <div className="d-flex gap-3 align-items-center pb-3 mb-3 border-bottom">
                <img
                  src={service.image_url}
                  alt={service.name}
                  className="rounded-3"
                  style={{ width: '64px', height: '64px', objectFit: 'cover' }}
                />
                <div>
                  <div className="fw-bold">{service.name}</div>
                  <div className="small text-muted">{service.category_name}</div>
                </div>
              </div>

              <div className="input-group input-group-sm mb-3">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Promo code (e.g. NEXORA15)"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                />
                <button type="button" className="btn nx-btn-outline" onClick={handleValidateCoupon}>
                  Apply
                </button>
              </div>

              <div className="d-grid gap-2 small mb-3">
                <div className="d-flex justify-content-between">
                  <span className="text-muted">Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="d-flex justify-content-between text-success">
                    <span>Discount ({appliedCoupon})</span>
                    <span>-{formatCurrency(couponDiscount)}</span>
                  </div>
                )}
                <div className="d-flex justify-content-between">
                  <span className="text-muted">Service Tax (8%)</span>
                  <span>{formatCurrency(tax)}</span>
                </div>
                <div className="d-flex justify-content-between fw-bold fs-5 pt-2 border-top">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="btn nx-btn-accent w-100 py-2"
                disabled={submitting}
              >
                {submitting ? 'Confirming Booking...' : 'Confirm & Place Booking'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
