# NEXORA MySQL Schema Documentation

## Overview
NEXORA uses a normalized relational MySQL schema (`utf8mb4` / `STRICT_TRANS_TABLES`) managed by Django migrations across 10 domain applications (`accounts`, `customers`, `providers`, `services`, `bookings`, `deliveries`, `payments`, `reviews`, `notifications`, `support`).

## Table Inventory

| Table Name | App | Purpose | Key Constraints / Indexes |
| --- | --- | --- | --- |
| `nexora_users` | `accounts` | Custom user model with role (`customer`, `provider`, `admin`) | `UNIQUE(email)`, `INDEX(role, is_active)` |
| `nexora_customer_profiles` | `customers` | Customer defaults, theme preference, loyalty points | `UNIQUE(user_id)` |
| `nexora_wishlists` | `customers` | Saved/wishlisted services | `UNIQUE(customer_id, service_id)` |
| `nexora_recently_viewed_services` | `customers` | Per-customer service view history | `UNIQUE(customer_id, service_id)` |
| `nexora_provider_profiles` | `providers` | Business profile, verification status, ratings | `UNIQUE(user_id)`, `INDEX(verification_status, city)` |
| `nexora_provider_documents` | `providers` | Uploaded verification documents | `FK(provider_id)` |
| `nexora_service_categories` | `services` | 5 core service modules (`home`, `vehicle`, `event`, `delivery`, `beauty`) | `UNIQUE(slug)`, `UNIQUE(module_type)` |
| `nexora_services` | `services` | Bookable services within categories | `UNIQUE(slug)`, `INDEX(category_id, is_active)` |
| `nexora_service_packages` | `services` | Tiered packages for a service | `UNIQUE(service_id, name)` |
| `nexora_provider_services` | `services` | Provider-to-service offerings and custom pricing | `UNIQUE(provider_id, service_id)` |
| `nexora_offers` | `services` | Promotional banners and offers | `INDEX(is_active)` |
| `nexora_availability_slots` | `bookings` | Provider bookable time windows | `UNIQUE(provider_id, date, start_time, end_time)` |
| `nexora_bookings` | `bookings` | Master booking record across all 5 modules | `UNIQUE(booking_reference)`, `INDEX(provider_id, booking_date, status)` |
| `nexora_booking_items` | `bookings` | Line items for receipts & invoices | `FK(booking_id)` |
| `nexora_booking_status_history` | `bookings` | Full audit trail of status transitions | `FK(booking_id)` |
| `nexora_vehicles` | `bookings` | Vehicle service details & progress stage | `UNIQUE(booking_id)` |
| `nexora_event_details` | `bookings` | Event planning specs & inquiry status | `UNIQUE(booking_id)` |
| `nexora_delivery_shipments` | `deliveries` | Delivery parcel metadata & tracking status | `UNIQUE(tracking_id)` |
| `nexora_tracking_events` | `deliveries` | Timestamped simulated tracking milestones | `FK(shipment_id)` |
| `nexora_coupons` | `payments` | Discount rules and usage counters | `UNIQUE(code)` |
| `nexora_payments` | `payments` | Payment records (no raw card data stored) | `UNIQUE(transaction_reference)`, `UNIQUE(receipt_number)` |
| `nexora_refunds` | `payments` | Refund workflow tied to verified payments | `UNIQUE(refund_reference)` |
| `nexora_reviews` | `reviews` | Verified customer ratings & reviews | `UNIQUE(booking_id)` |
| `nexora_notifications` | `notifications` | User alerts & booking reminders | `INDEX(user_id, is_read)` |
| `nexora_support_tickets` | `support` | Support inquiries linked optionally to bookings | `UNIQUE(ticket_number)` |
| `nexora_faqs` | `support` | Active FAQ entries | `INDEX(is_active)` |

## Concurrency & Integrity Guarantees
- **Double-Booking Prevention**: `AvailabilitySlot` rows are locked via `SELECT ... FOR UPDATE` inside `transaction.atomic()` during booking creation and rescheduling, combined with overlap checks on active bookings.
- **Monetary Precision**: All prices, taxes, discounts, totals, and refunds use `DECIMAL(10, 2)` or `DECIMAL(12, 2)`.
- **Security**: No plaintext passwords or payment card numbers are ever persisted.
