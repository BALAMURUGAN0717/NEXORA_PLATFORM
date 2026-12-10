# NEXORA — Multi-Service Booking & Management Platform

**Tagline:** *One Platform. Every Service. Zero Hassle.*

NEXORA is a full-stack multi-service booking and management platform built with **React JS + Bootstrap 5** on the frontend, **Python + Django + Django REST Framework** on the backend, and **MySQL** as the primary relational database.

---

## 1. Technology Stack
- **Frontend:** HTML5, CSS3, JavaScript (ES6+), Bootstrap 5, React 19, Axios, React Router, React Context API
- **Backend:** Python 3.12+, Django, Django REST Framework, SimpleJWT, django-cors-headers, PyMySQL
- **Database:** MySQL 8.0 (`utf8mb4`, `STRICT_TRANS_TABLES`)

---

## 2. Project Folder Structure
```text
NEXORA/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/ (images, icons, logos)
│   │   ├── components/ (common, navbar, footer, cards, forms, modals)
│   │   ├── layouts/
│   │   ├── pages/ (home, services, booking, authentication, customer, provider, admin, delivery, support)
│   │   ├── context/ (AuthContext, ThemeContext, ToastContext)
│   │   ├── hooks/
│   │   ├── services/ (Axios API client)
│   │   ├── utils/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── .env.example
├── backend/
│   ├── config/
│   ├── accounts/
│   ├── customers/
│   ├── providers/
│   ├── services/
│   ├── bookings/
│   ├── deliveries/
│   ├── payments/
│   ├── reviews/
│   ├── notifications/
│   ├── dashboard/
│   ├── support/
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── database/
│   ├── schema_documentation.md
│   └── seed_data/
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_DESIGN.md
│   └── TESTING_REPORT.md
├── README.md
└── .gitignore
```

---

## 3. MySQL Installation & Database Setup
1. Install MySQL Server 8.0 and start the MySQL service on port `3306`.
2. Create the database and user:
   ```sql
   CREATE DATABASE IF NOT EXISTS nexora_db
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;

   CREATE USER IF NOT EXISTS 'nexora_user'@'localhost' IDENTIFIED BY 'your-strong-password';
   GRANT ALL PRIVILEGES ON nexora_db.* TO 'nexora_user'@'localhost';
   FLUSH PRIVILEGES;
   ```

---

## 4. Backend Setup (Python / Django)
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit backend/.env with your MySQL credentials and DJANGO_SECRET_KEY
```

### Run Migrations & Seed Data
```bash
cd backend
python manage.py migrate
python manage.py seed_nexora
```

*(Note: If MySQL Server is temporarily unavailable in an offline dev environment, setting `USE_SQLITE_FALLBACK=True` in `backend/.env` lets you run local migrations and automated tests against SQLite.)*

### Start Backend Server
```bash
cd backend
python manage.py runserver 127.0.0.1:8000
```

---

## 5. Frontend Setup (React / Vite / Bootstrap 5)
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser.

For a production bundle:
```bash
cd frontend
npm run build
```

---

## 6. Demo Accounts (`seed_nexora`)
| Role | Email | Password | Dashboard Route |
| --- | --- | --- | --- |
| **Customer** | `customer@nexora.com` | `NexoraUser@123` | `/customer/dashboard` |
| **Provider (Verified)** | `provider@nexora.com` | `NexoraPro@123` | `/provider/dashboard` |
| **Admin** | `admin@nexora.com` | `NexoraAdmin@123` | `/admin/dashboard` |

- Sample Delivery Tracking ID: `NXD-DEMO2026` (at `/delivery/track`)
- Sample Promo Coupons: `NEXORA15`, `HOME20`, `GLOW10`, `FIRST50`

---

## 7. Running Automated Tests
### Backend Django Checks & Tests
```bash
cd backend
python manage.py check
python manage.py test -v 2
```
*(Or with `USE_SQLITE_FALLBACK=True` if MySQL is not running locally.)*

### Frontend Production Build Verification
```bash
cd frontend
npm run build
```

---

## 8. Documentation
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Database Architecture & ER Design](docs/DATABASE_DESIGN.md)
- [Schema Documentation](database/schema_documentation.md)
- [Testing & QA Report](docs/TESTING_REPORT.md)

---

## 9. Troubleshooting
- **OperationalError (2003) Can't connect to MySQL server:** Ensure MySQL Server is running on `127.0.0.1:3306` and `backend/.env` matches your database credentials.
- **CORS or 401 errors in Frontend:** Ensure backend runs on `127.0.0.1:8000` and `CORS_ALLOWED_ORIGINS` includes `http://localhost:5173`.
- **Payment Simulation Mode:** When `PAYMENT_GATEWAY_KEY` and `PAYMENT_GATEWAY_SECRET` are empty in `backend/.env`, NEXORA runs in clearly labeled `simulation_test` mode using server-issued HMAC verification challenges (no real charge occurs).
