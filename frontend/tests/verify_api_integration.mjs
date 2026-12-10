import axios from 'axios';

const BASE = 'http://127.0.0.1:5173/api';
const client = axios.create({ baseURL: BASE });

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function run() {
  // 1. Public catalog, filters, suggestions, tracking, FAQs
  const health = await client.get('/health/');
  assert(health.status === 200 && health.data.status === 'ok', 'Health check failed');

  const cats = await client.get('/categories/');
  assert(cats.data.count === 5, `Expected 5 categories, got ${cats.data.count}`);

  const svcs = await client.get('/services/', { params: { page_size: 100 } });
  assert(svcs.data.count === 67, `Expected 67 services, got ${svcs.data.count}`);

  const filtered = await client.get('/services/', {
    params: { category: 'home-services', q: 'AC', min_price: 50, max_price: 160, sort: 'price_asc' },
  });
  assert(filtered.data.count >= 3, 'Filtered AC services count invalid');

  const suggest = await client.get('/services/suggestions/', { params: { q: 'Car' } });
  assert(suggest.data.services.length > 0, 'Suggestions failed');

  const detail = await client.get('/services/ac-repair/');
  assert(detail.data.is_verified === true && detail.data.related_services.length > 0, 'Service detail incomplete');

  const track = await client.get('/tracking/NXD-DEMO2026/');
  assert(track.data.tracking_id === 'NXD-DEMO2026' && track.data.tracking_events.length >= 4, 'Tracking lookup failed');

  const faqs = await client.get('/support/faqs/');
  assert((faqs.data.results || faqs.data).length >= 5, 'FAQs failed');

  // 2. Role Logins & Dashboards (Customer, Provider, Admin)
  const roles = [
    ['customer@nexora.com', 'NexoraUser@123', '/dashboard/customer/'],
    ['provider@nexora.com', 'NexoraPro@123', '/dashboard/provider/'],
    ['admin@nexora.com', 'NexoraAdmin@123', '/dashboard/admin/'],
  ];
  const tokens = {};
  for (const [email, password, dashPath] of roles) {
    const login = await client.post('/auth/login/', { email, password });
    assert(login.status === 200 && login.data.tokens.access, `Login failed for ${email}`);
    tokens[email] = login.data.tokens;
    const dash = await client.get(dashPath, {
      headers: { Authorization: `Bearer ${login.data.tokens.access}` },
    });
    assert(dash.status === 200 && dash.data.stats, `Dashboard failed for ${email}`);
  }

  // 3. Unauthorized role checks (Customer must get 403 on Admin dashboard)
  let got403 = false;
  try {
    await client.get('/dashboard/admin/', {
      headers: { Authorization: `Bearer ${tokens['customer@nexora.com'].access}` },
    });
  } catch (err) {
    got403 = err.response?.status === 403;
  }
  assert(got403, 'Customer was not blocked from admin dashboard');

  // 4. Coupon validation
  const coup = await client.post('/payments/coupons/validate/', {
    code: 'NEXORA15',
    subtotal: 100,
    service_id: detail.data.id,
  });
  assert(coup.data.valid === true && Number(coup.data.discount_amount) === 15, 'Coupon validation failed');

  // 5. Admin temporary service CRUD (create -> update -> delete)
  const adminHdr = { headers: { Authorization: `Bearer ${tokens['admin@nexora.com'].access}` } };
  const created = await client.post(
    '/services/',
    {
      category: cats.data.results[0].id,
      name: 'Axios Smoke Test Service',
      slug: 'axios-smoke-test-service',
      short_description: 'Temporary integration check',
      description: 'Temporary integration check',
      base_price: '45.00',
    },
    adminHdr
  );
  assert(created.status === 201, 'Admin create service failed');
  const updated = await client.patch(
    '/services/axios-smoke-test-service/',
    { base_price: '49.00' },
    adminHdr
  );
  assert(updated.status === 200 && updated.data.base_price === '49.00', 'Admin update service failed');
  const deleted = await client.delete('/services/axios-smoke-test-service/', adminHdr);
  assert(deleted.status === 204, 'Admin delete service failed');

  console.log('ALL AXIOS + VITE PROXY INTEGRATION CHECKS PASSED!');
}

run().catch((err) => {
  console.error('INTEGRATION TEST FAILED:', err.response?.status, err.response?.data || err.message);
  process.exit(1);
});
