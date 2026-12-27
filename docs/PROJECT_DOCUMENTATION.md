# ⚡ EV Charging Units Tracker — Comprehensive Project Documentation

---

## 📌 1. Project Overview & Architecture

The **EV Charging Units Tracker** is a full-featured, mobile-first **Progressive Web App (PWA)** integrated with a **Google Sheets Cloud Database** backend. It replicates and automates your multi-meter EV charging Excel workbook with real-time calculations, offline support, live cloud synchronization, and an audited archiving workflow for settlement cycles.

```mermaid
flowchart TD
    subgraph Client ["Client Layer (PWA)"]
        UI["1-Screen 3-Tab UI (Meters)"]
        Calc["Client Formula Engine"]
        Cache["Local Storage & Service Worker Cache"]
    end

    subgraph Cloud ["Cloud Database Layer"]
        GAS["Google Apps Script Web App API (Script ID 1RVEk5K05i6zRiOkzUBRM4u8Lf-2S_YYe_1HjZRr7Bdr1VHubbc1R00nV)"]
        Sheet["Google Sheet: 'Ev Charging Units'"]
        Tabs["3 Meter Tabs + Archive Tab"]
    end

    UI <--> Calc
    UI <--> Cache
    UI <--"JSON / JSONP API (doGet / doPost)"--> GAS
    GAS <--> Sheet
    Sheet --> Tabs
```

---

## 📑 2. Directory & File Organization

```text
C:\Users\MOHANNATRAYAN\Desktop\UPI Payments\Ev Charging\
├── pwa/                                # Frontend Progressive Web App Source
│   ├── index.html                      # Single-Screen Responsive UI with 3 Meter Tabs
│   ├── style.css                       # Modern Theme matching Excel styling (#00B050)
│   ├── app.js                          # Core calculation engine, API sync, & Archive dialog
│   ├── sw.js                           # Service Worker for offline caching & fast boot
│   ├── manifest.json                   # Web App Manifest for Android/iOS installation
│   └── icon.svg                        # Vector App Icon & Splash Logo
├── google-apps-script/                 # Backend Google Sheets Cloud Database
│   ├── Code.js / Code.gs               # Apps Script API (doGet, doPost, formulas, sheet setup)
│   ├── appsscript.json                 # Apps Script manifest config (runtime V8)
│   ├── .clasp.json                     # Clasp configuration mapped to Script ID
│   └── .claspignore                    # Clasp build filter
├── docs/                               # Project Documentation
│   └── PROJECT_DOCUMENTATION.md        # Complete Architecture & Reference Guide
├── deploy.bat                          # One-Click Windows Automated Deployment Script
├── deploy.ps1                          # PowerShell Automated Deployment Script
├── EV Charging Units.xlsx              # Original Reference Excel Workbook
├── README.md                           # GitHub Quick Start Guide
└── .github/workflows/static.yml        # GitHub Actions CI/CD for auto Pages deployment
```

---

## 🔋 3. Multi-Meter Configuration & Excel Formulas

The system manages 3 distinct meters, each maintaining its own log and dashboard:
- **Unit # 030260011297**
- **Unit # 030260011960**
- **Unit # 030260015442**

### Top Dashboard Metrics (Rows 1–4):
- **Battery Capacity**: `69.2 kWh` (configurable)
- **Home (Fast) Efficiency**: `90.0%` (0.90)
- **AC (Slow) Efficiency**: `85.0%` (0.85)
- **Total Net Energy (kWh)**: `=SUM(F7:F100)`
- **Total Energy Wasted (kWh)**: `=SUM(H7:H100)`
- **Total Units Consumed (kWh)**: `=SUM(I7:I100)` (Highlighted in `#00B050` Green)

### Row Calculation Engine (Row 6+):
1. **% Added**:
   $$\text{\% Added} = \frac{\text{End Battery \%} - \text{Start Battery \%}}{100}$$
2. **Net Battery (kWh)**:
   $$\text{Net Battery} = \text{\% Added} \times \text{Battery Capacity (69.2 kWh)}$$
3. **Efficiency**:
   $$\text{Efficiency} = \begin{cases} 90.0\% & \text{if Charger} = \text{'Home'} \\ 85.0\% & \text{if Charger} = \text{'AC'} \end{cases}$$
4. **Units Consumed (kWh)** *(Billable units)*:
   $$\text{Units Consumed} = \frac{\text{Net Battery (kWh)}}{\text{Efficiency}}$$
5. **Heat Wastage (kWh)**:
   $$\text{Heat Wastage} = \text{Units Consumed} - \text{Net Battery}$$

---

## 📦 4. Archive Entries with Approval Confirmation

When settling monthly or periodic electricity bills:
1. Tap the **"Archive Entries"** button on the active meter.
2. A **Confirmation Modal** displays:
   - Target Meter ID (e.g. `Unit # 030260015442`).
   - Total number of active charging sessions.
   - Total settlement billable units (`kWh`).
   - Custom note field (e.g. *"Settlement — Dec 2026"*).
3. Upon clicking **"Yes, Archive Now"**:
   - The active rows in Google Sheets are moved to the **`Archive`** tab with a timestamp audit log.
   - Active meter rows and KPI totals reset to `0.00 kWh`.
   - Historical records remain accessible anytime in the **History** viewer and Archive spreadsheet.

---

## 🌐 5. Google Apps Script Web App API Reference

- **Base Endpoint**: `https://script.google.com/macros/s/AKfycbxjxAN59IDArzydX9ETfG3M3cZeZWyI-gE_H1FrWYcdHXS5Nga38-3odVu6F6Vlc05YnA/exec`
- **Script ID**: `1RVEk5K05i6zRiOkzUBRM4u8Lf-2S_YYe_1HjZRr7Bdr1VHubbc1R00nV`
- **Linked Spreadsheet**: [Ev Charging Units (Google Sheet)](https://docs.google.com/spreadsheets/d/1NdgNUVjmNGV_NMQ-cP1p89B5dDfQEHcX6qHIA5oa3N8/edit)

### API Actions:
| Action | Method | Query / Body Params | Description |
|---|---|---|---|
| `ping` | GET | `action=ping` | Healthcheck & Sheet connectivity test |
| `get_all_data` | GET | `action=get_all_data` | Returns all 3 meters data, configs, and archives |
| `save_entry` | GET / POST | `meterId`, `entry` (JSON string) | Appends/updates a session with spreadsheet formulas |
| `delete_entry` | GET / POST | `meterId`, `rowIndex` | Deletes a specific row in the meter sheet |
| `archive_batch` | GET / POST | `meterId`, `note` | Archives active rows to `Archive` tab and clears active table |
| `update_config` | GET / POST | `meterId`, `config` (JSON string) | Updates Battery Capacity and Efficiency percentages |

---

## 🚀 6. Automated One-Click Deployment

You can deploy updates to **both Google Apps Script and GitHub Pages** with a single click:

### Option A: Double-Click Batch File
- Simply double-click **`deploy.bat`** in File Explorer (`C:\Users\MOHANNATRAYAN\Desktop\UPI Payments\Ev Charging\deploy.bat`).

### Option B: PowerShell Command
Open PowerShell in your project folder and run:
```powershell
.\deploy.ps1
```

### What the deploy script executes automatically:
1. Syncs all frontend files from `pwa/` to root.
2. Pushes the backend code to Google Apps Script via `clasp push --force` and publishes a new Web App version.
3. Stages, commits with a timestamp, and pushes all updates to GitHub `origin main`.
4. GitHub Actions automatically deploys the PWA to **GitHub Pages**.

---

## 📱 7. Live Links
- 📱 **Live PWA Web App**: [https://mohanjuly14-wq.github.io/ev-charging/](https://mohanjuly14-wq.github.io/ev-charging/)
- 📁 **GitHub Repository**: [https://github.com/mohanjuly14-wq/ev-charging](https://github.com/mohanjuly14-wq/ev-charging)
- ☁️ **Google Sheet Database**: [https://docs.google.com/spreadsheets/d/1NdgNUVjmNGV_NMQ-cP1p89B5dDfQEHcX6qHIA5oa3N8/edit](https://docs.google.com/spreadsheets/d/1NdgNUVjmNGV_NMQ-cP1p89B5dDfQEHcX6qHIA5oa3N8/edit)
