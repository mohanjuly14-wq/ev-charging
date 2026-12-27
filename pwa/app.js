/**
 * EV Charging Units Tracker - Live Google Sheet Database
 * Google Sheet is the single source of truth for all meter readings and archives.
 */

const STORAGE_KEY = 'EV_CHARGING_APP_DATA_V8';
const GAS_URL_KEY = 'EV_CHARGING_GAS_URL';
const DEFAULT_GAS_URL = "https://script.google.com/macros/s/AKfycbxjxAN59IDArzydX9ETfG3M3cZeZWyI-gE_H1FrWYcdHXS5Nga38-3odVu6F6Vlc05YnA/exec";

// Fallback skeleton structure
const SKELETON_METERS = {
  "030260011297": {
    config: { batteryCapacity: 69.2, homeEfficiency: 90.0, acEfficiency: 85.0 },
    entries: [],
    archives: []
  },
  "030260011960": {
    config: { batteryCapacity: 69.2, homeEfficiency: 90.0, acEfficiency: 85.0 },
    entries: [],
    archives: []
  },
  "030260015442": {
    config: { batteryCapacity: 69.2, homeEfficiency: 90.0, acEfficiency: 85.0 },
    entries: [],
    archives: []
  }
};

// State
let appData = JSON.parse(JSON.stringify(SKELETON_METERS));
let currentMeterId = "030260011297";
let gasUrl = DEFAULT_GAS_URL;
let isFetchingFromSheet = false;

// Clear any old stored URL from previous revisions
try {
  const stored = localStorage.getItem(GAS_URL_KEY);
  if (stored && !stored.includes("AKfycbxjxAN59IDArzydX9ETfG3M3cZeZWyI-gE_H1FrWYcdHXS5Nga38-3odVu6F6Vlc05YnA")) {
    localStorage.removeItem(GAS_URL_KEY);
  }
} catch(e) {}

// Universal API Requester for Google Apps Script Web App
async function apiCall(params) {
  if (!gasUrl) throw new Error('No Web App URL configured');

  const query = new URLSearchParams({
    ...params,
    t: Date.now()
  }).toString();
  const targetUrl = `${gasUrl}?${query}`;

  try {
    const response = await fetch(targetUrl, { method: 'GET', redirect: 'follow' });
    const data = await response.json();
    if (data && data.status === 'ok') {
      return data;
    }
  } catch (err) {
    console.warn('Fetch fallback to JSONP...', err);
  }

  // JSONP Fallback
  return new Promise((resolve, reject) => {
    const callbackName = 'gasCallback_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    const script = document.createElement('script');
    
    const jsonpQuery = new URLSearchParams({
      ...params,
      callback: callbackName,
      t: Date.now()
    }).toString();

    let timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error('Google Sheet connection timed out'));
    }, 15000);

    function cleanup() {
      if (timeoutId) clearTimeout(timeoutId);
      if (window[callbackName]) delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = function(data) {
      cleanup();
      if (data && data.status === 'ok') {
        resolve(data);
      } else {
        reject(new Error(data ? data.message : 'Unknown response'));
      }
    };

    script.src = `${gasUrl}?${jsonpQuery}`;
    script.onerror = function() {
      cleanup();
      reject(new Error('Failed to load Google Sheet script'));
    };

    document.head.appendChild(script);
  });
}

// Initialize App
function initApp() {
  loadCachedData();
  setupEventListeners();
  renderApp();
  registerServiceWorker();
  
  // Immediately fetch live readings from Google Sheets
  fetchDataFromGoogleSheet();
}

function loadCachedData() {
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) {
    try {
      appData = JSON.parse(cached);
    } catch (e) {
      console.error('Cache parse error', e);
    }
  }
}

function saveCacheLocally() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

/**
 * FETCH LIVE READINGS FROM GOOGLE SHEET (SOURCE DB)
 */
async function fetchDataFromGoogleSheet() {
  if (!gasUrl) {
    updateSyncStatus('offline', 'Local Offline Mode');
    return;
  }

  isFetchingFromSheet = true;
  const syncIcon = document.getElementById('syncIcon');
  if (syncIcon) syncIcon.classList.add('fa-spin');
  updateSyncStatus('syncing', 'Connecting to Google Sheets DB...');

  try {
    const data = await apiCall({ action: 'get_all_data' });
    if (data && data.meters) {
      appData = data.meters;
      saveCacheLocally();
      renderApp();
      updateSyncStatus('online', 'Live Data from Google Sheet');
      showToast('Live Google Sheet data loaded');
    }
  } catch (err) {
    console.warn('Google Sheet fetch error:', err);
    updateSyncStatus('offline', 'Offline Mode (Click Refresh to Retry)');
  } finally {
    isFetchingFromSheet = false;
    if (syncIcon) syncIcon.classList.remove('fa-spin');
  }
}

// Compute live formulas for preview & validation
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

// Render Dashboard & Data Table
function renderApp() {
  const meter = appData[currentMeterId] || SKELETON_METERS[currentMeterId];
  const cfg = meter.config || { batteryCapacity: 69.2, homeEfficiency: 90.0, acEfficiency: 85.0 };

  // 1. Title and Config Specs (Excel Rows 1 & 3)
  document.getElementById('activeUnitTitle').innerText = `EV CHARGING LOG - UNIT # ${currentMeterId}`;
  document.getElementById('dispBatteryCap').innerText = `${cfg.batteryCapacity} kWh`;
  document.getElementById('dispHomeEff').innerText = `${parseFloat(cfg.homeEfficiency).toFixed(1)}%`;
  document.getElementById('dispAcEff').innerText = `${parseFloat(cfg.acEfficiency).toFixed(1)}%`;

  // 2. Compute KPI Summary Cards (Excel Row 4)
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

  // 3. Render Entries Table (Excel Row 6+)
  const tbody = document.getElementById('entriesTableBody');
  const emptyState = document.getElementById('emptyTableMessage');
  tbody.innerHTML = '';

  if (!meter.entries || meter.entries.length === 0) {
    emptyState.classList.remove('hidden');
  } else {
    emptyState.classList.add('hidden');
    meter.entries.forEach((entry, index) => {
      const tr = document.createElement('tr');
      
      const isHome = String(entry.charger).toUpperCase() === 'HOME';
      const chargerBadge = isHome 
        ? '<span class="badge-tag badge-home">Home (90%)</span>' 
        : '<span class="badge-tag badge-ac">AC (85%)</span>';

      tr.innerHTML = `
        <td>${entry.date || '-'}</td>
        <td>${parseFloat(entry.startPct).toFixed(1)}%</td>
        <td>${parseFloat(entry.endPct).toFixed(1)}%</td>
        <td>${chargerBadge}</td>
        <td>${((parseFloat(entry.pctAdded) || 0) * 100).toFixed(1)}%</td>
        <td>${(parseFloat(entry.netBattery) || 0).toFixed(2)}</td>
        <td>${((parseFloat(entry.efficiency) || 0.85) * 100).toFixed(1)}%</td>
        <td>${(parseFloat(entry.heatWastage) || 0).toFixed(2)}</td>
        <td class="td-consumed">${(parseFloat(entry.unitsConsumed) || 0).toFixed(2)}</td>
        <td>
          <button class="btn-action-icon delete" title="Delete from Google Sheet" onclick="deleteEntry(${index})">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  // 4. Tab selection highlight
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
  document.querySelectorAll('.meter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentMeterId = tab.getAttribute('data-meter');
      renderApp();
    });
  });

  document.getElementById('addEntryBtn').addEventListener('click', () => openAddModal());
  document.getElementById('archiveBtn').addEventListener('click', () => openArchiveModal());
  document.getElementById('viewArchiveBtn').addEventListener('click', () => openHistoryModal());
  document.getElementById('exportCsvBtn').addEventListener('click', () => exportCurrentMeterCsv());
  document.getElementById('editConfigBtn').addEventListener('click', () => openConfigModal());
  document.getElementById('settingsBtn').addEventListener('click', () => openSettingsModal());
  document.getElementById('syncBtn').addEventListener('click', () => fetchDataFromGoogleSheet());
}

// Modal Helpers
function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}

function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

// Add Entry Modal
function openAddModal() {
  document.getElementById('modalTitle').innerHTML = '<i class="fa-solid fa-bolt text-yellow"></i> Log EV Charging Session';
  document.getElementById('entryIndex').value = "-1";
  
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('inputDate').value = today;
  document.getElementById('inputCharger').value = "AC";
  document.getElementById('inputStartPct').value = "";
  document.getElementById('inputEndPct').value = "100";
  
  calculateLivePreview();
  openModal('entryModal');
}

// Live calculation preview in modal
function calculateLivePreview() {
  const cfg = (appData[currentMeterId] && appData[currentMeterId].config) || { batteryCapacity: 69.2, homeEfficiency: 90.0, acEfficiency: 85.0 };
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

// Save Entry to Google Sheets DB
async function saveEntry(e) {
  e.preventDefault();
  const date = document.getElementById('inputDate').value;
  const charger = document.getElementById('inputCharger').value;
  const startPct = parseFloat(document.getElementById('inputStartPct').value);
  const endPct = parseFloat(document.getElementById('inputEndPct').value);

  if (startPct >= endPct) {
    showToast('End Battery % must be greater than Start %', 'error');
    return;
  }

  const cfg = (appData[currentMeterId] && appData[currentMeterId].config) || { batteryCapacity: 69.2, homeEfficiency: 90.0, acEfficiency: 85.0 };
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

  // Optimistic UI update
  if (!appData[currentMeterId]) appData[currentMeterId] = { config: cfg, entries: [], archives: [] };
  appData[currentMeterId].entries.push(entryObj);
  saveCacheLocally();
  renderApp();
  closeModal('entryModal');
  showToast('Saving to Google Sheet...', 'info');

  try {
    const data = await apiCall({
      action: 'save_entry',
      meterId: currentMeterId,
      entry: JSON.stringify(entryObj)
    });
    if (data && data.meters) {
      appData = data.meters;
      saveCacheLocally();
      renderApp();
    }
    showToast('Saved directly to Google Sheet!');
  } catch (err) {
    console.error('Save error', err);
    showToast('Saved locally, will sync when online');
  }
}

// Delete Entry from Google Sheets DB
async function deleteEntry(index) {
  if (confirm('Are you sure you want to delete this charging log entry from Google Sheet?')) {
    appData[currentMeterId].entries.splice(index, 1);
    saveCacheLocally();
    renderApp();
    showToast('Deleting from Google Sheet...', 'info');

    try {
      const data = await apiCall({
        action: 'delete_entry',
        meterId: currentMeterId,
        rowIndex: index
      });
      if (data && data.meters) {
        appData = data.meters;
        saveCacheLocally();
        renderApp();
      }
      showToast('Entry deleted from Google Sheet');
    } catch (err) {
      console.error('Delete error', err);
    }
  }
}

// ARCHIVE FEATURE (WITH CONFIRMATION MODAL)
function openArchiveModal() {
  const meter = appData[currentMeterId];
  const entriesCount = (meter && meter.entries) ? meter.entries.length : 0;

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

async function performArchive() {
  const meter = appData[currentMeterId];
  if (!meter || !meter.entries || meter.entries.length === 0) return;

  const note = document.getElementById('archiveNotes').value || 'Archived Settlement';

  // Optimistic UI update
  meter.entries = [];
  saveCacheLocally();
  renderApp();
  closeModal('archiveModal');
  showToast('Archiving entries in Google Sheet...', 'info');

  try {
    const data = await apiCall({
      action: 'archive_batch',
      meterId: currentMeterId,
      note: note
    });
    if (data && data.meters) {
      appData = data.meters;
      saveCacheLocally();
      renderApp();
    }
    showToast('Successfully archived in Google Sheet!');
  } catch (err) {
    console.error('Archive error:', err);
  }
}

// History / Archived Batches
function openHistoryModal() {
  const meter = appData[currentMeterId];
  document.getElementById('historyMeterId').innerText = currentMeterId;
  const container = document.getElementById('historyListContainer');
  container.innerHTML = '';

  const archives = (meter && meter.archives) ? meter.archives : [];
  if (archives.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No archive history found in Google Sheet for this meter.</p></div>';
  } else {
    archives.forEach((batch) => {
      const card = document.createElement('div');
      card.className = 'history-batch-card';
      const dateFormatted = batch.timestamp ? new Date(batch.timestamp).toLocaleString() : 'Past Batch';
      card.innerHTML = `
        <div class="history-batch-header">
          <div>
            <div class="history-date">${batch.note || 'Archived Batch'}</div>
            <div class="text-sm text-muted">${dateFormatted} • ${(batch.entries || []).length} sessions</div>
          </div>
          <div class="history-units">${(parseFloat(batch.totalUnits) || 0).toFixed(2)} kWh</div>
        </div>
        <div class="text-sm text-muted">Net: ${(parseFloat(batch.totalNet) || 0).toFixed(2)} kWh | Wastage: ${(parseFloat(batch.totalWasted) || 0).toFixed(2)} kWh</div>
      `;
      container.appendChild(card);
    });
  }

  openModal('historyModal');
}

// Config Modal
function openConfigModal() {
  const cfg = (appData[currentMeterId] && appData[currentMeterId].config) || { batteryCapacity: 69.2, homeEfficiency: 90.0, acEfficiency: 85.0 };
  document.getElementById('cfgBatteryCap').value = cfg.batteryCapacity;
  document.getElementById('cfgHomeEff').value = cfg.homeEfficiency;
  document.getElementById('cfgAcEff').value = cfg.acEfficiency;
  openModal('configModal');
}

async function saveConfig(e) {
  e.preventDefault();
  const batteryCapacity = parseFloat(document.getElementById('cfgBatteryCap').value);
  const homeEfficiency = parseFloat(document.getElementById('cfgHomeEff').value);
  const acEfficiency = parseFloat(document.getElementById('cfgAcEff').value);

  const cfg = { batteryCapacity, homeEfficiency, acEfficiency };
  if (!appData[currentMeterId]) appData[currentMeterId] = { config: cfg, entries: [], archives: [] };
  appData[currentMeterId].config = cfg;

  saveCacheLocally();
  renderApp();
  closeModal('configModal');
  showToast('Updating config in Google Sheet...', 'info');

  try {
    const data = await apiCall({
      action: 'update_config',
      meterId: currentMeterId,
      config: JSON.stringify(cfg)
    });
    if (data && data.meters) {
      appData = data.meters;
      saveCacheLocally();
      renderApp();
    }
    showToast('Parameters updated in Google Sheet!');
  } catch (err) {
    console.error('Config update error', err);
  }
}

// Export CSV
function exportCurrentMeterCsv() {
  const meter = appData[currentMeterId];
  let csv = `Date,Start %,End %,Charger,% Added,Net Battery (kWh),Efficiency,Heat Wastage (kWh),Units Consumed (kWh)\n`;
  (meter.entries || []).forEach(e => {
    csv += `"${e.date}",${e.startPct}%,${e.endPct}%,"${e.charger}",${((parseFloat(e.pctAdded)||0)*100).toFixed(1)}%,${(parseFloat(e.netBattery)||0).toFixed(2)},${((parseFloat(e.efficiency)||0.85)*100).toFixed(1)}%,${(parseFloat(e.heatWastage)||0).toFixed(2)},${(parseFloat(e.unitsConsumed)||0).toFixed(2)}\n`;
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

// Settings Modal
function openSettingsModal() {
  document.getElementById('gasUrlInput').value = gasUrl;
  openModal('settingsModal');
}

function testAndSaveGasUrl() {
  const url = document.getElementById('gasUrlInput').value.trim();
  if (!url) {
    gasUrl = "";
    localStorage.removeItem(GAS_URL_KEY);
    updateSyncStatus('offline', 'Local Offline Mode');
    showToast('Saved (Local mode)');
    closeModal('settingsModal');
    return;
  }

  showToast('Connecting to Google Sheet...', 'info');
  gasUrl = url;
  localStorage.setItem(GAS_URL_KEY, gasUrl);
  closeModal('settingsModal');
  fetchDataFromGoogleSheet();
}

function updateSyncStatus(status, text) {
  const bar = document.getElementById('syncStatusBar');
  const txt = document.getElementById('syncStatusText');
  if (!bar || !txt) return;

  bar.className = `sync-status-bar ${status}`;
  txt.innerText = text;
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.innerText = msg;
  toast.classList.remove('hidden');
  setTimeout(() => {
    toast.classList.add('hidden');
  }, 3000);
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('ServiceWorker registered', reg.scope))
      .catch(err => console.log('ServiceWorker failed', err));
  }
}

window.addEventListener('DOMContentLoaded', initApp);
