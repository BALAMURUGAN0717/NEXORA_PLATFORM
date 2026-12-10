# NEXORA Database Architecture & ER Design

## 1. Design Principles
- **Engine**: MySQL 8.0 (`InnoDB`, `utf8mb4` character set, `STRICT_TRANS_TABLES` SQL mode).
- **Normalization**: 3NF relational structure separating identity (`nexora_users`), role profiles (`nexora_customer_profiles`, `nexora_provider_profiles`), catalog (`nexora_service_categories`, `nexora_services`, `nexora_service_packages`), scheduling (`nexora_availability_slots`), core transactions (`nexora_bookings`, `nexora_payments`), and module-specific extensions (`nexora_vehicles`, `nexora_event_details`, `nexora_delivery_shipments`).
- **Auditability**: `nexora_booking_status_history` and `nexora_tracking_events` maintain append-only timelines for bookings and deliveries.

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o| CUSTOMER_PROFILE : has
    USER ||--o| PROVIDER_PROFILE : has
    USER ||--o{ BOOKING : places
    USER ||--o{ WISHLIST : saves
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ SUPPORT_TICKET : opens

    PROVIDER_PROFILE ||--o{ PROVIDER_DOCUMENT : submits
    PROVIDER_PROFILE ||--o{ PROVIDER_SERVICE : offers
    PROVIDER_PROFILE ||--o{ AVAILABILITY_SLOT : defines
    PROVIDER_PROFILE ||--o{ BOOKING : fulfills

    SERVICE_CATEGORY ||--o{ SERVICE : contains
    SERVICE ||--o{ SERVICE_PACKAGE : offers
    SERVICE ||--o{ PROVIDER_SERVICE : provided_by
    SERVICE ||--o{ BOOKING : booked_in

    AVAILABILITY_SLOT ||--o{ BOOKING : reserves
    BOOKING ||--o{ BOOKING_ITEM : contains
    BOOKING ||--o{ BOOKING_STATUS_HISTORY : tracks
    BOOKING ||--o| VEHICLE : extends_vehicle
    BOOKING ||--o| EVENT_DETAIL : extends_event
    BOOKING ||--o| DELIVERY_SHIPMENT : extends_delivery
    BOOKING ||--o{ PAYMENT : paid_via
    BOOKING ||--o| REVIEW : reviewed_by

    DELIVERY_SHIPMENT ||--o{ TRACKING_EVENT : logs
    PAYMENT ||--o{ REFUND : refunded_by
    COUPON ||--o{ BOOKING : discounts
```

## 3. MySQL Setup Commands
```sql
CREATE DATABASE IF NOT EXISTS nexora_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'nexora_user'@'localhost' IDENTIFIED BY 'change-me-db-password';
GRANT ALL PRIVILEGES ON nexora_db.* TO 'nexora_user'@'localhost';
FLUSH PRIVILEGES;
```
