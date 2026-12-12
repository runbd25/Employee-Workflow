# RunBD — HR & Attendance Hub

A modern, production-grade **Employee Management & Daily Attendance System** built for **RunBD** using React, TypeScript, Tailwind CSS v4, Supabase, and Google Sheets webhook automation.

---

## Key Features & Implemented Changes

### 1. RunBD Branding & Favicon Suite
- Branded across the login screen, sidebar navigation, page metadata (`index.html`), and printable reports using the official **RunBD** logo (`/assets/aistudio/logo_24b51984.png`).
- Full browser/device favicon support in `public/`: `favicon.ico`, `favicon.png` (192x192), `favicon-32x32.png`, and `apple-touch-icon.png` (180x180), plus OpenGraph and Twitter social meta tags.

### 2. Fixed Single-Admin Authentication
- Replaced the initial multi-step admin signup flow with a streamlined **Admin Login** split-screen (`src/components/AuthScreen.tsx`) backed by `src/services/auth.ts`.
- Uses fixed single-administrator credentials:
  - **Username / Email:** `admin@runbd` (case-insensitive, trimmed)
  - **Password:** `Run@#26BD` (strictly case-sensitive, with show/hide toggle)
- Persists authenticated session state in `localStorage` (`workforce_admin_session_v1`) across reloads and supports clean logout from the sidebar or Settings view.

### 3. Clean Slate Architecture (Zero Dummy Data)
- Removed all pre-populated sample employees, fake attendance records, and placeholder metrics (`src/data/initialData.ts`).
- Starts cleanly with `0` employees and `0` attendance logs, displaying clear empty-state prompts across Dashboard, Daily Attendance, Employee Directory, and Notifications.

### 4. Official Office Shift Rules (10:00 AM – 7:00 PM)
- Configured the official office schedule to **10:00 AM – 7:00 PM** (**9 hours** scheduled shift) in `src/utils/attendanceUtils.ts` and `src/data/initialData.ts`.
- **Automatic Late Detection:** Checking in after **10:00 AM** (plus an optional configurable grace period in **Settings**, defaulting to `0` minutes) automatically flags the status as **Late**; at or before the cutoff marks **Present**.
- **Working Hours & Overtime Calculation:** Automatically computes daily worked hours and overtime (`+X.Xh OT`) beyond the 9-hour shift, along with quick `"Now"` Check-In / Check-Out action buttons.

### 5. Bangladeshi Taka (`BDT / ৳`) Currency & Analytics
- Standardized all compensation inputs, employee directory cards, detail modals, CSV exports, and department payroll breakdowns to **Bangladeshi Taka (`৳`)** via `formatBDT()`.
- Analytics view (`src/components/AnalyticsView.tsx`) provides live attendance rate cards, status distributions, and department headcount/payroll summaries.

### 6. Supabase Cloud Database & Real-Time Sync
- Integrated `@supabase/supabase-js` (`src/services/supabaseClient.ts`) connected to two PostgreSQL tables:
  - `employees` (`id`, `name`, `role`, `department`, `hired_date`, `email`, `phone`, `salary`, `address`, `status`, `photo_url`)
  - `attendance` (`id`, `employee_id`, `employee_name`, `date`, `status`, `check_in`, `check_out`, `working_hours`, `note`)
- Supports real-time CRUD (`select`, `insert`, `update`, `delete`), composite `(employee_id, date)` attendance upserts (with automatic fallback to `id` conflict key), live Supabase `postgres_changes` channel subscriptions, loading states, toast notifications, and automatic `localStorage` fallback when offline or unconfigured.
- Includes a **Test & Save** connection validator in Settings with RLS/missing-table diagnostics and a one-click copyable SQL Setup Guide.

### 7. Automatic Google Sheets Webhook Sync
- Implemented background webhook syncing (`src/services/googleSheets.ts`) using `Content-Type: text/plain;charset=utf-8` (with `no-cors` fallback for Apps Script 302 redirects) whenever:
  - A new employee is created (`type: "employee"` payload)
  - Daily attendance is saved, checked out, or manually pushed via **"Sync to Google Sheet"** (`type: "attendance"` payload)
- Includes a ready-to-paste **Google Apps Script** snippet in Settings.

### 8. Pre-Configured Hardcoded Integration Defaults
- Centralized default Supabase Project URL, Supabase Anon Public Key, and Google Apps Script Web App URL inside `src/config/integrations.ts` (`src/services/integrations.ts`).
- Works immediately out of the box on first launch without manual configuration.
- Supports optional `localStorage` overrides (`workforce_integrations_v1`) from Settings plus a **"Reset to Code Defaults"** button.

### 9. Employee Profile Photo Upload & Initials Fallback
- Added a **Profile Photo** uploader inside the Add/Edit Employee modal (`src/components/EmployeeModal.tsx`) with:
  - **Device File Upload (`JPG`, `PNG`, `WEBP`):** Client-side HTML5 Canvas resizing & JPEG compression (`src/utils/imageUtils.ts`) bounded to max `300x300px` at `0.75` quality so images stay lightweight across `localStorage`, Supabase `photo_url`, and webhooks.
  - **Optional Image URL Input:** Toggleable URL input for externally hosted avatars.
  - **Remove Photo:** One-click reset back to the initials avatar.
- Created `EmployeeAvatar.tsx` to render uploaded photos cleanly with automatic fallback to crisp initials badges (e.g., `TR`) across Employee Cards, Daily Attendance rows/cards, Employee Detail modal, and the Printable Report.

### 10. 1-Click Single-Page A4 Printable Attendance Report
- Added a **"Print Daily Report"** button inside the Daily Attendance view (`src/components/AttendanceView.tsx`) paired with `src/components/DailyAttendancePrintReport.tsx`.
- Configured `@page { size: A4 portrait; margin: 10mm; }` and `@media print` rules in `src/index.css` to hide navigation/controls and print a clean single-page register containing:
  - RunBD header, report date, official shift timing, and printed timestamp
  - Total Staff, Present, Late, Absent, and On Leave summary boxes
  - Tabular register (`SL`, Employee with avatar, Role & Department, Status badge, Check-In, Check-Out, Remarks / OT)
  - Prepared By / Approved By signature blocks

### 11. Enterprise SaaS UI Refactor & Full Mobile Responsiveness
- **Design System (`index.html`, `src/index.css`):** Adopted `Plus Jakarta Sans` and `JetBrains Mono` with `tabular-nums` across metrics, timestamps, dates, and `৳` figures on an off-white `#F8FAFC` canvas with `#FFFFFF` crisp `rounded-xl` / `border-slate-200/80` surfaces and an indigo/slate palette.
- **Streamlined Workspace Layout:** Replaced decorative hero banners and sidebar filler cards with a compact sticky `56px` top bar (`Header.tsx`), a clean `Dashboard Overview` action bar (`Dashboard.tsx`), `2x2` / `4-col` KPI cards, and an `8 + 4` 12-column analytics/breakdown grid.
- **Mobile & Tablet Ready (`360px` to `1440px+`):**
  - Collapsible slide-over navigation drawer below `1024px` (`lg:hidden`) with backdrop and auto-close on selection (`Sidebar.tsx`).
  - Expandable mobile search bar in `Header.tsx` to prevent header crowding.
  - Responsive mobile card list (`md:hidden`) alongside the full desktop attendance table (`hidden md:block`) in `AttendanceView.tsx`, with zero horizontal overflow across all tabs.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React icons
- **Database & Realtime:** Supabase (`@supabase/supabase-js`) + `localStorage` fallback
- **Automation:** Google Apps Script Webhook (`fetch` POST)
- **Testing:** Node.js built-in test runner (`node:test`) executed via `tsx`

---

## Project Structure

```text
├── index.html                          # Entry HTML, Google Fonts, favicons & SEO/OG tags
├── package.json                        # Scripts & dependencies
├── public/                             # RunBD logo & favicon assets
│   ├── apple-touch-icon.png
│   ├── favicon-32x32.png
│   ├── favicon.ico
│   ├── favicon.png
│   └── assets/aistudio/
└── src/
    ├── App.tsx                         # Root shell, auth gate, CRUD handlers, CSV export & global search
    ├── index.css                       # Tailwind v4 theme fonts & A4 print stylesheet
    ├── main.tsx                        # React mount point
    ├── types.ts                        # Shared TypeScript interfaces
    ├── config/
    │   └── integrations.ts             # Hardcoded default Supabase & Google Sheets URLs/keys
    ├── data/
    │   └── initialData.ts              # Clean-slate defaults, departments & 10 AM – 7 PM settings
    ├── components/
    │   ├── AnalyticsView.tsx           # Attendance rates & BDT payroll by department
    │   ├── AttendanceView.tsx          # Daily attendance controls, mobile cards & desktop table
    │   ├── AuthScreen.tsx              # Fixed single-admin login screen
    │   ├── DailyAttendancePrintReport.tsx # Single-page A4 printable attendance sheet
    │   ├── Dashboard.tsx               # KPI summary cards, 7-day trend chart & today's breakdown
    │   ├── EmployeeAvatar.tsx          # Photo avatar with automatic initials fallback
    │   ├── EmployeeDetailModal.tsx     # Employee profile details & recent attendance history
    │   ├── EmployeeList.tsx            # Searchable/filterable employee directory cards
    │   ├── EmployeeModal.tsx           # Add/Edit employee form with Canvas photo compression
    │   ├── Header.tsx                  # Sticky top bar, mobile menu trigger & expandable search
    │   ├── NotificationModal.tsx       # Live late-arrival, leave & daily summary alerts
    │   ├── SettingsView.tsx            # Company shift, integrations, SQL/Script guides & departments
    │   ├── Sidebar.tsx                 # Fixed desktop rail & mobile slide-over drawer
    │   └── Toast.tsx                   # Toast notification stack
    ├── services/
    │   ├── auth.ts                     # Single-admin credential check & session persistence
    │   ├── auth.test.ts                # Unit tests for auth & initials
    │   ├── googleSheets.ts             # Webhook payloads, POST sender & Apps Script snippet
    │   ├── integrations.ts             # Config loader, override persistence & defaults reset
    │   ├── integrations.test.ts        # Unit tests for config, Supabase mappers & webhooks
    │   ├── storage.ts                  # localStorage persistence helpers
    │   └── supabaseClient.ts           # Supabase client, CRUD queries, error helpers & SQL schema
    └── utils/
        ├── attendanceUtils.ts          # Shift hours, late detection, BDT formatting & print data
        ├── attendanceUtils.test.ts     # Unit tests for attendance & currency math
        ├── imageUtils.ts               # Client-side image validation & 300px Canvas compression
        └── imageUtils.test.ts          # Unit tests for image type & scaling logic
```

---

## Getting Started

### 1. Install Dependencies & Run Locally

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:3000`.

### 2. Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server on port `3000` |
| `npm run build` | Build production assets into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |

### 3. Run Unit Tests

```bash
npx --yes tsx --test \
  src/services/auth.test.ts \
  src/utils/attendanceUtils.test.ts \
  src/services/integrations.test.ts \
  src/utils/imageUtils.test.ts
```

---

## Cloud Setup Reference

Pre-configured endpoints are already embedded in `src/config/integrations.ts`. If connecting to a fresh Supabase project or Google Sheet, apply the two snippets below (also copyable directly inside **Settings -> Setup Guide**).

### Supabase SQL Schema

```sql
CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  department TEXT NOT NULL,
  hired_date DATE NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  salary NUMERIC DEFAULT 0,
  address TEXT DEFAULT '',
  status TEXT DEFAULT 'Active',
  photo_url TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS attendance (
  id TEXT PRIMARY KEY,
  employee_id TEXT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  date DATE NOT NULL,
  status TEXT NOT NULL,
  check_in TEXT,
  check_out TEXT,
  working_hours NUMERIC DEFAULT 0,
  note TEXT DEFAULT '',
  UNIQUE (employee_id, date)
);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE employees, attendance TO anon, authenticated;

ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all employees access" ON employees;
DROP POLICY IF EXISTS "Allow all attendance access" ON attendance;
CREATE POLICY "Allow all employees access" ON employees FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Allow all attendance access" ON attendance FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
```

### Google Apps Script Webhook (`doPost`)

```javascript
function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var data = JSON.parse(e.postData.contents);

  if (data.type === 'employee') {
    var empSheet = ss.getSheetByName('Employees') || ss.insertSheet('Employees');
    if (empSheet.getLastRow() === 0) {
      empSheet.appendRow(['ID', 'Name', 'Role', 'Department', 'Phone', 'Email', 'Salary (BDT)', 'Status']);
    }
    empSheet.appendRow([data.id, data.name, data.role, data.department, data.phone, data.email, data.salary, data.status]);
  } else if (data.type === 'attendance') {
    var attSheet = ss.getSheetByName('Attendance') || ss.insertSheet('Attendance');
    if (attSheet.getLastRow() === 0) {
      attSheet.appendRow(['Date', 'Employee Name', 'Status', 'Check In', 'Check Out', 'Working Hours', 'Note']);
    }
    attSheet.appendRow([data.date, data.employee_name, data.status, data.check_in, data.check_out, data.working_hours, data.note]);
  }

  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
```
