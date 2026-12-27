/**
 * ============================================================================
 * GOOGLE APPS SCRIPT FOR EV CHARGING UNITS TRACKER (SOURCE DATABASE)
 * Project Script ID: 1RVEk5K05i6zRiOkzUBRM4u8Lf-2S_YYe_1HjZRr7Bdr1VHubbc1R00nV
 * ============================================================================
 */

const METERS = ["030260011297", "030260011960", "030260015442"];

/**
 * Universal Spreadsheet Resolver
 */
function getSpreadsheet() {
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    const propId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
    if (propId) {
      try {
        ss = SpreadsheetApp.openById(propId);
      } catch (e) {
        console.warn("Could not open sheet by ID:", propId, e);
      }
    }
  }
  return ss;
}

/**
 * Handle GET Requests (supports JSON & JSONP for zero-CORS browser support)
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || "get_all_data";
    const callback = params.callback || null;
    
    // Bind specific Google Sheet ID if passed
    if (params.sheetId) {
      let rawId = params.sheetId.trim();
      if (rawId.indexOf("/d/") !== -1) {
        rawId = rawId.split("/d/")[1].split("/")[0];
      }
      PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID", rawId);
      setupSpreadsheet(rawId);
    }

    if (action === "ping") {
      const ss = getSpreadsheet();
      return createUniversalResponse({ 
        status: "ok", 
        message: "EV Charging Apps Script Online", 
        sheetConnected: ss ? true : false,
        sheetName: ss ? ss.getName() : "None",
        sheetUrl: ss ? ss.getUrl() : null
      }, callback);
    }
    
    if (action === "setup_sheet") {
      const ss = setupSpreadsheet();
      return createUniversalResponse({ 
        status: "ok", 
        message: "Spreadsheet formatted and seeded successfully", 
        sheetUrl: ss.getUrl() 
      }, callback);
    }

    if (action === "get_all_data") {
      const data = getAllMetersData();
      return createUniversalResponse({ status: "ok", meters: data }, callback);
    }

    if (action === "save_entry") {
      const meterId = params.meterId;
      const entryJson = params.entry ? JSON.parse(params.entry) : null;
      if (meterId && entryJson) {
        saveEntryToSheet(meterId, entryJson);
        const data = getAllMetersData();
        return createUniversalResponse({ status: "ok", message: "Entry saved", meters: data }, callback);
      }
    }

    if (action === "delete_entry") {
      const meterId = params.meterId;
      const rowIndex = parseInt(params.rowIndex);
      if (meterId && !isNaN(rowIndex)) {
        deleteEntryFromSheet(meterId, rowIndex);
        const data = getAllMetersData();
        return createUniversalResponse({ status: "ok", message: "Entry deleted", meters: data }, callback);
      }
    }

    if (action === "archive_batch") {
      const meterId = params.meterId;
      const note = params.note || "Settlement";
      if (meterId) {
        archiveMeterEntriesFromSheet(meterId, note);
        const data = getAllMetersData();
        return createUniversalResponse({ status: "ok", message: "Entries archived", meters: data }, callback);
      }
    }

    if (action === "update_config") {
      const meterId = params.meterId;
      const configJson = params.config ? JSON.parse(params.config) : null;
      if (meterId && configJson) {
        updateMeterConfig(meterId, configJson);
        const data = getAllMetersData();
        return createUniversalResponse({ status: "ok", message: "Config updated", meters: data }, callback);
      }
    }

    const data = getAllMetersData();
    return createUniversalResponse({ status: "ok", meters: data }, callback);
  } catch (err) {
    return createUniversalResponse({ status: "error", message: err.toString() }, e && e.parameter && e.parameter.callback);
  }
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

    if (action === "save_entry") {
      saveEntryToSheet(postData.meterId, postData.entry);
      const data = getAllMetersData();
      return createUniversalResponse({ status: "ok", message: "Entry saved", meters: data });
    }

    if (action === "delete_entry") {
      deleteEntryFromSheet(postData.meterId, postData.rowIndex);
      const data = getAllMetersData();
      return createUniversalResponse({ status: "ok", message: "Entry deleted", meters: data });
    }

    if (action === "archive_batch") {
      archiveMeterEntriesFromSheet(postData.meterId, postData.note);
      const data = getAllMetersData();
      return createUniversalResponse({ status: "ok", message: "Entries archived", meters: data });
    }

    if (action === "update_config") {
      updateMeterConfig(postData.meterId, postData.config);
      const data = getAllMetersData();
      return createUniversalResponse({ status: "ok", message: "Config updated", meters: data });
    }

    const data = getAllMetersData();
    return createUniversalResponse({ status: "ok", meters: data });
  } catch (err) {
    return createUniversalResponse({ status: "error", message: err.toString() });
  }
}

/**
 * Universal Response Creator (JSON or JSONP)
 */
function createUniversalResponse(data, callback) {
  const jsonString = JSON.stringify(data);
  if (callback) {
    return ContentService.createTextOutput(callback + "(" + jsonString + ")")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(jsonString)
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * READ ALL DATA DIRECTLY FROM GOOGLE SHEETS
 */
function getAllMetersData() {
  const ss = getSpreadsheet() || setupSpreadsheet();
  const result = {};

  METERS.forEach(meterId => {
    let sheet = ss.getSheetByName(meterId);
    if (!sheet) {
      sheet = setupMeterSheet(ss, meterId);
    }

    const batteryCap = parseFloat(sheet.getRange("B3").getValue()) || 69.2;
    const rawHomeEff = sheet.getRange("D3").getValue();
    const homeEff = (typeof rawHomeEff === "number" && rawHomeEff <= 1) ? (rawHomeEff * 100) : (parseFloat(rawHomeEff) || 90.0);
    const rawAcEff = sheet.getRange("F3").getValue();
    const acEff = (typeof rawAcEff === "number" && rawAcEff <= 1) ? (rawAcEff * 100) : (parseFloat(rawAcEff) || 85.0);

    const entries = [];
    const lastRow = sheet.getLastRow();
    if (lastRow >= 7) {
      const values = sheet.getRange(7, 1, lastRow - 6, 9).getValues();
      values.forEach((row, idx) => {
        if (row[0] || (row[1] !== "" && row[1] !== null && row[1] !== undefined)) {
          const rawDate = row[0];
          let dateStr = "";
          if (rawDate instanceof Date) {
            dateStr = Utilities.formatDate(rawDate, Session.getScriptTimeZone() || "GMT", "yyyy-MM-dd");
          } else if (rawDate) {
            dateStr = String(rawDate);
          } else {
            dateStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT", "yyyy-MM-dd");
          }

          const rawStart = row[1];
          const startPct = (typeof rawStart === "number" && rawStart <= 1 && rawStart > 0) ? (rawStart * 100) : (parseFloat(rawStart) || 0);

          const rawEnd = row[2];
          const endPct = (typeof rawEnd === "number" && rawEnd <= 1 && rawEnd > 0) ? (rawEnd * 100) : (parseFloat(rawEnd) || 0);

          const charger = String(row[3] || "AC").trim();

          const rawPctAdded = row[4];
          const pctAdded = (typeof rawPctAdded === "number" && rawPctAdded <= 1) ? rawPctAdded : ((endPct - startPct) / 100);

          const netBattery = parseFloat(row[5]) || (pctAdded * batteryCap);
          const rawEff = row[6];
          const efficiency = (typeof rawEff === "number" && rawEff <= 1) ? rawEff : (charger.toUpperCase() === "HOME" ? homeEff / 100 : acEff / 100);
          const heatWastage = parseFloat(row[7]) || 0;
          const unitsConsumed = parseFloat(row[8]) || (efficiency > 0 ? (netBattery / efficiency) : 0);

          entries.push({
            sheetRow: 7 + idx,
            date: dateStr,
            startPct: startPct,
            endPct: endPct,
            charger: charger,
            pctAdded: pctAdded,
            netBattery: netBattery,
            efficiency: efficiency,
            heatWastage: heatWastage,
            unitsConsumed: unitsConsumed
          });
        }
      });
    }

    const archives = getArchivesForMeter(ss, meterId);

    result[meterId] = {
      config: {
        batteryCapacity: batteryCap,
        homeEfficiency: homeEff,
        acEfficiency: acEff
      },
      entries: entries,
      archives: archives
    };
  });

  return result;
}

/**
 * Get archive logs from Archive tab
 */
function getArchivesForMeter(ss, meterId) {
  const archSheet = ss.getSheetByName("Archive");
  if (!archSheet || archSheet.getLastRow() < 2) return [];

  const values = archSheet.getRange(2, 1, archSheet.getLastRow() - 1, 12).getValues();
  const archivesMap = {};

  values.forEach(row => {
    const rowMeter = String(row[1]).trim();
    if (rowMeter === meterId) {
      const batchId = String(row[0]) + "_" + String(row[2]);
      if (!archivesMap[batchId]) {
        archivesMap[batchId] = {
          id: batchId,
          meterId: meterId,
          timestamp: row[0],
          note: row[2] || "Archived Settlement",
          totalNet: 0,
          totalWasted: 0,
          totalUnits: 0,
          entries: []
        };
      }
      const net = parseFloat(row[8]) || 0;
      const wasted = parseFloat(row[10]) || 0;
      const units = parseFloat(row[11]) || 0;
      archivesMap[batchId].totalNet += net;
      archivesMap[batchId].totalWasted += wasted;
      archivesMap[batchId].totalUnits += units;
      archivesMap[batchId].entries.push({
        date: String(row[3]),
        startPct: (parseFloat(row[4]) || 0) * (row[4] <= 1 ? 100 : 1),
        endPct: (parseFloat(row[5]) || 0) * (row[5] <= 1 ? 100 : 1),
        charger: row[6],
        pctAdded: parseFloat(row[7]) || 0,
        netBattery: net,
        efficiency: parseFloat(row[9]) || 0.85,
        heatWastage: wasted,
        unitsConsumed: units
      });
    }
  });

  return Object.values(archivesMap).reverse();
}

/**
 * Save entry to meter sheet
 */
function saveEntryToSheet(meterId, entry) {
  const ss = getSpreadsheet() || setupSpreadsheet();
  let sheet = ss.getSheetByName(meterId);
  if (!sheet) sheet = setupMeterSheet(ss, meterId);

  let targetRow = 7;
  while (sheet.getRange(targetRow, 1).getValue() !== "" && targetRow <= 500) {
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
 * Delete a specific entry row in the sheet
 */
function deleteEntryFromSheet(meterId, rowIndex) {
  const ss = getSpreadsheet() || setupSpreadsheet();
  const sheet = ss.getSheetByName(meterId);
  if (!sheet) return;
  const targetRow = 7 + rowIndex;
  if (targetRow <= sheet.getLastRow()) {
    sheet.deleteRow(targetRow);
  }
}

/**
 * Archive active rows directly from the Google Sheet
 */
function archiveMeterEntriesFromSheet(meterId, note) {
  const ss = getSpreadsheet() || setupSpreadsheet();
  const sheet = ss.getSheetByName(meterId);
  if (!sheet || sheet.getLastRow() < 7) return;

  let archSheet = ss.getSheetByName("Archive");
  if (!archSheet) {
    archSheet = ss.insertSheet("Archive");
    archSheet.appendRow(["Archived At", "Meter ID", "Batch Note", "Date", "Start %", "End %", "Charger", "% Added", "Net Battery (kWh)", "Efficiency", "Heat Wastage (kWh)", "Units Consumed (kWh)"]);
    archSheet.getRange(1, 1, 1, 12).setFontWeight("bold").setBackground("#334155").setFontColor("#FFFFFF");
  }

  const numRows = sheet.getLastRow() - 6;
  const values = sheet.getRange(7, 1, numRows, 9).getValues();
  const timestampStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "GMT", "yyyy-MM-dd HH:mm:ss");

  const rowsToAdd = [];
  values.forEach(r => {
    if (r[0] || r[1] !== "") {
      rowsToAdd.push([
        timestampStr,
        meterId,
        note || "Settlement",
        r[0] instanceof Date ? Utilities.formatDate(r[0], Session.getScriptTimeZone() || "GMT", "yyyy-MM-dd") : String(r[0]),
        r[1],
        r[2],
        r[3],
        r[4],
        r[5],
        r[6],
        r[7],
        r[8]
      ]);
    }
  });

  if (rowsToAdd.length > 0) {
    archSheet.getRange(archSheet.getLastRow() + 1, 1, rowsToAdd.length, 12).setValues(rowsToAdd);
  }

  sheet.getRange(7, 1, Math.max(1, numRows), 9).clearContent();
}

/**
 * Update meter configuration in Sheet
 */
function updateMeterConfig(meterId, config) {
  const ss = getSpreadsheet() || setupSpreadsheet();
  const sheet = ss.getSheetByName(meterId);
  if (sheet) {
    if (config.batteryCapacity) sheet.getRange("B3").setValue(config.batteryCapacity);
    if (config.homeEfficiency) sheet.getRange("D3").setValue(config.homeEfficiency / 100);
    if (config.acEfficiency) sheet.getRange("F3").setValue(config.acEfficiency / 100);
  }
}

/**
 * Setup All 3 Sheets with exact Excel layout and formulas
 */
function setupSpreadsheet(optSheetId) {
  let ss = null;
  if (optSheetId) {
    try { ss = SpreadsheetApp.openById(optSheetId); } catch(e){}
  }
  if (!ss) ss = getSpreadsheet();
  if (!ss) {
    ss = SpreadsheetApp.create("EV Charging Units Tracker");
    PropertiesService.getScriptProperties().setProperty("SPREADSHEET_ID", ss.getId());
  }

  METERS.forEach(meterId => setupMeterSheet(ss, meterId));
  return ss;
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

  // Seed initial rows matching original Excel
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
