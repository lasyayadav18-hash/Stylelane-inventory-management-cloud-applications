# StyleLane — Multi-Role Fashion E-Commerce & Inventory Management System

A complete, responsive, full-stack luxury fashion e-commerce platform and inventory management system featuring **four isolated user roles**: **Admin**, **Manager**, **Vendor**, and **Customer**.

> **Note:** The workspace folder was empty when initialized, so this project was freshly architected and built end-to-end with **React 18 + TypeScript + Tailwind CSS + Recharts** on the frontend and **Node.js + Express + Built-in SQLite (`node:sqlite`)** on the backend. Zero external database server is required.

---

## Key Features

- **Role-Based Access Control (4 Roles)**
  - Secure email/password auth with `scrypt` per-user salted hashing & signed HMAC-SHA256 HttpOnly cookie / Bearer tokens.
  - Forgot & reset password flow (with demo reset link preview when SMTP is unset).
  - Automatic role-based redirection after login and server-side + client-side route protection.
- **Luxury Customer Storefront**
  - **128 seeded fashion products** (126 approved + 2 pending Admin review) across **51 categories & subcategories**:
    - **Men (16 subcategories)**: T-Shirts, Shirts, Jeans, Trousers, Formal Wear, Casual Wear, Hoodies, Jackets, Shorts, Ethnic Wear, Shoes, Sandals, Watches, Wallets, Belts, Accessories.
    - **Women (19 subcategories)**: Sarees, Kurtis, Kurtas, Salwar Suits, Dresses, Tops, T-Shirts, Jeans, Leggings, Skirts, Trousers, Ethnic Wear, Western Wear, Nightwear, Handbags, Heels, Flats, Jewellery, Accessories.
    - **Additional**: Kids Wear, Footwear, Beauty and Accessories, Seasonal Collections.
  - Multi-facet filters (category, gender, price range, size, colour, brand, rating, discount, availability), live search dropdown, sorting, pagination.
  - Multi-image gallery, SKU, vendor info, live stock per variant, reviews & ratings, wishlist, shopping bag, coupon codes, delivery addresses.
- **Checkout & Payments (Razorpay-Ready)**
  - Supports **UPI, Debit Card, Credit Card, Net Banking, and Cash on Delivery (COD)**.
  - **Zero sensitive card data or CVV is ever stored.**
  - Automatic **Razorpay API mode** when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set in `.env`; otherwise runs in seamless **StyleLane Test Gateway** mode.
- **Atomic Inventory & Order Synchronization**
  - SQLite `BEGIN IMMEDIATE` transactions prevent overselling.
  - Automatic stock reduction on confirmed orders and automatic restoration on cancellations & verified returns.
  - Full stock movement audit trail, suppliers, purchase orders (`Receive Stock` updates live inventory), and low/out-of-stock notifications.
- **Dedicated Role Dashboards**
  - **Admin (`/admin`)**: Full KPIs, product & vendor approvals, categories, user/manager management, orders, returns, payments & refunds, vendor payouts, coupons, banners, activity logs, shipping/tax settings, SQLite database backups, PDF/Excel reports.
  - **Manager (`/manager`)**: Daily sales overview, products, stock adjustments, suppliers & POs, order fulfillment, returns/exchanges, customer/vendor directories, reports & PDF/Excel exports (cannot delete admins or edit critical system settings).
  - **Vendor (`/vendor`)**: Registration pending Admin approval, multi-image product upload & editing (strictly isolated to own store), own order preparation statuses, earnings & commission ledger, payout requests, returns, and sales reports.
  - **Customer (`/account`)**: Profile, password change, multiple delivery addresses, wishlist, order history & visual status tracker, cancellations, return/exchange requests, notifications.

---

## Demo Login Credentials

Use the quick-fill buttons on `/login` or enter these credentials directly:

| Role | Email | Password | Redirects To |
|---|---|---|---|
| **Admin** | `admin@stylelane.com` | `Admin@123` | `/admin` |
| **Manager** | `manager@stylelane.com` | `Manager@123` | `/manager` |
| **Vendor (Approved)** | `vendor@stylelane.com` | `Vendor@123` | `/vendor` |
| **Vendor (Pending)** | `velvet@stylelane.com` | `Vendor@123` | `/vendor` |
| **Customer** | `customer@stylelane.com` | `Customer@123` | `/` |

**Active Coupon Codes:** `WELCOME15`, `STYLE500`, `FESTIVE20`, `GOLD25`

---

## Running Locally

### Prerequisites
- **Node.js 22+** (verified on Node.js `v26.15.1` using native `node:sqlite`)

### Commands

```bash
# 1. Install dependencies (already done)
npm install

# 2. Optional: copy .env.example to .env and add Razorpay keys if desired
cp .env.example .env

# 3. Reset & re-seed demo database (optional; auto-seeds on first start)
npm run seed:reset

# 4. Run development mode (Express API on :5000 + Vite UI on :5173)
npm run dev

# 5. Production build & start (serves UI + API from :5000)
npm run build
npm start

# 6. Run automated API, RBAC, transaction, export & backup verification
# (while server is running on http://localhost:5000)
npm run test:api
```

> On Windows PowerShell where `npm.ps1` is blocked by execution policy, use `npm.cmd` (e.g., `npm.cmd run dev`).

---

## Production Deployment Notes

1. Copy `.env.example` to `.env`, set `NODE_ENV=production`, a strong `JWT_SECRET` (32+ random characters), and your `CLIENT_URL`.
2. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to activate live Razorpay HMAC-verified checkout.
3. Run `npm run build` then run `npm start` behind a reverse proxy (Nginx / Caddy / Cloud host) with HTTPS enabled.
4. Schedule periodic backups from **Admin → Settings & Backups** or copy `server/data/stylelane.db` safely using SQLite `VACUUM INTO`.
