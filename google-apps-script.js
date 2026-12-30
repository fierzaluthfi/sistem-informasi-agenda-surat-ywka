/**
 * ===================================================================
 * GOOGLE APPS SCRIPT - SISTEM AGENDA SURAT SMA YWKA BANDUNG
 * VERSI 3.15 (MULTI-TAHUN 2026 & 2027 + AUTO-SETUP SHEET & FOLDER DRIVE 2027)
 * ===================================================================
 * 
 * PANDUAN CEPAT PERBAIKAN:
 * 1. Buka Google Spreadsheet SMA YWKA Anda di browser:
 *    https://docs.google.com/spreadsheets/d/1RzsLrm9_FOUUzDjyq60zyGBkrADROCtdrnRGvecST3k/edit?gid=381566345#gid=381566345
 * 2. Klik menu "Ekstensi" (Extensions) > "Apps Script".
 * 3. Hapus semua teks yang ada di editor Apps Script.
 * 4. Salin (Copy) seluruh isi file ini, lalu Tempel (Paste) ke editor tersebut.
 * 5. Klik ikon Simpan (Save).
 * 6. (OPSIONAL) Pilih fungsi "siapkanTahun2027" lalu klik "Run/Jalankan" untuk langsung
 *    membuat tab "SURAT KELUAR 2027", "SURAT MASUK 2027", dan folder Drive 2027.
 *    (Atau otomatis dibuat saat aplikasi web mengakses tahun 2027!)
 * 7. Klik tombol "Deploy" (di kanan atas) > "Manage deployments" (atau "New deployment").
 * 8. Jika Manage deployments: klik ikon pensil (Edit), pilih Version: "New version",
 *    - Execute as: "Me" (email Anda)
 *    - Who has access: "Anyone" (Siapa saja yang memiliki link) -> PENTING!
 * 9. Klik "Deploy", izinkan akses (Authorize access) Google Drive & Sheets.
 * 10. URL Web App (/exec) TETAP SAMA jika diperbarui melalui Manage deployments!
 */

// Konstanta Default Nama Sheet & Folder Drive SMA YWKA
const SHEET_SURAT_KELUAR = "SURAT KELUAR 2026";
const SHEET_SURAT_MASUK = "SURAT MASUK 2026";
const FOLDER_DRIVE_ID = "1e3YGwqV7cK0f7LVGyyxClgC7hTtVEL8A"; // Folder Utama Arsip SMA YWKA
const FOLDER_SURAT_KELUAR_ID = "15sHeKCXOjXDAFfHJtzKKZYA9OpYQb3R5"; // Folder Surat Keluar 2026
const FOLDER_SURAT_MASUK_ID = "11QCXz3fc9TCr993YIWIrH5JPwBr3my2W"; // Folder Surat Masuk 2026
const FOLDER_DRIVE_UTAMA = "Arsip Surat SMA YWKA";
const SPREADSHEET_ID = "1RzsLrm9_FOUUzDjyq60zyGBkrADROCtdrnRGvecST3k";

/**
 * Helper: Tentukan tahun aktif (4 digit) dari parameter/payload, default sesuai tahun kalender (>=2027 -> "2027", selain itu "2026")
 */
function resolveTargetYear(rawYear) {
  const s = String(rawYear || "").replace("/", "").trim();
  const m = s.match(/\b(202[4-9]|203[0-5])\b/);
  if (m && m[1]) return m[1];
  const nowY = new Date().getFullYear();
  return nowY >= 2027 ? "2027" : "2026";
}

function getSheetNameByYear(type, year) {
  const yr = resolveTargetYear(year);
  return (String(type).toLowerCase() === "masuk" ? "SURAT MASUK " : "SURAT KELUAR ") + yr;
}

function getDriveSubfolderNameByYear(type, year) {
  const yr = resolveTargetYear(year);
  return (String(type).toLowerCase() === "masuk" ? "Surat Masuk " : "Surat Keluar ") + yr;
}

function getMainArchiveFolder() {
  try {
    return DriveApp.getFolderById(FOLDER_DRIVE_ID);
  } catch (e) {
    const folderIter = DriveApp.getFoldersByName(FOLDER_DRIVE_UTAMA);
    if (folderIter.hasNext()) return folderIter.next();
    return DriveApp.createFolder(FOLDER_DRIVE_UTAMA);
  }
}

/**
 * Helper: Dapatkan atau buat folder Drive Surat Keluar / Masuk sesuai tahun (2026, 2027, dst)
 */
function getOrCreateDriveSubfolder(type, year, autoCreate) {
  const isMasuk = (String(type).toLowerCase() === "masuk");
  const yr = resolveTargetYear(year);
  const targetFolderName = getDriveSubfolderNameByYear(type, yr);

  // Untuk tahun 2026, pertahankan ID folder lama yang sudah tersimpan
  if (yr === "2026") {
    const legacyId = isMasuk ? FOLDER_SURAT_MASUK_ID : FOLDER_SURAT_KELUAR_ID;
    if (legacyId) {
      try {
        const f = DriveApp.getFolderById(legacyId);
        if (f) return f;
      } catch (e) {
        Logger.log("getFolderById legacy info: " + e.message);
      }
    }
  }

  try {
    const parent = getMainArchiveFolder();
    if (parent) {
      const subIter = parent.getFoldersByName(targetFolderName);
      if (subIter.hasNext()) return subIter.next();
      if (autoCreate !== false) {
        const created = parent.createFolder(targetFolderName);
        try {
          created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        } catch (eShare) {
          Logger.log("Info sharing folder " + targetFolderName + ": " + eShare.message);
        }
        return created;
      }
    }
  } catch (e) {
    Logger.log("getOrCreateDriveSubfolder error: " + e.message);
  }

  const byName = DriveApp.getFoldersByName(targetFolderName);
  if (byName.hasNext()) return byName.next();
  return null;
}

/**
 * Helper: Dapatkan sheet untuk tahun tertentu, atau buat otomatis dengan format standar SMA YWKA
 */
function getOrCreateYearSheet(ss, type, year, createIfMissing) {
  const isMasuk = (String(type).toLowerCase() === "masuk");
  const yr = resolveTargetYear(year);
  const targetName = getSheetNameByYear(type, yr);

  let sheet = ss.getSheetByName(targetName);
  if (sheet || !createIfMissing) return sheet;

  sheet = ss.insertSheet(targetName);
  const initialTemplateRows = 100;

  if (!isMasuk) {
    // SURAT KELUAR (Kolom A..N = 14 kolom, Header Baris 1..3, Data mulai Baris 4)
    const refSheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
    if (refSheet) {
      try {
        const headerRange = refSheet.getRange(1, 1, 3, 14);
        headerRange.copyTo(sheet.getRange(1, 1, 3, 14), SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);
        for (let c = 1; c <= 14; c++) {
          sheet.setColumnWidth(c, refSheet.getColumnWidth(c));
        }
        for (let r = 1; r <= 3; r++) {
          sheet.setRowHeight(r, refSheet.getRowHeight(r));
        }
      } catch (eCopyH) { }
      sheet.getRange(1, 1).setValue("BUKU AGENDA SURAT KELUAR " + yr + " - SMAS YWKA BANDUNG");
      try {
        if (refSheet.getLastRow() >= 4) {
          refSheet.getRange(4, 1, 1, 14).copyTo(
            sheet.getRange(4, 1, initialTemplateRows, 14),
            SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
            false
          );
          refSheet.getRange(4, 2, 1, 1).copyTo(
            sheet.getRange(4, 2, initialTemplateRows, 1),
            SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
            false
          );
        }
      } catch (eCopyR) { }
    } else {
      sheet.getRange(1, 1, 1, 14).merge().setValue("BUKU AGENDA SURAT KELUAR " + yr + " - SMAS YWKA BANDUNG").setFontWeight("bold").setFontSize(13);
      const headers = [[
        "NO. URUT", "CEKLIST", "KODE", "NO. AGENDA", "INSTANSI", "BULAN", "TAHUN",
        "TANGGAL SURAT", "PERIHAL", "DARI", "KEPADA", "PETUGAS", "KETERANGAN", "LAMPIRAN"
      ]];
      sheet.getRange(3, 1, 1, 14).setValues(headers).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
      try {
        const cbRule = SpreadsheetApp.newDataValidation().requireCheckbox().build();
        sheet.getRange(4, 2, initialTemplateRows, 1).setDataValidation(cbRule);
      } catch (eCb) { }
    }

    const templateRows = [];
    for (let i = 1; i <= initialTemplateRows; i++) {
      templateRows.push([i, false, "", "", "", "", "", "", "", "", "", "", "", ""]);
    }
    sheet.getRange(4, 1, initialTemplateRows, 14).setValues(templateRows);
    sheet.getRange(4, 8, initialTemplateRows, 1).setNumberFormat("dd/mm/yyyy");
    try {
      sheet.getRange(3, 1, initialTemplateRows + 1, 14).setBorder(true, true, true, true, true, true);
    } catch (eBrd) { }
  } else {
    // SURAT MASUK (Kolom A..J = 10 kolom, Header Baris 1, Data mulai Baris 2)
    const refSheet = ss.getSheetByName(SHEET_SURAT_MASUK);
    if (refSheet) {
      try {
        refSheet.getRange(1, 1, 1, 10).copyTo(sheet.getRange(1, 1, 1, 10), SpreadsheetApp.CopyPasteType.PASTE_NORMAL, false);
        for (let c = 1; c <= 10; c++) {
          sheet.setColumnWidth(c, refSheet.getColumnWidth(c));
        }
        sheet.setRowHeight(1, refSheet.getRowHeight(1));
      } catch (eCopyHM) { }
      try {
        const a1Val = String(sheet.getRange(1, 1).getValue() || "");
        if (a1Val.indexOf("2026") !== -1) {
          sheet.getRange(1, 1).setValue(a1Val.replace(/2026/g, yr));
        }
      } catch (eA1) { }
      try {
        if (refSheet.getLastRow() >= 2) {
          refSheet.getRange(2, 1, 1, 10).copyTo(
            sheet.getRange(2, 1, initialTemplateRows, 10),
            SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
            false
          );
          const dvF = refSheet.getRange(2, 6).getDataValidation();
          if (dvF) {
            const relaxedDv = dvF.copy().setAllowInvalid(true).build();
            sheet.getRange(2, 6, initialTemplateRows, 1).setDataValidation(relaxedDv);
          }
        }
      } catch (eCopyRM) { }
    } else {
      const headers = [[
        "NO. URUT", "NO. AGENDA / SURAT", "TANGGAL SURAT", "TANGGAL DITERIMA",
        "PERIHAL", "DARI", "KEPADA", "KODE KLASIFIKASI", "KETERANGAN", "LAMPIRAN"
      ]];
      sheet.getRange(1, 1, 1, 10).setValues(headers).setFontWeight("bold").setBackground("#0f172a").setFontColor("#ffffff");
    }

    const templateRowsM = [];
    for (let i = 1; i <= initialTemplateRows; i++) {
      templateRowsM.push([i, "", "", "", "", "", "", "", "", ""]);
    }
    sheet.getRange(2, 1, initialTemplateRows, 10).setValues(templateRowsM);
    sheet.getRange(2, 3, initialTemplateRows, 2).setNumberFormat("dd/mm/yyyy");
    try {
      sheet.getRange(1, 1, initialTemplateRows + 1, 10).setBorder(true, true, true, true, true, true);
    } catch (eBrdM) { }
  }

  sheet.setFrozenRows(!isMasuk ? 3 : 1);
  SpreadsheetApp.flush();
  Logger.log("✅ Sheet baru otomatis dibuat: " + targetName + " (gid: " + sheet.getSheetId() + ")");
  return sheet;
}

/**
 * Helper: Siapkan seluruh resource (Sheet Keluar, Sheet Masuk, Folder Drive Keluar, Folder Drive Masuk) untuk tahun tertentu
 */
function setupYearResources(ss, year) {
  const yr = resolveTargetYear(year);
  const targetSs = ss || getTargetSpreadsheet();
  const mainFolder = getMainArchiveFolder();
  const fKeluar = getOrCreateDriveSubfolder("keluar", yr, true);
  const fMasuk = getOrCreateDriveSubfolder("masuk", yr, true);
  const sKeluar = getOrCreateYearSheet(targetSs, "keluar", yr, true);
  const sMasuk = getOrCreateYearSheet(targetSs, "masuk", yr, true);

  return {
    status: "success",
    year: yr,
    spreadsheetId: targetSs.getId(),
    spreadsheetName: targetSs.getName(),
    sheetKeluarName: sKeluar ? sKeluar.getName() : getSheetNameByYear("keluar", yr),
    sheetMasukName: sMasuk ? sMasuk.getName() : getSheetNameByYear("masuk", yr),
    sheetKeluarGid: sKeluar ? String(sKeluar.getSheetId()) : "",
    sheetMasukGid: sMasuk ? String(sMasuk.getSheetId()) : "",
    mainFolderUrl: mainFolder ? mainFolder.getUrl() : "",
    suratKeluarUrl: fKeluar ? fKeluar.getUrl() : "",
    suratMasukUrl: fMasuk ? fMasuk.getUrl() : ""
  };
}

/**
 * Fungsi Mandiri: Klik Run di Apps Script untuk langsung membuat Sheet & Folder Drive Tahun 2027
 */
function siapkanTahun2027() {
  const res = setupYearResources(getTargetSpreadsheet(), "2027");
  Logger.log("✅ Setup Tahun 2027 Selesai: " + JSON.stringify(res));
  return res;
}

/**
 * Helper: Buka spreadsheet aktif atau buka via Spreadsheet ID secara otomatis
 * Mencegah error null pointer jika script dipasang sebagai Standalone script
 */
function getTargetSpreadsheet() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (e) { }
  try {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (e) {
    throw new Error("Gagal membuka Spreadsheet SMA YWKA (ID: " + SPREADSHEET_ID + "): " + e.toString());
  }
}

/**
 * Helper Keamanan: Cegah Formula Injection (CWE-1236) sebelum menulis sel teks ke Google Sheets
 */
function sanitizeSheetCell(val) {
  if (val === undefined || val === null) return "";
  if (typeof val !== "string") return val;
  if (/^[=\+\-@\t\r]/.test(val)) {
    return "'" + val;
  }
  return val;
}

/**
 * Helper Keamanan: Pastikan berkas Drive berada di dalam folder arsip SMA YWKA (mencegah IDOR)
 */
function isFileInArchiveFolders(file) {
  if (!file) return false;
  const allowedIds = {};
  if (FOLDER_DRIVE_ID) allowedIds[FOLDER_DRIVE_ID] = true;
  if (FOLDER_SURAT_KELUAR_ID) allowedIds[FOLDER_SURAT_KELUAR_ID] = true;
  if (FOLDER_SURAT_MASUK_ID) allowedIds[FOLDER_SURAT_MASUK_ID] = true;

  try {
    const parents = file.getParents();
    while (parents.hasNext()) {
      const p = parents.next();
      const pid = p.getId();
      if (allowedIds[pid]) return true;
      try {
        const grandParents = p.getParents();
        while (grandParents.hasNext()) {
          if (allowedIds[grandParents.next().getId()]) return true;
        }
      } catch (eGp) { }
    }
  } catch (e) {
    return false;
  }
  return false;
}

/**
 * Helper Keamanan: Buang berkas Drive ke Sampah hanya jika berada di folder arsip sekolah
 */
function safeTrashArchiveFileById(fileId) {
  if (!fileId) return false;
  try {
    const f = DriveApp.getFileById(fileId);
    if (!f || f.isTrashed()) return false;
    if (!isFileInArchiveFolders(f)) {
      Logger.log("Ditolak: Berkas " + fileId + " berada di luar folder arsip SMA YWKA.");
      return false;
    }
    f.setTrashed(true);
    return true;
  } catch (e) {
    Logger.log("Info trash drive file ID " + fileId + ": " + e.toString());
    return false;
  }
}

/**
 * Helper Keamanan: Validasi MIME & ekstensi berkas upload agar tidak menyimpan HTML/SVG/Skrip berbahaya
 */
function isAllowedUploadFile(mimeType, fileName) {
  const extMatch = String(fileName || "").trim().toLowerCase().match(/\.([a-z0-9]{1,8})$/);
  const ext = extMatch ? extMatch[1] : "";
  const allowedExts = {
    pdf: true, jpg: true, jpeg: true, png: true, webp: true,
    doc: true, docx: true, xls: true, xlsx: true, txt: true
  };
  const mime = String(mimeType || "").toLowerCase().split(";")[0].trim();
  const allowedMimes = {
    "application/pdf": true,
    "image/jpeg": true,
    "image/jpg": true,
    "image/png": true,
    "image/webp": true,
    "application/msword": true,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": true,
    "application/vnd.ms-excel": true,
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": true,
    "text/plain": true,
    "application/octet-stream": true
  };
  if (ext && !allowedExts[ext]) return false;
  if (mime && !allowedMimes[mime]) return false;
  return Boolean(ext || mime);
}

/**
 * Helper: Pola regex ketat untuk mencocokkan nama berkas duplikat berdasarkan nomor agenda
 */
function buildStrictAgendaFileRegex(agendaToken) {
  const ag = String(agendaToken || "").trim();
  if (!ag || ag === "-" || ag === "0") return null;
  const escapedAg = ag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp("^(?:no\\.?\\s*|agenda\\s*)?" + escapedAg + "(?:\\s*-\\s*|\\s+|[_.])", "i");
}

/**
 * ===================================================================
 * FUNGSI PERBAIKAN & SINKRONISASI (BISA DIJALANKAN DARI APPS SCRIPT):
 * ===================================================================
 * Pilih fungsi ini di dropdown atas editor Apps Script lalu klik "Run/Jalankan":
 * 1. "sinkronkanBerkasDriveKeSpreadsheet": Memindai folder Drive "Surat Keluar 2026" & "Surat Masuk 2026",
 *    mencocokkan file PDF/Scan dengan Nomor Agenda, lalu mencentang Kolom B dan memasang link Drive ke Kolom N!
 * 2. "rapikanNomorAgendaKeluar": Otomatis memulihkan urutan nomor agenda 612 s/d 620 yang sempat acak-acakan!
 * 3. "bersihkanDuplikatDrive": Otomatis membersihkan seluruh file duplikat lama di Google Drive.
 * 4. "perbaikiBarisSuratMasuk": Otomatis merelokasi surat No. Urut 215 di baris 302 ke baris 214.
 */

/**
 * Helper: Ekstrak nomor agenda dari nama file (contoh: "No. 487 Hasil Rapat...", "612 Surat Tugas.pdf", "613.pdf")
 */
function extractAgendaFromFileName(fileName) {
  if (!fileName) return "";
  const clean = String(fileName).replace(/\.[a-zA-Z0-9]+$/, "").trim();

  // 1. Cek awalan "No. 487", "No 487", "Agenda 487", "Surat 487", "No.487"
  const m1 = clean.match(/(?:no\.?|agenda|surat)\s*(\d{1,4})/i);
  if (m1 && m1[1]) return String(parseInt(m1[1], 10));

  // 2. Cek angka di awal file: "487 ...", "487-...", "487_..."
  const m2 = clean.match(/^(\d{1,4})(?:[.\-_\s]|$)/);
  if (m2 && m2[1]) return String(parseInt(m2[1], 10));

  // 3. Cek pola kurung: "[487]" atau "(487)"
  const m3 = clean.match(/[\[(](\d{1,4})[\])]/);
  if (m3 && m3[1]) return String(parseInt(m3[1], 10));

  // 4. Cari angka terpisah (bukan tahun 2024-2027)
  const allNums = clean.match(/\b\d{1,4}\b/g);
  if (allNums && allNums.length > 0) {
    for (let k = 0; k < allNums.length; k++) {
      const num = parseInt(allNums[k], 10);
      if (num !== 2024 && num !== 2025 && num !== 2026 && num !== 2027) {
        return String(num);
      }
    }
  }

  return "";
}

/**
 * Helper: Dapatkan folder Surat Keluar sesuai tahun (default tahun aktif)
 */
function getSuratKeluarFolder(year) {
  return getOrCreateDriveSubfolder("keluar", year, true);
}

/**
 * Helper: Dapatkan folder Surat Masuk sesuai tahun (default tahun aktif)
 */
function getSuratMasukFolder(year) {
  return getOrCreateDriveSubfolder("masuk", year, true);
}

/**
 * ===================================================================
 * FUNGSI UTAMA SINKRONISASI BERKAS DRIVE KE SPREADSHEET:
 * ===================================================================
 * Memindai berkas di Google Drive, mencocokkan nomor agenda dengan baris Spreadsheet:
 * 1. Kolom B (Ceklis Berkas): Otomatis Dicentang (TRUE)
 * 2. Kolom N (Kolom 14 - LAMPIRAN): Diisi URL Link Google Drive (https://drive.google.com/file/d/.../view)
 * 3. Izin akses file otomatis disetel publik siapa saja yang punya link (View Only)
 */
function sinkronkanBerkasDriveKeSpreadsheet(year) {
  const yr = resolveTargetYear(year);
  const sheetKeluarName = getSheetNameByYear("keluar", yr);
  const sheetMasukName = getSheetNameByYear("masuk", yr);
  const result = {
    status: "success",
    year: yr,
    keluarScanned: 0,
    keluarMatched: 0,
    keluarUpdated: 0,
    masukScanned: 0,
    masukMatched: 0,
    masukUpdated: 0,
    matchedAgendas: [],
    details: []
  };

  const ss = getTargetSpreadsheet();

  // -------------------------------------------------------------
  // 1. SINKRONISASI SURAT KELUAR
  // -------------------------------------------------------------
  try {
    const fKeluar = getSuratKeluarFolder(yr);
    const sheetKeluar = ss ? getOrCreateYearSheet(ss, "keluar", yr, false) : null;

    if (fKeluar && sheetKeluar) {
      const lastRow = sheetKeluar.getLastRow();
      if (lastRow >= 4) {
        const totalScan = lastRow - 3;
        const rangeKeluar = sheetKeluar.getRange(4, 1, totalScan, 14);
        const valuesKeluar = rangeKeluar.getValues();

        // Buat pemetaan: no_agenda -> indeks baris di valuesKeluar
        const agendaToIndices = {};
        for (let i = 0; i < totalScan; i++) {
          const rawAg = String(valuesKeluar[i][3] || "").trim(); // Kolom D (Index 3)
          if (rawAg) {
            if (!agendaToIndices[rawAg]) agendaToIndices[rawAg] = [];
            agendaToIndices[rawAg].push(i);
          }
        }

        Logger.log("📁 Memindai berkas di folder: \"" + fKeluar.getName() + "\" (" + fKeluar.getId() + ")");
        const filesIter = fKeluar.getFiles();
        let hasChanges = false;

        while (filesIter.hasNext()) {
          const file = filesIter.next();
          if (file.isTrashed()) continue;
          result.keluarScanned++;

          const fileName = file.getName();
          const fileId = file.getId();
          const fileUrl = "https://drive.google.com/file/d/" + fileId + "/view?usp=drivesdk";

          // Set sharing View bagi siapa saja yang memiliki tautan
          try {
            file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          } catch (e) { }

          const extractedAgenda = extractAgendaFromFileName(fileName);
          if (!extractedAgenda) continue;

          // Cari baris yang cocok di Spreadsheet
          let targetIndices = agendaToIndices[extractedAgenda];
          if (!targetIndices || targetIndices.length === 0) {
            const numAg = parseInt(extractedAgenda, 10);
            if (!isNaN(numAg)) {
              targetIndices = agendaToIndices[String(numAg)] || agendaToIndices[String(numAg).padStart(3, "0")];
            }
          }

          if (targetIndices && targetIndices.length > 0) {
            result.keluarMatched++;
            if (result.matchedAgendas.indexOf(extractedAgenda) === -1) {
              result.matchedAgendas.push(extractedAgenda);
            }

            for (let k = 0; k < targetIndices.length; k++) {
              const rIdx = targetIndices[k];
              const curChecked = valuesKeluar[rIdx][1];
              const curLampiran = String(valuesKeluar[rIdx][13] || "").trim();

              if (!curChecked || !curLampiran.includes("drive.google.com") || curLampiran !== fileUrl) {
                valuesKeluar[rIdx][1] = true; // Kolom B: Checkbox TRUE
                valuesKeluar[rIdx][13] = fileUrl; // Kolom N: Link Drive
                hasChanges = true;
                result.keluarUpdated++;
                const msg = "✅ [Surat Keluar Agenda " + extractedAgenda + "] Dipasangkan dengan \"" + fileName + "\"";
                result.details.push(msg);
                Logger.log(msg);
              }
            }
          }
        }

        if (hasChanges) {
          // Tulis HANYA Kolom B (Kolom 2) dan Kolom N (Kolom 14) secara presisi agar tidak menyentuh kolom lain
          const colBValues = valuesKeluar.map(r => [r[1]]);
          const colNValues = valuesKeluar.map(r => [r[13]]);
          sheetKeluar.getRange(4, 2, totalScan, 1).setValues(colBValues);
          sheetKeluar.getRange(4, 14, totalScan, 1).setValues(colNValues);
          SpreadsheetApp.flush();
          Logger.log("💾 Kolom B dan Kolom N di Sheet " + sheetKeluarName + " berhasil diperbarui!");
        }
      }
    }
  } catch (errKeluar) {
    Logger.log("⚠️ Kendala sinkronisasi Surat Keluar: " + errKeluar.toString());
  }

  // -------------------------------------------------------------
  // 2. SINKRONISASI SURAT MASUK
  // -------------------------------------------------------------
  try {
    const fMasuk = getSuratMasukFolder(yr);
    const sheetMasuk = ss ? getOrCreateYearSheet(ss, "masuk", yr, false) : null;

    if (fMasuk && sheetMasuk) {
      const lastRowM = sheetMasuk.getLastRow();
      if (lastRowM >= 2) {
        const totalScanM = lastRowM - 1;
        const rangeMasuk = sheetMasuk.getRange(2, 1, totalScanM, 10);
        const valuesMasuk = rangeMasuk.getValues();

        const masukMap = {};
        for (let i = 0; i < totalScanM; i++) {
          const noUrut = String(valuesMasuk[i][0] || "").trim(); // Kolom A (Index 0)
          const noAgenda = String(valuesMasuk[i][1] || "").trim(); // Kolom B (Index 1)
          if (noUrut && !masukMap[noUrut]) masukMap[noUrut] = i;
          if (noAgenda && !masukMap[noAgenda]) masukMap[noAgenda] = i;
        }

        const filesIterM = fMasuk.getFiles();
        let hasChangesM = false;

        while (filesIterM.hasNext()) {
          const file = filesIterM.next();
          if (file.isTrashed()) continue;
          result.masukScanned++;

          const fileName = file.getName();
          const fileId = file.getId();
          const fileUrl = "https://drive.google.com/file/d/" + fileId + "/view?usp=drivesdk";

          try {
            file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          } catch (e) { }

          const extracted = extractAgendaFromFileName(fileName);
          if (!extracted) continue;

          let targetR = masukMap[extracted];
          if (targetR === undefined) {
            const num = parseInt(extracted, 10);
            if (!isNaN(num)) {
              targetR = masukMap[String(num)] !== undefined ? masukMap[String(num)] : masukMap[String(num).padStart(3, "0")];
            }
          }

          if (targetR !== undefined) {
            result.masukMatched++;
            const curLampiranM = String(valuesMasuk[targetR][9] || "").trim();
            if (!curLampiranM.includes("drive.google.com") || curLampiranM !== fileUrl) {
              valuesMasuk[targetR][9] = fileUrl; // Kolom J (Index 9)
              hasChangesM = true;
              result.masukUpdated++;
            }
          }
        }

        if (hasChangesM) {
          // Tulis HANYA Kolom J (Kolom 10) secara presisi agar TIDAK memicu aturan validasi data di Kolom F (sel F8)
          const colJValues = valuesMasuk.map(r => [r[9]]);
          sheetMasuk.getRange(2, 10, totalScanM, 1).setValues(colJValues);
          SpreadsheetApp.flush();
          Logger.log("💾 Kolom J di Sheet " + sheetMasukName + " berhasil diperbarui!");
        }
      }
    }
  } catch (errMasuk) {
    Logger.log("⚠️ Kendala sinkronisasi Surat Masuk (diabaikan agar Surat Keluar tetap aman): " + errMasuk.toString());
  }

  result.message = "Sinkronisasi selesai! Surat Keluar: " + result.keluarScanned + " file dipindai, " + result.keluarUpdated + " baris diperbarui ke 'Berkas Drive'. Surat Masuk: " + result.masukScanned + " file dipindai, " + result.masukUpdated + " baris diperbarui.";
  Logger.log("🏁 " + result.message);
  return result;
}
/**
 * ===================================================================
 * FUNGSI PEMBERSIH DUPLIKAT GOOGLE DRIVE (BISA DIJALANKAN MANDIRI DARI APPS SCRIPT):
 * ===================================================================
 * Memindai folder "Surat Keluar 2026" dan "Surat Masuk 2026".
 * Otomatis mendeteksi file yang terduplikasi (nama file sama persis atau nomor agenda sama).
 * Menyimpan 1 file TERBARU (berdasarkan tanggal update), dan memindahkan file lama ke Sampah (Trash).
 */
function bersihkanDuplikatDrive(year) {
  const yr = resolveTargetYear(year);
  const folderKeluarName = getDriveSubfolderNameByYear("keluar", yr);
  const folderMasukName = getDriveSubfolderNameByYear("masuk", yr);
  const result = {
    year: yr,
    keluarDibersihkan: 0,
    masukDibersihkan: 0,
    detail: []
  };

  let mainFolder;
  try {
    mainFolder = DriveApp.getFolderById(FOLDER_DRIVE_ID);
  } catch (e) {
    const folderIter = DriveApp.getFoldersByName(FOLDER_DRIVE_UTAMA);
    if (folderIter.hasNext()) {
      mainFolder = folderIter.next();
    }
  }

  if (!mainFolder) {
    Logger.log("Folder arsip utama SMA YWKA tidak ditemukan!");
    return result;
  }

  const ss = getTargetSpreadsheet();

  // 1. Bersihkan Folder Surat Keluar
  const fKeluar = getSuratKeluarFolder(yr);
  if (fKeluar) {
    const sheetKeluar = ss ? getOrCreateYearSheet(ss, "keluar", yr, false) : null;
    result.keluarDibersihkan = dedupFolder(fKeluar, result.detail, folderKeluarName, sheetKeluar, "keluar");
  }

  // 2. Bersihkan Folder Surat Masuk
  const fMasuk = getSuratMasukFolder(yr);
  if (fMasuk) {
    const sheetMasuk = ss ? getOrCreateYearSheet(ss, "masuk", yr, false) : null;
    result.masukDibersihkan = dedupFolder(fMasuk, result.detail, folderMasukName, sheetMasuk, "masuk");
  }

  Logger.log("=================================================");
  Logger.log("?? HASIL PEMBERSIHAN DUPLIKAT GOOGLE DRIVE:");
  Logger.log("?? Surat Keluar duplikat dibuang ke Sampah: " + result.keluarDibersihkan);
  Logger.log("?? Surat Masuk duplikat dibuang ke Sampah : " + result.masukDibersihkan);
  Logger.log("=================================================");

  return result;
}

function dedupFolder(folder, detailLog, folderName, sheet, sheetType) {
  let cleanedCount = 0;
  const filesIter = folder.getFiles();
  const fileGroups = {};

  while (filesIter.hasNext()) {
    const f = filesIter.next();
    if (f.isTrashed()) continue;

    const rawName = f.getName().trim();
    const normName = rawName.toLowerCase();

    // Deteksi nomor agenda di awal nama: "No. 619 ...", "No 619 ...", "619 - ..."
    let agendaKey = "";
    const agendaMatch = rawName.match(/^(?:no\.?|surat|agenda)?\s*([0-9]+(?:\.[a-z0-9]+)?)\b/i);
    if (agendaMatch && agendaMatch[1]) {
      agendaKey = "agenda_" + agendaMatch[1].toLowerCase();
    }

    const groupKey = agendaKey || normName;

    if (!fileGroups[groupKey]) {
      fileGroups[groupKey] = [];
    }
    fileGroups[groupKey].push({
      file: f,
      name: rawName,
      lastUpdated: f.getLastUpdated().getTime(),
      created: f.getDateCreated().getTime(),
      id: f.getId(),
      url: f.getUrl(),
      agendaNumber: agendaMatch ? agendaMatch[1] : ""
    });
  }

  // Proses setiap kelompok yang memiliki file ganda
  for (const key in fileGroups) {
    const group = fileGroups[key];
    if (group.length > 1) {
      // Urutkan dari yang paling baru diupdate ke yang lama
      group.sort(function (a, b) {
        return b.lastUpdated - a.lastUpdated;
      });

      const keptFile = group[0]; // Versi paling mutakhir dipertahankan

      for (let i = 1; i < group.length; i++) {
        const dup = group[i];
        try {
          dup.file.setTrashed(true);
          cleanedCount++;
          const logMsg = "[" + folderName + "] Membuang duplikat lama ke Sampah: \"" + dup.name + "\" (ID: " + dup.id + ") -> Menyisakan versi terbaru";
          detailLog.push(logMsg);
          Logger.log(logMsg);
        } catch (err) {
          Logger.log("Gagal membuang duplikat " + dup.name + ": " + err.toString());
        }
      }

      // Sinkronkan kembali URL berkas terbaru ke Google Spreadsheet jika ada nomor agenda
      if (sheet && keptFile.agendaNumber) {
        try {
          if (sheetType === "keluar") {
            const lastRow = sheet.getLastRow();
            if (lastRow >= 4) {
              const colD = sheet.getRange(4, 4, lastRow - 3, 1).getValues();
              for (let r = 0; r < colD.length; r++) {
                if (String(colD[r][0]).trim().toLowerCase() === keptFile.agendaNumber.toLowerCase()) {
                  sheet.getRange(r + 4, 2).setValue(true);
                  sheet.getRange(r + 4, 14).setValue(keptFile.url);
                  break;
                }
              }
            }
          } else if (sheetType === "masuk") {
            const lastRow = sheet.getLastRow();
            if (lastRow >= 2) {
              const colB = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
              for (let r = 0; r < colB.length; r++) {
                if (String(colB[r][0]).trim().toLowerCase() === keptFile.agendaNumber.toLowerCase()) {
                  sheet.getRange(r + 2, 10).setValue(keptFile.url);
                  break;
                }
              }
            }
          }
        } catch (e) {
          Logger.log("Info sinkron link sheet setelah dedup: " + e.toString());
        }
      }
    }
  }

  return cleanedCount;
}

/**
 * ===================================================================
 * FUNGSI PERBAIKAN URUTAN SURAT KELUAR (BISA DIJALANKAN MANDIRI DARI APPS SCRIPT):
 * ===================================================================
 * Memperbaiki nomor agenda Surat Keluar yang acak-acakan di baris 635 s/d 642:
 * - Baris 635 (No. Urut 656) dikembalikan ke No. Agenda 613 (Pengawas Silang TKA)
 * - Baris 636 (No. Urut 657) dipastikan No. Agenda 614 (Pengawas Silang TKA)
 * - Baris 637 (No. Urut 658) dikembalikan ke No. Agenda 615 (Pengawas Silang TKA), bukan 617 ganda!
 * - Baris 638 (No. Urut 659) dipastikan No. Agenda 616 (Surat Edaran ASAS)
 * - Baris 639 (No. Urut 660) dipastikan No. Agenda 617 (Surat Dispensasi FinExpo)
 * - Baris 640 s/d 642: No. Agenda 618, 619, 620
 * Hasilnya: urutan kembali sempurna 612, 613, 614, 615, 616, 617, 618, 619, 620!
 */
function rapikanNomorAgendaKeluar(year) {
  const yr = resolveTargetYear(year);
  const ss = getTargetSpreadsheet();
  const sheet = getOrCreateYearSheet(ss, "keluar", yr, false);
  if (!sheet) return "Sheet Surat Keluar " + yr + " tidak ditemukan!";

  const messages = [];

  // 1. Pindahkan surat keluar yang nyasar di bawah blok kosong (misal No. Agenda 691 di baris 730 -> baris 713)
  const relocateMsg = autoRelocateMisplacedSuratKeluar(sheet, yr);
  if (relocateMsg) messages.push(relocateMsg);

  // 2. Pengaman urutan historis baris 635 s/d 642 KHUSUS sheet 2026
  const lastRow = sheet.getLastRow();
  if (yr === "2026" && lastRow >= 642) {
    const checkRow637 = String(sheet.getRange(637, 4).getValue()).trim();
    if (checkRow637 === "617" || checkRow637 === "") {
      // 1. Baris 635 (No. Urut 656) -> Agenda 613 (Pengawas Silang TKA)
      sheet.getRange(635, 1).setValue(656);
      sheet.getRange(635, 2).setValue(true);
      sheet.getRange(635, 3).setValue("421.3/");
      sheet.getRange(635, 4).setValue("613");
      sheet.getRange(635, 5).setValue("/SMA YWKA TU/ ");
      sheet.getRange(635, 6).setValue("X");
      sheet.getRange(635, 7).setValue("/2026");
      sheet.getRange(635, 8).setValue(parseDateForSheet("26/10/2026")).setNumberFormat("dd/mm/yyyy");
      sheet.getRange(635, 9).setValue("Surat Pengawas Silang TKA an Achmad Chaidir Hidayat, S. Psi");
      sheet.getRange(635, 10).setValue("Syarif Hasanudin, S.Pd., Gr., M.M.");

      // 2. Baris 636 (No. Urut 657) -> Agenda 614 (Pengawas Silang TKA)
      sheet.getRange(636, 1).setValue(657);
      sheet.getRange(636, 2).setValue(true);
      sheet.getRange(636, 3).setValue("421.3/");
      sheet.getRange(636, 4).setValue("614");
      sheet.getRange(636, 5).setValue("/SMA YWKA TU/ ");
      sheet.getRange(636, 6).setValue("X");
      sheet.getRange(636, 7).setValue("/2026");
      sheet.getRange(636, 8).setValue(parseDateForSheet("26/10/2026")).setNumberFormat("dd/mm/yyyy");
      sheet.getRange(636, 9).setValue("Surat Pengawas Silang TKA an Achmad Chaidir Hidayat, S. Psi");
      sheet.getRange(636, 10).setValue("Syarif Hasanudin, S.Pd., Gr., M.M.");

      // 3. Baris 637 (No. Urut 658) -> Agenda 615 (Pengawas Silang TKA)
      sheet.getRange(637, 1).setValue(658);
      sheet.getRange(637, 2).setValue(true);
      sheet.getRange(637, 3).setValue("421.3/");
      sheet.getRange(637, 4).setValue("615");
      sheet.getRange(637, 5).setValue("/SMA YWKA TU/ ");
      sheet.getRange(637, 6).setValue("X");
      sheet.getRange(637, 7).setValue("/2026");
      sheet.getRange(637, 8).setValue(parseDateForSheet("26/10/2026")).setNumberFormat("dd/mm/yyyy");
      sheet.getRange(637, 9).setValue("Surat Pengawas Silang TKA an Achmad Chaidir Hidayat, S. Psi");
      sheet.getRange(637, 10).setValue("Syarif Hasanudin, S.Pd., Gr., M.M.");

      // 4. Baris 638 (No. Urut 659) -> Agenda 616 (Surat Edaran Kegiatan ASAS)
      sheet.getRange(638, 1).setValue(659);
      sheet.getRange(638, 3).setValue("421.3/");
      sheet.getRange(638, 4).setValue("616");
      sheet.getRange(638, 5).setValue("/SMA YWKA TU/ ");
      sheet.getRange(638, 6).setValue("X");
      sheet.getRange(638, 7).setValue("/2026");
      sheet.getRange(638, 8).setValue(parseDateForSheet("26/10/2026")).setNumberFormat("dd/mm/yyyy");
      sheet.getRange(638, 9).setValue("Surat Edaran Kegiatan ASAS");

      // 5. Baris 639 (No. Urut 660) -> Agenda 617 (Surat Dispensasi FinExpo Asli)
      sheet.getRange(639, 1).setValue(660);
      sheet.getRange(639, 2).setValue(true);
      sheet.getRange(639, 3).setValue("421.7/");
      sheet.getRange(639, 4).setValue("617");
      sheet.getRange(639, 5).setValue("/SMA YWKA TU/ ");
      sheet.getRange(639, 6).setValue("X");
      sheet.getRange(639, 7).setValue("/2026");
      sheet.getRange(639, 8).setValue(parseDateForSheet("29/10/2026")).setNumberFormat("dd/mm/yyyy");
      sheet.getRange(639, 9).setValue("Surat Dispensasi untuk Lomba Cerdas Cermat SMP & SMA FINEXPO OJK2026");
      sheet.getRange(639, 10).setValue("Syarif Hasanudin, S.Pd., Gr., M.M.");

      // 6. Baris 640 s/d 642 -> Agenda 618, 619, 620
      sheet.getRange(640, 1).setValue(661);
      sheet.getRange(640, 4).setValue("618");
      sheet.getRange(641, 1).setValue(662);
      sheet.getRange(641, 4).setValue("619");
      sheet.getRange(642, 1).setValue(663);
      sheet.getRange(642, 4).setValue("620");
      messages.push("Baris 635 s/d 642 (Agenda 613-620) telah dikoreksi.");
    }
  }

  return messages.join(" ") || "Semua urutan & posisi baris Surat Keluar sudah rapi.";
}

/**
 * Otomatis mendeteksi & memindahkan baris Surat Keluar yang tersimpan melompat ke paling bawah
 * (melewati blok baris template kosong seperti No. Agenda 691 di baris 730 -> baris 713 / No. Urut 734)
 */
function autoRelocateMisplacedSuratKeluar(sheet, year) {
  if (!sheet) return "Sheet Surat Keluar tidak valid.";
  const yr = resolveTargetYear(year);
  const lastRow = sheet.getLastRow();
  if (lastRow < 5) return "Data Surat Keluar masih sedikit.";

  const totalScan = lastRow - 3;
  const values = sheet.getRange(4, 1, totalScan, 14).getValues();

  // Cari baris kosong paling bawah (Kolom D agenda & Kolom I perihal sama-sama kosong)
  let lastEmptyIdx = -1;
  for (let i = values.length - 1; i >= 0; i--) {
    const colD = String(values[i][3] || "").trim();
    const colI = String(values[i][8] || "").trim();
    if (!colD && !colI) {
      lastEmptyIdx = i;
      break;
    }
  }

  if (lastEmptyIdx < 0) {
    return "Tidak ada celah baris kosong di Surat Keluar.";
  }

  // Kumpulkan baris terisi yang berada DI BAWAH lastEmptyIdx (baris nyasar akibat appendRow)
  const misplacedItems = [];
  for (let i = lastEmptyIdx + 1; i < values.length; i++) {
    const colD = String(values[i][3] || "").trim();
    const colI = String(values[i][8] || "").trim();
    if (colD || colI) {
      misplacedItems.push({
        srcIdx: i,
        srcRow: i + 4,
        data: values[i].slice(),
        numAgenda: parseInt(colD, 10) || 999999
      });
    }
  }

  if (misplacedItems.length === 0) {
    return "Semua baris Surat Keluar sudah berada pada posisi template yang benar.";
  }

  // Pengaman: pastikan celah kosong terdeteksi
  if ((yr === "2026" && lastEmptyIdx < 500) || misplacedItems.length > 100) {
    return "Tidak ada baris nyasar di blok akhir yang perlu direlokasi.";
  }

  // Telusuri mundur dari lastEmptyIdx untuk menemukan awal blok baris template kosong di akhir
  let firstEmptyOfTrailingBlock = lastEmptyIdx;
  while (firstEmptyOfTrailingBlock > 0) {
    const prevD = String(values[firstEmptyOfTrailingBlock - 1][3] || "").trim();
    const prevI = String(values[firstEmptyOfTrailingBlock - 1][8] || "").trim();
    if (!prevD && !prevI) {
      firstEmptyOfTrailingBlock--;
    } else {
      break;
    }
  }

  // Urutkan baris nyasar berdasarkan No. Agenda (misal 691, 692, ...)
  misplacedItems.sort((a, b) => a.numAgenda - b.numAgenda);

  const movedAgendas = [];
  let slotIdx = firstEmptyOfTrailingBlock;
  const anchorTemplateRow = Math.max(4, (firstEmptyOfTrailingBlock > 0 ? firstEmptyOfTrailingBlock - 1 : 0) + 4);

  for (let k = 0; k < misplacedItems.length; k++) {
    const item = misplacedItems[k];
    const movedAgendaStr = String(item.data[3] || "").trim();
    const movedPerihalLower = String(item.data[8] || "").trim().toLowerCase().substring(0, 20);

    // Cek anti-duplikasi: apakah surat yang persis sama sudah ada di atas celah kosong?
    let alreadyExistsAbove = false;
    if (movedAgendaStr && movedPerihalLower) {
      for (let chk = 0; chk < firstEmptyOfTrailingBlock; chk++) {
        const exD = String(values[chk][3] || "").trim();
        const exI = String(values[chk][8] || "").trim().toLowerCase().substring(0, 20);
        if (exD === movedAgendaStr && exI && (exI === movedPerihalLower || exI.indexOf(movedPerihalLower) !== -1)) {
          alreadyExistsAbove = true;
          break;
        }
      }
    }
    if (alreadyExistsAbove) {
      continue;
    }

    // Pastikan tidak menimpa baris yang sudah terisi
    while (slotIdx < item.srcIdx) {
      const sD = String(values[slotIdx][3] || "").trim();
      const sI = String(values[slotIdx][8] || "").trim();
      if (!sD && !sI) break;
      slotIdx++;
    }

    if (slotIdx >= item.srcIdx) continue;

    const targetRow = slotIdx + 4;
    const existingNoUrut = values[slotIdx][0] || item.data[0];
    const rowData = item.data.slice();
    rowData[0] = existingNoUrut; // Pertahankan No. Urut slot template (misal 734 di baris 713!)

    const driveLinkStr = String(rowData[13] || "").trim();
    rowData[1] = Boolean(driveLinkStr && (driveLinkStr.indexOf("http") !== -1 || rowData[1] === true || String(rowData[1]).toUpperCase() === "TRUE"));

    // Salin format & validasi checkbox dari baris anchor di atas sebelum menulis data
    try {
      sheet.getRange(anchorTemplateRow, 2, 1, 13).copyTo(
        sheet.getRange(targetRow, 2, 1, 13),
        SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
        false
      );
      sheet.getRange(anchorTemplateRow, 2, 1, 1).copyTo(
        sheet.getRange(targetRow, 2, 1, 1),
        SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
        false
      );
    } catch (eCopy) { }

    const tglRaw = rowData[7];
    const tglStr = formatToIndoDate(tglRaw);
    rowData[7] = tglStr;

    sheet.getRange(targetRow, 1, 1, rowData.length).setValues([rowData]);
    const dObj = parseDateForSheet(tglStr);
    if (dObj instanceof Date) {
      sheet.getRange(targetRow, 8).setValue(dObj).setNumberFormat("dd/mm/yyyy");
    }

    values[slotIdx] = rowData;
    movedAgendas.push(String(rowData[3] || existingNoUrut) + " -> Baris " + targetRow);
    slotIdx++;
  }

  // Kosongkan baris sumber lama yang sudah dipindahkan ke celah atas agar kembali menjadi template kosong bersih
  for (let k = misplacedItems.length - 1; k >= 0; k--) {
    const srcRow = misplacedItems[k].srcRow;
    try {
      sheet.getRange(srcRow, 2).setValue(false);
      sheet.getRange(srcRow, 3, 1, 12).clearContent();
    } catch (eDel) {
      sheet.getRange(srcRow, 3, 1, 12).clearContent();
    }
  }

  // Bersihkan sisa baris kosong hasil appendRow lama di ekor khusus sheet 2026 (> Baris 729 & No. Urut > 750)
  let extraTailDeleted = 0;
  let tailRow = sheet.getLastRow();
  while (yr === "2026" && tailRow > 729 && extraTailDeleted < 15) {
    const tailVals = sheet.getRange(tailRow, 1, 1, 14).getValues()[0];
    const tailUrut = Number(tailVals[0]);
    let tailHasData = false;
    for (let c = 2; c < 14; c++) {
      const s = String(tailVals[c] || "").trim();
      if (s && s !== "-" && s !== "/SMA YWKA TU/" && s !== "/2026") {
        tailHasData = true;
        break;
      }
    }
    if (!tailHasData && !isNaN(tailUrut) && tailUrut > 750) {
      try {
        sheet.deleteRow(tailRow);
        extraTailDeleted++;
        tailRow--;
      } catch (eTailDel) {
        break;
      }
    } else {
      break;
    }
  }

  SpreadsheetApp.flush();
  return "Berhasil merelokasi " + movedAgendas.length + " surat keluar (" + movedAgendas.join(", ") + ") ke posisi baris template yang benar!";
}

function perbaikiBarisSuratMasuk(year) {
  const yr = resolveTargetYear(year);
  const ss = getTargetSpreadsheet();
  const sheet = getOrCreateYearSheet(ss, "masuk", yr, false);
  if (!sheet) {
    Logger.log("Sheet tidak ditemukan: " + getSheetNameByYear("masuk", yr));
    return "Sheet tidak ditemukan";
  }
  const hasil = autoRelocateMisplacedSuratMasuk(sheet, yr);
  Logger.log(hasil);
  return hasil;
}

/**
 * Otomatis memindahkan baris surat masuk yang tersimpan di baris bawah (baris >= 302 khusus 2026)
 * kembali ke baris slot template yang benar di atas dan menghapus baris liar kosong di bawah.
 */
function autoRelocateMisplacedSuratMasuk(sheet, year) {
  if (!sheet) return "Sheet tidak valid";
  const yr = resolveTargetYear(year);
  if (yr !== "2026") {
    return "Sheet Surat Masuk " + yr + " sudah rapi.";
  }
  const lastRow = sheet.getLastRow();
  // Template SURAT MASUK 2026 berakhir di baris 301 (No. Urut 300)
  if (lastRow <= 301) return "Tidak ada baris salah di bawah baris 301.";

  const totalRows = lastRow - 1;
  const values = sheet.getRange(2, 1, totalRows, 10).getValues();
  let relocatedCount = 0;
  let deletedCount = 0;

  // Scan mundur dari baris terbawah ke baris 302 (indeks values >= 300)
  for (let i = values.length - 1; i >= 300; i--) {
    const curRow = i + 2; // Baris fisik di spreadsheet
    const rowNoUrut = String(values[i][0]).trim();
    const rowNoUrutNum = parseInt(rowNoUrut, 10);
    const rowAgenda = String(values[i][1]).trim();
    const rowPerihal = String(values[i][4]).trim();
    const rowLampiran = String(values[i][9]).trim();

    // HANYA relokasi surat yang memang punya No. Urut <= 300 tetapi nyasar ke baris >= 302
    // JANGAN pernah pindahkan surat No. Urut > 300 ke slot kosong di atas!
    if ((rowAgenda || rowPerihal) && !isNaN(rowNoUrutNum) && rowNoUrutNum > 0 && rowNoUrutNum <= 300) {
      for (let j = 0; j < Math.min(300, values.length); j++) {
        const slotUrut = String(values[j][0]).trim();
        const slotAgenda = String(values[j][1]).trim();
        const slotPerihal = String(values[j][4]).trim();

        if (slotUrut && rowNoUrut && slotUrut === rowNoUrut && !slotAgenda && !slotPerihal) {
          const properRow = j + 2;
          const dataToMove = values[i].slice();

          writeSuratMasukRowSafely(sheet, properRow, dataToMove, {});
          values[j] = dataToMove;
          try {
            sheet.deleteRow(curRow);
          } catch (e) {
            sheet.getRange(curRow, 1, 1, 10).clearContent();
          }
          relocatedCount++;
          break;
        }
      }
    } else if (!rowNoUrut && !rowAgenda && !rowPerihal && !rowLampiran) {
      // Hapus HANYA baris liar yang benar-benar kosong seluruhnya (tanpa No. Urut di Kolom A)
      try {
        sheet.deleteRow(curRow);
        deletedCount++;
      } catch (e) { }
    }
  }

  return "Selesai! Berhasil memindahkan " + relocatedCount + " surat ke slot template yang benar dan merapikan " + deletedCount + " baris kosong tanpa nomor urut di bawah.";
}

/**
 * Helper: Menulis satu baris SURAT MASUK 2026 dengan aman terhadap aturan Data Validation Kolom F (DARI)
 * dan format tanggal resmi dd/mm/yyyy.
 */
function writeSuratMasukRowSafely(sheet, targetRowIndex, rowData, payload) {
  const safeRow = rowData.slice();
  // Normalisasi Kolom F (indeks 5) terhadap Data Validation list bila ada di sel target
  try {
    const colFCell = sheet.getRange(targetRowIndex, 6);
    const dv = colFCell.getDataValidation();
    if (dv) {
      const criteria = dv.getCriteriaType();
      if (criteria === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) {
        const args = dv.getCriteriaValues();
        const allowedList = (args && Array.isArray(args[0])) ? args[0] : [];
        const rawDari = String(safeRow[5] || "").trim().replace(/^'+/, "");
        if (allowedList.length > 0) {
          let matchedOpt = "";
          for (let k = 0; k < allowedList.length; k++) {
            const opt = String(allowedList[k] || "").trim();
            if (opt.toLowerCase() === rawDari.toLowerCase()) {
              matchedOpt = opt;
              break;
            }
          }
          if (matchedOpt) {
            safeRow[5] = matchedOpt;
          } else if (!dv.getAllowInvalid()) {
            // Coba izinkan input atau gunakan LAIN-LAIN bila ada di daftar agar tidak membatalkan penulisan baris
            try {
              const relaxedDv = dv.copy().setAllowInvalid(true).build();
              colFCell.setDataValidation(relaxedDv);
            } catch (eDv) {
              for (let k = 0; k < allowedList.length; k++) {
                if (String(allowedList[k] || "").trim().toUpperCase() === "LAIN-LAIN") {
                  safeRow[5] = allowedList[k];
                  break;
                }
              }
            }
          }
        }
      }
    }
  } catch (eValCheck) { }

  try {
    sheet.getRange(targetRowIndex, 1, 1, safeRow.length).setValues([safeRow]);
  } catch (writeErr) {
    // Fallback jika Data Validation Kolom F masih memblokir penulisan satu baris sekaligus
    const msg = String(writeErr && writeErr.message ? writeErr.message : writeErr).toLowerCase();
    if (msg.indexOf("validation") !== -1 || msg.indexOf("validasi") !== -1) {
      try {
        sheet.getRange(targetRowIndex, 6).clearDataValidations();
      } catch (eClr) { }
      sheet.getRange(targetRowIndex, 1, 1, safeRow.length).setValues([safeRow]);
    } else {
      throw writeErr;
    }
  }

  const tglSuratRaw = (payload && payload.tanggal_surat) ? payload.tanggal_surat : safeRow[2];
  const tglMasukRaw = (payload && payload.tanggal_diterima) ? payload.tanggal_diterima : safeRow[3];
  const dObj1 = parseDateForSheet(tglSuratRaw);
  const dObj2 = parseDateForSheet(tglMasukRaw);
  if (dObj1 instanceof Date) {
    sheet.getRange(targetRowIndex, 3).setValue(dObj1).setNumberFormat("dd/mm/yyyy");
  } else if (safeRow[2]) {
    sheet.getRange(targetRowIndex, 3).setValue(safeRow[2]);
  }
  if (dObj2 instanceof Date) {
    sheet.getRange(targetRowIndex, 4).setValue(dObj2).setNumberFormat("dd/mm/yyyy");
  } else if (safeRow[3]) {
    sheet.getRange(targetRowIndex, 4).setValue(safeRow[3]);
  }

  try { repairDateCells(sheet, "masuk"); } catch (e) { }
  try {
    sheet.getRange(targetRowIndex, 1, 1, safeRow.length).setBorder(true, true, true, true, true, true);
  } catch (e) { }
  SpreadsheetApp.flush();
}

/**
 * Helper: Kosongkan isi data surat masuk pada baris yang cocok (hanya B..J, TIDAK menghapus baris & TIDAK mengubah No. Urut Kolom A)
 * serta membuang berkas Google Drive terkait ke Sampah.
 */
function clearSingleSuratMasukRow(sheet, item, sheetValues) {
  const noAgendaStr = String((item && item.no_agenda) || "").trim();
  const hasValidAgenda = Boolean(noAgendaStr && noAgendaStr !== "-");
  const noUrutStr = String((item && item.no_urut) || "").trim();
  const driveUrlParam = String((item && item.drive_url) || "").trim();
  const deleteAllMatching = Boolean(item && item.delete_all_matching);
  const rowIndex = parseInt(item && item.row_index, 10);

  const lastRow = sheet.getLastRow();
  const values = sheetValues || (lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, 10).getValues() : []);
  const matchedRows = [];
  const seenRowMap = {};

  function addMatch(r) {
    if (r >= 2 && r <= lastRow && !seenRowMap[r]) {
      seenRowMap[r] = true;
      matchedRows.push(r);
    }
  }

  // 1. Validasi row_index jika dikirim dan sesuai dengan baris di Spreadsheet
  if (!isNaN(rowIndex) && rowIndex >= 2 && rowIndex <= lastRow) {
    const idx = rowIndex - 2;
    const checkUrut = String(values[idx][0] || "").trim();
    const checkAgenda = String(values[idx][1] || "").trim();
    const agendaOk = hasValidAgenda && checkAgenda.toLowerCase() === noAgendaStr.toLowerCase();
    const urutOk = noUrutStr && checkUrut === noUrutStr;
    if (agendaOk || (urutOk && (!hasValidAgenda || !checkAgenda || checkAgenda === "-"))) {
      addMatch(rowIndex);
    }
  }

  // 2. Scan berdasarkan No. Agenda (prioritas utama jika valid) atau No. Urut
  if (matchedRows.length === 0 || deleteAllMatching) {
    for (let i = 0; i < values.length; i++) {
      const rNum = i + 2;
      const rowUrut = String(values[i][0] || "").trim();
      const rowAgenda = String(values[i][1] || "").trim();
      const rowPerihal = String(values[i][4] || "").trim();

      if (hasValidAgenda && rowAgenda && rowAgenda.toLowerCase() === noAgendaStr.toLowerCase()) {
        // Jika no_urut juga diberikan dan tidak diminta hapus semua duplikat, utamakan yang no_urut sama
        if (!deleteAllMatching && noUrutStr && rowUrut && rowUrut !== noUrutStr) {
          continue;
        }
        addMatch(rNum);
        if (!deleteAllMatching) break;
      } else if (!hasValidAgenda && noUrutStr && rowUrut === noUrutStr && (rowAgenda || rowPerihal || String(values[i][9] || "").trim())) {
        addMatch(rNum);
        break;
      }
    }
  }

  // Fallback jika masih belum ketemu tetapi no_urut cocok persis
  if (matchedRows.length === 0 && noUrutStr) {
    for (let i = 0; i < values.length; i++) {
      const rowUrut = String(values[i][0] || "").trim();
      if (rowUrut === noUrutStr) {
        addMatch(i + 2);
        break;
      }
    }
  }

  let trashedDriveCount = 0;
  const trashedIds = {};

  // Buang file Drive dari payload.drive_url bila ada
  if (driveUrlParam) {
    const paramFileId = extractDriveFileId(driveUrlParam);
    if (paramFileId && !trashedIds[paramFileId]) {
      trashedIds[paramFileId] = true;
      if (safeTrashArchiveFileById(paramFileId)) {
        trashedDriveCount++;
      }
    }
  }

  for (let m = 0; m < matchedRows.length; m++) {
    const targetRow = matchedRows[m];
    const rowIdx = targetRow - 2;
    const oldLampiran = String((values[rowIdx] && values[rowIdx][9]) || sheet.getRange(targetRow, 10).getValue() || "").trim();
    if (oldLampiran) {
      const oldId = extractDriveFileId(oldLampiran);
      if (oldId && !trashedIds[oldId]) {
        trashedIds[oldId] = true;
        if (safeTrashArchiveFileById(oldId)) {
          trashedDriveCount++;
        }
      }
    }

    // HANYA KOSONGKAN ISI DATA (Kolom B..J), JANGAN hapus baris fisik & JANGAN ubah Kolom A (NO. URUT)
    sheet.getRange(targetRow, 2, 1, 9).setValues([["", "", "", "", "", "", "", "", ""]]);
    if (values[rowIdx]) {
      for (let c = 1; c <= 9; c++) values[rowIdx][c] = "";
    }
  }

  return {
    clearedRows: matchedRows,
    trashedDriveCount: trashedDriveCount
  };
}

/**
 * Helper: Pindai folder Google Drive "Surat Masuk 2026" & bandingkan dengan isi sheet SURAT MASUK 2026
 * untuk menemukan berkas Drive yang belum tampil / belum terpasang link-nya di sistem.
 */
function listDriveMasukFilesPayload(ss, year) {
  const yr = resolveTargetYear(year);
  const fMasuk = getSuratMasukFolder(yr);
  const folderLabel = getDriveSubfolderNameByYear("masuk", yr);
  if (!fMasuk) {
    return { status: "error", message: "Folder Google Drive " + folderLabel + " tidak ditemukan!" };
  }

  const sheet = ss ? getOrCreateYearSheet(ss, "masuk", yr, false) : null;
  const linkedFileIds = {};
  const occupiedUruts = {};
  const emptyUruts = [];
  const existingNoLinkRows = [];
  let maxSheetUrut = 0;

  if (sheet && sheet.getLastRow() >= 2) {
    const lastRow = sheet.getLastRow();
    const values = sheet.getRange(2, 1, lastRow - 1, 10).getValues();
    for (let i = 0; i < values.length; i++) {
      const rUrutStr = String(values[i][0] || "").trim();
      const rUrutNum = parseInt(rUrutStr, 10);
      const rAgenda = String(values[i][1] || "").trim();
      const rPerihal = String(values[i][4] || "").trim();
      const rLampiran = String(values[i][9] || "").trim();
      const fileId = extractDriveFileId(rLampiran);

      if (!isNaN(rUrutNum) && rUrutNum > maxSheetUrut) maxSheetUrut = rUrutNum;

      if (fileId) {
        linkedFileIds[fileId] = { row: i + 2, noUrut: rUrutStr, noAgenda: rAgenda, perihal: rPerihal };
      }
      if (rAgenda || rPerihal) {
        if (rUrutStr) occupiedUruts[rUrutStr] = { row: i + 2, noAgenda: rAgenda, perihal: rPerihal, hasDriveLink: Boolean(fileId) };
        if (!fileId && rPerihal) {
          existingNoLinkRows.push({
            row: i + 2,
            noUrut: rUrutStr,
            noAgenda: rAgenda,
            perihal: rPerihal
          });
        }
      } else if (!isNaN(rUrutNum) && rUrutNum > 0) {
        emptyUruts.push(rUrutNum);
      }
    }
  }

  const files = [];
  const filesIter = fMasuk.getFiles();
  while (filesIter.hasNext()) {
    const f = filesIter.next();
    if (f.isTrashed()) continue;

    const fileId = f.getId();
    const fileName = String(f.getName() || "").trim();
    const driveUrl = "https://drive.google.com/file/d/" + fileId + "/view?usp=drivesdk";
    try {
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eShare) { }

    const baseName = fileName.replace(/\.[^/.]+$/, "").trim();
    let extractedNoUrut = "";
    let extractedPerihal = baseName;

    const noMatch = baseName.match(/^(?:no\.?\s*)?(\d+)\s*[-–—:]\s*(.+)$/i);
    if (noMatch) {
      extractedNoUrut = noMatch[1].trim();
      extractedPerihal = noMatch[2].trim();
    } else {
      const ag = extractAgendaFromFileName(fileName);
      if (ag && /^\d+$/.test(ag)) extractedNoUrut = ag;
    }

    let modifiedDate = "";
    try {
      modifiedDate = formatToIndoDate(f.getLastUpdated());
    } catch (eDt) { }

    const linkedInfo = linkedFileIds[fileId] || null;
    files.push({
      fileId: fileId,
      fileName: fileName,
      driveUrl: driveUrl,
      mimeType: f.getMimeType() || "application/pdf",
      sizeBytes: f.getSize() || 0,
      modifiedDate: modifiedDate,
      extractedNoUrut: extractedNoUrut,
      extractedPerihal: extractedPerihal,
      isLinkedInSheet: Boolean(linkedInfo),
      linkedSheetInfo: linkedInfo
    });
  }

  files.sort(function (a, b) {
    const na = parseInt(a.extractedNoUrut, 10);
    const nb = parseInt(b.extractedNoUrut, 10);
    if (!isNaN(na) && !isNaN(nb) && na !== nb) return na - nb;
    if (!isNaN(na) && isNaN(nb)) return -1;
    if (isNaN(na) && !isNaN(nb)) return 1;
    return String(a.fileName || "").localeCompare(String(b.fileName || ""));
  });

  const unlinkedCount = files.filter(function (it) { return !it.isLinkedInSheet; }).length;
  return {
    status: "success",
    files: files,
    total_files: files.length,
    total_unlinked: unlinkedCount,
    empty_uruts: emptyUruts,
    occupied_uruts: occupiedUruts,
    existing_no_link_rows: existingNoLinkRows,
    max_sheet_urut: maxSheetUrut
  };
}

/**
 * Helper Bersama: Tempatkan dan tulis satu data surat masuk ke baris tepat di SURAT MASUK 2026
 * tanpa melompat atau menimpa nomor urut milik baris lain.
 */
function upsertSingleSuratMasukRow(sheet, item, stateCtx, year) {
  const yr = resolveTargetYear(year);
  const reqNoUrut = item.no_urut ? String(item.no_urut).trim() : "";
  const reqNoAgenda = String(item.no_agenda || "-").trim() || "-";
  const reqPerihal = item.perihal ? String(item.perihal).trim() : "";
  const tglSuratMasuk = formatToIndoDate(item.tanggal_surat || "");
  const tglDiterimaMasuk = formatToIndoDate(item.tanggal_diterima || "");

  let driveFileUrl = String(item.existing_drive_url || item.drive_url || "").trim();
  if (!driveFileUrl && item.fileBase64 && item.fileName) {
    const stdMasukName = formatStandardDriveFileNameGas(reqNoUrut || reqNoAgenda, reqPerihal, item.fileName, item.fileMime);
    driveFileUrl = uploadFileToGoogleDrive(
      item.fileBase64,
      stdMasukName,
      item.fileMime || "application/pdf",
      getDriveSubfolderNameByYear("masuk", yr),
      item.old_drive_url || "",
      reqNoAgenda && reqNoAgenda !== "-" ? reqNoAgenda : reqNoUrut,
      undefined,
      yr
    );
    if (!driveFileUrl) {
      throw new Error("Gagal mengunggah berkas ke Google Drive!");
    }
  }

  let lampiranVal = driveFileUrl || item.lampiran || "Surat Masuk";
  if (driveFileUrl) {
    const drvId = extractDriveFileId(driveFileUrl);
    if (drvId) {
      try {
        DriveApp.getFileById(drvId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (eShare) { }
    }
  }

  const rangeData = stateCtx.rangeData;
  let targetRowIndex = -1;
  let finalNoUrut = reqNoUrut;
  const allowOverwriteExisting = Boolean(item.allow_overwrite);

  // 1.A. Jika target_row valid & no_urut cocok (atau kosong)
  const explicitRow = parseInt(item.target_row || item.row_index, 10);
  if (!isNaN(explicitRow) && explicitRow >= 2 && explicitRow <= rangeData.length + 1) {
    const idx = explicitRow - 2;
    const rowUrutStr = String(rangeData[idx][0] || "").trim();
    const rowAgenda = String(rangeData[idx][1] || "").trim();
    const rowPerihal = String(rangeData[idx][4] || "").trim();
    if ((!rowAgenda && !rowPerihal) || allowOverwriteExisting || (reqNoAgenda !== "-" && rowAgenda.toLowerCase() === reqNoAgenda.toLowerCase())) {
      if (!reqNoUrut || !rowUrutStr || rowUrutStr === reqNoUrut) {
        targetRowIndex = explicitRow;
        finalNoUrut = rowUrutStr || reqNoUrut;
      }
    }
  }

  // 1.B. Cegah duplikasi: Cek apakah no_agenda yang sama persis sudah ada di Spreadsheet
  if (targetRowIndex < 0 && reqNoAgenda && reqNoAgenda !== "-") {
    for (let i = 0; i < rangeData.length; i++) {
      const rowUrut = String(rangeData[i][0] || "").trim();
      const rowAgenda = String(rangeData[i][1] || "").trim();
      if (rowAgenda && rowAgenda.toLowerCase() === reqNoAgenda.toLowerCase()) {
        if (!reqNoUrut || !rowUrut || rowUrut === reqNoUrut || allowOverwriteExisting) {
          targetRowIndex = i + 2;
          finalNoUrut = rowUrut || finalNoUrut;
          break;
        }
      }
    }
  }

  // 1.C. Cari baris berdasarkan Nomor Urut yang diminta (Kolom A == reqNoUrut)
  if (targetRowIndex < 0 && reqNoUrut) {
    const reqNum = parseInt(reqNoUrut, 10);
    for (let i = 0; i < rangeData.length; i++) {
      const rowUrutStr = String(rangeData[i][0] || "").trim();
      const rowNum = parseInt(rowUrutStr, 10);
      const rowAgenda = String(rangeData[i][1] || "").trim();
      const rowPerihal = String(rangeData[i][4] || "").trim();

      if ((!isNaN(reqNum) && rowNum === reqNum) || rowUrutStr === reqNoUrut) {
        if ((!rowAgenda && !rowPerihal) || allowOverwriteExisting) {
          targetRowIndex = i + 2;
          finalNoUrut = rowUrutStr || reqNoUrut;
        }
        break;
      }
    }
  }

  // 1.D. Jika reqNoUrut belum ada di Kolom A (atau slot reqNoUrut sudah terisi surat lain),
  // cari slot kosong setelah baris terisi terakhir tanpa menimpa nomor urut baris lain
  if (targetRowIndex < 0) {
    const startSearchIdx = Math.max(0, stateCtx.lastFilledRow - 1);
    for (let i = startSearchIdx; i < rangeData.length; i++) {
      const rowUrut = String(rangeData[i][0] || "").trim();
      const rowAgenda = String(rangeData[i][1] || "").trim();
      const rowPerihal = String(rangeData[i][4] || "").trim();
      if (!rowAgenda && !rowPerihal) {
        if (!reqNoUrut || !rowUrut || rowUrut === reqNoUrut) {
          targetRowIndex = i + 2;
          finalNoUrut = rowUrut || reqNoUrut || String(stateCtx.maxExistingUrut + 1);
          break;
        }
      }
    }
  }

  // 1.E. Fallback aman: tambah baris baru tepat di bawah baris paling akhir dengan nomor berurutan
  if (targetRowIndex < 0) {
    targetRowIndex = Math.max(stateCtx.actualLastRow + 1, stateCtx.lastFilledRow + 1, 2);
    if (!finalNoUrut || parseInt(finalNoUrut, 10) <= stateCtx.maxExistingUrut) {
      finalNoUrut = String(Math.max(stateCtx.maxExistingUrut + 1, targetRowIndex - 1));
    }
  }

  const rowData = [
    sanitizeSheetCell(finalNoUrut),
    sanitizeSheetCell(reqNoAgenda),
    tglSuratMasuk,
    tglDiterimaMasuk,
    sanitizeSheetCell(reqPerihal),
    sanitizeSheetCell(item.dari || "CABANG DINAS WIL.VII"),
    sanitizeSheetCell(item.kepada || "SMA YWKA"),
    sanitizeSheetCell(item.kode_klasifikasi || ""),
    sanitizeSheetCell(item.keterangan || ""),
    sanitizeSheetCell(lampiranVal)
  ];

  try {
    writeSuratMasukRowSafely(sheet, targetRowIndex, rowData, item);
  } catch (sheetWriteErr) {
    if (!item.existing_drive_url && !item.drive_url && driveFileUrl) {
      const newId = extractDriveFileId(driveFileUrl);
      if (newId) safeTrashArchiveFileById(newId);
    }
    throw sheetWriteErr;
  }

  // Perbarui context memori agar item berikutnya dalam batch langsung melihat baris yang baru terisi
  const arrIdx = targetRowIndex - 2;
  while (rangeData.length <= arrIdx) {
    rangeData.push(["", "", "", "", "", "", "", "", "", ""]);
  }
  rangeData[arrIdx] = rowData.slice();
  const fnNum = parseInt(finalNoUrut, 10);
  if (!isNaN(fnNum) && fnNum > stateCtx.maxExistingUrut) stateCtx.maxExistingUrut = fnNum;
  if (targetRowIndex > stateCtx.lastFilledRow) stateCtx.lastFilledRow = targetRowIndex;
  if (targetRowIndex > stateCtx.actualLastRow) stateCtx.actualLastRow = targetRowIndex;

  return {
    no_urut: finalNoUrut,
    no_agenda: reqNoAgenda,
    target_row: targetRowIndex,
    drive_file_url: driveFileUrl
  };
}

/**
 * Helper untuk response JSON
 */
function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Helper: Mengubah tanggal apapun menjadi format DD/MM/YYYY (contoh: 26/10/2026)
 * Mencegah Google Spreadsheet menampilkan format 2026-10-26 (strip)
 */
/**
 * Helper: Konversi nilai tanggal string (DD/MM/YYYY atau YYYY-MM-DD) menjadi objek Date resmi Google Sheets
 * agar terbaca sebagai tipe date yang valid oleh Google Visualization API & CSV
 */
function parseDateForSheet(val) {
  if (!val) return "";
  if (val instanceof Date) return val;
  var str = String(val).trim().replace(/^'+/, "");
  if (!str || str === "-" || str === "null" || str === "undefined") return "";

  var matchIso = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (matchIso) {
    return new Date(parseInt(matchIso[1], 10), parseInt(matchIso[2], 10) - 1, parseInt(matchIso[3], 10));
  }

  var matchDmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchDmy) {
    var p1 = parseInt(matchDmy[1], 10);
    var p2 = parseInt(matchDmy[2], 10);
    var y = parseInt(matchDmy[3], 10);
    if (p2 > 12 && p1 <= 12) {
      return new Date(y, p1 - 1, p2);
    }
    return new Date(y, p2 - 1, p1);
  }

  return str;
}

/**
 * FUNGSI UTAMA: PERBAIKI SEMUA FORMAT TANGGAL DI GOOGLE SPREADSHEET
 * Klik dropdown di atas editor Apps Script, pilih "perbaikiSemuaTanggal", lalu klik "Run/Jalankan".
 * Fungsi ini akan menormalkan semua tanggal di sheet "SURAT KELUAR 2026" dan "SURAT MASUK 2026"
 * agar menjadi objek Date resmi Google Sheets (dd/mm/yyyy) sehingga langsung terbaca oleh Web App!
 */
function perbaikiSemuaTanggal() {
  const ss = getTargetSpreadsheet();
  repairDateCells(ss.getSheetByName(SHEET_SURAT_KELUAR), "keluar");
  repairDateCells(ss.getSheetByName(SHEET_SURAT_MASUK), "masuk");
  Logger.log("? Berhasil memperbaiki format tanggal di Surat Keluar & Surat Masuk!");
}

/**
 * Otomatis perbaiki sel tanggal di spreadsheet yang sebelumnya tersimpan sebagai plain text string
 * agar kembali menjadi objek Date bertipe dd/mm/yyyy yang bisa terbaca oleh GViz & Web
 */
function repairDateCells(sheet, type) {
  if (!sheet) return;
  try {
    const lastRow = sheet.getLastRow();
    if (lastRow < 4) return;
    const totalScan = lastRow - 3;

    if (!type) {
      type = sheet.getName().toLowerCase().includes("masuk") ? "masuk" : "keluar";
    }

    if (type === "masuk") {
      // Surat Masuk: Kolom 3 (Tgl Surat) dan Kolom 4 (Tgl Diterima)
      const range = sheet.getRange(4, 3, totalScan, 2);
      const values = range.getValues();

      for (let i = 0; i < totalScan; i++) {
        const v1 = values[i][0];
        const v2 = values[i][1];
        if (typeof v1 === "string" && v1.trim() && v1.includes("/")) {
          const d1 = parseDateForSheet(v1);
          if (d1 instanceof Date) {
            sheet.getRange(i + 4, 3).setValue(d1).setNumberFormat("dd/mm/yyyy");
          }
        }
        if (typeof v2 === "string" && v2.trim() && v2.includes("/")) {
          const d2 = parseDateForSheet(v2);
          if (d2 instanceof Date) {
            sheet.getRange(i + 4, 4).setValue(d2).setNumberFormat("dd/mm/yyyy");
          }
        }
      }
    } else {
      // Surat Keluar: Kolom 8 (TGL SURAT / Kolom H)
      const range = sheet.getRange(4, 8, totalScan, 1);
      const values = range.getValues();

      for (let i = 0; i < totalScan; i++) {
        const v = values[i][0];
        if (typeof v === "string" && v.trim() && v.includes("/")) {
          const d = parseDateForSheet(v);
          if (d instanceof Date) {
            sheet.getRange(i + 4, 8).setValue(d).setNumberFormat("dd/mm/yyyy");
          }
        }
      }
    }
  } catch (e) {
    Logger.log("repairDateCells error: " + e.toString());
  }
}

function formatToIndoDate(val) {
  if (!val) return "";
  if (val instanceof Date) {
    const d = String(val.getDate()).padStart(2, "0");
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const y = val.getFullYear();
    return d + "/" + m + "/" + y;
  }
  var str = String(val).trim().replace(/^'+/, "");
  if (!str || str === "-" || str === "null" || str === "undefined") return "";

  // 1. Cek format ISO YYYY-MM-DD atau YYYY/MM/DD
  var matchIso = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (matchIso) {
    var yIso = matchIso[1];
    var mIso = String(matchIso[2]).padStart(2, "0");
    var dIso = String(matchIso[3]).padStart(2, "0");
    return dIso + "/" + mIso + "/" + yIso;
  }

  // 2. Cek format DD-MM-YYYY atau DD/MM/YYYY (atau MM/DD/YYYY dari spreadsheet US)
  var matchDmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchDmy) {
    var part1 = parseInt(matchDmy[1], 10);
    var part2 = parseInt(matchDmy[2], 10);
    var year = matchDmy[3];
    if (part2 > 12 && part1 <= 12) {
      // US format MM/DD/YYYY -> ubah ke DD/MM/YYYY
      var dUs = String(part2).padStart(2, "0");
      var mUs = String(part1).padStart(2, "0");
      return dUs + "/" + mUs + "/" + year;
    }
    var dNorm = String(part1).padStart(2, "0");
    var mNorm = String(part2).padStart(2, "0");
    return dNorm + "/" + mNorm + "/" + year;
  }

  return str;
}

/**
 * Handle HTTP GET Request
 */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "ping";
  const reqYear = resolveTargetYear(e && e.parameter && e.parameter.year);
  const needsLock = (
    action === "repair_dates" ||
    action === "ensure_year_setup" || action === "get_year_config" ||
    action === "get_drive_folders" || action === "setup_folders" ||
    action === "sync_drive_files_to_sheet" || action === "sinkron_drive_ke_sheet" || action === "sync_drive" ||
    action === "auto_fix_masuk" || action === "relocate_misplaced" || action === "perbaiki_baris_masuk" ||
    action === "clean_drive_duplicates" || action === "bersihkan_duplikat_drive" ||
    action === "rapikan_agenda_keluar" || action === "auto_fix_keluar" || action === "perbaiki_baris_keluar" ||
    action === "get_data"
  );
  let lock = null;
  if (needsLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return createJsonResponse({ status: "error", message: "Server sedang sibuk memproses permintaan lain. Silakan coba lagi sebentar." });
    }
  }
  try {
    const ss = getTargetSpreadsheet();

    if (action === "ping" || action === "repair_dates") {
      try {
        const sMasuk = getOrCreateYearSheet(ss, "masuk", reqYear, false);
        if (sMasuk) repairDateCells(sMasuk, "masuk");
      } catch (e) { }
      return createJsonResponse({
        status: "success",
        version: "3.15",
        serverYear: String(new Date().getFullYear()),
        year: reqYear,
        message: "Koneksi Google Apps Script SMA YWKA v3.15 Aktif & Siap (Multi-Tahun 2026 & 2027)!",
        timestamp: new Date().toISOString(),
        spreadsheetName: ss.getName()
      });
    }

    if (action === "ensure_year_setup" || action === "get_year_config") {
      const cfg = setupYearResources(ss, reqYear);
      return createJsonResponse(cfg);
    }

    if (action === "get_drive_folders" || action === "setup_folders") {
      const folders = setupDriveFolders(reqYear);
      const sKeluar = getOrCreateYearSheet(ss, "keluar", reqYear, true);
      const sMasuk = getOrCreateYearSheet(ss, "masuk", reqYear, true);
      return createJsonResponse({
        status: "success",
        year: reqYear,
        message: "Folder Google Drive & Sheet Tahun " + reqYear + " siap!",
        folders: folders,
        sheetKeluarGid: sKeluar ? String(sKeluar.getSheetId()) : "",
        sheetMasukGid: sMasuk ? String(sMasuk.getSheetId()) : ""
      });
    }

    if (action === "sync_drive_files_to_sheet" || action === "sinkron_drive_ke_sheet" || action === "sync_drive") {
      const resSync = sinkronkanBerkasDriveKeSpreadsheet(reqYear);
      return createJsonResponse(resSync);
    }

    if (action === "list_drive_masuk_files") {
      return createJsonResponse(listDriveMasukFilesPayload(ss, reqYear));
    }

    if (action === "auto_fix_masuk" || action === "relocate_misplaced" || action === "perbaiki_baris_masuk") {
      const msg = perbaikiBarisSuratMasuk(reqYear);
      return createJsonResponse({
        status: "success",
        message: msg
      });
    }

    if (action === "get_data") {
      const type = (e.parameter && e.parameter.type) || "keluar";
      const autoCreate = (e.parameter && e.parameter.auto_create === "1") || (reqYear !== "2026");
      const sheet = getOrCreateYearSheet(ss, type, reqYear, autoCreate);
      const sheetName = getSheetNameByYear(type, reqYear);

      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet tidak ditemukan: " + sheetName });
      }

      // Otomatis rapikan baris jika ada data surat di bawah template
      if (type === "masuk") {
        try {
          autoRelocateMisplacedSuratMasuk(sheet, reqYear);
        } catch (e) { }
      } else {
        try {
          autoRelocateMisplacedSuratKeluar(sheet, reqYear);
        } catch (e) { }
      }

      const rawValues = sheet.getDataRange().getValues();
      const rows = type === "masuk" ? rawValues.slice(1) : rawValues.slice(3); // Surat Masuk data dari baris 2 (indeks 1), Surat Keluar dari baris 4 (indeks 3)

      // Pastikan tanggal selalu berformat DD/MM/YYYY
      const formattedRows = rows.map(function (row) {
        const copy = row.slice();
        if (type === "masuk") {
          copy[2] = formatToIndoDate(copy[2]); // Tanggal Surat
          copy[3] = formatToIndoDate(copy[3]); // Tanggal Diterima
        } else {
          copy[7] = formatToIndoDate(copy[7]); // Tanggal Surat
        }
        return copy;
      });

      const targetDriveFolder = (type === "masuk") ? getSuratMasukFolder(reqYear) : getSuratKeluarFolder(reqYear);

      return createJsonResponse({
        status: "success",
        year: reqYear,
        sheet: sheetName,
        sheetGid: String(sheet.getSheetId()),
        driveFolderUrl: targetDriveFolder ? targetDriveFolder.getUrl() : "",
        totalRows: rawValues.length,
        data: formattedRows
      });
    }

    if (action === "clean_drive_duplicates" || action === "bersihkan_duplikat_drive") {
      const resDedup = bersihkanDuplikatDrive(reqYear);
      return createJsonResponse({
        status: "success",
        year: reqYear,
        message: "Pembersihan berkas duplikat Tahun " + reqYear + " di Google Drive berhasil! " +
          resDedup.keluarDibersihkan + " berkas surat keluar dan " +
          resDedup.masukDibersihkan + " berkas surat masuk telah dibersihkan.",
        detail: resDedup
      });
    }

    if (action === "rapikan_agenda_keluar" || action === "auto_fix_keluar" || action === "perbaiki_baris_keluar") {
      const msg = rapikanNomorAgendaKeluar(reqYear);
      return createJsonResponse({
        status: "success",
        message: msg
      });
    }

    if (action === "get_drive_file_base64") {
      const fileIdOrUrl = (e.parameter && (e.parameter.file_id || e.parameter.drive_url)) || "";
      return createJsonResponse(getDriveFileBase64Payload(fileIdOrUrl));
    }

    return createJsonResponse({ status: "error", message: "Aksi tidak dikenal: " + action });
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    if (lock) {
      try { lock.releaseLock(); } catch (eLock) { }
    }
  }
}

/**
 * Handle HTTP POST Request (Simpan, Edit, Hapus baris surat + Upload file ke Google Drive)
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return createJsonResponse({
      status: "error",
      message: "Server sedang memproses permintaan pengguna lain. Silakan coba lagi dalam beberapa detik."
    });
  }
  try {
    let payload = {};
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else {
      payload = e.parameter || {};
    }

    const action = payload.action;
    const reqYear = resolveTargetYear(payload.year || payload.tahun || (e && e.parameter && e.parameter.year));
    const ss = getTargetSpreadsheet();

    // ==========================================
    // 0. PERBAIKI & RAPATKAN BARIS SURAT MASUK
    // ==========================================
    if (action === "ensure_year_setup" || action === "get_year_config") {
      return createJsonResponse(setupYearResources(ss, reqYear));
    }

    if (action === "auto_fix_masuk" || action === "relocate_misplaced" || action === "perbaiki_baris_masuk") {
      const msg = perbaikiBarisSuratMasuk(reqYear);
      return createJsonResponse({
        status: "success",
        message: msg
      });
    }

    // ==========================================
    // 0.B. BERSIHKAN DUPLIKAT DI GOOGLE DRIVE (SURAT KELUAR & MASUK)
    // ==========================================
    if (action === "clean_drive_duplicates" || action === "bersihkan_duplikat_drive") {
      const resDedup = bersihkanDuplikatDrive(reqYear);
      return createJsonResponse({
        status: "success",
        year: reqYear,
        message: "Pembersihan berkas duplikat Tahun " + reqYear + " di Google Drive berhasil! " +
          resDedup.keluarDibersihkan + " berkas surat keluar dan " +
          resDedup.masukDibersihkan + " berkas surat masuk telah dibersihkan.",
        detail: resDedup
      });
    }

    if (action === "sync_drive_files_to_sheet" || action === "sinkron_drive_ke_sheet" || action === "sync_drive") {
      const resSync = sinkronkanBerkasDriveKeSpreadsheet(reqYear);
      return createJsonResponse(resSync);
    }

    if (action === "list_drive_masuk_files") {
      return createJsonResponse(listDriveMasukFilesPayload(ss, reqYear));
    }

    if (action === "rapikan_agenda_keluar" || action === "auto_fix_keluar" || action === "perbaiki_baris_keluar") {
      const msg = rapikanNomorAgendaKeluar(reqYear);
      return createJsonResponse({
        status: "success",
        message: msg
      });
    }

    if (action === "get_drive_file_base64") {
      const fileIdOrUrl = payload.file_id || payload.drive_url || (e && e.parameter && (e.parameter.file_id || e.parameter.drive_url)) || "";
      return createJsonResponse(getDriveFileBase64Payload(fileIdOrUrl));
    }

    // ==========================================
    // 1. SIMPAN SURAT KELUAR KE SPREADSHEET
    // ==========================================
    if (action === "create_surat_keluar") {
      const sheetKeluarName = getSheetNameByYear("keluar", reqYear);
      const sheet = getOrCreateYearSheet(ss, "keluar", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetKeluarName + " tidak ditemukan!" });
      }

      // 0. Pastikan baris nyasar di bawah celah kosong template dirapikan terlebih dahulu
      try {
        autoRelocateMisplacedSuratKeluar(sheet, reqYear);
      } catch (eReloc) {
        Logger.log("Info pre-relocate create_surat_keluar: " + eReloc.toString());
      }

      const noAgendaStr = String(payload.no_agenda || payload.nomor_urut || "").trim();
      const rawPerihalKeluar = payload.perihal || "";

      // 1.A. Proses Upload File ke Google Drive jika ada berkas terlampir (Anti-Duplikasi Aktif)
      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        const stdKeluarName = formatStandardDriveFileNameGas(noAgendaStr, rawPerihalKeluar, payload.fileName, payload.fileMime);
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          stdKeluarName,
          payload.fileMime || "application/pdf",
          getDriveSubfolderNameByYear("keluar", reqYear),
          payload.old_drive_url || "",
          noAgendaStr,
          undefined,
          reqYear
        );
      }

      const rawKode = payload.kode_klasifikasi || "421.3";
      const kodePrefix = rawKode.endsWith("/") ? rawKode : rawKode + "/";
      const tahunSuffix = payload.tahun ? "/" + payload.tahun.replace("/", "").trim() : ("/" + reqYear);
      const bulanRomawi = payload.bulan_romawi || "X";
      const perihal = payload.perihal || "";
      const dari = payload.dari || "Syarif Hasanudin, S.Pd., Gr., M.M.";
      const kepada = payload.kepada || "";
      const petugas = payload.petugas || "";
      const keterangan = payload.keterangan || "";

      // Format Tanggal: DIJAMIN selalu DD/MM/YYYY (contoh: 26/10/2026)
      const tglSurat = formatToIndoDate(payload.tanggal_surat || "");

      // Checkbox Kolom B: Diceklis (TRUE) HANYA jika file surat keluar sudah masuk ke Drive
      const isChecked = Boolean(driveFileUrl);

      // 1.B. Cari posisi baris yang TEPAT pada template spreadsheet (TIDAK langsung appendRow ke bawah celah kosong!)
      const lastRow = sheet.getLastRow();
      let targetRowIndex = -1;

      if (lastRow >= 4) {
        const totalScan = lastRow - 3;
        const allValues = sheet.getRange(4, 1, totalScan, 14).getValues();

        // Step 1: Cek apakah no_agenda ini sudah tertulis di Kolom D (scan dari bawah ke atas, prioritaskan yang belum ada perihal)
        if (noAgendaStr) {
          for (let i = allValues.length - 1; i >= 0; i--) {
            const rowAgenda = String(allValues[i][3] || "").trim();
            const rowPerihal = String(allValues[i][8] || "").trim();
            if (rowAgenda === noAgendaStr) {
              if (!rowPerihal) {
                targetRowIndex = i + 4;
                break;
              }
              if (targetRowIndex < 0) {
                targetRowIndex = i + 4;
              }
            }
          }
        }

        // Step 2: Jika no_agenda belum ada di Kolom D (seperti 691, 692, 693 pada template baris 713..729),
        // temukan baris anchor terakhir sebelum blok kosong di akhir & ambil slot kosong PERTAMA tepat di bawahnya!
        if (targetRowIndex < 0) {
          const parsedTargetNum = parseInt(noAgendaStr, 10);
          let anchorIdx = -1;

          if (!isNaN(parsedTargetNum)) {
            for (let i = allValues.length - 1; i >= 0; i--) {
              const rowAgenda = String(allValues[i][3] || "").trim();
              const rowPerihal = String(allValues[i][8] || "").trim();
              if (rowAgenda || rowPerihal) {
                const rowAgNum = parseInt(rowAgenda, 10);
                if (!isNaN(rowAgNum) && rowAgNum <= parsedTargetNum) {
                  anchorIdx = i;
                  break;
                }
              }
            }
          }

          // Fallback anchor: baris terisi paling akhir
          if (anchorIdx < 0) {
            for (let i = allValues.length - 1; i >= 0; i--) {
              const rowAgenda = String(allValues[i][3] || "").trim();
              const rowPerihal = String(allValues[i][8] || "").trim();
              if (rowAgenda || rowPerihal) {
                anchorIdx = i;
                break;
              }
            }
          }

          // Cari baris template kosong PERTAMA tepat setelah anchorIdx (misal anchorIdx = baris 712 [690] -> slot kosong = baris 713 [No. Urut 734])
          for (let j = anchorIdx + 1; j < allValues.length; j++) {
            const sD = String(allValues[j][3] || "").trim();
            const sI = String(allValues[j][8] || "").trim();
            if (!sD && !sI) {
              targetRowIndex = j + 4;
              break;
            }
          }

          // Fallback ekstra: jika belum ditemukan, cari slot kosong pertama di seluruh tabel (dari baris 4)
          if (targetRowIndex < 0) {
            for (let j = 0; j < allValues.length; j++) {
              const sD = String(allValues[j][3] || "").trim();
              const sI = String(allValues[j][8] || "").trim();
              if (!sD && !sI) {
                targetRowIndex = j + 4;
                break;
              }
            }
          }
        }
      }

      if (targetRowIndex > 0) {
        const existingValues = sheet.getRange(targetRowIndex, 1, 1, 14).getValues()[0];
        const existingNoUrut = existingValues[0] || noAgendaStr;
        const existingLampiran = (existingValues[13] && String(existingValues[13]).includes("http")) ? existingValues[13] : "Surat Keluar";
        const finalLampiran = driveFileUrl ? driveFileUrl : existingLampiran;
        const formatRefRow = Math.max(4, targetRowIndex - 1);

        // Salin format & validasi checkbox dari baris di atas agar kotak centang & border tetap rapi
        try {
          sheet.getRange(formatRefRow, 2, 1, 13).copyTo(
            sheet.getRange(targetRowIndex, 2, 1, 13),
            SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
            false
          );
          sheet.getRange(formatRefRow, 2, 1, 1).copyTo(
            sheet.getRange(targetRowIndex, 2, 1, 1),
            SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
            false
          );
        } catch (eFmt) { }

        const rowData = [
          existingNoUrut,
          isChecked,
          sanitizeSheetCell(kodePrefix),
          sanitizeSheetCell(noAgendaStr),
          "/SMA YWKA TU/ ",
          sanitizeSheetCell(bulanRomawi),
          sanitizeSheetCell(tahunSuffix),
          tglSurat,
          sanitizeSheetCell(perihal),
          sanitizeSheetCell(dari),
          sanitizeSheetCell(kepada),
          sanitizeSheetCell(petugas),
          sanitizeSheetCell(keterangan),
          sanitizeSheetCell(finalLampiran)
        ];

        sheet.getRange(targetRowIndex, 1, 1, rowData.length).setValues([rowData]);
        // Simpan sebagai Date resmi dd/mm/yyyy agar dikenali GViz Google Sheets & Web App
        const dObj = parseDateForSheet(tglSurat);
        if (dObj instanceof Date) {
          sheet.getRange(targetRowIndex, 8).setValue(dObj).setNumberFormat("dd/mm/yyyy");
        } else {
          sheet.getRange(targetRowIndex, 8).setValue(tglSurat || "");
        }
      } else {
        // Hanya dijalankan jika SEMUA baris template yang ada sudah terisi penuh seluruhnya
        const prevNoUrut = lastRow >= 4 ? Number(sheet.getRange(lastRow, 1).getValue()) || (lastRow - 3) : 1;
        const newNoUrut = prevNoUrut + 1;
        const finalLampiran = driveFileUrl ? driveFileUrl : "Surat Keluar";
        targetRowIndex = Math.max(lastRow + 1, 4);
        const formatRefRow = Math.max(4, targetRowIndex - 1);

        // Salin format, border & widget checkbox sebelum menulis data agar TIDAK menjadi teks "TRUE" mentah
        try {
          sheet.getRange(formatRefRow, 1, 1, 14).copyTo(
            sheet.getRange(targetRowIndex, 1, 1, 14),
            SpreadsheetApp.CopyPasteType.PASTE_FORMAT,
            false
          );
          sheet.getRange(formatRefRow, 2, 1, 1).copyTo(
            sheet.getRange(targetRowIndex, 2, 1, 1),
            SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION,
            false
          );
        } catch (eFmtNew) { }

        const rowData = [
          newNoUrut,
          isChecked,
          sanitizeSheetCell(kodePrefix),
          sanitizeSheetCell(noAgendaStr),
          "/SMA YWKA TU/ ",
          sanitizeSheetCell(bulanRomawi),
          sanitizeSheetCell(tahunSuffix),
          tglSurat,
          sanitizeSheetCell(perihal),
          sanitizeSheetCell(dari),
          sanitizeSheetCell(kepada),
          sanitizeSheetCell(petugas),
          sanitizeSheetCell(keterangan),
          sanitizeSheetCell(finalLampiran)
        ];

        sheet.getRange(targetRowIndex, 1, 1, rowData.length).setValues([rowData]);
        const dObj = parseDateForSheet(tglSurat);
        if (dObj instanceof Date) {
          sheet.getRange(targetRowIndex, 8).setValue(dObj).setNumberFormat("dd/mm/yyyy");
        } else {
          sheet.getRange(targetRowIndex, 8).setValue(tglSurat || "");
        }
      }

      const fullGenerated = `${kodePrefix}${noAgendaStr}/SMA YWKA/TU/${bulanRomawi}${tahunSuffix}`.replace(/\/{2,}/g, "/");

      return createJsonResponse({
        status: "success",
        version: "3.15",
        year: reqYear,
        message: "Surat Keluar agenda " + noAgendaStr + " berhasil disimpan ke baris " + targetRowIndex + " di Spreadsheet & Drive!",
        no_agenda: noAgendaStr,
        is_checked: isChecked,
        nomor_lengkap: fullGenerated,
        target_row: targetRowIndex,
        drive_file_url: driveFileUrl
      });
    }

    // ==========================================
    // 2. EDIT / PERBARUI DATA SURAT KELUAR
    // ==========================================
    if (action === "edit_surat_keluar") {
      const sheetKeluarName = getSheetNameByYear("keluar", reqYear);
      const sheet = getOrCreateYearSheet(ss, "keluar", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetKeluarName + " tidak ditemukan!" });
      }

      const oldAgendaStr = String(payload.old_no_agenda || payload.no_agenda || "").trim();
      const newAgendaStr = String(payload.no_agenda || oldAgendaStr).trim();

      const lastRow = sheet.getLastRow();
      let targetRowIndex = -1;

      // 1. CARI PRESISI BERDASARKAN NO. AGENDA LAMA DI KOLOM D (KOLOM 4)
      if (lastRow >= 4 && oldAgendaStr) {
        const totalScan = lastRow - 3;
        const agendaColValues = sheet.getRange(4, 4, totalScan, 1).getValues(); // Kolom D
        const perihalColValues = sheet.getRange(4, 9, totalScan, 1).getValues(); // Kolom I (Perihal)

        const payloadPerihal = String(payload.perihal || "").trim().toLowerCase();

        // 1.A. Jika ada lebih dari satu baris dengan nomor agenda sama (duplikat), cocokkan dengan perihal
        if (payloadPerihal) {
          for (let i = 0; i < totalScan; i++) {
            const rowAgenda = String(agendaColValues[i][0]).trim();
            const rowPerihal = String(perihalColValues[i][0]).trim().toLowerCase();
            if (rowAgenda === oldAgendaStr && rowPerihal &&
              (rowPerihal.indexOf(payloadPerihal.substring(0, 15)) !== -1 || payloadPerihal.indexOf(rowPerihal.substring(0, 15)) !== -1)) {
              targetRowIndex = i + 4;
              break;
            }
          }
        }

        // 1.B. Jika belum ditemukan via perihal, ambil baris pertama yang Kolom D = oldAgendaStr
        if (targetRowIndex < 0) {
          for (let i = 0; i < totalScan; i++) {
            const rowAgenda = String(agendaColValues[i][0]).trim();
            if (rowAgenda === oldAgendaStr) {
              targetRowIndex = i + 4;
              break;
            }
          }
        }

        // 1.C. Jika nomor agenda lama tidak ketemu, cari berdasarkan newAgendaStr
        if (targetRowIndex < 0 && newAgendaStr && newAgendaStr !== oldAgendaStr) {
          for (let i = 0; i < totalScan; i++) {
            const rowAgenda = String(agendaColValues[i][0]).trim();
            if (rowAgenda === newAgendaStr) {
              targetRowIndex = i + 4;
              break;
            }
          }
        }
      }

      // 2. VALIDASI KETAT ROW_INDEX: Jangan pernah gunakan payload.row_index secara buta!
      // Hanya izinkan jika Kolom D di baris tersebut benar-benar berisi oldAgendaStr atau newAgendaStr!
      if (targetRowIndex < 0 && payload.row_index) {
        const clientRow = Number(payload.row_index);
        if (clientRow >= 4 && clientRow <= lastRow) {
          const checkCell = String(sheet.getRange(clientRow, 4).getValue()).trim();
          if (checkCell === oldAgendaStr || checkCell === newAgendaStr) {
            targetRowIndex = clientRow;
          }
        }
      }

      // 3. JIKA SAMA SEKALI TIDAK DITEMUKAN, TOLAK UNTUK MENIMPA BARIS LAIN!
      if (targetRowIndex < 0) {
        return createJsonResponse({
          status: "error",
          message: "Gagal edit: Baris Surat Keluar dengan No. Agenda " + oldAgendaStr + " tidak ditemukan di Kolom D Spreadsheet. Sistem menolak menimpa baris lain agar urutan tidak acak-acakan!"
        });
      }

      let existingLampiran = "";
      if (targetRowIndex > 0) {
        existingLampiran = String(sheet.getRange(targetRowIndex, 14).getValue()).trim();
      }
      const oldDriveUrl = payload.old_drive_url || existingLampiran;

      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        // Unggah berkas baru terlebih dahulu sebelum mengubah/menghapus link di Sheet agar tidak terjadi kehilangan data bila gagal
        const stdEditKeluarName = formatStandardDriveFileNameGas(
          newAgendaStr || oldAgendaStr,
          payload.perihal || (targetRowIndex > 0 ? String(sheet.getRange(targetRowIndex, 9).getValue() || "") : ""),
          payload.fileName,
          payload.fileMime
        );
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          stdEditKeluarName,
          payload.fileMime || "application/pdf",
          getDriveSubfolderNameByYear("keluar", reqYear),
          oldDriveUrl,
          newAgendaStr,
          oldAgendaStr,
          reqYear
        );
        if (!driveFileUrl) {
          return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas pengganti ke Google Drive; data lama tetap dipertahankan." });
        }
      } else if (payload.clear_drive_files === true || payload.clear_drive_files === "true") {
        // SKEMA BERSIH: Kosongkan link di Spreadsheet & buang berkas di Drive ke Sampah (dengan validasi folder arsip)
        if (targetRowIndex > 0) {
          sheet.getRange(targetRowIndex, 14).setValue("");
          sheet.getRange(targetRowIndex, 2).setValue(false);
          SpreadsheetApp.flush();
        }
        const fileId = extractDriveFileId(oldDriveUrl);
        if (fileId) {
          safeTrashArchiveFileById(fileId);
        }
        existingLampiran = "";
      }

      if (targetRowIndex > 0) {
        const rawKode = payload.kode_klasifikasi || "421.3";
        const kodePrefix = rawKode.endsWith("/") ? rawKode : rawKode + "/";
        const tahunSuffix = payload.tahun ? "/" + payload.tahun.replace("/", "").trim() : ("/" + reqYear);
        const bulanRomawi = payload.bulan_romawi || "X";
        const tglSurat = formatToIndoDate(payload.tanggal_surat || "");

        const existingValues = sheet.getRange(targetRowIndex, 1, 1, 14).getValues()[0];
        const existingNoUrut = existingValues[0] || newAgendaStr;
        const existingChecked = existingValues[1];
        const existingLampiranVal = (payload.clear_drive_files === true || payload.clear_drive_files === "true") ? "" : (existingValues[13] || "Surat Keluar");

        const finalLampiran = driveFileUrl || existingLampiranVal;
        const isChecked = (payload.clear_drive_files === true || payload.clear_drive_files === "true") ? false : Boolean(driveFileUrl || existingChecked || (finalLampiran && finalLampiran.includes("http")));

        const rowData = [
          existingNoUrut,
          isChecked,
          sanitizeSheetCell(kodePrefix),
          sanitizeSheetCell(newAgendaStr),
          "/SMA YWKA TU/ ",
          sanitizeSheetCell(bulanRomawi),
          sanitizeSheetCell(tahunSuffix),
          tglSurat,
          sanitizeSheetCell(payload.perihal || ""),
          sanitizeSheetCell(payload.dari || "Syarif Hasanudin, S.Pd., Gr., M.M."),
          sanitizeSheetCell(payload.kepada || ""),
          sanitizeSheetCell(payload.petugas || ""),
          sanitizeSheetCell(payload.keterangan || ""),
          sanitizeSheetCell(finalLampiran)
        ];

        sheet.getRange(targetRowIndex, 1, 1, rowData.length).setValues([rowData]);
        const dObj = parseDateForSheet(tglSurat);
        if (dObj instanceof Date) {
          sheet.getRange(targetRowIndex, 8).setValue(dObj).setNumberFormat("dd/mm/yyyy");
        } else {
          sheet.getRange(targetRowIndex, 8).setValue(tglSurat || "");
        }

        const fullGenerated = `${kodePrefix}${newAgendaStr}/SMA YWKA/TU/${bulanRomawi}${tahunSuffix}`.replace(/\/{2,}/g, "/");

        return createJsonResponse({
          status: "success",
          message: "Data Surat Keluar agenda " + newAgendaStr + " berhasil diperbarui di Spreadsheet!",
          no_agenda: newAgendaStr,
          nomor_lengkap: fullGenerated,
          target_row: targetRowIndex,
          drive_file_url: finalLampiran
        });
      } else {
        return createJsonResponse({ status: "error", message: "Baris agenda " + oldAgendaStr + " tidak ditemukan di Spreadsheet!" });
      }
    }

    // ==========================================
    // 2.B. BATCH EDIT SURAT KELUAR (UPDATE MASSAL KODE KLASIFIKASI, TGL, DLL)
    // ==========================================
    if (action === "batch_edit_surat_keluar") {
      const sheetKeluarName = getSheetNameByYear("keluar", reqYear);
      const sheet = getOrCreateYearSheet(ss, "keluar", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetKeluarName + " tidak ditemukan!" });
      }

      const updates = payload.updates || [];
      if (!updates || !updates.length) {
        return createJsonResponse({ status: "error", message: "Tidak ada data pembaruan yang dikirim." });
      }

      const lastRow = sheet.getLastRow();
      if (lastRow < 4) {
        return createJsonResponse({ status: "error", message: "Sheet Surat Keluar kosong." });
      }

      const totalScan = lastRow - 3;
      const rangeAll = sheet.getRange(4, 1, totalScan, 14);
      const allValues = rangeAll.getValues();

      let successCount = 0;
      const updatedAgendas = [];
      let dateUpdated = false;

      for (let u = 0; u < updates.length; u++) {
        const item = updates[u];
        const targetAgenda = String(item.no_agenda || item.old_no_agenda || "").trim();
        if (!targetAgenda) continue;

        const payloadPerihal = String(item.perihal || "").trim().toLowerCase();
        let targetIdx = -1;

        // 1. Cari berdasarkan no_agenda dan perihal jika duplikat
        if (payloadPerihal) {
          for (let i = 0; i < totalScan; i++) {
            const rowAgenda = String(allValues[i][3]).trim();
            const rowPerihal = String(allValues[i][8]).trim().toLowerCase();
            if (rowAgenda === targetAgenda && rowPerihal &&
              (rowPerihal.indexOf(payloadPerihal.substring(0, 15)) !== -1 || payloadPerihal.indexOf(rowPerihal.substring(0, 15)) !== -1)) {
              targetIdx = i;
              break;
            }
          }
        }

        // 2. Jika belum ketemu via perihal, cari kecocokan no_agenda pertama
        if (targetIdx < 0) {
          for (let i = 0; i < totalScan; i++) {
            const rowAgenda = String(allValues[i][3]).trim();
            if (rowAgenda === targetAgenda) {
              targetIdx = i;
              break;
            }
          }
        }

        if (targetIdx >= 0) {
          // Kolom C (Index 2): Kode Klasifikasi
          if (item.kode_klasifikasi !== undefined && item.kode_klasifikasi !== null && item.kode_klasifikasi !== "" && item.kode_klasifikasi !== "keep") {
            const rawKode = String(item.kode_klasifikasi).trim();
            allValues[targetIdx][2] = sanitizeSheetCell(rawKode.endsWith("/") ? rawKode : rawKode + "/");
          }

          // Kolom F (Index 5): Bulan Romawi
          if (item.bulan_romawi) {
            allValues[targetIdx][5] = sanitizeSheetCell(item.bulan_romawi);
          }

          // Kolom G (Index 6): Tahun
          if (item.tahun) {
            const thnStr = String(item.tahun).trim().replace("/", "");
            allValues[targetIdx][6] = sanitizeSheetCell("/" + thnStr);
          }

          // Kolom H (Index 7): Tanggal Surat
          if (item.tanggal_surat) {
            const indoDateStr = formatToIndoDate(item.tanggal_surat);
            const dObj = parseDateForSheet(indoDateStr);
            allValues[targetIdx][7] = (dObj instanceof Date) ? dObj : indoDateStr;
            dateUpdated = true;
          }

          // Kolom J (Index 9): Dari
          if (item.dari !== undefined && item.dari !== null && item.dari !== "" && item.dari !== "keep") {
            allValues[targetIdx][9] = sanitizeSheetCell(item.dari);
          }

          // Kolom K (Index 10): Kepada
          if (item.kepada !== undefined && item.kepada !== null && item.kepada !== "" && item.kepada !== "keep") {
            allValues[targetIdx][10] = sanitizeSheetCell(item.kepada);
          }

          // Kolom L (Index 11): Petugas
          if (item.petugas !== undefined && item.petugas !== null && item.petugas !== "" && item.petugas !== "keep") {
            allValues[targetIdx][11] = sanitizeSheetCell(item.petugas);
          }

          // Kolom M (Index 12): Keterangan
          if (item.keterangan !== undefined && item.keterangan !== null && item.keterangan !== "keep") {
            allValues[targetIdx][12] = sanitizeSheetCell(item.keterangan);
          }

          // Kolom B (Index 1) & Kolom N (Index 13): Berkas Drive
          if (item.clear_drive_files === true || item.clear_drive_files === "true") {
            const currentDriveCell = String(allValues[targetIdx][13] || "").trim();
            const fileUrlToTrash = item.old_drive_url || currentDriveCell;

            // 1. Kosongkan link di Kolom N (14) & uncheck status di Kolom B (2)
            allValues[targetIdx][13] = "";
            allValues[targetIdx][1] = false;

            // 2. Buang berkas lama ke Sampah (validasi folder arsip)
            const fileId = extractDriveFileId(fileUrlToTrash);
            if (fileId) {
              safeTrashArchiveFileById(fileId);
            }

            // 3. Bersihkan juga duplikat berkas di folder Surat Keluar dengan pencocokan awalan nomor agenda yang ketat
            try {
              const targetFolderKeluar = getSuratKeluarFolder(reqYear);
              const agRegex = buildStrictAgendaFileRegex(targetAgenda);
              if (targetFolderKeluar && agRegex) {
                const fIter = targetFolderKeluar.getFiles();
                while (fIter.hasNext()) {
                  const f = fIter.next();
                  if (!f.isTrashed() && agRegex.test(f.getName())) {
                    Logger.log("Batch edit: membuang duplikat berkas Drive: " + f.getName());
                    f.setTrashed(true);
                  }
                }
              }
            } catch (eCleanFolder) {
              Logger.log("Info clean duplikat folder batch: " + eCleanFolder.toString());
            }
          }

          successCount++;
          updatedAgendas.push(targetAgenda);
        }
      }

      if (successCount > 0) {
        rangeAll.setValues(allValues);
        if (dateUpdated) {
          sheet.getRange(4, 8, totalScan, 1).setNumberFormat("dd/mm/yyyy");
        }
      }

      return createJsonResponse({
        status: "success",
        message: "Berhasil memperbarui " + successCount + " data Surat Keluar di Spreadsheet!",
        updated_count: successCount,
        updated_agendas: updatedAgendas
      });
    }

    // ==========================================
    // 3. UPLOAD BERKAS SURAT KELUAR LANGSUNG KE DRIVE PER AGENDA
    // ==========================================
    if (action === "upload_lampiran_keluar") {
      const sheetKeluarName = getSheetNameByYear("keluar", reqYear);
      const sheet = getOrCreateYearSheet(ss, "keluar", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetKeluarName + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      if (!noAgendaStr) {
        return createJsonResponse({ status: "error", message: "Nomor agenda wajib disertakan!" });
      }
      if (!payload.fileBase64 || !payload.fileName) {
        return createJsonResponse({ status: "error", message: "Berkas upload tidak ditemukan!" });
      }

      const lastRow = sheet.getLastRow();
      let foundRow = -1;
      let existingLampiran = "";
      if (lastRow >= 4) {
        const agendaColValues = sheet.getRange(4, 4, lastRow - 3, 1).getValues();
        for (let i = 0; i < agendaColValues.length; i++) {
          if (String(agendaColValues[i][0]).trim() === noAgendaStr) {
            foundRow = i + 4;
            existingLampiran = String(sheet.getRange(foundRow, 14).getValue()).trim();
            break;
          }
        }
      }

      const oldDriveUrl = payload.old_drive_url || existingLampiran;

      // TAHAP 1: Unggah berkas baru terlebih dahulu agar berkas & link lama tidak hilang jika upload gagal
      const rowPerihalKeluar = foundRow > 0 ? String(sheet.getRange(foundRow, 9).getValue() || "").trim() : (payload.perihal || "");
      const stdLampKeluarName = formatStandardDriveFileNameGas(noAgendaStr, rowPerihalKeluar, payload.fileName, payload.fileMime);
      const driveUrl = uploadFileToGoogleDrive(
        payload.fileBase64,
        stdLampKeluarName,
        payload.fileMime || "application/pdf",
        getDriveSubfolderNameByYear("keluar", reqYear),
        oldDriveUrl,
        noAgendaStr,
        undefined,
        reqYear
      );

      if (!driveUrl) {
        return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas ke Google Drive! Tautan lama tetap dipertahankan." });
      }

      // TAHAP 2: Simpan tautan berkas baru ke Spreadsheet
      if (foundRow > 0) {
        sheet.getRange(foundRow, 2).setValue(true);
        sheet.getRange(foundRow, 14).setValue(sanitizeSheetCell(driveUrl));
        SpreadsheetApp.flush();
        Logger.log("✅ Tautan berkas Drive baru berhasil disimpan ke Spreadsheet Surat Keluar.");
      }

      return createJsonResponse({
        status: "success",
        message: "Pembaruan berkas berhasil! Link lama di Spreadsheet telah dihapus, file duplikat di Drive dibersihkan ke Sampah, dan berkas baru berhasil diunggah.",
        drive_file_url: driveUrl,
        no_agenda: noAgendaStr,
        target_row: foundRow
      });
    }

    // ==========================================
    // 4. HAPUS / RESET DATA SURAT KELUAR PER AGENDA
    // ==========================================
    if (action === "delete_surat_keluar") {
      const sheetKeluarName = getSheetNameByYear("keluar", reqYear);
      const sheet = getOrCreateYearSheet(ss, "keluar", reqYear, false);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetKeluarName + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      if (!noAgendaStr) {
        return createJsonResponse({ status: "error", message: "Nomor agenda wajib disertakan!" });
      }

      const lastRow = sheet.getLastRow();
      let foundRow = -1;
      const rowIndex = parseInt(payload.row_index, 10);
      if (!isNaN(rowIndex) && rowIndex >= 4 && rowIndex <= lastRow) {
        const checkCell = String(sheet.getRange(rowIndex, 4).getValue()).trim();
        if (checkCell === noAgendaStr) {
          foundRow = rowIndex;
        }
      }
      if (foundRow < 0 && lastRow >= 4) {
        const agendaColValues = sheet.getRange(4, 4, lastRow - 3, 1).getValues();
        for (let i = 0; i < agendaColValues.length; i++) {
          if (String(agendaColValues[i][0]).trim() === noAgendaStr) {
            foundRow = i + 4;
            break;
          }
        }
      }

      if (foundRow > 0) {
        // Hapus file terlampir di Google Drive jika berada di folder arsip sekolah
        const oldLampiran = String(sheet.getRange(foundRow, 14).getValue()).trim();
        if (oldLampiran) {
          const oldId = extractDriveFileId(oldLampiran);
          if (oldId) {
            safeTrashArchiveFileById(oldId);
          }
        }
        sheet.getRange(foundRow, 2).setValue(false); // Uncheck
        sheet.getRange(foundRow, 3).setValue("");    // Kosongkan kode
        sheet.getRange(foundRow, 8, 1, 7).setValues([["", "", "", "", "", "", ""]]); // Kosongkan H s/d N
      }

      return createJsonResponse({
        status: "success",
        message: "Data surat agenda " + noAgendaStr + " beserta lampiran berhasil dihapus dari Spreadsheet!",
        no_agenda: noAgendaStr,
        target_row: foundRow
      });
    }

    // ==========================================
    // 5. SIMPAN SURAT MASUK KE SPREADSHEET
    // ==========================================
    if (action === "create_surat_masuk") {
      const sheetMasukName = getSheetNameByYear("masuk", reqYear);
      const sheet = getOrCreateYearSheet(ss, "masuk", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetMasukName + " tidak ditemukan!" });
      }

      const curLastRow = sheet.getLastRow();
      // Bersihkan hanya baris liar yang benar-benar kosong seluruhnya tanpa No. Urut di bawah baris 302 (khusus sheet 2026)
      if (reqYear === "2026" && curLastRow > 302) {
        for (let r = curLastRow; r > 302; r--) {
          const checkColA = String(sheet.getRange(r, 1).getValue()).trim();
          const checkColB = String(sheet.getRange(r, 2).getValue()).trim();
          const checkColE = String(sheet.getRange(r, 5).getValue()).trim();
          const checkColJ = String(sheet.getRange(r, 10).getValue()).trim();
          if (!checkColA && (!checkColB || checkColB === "210") && !checkColE && !checkColJ) {
            try {
              sheet.deleteRow(r);
            } catch (e) { }
          }
        }
      }

      const actualLastRow = sheet.getLastRow();
      const endRowScan = reqYear === "2026" ? Math.max(actualLastRow, 301) : Math.max(actualLastRow, 2);
      const totalScan = Math.max(endRowScan - 1, 1);
      const rangeData = sheet.getRange(2, 1, totalScan, 10).getValues();

      let maxExistingUrut = 0;
      let lastFilledRow = 1;
      for (let i = 0; i < rangeData.length; i++) {
        const uNum = parseInt(String(rangeData[i][0] || "").trim(), 10);
        if (!isNaN(uNum) && uNum > maxExistingUrut) maxExistingUrut = uNum;
        const rAg = String(rangeData[i][1] || "").trim();
        const rPer = String(rangeData[i][4] || "").trim();
        if (rAg || rPer) {
          lastFilledRow = i + 2;
        }
      }

      const stateCtx = {
        rangeData: rangeData,
        maxExistingUrut: maxExistingUrut,
        lastFilledRow: lastFilledRow,
        actualLastRow: actualLastRow
      };

      try {
        const resUpsert = upsertSingleSuratMasukRow(sheet, payload, stateCtx, reqYear);
        return createJsonResponse({
          status: "success",
          message: "Surat Masuk no. urut " + resUpsert.no_urut + " berhasil disimpan ke baris yang tepat (" + resUpsert.target_row + ") di Spreadsheet & Drive!",
          no_urut: resUpsert.no_urut,
          no_agenda: resUpsert.no_agenda,
          target_row: resUpsert.target_row,
          drive_file_url: resUpsert.drive_file_url
        });
      } catch (sheetWriteErr) {
        return createJsonResponse({
          status: "error",
          message: "Gagal menyimpan Surat Masuk ke Spreadsheet: " + (sheetWriteErr && sheetWriteErr.message ? sheetWriteErr.message : sheetWriteErr)
        });
      }
    }

    // ==========================================
    // 5.B. IMPOR BATCH SURAT MASUK DARI FILE GOOGLE DRIVE YANG SUDAH ADA
    // ==========================================
    if (action === "import_drive_masuk_batch") {
      const sheetMasukName = getSheetNameByYear("masuk", reqYear);
      const sheet = getOrCreateYearSheet(ss, "masuk", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetMasukName + " tidak ditemukan!" });
      }

      const items = Array.isArray(payload.items) ? payload.items : [];
      if (items.length === 0) {
        return createJsonResponse({ status: "error", message: "Tidak ada daftar surat masuk dari Drive untuk diimpor!" });
      }

      const actualLastRow = sheet.getLastRow();
      const endRowScan = reqYear === "2026" ? Math.max(actualLastRow, 301) : Math.max(actualLastRow, 2);
      const totalScan = Math.max(endRowScan - 1, 1);
      const rangeData = sheet.getRange(2, 1, totalScan, 10).getValues();

      let maxExistingUrut = 0;
      let lastFilledRow = 1;
      for (let i = 0; i < rangeData.length; i++) {
        const uNum = parseInt(String(rangeData[i][0] || "").trim(), 10);
        if (!isNaN(uNum) && uNum > maxExistingUrut) maxExistingUrut = uNum;
        const rAg = String(rangeData[i][1] || "").trim();
        const rPer = String(rangeData[i][4] || "").trim();
        if (rAg || rPer) {
          lastFilledRow = i + 2;
        }
      }

      const stateCtx = {
        rangeData: rangeData,
        maxExistingUrut: maxExistingUrut,
        lastFilledRow: lastFilledRow,
        actualLastRow: actualLastRow
      };

      const results = [];
      let importedCount = 0;
      let failedCount = 0;

      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx] || {};
        try {
          const resUpsert = upsertSingleSuratMasukRow(sheet, item, stateCtx, reqYear);
          importedCount++;
          results.push({
            id: item.id || "",
            success: true,
            no_urut: resUpsert.no_urut,
            no_agenda: resUpsert.no_agenda,
            target_row: resUpsert.target_row,
            drive_file_url: resUpsert.drive_file_url
          });
        } catch (errItem) {
          failedCount++;
          results.push({
            id: item.id || "",
            success: false,
            error: errItem && errItem.message ? errItem.message : String(errItem)
          });
        }
      }

      SpreadsheetApp.flush();

      return createJsonResponse({
        status: importedCount > 0 ? "success" : "error",
        message: "Impor dari Google Drive selesai: " + importedCount + " surat masuk berhasil dicatat ke Spreadsheet & Website" +
          (failedCount > 0 ? (", " + failedCount + " gagal.") : "!"),
        imported_count: importedCount,
        failed_count: failedCount,
        results: results
      });
    }

    // ==========================================
    // 6. EDIT / PERBARUI DATA SURAT MASUK
    // ==========================================
    if (action === "edit_surat_masuk") {
      const sheetMasukName = getSheetNameByYear("masuk", reqYear);
      const sheet = getOrCreateYearSheet(ss, "masuk", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetMasukName + " tidak ditemukan!" });
      }

      const oldAgendaStr = String(payload.old_no_agenda || payload.no_agenda || "").trim();
      const oldNoUrutStr = String(payload.old_no_urut || payload.no_urut || "").trim();
      const newAgendaStr = String(payload.no_agenda || oldAgendaStr).trim();
      const newNoUrutStr = String(payload.no_urut || oldNoUrutStr).trim();

      const scanLimit = Math.max(sheet.getLastRow(), reqYear === "2026" ? 310 : 2);
      let foundRow = -1;
      if (payload.row_index && Number(payload.row_index) >= 2 && Number(payload.row_index) <= sheet.getLastRow()) {
        foundRow = Number(payload.row_index);
      }
      const totalScan = Math.max(scanLimit - 1, 1);
      const dataScan = sheet.getRange(2, 1, totalScan, 5).getValues(); // Mulai dari baris 2!

      // 1. Cari berdasarkan no agenda lama / baru
      for (let i = 0; i < totalScan; i++) {
        const rowAgenda = String(dataScan[i][1]).trim();
        if (oldAgendaStr && oldAgendaStr !== "-" && rowAgenda.toLowerCase() === oldAgendaStr.toLowerCase()) {
          foundRow = i + 2;
          break;
        }
      }

      // 2. Jika belum ketemu, cari berdasarkan no urut
      if (foundRow < 0 && (oldNoUrutStr || newNoUrutStr)) {
        const searchUrut = oldNoUrutStr || newNoUrutStr;
        for (let i = 0; i < totalScan; i++) {
          const rowUrut = String(dataScan[i][0]).trim();
          if (rowUrut === searchUrut) {
            foundRow = i + 2;
            break;
          }
        }
      }

      // 3. Jika belum ketemu, cari berdasarkan perihal
      if (foundRow < 0 && payload.perihal) {
        const searchPerihal = String(payload.perihal).trim().toLowerCase();
        for (let i = 0; i < totalScan; i++) {
          const rowPerihal = String(dataScan[i][4]).trim().toLowerCase();
          if (rowPerihal && searchPerihal.length > 15 && rowPerihal === searchPerihal) {
            foundRow = i + 2;
            break;
          }
        }
      }

      let existingLampiran = "";
      if (foundRow > 0) {
        existingLampiran = String(sheet.getRange(foundRow, 10).getValue()).trim();
      }
      const oldDriveUrl = payload.old_drive_url || existingLampiran;

      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        // Unggah berkas baru dulu sebelum mengubah link di Sheet agar tidak hilang bila upload gagal
        const rowPerihalEditMasuk = payload.perihal || (foundRow > 0 ? String(sheet.getRange(foundRow, 5).getValue() || "").trim() : "");
        const stdEditMasukName = formatStandardDriveFileNameGas(newNoUrutStr || oldNoUrutStr || newAgendaStr || oldAgendaStr, rowPerihalEditMasuk, payload.fileName, payload.fileMime);
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          stdEditMasukName,
          payload.fileMime || "application/pdf",
          getDriveSubfolderNameByYear("masuk", reqYear),
          oldDriveUrl,
          newAgendaStr || oldAgendaStr || newNoUrutStr,
          undefined,
          reqYear
        );
        if (!driveFileUrl) {
          return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas pengganti ke Google Drive; data lama tetap dipertahankan." });
        }
      }

      if (foundRow > 0) {
        const existingValues = sheet.getRange(foundRow, 1, 1, 10).getValues()[0];
        const existingLampiran = existingValues[9] || "Surat Masuk";
        const finalLampiran = driveFileUrl || existingLampiran;

        const tglSuratMasuk = formatToIndoDate(payload.tanggal_surat || "");
        const tglDiterimaMasuk = formatToIndoDate(payload.tanggal_diterima || "");

        const rowData = [
          sanitizeSheetCell(newNoUrutStr || existingValues[0]),
          sanitizeSheetCell(newAgendaStr),
          tglSuratMasuk,
          tglDiterimaMasuk,
          sanitizeSheetCell(payload.perihal || ""),
          sanitizeSheetCell(payload.dari || existingValues[5] || "CABANG DINAS WIL.VII"),
          sanitizeSheetCell(payload.kepada || "SMA YWKA"),
          sanitizeSheetCell(payload.kode_klasifikasi || ""),
          sanitizeSheetCell(payload.keterangan || ""),
          sanitizeSheetCell(finalLampiran)
        ];

        sheet.getRange(foundRow, 1, 1, rowData.length).setValues([rowData]);
        var dEdit1 = parseDateForSheet(payload.tanggal_surat || tglSuratMasuk);
        var dEdit2 = parseDateForSheet(payload.tanggal_diterima || tglDiterimaMasuk);
        if (dEdit1 instanceof Date) { sheet.getRange(foundRow, 3).setValue(dEdit1).setNumberFormat("dd/mm/yyyy"); }
        else if (tglSuratMasuk) { sheet.getRange(foundRow, 3).setValue(tglSuratMasuk); }
        if (dEdit2 instanceof Date) { sheet.getRange(foundRow, 4).setValue(dEdit2).setNumberFormat("dd/mm/yyyy"); }
        else if (tglDiterimaMasuk) { sheet.getRange(foundRow, 4).setValue(tglDiterimaMasuk); }
        try { repairDateCells(sheet); } catch (e) { }

        return createJsonResponse({
          status: "success",
          message: "Data Surat Masuk " + (newAgendaStr || newNoUrutStr) + " berhasil diperbarui di Spreadsheet!",
          no_agenda: newAgendaStr,
          no_urut: newNoUrutStr || existingValues[0],
          target_row: foundRow,
          drive_file_url: finalLampiran
        });
      } else {
        return createJsonResponse({ status: "error", message: "Baris surat masuk " + (oldAgendaStr || oldNoUrutStr) + " tidak ditemukan di Spreadsheet!" });
      }
    }

    // ==========================================
    // 7. UPLOAD BERKAS SURAT MASUK KE DRIVE PER AGENDA
    // ==========================================
    if (action === "upload_lampiran_masuk") {
      const sheetMasukName = getSheetNameByYear("masuk", reqYear);
      const sheet = getOrCreateYearSheet(ss, "masuk", reqYear, true);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetMasukName + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      const noUrutStr = String(payload.no_urut || "").trim();
      const rowIndex = payload.row_index ? parseInt(payload.row_index, 10) : -1;

      if (!payload.fileBase64 || !payload.fileName) {
        return createJsonResponse({ status: "error", message: "Berkas upload tidak ditemukan!" });
      }

      const lastRow = Math.max(sheet.getLastRow(), reqYear === "2026" ? 302 : 2);
      let foundRow = -1;
      let existingLampiran = "";

      // 1. Validasi baris target berdasarkan row_index jika diberikan
      if (!isNaN(rowIndex) && rowIndex >= 2 && rowIndex <= lastRow) {
        const rowUrut = String(sheet.getRange(rowIndex, 1).getValue()).trim();
        const rowAgenda = String(sheet.getRange(rowIndex, 2).getValue()).trim();
        if ((noUrutStr && rowUrut === noUrutStr) || (noAgendaStr && noAgendaStr !== "-" && rowAgenda === noAgendaStr)) {
          foundRow = rowIndex;
          existingLampiran = String(sheet.getRange(foundRow, 10).getValue()).trim();
        }
      }

      // 2. Jika belum ditemukan, scan berdasarkan nomor urut (Kolom A) dan no agenda (Kolom B)
      if (foundRow === -1 && lastRow >= 2) {
        const totalScan = lastRow - 1;
        const urutColValues = sheet.getRange(2, 1, totalScan, 1).getValues();
        const agendaColValues = sheet.getRange(2, 2, totalScan, 1).getValues();

        // Utamakan pencarian berdasarkan no_urut terlebih dahulu jika ada
        if (noUrutStr) {
          for (let i = 0; i < totalScan; i++) {
            if (String(urutColValues[i][0]).trim() === noUrutStr) {
              foundRow = i + 2;
              existingLampiran = String(sheet.getRange(foundRow, 10).getValue()).trim();
              break;
            }
          }
        }

        // Jika belum cocok dan ada no_agenda valid (bukan "-" atau kosong)
        if (foundRow === -1 && noAgendaStr && noAgendaStr !== "-") {
          for (let i = 0; i < totalScan; i++) {
            if (String(agendaColValues[i][0]).trim() === noAgendaStr) {
              foundRow = i + 2;
              existingLampiran = String(sheet.getRange(foundRow, 10).getValue()).trim();
              break;
            }
          }
        }
      }

      if (foundRow <= 0) {
        return createJsonResponse({
          status: "error",
          message: "Baris surat masuk (No. Urut " + (noUrutStr || "-") + " / No. Agenda " + (noAgendaStr || "-") + ") tidak ditemukan di Spreadsheet!"
        });
      }

      const oldDriveUrl = payload.old_drive_url || existingLampiran;

      // TAHAP 1: Unggah berkas baru dulu agar berkas & link lama aman bila upload gagal
      const rowPerihalLampMasuk = String(sheet.getRange(foundRow, 5).getValue() || "").trim() || (payload.perihal || "");
      const stdLampMasukName = formatStandardDriveFileNameGas(noUrutStr || noAgendaStr, rowPerihalLampMasuk, payload.fileName, payload.fileMime);
      const driveUrl = uploadFileToGoogleDrive(
        payload.fileBase64,
        stdLampMasukName,
        payload.fileMime || "application/pdf",
        getDriveSubfolderNameByYear("masuk", reqYear),
        oldDriveUrl,
        noUrutStr ? ("No " + noUrutStr + (noAgendaStr && noAgendaStr !== "-" ? " - " + noAgendaStr : "")) : noAgendaStr,
        undefined,
        reqYear
      );

      if (!driveUrl) {
        return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas ke Google Drive! Tautan lama tetap dipertahankan." });
      }

      // TAHAP 2: Simpan tautan berkas baru ke Spreadsheet
      sheet.getRange(foundRow, 10).setValue(sanitizeSheetCell(driveUrl));
      SpreadsheetApp.flush();
      Logger.log("✅ Tautan berkas Drive baru berhasil disimpan ke Spreadsheet Surat Masuk.");

      return createJsonResponse({
        status: "success",
        message: "Pembaruan berkas berhasil! Link lama di Spreadsheet telah dihapus, file duplikat di Drive dibersihkan ke Sampah, dan berkas baru berhasil diunggah.",
        drive_file_url: driveUrl,
        no_agenda: noAgendaStr,
        no_urut: noUrutStr,
        target_row: foundRow
      });
    }

    // ==========================================
    // 7.B. HAPUS TAUTAN & BERKAS GOOGLE DRIVE (MENDUKUNG KELUAR & MASUK)
    // ==========================================
    if (action === "delete_lampiran_drive" || action === "delete_drive_file") {
      const isMasuk = (String(payload.type).toLowerCase() === "masuk");
      const targetSheetName = getSheetNameByYear(isMasuk ? "masuk" : "keluar", reqYear);
      const sheet = getOrCreateYearSheet(ss, isMasuk ? "masuk" : "keluar", reqYear, false);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + targetSheetName + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      const noUrutStr = String(payload.no_urut || "").trim();
      const rowIndex = payload.row_index ? parseInt(payload.row_index, 10) : -1;
      const lastRow = Math.max(sheet.getLastRow(), isMasuk ? (reqYear === "2026" ? 302 : 2) : 4);
      let foundRow = -1;
      let existingLampiran = "";

      if (isMasuk) {
        if (!isNaN(rowIndex) && rowIndex >= 2 && rowIndex <= lastRow) {
          const checkUrut = String(sheet.getRange(rowIndex, 1).getValue()).trim();
          const checkAgenda = String(sheet.getRange(rowIndex, 2).getValue()).trim();
          if ((noUrutStr && checkUrut === noUrutStr) || (noAgendaStr && noAgendaStr !== "-" && checkAgenda === noAgendaStr)) {
            foundRow = rowIndex;
          }
        }
        if (foundRow < 0 && noUrutStr && lastRow >= 2) {
          const colUrut = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
          for (let i = 0; i < colUrut.length; i++) {
            if (String(colUrut[i][0]).trim() === noUrutStr) {
              foundRow = i + 2;
              break;
            }
          }
        }
        if (foundRow > 0) {
          existingLampiran = String(sheet.getRange(foundRow, 10).getValue()).trim();
          sheet.getRange(foundRow, 10).setValue(""); // Hapus link di Kolom J (10)
          SpreadsheetApp.flush();
        }
      } else {
        if (lastRow >= 4 && noAgendaStr) {
          const colAgenda = sheet.getRange(4, 4, lastRow - 3, 1).getValues();
          for (let i = 0; i < colAgenda.length; i++) {
            if (String(colAgenda[i][0]).trim() === noAgendaStr) {
              foundRow = i + 4;
              break;
            }
          }
        }
        if (foundRow > 0) {
          existingLampiran = String(sheet.getRange(foundRow, 14).getValue()).trim();
          sheet.getRange(foundRow, 14).setValue(""); // Hapus link di Kolom N (14)
          sheet.getRange(foundRow, 2).setValue(false); // Uncheck di Kolom B (2)
          SpreadsheetApp.flush();
        }
      }

      // Hapus berkas lama di Google Drive hanya jika berada dalam folder arsip SMA YWKA
      const fileUrlToTrash = existingLampiran || payload.old_drive_url;
      const fileId = extractDriveFileId(fileUrlToTrash);
      let trashedFromDrive = false;

      if (fileId) {
        trashedFromDrive = safeTrashArchiveFileById(fileId);
      }

      return createJsonResponse({
        status: "success",
        message: "Tautan di Spreadsheet berhasil dihapus dan berkas di Google Drive telah dibuang ke Sampah!",
        target_row: foundRow,
        trashed_from_drive: trashedFromDrive
      });
    }

    // ==========================================
    // 8. HAPUS DATA SURAT MASUK (CLEAR-ONLY ISINYA SAJA, TANPA MENGHAPUS BARIS & NO. URUT)
    // ==========================================
    if (action === "delete_surat_masuk") {
      const sheetMasukName = getSheetNameByYear("masuk", reqYear);
      const sheet = getOrCreateYearSheet(ss, "masuk", reqYear, false);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetMasukName + " tidak ditemukan!" });
      }

      const resClear = clearSingleSuratMasukRow(sheet, payload);
      SpreadsheetApp.flush();

      if (resClear.clearedRows.length === 0) {
        return createJsonResponse({
          status: "error",
          message: "Data surat masuk (No. Agenda: " + (payload.no_agenda || "-") + ", No. Urut: " + (payload.no_urut || "-") + ") tidak ditemukan di Spreadsheet!",
          no_agenda: String(payload.no_agenda || "").trim(),
          cleared_rows: []
        });
      }

      return createJsonResponse({
        status: "success",
        message: "Isi data surat masuk berhasil dikosongkan dari Spreadsheet (baris & nomor urut tetap utuh)" +
          (resClear.trashedDriveCount > 0 ? " dan berkas Google Drive dipindahkan ke Sampah!" : "!"),
        no_agenda: String(payload.no_agenda || "").trim(),
        cleared_rows: resClear.clearedRows,
        trashed_drive_count: resClear.trashedDriveCount
      });
    }

    // ==========================================
    // 8.B. HAPUS BATCH SURAT MASUK MODE SELECTED (CLEAR-ONLY + TRASH DRIVE)
    // ==========================================
    if (action === "delete_batch_surat_masuk") {
      const sheetMasukName = getSheetNameByYear("masuk", reqYear);
      const sheet = getOrCreateYearSheet(ss, "masuk", reqYear, false);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetMasukName + " tidak ditemukan!" });
      }

      const items = Array.isArray(payload.items) ? payload.items : [];
      if (items.length === 0) {
        return createJsonResponse({ status: "error", message: "Tidak ada daftar surat masuk yang dipilih untuk dihapus!" });
      }

      const lastRow = sheet.getLastRow();
      const sheetValues = lastRow >= 2 ? sheet.getRange(2, 1, lastRow - 1, 10).getValues() : [];
      const allClearedRows = [];
      let totalTrashedDrive = 0;
      const results = [];

      for (let i = 0; i < items.length; i++) {
        const it = items[i] || {};
        const rClear = clearSingleSuratMasukRow(sheet, it, sheetValues);
        for (let c = 0; c < rClear.clearedRows.length; c++) {
          allClearedRows.push(rClear.clearedRows[c]);
        }
        totalTrashedDrive += rClear.trashedDriveCount;
        results.push({
          id: it.id || "",
          no_agenda: it.no_agenda || "",
          no_urut: it.no_urut || "",
          cleared_rows: rClear.clearedRows,
          trashed_drive_count: rClear.trashedDriveCount,
          success: rClear.clearedRows.length > 0
        });
      }

      SpreadsheetApp.flush();

      return createJsonResponse({
        status: "success",
        message: "Berhasil mengosongkan " + allClearedRows.length + " data surat masuk di Spreadsheet tanpa merusak nomor urut" +
          (totalTrashedDrive > 0 ? " dan memindahkan " + totalTrashedDrive + " berkas Drive ke Sampah!" : "!"),
        cleared_count: allClearedRows.length,
        cleared_rows: allClearedRows,
        trashed_drive_count: totalTrashedDrive,
        results: results
      });
    }

    // ==========================================

    if (action === "clean_duplicates" || action === "clean_duplicate_surat_masuk") {
      const sheetMasukName = getSheetNameByYear("masuk", reqYear);
      const sheet = getOrCreateYearSheet(ss, "masuk", reqYear, false);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + sheetMasukName + " tidak ditemukan!" });
      }

      // 1. Relokasi otomatis jika ada baris surat di bawah template ke slot yang benar di atas
      autoRelocateMisplacedSuratMasuk(sheet, reqYear);

      const lastRow = sheet.getLastRow();
      var removedCount = 0;
      if (lastRow >= 2) {
        const totalRows = lastRow - 1;
        const data = sheet.getRange(2, 1, totalRows, 6).getValues();
        const seenMap = {};
        const rowsToDelete = [];

        // Scan dari baris paling awal ke akhir untuk mencatat duplikat
        for (var i = 0; i < totalRows; i++) {
          var rowAgenda = String(data[i][1] || "").trim().toLowerCase();
          var rowPerihal = String(data[i][4] || "").trim().toLowerCase();
          var actualRow = i + 2;

          var key = "";
          if (rowAgenda && rowAgenda !== "-") {
            key = "agenda:" + rowAgenda;
          } else if (rowPerihal && rowPerihal.length > 10) {
            key = "perihal:" + rowPerihal;
          }

          if (key) {
            if (seenMap[key]) {
              rowsToDelete.push(actualRow);
            } else {
              seenMap[key] = actualRow;
            }
          }
        }

        // Hapus dari bawah ke atas agar nomor baris tidak bergeser
        rowsToDelete.sort(function (a, b) { return b - a; });
        for (var r = 0; r < rowsToDelete.length; r++) {
          try {
            sheet.deleteRow(rowsToDelete[r]);
            removedCount++;
          } catch (e) { }
        }

        // Hapus baris trailing yang benar-benar kosong di bawah 302 khusus sheet 2026 (jangan hapus surat valid > 300)
        if (reqYear === "2026" && sheet.getLastRow() > 302) {
          for (var ex = sheet.getLastRow(); ex > 302; ex--) {
            var exRow = sheet.getRange(ex, 1, 1, 5).getValues()[0];
            var exUrut = String(exRow[0] || "").trim();
            var exAgenda = String(exRow[1] || "").trim();
            var exPerihal = String(exRow[4] || "").trim();
            if (!exUrut && !exAgenda && !exPerihal) {
              try {
                sheet.deleteRow(ex);
                removedCount++;
              } catch (e) { }
            }
          }
        }
      }

      return createJsonResponse({
        status: "success",
        message: "Deduplikasi selesai! Berhasil membersihkan " + removedCount + " baris ganda di Spreadsheet.",
        removed_count: removedCount
      });
    }

    return createJsonResponse({ status: "error", message: "Aksi tidak dikenali: " + action });
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    try { lock.releaseLock(); } catch (eLock) { }
  }
}

/**
 * Fungsi: Membuat/Menyiapkan Folder Google Drive Khusus Surat Keluar & Surat Masuk
 * (Bisa dijalankan langsung di Apps Script editor via tombol Run)
 */
function setupDriveFolders(year) {
  const yr = resolveTargetYear(year);
  const mainFolder = getMainArchiveFolder();
  const folderKeluar = getOrCreateDriveSubfolder("keluar", yr, true);
  const folderMasuk = getOrCreateDriveSubfolder("masuk", yr, true);

  Logger.log("=================================================");
  Logger.log("✅ FOLDER GOOGLE DRIVE TAHUN " + yr + " BERHASIL DISIAPKAN!");
  Logger.log("📁 Folder " + getDriveSubfolderNameByYear("keluar", yr) + " : " + (folderKeluar ? folderKeluar.getUrl() : "-"));
  Logger.log("📁 Folder " + getDriveSubfolderNameByYear("masuk", yr) + "  : " + (folderMasuk ? folderMasuk.getUrl() : "-"));
  Logger.log("=================================================");

  return {
    year: yr,
    mainFolderUrl: mainFolder.getUrl(),
    suratKeluarUrl: folderKeluar ? folderKeluar.getUrl() : mainFolder.getUrl(),
    suratMasukUrl: folderMasuk ? folderMasuk.getUrl() : mainFolder.getUrl()
  };
}

/**
 * Helper: Ambil konten berkas Google Drive sebagai Base64 (untuk fitur Download Batch ZIP di aplikasi web)
 */
function getDriveFileBase64Payload(fileIdOrUrl) {
  let fileId = "";
  const raw = String(fileIdOrUrl || "").trim();
  if (/^[a-zA-Z0-9_-]{20,}$/.test(raw)) {
    fileId = raw;
  } else {
    fileId = extractDriveFileId(raw);
  }

  if (!fileId) {
    return { status: "error", message: "ID berkas Google Drive tidak valid atau tidak ditemukan." };
  }

  try {
    const file = DriveApp.getFileById(fileId);
    if (!file || file.isTrashed()) {
      return { status: "error", message: "Berkas tidak ditemukan atau sudah berada di Sampah Google Drive." };
    }
    if (!isFileInArchiveFolders(file)) {
      return { status: "error", message: "Akses ditolak: berkas berada di luar folder arsip SMA YWKA." };
    }

    const origMime = file.getMimeType() || "";
    let finalName = file.getName() || ("berkas_" + fileId);
    let blob;

    // Jika berkas merupakan dokumen native Google (Docs/Sheets/Slides/Drawing), ekspor ke PDF agar mudah dibuka
    if (origMime.indexOf("application/vnd.google-apps.") === 0) {
      blob = file.getAs(MimeType.PDF);
      if (!/\.pdf$/i.test(finalName)) {
        finalName = finalName + ".pdf";
      }
    } else {
      blob = file.getBlob();
    }

    const bytes = blob.getBytes();
    const sizeBytes = bytes ? bytes.length : 0;

    // Batas aman response ContentService Apps Script (~50 MB setelah base64 ~33% overhead -> batas aman 25 MB biner)
    if (sizeBytes > 25 * 1024 * 1024) {
      return {
        status: "too_large",
        fileId: fileId,
        fileName: finalName,
        mimeType: blob.getContentType() || origMime || "application/octet-stream",
        sizeBytes: sizeBytes,
        downloadUrl: "https://drive.google.com/uc?export=download&id=" + fileId,
        message: "Ukuran berkas melebihi 25 MB untuk pengambilan via skrip."
      };
    }

    const base64 = Utilities.base64Encode(bytes);
    return {
      status: "success",
      fileId: fileId,
      fileName: finalName,
      mimeType: blob.getContentType() || origMime || "application/octet-stream",
      sizeBytes: sizeBytes,
      base64: base64
    };
  } catch (err) {
    return {
      status: "error",
      fileId: fileId,
      message: "Gagal mengambil berkas Drive: " + err.toString()
    };
  }
}

/**
 * Helper: Ekstrak File ID dari URL Google Drive
 */
function extractDriveFileId(url) {
  if (!url || typeof url !== "string") return "";
  if (url.indexOf("/folders/") !== -1) return ""; // Jangan sentuh folder!

  const m1 = url.match(/\/file\/d\/([a-zA-Z0-9_-]{25,})/);
  if (m1 && m1[1]) return m1[1];

  const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]{25,})/);
  if (m2 && m2[1]) return m2[1];

  const m3 = url.match(/\/d\/([a-zA-Z0-9_-]{25,})/);
  if (m3 && m3[1]) return m3[1];

  return "";
}

/**
 * Helper: Standarisasi nama file Google Drive format "No. {no} - {perihal}.{ext}"
 */
function formatStandardDriveFileNameGas(no, perihal, origFileName, mimeType) {
  const cleanNo = String(no || "")
    .replace(/^no\.?\s*/i, "")
    .replace(/[\\/:*?"<>|\r\n]+/g, "-")
    .trim();

  const rawPerihal = String(perihal || "")
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  let ext = "";
  const origStr = String(origFileName || "").trim();
  const extMatch = origStr.match(/\.([a-zA-Z0-9]{1,8})$/);
  if (extMatch && extMatch[1]) {
    ext = "." + extMatch[1].toLowerCase();
  } else {
    const mime = String(mimeType || "").toLowerCase();
    if (mime.indexOf("pdf") !== -1) ext = ".pdf";
    else if (mime.indexOf("jpeg") !== -1 || mime.indexOf("jpg") !== -1) ext = ".jpg";
    else if (mime.indexOf("png") !== -1) ext = ".png";
    else if (mime.indexOf("wordprocessingml") !== -1) ext = ".docx";
    else if (mime.indexOf("msword") !== -1) ext = ".doc";
    else ext = ".pdf";
  }

  const shortPerihal = rawPerihal.substring(0, 120).trim();
  if (cleanNo && shortPerihal) {
    return "No. " + cleanNo + " - " + shortPerihal + ext;
  }
  if (cleanNo) {
    const baseOrig = origStr
      .replace(/\.[^/.]+$/, "")
      .replace(/[\\/:*?"<>|\r\n]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .substring(0, 100);
    return "No. " + cleanNo + " - " + (baseOrig || "Berkas_Surat") + ext;
  }
  if (shortPerihal) {
    return shortPerihal + ext;
  }
  return origStr || ("Berkas_Surat" + ext);
}

/**
 * Fungsi Pembantu: Mengunggah Berkas Base64 ke Google Drive di Folder Sekolah
 * Dilengkapi ANTI-DUPLIKASI OTOMATIS:
 * - Membersihkan berkas lama jika URL berkas sebelumnya dikirimkan
 * - Membersihkan berkas di folder yang memiliki nama sama persis
 * - Membersihkan berkas di folder yang memiliki nomor agenda yang sama (misal "No. 619 ")
 * Sehingga tidak pernah ada 2 file ganda/kembar di Google Drive!
 */
function uploadFileToGoogleDrive(base64Data, fileName, mimeType, subfolderName, oldFileUrl, agendaNumber, oldAgendaNumber, year) {
  try {
    if (!base64Data || !isAllowedUploadFile(mimeType, fileName)) {
      Logger.log("Ditolak: Tipe berkas tidak diizinkan untuk diunggah (" + mimeType + " / " + fileName + ")");
      return "";
    }

    const decodedBytes = Utilities.base64Decode(base64Data);
    if (!decodedBytes || decodedBytes.length === 0 || decodedBytes.length > 25 * 1024 * 1024) {
      Logger.log("Ditolak: Ukuran berkas tidak valid atau melebihi batas 25 MB.");
      return "";
    }

    const subLower = String(subfolderName || "").toLowerCase();
    const inferredYear = resolveTargetYear(year || subfolderName);
    let targetFolder = null;
    if (subLower.indexOf("keluar") !== -1) {
      targetFolder = getSuratKeluarFolder(inferredYear);
    } else if (subLower.indexOf("masuk") !== -1) {
      targetFolder = getSuratMasukFolder(inferredYear);
    }

    if (!targetFolder) {
      let mainFolder;
      try {
        mainFolder = DriveApp.getFolderById(FOLDER_DRIVE_ID);
      } catch (e) {
        const folderIter = DriveApp.getFoldersByName(FOLDER_DRIVE_UTAMA);
        if (folderIter.hasNext()) {
          mainFolder = folderIter.next();
        } else {
          mainFolder = DriveApp.createFolder(FOLDER_DRIVE_UTAMA);
        }
      }

      targetFolder = mainFolder;
      if (subfolderName) {
        const subIter = mainFolder.getFoldersByName(subfolderName);
        if (subIter.hasNext()) {
          targetFolder = subIter.next();
        } else {
          targetFolder = mainFolder.createFolder(subfolderName);
        }
      }
    }

    const blob = Utilities.newBlob(decodedBytes, mimeType, fileName);

    // 1. Buat berkas baru terlebih dahulu agar berkas lama tidak hilang jika createFile gagal
    const driveFile = targetFolder.createFile(blob);
    const newFileId = driveFile.getId();
    try {
      driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) { }

    // 2. Setelah berkas baru sukses dibuat, pindahkan berkas lama ke Sampah (dengan validasi folder arsip)
    const oldId = extractDriveFileId(oldFileUrl);
    if (oldId && oldId !== newFileId) {
      safeTrashArchiveFileById(oldId);
    }

    // 3. Bersihkan duplikat lama di folder target (lewati berkas baru & gunakan regex awalan nomor agenda yang ketat)
    const normNewName = (fileName || "").trim().toLowerCase();
    const regexes = [];
    const r1 = buildStrictAgendaFileRegex(agendaNumber);
    if (r1) regexes.push(r1);
    if (oldAgendaNumber && String(oldAgendaNumber).trim() !== String(agendaNumber).trim()) {
      const r2 = buildStrictAgendaFileRegex(oldAgendaNumber);
      if (r2) regexes.push(r2);
    }

    const allFiles = targetFolder.getFiles();
    while (allFiles.hasNext()) {
      const f = allFiles.next();
      if (f.isTrashed() || f.getId() === newFileId) continue;
      const fName = f.getName().trim();
      const fNameLower = fName.toLowerCase();

      let shouldTrash = false;
      if (normNewName && fNameLower === normNewName) {
        shouldTrash = true;
      }

      if (!shouldTrash && regexes.length > 0) {
        for (let a = 0; a < regexes.length; a++) {
          if (regexes[a].test(fName)) {
            shouldTrash = true;
            break;
          }
        }
      }

      if (shouldTrash) {
        try {
          Logger.log("Menimpa berkas lama di Drive: " + fName + " (" + f.getId() + ")");
          f.setTrashed(true);
        } catch (e) {
          Logger.log("Gagal membuang berkas lama " + fName + ": " + e.toString());
        }
      }
    }

    Logger.log("Berkas baru berhasil disimpan menggantikan versi lama: " + driveFile.getName());
    return driveFile.getUrl();
  } catch (err) {
    Logger.log("Gagal replace berkas ke Google Drive: " + err.toString());
    return "";
  }
}
