/**
 * ============================================================================
 * GOOGLE APPS SCRIPT FOR EV CHARGING UNITS TRACKER (PWA BACKEND)
 * ============================================================================
 * 
 * INSTRUCTIONS:
 * 1. Open your Google Sheet (or create a new Google Sheet).
 * 2. In Google Sheets menu, click: Extensions > Apps Script.
 * 3. Delete any default code in Code.gs and paste this ENTIRE file.
 * 4. Run `setupSpreadsheet()` once to create/format the 3 meter sheets & Archive sheet.
 * 5. Click "Deploy" > "New deployment".
 * 6. Select type: "Web app".
 * 7. Configuration:
 *    - Description: "EV Charging PWA Backend"
 *    - Execute as: "Me"
 *    - Who has access: "Anyone"
 * 8. Click "Deploy", authorize access, and copy the Web App URL.
 * 9. Paste this URL in the PWA Settings screen (Gear Icon).
 */

const METERS = ["030260011297", "030260011960", "030260015442"];

/**
 * Handle GET Requests
 */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : "ping";
  
  if (action === "ping") {
    return createJsonResponse({ status: "ok", message: "EV Charging Apps Script Online", timestamp: new Date() });
  }
  
  if (action === "get_all_data") {
    const data = getAllMetersData();
    return createJsonResponse({ status: "ok", meters: data });
  }

  return createJsonResponse({ status: "error", message: "Unknown action" });
}

/**
 * Handle POST Requests
 */
function doPost(e) {
  try {
    let postData = {};
    if (e.postData && e.postData.contents) {
      postData = JSON.parse(e.postData.contents);
    }
    const action = postData.action || "";

    if (action === "sync_full_state") {
      syncFullState(postData.data);
      return createJsonResponse({ status: "ok", message: "Full state synced" });
    }

    if (action === "save_entry") {
      saveEntryToSheet(postData.meterId, postData.entry);
      return createJsonResponse({ status: "ok", message: "Entry saved" });
    }

    if (action === "archive_batch") {
      archiveMeterEntries(postData.meterId, postData.batch);
      return createJsonResponse({ status: "ok", message: "Entries archived" });
    }

    if (action === "update_config") {
      updateMeterConfig(postData.meterId, postData.config);
      return createJsonResponse({ status: "ok", message: "Config updated" });
    }

    return createJsonResponse({ status: "error", message: "Invalid action" });
  } catch (err) {
    return createJsonResponse({ status: "error", message: err.toString() });
  }
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Get all meter data from sheets
 */
function getAllMetersData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const result = {};

  METERS.forEach(meterId => {
    let sheet = ss.getSheetByName(meterId);
    if (!sheet) {
      sheet = setupMeterSheet(ss, meterId);
    }

    const batteryCap = sheet.getRange("B3").getValue() || 69.2;
    const homeEff = (sheet.getRange("D3").getValue() || 0.90) * 100;
    const acEff = (sheet.getRange("F3").getValue() || 0.85) * 100;

    const entries = [];
    const lastRow = sheet.getLastRow();
    if (lastRow >= 7) {
      const values = sheet.getRange(7, 1, lastRow - 6, 9).getValues();
      values.forEach(row => {
        if (row[0] && row[1] !== "") {
          const rawDate = row[0];
          let dateStr = "";
          if (rawDate instanceof Date) {
            dateStr = Utilities.formatDate(rawDate, Session.getScriptTimeZone(), "yyyy-MM-dd");
          } else {
            dateStr = String(rawDate);
          }
          entries.push({
            date: dateStr,
            startPct: parseFloat(row[1]) * (row[1] <= 1 ? 100 : 1),
            endPct: parseFloat(row[2]) * (row[2] <= 1 ? 100 : 1),
            charger: row[3] || "AC",
            pctAdded: parseFloat(row[4]) || 0,
            netBattery: parseFloat(row[5]) || 0,
            efficiency: parseFloat(row[6]) || 0.85,
            heatWastage: parseFloat(row[7]) || 0,
            unitsConsumed: parseFloat(row[8]) || 0
          });
        }
      });
    }

    result[meterId] = {
      config: {
        batteryCapacity: batteryCap,
        homeEfficiency: homeEff,
        acEfficiency: acEff
      },
      entries: entries,
      archives: []
    };
  });

  return result;
}

/**
 * Save / Append entry to specific meter sheet
 */
function saveEntryToSheet(meterId, entry) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(meterId);
  if (!sheet) sheet = setupMeterSheet(ss, meterId);

  // Find next empty row starting from row 7
  let targetRow = 7;
  while (sheet.getRange(targetRow, 1).getValue() !== "" && targetRow <= 200) {
    targetRow++;
  }

  const startVal = (entry.startPct > 1) ? (entry.startPct / 100) : entry.startPct;
  const endVal = (entry.endPct > 1) ? (entry.endPct / 100) : entry.endPct;

  sheet.getRange(targetRow, 1).setValue(entry.date);
  sheet.getRange(targetRow, 2).setValue(startVal).setNumberFormat("0.0%");
  sheet.getRange(targetRow, 3).setValue(endVal).setNumberFormat("0.0%");
  sheet.getRange(targetRow, 4).setValue(entry.charger);
  sheet.getRange(targetRow, 5).setFormula(`=IF(OR(B${targetRow}="",C${targetRow}="",AND(B${targetRow}=0,C${targetRow}=0)),"",IF(C${targetRow}>1,C${targetRow}/100,C${targetRow})-IF(B${targetRow}>1,B${targetRow}/100,B${targetRow}))`).setNumberFormat("0.0%");
  sheet.getRange(targetRow, 6).setFormula(`=IF(OR(B${targetRow}="",C${targetRow}="",AND(B${targetRow}=0,C${targetRow}=0)),"",E${targetRow}*$B$3)`).setNumberFormat("#,##0.00");
  sheet.getRange(targetRow, 7).setFormula(`=IF(OR(B${targetRow}="",C${targetRow}="",AND(B${targetRow}=0,C${targetRow}=0)),"",IF(UPPER(D${targetRow})="AC",$F$3,$D$3))`).setNumberFormat("0.0%");
  sheet.getRange(targetRow, 8).setFormula(`=IF(OR(B${targetRow}="",C${targetRow}="",AND(B${targetRow}=0,C${targetRow}=0)),"",I${targetRow}-F${targetRow})`).setNumberFormat("#,##0.00");
  sheet.getRange(targetRow, 9).setFormula(`=IF(OR(B${targetRow}="",C${targetRow}="",AND(B${targetRow}=0,C${targetRow}=0)),"",F${targetRow}/G${targetRow})`).setNumberFormat("#,##0.00");
}

/**
 * Archive active rows for a meter to the Archive sheet
 */
function archiveMeterEntries(meterId, batch) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let archSheet = ss.getSheetByName("Archive");
  if (!archSheet) {
    archSheet = ss.insertSheet("Archive");
    archSheet.appendRow(["Archived At", "Meter ID", "Batch Note", "Date", "Start %", "End %", "Charger", "% Added", "Net Battery (kWh)", "Efficiency", "Heat Wastage (kWh)", "Units Consumed (kWh)"]);
    archSheet.getRange(1, 1, 1, 12).setFontWeight("bold").setBackground("#334155").setFontColor("#FFFFFF");
  }

  // Append batch entries to Archive sheet
  if (batch.entries && batch.entries.length > 0) {
    const timestampStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
    const rowsToAdd = batch.entries.map(e => [
      timestampStr,
      meterId,
      batch.note || "Settlement",
      e.date,
      (e.startPct > 1 ? e.startPct / 100 : e.startPct),
      (e.endPct > 1 ? e.endPct / 100 : e.endPct),
      e.charger,
      e.pctAdded,
      e.netBattery,
      e.efficiency,
      e.heatWastage,
      e.unitsConsumed
    ]);
    archSheet.getRange(archSheet.getLastRow() + 1, 1, rowsToAdd.length, 12).setValues(rowsToAdd);
  }

  // Clear active entries in the meter sheet (Row 7 to 100)
  const meterSheet = ss.getSheetByName(meterId);
  if (meterSheet && meterSheet.getLastRow() >= 7) {
    meterSheet.getRange(7, 1, Math.max(1, meterSheet.getLastRow() - 6), 9).clearContent();
  }
}

/**
 * Update meter configuration
 */
function updateMeterConfig(meterId, config) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(meterId);
  if (sheet) {
    if (config.batteryCapacity) sheet.getRange("B3").setValue(config.batteryCapacity);
    if (config.homeEfficiency) sheet.getRange("D3").setValue(config.homeEfficiency / 100);
    if (config.acEfficiency) sheet.getRange("F3").setValue(config.acEfficiency / 100);
  }
}

/**
 * Sync Full State from PWA
 */
function syncFullState(metersData) {
  if (!metersData) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  Object.keys(metersData).forEach(meterId => {
    let sheet = ss.getSheetByName(meterId);
    if (!sheet) sheet = setupMeterSheet(ss, meterId);
    
    const mData = metersData[meterId];
    if (mData.config) {
      sheet.getRange("B3").setValue(mData.config.batteryCapacity);
      sheet.getRange("D3").setValue(mData.config.homeEfficiency / 100);
      sheet.getRange("F3").setValue(mData.config.acEfficiency / 100);
    }
    
    // Clear old rows
    if (sheet.getLastRow() >= 7) {
      sheet.getRange(7, 1, Math.max(1, sheet.getLastRow() - 6), 9).clearContent();
    }
    
    // Re-insert entries
    if (mData.entries && mData.entries.length > 0) {
      mData.entries.forEach(entry => saveEntryToSheet(meterId, entry));
    }
  });
}

/**
 * Setup All 3 Sheets with exact Excel layout and formulas
 */
function setupSpreadsheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  METERS.forEach(meterId => setupMeterSheet(ss, meterId));
}

function setupMeterSheet(ss, meterId) {
  let sheet = ss.getSheetByName(meterId);
  if (!sheet) {
    sheet = ss.insertSheet(meterId);
  }
  
  sheet.clear();

  // Title Row 1
  sheet.getRange("A1").setValue(`EV CHARGING LOG - UNIT # ${meterId}`)
    .setFontWeight("bold").setFontSize(14).setFontColor("#00B050");

  // Config Row 3
  sheet.getRange("A3").setValue("Battery Capacity:").setFontWeight("bold");
  sheet.getRange("B3").setValue(69.2).setNumberFormat("#,##0.0");
  sheet.getRange("C3").setValue("Home (Fast) Efficiency:").setFontWeight("bold");
  sheet.getRange("D3").setValue(0.90).setNumberFormat("0.0%");
  sheet.getRange("E3").setValue("AC (Slow) Efficiency:").setFontWeight("bold");
  sheet.getRange("F3").setValue(0.85).setNumberFormat("0.0%");

  // KPI Dashboard Row 4 (Excel Top Portion Match)
  sheet.getRange("A4").setValue("Total Net Energy:").setFontWeight("bold");
  sheet.getRange("B4").setFormula("=SUM(F7:F100)").setFontWeight("bold").setBackground("#EAECEE").setNumberFormat('#,##0.00" kWh"');

  sheet.getRange("C4").setValue("Total Energy Wasted:").setFontWeight("bold");
  sheet.getRange("D4").setFormula("=SUM(H7:H100)").setFontWeight("bold").setBackground("#EAECEE").setNumberFormat('#,##0.00" kWh"');

  sheet.getRange("E4").setValue("Total Units Consumed:").setFontWeight("bold");
  sheet.getRange("F4").setFormula("=SUM(I7:I100)").setFontWeight("bold").setBackground("#00B050").setFontColor("#FFFFFF").setNumberFormat('#,##0.00" kWh"');

  // Headers Row 6
  const headers = [
    "Date", "Start Battery %", "End Battery %", "Charger (Home/AC)",
    "% Added", "Net Battery (kWh)", "Efficiency", "Heat Wastage (kWh)", "Units Consumed (kWh)"
  ];
  sheet.getRange("A6:I6").setValues([headers]).setFontWeight("bold").setBackground("#1E293B").setFontColor("#F8FAFC");

  // Seed sample rows for Unit 1 and Unit 3
  if (meterId === "030260011297") {
    saveEntryToSheet(meterId, { date: "2026-11-14", startPct: 80, endPct: 100, charger: "AC" });
  } else if (meterId === "030260015442") {
    saveEntryToSheet(meterId, { date: "2026-11-14", startPct: 44, endPct: 60, charger: "AC" });
    saveEntryToSheet(meterId, { date: "2026-11-14", startPct: 60, endPct: 100, charger: "AC" });
    saveEntryToSheet(meterId, { date: "2026-11-14", startPct: 50, endPct: 100, charger: "AC" });
    saveEntryToSheet(meterId, { date: "2026-11-14", startPct: 61, endPct: 100, charger: "AC" });
    saveEntryToSheet(meterId, { date: "2026-11-14", startPct: 26, endPct: 100, charger: "AC" });
  }

  sheet.autoResizeColumns(1, 9);
  return sheet;
}
