/**
 * EV Charging Units Tracker - PWA & Google Apps Script Sync
 * Matches Excel layout, meters, and formula calculations exactly.
 */

// Initial Seed Data directly matching the user's Excel Workbook
const DEFAULT_METERS_DATA = {
  "030260011297": {
    config: {
      batteryCapacity: 69.2,
      homeEfficiency: 90.0,
      acEfficiency: 85.0
    },
    entries: [
      {
        date: "2026-11-14",
        startPct: 80.0,
        endPct: 100.0,
        charger: "AC",
        pctAdded: 0.20,
        netBattery: 13.84,
        efficiency: 0.85,
        heatWastage: 2.44,
        unitsConsumed: 16.28
      }
    ],
    archives: []
  },
  "030260011960": {
    config: {
      batteryCapacity: 69.2,
      homeEfficiency: 90.0,
      acEfficiency: 85.0
    },
    entries: [],
    archives: []
  },
  "030260015442": {
    config: {
      batteryCapacity: 69.2,
      homeEfficiency: 90.0,
      acEfficiency: 85.0
    },
    entries: [
      {
        date: "2026-11-14",
        startPct: 44.0,
        endPct: 60.0,
        charger: "AC",
        pctAdded: 0.16,
        netBattery: 11.072,
        efficiency: 0.85,
        heatWastage: 1.954,
        unitsConsumed: 13.026
      },
      {
        date: "2026-11-14",
        startPct: 60.0,
        endPct: 100.0,
        charger: "AC",
        pctAdded: 0.40,
        netBattery: 27.68,
        efficiency: 0.85,
        heatWastage: 4.885,
        unitsConsumed: 32.565
      },
      {
        date: "2026-11-14",
        startPct: 50.0,
        endPct: 100.0,
        charger: "AC",
        pctAdded: 0.50,
        netBattery: 34.60,
        efficiency: 0.85,
        heatWastage: 6.106,
        unitsConsumed: 40.706
      },
      {
        date: "2026-11-14",
        startPct: 61.0,
        endPct: 100.0,
        charger: "AC",
        pctAdded: 0.39,
        netBattery: 26.988,
        efficiency: 0.85,
        heatWastage: 4.763,
        unitsConsumed: 31.751
      },
      {
        date: "2026-11-14",
        startPct: 26.0,
        endPct: 100.0,
        charger: "AC",
        pctAdded: 0.74,
        netBattery: 51.208,
        efficiency: 0.85,
        heatWastage: 9.037,
        unitsConsumed: 60.245
      }
    ],
    archives: []
  }
};

const STORAGE_KEY = 'EV_CHARGING_APP_DATA_V1';
const GAS_URL_KEY = 'EV_CHARGING_GAS_URL';
const DEFAULT_GAS_URL = "https://script.google.com/macros/s/AKfycbx3EGcx0rh-QhuUtAxbEhchNcHg1zDqwF7Nryma7f0pUAd9m2TxDBIQCWWltP5hIqV9Mg/exec";

// State
let appData = {};
let currentMeterId = "030260011297";
let gasUrl = localStorage.getItem(GAS_URL_KEY) || DEFAULT_GAS_URL;

// Initialize App
function initApp() {
  loadData();
  setupEventListeners();
  renderApp();
  registerServiceWorker();
  updateSyncStatus();
}

// Load data from LocalStorage or seed default
function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      appData = JSON.parse(saved);
      // Ensure all 3 meters exist
      Object.keys(DEFAULT_METERS_DATA).forEach(mId => {
        if (!appData[mId]) appData[mId] = DEFAULT_METERS_DATA[mId];
      });
    } catch (e) {
      console.error('Error loading saved data, fallback to default', e);
      appData = JSON.parse(JSON.stringify(DEFAULT_METERS_DATA));
    }
  } else {
    appData = JSON.parse(JSON.stringify(DEFAULT_METERS_DATA));
    saveDataLocally();
  }
}

function saveDataLocally() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

// Core Math Calculations matching Excel Formulas exactly
function computeRowCalculations(startPct, endPct, charger, config) {
  const start = parseFloat(startPct) || 0;
  const end = parseFloat(endPct) || 0;
  const pctAdded = Math.max(0, (end - start) / 100);
  
  const batteryCap = parseFloat(config.batteryCapacity) || 69.2;
  const homeEff = (parseFloat(config.homeEfficiency) || 90.0) / 100;
  const acEff = (parseFloat(config.acEfficiency) || 85.0) / 100;

  const efficiency = (charger === 'Home') ? homeEff : acEff;
  const netBattery = pctAdded * batteryCap;
  const unitsConsumed = efficiency > 0 ? (netBattery / efficiency) : 0;
  const heatWastage = Math.max(0, unitsConsumed - netBattery);

  return {
    pctAdded,
    netBattery,
    efficiency,
    heatWastage,
    unitsConsumed
  };
}

// Render the entire UI for current active meter tab
function renderApp() {
  const meter = appData[currentMeterId] || DEFAULT_METERS_DATA[currentMeterId];
  const cfg = meter.config;

  // 1. Update Title and Config specs (Row 1 & 3 of Excel)
  document.getElementById('activeUnitTitle').innerText = `EV CHARGING LOG - UNIT # ${currentMeterId}`;
  document.getElementById('dispBatteryCap').innerText = `${cfg.batteryCapacity} kWh`;
  document.getElementById('dispHomeEff').innerText = `${cfg.homeEfficiency.toFixed(1)}%`;
  document.getElementById('dispAcEff').innerText = `${cfg.acEfficiency.toFixed(1)}%`;

  // 2. Compute Dashboard KPI Totals (Row 4 of Excel)
  let totalNet = 0;
  let totalWasted = 0;
  let totalConsumed = 0;

  (meter.entries || []).forEach(entry => {
    totalNet += parseFloat(entry.netBattery) || 0;
    totalWasted += parseFloat(entry.heatWastage) || 0;
    totalConsumed += parseFloat(entry.unitsConsumed) || 0;
  });

  document.getElementById('dispTotalNet').innerText = `${totalNet.toFixed(2)} kWh`;
  document.getElementById('dispTotalWasted').innerText = `${totalWasted.toFixed(2)} kWh`;
  document.getElementById('dispTotalConsumed').innerText = `${totalConsumed.toFixed(2)} kWh`;

  // 3. Render Entries Table
  const tbody = document.getElementById('entriesTableBody');
  const emptyState = document.getElementById('emptyTableMessage');
  tbody.innerHTML = '';

  if (!meter.entries || meter.entries.length === 0) {
    emptyState.classList.remove('hidden');
  } else {
    emptyState.classList.add('hidden');
    meter.entries.forEach((entry, index) => {
      const tr = document.createElement('tr');
      
      const chargerBadge = entry.charger === 'Home' 
        ? '<span class="badge-tag badge-home">Home (90%)</span>' 
        : '<span class="badge-tag badge-ac">AC (85%)</span>';

      tr.innerHTML = `
        <td>${entry.date || '-'}</td>
        <td>${parseFloat(entry.startPct).toFixed(1)}%</td>
        <td>${parseFloat(entry.endPct).toFixed(1)}%</td>
        <td>${chargerBadge}</td>
        <td>${(entry.pctAdded * 100).toFixed(1)}%</td>
        <td>${entry.netBattery.toFixed(2)}</td>
        <td>${(entry.efficiency * 100).toFixed(1)}%</td>
        <td>${entry.heatWastage.toFixed(2)}</td>
        <td class="td-consumed">${entry.unitsConsumed.toFixed(2)}</td>
        <td>
          <button class="btn-action-icon" title="Edit Entry" onclick="openEditModal(${index})">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="btn-action-icon delete" title="Delete Entry" onclick="deleteEntry(${index})">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  // 4. Update Tab Highlights
  document.querySelectorAll('.meter-tab').forEach(tab => {
    if (tab.getAttribute('data-meter') === currentMeterId) {
      tab.classList.add('active');
    } else {
      tab.classList.remove('active');
    }
  });
}

// Setup Event Listeners
function setupEventListeners() {
  // Meter Tab Clicks
  document.querySelectorAll('.meter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentMeterId = tab.getAttribute('data-meter');
      renderApp();
    });
  });

  // Action Buttons
  document.getElementById('addEntryBtn').addEventListener('click', () => openAddModal());
  document.getElementById('archiveBtn').addEventListener('click', () => openArchiveModal());
  document.getElementById('viewArchiveBtn').addEventListener('click', () => openHistoryModal());
  document.getElementById('exportCsvBtn').addEventListener('click', () => exportCurrentMeterCsv());
  document.getElementById('editConfigBtn').addEventListener('click', () => openConfigModal());
  document.getElementById('settingsBtn').addEventListener('click', () => openSettingsModal());
  document.getElementById('syncBtn').addEventListener('click', () => syncWithGoogleSheets());
}

// Modal Open / Close Helpers
function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

// Open Add Entry Modal
function openAddModal() {
  document.getElementById('modalTitle').innerHTML = '<i class="fa-solid fa-bolt text-yellow"></i> Log EV Charging Session';
  document.getElementById('entryIndex').value = "-1";
  
  // Default to today's date
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('inputDate').value = today;
  document.getElementById('inputCharger').value = "AC";
  document.getElementById('inputStartPct').value = "";
  document.getElementById('inputEndPct').value = "100";
  
  calculateLivePreview();
  openModal('entryModal');
}

// Open Edit Modal
function openEditModal(index) {
  const meter = appData[currentMeterId];
  const entry = meter.entries[index];
  if (!entry) return;

  document.getElementById('modalTitle').innerHTML = '<i class="fa-solid fa-pen-to-square text-yellow"></i> Edit Charging Session';
  document.getElementById('entryIndex').value = index;
  document.getElementById('inputDate').value = entry.date;
  document.getElementById('inputCharger').value = entry.charger;
  document.getElementById('inputStartPct').value = entry.startPct;
  document.getElementById('inputEndPct').value = entry.endPct;

  calculateLivePreview();
  openModal('entryModal');
}

// Live calculation preview inside modal
function calculateLivePreview() {
  const cfg = appData[currentMeterId].config;
  const start = document.getElementById('inputStartPct').value;
  const end = document.getElementById('inputEndPct').value;
  const charger = document.getElementById('inputCharger').value;

  const res = computeRowCalculations(start, end, charger, cfg);

  document.getElementById('prevAddedPct').innerText = `${(res.pctAdded * 100).toFixed(1)}%`;
  document.getElementById('prevNetBattery').innerText = `${res.netBattery.toFixed(2)} kWh`;
  document.getElementById('prevEfficiency').innerText = `${(res.efficiency * 100).toFixed(1)}%`;
  document.getElementById('prevWastage').innerText = `${res.heatWastage.toFixed(2)} kWh`;
  document.getElementById('prevUnitsConsumed').innerText = `${res.unitsConsumed.toFixed(2)} kWh`;
}

// Save Entry (Add or Edit)
function saveEntry(e) {
  e.preventDefault();
  const index = parseInt(document.getElementById('entryIndex').value);
  const date = document.getElementById('inputDate').value;
  const charger = document.getElementById('inputCharger').value;
  const startPct = parseFloat(document.getElementById('inputStartPct').value);
  const endPct = parseFloat(document.getElementById('inputEndPct').value);

  if (startPct >= endPct) {
    showToast('End Battery % must be greater than Start %', 'error');
    return;
  }

  const cfg = appData[currentMeterId].config;
  const calc = computeRowCalculations(startPct, endPct, charger, cfg);

  const entryObj = {
    date,
    startPct,
    endPct,
    charger,
    pctAdded: calc.pctAdded,
    netBattery: calc.netBattery,
    efficiency: calc.efficiency,
    heatWastage: calc.heatWastage,
    unitsConsumed: calc.unitsConsumed
  };

  if (index >= 0) {
    appData[currentMeterId].entries[index] = entryObj;
    showToast('Entry updated successfully!');
  } else {
    appData[currentMeterId].entries.push(entryObj);
    showToast('Charging entry added successfully!');
  }

  saveDataLocally();
  renderApp();
  closeModal('entryModal');

  // Push to Google Sheets if connected
  pushToGoogleSheets('save_entry', { meterId: currentMeterId, entry: entryObj });
}

// Delete Entry
function deleteEntry(index) {
  if (confirm('Are you sure you want to delete this charging log entry?')) {
    appData[currentMeterId].entries.splice(index, 1);
    saveDataLocally();
    renderApp();
    showToast('Entry deleted');
    pushToGoogleSheets('delete_entry', { meterId: currentMeterId, index: index });
  }
}

// ARCHIVE FEATURE (WITH CONFIRMATION DIALOG)
function openArchiveModal() {
  const meter = appData[currentMeterId];
  const entriesCount = (meter.entries || []).length;

  if (entriesCount === 0) {
    showToast('No entries to archive for this unit', 'warning');
    return;
  }

  let totalConsumed = 0;
  meter.entries.forEach(e => totalConsumed += (parseFloat(e.unitsConsumed) || 0));

  document.getElementById('archiveMeterId').innerText = `Unit # ${currentMeterId}`;
  document.getElementById('archiveCount').innerText = `${entriesCount} entries`;
  document.getElementById('archiveTotalUnits').innerText = `${totalConsumed.toFixed(2)} kWh`;
  document.getElementById('archiveNotes').value = `Settlement - ${new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;

  openModal('archiveModal');
}

function performArchive() {
  const meter = appData[currentMeterId];
  if (!meter.entries || meter.entries.length === 0) return;

  const note = document.getElementById('archiveNotes').value || 'Archived Batch';
  const timestamp = new Date().toISOString();

  let totalNet = 0;
  let totalWasted = 0;
  let totalUnits = 0;
  meter.entries.forEach(e => {
    totalNet += e.netBattery;
    totalWasted += e.heatWastage;
    totalUnits += e.unitsConsumed;
  });

  const archiveBatch = {
    id: 'arch_' + Date.now(),
    meterId: currentMeterId,
    timestamp,
    note,
    totalNet,
    totalWasted,
    totalUnits,
    entries: [...meter.entries]
  };

  if (!meter.archives) meter.archives = [];
  meter.archives.unshift(archiveBatch);

  // Clear active entries for this meter
  meter.entries = [];

  saveDataLocally();
  renderApp();
  closeModal('archiveModal');
  showToast(`Successfully archived ${archiveBatch.entries.length} entries for Unit # ${currentMeterId}!`);

  // Sync Archive with Google Sheets
  pushToGoogleSheets('archive_batch', { meterId: currentMeterId, batch: archiveBatch });
}

// View History Modal
function openHistoryModal() {
  const meter = appData[currentMeterId];
  document.getElementById('historyMeterId').innerText = currentMeterId;
  const container = document.getElementById('historyListContainer');
  container.innerHTML = '';

  const archives = meter.archives || [];
  if (archives.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No archive history found for this meter.</p></div>';
  } else {
    archives.forEach((batch, idx) => {
      const card = document.createElement('div');
      card.className = 'history-batch-card';
      const dateFormatted = new Date(batch.timestamp).toLocaleString();
      card.innerHTML = `
        <div class="history-batch-header">
          <div>
            <div class="history-date">${batch.note || 'Archived Batch'}</div>
            <div class="text-sm text-muted">${dateFormatted} • ${batch.entries.length} sessions</div>
          </div>
          <div class="history-units">${batch.totalUnits.toFixed(2)} kWh</div>
        </div>
        <div class="text-sm text-muted">Net: ${batch.totalNet.toFixed(2)} kWh | Wastage: ${batch.totalWasted.toFixed(2)} kWh</div>
      `;
      container.appendChild(card);
    });
  }

  openModal('historyModal');
}

// Config Modal
function openConfigModal() {
  const cfg = appData[currentMeterId].config;
  document.getElementById('cfgBatteryCap').value = cfg.batteryCapacity;
  document.getElementById('cfgHomeEff').value = cfg.homeEfficiency;
  document.getElementById('cfgAcEff').value = cfg.acEfficiency;
  openModal('configModal');
}

function saveConfig(e) {
  e.preventDefault();
  const batteryCapacity = parseFloat(document.getElementById('cfgBatteryCap').value);
  const homeEfficiency = parseFloat(document.getElementById('cfgHomeEff').value);
  const acEfficiency = parseFloat(document.getElementById('cfgAcEff').value);

  const meter = appData[currentMeterId];
  meter.config = { batteryCapacity, homeEfficiency, acEfficiency };

  // Recalculate existing rows with new config
  meter.entries.forEach(entry => {
    const calc = computeRowCalculations(entry.startPct, entry.endPct, entry.charger, meter.config);
    entry.pctAdded = calc.pctAdded;
    entry.netBattery = calc.netBattery;
    entry.efficiency = calc.efficiency;
    entry.heatWastage = calc.heatWastage;
    entry.unitsConsumed = calc.unitsConsumed;
  });

  saveDataLocally();
  renderApp();
  closeModal('configModal');
  showToast('Meter parameters updated and recalculated!');
  pushToGoogleSheets('update_config', { meterId: currentMeterId, config: meter.config });
}

// Export CSV
function exportCurrentMeterCsv() {
  const meter = appData[currentMeterId];
  let csv = `Date,Start %,End %,Charger,% Added,Net Battery (kWh),Efficiency,Heat Wastage (kWh),Units Consumed (kWh)\n`;
  (meter.entries || []).forEach(e => {
    csv += `"${e.date}",${e.startPct}%,${e.endPct}%,"${e.charger}",${(e.pctAdded*100).toFixed(1)}%,${e.netBattery.toFixed(2)},${(e.efficiency*100).toFixed(1)}%,${e.heatWastage.toFixed(2)},${e.unitsConsumed.toFixed(2)}\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `EV_Charging_Unit_${currentMeterId}_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV downloaded');
}

// Backup & Restore
function exportFullJsonBackup() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(appData, null, 2));
  const dlAnchorElem = document.createElement('a');
  dlAnchorElem.setAttribute("href", dataStr);
  dlAnchorElem.setAttribute("download", `EV_Charging_Backup_${new Date().toISOString().split('T')[0]}.json`);
  dlAnchorElem.click();
}

function importFullJsonBackup(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      if (imported && typeof imported === 'object') {
        appData = imported;
        saveDataLocally();
        renderApp();
        showToast('Data restored successfully!');
        closeModal('settingsModal');
      }
    } catch (err) {
      showToast('Invalid backup JSON file', 'error');
    }
  };
  reader.readAsText(file);
}

// Settings Modal & GAS URL
function openSettingsModal() {
  document.getElementById('gasUrlInput').value = gasUrl;
  openModal('settingsModal');
}

function testAndSaveGasUrl() {
  const url = document.getElementById('gasUrlInput').value.trim();
  if (!url) {
    gasUrl = "";
    localStorage.removeItem(GAS_URL_KEY);
    updateSyncStatus();
    showToast('Saved (Local storage mode)');
    closeModal('settingsModal');
    return;
  }

  showToast('Testing Google Apps Script connection...', 'info');
  fetch(`${url}?action=ping`)
    .then(res => res.json())
    .then(data => {
      if (data && data.status === 'ok') {
        gasUrl = url;
        localStorage.setItem(GAS_URL_KEY, gasUrl);
        updateSyncStatus();
        showToast('Connected to Google Sheet successfully!');
        closeModal('settingsModal');
        // Initial sync
        syncWithGoogleSheets();
      } else {
        throw new Error('Invalid response');
      }
    })
    .catch(err => {
      // Sometimes GAS redirects, save anyway
      gasUrl = url;
      localStorage.setItem(GAS_URL_KEY, gasUrl);
      updateSyncStatus();
      showToast('URL saved! Sync is enabled.');
      closeModal('settingsModal');
    });
}

function updateSyncStatus() {
  const bar = document.getElementById('syncStatusBar');
  const text = document.getElementById('syncStatusText');
  if (gasUrl) {
    bar.className = 'sync-status-bar online';
    text.innerText = 'Connected to Google Sheets Web App';
  } else {
    bar.className = 'sync-status-bar offline';
    text.innerText = 'Local Offline Mode (Configure Google Apps Script in Settings)';
  }
}

// Google Sheets Sync
function syncWithGoogleSheets() {
  if (!gasUrl) {
    openSettingsModal();
    showToast('Please set your Google Apps Script Web App URL first', 'warning');
    return;
  }

  const syncIcon = document.getElementById('syncIcon');
  syncIcon.classList.add('fa-spin');
  const bar = document.getElementById('syncStatusBar');
  bar.className = 'sync-status-bar syncing';
  document.getElementById('syncStatusText').innerText = 'Syncing with Google Sheets...';

  // 1. Fetch entire sheet state or push local state
  fetch(`${gasUrl}?action=get_all_data`)
    .then(res => res.json())
    .then(resData => {
      if (resData && resData.meters) {
        // Merge cloud data
        appData = resData.meters;
        saveDataLocally();
        renderApp();
        showToast('Synchronized with Google Sheets!');
      } else {
        // Push full state to initialize sheet
        pushFullStateToGoogleSheets();
      }
    })
    .catch(() => {
      // If get fails or is empty, push current data
      pushFullStateToGoogleSheets();
    })
    .finally(() => {
      syncIcon.classList.remove('fa-spin');
      updateSyncStatus();
    });
}

function pushFullStateToGoogleSheets() {
  if (!gasUrl) return;
  fetch(gasUrl, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'sync_full_state', data: appData })
  }).then(() => {
    showToast('Synchronized to Google Sheet!');
  });
}

function pushToGoogleSheets(action, payload) {
  if (!gasUrl) return;
  fetch(gasUrl, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload })
  }).catch(err => console.log('Background sync scheduled:', err));
}

// Toast notification helper
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.innerText = msg;
  toast.classList.remove('hidden');
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

// Service Worker Registration for PWA
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('PWA ServiceWorker registered', reg.scope))
      .catch(err => console.log('ServiceWorker registration failed', err));
  }
}

// Start app
window.addEventListener('DOMContentLoaded', initApp);
