# NEXORA REST API Documentation

Base URL: `http://127.0.0.1:8000/api`  
Authentication: JWT Bearer (`Authorization: Bearer <access_token>`) and Django Session + CSRF.

## 1. Health Check
- `GET /api/health/` — Returns service status and version.

## 2. Authentication (`/api/auth/`)
- `GET /api/auth/csrf/` — Issue CSRF token cookie.
- `POST /api/auth/register/` — Register a new Customer (`email`, `username`, `first_name`, `last_name`, `phone`, `password`, `confirm_password`, `city`, `default_address`).
- `POST /api/auth/register/provider/` — Register a new Provider (`email`, `username`, `first_name`, `last_name`, `phone`, `business_name`, `city`, `state`, `service_area`, `experience_years`, `bio`, `password`, `confirm_password`).
- `POST /api/auth/login/` — Authenticate via email & password; returns `user` + `tokens` (`access`, `refresh`).
- `POST /api/auth/logout/` — Blacklists `refresh` token and clears session.
- `POST /api/auth/token/refresh/` — Refresh expired access token.
- `GET / PATCH /api/auth/me/` — Retrieve or update current authenticated user profile.
- `POST /api/auth/change-password/` — Update password (`current_password`, `new_password`, `confirm_password`).
- `POST /api/auth/forgot-password/` — Sends password reset link via Django email backend.
- `POST /api/auth/reset-password/` — Confirms reset (`uid`, `token`, `new_password`, `confirm_password`).

## 3. Categories, Services, Packages & Offers
- `GET /api/categories/` — List active service categories (5 modules). `POST` (Admin only).
- `GET /api/categories/<slug>/` — Retrieve category details. `PATCH` / `DELETE` (Admin only).
- `GET /api/services/` — Search & filter services (`q`, `category`, `location`, `min_price`, `max_price`, `min_rating`, `provider`, `date`, `popular`, `sort`, `page`, `page_size`). `POST` (Admin only).
- `GET /api/services/suggestions/?q=...` — Live autocomplete suggestions across services, categories, and cities.
- `GET /api/services/<slug>/` — Service detail with packages, verified provider offerings, and logs `RecentlyViewedService` for customers. `PATCH` / `DELETE` (Admin only).
- `GET /api/packages/` — List service packages (`?service=<id>`). `POST` / `PATCH` / `DELETE` (Admin only).
- `GET /api/offers/` — List promotional offers. `POST` / `PATCH` / `DELETE` (Admin only).

## 4. Providers (`/api/providers/`)
- `GET /api/providers/` — Public list of **approved** providers (`?featured=true`, `?city=`, `?category=`, `?q=`).
- `GET /api/providers/<id>/` — Public profile of an approved provider.
- `GET / PATCH /api/providers/me/profile/` — Provider self-profile management (`IsProvider`).
- `GET / POST /api/providers/me/documents/` — Upload/list verification documents (`IsProvider`).
- `DELETE /api/providers/me/documents/<pk>/` — Remove uploaded document (`IsProvider`).
- `GET / POST /api/providers/me/services/` — Add/update provider custom pricing & services (`IsProvider`).
- `PATCH / DELETE /api/providers/me/services/<pk>/` — Modify/remove provider offering (`IsProvider`).
- `GET /api/providers/admin/all/` — List all providers including pending/suspended (`IsAdminRole`).
- `POST /api/providers/admin/<pk>/verify/` — `approve`, `reject`, or `suspend` provider (`IsAdminRole`).
- `POST /api/providers/admin/documents/<pk>/review/` — Review individual provider documents (`IsAdminRole`).

## 5. Customers (`/api/customers/`)
- `GET / PATCH /api/customers/profile/` — Customer profile settings (`IsCustomer`).
- `GET / POST /api/customers/wishlist/` — List or toggle service in wishlist (`IsAuthenticated`).
- `DELETE /api/customers/wishlist/<service_id>/` — Remove service from wishlist.
- `GET /api/customers/recently-viewed/` — Customer's recently viewed services.
- `GET /api/customers/admin/all/` — List all customers with spend & count (`IsAdminRole`).
- `PATCH /api/customers/admin/<user_id>/status/` — Activate/suspend customer (`IsAdminRole`).

## 6. Availability & Bookings (`/api/availability/`, `/api/bookings/`)
- `GET /api/availability/` — Public available slots for approved providers (`?provider=`, `?date=`, `?available_only=true`).
- `POST /api/availability/` — Create slot (`IsProvider`).
- `GET /api/availability/mine/` — Provider's own slots (`IsProvider`).
- `DELETE /api/availability/<pk>/` — Delete unbooked slot (`IsProvider`).
- `GET / POST /api/bookings/` — List role-scoped bookings or create booking atomically with `select_for_update()` double-booking guard. Supports nested `vehicle_detail`, `event_detail`, and `delivery_detail`.
- `GET /api/bookings/<pk>/` — Booking detail (owner customer, assigned provider, or admin).
- `POST /api/bookings/<pk>/action/` — Lifecycle transitions: `accept`, `reject`, `start`, `complete`, `cancel`, `reschedule`.
- `GET /api/bookings/<pk>/invoice/` — Itemized invoice JSON.
- `PATCH /api/bookings/<booking_id>/vehicle-stage/` — Update vehicle service progress (`scheduled`, `inspection`, `servicing`, `quality_check`, `ready_for_pickup`, `completed`).

## 7. Deliveries & Simulated Tracking (`/api/deliveries/`, `/api/tracking/`)
- `GET / POST /api/deliveries/` — List shipments or create parcel shipment with automated weight-based charge calculation.
- `POST /api/deliveries/<pk>/events/` — Append timestamped tracking milestone (`shipment_created`, `pickup_scheduled`, `picked_up`, `in_transit`, `out_for_delivery`, `delivered`, `cancelled`) (`IsAdminRole` or assigned provider).
- `GET /api/tracking/<tracking_id>/` — Public milestone tracking lookup (explicitly labeled backend-simulated tracking, not live GPS).

## 8. Payments, Coupons & Refunds (`/api/payments/`)
- `GET /api/payments/` — List payments scoped by role.
- `POST /api/payments/initiate/` — Create payment order and server-signed HMAC verification challenge.
- `POST /api/payments/verify/` — Server-side HMAC signature verification (`gateway_sandbox` or `simulation_test` mode).
- `GET /api/payments/<pk>/receipt/` — Verified payment receipt.
- `GET / POST /api/payments/coupons/` — List active coupons; `POST` (Admin only).
- `POST /api/payments/coupons/validate/` — Preview coupon discount (`code`, `subtotal`, `service_id`).
- `GET / POST /api/payments/refunds/` — List or request refunds.
- `POST /api/payments/refunds/<pk>/process/` — `process` or `reject` refund (`IsAdminRole`).

## 9. Reviews, Notifications, Support & Dashboards
- `GET / POST /api/reviews/` — Public published reviews or create review for a completed booking.
- `POST /api/reviews/<pk>/reply/` — Provider reply to review (`IsProvider`).
- `PATCH / DELETE /api/reviews/<pk>/moderate/` — Admin moderation (`IsAdminRole`).
- `GET /api/notifications/` — List user notifications & unread count.
- `POST /api/notifications/mark-all-read/` & `/api/notifications/<pk>/read/` — Mark read.
- `GET / POST /api/support/faqs/` — Public FAQs (`POST` Admin only).
- `GET / POST /api/support/tickets/` — List or open support ticket.
- `PATCH /api/support/tickets/<pk>/` — Admin update ticket status & response.
- `GET /api/dashboard/customer/` — Real-DB customer stats, reminders, activities (`IsCustomer`).
- `GET /api/dashboard/provider/` — Real-DB provider stats, earnings, incoming requests (`IsProvider`).
- `GET /api/dashboard/admin/` — Real-DB platform analytics, monthly revenue, category breakdown (`IsAdminRole`).
