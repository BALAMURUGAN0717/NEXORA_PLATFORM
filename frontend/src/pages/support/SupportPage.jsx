import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { supportAPI } from '../../services/api';
import { extractErrorMessage, formatDate } from '../../utils/formatters';

export default function SupportPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [faqs, setFaqs] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState({
    subject: '',
    category: 'booking',
    priority: 'medium',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const faqRes = await supportAPI.getFaqs();
      setFaqs(faqRes.data.results || faqRes.data || []);
      if (user) {
        const tktRes = await supportAPI.listTickets();
        setTickets(tktRes.data.results || tktRes.data || []);
      }
    } catch {
      // handled cleanly
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await supportAPI.createTicket(form);
      addToast('Support ticket submitted!');
      setForm({ subject: '', category: 'booking', priority: 'medium', description: '' });
      loadData();
    } catch (err) {
      addToast(extractErrorMessage(err, 'Failed to submit ticket.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="mb-4">
        <h1 className="h2 fw-bold mb-1">NEXORA Support Center &amp; FAQs</h1>
        <p className="small mb-0" style={{ color: 'var(--nx-text-muted)' }}>
          Browse verified answers or open a tracked support ticket with our operations team.
        </p>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="nx-surface p-4 mb-4">
            <h5 className="fw-bold mb-3">Frequently Asked Questions</h5>
            <div className="accordion" id="supportFaqAccordion">
              {faqs.map((faq, idx) => (
                <div className="accordion-item mb-2 border rounded-3 overflow-hidden" key={faq.id}>
                  <h2 className="accordion-header">
                    <button
                      className={`accordion-button fw-semibold ${idx !== 0 ? 'collapsed' : ''}`}
                      type="button"
                      data-bs-toggle="collapse"
                      data-bs-target={`#supportFaq${faq.id}`}
                    >
                      {faq.question}
                    </button>
                  </h2>
                  <div
                    id={`supportFaq${faq.id}`}
                    className={`accordion-collapse collapse ${idx === 0 ? 'show' : ''}`}
                    data-bs-parent="#supportFaqAccordion"
                  >
                    <div className="accordion-body small" style={{ color: 'var(--nx-text-muted)' }}>
                      {faq.answer}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="nx-surface p-4 mb-4">
            <h5 className="fw-bold mb-3">Submit a Support Ticket</h5>
            {!user ? (
              <div className="text-center py-3">
                <p className="small mb-3" style={{ color: 'var(--nx-text-muted)' }}>
                  Sign in to link tickets directly to your bookings and receive live status updates.
                </p>
                <Link to="/login" className="btn nx-btn-primary btn-sm">Sign In to Submit Ticket</Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="d-grid gap-3">
                <div>
                  <label className="form-label small fw-semibold">Subject *</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    required
                  />
                </div>
                <div className="row g-2">
                  <div className="col-6">
                    <label className="form-label small fw-semibold">Category</label>
                    <select
                      className="form-select"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    >
                      <option value="booking">Booking Issue</option>
                      <option value="payment">Payment &amp; Refund</option>
                      <option value="delivery">Delivery &amp; Tracking</option>
                      <option value="provider">Provider Quality</option>
                      <option value="account">Account &amp; Access</option>
                      <option value="other">General Inquiry</option>
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold">Priority</label>
                    <select
                      className="form-select"
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="form-label small fw-semibold">Description *</label>
                  <textarea
                    rows="3"
                    className="form-control"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    required
                  />
                </div>
                <button type="submit" className="btn nx-btn-accent" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Support Ticket'}
                </button>
              </form>
            )}
          </div>

          {user && tickets.length > 0 && (
            <div className="nx-surface p-4">
              <h5 className="fw-bold mb-3">Your Support Tickets</h5>
              <div className="d-grid gap-3">
                {tickets.map((t) => (
                  <div key={t.id} className="p-3 border rounded-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <code className="small fw-bold">{t.ticket_number}</code>
                      <StatusBadge status={t.status} />
                    </div>
                    <div className="fw-semibold small">{t.subject}</div>
                    <p className="small mb-1" style={{ color: 'var(--nx-text-muted)' }}>{t.description}</p>
                    {t.admin_response && (
                      <div className="p-2 rounded bg-light text-dark small mt-2">
                        <strong>Support Reply:</strong> {t.admin_response}
                      </div>
                    )}
                    <div className="small text-muted mt-1">{formatDate(t.created_at)}</div>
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
