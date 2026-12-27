# ⚡ EV Charging Units Tracker - PWA & Google Sheets Backend

A Progressive Web App (PWA) tailored exactly to your EV Charging Excel workbook with:
- **1 Screen, 3 Meter Tabs** (`030260011297`, `030260011960`, `030260015442`)
- **Exact Excel Top Portion Dashboard**:
  - Battery Specs: Capacity (69.2 kWh), Home Efficiency (90.0%), AC Efficiency (85.0%)
  - KPI Summary Cards: **Total Net Energy (kWh)**, **Total Energy Wasted (kWh)**, and highlighted **Total Units Consumed (kWh)** (`#00B050`)
- **Live Exact Calculations**:
  - `% Added = (End% - Start%)`
  - `Net Battery = % Added * Battery Capacity`
  - `Efficiency = AC (85%) / Home (90%)`
  - `Heat Wastage = Units Consumed - Net Battery`
  - `Units Consumed = Net Battery / Efficiency`
- **Archive Entries Feature with Confirmation Dialog**:
  - Archive active charging sessions when settling bills, with clear confirmation prompt, item count & total units summary.
  - History viewer to review past settled batches anytime.
- **Offline PWA Support**: Installable on iPhone, Android, and Desktop via browser ("Add to Home Screen").
- **Google Sheets Two-Way Synchronization**: Direct Google Apps Script backend (`Code.gs`) that updates your Google Sheets workbook with exact formulas.

---

## 🚀 Quick Setup & Deployment

### 1. Host PWA on GitHub Pages (Free)
1. Push this folder to a GitHub repository (e.g. `ev-charging-tracker`).
2. On GitHub, go to **Settings** > **Pages**.
3. Under **Build and deployment**, select:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` / `root`
4. Click **Save**. Your PWA is live at `https://<your-username>.github.io/<repo-name>/`.
5. Open on mobile and tap **Add to Home Screen** to install as a native app.

---

### 2. Connect Google Sheets Backend (Google Apps Script)
1. Open your **Google Sheet** (or create a new blank one).
2. Click **Extensions** > **Apps Script**.
3. Copy all code from [`google-apps-script/Code.gs`](google-apps-script/Code.gs) and paste it into the editor.
4. Select `setupSpreadsheet` from the function dropdown and click **Run** (this will automatically format the 3 meter sheets + Archive sheet).
5. Click **Deploy** > **New deployment**:
   - **Type**: Web app
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
6. Copy the generated **Web App URL**.
7. In the PWA, tap the **Gear Icon (Settings)**, paste your Web App URL, and tap **Test Connection & Save**.

---

## 📁 Project Structure

```text
├── index.html                  # Single Screen PWA UI with 3 Meter Tabs & Top Dashboard
├── style.css                   # Custom responsive styling matching Excel aesthetics
├── app.js                      # Core PWA calculation engine, Archive dialog & API sync
├── sw.js                       # Service Worker for offline caching & fast loading
├── manifest.json               # Web App Manifest for mobile installation
├── icon.svg                    # Vector icon for app icon & splash
├── google-apps-script/
│   └── Code.gs                 # Ready-to-deploy Google Apps Script Web App
└── README.md                   # Setup documentation
```
