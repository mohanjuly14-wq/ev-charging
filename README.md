# ⚡ EV Charging Units Tracker — PWA & Google Sheets Backend

A Progressive Web App (PWA) tailored exactly to your EV Charging Excel workbook with:
- **1 Screen, 3 Meter Tabs** (`030260011297`, `030260011960`, `030260015442`)
- **Exact Excel Top Dashboard Layout**:
  - Capacity (69.2 kWh), Fast Efficiency (90.0%), Slow Efficiency (85.0%)
  - Summary KPI Cards: **Total Net Energy (kWh)**, **Total Energy Wasted (kWh)**, and **Total Units Consumed (kWh)** (`#00B050`)
- **Real-Time Live Database Connection**:
  - Direct 2-way sync with your [Google Sheet Database](https://docs.google.com/spreadsheets/d/1NdgNUVjmNGV_NMQ-cP1p89B5dDfQEHcX6qHIA5oa3N8/edit).
- **Archive Entries Feature with Confirmation Dialog**:
  - One-click bill settlement archiving with confirmation modal and historical audit trail.
- **One-Click Automated Deployment**:
  - Run `deploy.bat` or `deploy.ps1` to automatically deploy to Google Apps Script and GitHub Pages in one step.

---

## 📱 Live App Links
- 🌐 **Live PWA URL**: [https://mohanjuly14-wq.github.io/ev-charging/](https://mohanjuly14-wq.github.io/ev-charging/)
- 📁 **GitHub Repository**: [https://github.com/mohanjuly14-wq/ev-charging](https://github.com/mohanjuly14-wq/ev-charging)
- ☁️ **Google Sheet**: [Ev Charging Units](https://docs.google.com/spreadsheets/d/1NdgNUVjmNGV_NMQ-cP1p89B5dDfQEHcX6qHIA5oa3N8/edit)
- 📄 **Full Documentation**: [`docs/PROJECT_DOCUMENTATION.md`](docs/PROJECT_DOCUMENTATION.md)

---

## 🚀 One-Click Auto Deployment
Whenever you make updates, simply run:

```powershell
.\deploy.ps1
```
*Or double-click `deploy.bat` in File Explorer.*
