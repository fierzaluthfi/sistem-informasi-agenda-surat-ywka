/**
 * ===================================================================
 * GOOGLE APPS SCRIPT - SISTEM AGENDA SURAT SMA YWKA BANDUNG
 * VERSI 3.11 (PENAMAAN FILE STANDAR NO. {NO} - {PERIHAL}, UNDUH BATCH ZIP DRIVE, PENEMPATAN PRESISI 691+)
 * ===================================================================
 * 
 * PANDUAN CEPAT PERBAIKAN:
 * 1. Buka Google Spreadsheet SMA YWKA Anda di browser:
 *    https://docs.google.com/spreadsheets/d/1RzsLrm9_FOUUzDjyq60zyGBkrADROCtdrnRGvecST3k/edit?gid=381566345#gid=381566345
 * 2. Klik menu "Ekstensi" (Extensions) > "Apps Script".
 * 3. Hapus semua teks yang ada di editor Apps Script.
 * 4. Salin (Copy) seluruh isi file ini, lalu Tempel (Paste) ke editor tersebut.
 * 5. Klik ikon Simpan (Save).
 * 6. (PILIHAN 1): Pilih fungsi "rapikanNomorAgendaKeluar" lalu klik "Run/Jalankan"
 *    untuk langsung memulihkan susunan nomor agenda 612 s/d 620 yang sempat acak-acakan!
 * 7. (PILIHAN 2): Pilih fungsi "bersihkanDuplikatDrive" untuk otomatis membersihkan duplikat Drive!
 * 8. Klik tombol "Deploy" (di kanan atas) > "Manage deployments" (atau "New deployment").
 * 9. Jika Manage deployments: klik ikon pensil (Edit), pilih Version: "New version",
 *    - Execute as: "Me" (email Anda)
 *    - Who has access: "Anyone" (Siapa saja yang memiliki link) -> PENTING!
 * 10. Klik "Deploy", izinkan akses (Authorize access) Google Drive & Sheets.
 * 11. Salin "Web app URL" (akhiran /exec) dan tempelkan ke aplikasi web Anda di menu "Koneksi Spreadsheet"!
 */

// Konstanta Nama Sheet sesuai berkas asli SMA YWKA
const SHEET_SURAT_KELUAR = "SURAT KELUAR 2026";
const SHEET_SURAT_MASUK = "SURAT MASUK 2026";
const FOLDER_DRIVE_ID = "1e3YGwqV7cK0f7LVGyyxClgC7hTtVEL8A"; // Folder Utama Arsip SMA YWKA
const FOLDER_SURAT_KELUAR_ID = "15sHeKCXOjXDAFfHJtzKKZYA9OpYQb3R5"; // Folder Surat Keluar 2026
const FOLDER_SURAT_MASUK_ID = "11QCXz3fc9TCr993YIWIrH5JPwBr3my2W"; // Folder Surat Masuk 2026
const FOLDER_DRIVE_UTAMA = "Arsip Surat SMA YWKA";
const SPREADSHEET_ID = "1RzsLrm9_FOUUzDjyq60zyGBkrADROCtdrnRGvecST3k";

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
 * Helper: Dapatkan folder Surat Keluar 2026 secara presisi
 */
function getSuratKeluarFolder() {
  if (FOLDER_SURAT_KELUAR_ID) {
    try {
      const f = DriveApp.getFolderById(FOLDER_SURAT_KELUAR_ID);
      if (f) return f;
    } catch (e) {
      Logger.log("getFolderById FOLDER_SURAT_KELUAR_ID info: " + e.message);
    }
  }

  try {
    const parent = DriveApp.getFolderById(FOLDER_DRIVE_ID);
    if (parent) {
      if (parent.getName().indexOf("2026") !== -1) return parent;
      const subIter = parent.getFoldersByName("Surat Keluar 2026");
      if (subIter.hasNext()) return subIter.next();
      return parent;
    }
  } catch (e) { }

  const byName = DriveApp.getFoldersByName("Surat Keluar 2026");
  if (byName.hasNext()) return byName.next();

  return null;
}

/**
 * Helper: Dapatkan folder Surat Masuk 2026 secara presisi
 */
function getSuratMasukFolder() {
  if (FOLDER_SURAT_MASUK_ID) {
    try {
      const f = DriveApp.getFolderById(FOLDER_SURAT_MASUK_ID);
      if (f) return f;
    } catch (e) {
      Logger.log("getFolderById FOLDER_SURAT_MASUK_ID info: " + e.message);
    }
  }

  try {
    const parent = DriveApp.getFolderById(FOLDER_DRIVE_ID);
    if (parent) {
      const subIter = parent.getFoldersByName("Surat Masuk 2026");
      if (subIter.hasNext()) return subIter.next();
    }
  } catch (e) { }

  const byName = DriveApp.getFoldersByName("Surat Masuk 2026");
  if (byName.hasNext()) return byName.next();

  return null;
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
function sinkronkanBerkasDriveKeSpreadsheet() {
  const result = {
    status: "success",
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
  // 1. SINKRONISASI SURAT KELUAR 2026
  // -------------------------------------------------------------
  try {
    const fKeluar = getSuratKeluarFolder();
    const sheetKeluar = ss ? ss.getSheetByName(SHEET_SURAT_KELUAR) : null;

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
          Logger.log("💾 Kolom B dan Kolom N di Sheet " + SHEET_SURAT_KELUAR + " berhasil diperbarui!");
        }
      }
    }
  } catch (errKeluar) {
    Logger.log("⚠️ Kendala sinkronisasi Surat Keluar: " + errKeluar.toString());
  }

  // -------------------------------------------------------------
  // 2. SINKRONISASI SURAT MASUK 2026
  // -------------------------------------------------------------
  try {
    const fMasuk = getSuratMasukFolder();
    const sheetMasuk = ss ? ss.getSheetByName(SHEET_SURAT_MASUK) : null;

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
          Logger.log("💾 Kolom J di Sheet " + SHEET_SURAT_MASUK + " berhasil diperbarui!");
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
function bersihkanDuplikatDrive() {
  const result = {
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

  // 1. Bersihkan Folder Surat Keluar 2026
  const folderKeluarIter = mainFolder.getFoldersByName("Surat Keluar 2026");
  if (folderKeluarIter.hasNext()) {
    const fKeluar = folderKeluarIter.next();
    const sheetKeluar = ss ? ss.getSheetByName(SHEET_SURAT_KELUAR) : null;
    result.keluarDibersihkan = dedupFolder(fKeluar, result.detail, "Surat Keluar 2026", sheetKeluar, "keluar");
  }

  // 2. Bersihkan Folder Surat Masuk 2026
  const folderMasukIter = mainFolder.getFoldersByName("Surat Masuk 2026");
  if (folderMasukIter.hasNext()) {
    const fMasuk = folderMasukIter.next();
    const sheetMasuk = ss ? ss.getSheetByName(SHEET_SURAT_MASUK) : null;
    result.masukDibersihkan = dedupFolder(fMasuk, result.detail, "Surat Masuk 2026", sheetMasuk, "masuk");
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
function rapikanNomorAgendaKeluar() {
  const ss = getTargetSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
  if (!sheet) return "Sheet Surat Keluar tidak ditemukan!";

  const messages = [];

  // 1. Pindahkan surat keluar yang nyasar di bawah blok kosong (misal No. Agenda 691 di baris 730 -> baris 713)
  const relocateMsg = autoRelocateMisplacedSuratKeluar(sheet);
  if (relocateMsg) messages.push(relocateMsg);

  // 2. Pengaman urutan historis baris 635 s/d 642 hanya jika masih tertukar (baris 637 masih tertulis 617 ganda)
  const lastRow = sheet.getLastRow();
  if (lastRow >= 642) {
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
function autoRelocateMisplacedSuratKeluar(sheet) {
  if (!sheet) return "Sheet Surat Keluar tidak valid.";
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
  if (lastEmptyIdx < 500 || misplacedItems.length > 100) {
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

  // Bersihkan sisa baris kosong hasil appendRow lama di ekor (> Baris 729 & No. Urut > 750) agar kembali rapi ke 729 baris
  let extraTailDeleted = 0;
  let tailRow = sheet.getLastRow();
  while (tailRow > 729 && extraTailDeleted < 15) {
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

function perbaikiBarisSuratMasuk() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
  if (!sheet) {
    Logger.log("Sheet tidak ditemukan: " + SHEET_SURAT_MASUK);
    return "Sheet tidak ditemukan";
  }
  const hasil = autoRelocateMisplacedSuratMasuk(sheet);
  Logger.log(hasil);
  return hasil;
}

/**
 * Otomatis memindahkan baris surat masuk yang tersimpan di baris bawah (baris >= 302)
 * kembali ke baris slot template yang benar di atas (misal No. Urut 215 dipindahkan ke baris 214)
 * dan menghapus baris salah/liar di bawah.
 */
function autoRelocateMisplacedSuratMasuk(sheet) {
  if (!sheet) return "Sheet tidak valid";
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
    const rowAgenda = String(values[i][1]).trim();
    const rowPerihal = String(values[i][4]).trim();

    // Jika baris bawah ini terisi agenda atau perihal (surat yang salah tempat)
    if (rowAgenda || rowPerihal) {
      let moved = false;
      // 1. Cari baris template di atas (1..300 / baris 2..301) yang No. Urut-nya sama & masih kosong
      for (let j = 0; j < Math.min(300, values.length); j++) {
        const slotUrut = String(values[j][0]).trim();
        const slotAgenda = String(values[j][1]).trim();
        const slotPerihal = String(values[j][4]).trim();

        if (slotUrut && rowNoUrut && slotUrut === rowNoUrut && !slotAgenda && !slotPerihal) {
          const properRow = j + 2;
          const dataToMove = values[i].slice();

          sheet.getRange(properRow, 1, 1, dataToMove.length).setValues([dataToMove]);
          sheet.getRange(properRow, 3).setNumberFormat("@").setValue(dataToMove[2]);
          sheet.getRange(properRow, 4).setNumberFormat("@").setValue(dataToMove[3]);
          try {
            sheet.getRange(properRow, 1, 1, dataToMove.length).setBorder(true, true, true, true, true, true);
          } catch (e) { }

          values[j] = dataToMove;
          try {
            sheet.deleteRow(curRow);
          } catch (e) {
            sheet.getRange(curRow, 1, 1, 10).clearContent();
          }
          relocatedCount++;
          moved = true;
          break;
        }
      }

      // 2. Jika tidak ada No. Urut yang sama persis, cari slot kosong pertama di atas
      if (!moved) {
        for (let j = 0; j < Math.min(300, values.length); j++) {
          const slotUrut = String(values[j][0]).trim();
          const slotAgenda = String(values[j][1]).trim();
          const slotPerihal = String(values[j][4]).trim();

          if (!slotAgenda && !slotPerihal) {
            const properRow = j + 2;
            const dataToMove = values[i].slice();
            dataToMove[0] = slotUrut || dataToMove[0];

            sheet.getRange(properRow, 1, 1, dataToMove.length).setValues([dataToMove]);
            sheet.getRange(properRow, 3).setNumberFormat("@").setValue(dataToMove[2]);
            sheet.getRange(properRow, 4).setNumberFormat("@").setValue(dataToMove[3]);
            try {
              sheet.getRange(properRow, 1, 1, dataToMove.length).setBorder(true, true, true, true, true, true);
            } catch (e) { }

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
      }
    } else {
      // Hapus baris kosong di bawah baris 301
      try {
        sheet.deleteRow(curRow);
        deletedCount++;
      } catch (e) { }
    }
  }

  return "Selesai! Berhasil memindahkan " + relocatedCount + " surat ke slot template yang benar dan merapikan " + deletedCount + " baris kosong di bawah.";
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
  try {
    const action = (e && e.parameter && e.parameter.action) || "ping";
    const ss = getTargetSpreadsheet();

    if (action === "ping" || action === "repair_dates") {
      try {
        repairDateCells(ss.getSheetByName(SHEET_SURAT_MASUK));
      } catch (e) { }
      return createJsonResponse({
        status: "success",
        version: "3.11",
        message: "Koneksi Google Apps Script SMA YWKA v3.11 Aktif & Siap!",
        timestamp: new Date().toISOString(),
        spreadsheetName: ss.getName()
      });
    }

    if (action === "get_drive_folders" || action === "setup_folders") {
      const folders = setupDriveFolders();
      return createJsonResponse({
        status: "success",
        message: "Folder Google Drive Surat Keluar & Masuk siap!",
        folders: folders
      });
    }

    if (action === "sync_drive_files_to_sheet" || action === "sinkron_drive_ke_sheet" || action === "sync_drive") {
      const resSync = sinkronkanBerkasDriveKeSpreadsheet();
      return createJsonResponse(resSync);
    }

    if (action === "auto_fix_masuk" || action === "relocate_misplaced" || action === "perbaiki_baris_masuk") {
      const msg = perbaikiBarisSuratMasuk();
      return createJsonResponse({
        status: "success",
        message: msg
      });
    }

    if (action === "get_data") {
      const type = (e.parameter && e.parameter.type) || "keluar";
      const sheetName = type === "masuk" ? SHEET_SURAT_MASUK : SHEET_SURAT_KELUAR;
      const sheet = ss.getSheetByName(sheetName);

      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet tidak ditemukan: " + sheetName });
      }

      // Otomatis rapikan baris jika ada data surat di bawah template
      if (type === "masuk") {
        try {
          autoRelocateMisplacedSuratMasuk(sheet);
        } catch (e) { }
      } else {
        try {
          autoRelocateMisplacedSuratKeluar(sheet);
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

      return createJsonResponse({
        status: "success",
        sheet: sheetName,
        totalRows: rawValues.length,
        data: formattedRows
      });
    }

    if (action === "clean_drive_duplicates" || action === "bersihkan_duplikat_drive") {
      const resDedup = bersihkanDuplikatDrive();
      return createJsonResponse({
        status: "success",
        message: "Pembersihan berkas duplikat di Google Drive berhasil! " +
          resDedup.keluarDibersihkan + " berkas surat keluar dan " +
          resDedup.masukDibersihkan + " berkas surat masuk telah dibersihkan.",
        detail: resDedup
      });
    }

    if (action === "sync_drive_files_to_sheet" || action === "sinkron_drive_ke_sheet" || action === "sync_drive") {
      const resSync = sinkronkanBerkasDriveKeSpreadsheet();
      return createJsonResponse(resSync);
    }

    if (action === "rapikan_agenda_keluar" || action === "auto_fix_keluar" || action === "perbaiki_baris_keluar") {
      const msg = rapikanNomorAgendaKeluar();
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
  }
}

/**
 * Handle HTTP POST Request (Simpan, Edit, Hapus baris surat + Upload file ke Google Drive)
 */
function doPost(e) {
  try {
    let payload = {};
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else {
      payload = e.parameter || {};
    }

    const action = payload.action;
    const ss = getTargetSpreadsheet();

    // ==========================================
    // 0. PERBAIKI & RAPATKAN BARIS SURAT MASUK
    // ==========================================
    if (action === "auto_fix_masuk" || action === "relocate_misplaced" || action === "perbaiki_baris_masuk") {
      const msg = perbaikiBarisSuratMasuk();
      return createJsonResponse({
        status: "success",
        message: msg
      });
    }

    // ==========================================
    // 0.B. BERSIHKAN DUPLIKAT DI GOOGLE DRIVE (SURAT KELUAR & MASUK)
    // ==========================================
    if (action === "clean_drive_duplicates" || action === "bersihkan_duplikat_drive") {
      const resDedup = bersihkanDuplikatDrive();
      return createJsonResponse({
        status: "success",
        message: "Pembersihan berkas duplikat di Google Drive berhasil! " +
          resDedup.keluarDibersihkan + " berkas surat keluar dan " +
          resDedup.masukDibersihkan + " berkas surat masuk telah dibersihkan.",
        detail: resDedup
      });
    }

    if (action === "sync_drive_files_to_sheet" || action === "sinkron_drive_ke_sheet" || action === "sync_drive") {
      const resSync = sinkronkanBerkasDriveKeSpreadsheet();
      return createJsonResponse(resSync);
    }

    if (action === "rapikan_agenda_keluar" || action === "auto_fix_keluar" || action === "perbaiki_baris_keluar") {
      const msg = rapikanNomorAgendaKeluar();
      return createJsonResponse({
        status: "success",
        message: msg
      });
    }

    if (action === "get_drive_file_base64") {
      const fileIdOrUrl = (e.parameter && (e.parameter.file_id || e.parameter.drive_url)) || "";
      return createJsonResponse(getDriveFileBase64Payload(fileIdOrUrl));
    }

    // ==========================================
    // 1. SIMPAN SURAT KELUAR KE SPREADSHEET
    // ==========================================
    if (action === "create_surat_keluar") {
      const sheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_KELUAR + " tidak ditemukan!" });
      }

      // 0. Pastikan baris nyasar di bawah celah kosong template dirapikan terlebih dahulu (misal agenda 691 di baris 730 -> baris 713)
      try {
        autoRelocateMisplacedSuratKeluar(sheet);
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
          "Surat Keluar 2026",
          payload.old_drive_url || "",
          noAgendaStr
        );
      }

      const rawKode = payload.kode_klasifikasi || "421.3";
      const kodePrefix = rawKode.endsWith("/") ? rawKode : rawKode + "/";
      const tahunSuffix = payload.tahun ? "/" + payload.tahun.replace("/", "").trim() : "/2026";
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
          kodePrefix,
          noAgendaStr,
          "/SMA YWKA TU/ ",
          bulanRomawi,
          tahunSuffix,
          tglSurat,
          perihal,
          dari,
          kepada,
          petugas,
          keterangan,
          finalLampiran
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
          kodePrefix,
          noAgendaStr,
          "/SMA YWKA TU/ ",
          bulanRomawi,
          tahunSuffix,
          tglSurat,
          perihal,
          dari,
          kepada,
          petugas,
          keterangan,
          finalLampiran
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
        version: "3.11",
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
      const sheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_KELUAR + " tidak ditemukan!" });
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
        // TAHAP 1: Hapus link di Spreadsheet terlebih dahulu
        if (targetRowIndex > 0 && (existingLampiran || oldDriveUrl)) {
          sheet.getRange(targetRowIndex, 14).setValue("");
          sheet.getRange(targetRowIndex, 2).setValue(false);
          SpreadsheetApp.flush();
          Logger.log("✅ Tahap 1: Link drive lama di Surat Keluar agenda " + oldAgendaStr + " telah dikosongkan saat edit.");
        }

        // TAHAP 2 & 3: Hapus duplikat di Drive lalu unggah berkas baru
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
          "Surat Keluar 2026",
          oldDriveUrl,
          newAgendaStr,
          oldAgendaStr
        );
      } else if (payload.clear_drive_files === true || payload.clear_drive_files === "true") {
        // SKEMA BERSIH: Kosongkan link di Spreadsheet & buang berkas di Drive ke Sampah
        if (targetRowIndex > 0) {
          sheet.getRange(targetRowIndex, 14).setValue("");
          sheet.getRange(targetRowIndex, 2).setValue(false);
          SpreadsheetApp.flush();
        }
        const fileId = extractDriveFileId(oldDriveUrl);
        if (fileId) {
          try {
            const oldFile = DriveApp.getFileById(fileId);
            if (oldFile && !oldFile.isTrashed()) oldFile.setTrashed(true);
          } catch (eTrash) { }
        }
        existingLampiran = "";
      }

      if (targetRowIndex > 0) {
        const rawKode = payload.kode_klasifikasi || "421.3";
        const kodePrefix = rawKode.endsWith("/") ? rawKode : rawKode + "/";
        const tahunSuffix = payload.tahun ? "/" + payload.tahun.replace("/", "").trim() : "/2026";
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
          kodePrefix,
          newAgendaStr,
          "/SMA YWKA TU/ ",
          bulanRomawi,
          tahunSuffix,
          tglSurat,
          payload.perihal || "",
          payload.dari || "Syarif Hasanudin, S.Pd., Gr., M.M.",
          payload.kepada || "",
          payload.petugas || "",
          payload.keterangan || "",
          finalLampiran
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
      const sheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_KELUAR + " tidak ditemukan!" });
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
            allValues[targetIdx][2] = rawKode.endsWith("/") ? rawKode : rawKode + "/";
          }

          // Kolom F (Index 5): Bulan Romawi
          if (item.bulan_romawi) {
            allValues[targetIdx][5] = item.bulan_romawi;
          }

          // Kolom G (Index 6): Tahun
          if (item.tahun) {
            const thnStr = String(item.tahun).trim().replace("/", "");
            allValues[targetIdx][6] = "/" + thnStr;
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
            allValues[targetIdx][9] = item.dari;
          }

          // Kolom K (Index 10): Kepada
          if (item.kepada !== undefined && item.kepada !== null && item.kepada !== "" && item.kepada !== "keep") {
            allValues[targetIdx][10] = item.kepada;
          }

          // Kolom L (Index 11): Petugas
          if (item.petugas !== undefined && item.petugas !== null && item.petugas !== "" && item.petugas !== "keep") {
            allValues[targetIdx][11] = item.petugas;
          }

          // Kolom M (Index 12): Keterangan
          if (item.keterangan !== undefined && item.keterangan !== null && item.keterangan !== "keep") {
            allValues[targetIdx][12] = item.keterangan;
          }

          // Kolom B (Index 1) & Kolom N (Index 13): Berkas Drive (Skema Bersih: Hapus Link Spreadsheet Dulu -> Hapus File & Duplikat Drive)
          if (item.clear_drive_files === true || item.clear_drive_files === "true") {
            const currentDriveCell = String(allValues[targetIdx][13] || "").trim();
            const fileUrlToTrash = item.old_drive_url || currentDriveCell;

            // 1. Kosongkan link di Kolom N (14) & uncheck status di Kolom B (2)
            allValues[targetIdx][13] = "";
            allValues[targetIdx][1] = false;

            // 2. Buang berkas lama ke Sampah berdasarkan ID
            const fileId = extractDriveFileId(fileUrlToTrash);
            if (fileId) {
              try {
                const oldFile = DriveApp.getFileById(fileId);
                if (oldFile && !oldFile.isTrashed()) {
                  Logger.log("Batch edit: membuang berkas Drive ke Sampah (by ID): " + fileId);
                  oldFile.setTrashed(true);
                }
              } catch (eTrash) {
                Logger.log("Info trash batch drive file ID " + fileId + ": " + eTrash.toString());
              }
            }

            // 3. Bersihkan juga duplikat berkas di folder Surat Keluar berdasarkan nomor agenda
            try {
              if (FOLDER_SURAT_KELUAR_ID && targetAgenda && targetAgenda !== "-" && targetAgenda !== "0") {
                const targetFolderKeluar = DriveApp.getFolderById(FOLDER_SURAT_KELUAR_ID);
                if (targetFolderKeluar) {
                  const escapedAg = targetAgenda.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                  const agRegex = new RegExp("(?:^|[^0-9])(?:no\\.?\\s*|agenda\\s*)?" + escapedAg + "(?![0-9a-zA-Z])", "i");
                  const fIter = targetFolderKeluar.getFiles();
                  while (fIter.hasNext()) {
                    const f = fIter.next();
                    if (!f.isTrashed() && agRegex.test(f.getName())) {
                      Logger.log("Batch edit: membuang duplikat berkas Drive: " + f.getName());
                      f.setTrashed(true);
                    }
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
      const sheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_KELUAR + " tidak ditemukan!" });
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

      // ===================================================================
      // TAHAP 1: HAPUS DULU LINK DRIVE DI SPREADSHEET (SURAT KELUAR)
      // ===================================================================
      if (foundRow > 0 && (existingLampiran || oldDriveUrl)) {
        sheet.getRange(foundRow, 14).setValue(""); // Kosongkan tautan di Kolom N (14)
        sheet.getRange(foundRow, 2).setValue(false); // Uncheck checklist di Kolom B (2)
        SpreadsheetApp.flush();
        Logger.log("✅ Tahap 1: Link drive lama di Surat Keluar agenda " + noAgendaStr + " telah dikosongkan dari Spreadsheet.");
      }

      // ===================================================================
      // TAHAP 2 & 3: HAPUS DUPLIKAT DI DRIVE LALU UNGGAH BERKAS BARU
      // ===================================================================
      const rowPerihalKeluar = foundRow > 0 ? String(sheet.getRange(foundRow, 9).getValue() || "").trim() : (payload.perihal || "");
      const stdLampKeluarName = formatStandardDriveFileNameGas(noAgendaStr, rowPerihalKeluar, payload.fileName, payload.fileMime);
      const driveUrl = uploadFileToGoogleDrive(
        payload.fileBase64,
        stdLampKeluarName,
        payload.fileMime || "application/pdf",
        "Surat Keluar 2026",
        oldDriveUrl,
        noAgendaStr
      );

      if (!driveUrl) {
        return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas ke Google Drive!" });
      }

      // ===================================================================
      // TAHAP 4: SIMPAN TAUTAN BERKAS BARU KE SPREADSHEET
      // ===================================================================
      if (foundRow > 0) {
        sheet.getRange(foundRow, 2).setValue(true);
        sheet.getRange(foundRow, 14).setValue(driveUrl);
        SpreadsheetApp.flush();
        Logger.log("✅ Tahap 4: Tautan berkas Drive baru berhasil disimpan ke Spreadsheet Surat Keluar.");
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
      const sheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_KELUAR + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      if (!noAgendaStr) {
        return createJsonResponse({ status: "error", message: "Nomor agenda wajib disertakan!" });
      }

      const lastRow = sheet.getLastRow();
      let foundRow = -1;
      const rowIndex = parseInt(payload.row_index, 10);
      if (!isNaN(rowIndex) && rowIndex >= 4 && rowIndex <= lastRow) {
        foundRow = rowIndex;
      } else if (lastRow >= 4) {
        const agendaColValues = sheet.getRange(4, 4, lastRow - 3, 1).getValues();
        for (let i = 0; i < agendaColValues.length; i++) {
          if (String(agendaColValues[i][0]).trim() === noAgendaStr) {
            foundRow = i + 4;
            break;
          }
        }
      }

      if (foundRow > 0) {
        // Hapus file terlampir di Google Drive jika ada
        const oldLampiran = String(sheet.getRange(foundRow, 14).getValue()).trim();
        if (oldLampiran) {
          const oldId = extractDriveFileId(oldLampiran);
          if (oldId) {
            try {
              const oldFile = DriveApp.getFileById(oldId);
              if (oldFile && !oldFile.isTrashed()) oldFile.setTrashed(true);
            } catch (e) { }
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
    // 5. SIMPAN SURAT MASUK KE SPREADSHEET (MENGIKUTI FORMAT SURAT MASUK 2026)
    // ==========================================
    if (action === "create_surat_masuk") {
      const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_MASUK + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      const noUrutStr = String(payload.no_urut || "").trim();

      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        const stdMasukName = formatStandardDriveFileNameGas(noUrutStr || noAgendaStr, payload.perihal || "", payload.fileName, payload.fileMime);
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          stdMasukName,
          payload.fileMime || "application/pdf",
          "Surat Masuk 2026",
          payload.old_drive_url || "",
          noAgendaStr || noUrutStr
        );
      }

      const curLastRow = sheet.getLastRow();

      // Bersihkan baris salah yang ter-append di bawah baris 302 template (misal baris 301/303 yang ter-append ke paling bawah)
      if (curLastRow > 302) {
        for (let r = curLastRow; r > 302; r--) {
          const checkColA = String(sheet.getRange(r, 1).getValue()).trim();
          const checkColB = String(sheet.getRange(r, 2).getValue()).trim();
          // Jika baris di bawah 302 terisi data append yang salah (misal no urut di col B atau Col A kosong)
          if (!checkColA || checkColB === "210" || checkColB.includes("/")) {
            try {
              sheet.deleteRow(r);
            } catch (e) { }
          }
        }
      }

      // Format Tanggal: DIJAMIN selalu DD/MM/YYYY (menggunakan /)
      const tglSuratMasuk = formatToIndoDate(payload.tanggal_surat || "");
      const tglDiterimaMasuk = formatToIndoDate(payload.tanggal_diterima || "");

      let lampiranVal = payload.lampiran || "Surat Masuk";
      if (driveFileUrl) {
        lampiranVal = driveFileUrl;
      }

      // Kolom SURAT MASUK 2026:
      // Kolom A (1): NO. URUT (1 s/d 300)
      // Kolom B (2): NO. AGENDA
      // Kolom C (3): TGL SURAT
      // Kolom D (4): TGL SURAT MASUK
      // Kolom E (5): PRIHAL/ ISI RINGKASAN SURAT
      // Kolom F (6): DARI (Dropdown Pilihan Instansi)
      // Kolom G (7): KEPADA (SMA YWKA)
      // Kolom H (8): KODE KLASIFIKASI
      // Kolom I (9): KETERANGAN
      // Kolom J (10): Lampiran Fisik

      const reqNoUrut = payload.no_urut ? String(payload.no_urut).trim() : "";
      const reqNoAgenda = payload.no_agenda ? String(payload.no_agenda).trim() : "";
      const reqPerihal = payload.perihal ? String(payload.perihal).trim() : "";

      let targetRowIndex = -1;
      let finalNoUrut = reqNoUrut;

      // Ambil seluruh data dari baris 2 sampai baris 301 (area template resmi 1..300)
      const endRowScan = Math.max(sheet.getLastRow(), 301);
      const totalScan = Math.max(endRowScan - 1, 1);
      const rangeData = sheet.getRange(2, 1, totalScan, 5).getValues(); // Baris 2 adalah index 0

      // 1.A. Cegah duplikasi: Cek apakah no_agenda yang sama sudah ada di dalam area template (baris <= 301)
      if (reqNoAgenda && reqNoAgenda !== "-") {
        for (let i = 0; i < rangeData.length; i++) {
          const rowUrut = String(rangeData[i][0]).trim();
          const rowAgenda = String(rangeData[i][1]).trim();
          if (rowAgenda && rowAgenda.toLowerCase() === reqNoAgenda.toLowerCase()) {
            if (i + 2 <= 301) {
              targetRowIndex = i + 2;
              finalNoUrut = rowUrut || finalNoUrut;
              break;
            }
          }
        }
      }

      // 1.B. Cari baris template berdasarkan Nomor Urut yang diminta (misal No. Urut 218 -> cari baris dengan Col A = 218)
      // Prioritas UTAMA: Cocokkan No. Urut angka secara presisi
      if (targetRowIndex < 0 && reqNoUrut) {
        const reqNum = parseInt(reqNoUrut, 10);
        for (let i = 0; i < rangeData.length; i++) {
          const rowUrutStr = String(rangeData[i][0]).trim();
          const rowNum = parseInt(rowUrutStr, 10);

          if ((!isNaN(reqNum) && rowNum === reqNum) || rowUrutStr === reqNoUrut) {
            targetRowIndex = i + 2;
            finalNoUrut = rowUrutStr || reqNoUrut;
            break;
          }
        }
      }

      // 1.C. Jika belum ditemukan baris dengan No Urut tersebut, cari BARIS KOSONG PERTAMA di dalam template (baris <= 301)
      if (targetRowIndex < 0) {
        for (let i = 0; i < Math.min(300, rangeData.length); i++) {
          const rowUrut = String(rangeData[i][0]).trim();
          const rowAgenda = String(rangeData[i][1]).trim();
          const rowPerihal = String(rangeData[i][4]).trim();

          if (!rowAgenda && !rowPerihal) {
            targetRowIndex = i + 2;
            finalNoUrut = rowUrut || (finalNoUrut ? finalNoUrut : String(i + 1));
            break;
          }
        }
      }

      // 1.D. Pengaman Ketat: Pastikan targetRowIndex TIDAK PERNAH melebihi baris 301 jika masih ada slot kosong
      if (targetRowIndex < 0 || targetRowIndex > 301) {
        for (let i = 0; i < Math.min(300, rangeData.length); i++) {
          const rowUrut = String(rangeData[i][0]).trim();
          const rowAgenda = String(rangeData[i][1]).trim();
          const rowPerihal = String(rangeData[i][4]).trim();
          if (!rowAgenda && !rowPerihal) {
            targetRowIndex = i + 2;
            finalNoUrut = rowUrut || finalNoUrut || String(i + 1);
            break;
          }
        }
      }

      // 1.E. Fallback HANYA jika template 300 baris memang SUDAH BENAR-BENAR TERISI PENUH SELURUHNYA
      if (targetRowIndex < 0) {
        let lastFilledRow = 1;
        for (let i = rangeData.length - 1; i >= 0; i--) {
          const rowAgenda = String(rangeData[i][1]).trim();
          const rowPerihal = String(rangeData[i][4]).trim();
          if (rowAgenda || rowPerihal) {
            lastFilledRow = i + 2;
            break;
          }
        }
        targetRowIndex = Math.max(lastFilledRow + 1, 302);
        if (!finalNoUrut) {
          finalNoUrut = String(targetRowIndex - 1);
        }
      }

      const rowData = [
        finalNoUrut,
        reqNoAgenda,
        tglSuratMasuk,
        tglDiterimaMasuk,
        reqPerihal,
        payload.dari || "CABANG DINAS WIL.VII",
        payload.kepada || "SMA YWKA",
        payload.kode_klasifikasi || "",
        payload.keterangan || "",
        lampiranVal
      ];

      // Tulis tepat ke baris target yang seharusnya (BUKAN appendRow di paling bawah!)
      sheet.getRange(targetRowIndex, 1, 1, rowData.length).setValues([rowData]);
      var dObj1 = parseDateForSheet(payload.tanggal_surat || tglSuratMasuk);
      var dObj2 = parseDateForSheet(payload.tanggal_diterima || tglDiterimaMasuk);
      if (dObj1 instanceof Date) { sheet.getRange(targetRowIndex, 3).setValue(dObj1).setNumberFormat("dd/mm/yyyy"); }
      else if (tglSuratMasuk) { sheet.getRange(targetRowIndex, 3).setValue(tglSuratMasuk); }
      if (dObj2 instanceof Date) { sheet.getRange(targetRowIndex, 4).setValue(dObj2).setNumberFormat("dd/mm/yyyy"); }
      else if (tglDiterimaMasuk) { sheet.getRange(targetRowIndex, 4).setValue(tglDiterimaMasuk); }
      try { repairDateCells(sheet); } catch (e) { }
      try {
        sheet.getRange(targetRowIndex, 1, 1, rowData.length).setBorder(true, true, true, true, true, true);
      } catch (e) { }

      return createJsonResponse({
        status: "success",
        message: "Surat Masuk no. urut " + finalNoUrut + " berhasil disimpan ke baris yang tepat (" + targetRowIndex + ") di Spreadsheet & Drive!",
        no_urut: finalNoUrut,
        no_agenda: reqNoAgenda,
        target_row: targetRowIndex,
        drive_file_url: driveFileUrl
      });
    }

    // ==========================================
    // 6. EDIT / PERBARUI DATA SURAT MASUK
    // ==========================================
    if (action === "edit_surat_masuk") {
      const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_MASUK + " tidak ditemukan!" });
      }

      const oldAgendaStr = String(payload.old_no_agenda || payload.no_agenda || "").trim();
      const oldNoUrutStr = String(payload.old_no_urut || payload.no_urut || "").trim();
      const newAgendaStr = String(payload.no_agenda || oldAgendaStr).trim();
      const newNoUrutStr = String(payload.no_urut || oldNoUrutStr).trim();

      const scanLimit = Math.max(sheet.getLastRow(), 310);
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
        // TAHAP 1: Hapus link di Spreadsheet terlebih dahulu
        if (foundRow > 0 && (existingLampiran || oldDriveUrl)) {
          sheet.getRange(foundRow, 10).setValue("");
          SpreadsheetApp.flush();
          Logger.log("✅ Tahap 1: Link drive lama di Surat Masuk baris " + foundRow + " telah dikosongkan saat edit.");
        }

        // TAHAP 2 & 3: Hapus duplikat di Drive lalu unggah berkas baru
        const rowPerihalEditMasuk = payload.perihal || (foundRow > 0 ? String(sheet.getRange(foundRow, 5).getValue() || "").trim() : "");
        const stdEditMasukName = formatStandardDriveFileNameGas(newNoUrutStr || oldNoUrutStr || newAgendaStr || oldAgendaStr, rowPerihalEditMasuk, payload.fileName, payload.fileMime);
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          stdEditMasukName,
          payload.fileMime || "application/pdf",
          "Surat Masuk 2026",
          oldDriveUrl,
          newAgendaStr || oldAgendaStr || newNoUrutStr
        );
      }

      if (foundRow > 0) {
        const existingValues = sheet.getRange(foundRow, 1, 1, 10).getValues()[0];
        const existingLampiran = existingValues[9] || "Surat Masuk";
        const finalLampiran = driveFileUrl || existingLampiran;

        const tglSuratMasuk = formatToIndoDate(payload.tanggal_surat || "");
        const tglDiterimaMasuk = formatToIndoDate(payload.tanggal_diterima || "");

        const rowData = [
          newNoUrutStr || existingValues[0],
          newAgendaStr,
          tglSuratMasuk,
          tglDiterimaMasuk,
          payload.perihal || "",
          payload.dari || existingValues[5] || "CABANG DINAS WIL.VII",
          payload.kepada || "SMA YWKA",
          payload.kode_klasifikasi || "",
          payload.keterangan || "",
          finalLampiran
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
      const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_MASUK + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      const noUrutStr = String(payload.no_urut || "").trim();
      const rowIndex = payload.row_index ? parseInt(payload.row_index, 10) : -1;

      if (!payload.fileBase64 || !payload.fileName) {
        return createJsonResponse({ status: "error", message: "Berkas upload tidak ditemukan!" });
      }

      const lastRow = Math.max(sheet.getLastRow(), 302);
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

      const oldDriveUrl = payload.old_drive_url || existingLampiran;

      // ===================================================================
      // TAHAP 1: HAPUS DULU LINK DRIVE DI SPREADSHEET (SURAT MASUK)
      // ===================================================================
      if (foundRow > 0 && (existingLampiran || oldDriveUrl)) {
        sheet.getRange(foundRow, 10).setValue(""); // Kosongkan link di Kolom J (10)
        SpreadsheetApp.flush();
        Logger.log("✅ Tahap 1: Link drive lama di Surat Masuk baris " + foundRow + " telah dikosongkan dari Spreadsheet.");
      }

      // ===================================================================
      // TAHAP 2 & 3: HAPUS DUPLIKAT DI DRIVE LALU UNGGAH BERKAS BARU
      // ===================================================================
      const rowPerihalLampMasuk = foundRow > 0 ? String(sheet.getRange(foundRow, 5).getValue() || "").trim() : (payload.perihal || "");
      const stdLampMasukName = formatStandardDriveFileNameGas(noUrutStr || noAgendaStr, rowPerihalLampMasuk, payload.fileName, payload.fileMime);
      const driveUrl = uploadFileToGoogleDrive(
        payload.fileBase64,
        stdLampMasukName,
        payload.fileMime || "application/pdf",
        "Surat Masuk 2026",
        oldDriveUrl,
        noUrutStr ? ("No " + noUrutStr + (noAgendaStr && noAgendaStr !== "-" ? " - " + noAgendaStr : "")) : noAgendaStr
      );

      if (!driveUrl) {
        return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas ke Google Drive!" });
      }

      // ===================================================================
      // TAHAP 4: SIMPAN TAUTAN BERKAS BARU KE SPREADSHEET
      // ===================================================================
      if (foundRow > 0) {
        sheet.getRange(foundRow, 10).setValue(driveUrl);
        SpreadsheetApp.flush();
        Logger.log("✅ Tahap 4: Tautan berkas Drive baru berhasil disimpan ke Spreadsheet Surat Masuk.");
      }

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
      const targetSheetName = isMasuk ? SHEET_SURAT_MASUK : SHEET_SURAT_KELUAR;
      const sheet = ss.getSheetByName(targetSheetName);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + targetSheetName + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      const noUrutStr = String(payload.no_urut || "").trim();
      const rowIndex = payload.row_index ? parseInt(payload.row_index, 10) : -1;
      const lastRow = Math.max(sheet.getLastRow(), isMasuk ? 302 : 4);
      let foundRow = -1;
      let existingLampiran = "";

      if (isMasuk) {
        if (!isNaN(rowIndex) && rowIndex >= 2 && rowIndex <= lastRow) {
          foundRow = rowIndex;
        } else if (noUrutStr && lastRow >= 2) {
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

      // Hapus berkas lama & duplikat di Google Drive
      const fileUrlToTrash = payload.old_drive_url || existingLampiran;
      const fileId = extractDriveFileId(fileUrlToTrash);
      let trashedFromDrive = false;

      if (fileId) {
        try {
          const f = DriveApp.getFileById(fileId);
          if (f && !f.isTrashed()) {
            f.setTrashed(true);
            trashedFromDrive = true;
          }
        } catch (e) {
          Logger.log("Info trash drive file: " + e.toString());
        }
      }

      return createJsonResponse({
        status: "success",
        message: "Tautan di Spreadsheet berhasil dihapus dan berkas di Google Drive telah dibuang ke Sampah!",
        target_row: foundRow,
        trashed_from_drive: trashedFromDrive
      });
    }

    // ==========================================
    // 8. HAPUS DATA SURAT MASUK (CLEAR-ONLY TANPA MENGHAPUS BARIS TEMPLATE)
    // ==========================================
    if (action === "delete_surat_masuk") {
      const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_MASUK + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      const noUrutStr = String(payload.no_urut || "").trim();
      const lastRow = sheet.getLastRow();
      const clearedRows = [];

      // Cari baris target berdasarkan row_index, no_urut, atau no_agenda
      let targetRow = -1;
      const rowIndex = parseInt(payload.row_index, 10);
      if (!isNaN(rowIndex) && rowIndex >= 2 && rowIndex <= lastRow) {
        targetRow = rowIndex;
      } else if (lastRow >= 2) {
        const totalScan = lastRow - 1;
        const vals = sheet.getRange(2, 1, totalScan, 2).getValues();
        for (let i = 0; i < totalScan; i++) {
          const rowUrut = String(vals[i][0]).trim();
          const rowAgenda = String(vals[i][1]).trim();
          if ((noUrutStr && rowUrut === noUrutStr) || (noAgendaStr && rowAgenda.toLowerCase() === noAgendaStr.toLowerCase())) {
            targetRow = i + 2;
            break;
          }
        }
      }

      if (targetRow > 0) {
        // Hapus file di Google Drive jika ada
        const oldLampiran = String(sheet.getRange(targetRow, 10).getValue()).trim();
        if (oldLampiran) {
          const oldId = extractDriveFileId(oldLampiran);
          if (oldId) {
            try {
              const oldFile = DriveApp.getFileById(oldId);
              if (oldFile && !oldFile.isTrashed()) oldFile.setTrashed(true);
            } catch (e) { }
          }
        }

        // HANYA HAPUS ISINYA (Clear-Only) tanpa menghapus baris fisik template
        sheet.getRange(targetRow, 2, 1, 9).setValues([["", "", "", "", "CABANG DINAS WIL.VII", "SMA YWKA", "", "", "Surat Masuk"]]);
        clearedRows.push(targetRow);
      }

      return createJsonResponse({
        status: "success",
        message: "Data surat masuk berhasil dibersihkan dari Spreadsheet tanpa merusak baris atau nomor urut!",
        no_agenda: noAgendaStr,
        cleared_rows: clearedRows
      });
    }

    // ==========================================

    if (action === "clean_duplicates" || action === "clean_duplicate_surat_masuk") {
      const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_MASUK + " tidak ditemukan!" });
      }

      // 1. Relokasi otomatis jika ada baris surat di bawah template ke slot yang benar di atas
      autoRelocateMisplacedSuratMasuk(sheet);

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

        // Hapus juga baris apapun di bawah 302 yang salah ter-append ke paling bawah
        if (sheet.getLastRow() > 302) {
          for (var ex = sheet.getLastRow(); ex > 302; ex--) {
            try {
              sheet.deleteRow(ex);
              removedCount++;
            } catch (e) { }
          }
        }
      }

      return createJsonResponse({
        status: "success",
        message: "Deduplikasi selesai! Berhasil membersihkan " + removedCount + " baris ganda di Spreadsheet.",
        removed_count: removedCount
      });
    }

    // ==========================================
    // 7. UNDUH BERKAS GOOGLE DRIVE SEBAGAI BASE64 (UNTUK BATCH DOWNLOAD ZIP)
    // ==========================================
    if (action === "get_drive_file_base64") {
      const fileIdOrUrl = payload.file_id || payload.drive_url || "";
      return createJsonResponse(getDriveFileBase64Payload(fileIdOrUrl));
    }

    return createJsonResponse({ status: "error", message: "Aksi tidak dikenali: " + action });
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Fungsi: Membuat/Menyiapkan Folder Google Drive Khusus Surat Keluar & Surat Masuk
 * (Bisa dijalankan langsung di Apps Script editor via tombol Run)
 */
function setupDriveFolders() {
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

  // Folder Surat Keluar 2026
  let folderKeluar;
  const iterKeluar = mainFolder.getFoldersByName("Surat Keluar 2026");
  if (iterKeluar.hasNext()) {
    folderKeluar = iterKeluar.next();
  } else {
    folderKeluar = mainFolder.createFolder("Surat Keluar 2026");
  }
  try {
    folderKeluar.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    Logger.log("Info: Folder Surat Keluar 2026 mewarisi hak akses folder induk.");
  }

  // Folder Surat Masuk 2026
  let folderMasuk;
  const iterMasuk = mainFolder.getFoldersByName("Surat Masuk 2026");
  if (iterMasuk.hasNext()) {
    folderMasuk = iterMasuk.next();
  } else {
    folderMasuk = mainFolder.createFolder("Surat Masuk 2026");
  }
  try {
    folderMasuk.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    Logger.log("Info: Folder Surat Masuk 2026 mewarisi hak akses folder induk.");
  }

  Logger.log("=================================================");
  Logger.log("? FOLDER GOOGLE DRIVE BERHASIL DISIAPKAN!");
  Logger.log("?? Folder Surat Keluar 2026 : " + folderKeluar.getUrl());
  Logger.log("?? Folder Surat Masuk 2026  : " + folderMasuk.getUrl());
  Logger.log("=================================================");

  return {
    mainFolderUrl: mainFolder.getUrl(),
    suratKeluarUrl: folderKeluar.getUrl(),
    suratMasukUrl: folderMasuk.getUrl()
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
function uploadFileToGoogleDrive(base64Data, fileName, mimeType, subfolderName, oldFileUrl, agendaNumber, oldAgendaNumber) {
  try {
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

    let targetFolder = mainFolder;
    if (subfolderName) {
      const subIter = mainFolder.getFoldersByName(subfolderName);
      if (subIter.hasNext()) {
        targetFolder = subIter.next();
      } else {
        targetFolder = mainFolder.createFolder(subfolderName);
      }
    }

    const decodedBytes = Utilities.base64Decode(base64Data);
    const blob = Utilities.newBlob(decodedBytes, mimeType, fileName);

    const oldId = extractDriveFileId(oldFileUrl);

    // ==============================================================
    // SKEMA BERSIH: HAPUS FILE LAMA & SELURUH DUPLIKAT DI DRIVE, LALU BUAT BARU
    // ==============================================================
    // 1. Pindahkan berkas lama ke Sampah berdasarkan oldFileId
    if (oldId) {
      try {
        const oldFile = DriveApp.getFileById(oldId);
        if (oldFile && !oldFile.isTrashed()) {
          Logger.log("??? Menimpa: membuang berkas lama ke Sampah (by ID): " + oldFile.getName() + " (" + oldId + ")");
          oldFile.setTrashed(true);
        }
      } catch (e) {
        Logger.log("Info: Berkas lama ID " + oldId + " tidak ditemukan atau sudah dibuang: " + e.toString());
      }
    }

    // 2. Bersihkan file di folder yang memiliki nama sama persis (case-insensitive) atau nomor agenda sama
    const normNewName = (fileName || "").trim().toLowerCase();
    const agendasToMatch = [];
    if (agendaNumber) agendasToMatch.push(String(agendaNumber).trim());
    if (oldAgendaNumber && String(oldAgendaNumber).trim() !== String(agendaNumber).trim()) {
      agendasToMatch.push(String(oldAgendaNumber).trim());
    }

    const allFiles = targetFolder.getFiles();
    while (allFiles.hasNext()) {
      const f = allFiles.next();
      if (f.isTrashed()) continue;
      const fName = f.getName().trim();
      const fNameLower = fName.toLowerCase();

      let shouldTrash = false;
      // Nama sama persis (case-insensitive)
      if (normNewName && fNameLower === normNewName) {
        shouldTrash = true;
      }

      // Cocok dengan nomor agenda (misal No. 617, 619, dsb)
      if (!shouldTrash && agendasToMatch.length > 0) {
        for (let a = 0; a < agendasToMatch.length; a++) {
          const ag = agendasToMatch[a];
          if (!ag || ag === "-" || ag === "0") continue;
          const escapedAg = ag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const agRegex = new RegExp("(?:^|[^0-9])(?:no\\.?\\s*|agenda\\s*)?" + escapedAg + "(?![0-9a-zA-Z])", "i");
          if (agRegex.test(fName)) {
            shouldTrash = true;
            break;
          }
        }
      }

      if (shouldTrash) {
        try {
          Logger.log("??? Menimpa berkas lama di Drive: " + fName + " (" + f.getId() + ")");
          f.setTrashed(true);
        } catch (e) {
          Logger.log("Gagal membuang berkas lama " + fName + ": " + e.toString());
        }
      }
    }

    // 3. Buat berkas baru pengganti di targetFolder
    const driveFile = targetFolder.createFile(blob);
    try {
      driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) { }

    Logger.log("? Berkas baru berhasil disimpan menggantikan versi lama: " + driveFile.getName());
    return driveFile.getUrl();
  } catch (err) {
    Logger.log("Gagal replace berkas ke Google Drive: " + err.toString());
    return "";
  }
}
