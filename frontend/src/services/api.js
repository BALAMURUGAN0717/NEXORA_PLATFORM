import axios from 'axios';

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '/api';
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (parsed.pathname === '' || parsed.pathname === '/') {
        return `${raw}/api`;
      }
    } catch {
      // keep trimmed raw string if URL parsing fails
    }
  }
  return raw;
}

const API_BASE_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT access token on every request if stored
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nexora_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Transparent access token refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry) {
      const refresh = localStorage.getItem('nexora_refresh_token');
      if (refresh && !original.url?.includes('/auth/login')) {
        original._retry = true;
        try {
          const res = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, { refresh });
          const newAccess = res.data.access;
          localStorage.setItem('nexora_access_token', newAccess);
          if (res.data.refresh) {
            localStorage.setItem('nexora_refresh_token', res.data.refresh);
          }
          original.headers.Authorization = `Bearer ${newAccess}`;
          return api(original);
        } catch {
          localStorage.removeItem('nexora_access_token');
          localStorage.removeItem('nexora_refresh_token');
        }
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (data) => api.post('/auth/login/', data),
  registerCustomer: (data) => api.post('/auth/register/', data),
  registerProvider: (data) => api.post('/auth/register/provider/', data),
  logout: (refresh) => api.post('/auth/logout/', { refresh }),
  me: () => api.get('/auth/me/'),
  updateMe: (data) => api.patch('/auth/me/', data),
  changePassword: (data) => api.post('/auth/change-password/', data),
  forgotPassword: (email) => api.post('/auth/forgot-password/', { email }),
  resetPassword: (data) => api.post('/auth/reset-password/', data),
};

export const catalogAPI = {
  getCategories: () => api.get('/categories/'),
  getCategory: (slug) => api.get(`/categories/${slug}/`),
  createCategory: (data) => api.post('/categories/', data),
  updateCategory: (slug, data) => api.patch(`/categories/${slug}/`, data),
  deleteCategory: (slug) => api.delete(`/categories/${slug}/`),
  getServices: (params) => api.get('/services/', { params }),
  getService: (slug) => api.get(`/services/${slug}/`),
  createService: (data) => api.post('/services/', data),
  updateService: (slug, data) => api.patch(`/services/${slug}/`, data),
  deleteService: (slug) => api.delete(`/services/${slug}/`),
  getSuggestions: (q) => api.get('/services/suggestions/', { params: { q } }),
  getPackages: (params) => api.get('/packages/', { params }),
  createPackage: (data) => api.post('/packages/', data),
  deletePackage: (id) => api.delete(`/packages/${id}/`),
  getOffers: () => api.get('/offers/'),
  createOffer: (data) => api.post('/offers/', data),
  deleteOffer: (id) => api.delete(`/offers/${id}/`),
};

export const providerAPI = {
  listPublic: (params) => api.get('/providers/', { params }),
  getPublic: (id) => api.get(`/providers/${id}/`),
  getMyProfile: () => api.get('/providers/me/profile/'),
  updateMyProfile: (data) => api.patch('/providers/me/profile/', data),
  getMyDocuments: () => api.get('/providers/me/documents/'),
  uploadDocument: (formData) =>
    api.post('/providers/me/documents/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteDocument: (id) => api.delete(`/providers/me/documents/${id}/`),
  getMyServices: () => api.get('/providers/me/services/'),
  upsertMyService: (data) => api.post('/providers/me/services/', data),
  deleteMyService: (id) => api.delete(`/providers/me/services/${id}/`),
  adminListAll: (params) => api.get('/providers/admin/all/', { params }),
  adminVerify: (id, data) => api.post(`/providers/admin/${id}/verify/`, data),
};

export const customerAPI = {
  getProfile: () => api.get('/customers/profile/'),
  updateProfile: (data) => api.patch('/customers/profile/', data),
  getWishlist: () => api.get('/customers/wishlist/'),
  toggleWishlist: (serviceId) => api.post('/customers/wishlist/', { service: serviceId }),
  getRecentlyViewed: () => api.get('/customers/recently-viewed/'),
  adminListAll: (params) => api.get('/customers/admin/all/', { params }),
  adminToggleStatus: (userId, is_active) =>
    api.patch(`/customers/admin/${userId}/status/`, { is_active }),
};

export const bookingAPI = {
  getAvailability: (params) => api.get('/availability/', { params }),
  getMySlots: () => api.get('/availability/mine/'),
  createSlot: (data) => api.post('/availability/', data),
  deleteSlot: (id) => api.delete(`/availability/${id}/`),
  list: (params) => api.get('/bookings/', { params }),
  get: (id) => api.get(`/bookings/${id}/`),
  create: (data) => api.post('/bookings/', data),
  action: (id, data) => api.post(`/bookings/${id}/action/`, data),
  getInvoice: (id) => api.get(`/bookings/${id}/invoice/`),
  updateVehicleStage: (bookingId, service_progress) =>
    api.patch(`/bookings/${bookingId}/vehicle-stage/`, { service_progress }),
};

export const deliveryAPI = {
  list: () => api.get('/deliveries/'),
  create: (data) => api.post('/deliveries/', data),
  addEvent: (id, data) => api.post(`/deliveries/${id}/events/`, data),
  track: (trackingId) => api.get(`/tracking/${encodeURIComponent(trackingId)}/`),
};

export const paymentAPI = {
  list: () => api.get('/payments/'),
  initiate: (booking_id) => api.post('/payments/initiate/', { booking_id }),
  verify: (data) => api.post('/payments/verify/', data),
  getReceipt: (id) => api.get(`/payments/${id}/receipt/`),
  validateCoupon: (data) => api.post('/payments/coupons/validate/', data),
  listCoupons: () => api.get('/payments/coupons/'),
  createCoupon: (data) => api.post('/payments/coupons/', data),
  deleteCoupon: (id) => api.delete(`/payments/coupons/${id}/`),
  listRefunds: () => api.get('/payments/refunds/'),
  processRefund: (id, action) => api.post(`/payments/refunds/${id}/process/`, { action }),
};

export const reviewAPI = {
  list: (params) => api.get('/reviews/', { params }),
  create: (data) => api.post('/reviews/', data),
  reply: (id, provider_reply) => api.post(`/reviews/${id}/reply/`, { provider_reply }),
  moderate: (id, is_published) => api.patch(`/reviews/${id}/moderate/`, { is_published }),
  remove: (id) => api.delete(`/reviews/${id}/moderate/`),
};

export const notificationAPI = {
  list: (params) => api.get('/notifications/', { params }),
  markRead: (id) => api.post(`/notifications/${id}/read/`),
  markAllRead: () => api.post('/notifications/mark-all-read/'),
};

export const dashboardAPI = {
  customer: () => api.get('/dashboard/customer/'),
  provider: () => api.get('/dashboard/provider/'),
  admin: () => api.get('/dashboard/admin/'),
};

export const supportAPI = {
  getFaqs: () => api.get('/support/faqs/'),
  createFaq: (data) => api.post('/support/faqs/', data),
  deleteFaq: (id) => api.delete(`/support/faqs/${id}/`),
  listTickets: (params) => api.get('/support/tickets/', { params }),
  createTicket: (data) => api.post('/support/tickets/', data),
  updateTicket: (id, data) => api.patch(`/support/tickets/${id}/`, data),
};

export default api;
