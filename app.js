/**
 * ===================================================================
 * APLIKASI AGENDA SURAT SMA YWKA BANDUNG
 * app.js - Controller, Drive Upload, 12 Kode Surat & No. Agenda
 * ===================================================================
 */

// Pembersihan Cache Versi Baru Otomatis (Mencegah Stale Corrupted LocalStorage)
(function () {
  try {
    const CURRENT_VERSION = "3.38";
    const savedVersion = localStorage.getItem("sias_app_version");
    if (savedVersion !== CURRENT_VERSION) {
      localStorage.removeItem("cache_surat_masuk_2026");
      localStorage.removeItem("cache_surat_keluar_2026");
      localStorage.removeItem("cache_surat_masuk_2027");
      localStorage.removeItem("cache_surat_keluar_2027");
      localStorage.setItem("sias_app_version", CURRENT_VERSION);
    }
  } catch (e) { }
})();

// Konfigurasi Spreadsheet SMA YWKA (Multi-Tahun 2026 & 2027)
const SPREADSHEET_ID = "1RzsLrm9_FOUUzDjyq60zyGBkrADROCtdrnRGvecST3k";
const GID_SURAT_KELUAR = "381566345";
const GID_SURAT_MASUK = "1925080880";

const YEAR_DEFAULTS = {
  "2026": {
    gidKeluar: "381566345",
    gidMasuk: "1925080880",
    sheetKeluar: "SURAT KELUAR 2026",
    sheetMasuk: "SURAT MASUK 2026",
    driveKeluarUrl: "https://drive.google.com/drive/folders/15sHeKCXOjXDAFfHJtzKKZYA9OpYQb3R5",
    driveMasukUrl: "https://drive.google.com/drive/folders/11QCXz3fc9TCr993YIWIrH5JPwBr3my2W"
  },
  "2027": {
    gidKeluar: "400844090",
    gidMasuk: "941509641",
    sheetKeluar: "SURAT KELUAR 2027",
    sheetMasuk: "SURAT MASUK 2027",
    driveKeluarUrl: "https://drive.google.com/drive/folders/16WaXub3F8WiYWhCVqlbcLYObDUUak9iF",
    driveMasukUrl: "https://drive.google.com/drive/folders/1u7PN6C51yItomGT8fEF3oj-J1AMLQlHp"
  }
};

function getAutoYearByDate() {
  return new Date().getFullYear() >= 2027 ? "2027" : "2026";
}

function resolveInitialActiveYear() {
  const autoYear = getAutoYearByDate();
  try {
    const lastAuto = localStorage.getItem("sias_last_auto_year");
    if (lastAuto !== autoYear) {
      // Otomatis pindah ke tahun kalender baru (misal 1 Januari 2027) tanpa perlu clear cache manual
      localStorage.removeItem("sias_selected_year");
      localStorage.setItem("sias_last_auto_year", autoYear);
      return autoYear;
    }
    const manual = localStorage.getItem("sias_selected_year");
    if (manual === "2026" || manual === "2027") return manual;
  } catch (e) { }
  return autoYear;
}

function getYearMeta(year) {
  const yr = (year === "2027") ? "2027" : "2026";
  const base = YEAR_DEFAULTS[yr];
  try {
    const saved = JSON.parse(localStorage.getItem(`sias_year_meta_${yr}`) || "{}");
    return {
      gidKeluar: saved.gidKeluar || base.gidKeluar,
      gidMasuk: saved.gidMasuk || base.gidMasuk,
      sheetKeluar: saved.sheetKeluar || base.sheetKeluar,
      sheetMasuk: saved.sheetMasuk || base.sheetMasuk,
      driveKeluarUrl: saved.driveKeluarUrl || base.driveKeluarUrl,
      driveMasukUrl: saved.driveMasukUrl || base.driveMasukUrl
    };
  } catch (e) {
    return { ...base };
  }
}

function saveYearMeta(year, patch) {
  const yr = (year === "2027") ? "2027" : "2026";
  const current = getYearMeta(yr);
  const merged = { ...current, ...patch };
  safeLocalStorageSet(`sias_year_meta_${yr}`, JSON.stringify(merged));
  return merged;
}

function getCacheKey(type, year = state?.activeYear || "2026") {
  const yr = (year === "2027") ? "2027" : "2026";
  return type === "masuk" ? `cache_surat_masuk_${yr}` : `cache_surat_keluar_${yr}`;
}

function getUnsyncedKey(type, year = state?.activeYear || "2026") {
  const yr = (year === "2027") ? "2027" : "2026";
  if (yr === "2026") {
    return type === "masuk" ? "unsynced_surat_masuk" : "unsynced_surat_keluar";
  }
  return type === "masuk" ? `unsynced_surat_masuk_${yr}` : `unsynced_surat_keluar_${yr}`;
}

// URL Endpoint Google Sheets Default (2026 fallback)
const URL_GVIZ_KELUAR = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&gid=${GID_SURAT_KELUAR}`;
const URL_GVIZ_MASUK = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&gid=${GID_SURAT_MASUK}`;
const URL_EXPORT_KELUAR = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${GID_SURAT_KELUAR}`;
const URL_EXPORT_MASUK = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${GID_SURAT_MASUK}`;

// URL Default Web App Google Apps Script SMA YWKA (Bawaan Otomatis untuk Semua Komputer / Demo Vercel)
// Masukkan URL Web App Apps Script di sini agar siapapun yang membuka di komputer lain langsung terhubung otomatis!
const DEFAULT_APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxCUFM2sloMXHsvCqdil17RXugR9WOcRZFiXSHEnjIHCWajRXnVQTPtAWTmvm4BvBazyQ/exec";
const REQUIRED_APPS_SCRIPT_MINOR = 3.8; // Versi minimum Apps Script agar penempatan baris 691+ presisi (v3.8 / v3.9)

// Konfigurasi Notifikasi Laporan Bukti Kerja WhatsApp
const DEFAULT_WA_PHONE = "62895328047492"; // Nomor Pribadi Admin Fierza (+62895328047492 / 0895328047492)
const DEFAULT_WA_PETUGAS = "Fierza Luthfi Avjadistia, S.Tr.Kom. (Admin TAS YWKA)";

const INITIAL_ACTIVE_YEAR = resolveInitialActiveYear();
const INITIAL_YEAR_META = getYearMeta(INITIAL_ACTIVE_YEAR);

// State Global Aplikasi
let state = {
  activeYear: INITIAL_ACTIVE_YEAR,
  suratKeluar: [],
  suratMasuk: [],
  filteredKeluar: [],
  filteredMasuk: [],
  pagination: {
    keluarPage: 1,
    keluarPerPage: 15,
    masukPage: 1,
    masukPerPage: 15
  },
  appsScriptUrl: localStorage.getItem("sma_ywka_apps_script_url") || DEFAULT_APPS_SCRIPT_URL,
  driveKeluarUrl: INITIAL_YEAR_META.driveKeluarUrl,
  driveMasukUrl: INITIAL_YEAR_META.driveMasukUrl,
  waPhone: localStorage.getItem("settings_wa_phone") || DEFAULT_WA_PHONE,
  waPetugas: localStorage.getItem("settings_wa_petugas") || DEFAULT_WA_PETUGAS,
  lastFilledAgendaNumber: INITIAL_ACTIVE_YEAR === "2027" ? "0" : "620",
  nextKeluarAgenda: INITIAL_ACTIVE_YEAR === "2027" ? "001" : "621",
  isSyncing: false,
  isPendingSyncing: false,
  appsScriptVersion: null,
  appsScriptOutdated: false,
  selectedCategory: "all",
  stagedFileKeluar: null,
  stagedFileMasuk: null,
  pendingKeluarData: null,
  pendingMasukData: null,
  selectedKeluarIds: new Set(),
  selectedMasukIds: new Set(),
  batchPrintItems: [],
  batchPrintType: "keluar",
  batchPrintMode: "disposisi",
  batchKeluarItems: [],
  batchEditKeluarItems: [],
  batchMasukItems: [],
  batchMasukMode: "new",
  importDriveItems: [],
  importDriveMeta: null,
  masukEmptySheetUruts: [],
  masukSheetUrutMap: {}
};
window.state = state;

/**
 * Helper aman menulis ke localStorage agar QuotaExceededError tidak memutus alur simpan/UI
 */
function safeLocalStorageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    console.warn("Gagal menyimpan cache lokal (" + key + "):", err);
    return false;
  }
}

/**
 * Helper validasi ukuran berkas upload (batas aman Apps Script 20 MB)
 */
const MAX_UPLOAD_FILE_BYTES = 20 * 1024 * 1024;
function validateUploadFileSize(file) {
  if (!file) return true;
  if (file.size > MAX_UPLOAD_FILE_BYTES) {
    showToast(`Ukuran berkas "${file.name}" melebihi batas maksimal 20 MB!`, "warning");
    return false;
  }
  return true;
}

/**
 * Helper pindah tab navigasi secara terprogram
 */
function switchTab(tabId) {
  const navBtn = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
  if (navBtn) {
    navBtn.click();
    return;
  }
  document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
  const targetPane = document.getElementById(tabId);
  if (targetPane) targetPane.classList.add("active");
}

// Bulan Romawi Converter
const ROMAN_MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

/**
 * Helper: Ambil Bulan Romawi (I s/d XII) dari nomor bulan (1-12) atau objek Date
 */
function getRomanMonth(val) {
  if (!val) return "X";
  if (val instanceof Date) {
    return ROMAN_MONTHS[val.getMonth()] || "X";
  }
  const m = parseInt(val, 10);
  if (m >= 1 && m <= 12) {
    return ROMAN_MONTHS[m - 1];
  }
  return "X";
}

/**
 * Helper: Ekstrak nomor bulan (1 s/d 12) dari string tanggal (DD/MM/YYYY, YYYY-MM-DD, dsb.)
 * Mencegah kesalahan matching di mana hari (DD) dianggap sebagai bulan.
 */
function extractMonthFromDateString(dateStr) {
  if (!dateStr || dateStr === "-" || dateStr === "null" || dateStr === "undefined") return null;
  const s = String(dateStr).trim().replace(/^'+/, "");
  if (!s) return null;

  // 1. Format ISO: YYYY-MM-DD atau YYYY/MM/DD
  const matchIso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (matchIso) {
    const m = parseInt(matchIso[2], 10);
    if (m >= 1 && m <= 12) return m;
  }

  // 2. Format DD/MM/YYYY atau DD-MM-YYYY (standar Indonesia)
  const matchDmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchDmy) {
    const p1 = parseInt(matchDmy[1], 10);
    const p2 = parseInt(matchDmy[2], 10);
    // Jika part2 > 12 dan part1 <= 12, maka formatnya US MM/DD/YYYY (part1 adalah bulan)
    if (p2 > 12 && p1 >= 1 && p1 <= 12) {
      return p1;
    }
    // Standar Indonesia DD/MM/YYYY: part2 adalah bulan (1 s/d 12)
    if (p2 >= 1 && p2 <= 12) {
      return p2;
    }
    if (p1 >= 1 && p1 <= 12) {
      return p1;
    }
  }

  // 3. Fallback jika string dapat di-parse oleh Date()
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    return dt.getMonth() + 1;
  }

  return null;
}

/**
 * Helper: Ambil nomor bulan (1 s/d 12) dari sebuah item Surat Keluar atau Surat Masuk
 * Menyelaraskan Bulan Romawi resmi (kolom F Surat Keluar) dan Tanggal Surat secara akurat.
 */
function getItemMonth(item) {
  if (!item) return null;

  // 1. Cek Bulan Romawi resmi jika valid (Surat Keluar)
  const romanStr = (item.bulanRomawi || "").trim().toUpperCase();
  const romanIdx = ROMAN_MONTHS.indexOf(romanStr);
  const romanMonth = romanIdx !== -1 ? (romanIdx + 1) : null;

  // 2. Cek Tanggal: Untuk Surat Masuk prioritaskan Tanggal Diterima (tglMasuk) sebelum Tanggal Surat (tglSurat)
  const tglMasukVal = (item.tglMasuk && String(item.tglMasuk).trim() !== "-") ? String(item.tglMasuk).trim() : "";
  const tglSuratVal = (item.tglSurat && String(item.tglSurat).trim() !== "-") ? String(item.tglSurat).trim() : "";
  const dateStr = item.tanggal || tglMasukVal || tglSuratVal || "";
  const dateMonth = extractMonthFromDateString(dateStr);

  // Jika keduanya ada dan selaras
  if (romanMonth !== null && dateMonth !== null && romanMonth === dateMonth) {
    return romanMonth;
  }

  // Jika ada bulan romawi dan tanggal, selesaikan kemungkinan format MM/DD/YYYY
  if (romanMonth !== null && dateStr) {
    const mDmy = String(dateStr).trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (mDmy) {
      const p1 = parseInt(mDmy[1], 10);
      const p2 = parseInt(mDmy[2], 10);
      if (p1 === romanMonth || p2 === romanMonth) {
        return romanMonth;
      }
    }
    // Surat keluar resmi: utamakan bulan romawi nomor agenda
    return romanMonth;
  }

  // Jika tidak ada bulan romawi, gunakan tanggal yang ter-parse
  if (dateMonth !== null) {
    return dateMonth;
  }

  // Fallback: coba ekstrak dari nomorLengkap jika mengandung bulan romawi (misal: /X/2026)
  if (item.nomorLengkap) {
    const mRom = String(item.nomorLengkap).match(/\/([IVXLCDM]+)\/(?:20\d\d|\d{4})/i);
    if (mRom) {
      const rIdx = ROMAN_MONTHS.indexOf(mRom[1].toUpperCase());
      if (rIdx !== -1) return rIdx + 1;
    }
  }

  return romanMonth;
}

/**
 * Helper: Parse Tanggal secara fleksibel tanpa bias timezone UTC
 */
function parseDateParts(val) {
  if (!val) {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      romanMonth: ROMAN_MONTHS[now.getMonth()] || "X",
      dateObj: now
    };
  }

  const str = String(val).trim().replace(/^'+/, "");

  // 1. Cek format YYYY-MM-DD atau YYYY/MM/DD
  const matchIso = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (matchIso) {
    const year = parseInt(matchIso[1], 10);
    const month = parseInt(matchIso[2], 10);
    const day = parseInt(matchIso[3], 10);
    const romanMonth = (month >= 1 && month <= 12) ? ROMAN_MONTHS[month - 1] : "X";
    return {
      year,
      month,
      day,
      romanMonth,
      dateObj: new Date(year, month - 1, day)
    };
  }

  // 2. Cek format DD/MM/YYYY atau DD-MM-YYYY
  const matchDmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchDmy) {
    let part1 = parseInt(matchDmy[1], 10);
    let part2 = parseInt(matchDmy[2], 10);
    const year = parseInt(matchDmy[3], 10);
    let day = part1;
    let month = part2;
    if (part2 > 12 && part1 <= 12) {
      month = part1;
      day = part2;
    }
    const romanMonth = (month >= 1 && month <= 12) ? ROMAN_MONTHS[month - 1] : "X";
    return {
      year,
      month,
      day,
      romanMonth,
      dateObj: new Date(year, month - 1, day)
    };
  }

  const dt = new Date(str);
  if (!isNaN(dt.getTime())) {
    const year = dt.getFullYear();
    const month = dt.getMonth() + 1;
    const day = dt.getDate();
    const romanMonth = ROMAN_MONTHS[dt.getMonth()] || "X";
    return {
      year,
      month,
      day,
      romanMonth,
      dateObj: dt
    };
  }

  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
    romanMonth: ROMAN_MONTHS[now.getMonth()] || "X",
    dateObj: now
  };
}

/**
 * Helper: Format Tanggal Indonesia (DD/MM/YYYY)
 * Mengubah 2026-10-26, 2026/10/26, ISO strings, maupun format tanggal lainnya menjadi 26/10/2026
 */
function formatDateIndo(dateStr) {
  if (!dateStr) return "-";
  dateStr = String(dateStr).trim().replace(/^'+/, "");
  if (!dateStr || dateStr === "-" || dateStr === "null" || dateStr === "undefined") return "-";

  // 1. Cek format DD-MM-YYYY atau DD/MM/YYYY (atau MM/DD/YYYY dari spreadsheet US)
  const matchDmy = dateStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchDmy) {
    const part1 = parseInt(matchDmy[1], 10);
    const part2 = parseInt(matchDmy[2], 10);
    const year = matchDmy[3];
    if (part2 > 12 && part1 <= 12) {
      // US format MM/DD/YYYY dari spreadsheet -> ubah ke DD/MM/YYYY
      const d = String(part2).padStart(2, "0");
      const m = String(part1).padStart(2, "0");
      return `${d}/${m}/${year}`;
    }
    const d = String(part1).padStart(2, "0");
    const m = String(part2).padStart(2, "0");
    return `${d}/${m}/${year}`;
  }

  // 2. Cek format ISO YYYY-MM-DD atau YYYY/MM/DD
  const matchIso = dateStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (matchIso) {
    const y = matchIso[1];
    const m = String(matchIso[2]).padStart(2, "0");
    const d = String(matchIso[3]).padStart(2, "0");
    return `${d}/${m}/${y}`;
  }

  // 3. Fallback Date.parse
  const parsed = Date.parse(dateStr);
  if (!isNaN(parsed)) {
    const dt = new Date(parsed);
    const d = String(dt.getDate()).padStart(2, "0");
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const y = dt.getFullYear();
    return `${d}/${m}/${y}`;
  }

  return dateStr;
}

/**
 * Helper: Mengubah tanggal (DD/MM/YYYY atau lainnya) menjadi format input HTML (YYYY-MM-DD)
 */
function formatDateToInput(dateStr) {
  if (!dateStr || dateStr === "-") return "";
  dateStr = String(dateStr).trim().replace(/^'+/, "");

  const matchIso = dateStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (matchIso) {
    const y = matchIso[1];
    const m = String(matchIso[2]).padStart(2, "0");
    const d = String(matchIso[3]).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const matchDmy = dateStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (matchDmy) {
    const part1 = parseInt(matchDmy[1], 10);
    const part2 = parseInt(matchDmy[2], 10);
    const year = matchDmy[3];
    let d = part1;
    let m = part2;
    if (part2 > 12 && part1 <= 12) {
      d = part2;
      m = part1;
    }
    return `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  const parsed = Date.parse(dateStr);
  if (!isNaN(parsed)) {
    const dt = new Date(parsed);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return "";
}

// Koleksi Template Surat Lengkap Berdasarkan Arsip Google Drive SMA YWKA
const REAL_DRIVE_TEMPLATES = [
  // 1. KODE 421.3 - SURAT UMUM
  {
    id: "tpl-umum-mengajar",
    cat: "421.3",
    nama: "Keterangan Aktif Mengajar Guru",
    kode: "421.3",
    perihal: "Surat Keterangan Aktif Mengajar Guru Mata Pelajaran",
    kepada: "Yang Berkepentingan",
    petugas: "BU MIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Surat Keterangan"
  },
  {
    id: "tpl-umum-ijazah",
    cat: "421.3",
    nama: "Surat Pengganti Ijazah / Ralat",
    kode: "421.3",
    perihal: "Surat Keterangan Pengganti Ijazah Rusak / Hilang an. [Nama Siswa]",
    kepada: "Dinas KCD VII",
    petugas: "BU MIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Pengganti Ijazah"
  },
  {
    id: "tpl-umum-aktif-siswa",
    cat: "421.3",
    nama: "Keterangan Siswa Aktif",
    kode: "421.3",
    perihal: "Surat Keterangan Siswa Aktif Bersekolah di SMA YWKA a.n [Nama Siswa] [Kelas]",
    kepada: "Yang Berkepentingan",
    petugas: "BU MIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Siswa Aktif"
  },
  {
    id: "tpl-umum-undangan-rapat",
    cat: "421.3",
    nama: "Undangan Rapat Dinas / Walas",
    kode: "421.3",
    perihal: "Surat Undangan Rapat Dinas Persiapan Pembelajaran dan Koordinasi Guru",
    kepada: "Bapak/Ibu Guru & Karyawan",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Undangan Rapat"
  },
  {
    id: "tpl-umum-kelakuan-baik",
    cat: "421.3",
    nama: "Surat Kelakuan Baik",
    kode: "421.3",
    perihal: "Surat Keterangan Kelakuan Baik Siswa a.n [Nama Siswa] [Kelas]",
    kepada: "Yang Membutuhkan",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Kelakuan Baik"
  },
  {
    id: "tpl-umum-dks-yayasan",
    cat: "421.3",
    nama: "Permohonan Pencairan DKS ke Yayasan",
    kode: "421.3",
    perihal: "Surat Permohonan Pencairan Dana DKS ke Yayasan Wanita Kereta Api",
    kepada: "Ketua Pengurus Yayasan Wanita Kereta Api",
    petugas: "BUNDA MELI",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Pencairan Dana"
  },
  {
    id: "tpl-umum-gaji-berkala",
    cat: "421.3",
    nama: "Usulan Kenaikan Gaji Berkala",
    kode: "421.3",
    perihal: "Surat Usulan Kenaikan Gaji Berkala Tenaga Pendidik / Tendik a.n [Nama Guru]",
    kepada: "Direktur Pendidikan Yayasan Wanita Kereta Api",
    petugas: "BUNDA WILDA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Kepegawaian"
  },

  // 2. KODE 421.6 - SURAT PELEPASAN / WISUDA
  {
    id: "tpl-wisuda-undangan",
    cat: "421.6",
    nama: "Undangan Pelepasan / Wisuda Siswa",
    kode: "421.6",
    perihal: "Surat Undangan Pelepasan dan Wisuda Siswa Kelas XII Tahun Pelajaran 2025/2026",
    kepada: "Orang Tua / Wali Siswa Kelas XII & Tamu Undangan",
    petugas: "BUNDA SHAMIA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Wisuda Siswa"
  },
  {
    id: "tpl-wisuda-sk",
    cat: "421.6",
    nama: "SK Panitia Pelepasan Kelas XII",
    kode: "421.6",
    perihal: "SK Panitia Pelaksana Kegiatan Pelepasan Siswa Kelas XII SMA YWKA",
    kepada: "Panitia Pelaksana Pelepasan",
    petugas: "BUNDA ELVIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "SK Pelepasan"
  },
  {
    id: "tpl-wisuda-dana",
    cat: "421.6",
    nama: "Permohonan Dana Wisuda & Ijazah",
    kode: "421.6",
    perihal: "Surat Permohonan Pencairan Dana Kegiatan Pelepasan Siswa Kelas XII dan Ijazah",
    kepada: "Yayasan Wanita Kereta Api",
    petugas: "BUNDA MELI",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Pelepasan Siswa"
  },

  // 3. KODE 421.7 - KEGIATAN SISWA
  {
    id: "tpl-siswa-dispen-lomba",
    cat: "421.7",
    nama: "Dispensasi Siswa Lomba / Ekskul",
    kode: "421.7",
    perihal: "Surat Dispensasi Siswa Mengikuti Kegiatan Persiapan Lomba [Nama Lomba / Ekskul]",
    kepada: "Bapak/Ibu Guru Mata Pelajaran",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Dispensasi Siswa"
  },
  {
    id: "tpl-siswa-tugas-guru",
    cat: "421.7",
    nama: "Surat Tugas Guru Pembimbing Lomba",
    kode: "421.7",
    perihal: "Surat Tugas Guru Pendamping dan Pembimbing Kegiatan Lomba Siswa (O2SN/FLS2N)",
    kepada: "Guru Pembimbing yang Bersangkutan",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Surat Tugas"
  },
  {
    id: "tpl-siswa-ldks",
    cat: "421.7",
    nama: "Pemberitahuan LDKS ke Orang Tua",
    kode: "421.7",
    perihal: "Surat Pemberitahuan Pelaksanaan Pelatihan Dasar Kepemimpinan Siswa (LDKS)",
    kepada: "Orang Tua / Wali Siswa",
    petugas: "BUNDA ELVIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "LDKS Siswa"
  },
  {
    id: "tpl-siswa-ldks-izin",
    cat: "421.7",
    nama: "Permohonan Tempat LDKS ke Militer",
    kode: "421.7",
    perihal: "Surat Permohonan Penyelenggaraan Latihan Dasar Kepemimpinan Siswa di PUSDIKKAV/PUSDIKJAS",
    kepada: "Komandan PUSDIKKAV / PUSDIKJAS",
    petugas: "BUNDA ELVIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Izin Tempat LDKS"
  },
  {
    id: "tpl-siswa-panggilan-ortu",
    cat: "421.7",
    nama: "Panggilan Orang Tua Siswa (BK)",
    kode: "421.7",
    perihal: "Surat Pemanggilan Orang Tua / Wali Siswa a.n [Nama Siswa] [Kelas]",
    kepada: "Orang Tua / Wali Siswa",
    petugas: "AYAH IRWIN / BK",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Pemanggilan BK"
  },
  {
    id: "tpl-siswa-homevisit",
    cat: "421.7",
    nama: "Surat Tugas Home Visit Siswa",
    kode: "421.7",
    perihal: "Surat Tugas Home Visit Siswa a.n [Nama Siswa] [Kelas]",
    kepada: "Guru BK & Wali Kelas",
    petugas: "AYAH IRWIN",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Home Visit"
  },
  {
    id: "tpl-siswa-qurban",
    cat: "421.7",
    nama: "Pemberitahuan Kegiatan Qurban",
    kode: "421.7",
    perihal: "Surat Pemberitahuan Kegiatan Qurban Idul Adha 1447 H (Untuk RT/RW/Ortu)",
    kepada: "Orang Tua Siswa / Warga Lingkungan Sekolah",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Pemberitahuan Qurban"
  },

  // 4. KODE 421.71 - REUNI ATAU KARYA WISATA
  {
    id: "tpl-wisata-fieldtrip-kai",
    cat: "421.71",
    nama: "Field Trip ke PT. KAI",
    kode: "421.71",
    perihal: "Surat Permohonan Kunjungan / Field Trip Siswa SMA YWKA ke PT. KAI",
    kepada: "Direksi PT. Kereta Api Indonesia (Persero)",
    petugas: "BUNDA ELVIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Field Trip PT. KAI"
  },
  {
    id: "tpl-wisata-pinjam-bus",
    cat: "421.71",
    nama: "Peminjaman Bus untuk Wisata",
    kode: "421.71",
    perihal: "Surat Permohonan Peminjaman Bis Sekolah untuk Kegiatan Karya Wisata Siswa",
    kepada: "Instansi / Pihak Pengelola Transportasi",
    petugas: "BUNDA ELVIRA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Peminjaman Bus"
  },
  {
    id: "tpl-wisata-reuni",
    cat: "421.71",
    nama: "Koordinasi Reuni Alumni SMA YWKA",
    kode: "421.71",
    perihal: "Surat Pemberitahuan dan Izin Penyelenggaraan Kegiatan Reuni Akbar Alumni SMA YWKA",
    kepada: "Pengurus Ikatan Alumni SMA YWKA",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Reuni Alumni"
  },

  // 5. KODE 422.1 - KEGIATAN PPDB DAN MPLS
  {
    id: "tpl-ppdb-mou-smp",
    cat: "422.1",
    nama: "Surat Tugas MOU SPMB SMPN",
    kode: "422.1",
    perihal: "Surat Tugas MOU SPMB SMPN [Nomor SMP] Bandung",
    kepada: "Kepala SMPN ... Bandung",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "MOU SPMB"
  },
  {
    id: "tpl-ppdb-sosialisasi",
    cat: "422.1",
    nama: "Sosialisasi PPDB ke SMP/MTs",
    kode: "422.1",
    perihal: "Surat Perintah Melaksanakan Sosialisasi dan Edu Expo PPDB ke SMP Mitra",
    kepada: "Tim Sosialisasi PPDB SMA YWKA",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Sosialisasi PPDB"
  },
  {
    id: "tpl-ppdb-sk-mpls",
    cat: "422.1",
    nama: "SK Panitia PPDB & MPLS",
    kode: "422.1",
    perihal: "SK Tim Panitia Penerimaan Peserta Didik Baru (PPDB) dan MPLS Tahun Pelajaran 2026/2027",
    kepada: "Guru & Panitia Pelaksana",
    petugas: "BUNDA ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "SK MPLS"
  },

  // 6. KODE 422.3 - PENGUMUMAN HARI LIBUR
  {
    id: "tpl-libur-ramadhan",
    cat: "422.3",
    nama: "Pengumuman Libur Awal Ramadhan",
    kode: "422.3",
    perihal: "Surat Pemberitahuan Libur Awal Ramadhan 1447 H dan Penyesuaian Jam KBM",
    kepada: "Orang Tua / Wali Siswa & Guru",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Libur Ramadhan"
  },
  {
    id: "tpl-libur-idulfitri",
    cat: "422.3",
    nama: "Surat Edaran Libur Hari Raya Idul Fitri",
    kode: "422.3",
    perihal: "Surat Edaran Libur Hari Raya Idul Fitri 1447 H dan Cuti Bersama Sekolah",
    kepada: "Orang Tua / Wali Siswa",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Libur Idul Fitri"
  },
  {
    id: "tpl-libur-semester",
    cat: "422.3",
    nama: "Pengumuman Libur Akhir Semester",
    kode: "422.3",
    perihal: "Surat Pemberitahuan Libur Akhir Semester dan Jadwal Masuk Pembelajaran Kembali",
    kepada: "Seluruh Siswa dan Orang Tua Siswa",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Libur Semester"
  },

  // 7. KODE 422.5 - BEASISWA / PELAJAR TELADAN
  {
    id: "tpl-beasiswa-eligible",
    cat: "422.5",
    nama: "Surat Siswa Eligible SNBP",
    kode: "422.5",
    perihal: "Surat Penetapan dan Kesediaan Siswa Eligible Pendaftaran SNBP 2026",
    kepada: "Siswa & Orang Tua Kelas XII",
    petugas: "BUNDA AYU",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Siswa Eligible"
  },
  {
    id: "tpl-beasiswa-teladan",
    cat: "422.5",
    nama: "SK Siswa Berprestasi / Teladan",
    kode: "422.5",
    perihal: "SK Siswa Berprestasi dan Penerima Penghargaan Pelajar Teladan SMA YWKA",
    kepada: "Siswa yang Bersangkutan",
    petugas: "AYAH RIDWAN",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Siswa Berprestasi"
  },
  {
    id: "tpl-beasiswa-nilai-tinggi",
    cat: "422.5",
    nama: "Permohonan Beasiswa Nilai Tertinggi",
    kode: "422.5",
    perihal: "Surat Permohonan Beasiswa Peraih Nilai Ijazah Tertinggi Tahun Pelajaran 2025/2026",
    kepada: "Yayasan Wanita Kereta Api",
    petugas: "BUNDA SHAMIA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Beasiswa Siswa"
  },

  // 8. KODE 423.5 - KEGIATAN KURIKULUM
  {
    id: "tpl-kur-skl",
    cat: "423.5",
    nama: "Surat Keterangan Lulus (SKL)",
    kode: "423.5",
    perihal: "Surat Keterangan Lulus (SKL) Sementara Siswa Kelas XII Tahun Ajaran 2025/2026",
    kepada: "Yang Membutuhkan",
    petugas: "BUNDA WILDA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "SKL Siswa"
  },
  {
    id: "tpl-kur-supervisi",
    cat: "423.5",
    nama: "SK Supervisi & Kinerja Guru (PKG)",
    kode: "423.5",
    perihal: "SK Supervisi dan Penilaian Kinerja Guru (PKG) dan Tendik SMA YWKA",
    kepada: "Bapak/Ibu Guru & Tim Penilai",
    petugas: "BUNDA WILDA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Supervisi Guru"
  },
  {
    id: "tpl-kur-riset",
    cat: "423.5",
    nama: "Ujian Sidang Riset / Penelitian Siswa",
    kode: "423.5",
    perihal: "Surat Edaran Pelaksanaan Ujian Sidang Penelitian Kelas 12 Tahun Pelajaran 2026",
    kepada: "Penguji & Siswa Kelas XII",
    petugas: "BUNDA SHAMIA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Sidang Penelitian"
  },
  {
    id: "tpl-kur-transkrip",
    cat: "423.5",
    nama: "Transkrip Nilai Siswa Sementara",
    kode: "423.5",
    perihal: "Surat Keterangan Transkrip Nilai Rapor Siswa untuk Keperluan SNBP / Seleksi PTN",
    kepada: "Perguruan Tinggi Negeri",
    petugas: "BUNDA WILDA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Transkrip Nilai"
  },

  // 9. KODE 423.7 - KEGIATAN PAT, PAS, UTS, UJIAN
  {
    id: "tpl-ujian-asts",
    cat: "423.7",
    nama: "Edaran ASTS (Sumatif Tengah Semester / UTS)",
    kode: "423.7",
    perihal: "Surat Perihal Informasi Pelaksanaan Asesmen Sumatif Tengah Semester (ASTS Gasal/Genap)",
    kepada: "Orang Tua / Wali Siswa",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "ASTS / UTS"
  },
  {
    id: "tpl-ujian-asat-psaj",
    cat: "423.7",
    nama: "Edaran ASAT / PSAJ (PAT/PAS)",
    kode: "423.7",
    perihal: "Surat Edaran Pelaksanaan Asesmen Sumatif Akhir Tahun (ASAT / PSAJ 2026)",
    kepada: "Orang Tua / Wali Peserta Didik",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "PSAJ / ASAT"
  },
  {
    id: "tpl-ujian-rapor",
    cat: "423.7",
    nama: "Undangan Pembagian Hasil Asesmen / Rapor",
    kode: "423.7",
    perihal: "Surat Undangan Orang Tua Pembagian Hasil Asesmen Sumatif / Rapor Siswa",
    kepada: "Orang Tua / Wali Siswa",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Pembagian Rapor"
  },

  // 10. KODE 425.11 - SARPRAS & GEDUNG SEKOLAH
  {
    id: "tpl-sarpras-gedung",
    cat: "425.11",
    nama: "Permohonan Perbaikan Kusen / Gedung",
    kode: "425.11",
    perihal: "Surat Permohonan Perbaikan Kusen Jendela dan Sarana Gedung Sekolah",
    kepada: "Pengurus Sarpras Yayasan Wanita Kereta Api",
    petugas: "BU AAM AMALIAH",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Perbaikan Sarpras"
  },
  {
    id: "tpl-sarpras-renovasi",
    cat: "425.11",
    nama: "Laporan Kerusakan & Renovasi Kelas",
    kode: "425.11",
    perihal: "Laporan Kondisi Fisik Bangunan dan Usulan Renovasi Ruang Kelas SMA YWKA",
    kepada: "Yayasan Wanita Kereta Api",
    petugas: "BU AAM AMALIAH",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Renovasi Gedung"
  },

  // 11. KODE 425.2 - SARPRAS BUKU / BAHAN AJAR
  {
    id: "tpl-sarpras-buku",
    cat: "425.2",
    nama: "Pengadaan Buku Pelajaran / Modul",
    kode: "425.2",
    perihal: "Surat Pengajuan Pengadaan Buku Pelajaran dan Bahan Ajar Kurikulum Baru",
    kepada: "Bagian Pengadaan Yayasan Wanita Kereta Api",
    petugas: "BUNDA SHAMIA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Bahan Ajar"
  },
  {
    id: "tpl-sarpras-perpus",
    cat: "425.2",
    nama: "Berita Acara Penerimaan Buku Pustaka",
    kode: "425.2",
    perihal: "Berita Acara Penerimaan Hibah dan Pengadaan Buku Koleksi Perpustakaan Sekolah",
    kepada: "Penerbit / Dinas Perpustakaan",
    petugas: "BUNDA SHAMIA",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Buku Perpustakaan"
  },

  // 12. KODE 425.3 - SARPRAS PERLENGKAPAN SEKOLAH & LAINNYA
  {
    id: "tpl-sarpras-alat",
    cat: "425.3",
    nama: "Pengajuan Alat Olahraga & UKS",
    kode: "425.3",
    perihal: "Surat Pengajuan Pengadaan Alat Olahraga dan Perlengkapan Medis Ruang UKS",
    kepada: "Yayasan Wanita Kereta Api",
    petugas: "BU AAM",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Pengajuan Alat"
  },
  {
    id: "tpl-sarpras-pinjam",
    cat: "425.3",
    nama: "Peminjaman Perlengkapan ke SMP/Mitra",
    kode: "425.3",
    perihal: "Surat Permohonan Peminjaman Barang dan Perlengkapan Acara ke SMP YWKA",
    kepada: "Kepala SMP YWKA Bandung",
    petugas: "BU ADE",
    dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
    keterangan: "Peminjaman Barang"
  }
];

// ===================================================================
// MODUL AUTENTIKASI & KEAMANAN MULTI-USER SMAS YWKA BANDUNG
// ===================================================================
const APP_USERS = [
  {
    id: "user-fierza",
    username: "fierza",
    aliases: ["admin", "fierza", "fierzaluthfi"],
    name: "Fierza Luthfi Avjadistia, S.Tr.Kom.",
    shortName: "Fierza L., S.Tr.Kom.",
    role: "Admin Tata Usaha / IT",
    badge: "Admin TAS",
    color: "#2563eb",
    avatarIcon: "fa-solid fa-user-shield"
  },
  {
    id: "user-mira",
    username: "mira",
    aliases: ["mira", "mira.andani", "miraandani"],
    name: "Mira Andani, S.E",
    shortName: "Mira Andani, S.E",
    role: "Kepala Urusan Tata Usaha",
    badge: "Kepala TU",
    color: "#7c3aed",
    avatarIcon: "fa-solid fa-user-tie"
  },
  {
    id: "user-tristantio",
    username: "tristantio",
    aliases: ["tristantio", "bierhoff", "tristantiobierhoff"],
    name: "Tristantio Bierhoff Kurnia, S.Kom.",
    shortName: "Tristantio B. K., S.Kom.",
    role: "Staf Tata Usaha / IT",
    badge: "Staf TU",
    color: "#059669",
    avatarIcon: "fa-solid fa-user-check"
  }
];

const AUTH_CONFIG = {
  defaultUsername: "admin",
  defaultPassword: "ywka2026",
  sessionKey: "sma_ywka_auth_session",
  customPasswordKey: "sma_ywka_custom_password"
};

function findUserByUsername(inputUser) {
  if (!inputUser) return APP_USERS[0];
  const cleaned = String(inputUser).toLowerCase().trim();
  const found = APP_USERS.find(u => u.username === cleaned || (u.aliases && u.aliases.includes(cleaned)));
  return found || APP_USERS[0];
}

function getCurrentUser() {
  try {
    const raw = localStorage.getItem("sias_current_user") || sessionStorage.getItem("sias_current_user");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.name) return parsed;
    }
  } catch (e) {}
  const sessionUser = localStorage.getItem(AUTH_CONFIG.sessionKey) || sessionStorage.getItem(AUTH_CONFIG.sessionKey);
  return findUserByUsername(sessionUser);
}

function updateLoggedInUserUI(user) {
  if (!user) user = APP_USERS[0];
  state.currentUser = user;

  const topNavName = document.getElementById("topNavUserName");
  if (topNavName) {
    topNavName.textContent = user.shortName || user.name;
    topNavName.title = `${user.name} (${user.role})`;
  }

  const sidebarName = document.getElementById("sidebarUserName");
  if (sidebarName) {
    sidebarName.textContent = user.name;
    sidebarName.title = `${user.name} - ${user.role}`;
  }

  const settingsActive = document.getElementById("settingsActiveUserName");
  if (settingsActive) {
    settingsActive.textContent = `${user.name} (${user.role})`;
  }

  const genPetugas = document.getElementById("genPetugas");
  if (genPetugas && (!genPetugas.value || genPetugas.value === "Admin TU" || genPetugas.value === "Admin Tata Usaha")) {
    genPetugas.value = user.name;
  }
}

function getActiveAdminPassword() {
  return localStorage.getItem(AUTH_CONFIG.customPasswordKey) || AUTH_CONFIG.defaultPassword;
}

function isAuthenticated() {
  return !!(localStorage.getItem(AUTH_CONFIG.sessionKey) || sessionStorage.getItem(AUTH_CONFIG.sessionKey));
}

function checkAuthState() {
  const loginScreen = document.getElementById("loginScreen");
  const appLayout = document.getElementById("appLayout");
  const loggedIn = isAuthenticated();

  if (loggedIn) {
    const user = getCurrentUser();
    updateLoggedInUserUI(user);
    if (loginScreen) {
      loginScreen.classList.add("hidden");
    }
    if (appLayout) {
      appLayout.style.display = "flex";
    }
  } else {
    if (loginScreen) {
      loginScreen.classList.remove("hidden");
    }
    if (appLayout) {
      appLayout.style.display = "none";
    }
  }
}

function initAuthModule() {
  const formLogin = document.getElementById("formLogin");
  const inputUsername = document.getElementById("loginUsername");
  const inputPassword = document.getElementById("loginPassword");
  const checkRemember = document.getElementById("loginRememberMe");
  const btnTogglePass = document.getElementById("btnToggleLoginPass");
  const iconEye = document.getElementById("iconLoginEye");
  const loginCard = document.querySelector(".login-card");

  const btnLogout = document.getElementById("btnLogout");
  const btnSidebarLogout = document.getElementById("btnSidebarLogout");

  // Settings Password Elements
  const settingsPass = document.getElementById("settingsAdminPassword");
  const btnSavePass = document.getElementById("btnSaveAdminPassword");
  const btnResetPass = document.getElementById("btnResetAdminPassword");
  const btnToggleSettingsPass = document.getElementById("btnToggleSettingsPass");
  const iconSettingsPass = document.getElementById("iconSettingsPass");

  if (settingsPass) {
    settingsPass.value = getActiveAdminPassword();
  }

  // 1. Toggle Show / Hide Password di Form Login
  if (btnTogglePass && inputPassword && iconEye) {
    btnTogglePass.addEventListener("click", () => {
      const isPass = inputPassword.type === "password";
      inputPassword.type = isPass ? "text" : "password";
      iconEye.className = isPass ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
    });
  }

  // 2. Toggle Show / Hide Password di Form Pengaturan
  if (btnToggleSettingsPass && settingsPass && iconSettingsPass) {
    btnToggleSettingsPass.addEventListener("click", () => {
      const isPass = settingsPass.type === "password";
      settingsPass.type = isPass ? "text" : "password";
      iconSettingsPass.className = isPass ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
    });
  }

  // --- KEAMANAN CYBER: RATE LIMITING & ANTI-BRUTE FORCE LOGIN ---
  const MAX_LOGIN_ATTEMPTS = 5;
  const LOCKOUT_DURATION_MS = 10 * 60 * 1000; // 10 menit kunci otomatis

  function getLoginLockoutStatus() {
    try {
      const lockoutUntil = parseInt(localStorage.getItem("sias_lockout_until") || "0", 10);
      const now = Date.now();
      if (lockoutUntil && lockoutUntil > now) {
        return { isLocked: true, remainingSec: Math.ceil((lockoutUntil - now) / 1000) };
      }
      if (lockoutUntil && lockoutUntil <= now) {
        localStorage.removeItem("sias_lockout_until");
        localStorage.removeItem("sias_login_attempts");
      }
    } catch (e) {}
    return { isLocked: false, remainingSec: 0 };
  }

  function recordFailedLoginAttempt() {
    try {
      const attempts = parseInt(localStorage.getItem("sias_login_attempts") || "0", 10) + 1;
      localStorage.setItem("sias_login_attempts", String(attempts));
      if (attempts >= MAX_LOGIN_ATTEMPTS) {
        const lockoutUntil = Date.now() + LOCKOUT_DURATION_MS;
        localStorage.setItem("sias_lockout_until", String(lockoutUntil));
        return { isLocked: true, attempts, remainingSec: Math.ceil(LOCKOUT_DURATION_MS / 1000) };
      }
      return { isLocked: false, attempts, remainingAttempts: MAX_LOGIN_ATTEMPTS - attempts };
    } catch (e) {
      return { isLocked: false, attempts: 1, remainingAttempts: 4 };
    }
  }

  function clearLoginLockout() {
    try {
      localStorage.removeItem("sias_login_attempts");
      localStorage.removeItem("sias_lockout_until");
    } catch (e) {}
  }

  // 4. Handle Submit Form Login (Dengan Proteksi Anti-Brute Force)
  if (formLogin) {
    formLogin.addEventListener("submit", (e) => {
      e.preventDefault();

      // Cek apakah akun sedang dalam masa penguncian keamanan
      const lockStatus = getLoginLockoutStatus();
      if (lockStatus.isLocked) {
        const m = Math.floor(lockStatus.remainingSec / 60);
        const s = lockStatus.remainingSec % 60;
        showToast(`🔒 Akses login dikunci sementara demi keamanan (tersisa ${m}m ${s}s) karena 5x salah password.`, "error");
        if (loginCard) {
          loginCard.classList.add("shake");
          setTimeout(() => loginCard.classList.remove("shake"), 500);
        }
        return;
      }

      const enteredUser = (inputUsername?.value || "").trim();
      const enteredPass = inputPassword?.value || "";
      const validPass = getActiveAdminPassword();

      const matchedUser = findUserByUsername(enteredUser);
      const isKnownUser = APP_USERS.some(u => 
        u.username === enteredUser.toLowerCase() || 
        (u.aliases && u.aliases.includes(enteredUser.toLowerCase()))
      );

      if ((isKnownUser || enteredUser.toLowerCase() === "admin") && enteredPass === validPass) {
        clearLoginLockout();
        const isRemember = checkRemember ? checkRemember.checked : true;
        const storage = isRemember ? localStorage : sessionStorage;
        storage.setItem(AUTH_CONFIG.sessionKey, matchedUser.username);
        storage.setItem("sias_current_user", JSON.stringify(matchedUser));

        updateLoggedInUserUI(matchedUser);
        showToast(`✅ Login Berhasil! Selamat datang, ${matchedUser.name}.`, "success");
        checkAuthState();
      } else {
        const failRes = recordFailedLoginAttempt();
        if (loginCard) {
          loginCard.classList.add("shake");
          setTimeout(() => loginCard.classList.remove("shake"), 500);
        }
        if (failRes.isLocked) {
          showToast("🔒 Terlalu banyak percobaan gagal! Form login otomatis dikunci selama 10 menit untuk mencegah serangan brute-force.", "error");
        } else {
          showToast(`⚠️ Username atau password salah! (Sisa percobaan aman: ${failRes.remainingAttempts}x)`, "error");
        }
      }
    });
  }

  // 5. Handle Logout
  function executeLogout() {
    localStorage.removeItem(AUTH_CONFIG.sessionKey);
    sessionStorage.removeItem(AUTH_CONFIG.sessionKey);
    localStorage.removeItem("sias_current_user");
    sessionStorage.removeItem("sias_current_user");
    if (inputUsername) inputUsername.value = "";
    if (inputPassword) inputPassword.value = "";
    showToast("👋 Anda berhasil keluar (Logout) dari sistem.", "info");
    checkAuthState();
  }

  if (btnLogout) {
    btnLogout.addEventListener("click", () => {
      if (confirm("Apakah Anda yakin ingin keluar dari sistem?")) {
        executeLogout();
      }
    });
  }

  if (btnSidebarLogout) {
    btnSidebarLogout.addEventListener("click", () => {
      if (confirm("Apakah Anda yakin ingin keluar dari sistem?")) {
        executeLogout();
      }
    });
  }

  // 6. Simpan Perubahan Password di Pengaturan
  if (btnSavePass && settingsPass) {
    btnSavePass.addEventListener("click", () => {
      const newPass = settingsPass.value.trim();
      if (!newPass) {
        showToast("Password tidak boleh kosong!", "warning");
        return;
      }
      localStorage.setItem(AUTH_CONFIG.customPasswordKey, newPass);
      showToast("✅ Password admin berhasil diperbarui!", "success");
    });
  }

  // 7. Reset Password ke Default
  if (btnResetPass && settingsPass) {
    btnResetPass.addEventListener("click", () => {
      localStorage.removeItem(AUTH_CONFIG.customPasswordKey);
      settingsPass.value = AUTH_CONFIG.defaultPassword;
      showToast("🔄 Password dikembalikan ke bawaan: " + AUTH_CONFIG.defaultPassword, "info");
    });
  }

  // Jalankan pemeriksaan status autentikasi pertama kali
  checkAuthState();
}
window.initAuthModule = initAuthModule;
window.checkAuthState = checkAuthState;
window.isAuthenticated = isAuthenticated;

// ===================================================================
// INISIALISASI HALAMAN
// ===================================================================
document.addEventListener("DOMContentLoaded", () => {
  // 0. Autentikasi Pengguna & Portal Login
  try {
    initAuthModule();
  } catch (err) {
    console.error("Gagal inisialisasi autentikasi:", err);
  }

  // 1. HIDRASI INSTAN (0 milidetik): Langsung tampilkan data dari cache lokal/bawaan
  try {
    updateYearUI();
    hydrateFromCacheOrBuiltin();
  } catch (err) {
    console.error("Gagal hidrasi data awal:", err);
  }

  // 2. Inisialisasi Komponen UI dengan Pelindung Error (Safe Execution)
  try { initThemeModule(); } catch (e) { console.error("Error initThemeModule:", e); }
  try { initYearSwitcher(); } catch (e) { console.error("Error initYearSwitcher:", e); }
  try { scheduleNewYearRollover(); } catch (e) { console.error("Error scheduleNewYearRollover:", e); }
  try { initDateDefaults(); } catch (e) { console.error("Error initDateDefaults:", e); }
  try { initNavigation(); } catch (e) { console.error("Error initNavigation:", e); }
  try { initTemplateChips(); } catch (e) { console.error("Error initTemplateChips:", e); }
  try { initAppsScriptInstructions(); } catch (e) { console.error("Error initAppsScriptInstructions:", e); }
  try { initFileUploadHandlers(); } catch (e) { console.error("Error initFileUploadHandlers:", e); }
  try { initWaModule(); } catch (e) { console.error("Error initWaModule:", e); }
  try { initBatchDownloadModule(); } catch (e) { console.error("Error initBatchDownloadModule:", e); }
  try { initEventListeners(); } catch (e) { console.error("Error initEventListeners:", e); }
  try { updateDriveLinksInUI(); } catch (e) { console.error("Error updateDriveLinksInUI:", e); }
  try { checkConnectionBanners(); } catch (e) { console.error("Error checkConnectionBanners:", e); }
  try { initTemplateKosong(); } catch (e) { console.error("Error initTemplateKosong:", e); }
  try { initPwaServiceWorker(); } catch (e) { console.error("Error initPwaServiceWorker:", e); }

  // 3. Sinkronisasi live di latar belakang (Background Revalidation)
  try {
    loadDataFromSpreadsheet();
  } catch (err) {
    console.error("Gagal memulai loadDataFromSpreadsheet:", err);
  }

  // 4. Verifikasi versi Web App Apps Script yang aktif di Google Cloud
  try {
    checkAppsScriptVersionStatus(false);
  } catch (err) {
    console.warn("Gagal memeriksa versi Apps Script:", err);
  }
});

/**
 * Helper: Bersihkan dan satukan data ganda (Deduplikasi Cerdas)
 */
function deduplicateItems(list, type = "masuk") {
  if (!Array.isArray(list) || list.length === 0) return [];
  const result = [];
  const seen = new Set();

  for (const item of list) {
    if (!item) continue;
    let key = "";
    if (type === "keluar") {
      key = item.noAgenda ? `keluar:${item.noAgenda.trim().toLowerCase()}` : `id:${item.id}`;
    } else {
      const sigUrut = item.noUrut ? item.noUrut.trim() : "";
      const sigAgenda = (item.noAgenda && item.noAgenda !== "-") ? item.noAgenda.trim().toLowerCase() : "";
      const sigPerihal = item.perihal ? item.perihal.trim().toLowerCase() : "";
      if (sigUrut && (sigPerihal || sigAgenda)) {
        key = `masuk:${sigUrut}|${sigAgenda}|${sigPerihal}`;
      } else {
        key = `id:${item.id || Math.random()}`;
      }
    }

    if (seen.has(key)) {
      const existing = result.find(r => {
        if (type === "keluar") return r.noAgenda === item.noAgenda;
        return (r.noUrut && item.noUrut && r.noUrut === item.noUrut) && ((r.noAgenda && r.noAgenda === item.noAgenda && r.noAgenda !== "-") || (r.perihal === item.perihal));
      });
      if (existing) {
        if (!existing.driveUrl && item.driveUrl) {
          existing.driveUrl = item.driveUrl;
          existing.lampiran = item.lampiran;
        }
        if (!existing.duplicateRowIndices) existing.duplicateRowIndices = [existing.rowIndex];
        if (item.rowIndex && !existing.duplicateRowIndices.includes(item.rowIndex)) {
          existing.duplicateRowIndices.push(item.rowIndex);
        }
      }
      continue;
    }

    seen.add(key);
    result.push(item);
  }

  return result;
}

/**
 * Hidrasi Seketika (0 milidetik): Muat cache lokal atau data bawaan terlebih dahulu dengan Anti-Duplikasi
 */
function hydrateFromCacheOrBuiltin() {
  const yr = state.activeYear || "2026";
  const cachedKeluar = localStorage.getItem(getCacheKey("keluar", yr));
  const cachedMasuk = localStorage.getItem(getCacheKey("masuk", yr));

  if (cachedKeluar || cachedMasuk) {
    try {
      const parsedKeluar = cachedKeluar ? JSON.parse(cachedKeluar) : [];
      const parsedMasuk = cachedMasuk ? JSON.parse(cachedMasuk) : [];
      if (Array.isArray(parsedKeluar) && parsedKeluar.length > 0) {
        state.suratKeluar = deduplicateItems(parsedKeluar, "keluar");
      } else if (yr === "2026") {
        loadBuiltinSampleData();
      } else {
        state.suratKeluar = [];
      }
      if (Array.isArray(parsedMasuk) && parsedMasuk.length > 0) {
        state.suratMasuk = deduplicateItems(parsedMasuk, "masuk");
      } else if (yr !== "2026") {
        state.suratMasuk = [];
      }
    } catch (e) {
      if (yr === "2026") loadBuiltinSampleData();
      else {
        state.suratKeluar = [];
        state.suratMasuk = [];
      }
    }
  } else if (yr === "2026") {
    loadBuiltinSampleData();
  } else {
    state.suratKeluar = [];
    state.suratMasuk = [];
  }

  // Pertahankan surat lokal yang belum tersimpan dan bersihkan yang sudah sinkron
  const unsyncedKeluarKey = getUnsyncedKey("keluar", yr);
  const unsyncedKeluar = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
  if (unsyncedKeluar.length > 0) {
    const remainingKeluar = [];
    unsyncedKeluar.forEach(uItem => {
      const found = state.suratKeluar.some(k => (k.noAgenda && uItem.noAgenda && k.noAgenda === uItem.noAgenda) || (k.perihal && uItem.perihal && k.perihal === uItem.perihal));
      if (!found) {
        state.suratKeluar.push(uItem);
        remainingKeluar.push(uItem);
      }
    });
    state.suratKeluar.sort((a, b) => (parseInt(a.noAgenda || a.noUrut, 10) || 0) - (parseInt(b.noAgenda || b.noUrut, 10) || 0));
    localStorage.setItem(unsyncedKeluarKey, JSON.stringify(remainingKeluar));
  }

  const unsyncedMasukKey = getUnsyncedKey("masuk", yr);
  const unsyncedMasuk = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
  if (unsyncedMasuk.length > 0) {
    const remainingMasuk = [];
    unsyncedMasuk.forEach(uItem => {
      const found = state.suratMasuk.some(m => (m.noUrut && uItem.noUrut && m.noUrut === uItem.noUrut) || (m.perihal && uItem.perihal && m.perihal === uItem.perihal));
      if (!found) {
        state.suratMasuk.push(uItem);
        remainingMasuk.push(uItem);
      }
    });
    state.suratMasuk.sort((a, b) => (parseInt(a.noUrut, 10) || 0) - (parseInt(b.noUrut, 10) || 0));
    safeLocalStorageSet(unsyncedMasukKey, JSON.stringify(remainingMasuk));
  }

  calculateNextSequence();
  updateDashboardUI();
  filterSuratKeluarData();
  filterSuratMasukData();
}

/**
 * Update seluruh label tahun, judul panel, link sheet, dan tombol switcher sesuai state.activeYear
 */
function updateYearUI() {
  const yr = state.activeYear || "2026";
  const meta = getYearMeta(yr);

  state.driveKeluarUrl = meta.driveKeluarUrl;
  state.driveMasukUrl = meta.driveMasukUrl;

  document.querySelectorAll(".year-seg-btn, .top-year-btn").forEach(btn => {
    const bYear = btn.getAttribute("data-year");
    btn.classList.toggle("active", bYear === yr);
  });

  const autoTag = document.getElementById("yearAutoStatusTag");
  if (autoTag) {
    if (getAutoYearByDate() === "2027") {
      autoTag.textContent = "Aktif 2027";
      autoTag.title = "Tahun buku 2027 aktif otomatis";
    } else {
      autoTag.textContent = "Auto 1 Jan";
      autoTag.title = "Otomatis beralih ke 2027 pada 1 Januari 2027";
    }
  }

  const navLabelKeluar = document.getElementById("navLabelKeluar");
  if (navLabelKeluar) navLabelKeluar.textContent = `Surat Keluar ${yr}`;

  const navLabelMasuk = document.getElementById("navLabelMasuk");
  if (navLabelMasuk) navLabelMasuk.textContent = `Surat Masuk ${yr}`;

  const activeNavSpan = document.querySelector(".nav-item.active span");
  const titleElem = document.getElementById("currentSectionTitle");
  if (titleElem && activeNavSpan) {
    const activeTabId = document.querySelector(".nav-item.active")?.getAttribute("data-tab");
    if (activeTabId === "tab-surat-keluar") titleElem.textContent = `Agenda Surat Keluar ${yr}`;
    else if (activeTabId === "tab-surat-masuk") titleElem.textContent = `Agenda Surat Masuk ${yr}`;
    else titleElem.textContent = activeNavSpan.textContent;
  }

  const statLabelKeluarTotal = document.getElementById("statLabelKeluarTotal");
  if (statLabelKeluarTotal) statLabelKeluarTotal.textContent = `Total Surat Keluar ${yr}`;

  const statLabelMasukTotal = document.getElementById("statLabelMasukTotal");
  if (statLabelMasukTotal) statLabelMasukTotal.textContent = `Total Surat Masuk ${yr}`;

  const panelTitleKeluar = document.getElementById("panelTitleKeluar");
  if (panelTitleKeluar) panelTitleKeluar.innerHTML = `<i class="fa-solid fa-list-check"></i> Buku Agenda Surat Keluar (${yr})`;

  const panelDescKeluar = document.getElementById("panelDescKeluar");
  if (panelDescKeluar) {
    const gidInfo = meta.gidKeluar ? ` (gid: ${meta.gidKeluar})` : " (Auto-Sinkron Apps Script)";
    panelDescKeluar.innerHTML = `Sinkron langsung dengan sheet <code>${meta.sheetKeluar}</code>${gidInfo} &amp; Google Drive`;
  }

  const panelTitleMasuk = document.getElementById("panelTitleMasuk");
  if (panelTitleMasuk) panelTitleMasuk.innerHTML = `<i class="fa-solid fa-envelopes-bulk"></i> Buku Agenda Surat Masuk (${yr})`;

  const panelDescMasuk = document.getElementById("panelDescMasuk");
  if (panelDescMasuk) {
    const gidInfo = meta.gidMasuk ? ` (gid: ${meta.gidMasuk})` : " (Auto-Sinkron Apps Script)";
    panelDescMasuk.innerHTML = `Sinkron langsung dengan sheet <code>${meta.sheetMasuk}</code>${gidInfo} &amp; Google Drive`;
  }

  const optKeluarSemua = document.getElementById("optKeluarSemuaBulan");
  if (optKeluarSemua) optKeluarSemua.textContent = `Semua Bulan (${yr})`;

  const optMasukSemua = document.getElementById("optMasukSemuaBulan");
  if (optMasukSemua) optMasukSemua.textContent = `Semua Bulan (${yr})`;

  const panelTitleStatistik = document.getElementById("panelTitleStatistik");
  if (panelTitleStatistik) panelTitleStatistik.innerHTML = `<i class="fa-solid fa-chart-column text-primary"></i> Ringkasan &amp; Statistik Surat ${yr}`;

  const chartTitleRekap = document.getElementById("chartTitleRekapBulan");
  if (chartTitleRekap) chartTitleRekap.innerHTML = `<i class="fa-solid fa-calendar-days"></i> Rekapitulasi Surat per Bulan (${yr})`;

  const koneksiSheetsDesc = document.getElementById("koneksiSheetsDesc");
  if (koneksiSheetsDesc) {
    koneksiSheetsDesc.innerHTML = `ID: <code>${SPREADSHEET_ID}</code> | Sheet Aktif: <code>${meta.sheetKeluar}</code> &amp; <code>${meta.sheetMasuk}</code>`;
  }

  const rekapJudulTahun = document.getElementById("rekapJudulTahun");
  if (rekapJudulTahun) rekapJudulTahun.textContent = yr;

  const selBulanRekap = document.getElementById("selBulanRekapBulanan");
  if (selBulanRekap) {
    Array.from(selBulanRekap.options).forEach((opt, idx) => {
      const mName = MONTH_NAMES[idx] || "";
      const roman = ROMAN_MONTHS[idx] || "";
      if (mName) opt.textContent = `${mName} ${yr} (${roman})`;
    });
  }

  const importYearLabel = document.getElementById("importDriveModalYearLabel");
  if (importYearLabel) importYearLabel.textContent = `Surat Masuk ${yr}`;

  const importModalSub = document.getElementById("importDriveModalSubtitle");
  if (importModalSub) {
    importModalSub.innerHTML = `Otomatis membaca file yang sudah ada di folder <strong>Surat Masuk ${yr}</strong>, mengekstrak No. Agenda &amp; Tanggal Surat dari isi PDF, lalu mencatat ke Spreadsheet &amp; Website dengan link Drive-nya.`;
  }

  const zipInput = document.getElementById("batchDownloadZipName");
  if (zipInput) zipInput.placeholder = `Arsip_Surat_${yr}.zip`;

  const inputDriveKeluar = document.getElementById("inputDriveKeluarUrl");
  if (inputDriveKeluar) inputDriveKeluar.value = meta.driveKeluarUrl;

  const inputDriveMasuk = document.getElementById("inputDriveMasukUrl");
  if (inputDriveMasuk) inputDriveMasuk.value = meta.driveMasukUrl;

  updateDriveLinksInUI();
}

function switchActiveYear(targetYear, isManual = true) {
  const yr = (targetYear === "2027") ? "2027" : "2026";
  if (state.activeYear === yr && !isManual) return;

  state.activeYear = yr;
  if (isManual) {
    safeLocalStorageSet("sias_selected_year", yr);
    safeLocalStorageSet("sias_last_auto_year", getAutoYearByDate());
  }

  state.pagination.keluarPage = 1;
  state.pagination.masukPage = 1;
  state.selectedKeluarIds.clear();
  state.selectedMasukIds.clear();
  state.isSyncing = false;

  updateYearUI();
  hydrateFromCacheOrBuiltin();
  renderStatistics();
  loadDataFromSpreadsheet();

  if (isManual) {
    showToast(`📅 Beralih ke Buku Agenda Tahun ${yr}`, "info");
  }
}

function initYearSwitcher() {
  document.querySelectorAll(".year-seg-btn, .top-year-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetYear = btn.getAttribute("data-year");
      if (targetYear && targetYear !== state.activeYear) {
        switchActiveYear(targetYear, true);
      }
    });
  });
}

function scheduleNewYearRollover() {
  const checkRollover = () => {
    const autoYear = getAutoYearByDate();
    const lastAuto = localStorage.getItem("sias_last_auto_year");
    if (autoYear === "2027" && lastAuto !== "2027") {
      localStorage.removeItem("sias_selected_year");
      localStorage.setItem("sias_last_auto_year", "2027");
      if (state.activeYear !== "2027") {
        switchActiveYear("2027", false);
        showToast("🎉 Selamat Tahun Baru 2027! Buku Agenda otomatis beralih ke sheet Tahun 2027.", "success");
      }
    }
  };

  // Cek berkala setiap 60 detik agar jika tab dibiarkan terbuka melewati tengah malam 31 Des -> 1 Jan, langsung berubah
  setInterval(checkRollover, 60000);

  // Jadwalkan tepat di detik pertama 1 Januari 2027 jika masih tahun 2026
  const now = new Date();
  if (now.getFullYear() < 2027) {
    const jan1 = new Date(2027, 0, 1, 0, 0, 2);
    const msUntilJan1 = jan1.getTime() - now.getTime();
    if (msUntilJan1 > 0 && msUntilJan1 < 2147483647) {
      setTimeout(checkRollover, msUntilJan1);
    }
  }
}

function initDateDefaults() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const formattedToday = `${yyyy}-${mm}-${dd}`;

  const genDateInput = document.getElementById("genTanggalSurat");
  if (genDateInput) {
    genDateInput.value = formattedToday;
    updateDateBadgePreview("genTanggalSurat", "previewGenTanggalSurat");
    genDateInput.addEventListener("change", () => updateDateBadgePreview("genTanggalSurat", "previewGenTanggalSurat"));
    genDateInput.addEventListener("input", () => updateDateBadgePreview("genTanggalSurat", "previewGenTanggalSurat"));
  }

  const masukTglInput = document.getElementById("inMasukTglSurat");
  const masukTerimaInput = document.getElementById("inMasukTglDiterima");
  if (masukTglInput) {
    masukTglInput.value = formattedToday;
    updateDateBadgePreview("inMasukTglSurat", "previewInMasukTglSurat");
    masukTglInput.addEventListener("change", () => updateDateBadgePreview("inMasukTglSurat", "previewInMasukTglSurat"));
    masukTglInput.addEventListener("input", () => updateDateBadgePreview("inMasukTglSurat", "previewInMasukTglSurat"));
  }
  if (masukTerimaInput) {
    masukTerimaInput.value = formattedToday;
    updateDateBadgePreview("inMasukTglDiterima", "previewInMasukTglDiterima");
    masukTerimaInput.addEventListener("change", () => updateDateBadgePreview("inMasukTglDiterima", "previewInMasukTglDiterima"));
    masukTerimaInput.addEventListener("input", () => updateDateBadgePreview("inMasukTglDiterima", "previewInMasukTglDiterima"));
  }

  // Edit forms date listeners
  const editKeluarTgl = document.getElementById("editKeluarTanggalSurat");
  if (editKeluarTgl) {
    editKeluarTgl.addEventListener("change", () => updateDateBadgePreview("editKeluarTanggalSurat", "previewEditKeluarTgl"));
    editKeluarTgl.addEventListener("input", () => updateDateBadgePreview("editKeluarTanggalSurat", "previewEditKeluarTgl"));
  }
  const editMasukTgl = document.getElementById("editMasukTglSurat");
  if (editMasukTgl) {
    editMasukTgl.addEventListener("change", () => updateDateBadgePreview("editMasukTglSurat", "previewEditMasukTglSurat"));
    editMasukTgl.addEventListener("input", () => updateDateBadgePreview("editMasukTglSurat", "previewEditMasukTglSurat"));
  }
  const editMasukTerima = document.getElementById("editMasukTglDiterima");
  if (editMasukTerima) {
    editMasukTerima.addEventListener("change", () => updateDateBadgePreview("editMasukTglDiterima", "previewEditMasukTglDiterima"));
    editMasukTerima.addEventListener("input", () => updateDateBadgePreview("editMasukTglDiterima", "previewEditMasukTglDiterima"));
  }

  // AI Form date listener
  const aiTgl = document.getElementById("aiInputTanggal");
  if (aiTgl) {
    aiTgl.value = formattedToday;
    updateDateBadgePreview("aiInputTanggal", "previewAiInputTanggal", "previewAiRomanMonth");
    aiTgl.addEventListener("change", () => updateDateBadgePreview("aiInputTanggal", "previewAiInputTanggal", "previewAiRomanMonth"));
    aiTgl.addEventListener("input", () => updateDateBadgePreview("aiInputTanggal", "previewAiInputTanggal", "previewAiRomanMonth"));
  }

  updateGeneratedPreview();
}

function updateDateBadgePreview(inputId, previewId, romanPreviewId) {
  const input = document.getElementById(inputId);
  const preview = document.getElementById(previewId);
  if (input && preview) {
    preview.textContent = formatDateIndo(input.value) || "-";
  }
  if (input && romanPreviewId) {
    const romanEl = document.getElementById(romanPreviewId);
    if (romanEl) {
      const parts = parseDateParts(input.value);
      romanEl.textContent = `Bulan Romawi: ${parts.romanMonth}`;
    }
  }
}

function initNavigation() {
  const navItems = document.querySelectorAll(".nav-item[data-tab]");
  const tabPanes = document.querySelectorAll(".tab-pane");
  const titleElem = document.getElementById("currentSectionTitle");

  navItems.forEach(item => {
    item.addEventListener("click", () => {
      const targetId = item.getAttribute("data-tab");
      if (!targetId) return;

      navItems.forEach(n => n.classList.remove("active"));
      tabPanes.forEach(p => p.classList.remove("active"));

      item.classList.add("active");
      const targetPane = document.getElementById(targetId);
      if (targetPane) targetPane.classList.add("active");

      if (titleElem) {
        const yr = state.activeYear || "2026";
        if (targetId === "tab-surat-keluar") titleElem.textContent = `Agenda Surat Keluar ${yr}`;
        else if (targetId === "tab-surat-masuk") titleElem.textContent = `Agenda Surat Masuk ${yr}`;
        else titleElem.textContent = item.querySelector("span")?.textContent || "Agenda Surat";
      }

      const sidebar = document.getElementById("sidebar");
      if (sidebar && window.innerWidth <= 992) {
        sidebar.classList.remove("show");
      }

      if (targetId === "tab-statistik") {
        renderStatistics();
      }
    });
  });

  // Mobile Menu Toggle
  const openSidebarBtn = document.getElementById("openSidebarBtn");
  const closeSidebarBtn = document.getElementById("closeSidebarBtn");
  const sidebar = document.getElementById("sidebar");

  if (openSidebarBtn && sidebar) {
    openSidebarBtn.addEventListener("click", () => sidebar.classList.add("show"));
  }
  if (closeSidebarBtn && sidebar) {
    closeSidebarBtn.addEventListener("click", () => sidebar.classList.remove("show"));
  }

  // Quick Action Buttons
  const btnQuickKeluar = document.getElementById("btnQuickCreateKeluar");
  if (btnQuickKeluar) {
    btnQuickKeluar.addEventListener("click", () => {
      const tabGenBtn = document.querySelector('[data-tab="tab-generator"]');
      if (tabGenBtn) tabGenBtn.click();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  const btnQuickMasuk = document.getElementById("btnQuickCreateMasuk");
  const btnHeaderMasuk = document.getElementById("btnOpenModalMasukHeader");
  if (btnQuickMasuk) {
    btnQuickMasuk.addEventListener("click", () => openCreateModalMasuk());
  }
  if (btnHeaderMasuk) {
    btnHeaderMasuk.addEventListener("click", () => openCreateModalMasuk());
  }

  const modalMasuk = document.getElementById("modalSuratMasuk");
  const btnCloseModalMasuk = document.getElementById("btnCloseModalMasuk");
  const btnCancelModalMasuk = document.getElementById("btnCancelModalMasuk");
  if (btnCloseModalMasuk && modalMasuk) {
    btnCloseModalMasuk.addEventListener("click", () => modalMasuk.classList.remove("show"));
  }
  if (btnCancelModalMasuk && modalMasuk) {
    btnCancelModalMasuk.addEventListener("click", () => modalMasuk.classList.remove("show"));
  }

  // Listener dropdown pilihan pengirim Surat Masuk
  const inMasukDari = document.getElementById("inMasukDari");
  const inMasukDariCustomGroup = document.getElementById("inMasukDariCustomGroup");
  const inMasukDariCustom = document.getElementById("inMasukDariCustom");
  if (inMasukDari) {
    inMasukDari.addEventListener("change", () => {
      if (inMasukDari.value === "__CUSTOM__") {
        if (inMasukDariCustomGroup) inMasukDariCustomGroup.style.display = "block";
        if (inMasukDariCustom) inMasukDariCustom.focus();
      } else {
        if (inMasukDariCustomGroup) inMasukDariCustomGroup.style.display = "none";
        if (inMasukDariCustom) inMasukDariCustom.value = "";
      }
    });
  }

  // Disposisi Modal Close
  const modalDisp = document.getElementById("modalDisposisi");
  const btnCloseModalDisp = document.getElementById("btnCloseModalDisposisi");
  const btnCloseDisp = document.getElementById("btnCloseDisposisi");
  if (btnCloseModalDisp && modalDisp) {
    btnCloseModalDisp.addEventListener("click", () => modalDisp.classList.remove("show"));
  }
  if (btnCloseDisp && modalDisp) {
    btnCloseDisp.addEventListener("click", () => modalDisp.classList.remove("show"));
  }
  const btnPrintDisposisiDoc = document.getElementById("btnPrintDisposisiDoc");
  if (btnPrintDisposisiDoc) {
    btnPrintDisposisiDoc.addEventListener("click", () => {
      document.body.classList.add("printing-single-disposisi");
      setTimeout(() => {
        window.print();
      }, 100);

      const cleanup = () => {
        document.body.classList.remove("printing-single-disposisi");
        window.removeEventListener("afterprint", cleanup);
      };
      window.addEventListener("afterprint", cleanup);
      setTimeout(cleanup, 2500);
    });
  }
  const tabBtnDisposisi = document.getElementById("tabBtnDisposisi");
  const tabBtnBerkasDrive = document.getElementById("tabBtnBerkasDrive");
  if (tabBtnDisposisi) {
    tabBtnDisposisi.addEventListener("click", () => switchPrintTab("disposisi"));
  }
  if (tabBtnBerkasDrive) {
    tabBtnBerkasDrive.addEventListener("click", () => switchPrintTab("berkas"));
  }
  const btnPrintFileInsideModal = document.getElementById("btnPrintFileInsideModal");
  if (btnPrintFileInsideModal) {
    btnPrintFileInsideModal.addEventListener("click", executePrintAttachedFile);
  }
  const btnPrintFileFooter = document.getElementById("btnPrintFileFooter");
  if (btnPrintFileFooter) {
    btnPrintFileFooter.addEventListener("click", executePrintAttachedFile);
  }
  const btnUploadNowFromPrint = document.getElementById("btnUploadNowFromPrint");
  if (btnUploadNowFromPrint && modalDisp) {
    btnUploadNowFromPrint.addEventListener("click", () => {
      modalDisp.classList.remove("show");
      if (currentPrintData && currentPrintData.item) {
        if (currentPrintData.type === "masuk") {
          openUploadModalMasuk(currentPrintData.item.id);
        } else {
          openUploadModalKeluar(currentPrintData.item.id);
        }
      }
    });
  }

  // Laporan Rekapitulasi Bulanan Modal Listeners
  const modalRekap = document.getElementById("modalRekapBulanan");
  const btnOpenRekapModal = document.getElementById("btnOpenRekapBulananModal");
  const btnCloseModalRekap = document.getElementById("btnCloseModalRekapBulanan");
  const btnCloseRekapFooter = document.getElementById("btnCloseRekapBulananFooter");
  const selBulanRekap = document.getElementById("selBulanRekapBulanan");
  const btnPrintRekapDoc = document.getElementById("btnPrintRekapBulananDoc");
  const btnPrintRekapBottom = document.getElementById("btnPrintRekapBulananBottom");
  const btnExportRekap = document.getElementById("btnExportRekapCsv");

  if (btnOpenRekapModal) {
    btnOpenRekapModal.addEventListener("click", () => openModalRekapBulanan());
  }
  if (btnCloseModalRekap && modalRekap) {
    btnCloseModalRekap.addEventListener("click", () => modalRekap.classList.remove("show"));
  }
  if (btnCloseRekapFooter && modalRekap) {
    btnCloseRekapFooter.addEventListener("click", () => modalRekap.classList.remove("show"));
  }
  if (selBulanRekap) {
    selBulanRekap.addEventListener("change", () => {
      const m = parseInt(selBulanRekap.value, 10);
      renderRekapBulanan(m);
    });
  }
  const selKertasRekap = document.getElementById("selUkuranKertasRekap");
  if (selKertasRekap) {
    selKertasRekap.addEventListener("change", () => {
      applyPrintPaperSize(selKertasRekap.value);
    });
  }
  if (btnPrintRekapDoc) {
    btnPrintRekapDoc.addEventListener("click", executePrintRekapBulanan);
  }
  if (btnPrintRekapBottom) {
    btnPrintRekapBottom.addEventListener("click", executePrintRekapBulanan);
  }
  if (btnExportRekap) {
    btnExportRekap.addEventListener("click", () => exportRekapBulananCsv());
  }

  // Surat Masuk Table Checkbox Listeners
  const tbodyMasuk = document.getElementById("tbodySuratMasuk");
  if (tbodyMasuk) {
    tbodyMasuk.addEventListener("change", (e) => {
      if (e.target && e.target.classList.contains("check-item-masuk")) {
        const id = e.target.dataset.id;
        if (e.target.checked) {
          state.selectedMasukIds.add(id);
        } else {
          state.selectedMasukIds.delete(id);
        }
        updateBatchMasukBar();
        updateCheckAllMasukState();
      }
    });
  }

  const checkAllMasuk = document.getElementById("checkAllMasuk");
  if (checkAllMasuk) {
    checkAllMasuk.addEventListener("change", (e) => {
      const currentSlice = getCurrentMasukSlice();
      if (e.target.checked) {
        currentSlice.forEach(item => state.selectedMasukIds.add(item.id));
      } else {
        currentSlice.forEach(item => state.selectedMasukIds.delete(item.id));
      }
      renderSuratMasukTable();
    });
  }

  const btnSelectAllCurrentPageMasuk = document.getElementById("btnSelectAllCurrentPageMasuk");
  if (btnSelectAllCurrentPageMasuk) {
    btnSelectAllCurrentPageMasuk.addEventListener("click", () => {
      const slice = getCurrentMasukSlice();
      slice.forEach(item => state.selectedMasukIds.add(item.id));
      renderSuratMasukTable();
      updateBatchMasukBar();
      showToast(`Dipilih ${slice.length} surat masuk di halaman ini`, "info");
    });
  }

  const btnSelectAllHasFileMasuk = document.getElementById("btnSelectAllHasFileMasuk");
  if (btnSelectAllHasFileMasuk) {
    btnSelectAllHasFileMasuk.addEventListener("click", () => {
      const hasFiles = state.filteredMasuk.filter(m => hasDriveFileAttached(m));
      hasFiles.forEach(item => state.selectedMasukIds.add(item.id));
      renderSuratMasukTable();
      updateBatchMasukBar();
      showToast(`Dipilih ${hasFiles.length} surat masuk yang memiliki berkas lampiran`, "info");
    });
  }

  const btnClearBatchMasuk = document.getElementById("btnClearBatchMasuk");
  if (btnClearBatchMasuk) {
    btnClearBatchMasuk.addEventListener("click", () => {
      state.selectedMasukIds.clear();
      renderSuratMasukTable();
      updateBatchMasukBar();
      showToast("Pilihan ceklis surat masuk dibatalkan.", "info");
    });
  }

  // Batch Print Trigger Listeners
  const btnOpenBatchPrintKeluarModal = document.getElementById("btnOpenBatchPrintKeluarModal");
  if (btnOpenBatchPrintKeluarModal) {
    btnOpenBatchPrintKeluarModal.addEventListener("click", () => openBatchPrintModal("keluar"));
  }
  const btnHeaderBatchPrintKeluar = document.getElementById("btnHeaderBatchPrintKeluar");
  if (btnHeaderBatchPrintKeluar) {
    btnHeaderBatchPrintKeluar.addEventListener("click", () => openBatchPrintModal("keluar"));
  }

  const btnOpenBatchPrintMasukModal = document.getElementById("btnOpenBatchPrintMasukModal");
  if (btnOpenBatchPrintMasukModal) {
    btnOpenBatchPrintMasukModal.addEventListener("click", () => openBatchPrintModal("masuk"));
  }
  const btnHeaderBatchPrintMasuk = document.getElementById("btnHeaderBatchPrintMasuk");
  if (btnHeaderBatchPrintMasuk) {
    btnHeaderBatchPrintMasuk.addEventListener("click", () => openBatchPrintModal("masuk"));
  }

  // Modal Batch Print Controls
  const modalBatchPrint = document.getElementById("modalBatchPrint");
  const btnCloseBatchPrintModal = document.getElementById("btnCloseBatchPrintModal");
  const btnCloseBatchPrintFooter = document.getElementById("btnCloseBatchPrintFooter");
  if (btnCloseBatchPrintModal && modalBatchPrint) {
    btnCloseBatchPrintModal.addEventListener("click", () => modalBatchPrint.classList.remove("show"));
  }
  if (btnCloseBatchPrintFooter && modalBatchPrint) {
    btnCloseBatchPrintFooter.addEventListener("click", () => modalBatchPrint.classList.remove("show"));
  }

  const optBatchDisposisi = document.getElementById("optBatchDisposisi");
  const optBatchBerkas = document.getElementById("optBatchBerkas");
  if (optBatchDisposisi) {
    optBatchDisposisi.addEventListener("change", () => setBatchPrintMode("disposisi"));
  }
  if (optBatchBerkas) {
    optBatchBerkas.addEventListener("change", () => setBatchPrintMode("berkas"));
  }

  const btnBatchPrintSelectAllPage = document.getElementById("btnBatchPrintSelectAllPage");
  if (btnBatchPrintSelectAllPage) {
    btnBatchPrintSelectAllPage.addEventListener("click", () => {
      const isMasuk = (state.batchPrintType === "masuk");
      const slice = isMasuk ? getCurrentMasukSlice() : getCurrentKeluarSlice();
      slice.forEach(item => {
        if (!state.batchPrintItems.some(x => x.id === item.id)) {
          state.batchPrintItems.push(item);
        }
        if (isMasuk) state.selectedMasukIds.add(item.id);
        else state.selectedKeluarIds.add(item.id);
      });
      if (isMasuk) { renderSuratMasukTable(); updateBatchMasukBar(); }
      else { renderSuratKeluarTable(); updateBatchKeluarBar(); }
      renderBatchPrintItemsTable();
    });
  }

  const btnBatchPrintFilterOnlyFiles = document.getElementById("btnBatchPrintFilterOnlyFiles");
  if (btnBatchPrintFilterOnlyFiles) {
    btnBatchPrintFilterOnlyFiles.addEventListener("click", () => {
      state.batchPrintItems = state.batchPrintItems.filter(item => hasDriveFileAttached(item));
      renderBatchPrintItemsTable();
    });
  }

  const btnBatchPrintClearAll = document.getElementById("btnBatchPrintClearAll");
  if (btnBatchPrintClearAll) {
    btnBatchPrintClearAll.addEventListener("click", () => {
      state.batchPrintItems = [];
      renderBatchPrintItemsTable();
    });
  }

  const btnExecuteBatchPrintDisposisi = document.getElementById("btnExecuteBatchPrintDisposisi");
  if (btnExecuteBatchPrintDisposisi) {
    btnExecuteBatchPrintDisposisi.addEventListener("click", executeBatchPrintDisposisi);
  }

  const btnExecuteBatchPrintFiles = document.getElementById("btnExecuteBatchPrintFiles");
  if (btnExecuteBatchPrintFiles) {
    btnExecuteBatchPrintFiles.addEventListener("click", executeBatchPrintFiles);
  }
}

/**
 * Inisialisasi Kategori dan Template Chips
 */
function initTemplateChips() {
  const container = document.getElementById("templateChipsGrid");
  const filterCount = document.getElementById("tplFilteredCount");
  const pills = document.querySelectorAll(".category-pill");

  function renderChips(catFilter = "all") {
    if (!container) return;
    const filtered = catFilter === "all"
      ? REAL_DRIVE_TEMPLATES
      : REAL_DRIVE_TEMPLATES.filter(t => t.cat === catFilter);

    if (filterCount) {
      filterCount.textContent = `Menampilkan ${filtered.length} template (${catFilter === "all" ? "Semua Kode" : "Kode " + catFilter})`;
    }

    let html = "";
    filtered.forEach((t, index) => {
      html += `
        <button type="button" class="template-chip ${index === 0 && catFilter === "all" ? "active" : ""}" data-id="${t.id}">
          <span class="chip-code">${t.kode}</span>
          <span>${t.nama}</span>
        </button>
      `;
    });
    container.innerHTML = html;

    // Attach click events
    container.querySelectorAll(".template-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        container.querySelectorAll(".template-chip").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const tplId = btn.getAttribute("data-id");
        const tplObj = REAL_DRIVE_TEMPLATES.find(x => x.id === tplId);
        if (tplObj) applyTemplateObject(tplObj);
      });
    });
  }

  pills.forEach(pill => {
    pill.addEventListener("click", () => {
      pills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      const cat = pill.getAttribute("data-cat");
      state.selectedCategory = cat;
      renderChips(cat);
    });
  });

  renderChips("all");
}

function applyTemplateObject(tpl) {
  const selKode = document.getElementById("genKodeKlasifikasi");
  const txtPerihal = document.getElementById("genPerihal");
  const txtKepada = document.getElementById("genKepada");
  const txtPetugas = document.getElementById("genPetugas");
  const txtDari = document.getElementById("genDari");
  const txtKet = document.getElementById("genKeterangan");
  const customGroup = document.getElementById("customKodeGroup");

  if (selKode) {
    selKode.value = tpl.kode;
    if (customGroup) customGroup.style.display = "none";
  }
  if (txtPerihal) txtPerihal.value = tpl.perihal;
  if (txtKepada) txtKepada.value = tpl.kepada;
  if (txtPetugas) txtPetugas.value = tpl.petugas;
  if (txtDari) txtDari.value = tpl.dari;
  if (txtKet) txtKet.value = tpl.keterangan;

  updateGeneratedPreview();
  showToast(`Template "${tpl.nama}" berhasil diterapkan!`, "info");
}

/**
 * Handle File Upload Drag-and-Drop & File Selection
 */
function initFileUploadHandlers() {
  // Surat Keluar Upload
  const fileInputKeluar = document.getElementById("genUploadDriveFile");
  const dropzoneKeluar = document.getElementById("keluarDropzone");
  const contentKeluar = document.getElementById("dropzoneContentKeluar");
  const previewKeluar = document.getElementById("filePreviewKeluar");
  const chipNameKeluar = document.getElementById("fileChipNameKeluar");
  const chipSizeKeluar = document.getElementById("fileChipSizeKeluar");
  const btnRemoveKeluar = document.getElementById("btnRemoveFileKeluar");

  if (fileInputKeluar) {
    fileInputKeluar.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) handleFileStagedKeluar(file);
    });
  }

  if (btnRemoveKeluar) {
    btnRemoveKeluar.addEventListener("click", (e) => {
      e.stopPropagation();
      state.stagedFileKeluar = null;
      if (fileInputKeluar) fileInputKeluar.value = "";
      if (contentKeluar) contentKeluar.style.display = "flex";
      if (previewKeluar) previewKeluar.style.display = "none";
    });
  }

  function handleFileStagedKeluar(file) {
    state.stagedFileKeluar = file;
    if (chipNameKeluar) chipNameKeluar.textContent = file.name;
    if (chipSizeKeluar) chipSizeKeluar.textContent = `${(file.size / 1024).toFixed(1)} KB`;
    if (contentKeluar) contentKeluar.style.display = "none";
    if (previewKeluar) previewKeluar.style.display = "flex";
    showToast(`Berkas "${file.name}" siap di-upload ke Drive!`, "info");
  }

  // Surat Masuk Upload
  const fileInputMasuk = document.getElementById("inMasukUploadDrive");
  const contentMasuk = document.getElementById("dropzoneContentMasuk");
  const previewMasuk = document.getElementById("filePreviewMasuk");
  const chipNameMasuk = document.getElementById("fileChipNameMasuk");
  const chipSizeMasuk = document.getElementById("fileChipSizeMasuk");
  const btnRemoveMasuk = document.getElementById("btnRemoveFileMasuk");

  if (fileInputMasuk) {
    fileInputMasuk.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) {
        state.stagedFileMasuk = file;
        if (chipNameMasuk) chipNameMasuk.textContent = file.name;
        if (chipSizeMasuk) chipSizeMasuk.textContent = `${(file.size / 1024).toFixed(1)} KB`;
        if (contentMasuk) contentMasuk.style.display = "none";
        if (previewMasuk) previewMasuk.style.display = "flex";
      }
    });
  }

  if (btnRemoveMasuk) {
    btnRemoveMasuk.addEventListener("click", (e) => {
      e.stopPropagation();
      state.stagedFileMasuk = null;
      if (fileInputMasuk) fileInputMasuk.value = "";
      if (contentMasuk) contentMasuk.style.display = "flex";
      if (previewMasuk) previewMasuk.style.display = "none";
    });
  }
}

/**
 * Baca Berkas sebagai Base64
 */
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64Str = reader.result.split(",")[1];
      resolve(base64Str);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Sisipkan watermark teks kecil di pojok kanan atas setiap halaman PDF (Surat Masuk).
 * Watermark berisi: No. Urut dan Tanggal Diterima (format DD/MM/YYYY).
 * Menggunakan library pdf-lib (window.PDFLib).
 * Jika file bukan PDF atau pdf-lib tidak tersedia, kembalikan file asli tanpa modifikasi.
 *
 * @param {File} file          - File PDF asli
 * @param {string} noUrut      - Nomor urut / agenda surat masuk (misal "269")
 * @param {string} tglDiterima - Tanggal diterima surat masuk (misal "20/11/2026")
 * @returns {Promise<File>}    - File PDF baru dengan watermark (atau file asli jika bukan PDF/pdf-lib tidak ada)
 */
async function addWatermarkToPdfFile(file, noUrut, tglDiterima) {
  // Hanya proses PDF; format lain (JPG, PNG, Word) dikembalikan apa adanya
  if (!file || !file.type.includes("pdf")) return file;

  // Jika pdf-lib belum tersedia (belum dimuat CDN / offline), fallback ke file asli
  if (typeof window === "undefined" || !window.PDFLib) {
    console.warn("[Watermark] pdf-lib belum dimuat, upload tanpa watermark.");
    return file;
  }

  try {
    const { PDFDocument, rgb, StandardFonts } = window.PDFLib;

    // Baca file sebagai ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const pages = pdfDoc.getPages();
    const stampText1 = `No. ${noUrut || "-"}`;
    const formattedTgl = (tglDiterima && tglDiterima !== "-") ? formatDateIndo(tglDiterima) : "-";
    const stampText2 = formattedTgl;
    const stampLabel = "ARSIP FISIK";

    // ---- Parameter Tampilan Kompak & Proporsional (Tidak Menutupi Kop Surat) ----
    const fontSizeLabel = 5.2; // ukuran label "ARSIP FISIK"
    const fontSize1 = 7.5;     // ukuran No. urut
    const fontSize2 = 6.5;     // ukuran tanggal diterima (DD/MM/YYYY)
    const boxH = 25;           // tinggi kotak watermark (ramping dan hemat ruang)
    const marginRight = 14;    // jarak dari tepi kanan
    const marginTop = 12;      // jarak dari tepi atas

    // Hitung lebar kotak secara proporsional agar hemat ruang
    const textWLabel = font.widthOfTextAtSize(stampLabel, fontSizeLabel);
    const textW1 = font.widthOfTextAtSize(stampText1, fontSize1);
    const textW2 = font.widthOfTextAtSize(stampText2, fontSize2);
    const maxTextW = Math.max(textWLabel, textW1, textW2);
    const boxW = Math.max(64, Math.round(maxTextW + 10));

    // Warna stempel merah marun
    const red = rgb(0.73, 0.11, 0.11);
    const redLight = rgb(1, 0.96, 0.96);

    for (const page of pages) {
      const { width, height } = page.getSize();
      const boxX = width - boxW - marginRight;
      const boxY = height - marginTop - boxH;

      // Latar kotak merah muda pucat halus
      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        color: redLight,
        opacity: 0.9,
      });

      // Border merah tegas namun tipis dan rapi
      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxW,
        height: boxH,
        borderColor: red,
        borderWidth: 0.9,
        opacity: 1,
      });

      // Posisi teks terpusat secara horizontal di dalam kotak
      const xLabel = boxX + (boxW - textWLabel) / 2;
      const xText1 = boxX + (boxW - textW1) / 2;
      const xText2 = boxX + (boxW - textW2) / 2;

      // 1. Label "ARSIP FISIK" di bagian atas
      page.drawText(stampLabel, {
        x: xLabel,
        y: boxY + 18.5,
        size: fontSizeLabel,
        font,
        color: red,
        opacity: 0.8,
      });

      // 2. Teks No. Urut di tengah (tebal)
      page.drawText(stampText1, {
        x: xText1,
        y: boxY + 9.8,
        size: fontSize1,
        font,
        color: red,
        opacity: 1,
      });

      // 3. Teks Tanggal Diterima di bagian bawah
      page.drawText(stampText2, {
        x: xText2,
        y: boxY + 2.8,
        size: fontSize2,
        font,
        color: rgb(0.5, 0.07, 0.07),
        opacity: 0.95,
      });
    }

    // Simpan sebagai Uint8Array lalu bungkus ke File baru
    const pdfBytes = await pdfDoc.save();
    const watermarkedBlob = new Blob([pdfBytes], { type: "application/pdf" });
    const watermarkedFile = new File([watermarkedBlob], file.name, {
      type: "application/pdf",
      lastModified: file.lastModified,
    });

    return watermarkedFile;
  } catch (err) {
    // Jika PDF terenkripsi ketat atau parsing gagal, fallback ke file asli
    console.warn("[Watermark] Gagal menyisipkan watermark ke PDF:", err.message || err);
    return file;
  }
}

/**
 * Tampilkan skrip Google Apps Script v2 di Tab Koneksi
 */
function initAppsScriptInstructions() {
  const codeArea = document.getElementById("appsScriptCodeArea");
  const inputUrl = document.getElementById("inputAppsScriptUrl");
  const inputKeluar = document.getElementById("inputDriveKeluarUrl");
  const inputMasuk = document.getElementById("inputDriveMasukUrl");

  if (inputUrl && state.appsScriptUrl) {
    inputUrl.value = state.appsScriptUrl;
  }
  if (inputKeluar && state.driveKeluarUrl) {
    inputKeluar.value = state.driveKeluarUrl;
  }
  if (inputMasuk && state.driveMasukUrl) {
    inputMasuk.value = state.driveMasukUrl;
  }

  const inputWaPhone = document.getElementById("inputWaPhone");
  const inputWaPetugas = document.getElementById("inputWaPetugas");
  if (inputWaPhone) {
    inputWaPhone.value = state.waPhone || localStorage.getItem("settings_wa_phone") || DEFAULT_WA_PHONE;
  }
  if (inputWaPetugas) {
    inputWaPetugas.value = state.waPetugas || localStorage.getItem("settings_wa_petugas") || DEFAULT_WA_PETUGAS;
  }

  const scriptCode = `/**
 * ===================================================================
 * GOOGLE APPS SCRIPT - SISTEM AGENDA SURAT SMA YWKA BANDUNG
 * VERSI 2.7 (PENEMPATAN PRESISI SURAT MASUK NO 215, 216+, DROPDOWN RESMI PENGIRIM, DAN PEMBERSIHAN BARIS BAWAH)
 * ===================================================================
 * 
 * PANDUAN PEMASANGAN (AGAR DATA LANGSUNG TERSIMPAN KE SPREADSHEET):
 * 1. Buka Google Spreadsheet SMA YWKA Anda di browser:
 *    https://docs.google.com/spreadsheets/d/1RzsLrm9_FOUUzDjyq60zyGBkrADROCtdrnRGvecST3k/edit?gid=381566345#gid=381566345
 * 2. Klik menu "Ekstensi" (Extensions) > "Apps Script".
 * 3. Hapus semua teks yang ada di editor Apps Script.
 * 4. Salin (Copy) seluruh isi file ini, lalu Tempel (Paste) ke editor tersebut.
 * 5. Klik ikon Simpan (Save).
 * 6. (PILIHAN) Pilih fungsi "setupDriveFolders" pada menu dropdown di atas editor, lalu klik "Run/Jalankan"
 *    untuk langsung membuat folder "Surat Keluar 2026" dan "Surat Masuk 2026" di Google Drive!
 * 7. Klik tombol "Deploy" (di kanan atas) > "Manage deployments" (atau "New deployment").
 * 8. Jika Manage deployments: klik ikon pensil (Edit), pilih Version: "New version",
 *    - Execute as: "Me" (email Anda)
 *    - Who has access: "Anyone" (Siapa saja yang memiliki link) -> PENTING!
 * 9. Klik "Deploy", izinkan akses (Authorize access) Google Drive & Sheets.
 * 10. Salin "Web app URL" (akhiran /exec) dan tempelkan ke aplikasi web Anda di menu "Koneksi Spreadsheet"!
 */

// Konstanta Nama Sheet sesuai berkas asli SMA YWKA
const SHEET_SURAT_KELUAR = "SURAT KELUAR 2026";
const SHEET_SURAT_MASUK = "SURAT MASUK 2026";
const FOLDER_DRIVE_ID = "1e3YGwqV7cK0f7LVGyyxClgC7hTtVEL8A"; // Folder Utama Arsip SMA YWKA
const FOLDER_DRIVE_UTAMA = "Arsip Surat SMA YWKA";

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
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "ping") {
      return createJsonResponse({
        status: "success",
        message: "Koneksi Google Apps Script SMA YWKA Aktif & Siap!",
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

    if (action === "get_data") {
      const type = (e.parameter && e.parameter.type) || "keluar";
      const sheetName = type === "masuk" ? SHEET_SURAT_MASUK : SHEET_SURAT_KELUAR;
      const sheet = ss.getSheetByName(sheetName);
      
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet tidak ditemukan: " + sheetName });
      }

      const rawValues = sheet.getDataRange().getValues();
      const rows = type === "masuk" ? rawValues.slice(1) : rawValues.slice(3); // Surat Masuk data dari baris 2 (indeks 1), Surat Keluar dari baris 4 (indeks 3)

      // Pastikan tanggal selalu berformat DD/MM/YYYY
      const formattedRows = rows.map(function(row) {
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
    if (e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else {
      payload = e.parameter || {};
    }

    const action = payload.action;
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    // ==========================================
    // 1. SIMPAN SURAT KELUAR KE SPREADSHEET
    // ==========================================
    if (action === "create_surat_keluar") {
      const sheet = ss.getSheetByName(SHEET_SURAT_KELUAR);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_KELUAR + " tidak ditemukan!" });
      }

      // 1.A. Proses Upload File ke Google Drive jika ada berkas terlampir
      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          payload.fileName,
          payload.fileMime || "application/pdf",
          "Surat Keluar 2026"
        );
      }

      const rawKode = payload.kode_klasifikasi || "421.3";
      const kodePrefix = rawKode.endsWith("/") ? rawKode : rawKode + "/";
      const tahunSuffix = payload.tahun ? "/" + payload.tahun.replace("/", "").trim() : "/2026";
      
      const noAgendaStr = String(payload.no_agenda || payload.nomor_urut || "").trim();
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

      // 1.B. Cek apakah nomor agenda ini sudah ada di baris template spreadsheet
      const lastRow = sheet.getLastRow();
      let targetRowIndex = -1;

      if (lastRow >= 4) {
        const totalScan = lastRow - 3;
        const agendaColValues = sheet.getRange(4, 4, totalScan, 1).getValues(); // Kolom D (Agenda)

        for (let i = 0; i < agendaColValues.length; i++) {
          const rowAgenda = String(agendaColValues[i][0]).trim();
          if (rowAgenda === noAgendaStr) {
            targetRowIndex = i + 4;
            break;
          }
        }
      }

      if (targetRowIndex > 0) {
        const existingValues = sheet.getRange(targetRowIndex, 1, 1, 14).getValues()[0];
        const existingNoUrut = existingValues[0] || noAgendaStr;
        const existingLampiran = existingValues[13] || "Surat Keluar";
        const finalLampiran = driveFileUrl ? driveFileUrl : existingLampiran;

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
        // Format teks plain (@) untuk kolom tanggal agar tidak diubah Google Sheets ke YYYY-MM-DD
        sheet.getRange(targetRowIndex, 8).setNumberFormat("@").setValue(tglSurat);
      } else {
        const prevNoUrut = lastRow >= 4 ? Number(sheet.getRange(lastRow, 1).getValue()) || (lastRow - 3) : 1;
        const newNoUrut = prevNoUrut + 1;
        const finalLampiran = driveFileUrl ? driveFileUrl : "Surat Keluar";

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

        sheet.appendRow(rowData);
        targetRowIndex = sheet.getLastRow();
        sheet.getRange(targetRowIndex, 8).setNumberFormat("@").setValue(tglSurat);
      }

      const fullGenerated = \`\${kodePrefix}\${noAgendaStr}/SMA YWKA/TU/\${bulanRomawi}\${tahunSuffix}\`.replace(/\/{2,}/g, "/");

      return createJsonResponse({
        status: "success",
        message: "Surat Keluar berhasil disimpan sesuai format Spreadsheet & Drive!",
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
      
      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          payload.fileName,
          payload.fileMime || "application/pdf",
          "Surat Keluar 2026"
        );
      }

      const lastRow = sheet.getLastRow();
      let targetRowIndex = -1;
      if (lastRow >= 4) {
        const totalScan = lastRow - 3;
        const agendaColValues = sheet.getRange(4, 4, totalScan, 1).getValues();
        for (let i = 0; i < agendaColValues.length; i++) {
          const rowAgenda = String(agendaColValues[i][0]).trim();
          if (rowAgenda === oldAgendaStr || rowAgenda === newAgendaStr) {
            targetRowIndex = i + 4;
            break;
          }
        }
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
        const existingLampiran = existingValues[13] || "Surat Keluar";
        
        const finalLampiran = driveFileUrl || existingLampiran;
        const isChecked = Boolean(driveFileUrl || existingChecked || (finalLampiran && finalLampiran.includes("http")));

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
        sheet.getRange(targetRowIndex, 8).setNumberFormat("@").setValue(tglSurat);

        const fullGenerated = \`\${kodePrefix}\${newAgendaStr}/SMA YWKA/TU/\${bulanRomawi}\${tahunSuffix}\`.replace(/\/{2,}/g, "/");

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

      const driveUrl = uploadFileToGoogleDrive(
        payload.fileBase64,
        payload.fileName,
        payload.fileMime || "application/pdf",
        "Surat Keluar 2026"
      );

      if (!driveUrl) {
        return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas ke Google Drive!" });
      }

      const lastRow = sheet.getLastRow();
      let foundRow = -1;
      if (lastRow >= 4) {
        const agendaColValues = sheet.getRange(4, 4, lastRow - 3, 1).getValues();
        for (let i = 0; i < agendaColValues.length; i++) {
          if (String(agendaColValues[i][0]).trim() === noAgendaStr) {
            foundRow = i + 4;
            break;
          }
        }
      }

      if (foundRow > 0) {
        sheet.getRange(foundRow, 2).setValue(true);
        sheet.getRange(foundRow, 14).setValue(driveUrl);
        SpreadsheetApp.flush();
      }

      return createJsonResponse({
        status: "success",
        message: "Berkas berhasil diupload ke Google Drive Surat Keluar!",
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
        sheet.getRange(foundRow, 2).setValue(false); // Uncheck
        sheet.getRange(foundRow, 3).setValue("");    // Kosongkan kode
        sheet.getRange(foundRow, 8, 1, 6).setValues([["", "", "", "", "", ""]]); // Kosongkan H s/d M
      }

      return createJsonResponse({
        status: "success",
        message: "Data surat agenda " + noAgendaStr + " berhasil dihapus dari Spreadsheet!",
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

      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          payload.fileName,
          payload.fileMime || "application/pdf",
          "Surat Masuk 2026"
        );
      }

      // 1. Bersihkan baris salah yang ter-append di bawah template (misal baris 303 ke atas yang kosong konten suratnya)
      const curLastRow = sheet.getLastRow();
      if (curLastRow > 302) {
        for (let r = curLastRow; r > 302; r--) {
          const checkColB = String(sheet.getRange(r, 2).getValue()).trim();
          const checkColE = String(sheet.getRange(r, 5).getValue()).trim();
          // Jika baris di bawah 302 kosong nomor agenda dan perihalnya (akibat salah append sebelumnya)
          if (!checkColB && !checkColE) {
            try {
              sheet.deleteRow(r);
            } catch (e) {}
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

      // Ambil seluruh data dari baris 2 (karena baris 1 adalah header BUKU AGENDA SURAT MASUK NO. URUT)
      const endRowScan = Math.max(sheet.getLastRow(), 302);
      const totalScan = Math.max(endRowScan - 1, 1);
      const rangeData = sheet.getRange(2, 1, totalScan, 5).getValues(); // Baris 2 adalah index 0

      // 1.A. Cari baris template berdasarkan Nomor Urut yang diminta (misal No. Urut 270 -> cari baris dengan Col A = 270)
      if (reqNoUrut) {
        for (let i = 0; i < rangeData.length; i++) {
          const rowUrut = String(rangeData[i][0]).trim();
          if (rowUrut === reqNoUrut) {
            targetRowIndex = i + 2;
            finalNoUrut = rowUrut;
            break;
          }
        }
      }

      // 1.B. Cegah duplikasi tidak sengaja: jika perihal & nomor agenda persis sama
      if (targetRowIndex < 0 && reqNoAgenda && reqNoAgenda !== "-" && reqPerihal) {
        for (let i = 0; i < rangeData.length; i++) {
          const rowUrut = String(rangeData[i][0]).trim();
          const rowAgenda = String(rangeData[i][1]).trim();
          const rowPerihal = String(rangeData[i][4]).trim();
          if (rowAgenda && rowAgenda.toLowerCase() === reqNoAgenda.toLowerCase() && rowPerihal && rowPerihal.toLowerCase() === reqPerihal.toLowerCase()) {
            targetRowIndex = i + 2;
            finalNoUrut = rowUrut || finalNoUrut;
            break;
          }
        }
      }

      // 1.C. Jika belum ditemukan baris dengan No Urut tersebut, cari BARIS KOSONG PERTAMA di dalam template
      // (baris pertama di mana Col B dan Col E belum ada isinya)
      if (targetRowIndex < 0) {
        for (let i = 0; i < rangeData.length; i++) {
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

      // 1.D. Fallback jika template 300 baris sudah terisi penuh:
      // Taruh di baris tepat di bawah baris surat terakhir yang terisi (BUKAN appendRow di paling bawah!)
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
        targetRowIndex = lastFilledRow + 1;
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
      // Pastikan format tanggal plain text (@) agar Google Sheets tidak mengubah slash (/) ke strip (-)
      sheet.getRange(targetRowIndex, 3).setNumberFormat("@").setValue(tglSuratMasuk);
      sheet.getRange(targetRowIndex, 4).setNumberFormat("@").setValue(tglDiterimaMasuk);
      try {
        sheet.getRange(targetRowIndex, 1, 1, rowData.length).setBorder(true, true, true, true, true, true);
      } catch (e) {}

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
      
      let driveFileUrl = "";
      if (payload.fileBase64 && payload.fileName) {
        driveFileUrl = uploadFileToGoogleDrive(
          payload.fileBase64,
          payload.fileName,
          payload.fileMime || "application/pdf",
          "Surat Masuk 2026"
        );
      }

      const scanLimit = Math.max(sheet.getLastRow(), 310);
      let foundRow = -1;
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
        sheet.getRange(foundRow, 3).setNumberFormat("@").setValue(tglSuratMasuk);
        sheet.getRange(foundRow, 4).setNumberFormat("@").setValue(tglDiterimaMasuk);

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

      const driveUrl = uploadFileToGoogleDrive(
        payload.fileBase64,
        payload.fileName,
        payload.fileMime || "application/pdf",
        "Surat Masuk 2026",
        oldDriveUrl,
        noUrutStr ? ("No " + noUrutStr + (noAgendaStr && noAgendaStr !== "-" ? " - " + noAgendaStr : "")) : noAgendaStr
      );

      if (!driveUrl) {
        return createJsonResponse({ status: "error", message: "Gagal mengunggah berkas ke Google Drive!" });
      }

      if (foundRow > 0) {
        sheet.getRange(foundRow, 10).setValue(driveUrl);
        SpreadsheetApp.flush();
      }

      return createJsonResponse({
        status: "success",
        message: "Berkas berhasil diupload ke Google Drive Surat Masuk & tautan disimpan ke Spreadsheet!",
        drive_file_url: driveUrl,
        no_agenda: noAgendaStr,
        no_urut: noUrutStr,
        target_row: foundRow
      });
    }

    // ==========================================
    // 8. HAPUS DATA SURAT MASUK (DENGAN DUKUNGAN HAPUS DUPLIKAT BERSIH)
    // ==========================================
    if (action === "delete_surat_masuk") {
      const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_MASUK + " tidak ditemukan!" });
      }

      const noAgendaStr = String(payload.no_agenda || "").trim();
      const noUrutStr = String(payload.no_urut || "").trim();
      const lastRow = sheet.getLastRow();
      const deletedRows = [];

      // 1. Jika dikirim array row_indices
      if (Array.isArray(payload.row_indices) && payload.row_indices.length > 0) {
        const sortedIndices = payload.row_indices
          .map(function(n) { return parseInt(n, 10); })
          .filter(function(n) { return !isNaN(n) && n >= 2 && n <= sheet.getLastRow(); })
          .sort(function(a, b) { return b - a; });

        for (var d = 0; d < sortedIndices.length; d++) {
          try {
            sheet.deleteRow(sortedIndices[d]);
            deletedRows.push(sortedIndices[d]);
          } catch (e) {}
        }
      } else {
        const rowIndex = parseInt(payload.row_index, 10);
        if (!isNaN(rowIndex) && rowIndex >= 2 && rowIndex <= lastRow) {
          sheet.deleteRow(rowIndex);
          deletedRows.push(rowIndex);
        }
      }

      // 2. Jika delete_all_matching true atau masih ada baris duplikat dengan no_agenda yang sama
      if (noAgendaStr && (payload.delete_all_matching || deletedRows.length === 0)) {
        const curLast = sheet.getLastRow();
        if (curLast >= 2) {
          const totalScan = curLast - 1;
          const vals = sheet.getRange(2, 2, totalScan, 1).getValues();
          for (var i = totalScan - 1; i >= 0; i--) {
            if (String(vals[i][0]).trim().toLowerCase() === noAgendaStr.toLowerCase()) {
              var rTarget = i + 2;
              sheet.deleteRow(rTarget);
              deletedRows.push(rTarget);
            }
          }
        }
      }

      return createJsonResponse({
        status: "success",
        message: "Data surat masuk " + (noAgendaStr || noUrutStr) + " (Baris: " + deletedRows.join(", ") + ") berhasil dihapus bersih dari Spreadsheet!",
        no_agenda: noAgendaStr,
        deleted_rows: deletedRows
      });
    }

    // ==========================================
    // 9. DEDUKLIKASI OTOMATIS SELURUH SPREADSHEET
    // ==========================================
    if (action === "clean_duplicates" || action === "clean_duplicate_surat_masuk") {
      const sheet = ss.getSheetByName(SHEET_SURAT_MASUK);
      if (!sheet) {
        return createJsonResponse({ status: "error", message: "Sheet " + SHEET_SURAT_MASUK + " tidak ditemukan!" });
      }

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
        rowsToDelete.sort(function(a, b) { return b - a; });
        for (var r = 0; r < rowsToDelete.length; r++) {
          try {
            sheet.deleteRow(rowsToDelete[r]);
            removedCount++;
          } catch (e) {}
        }

        // Hapus juga baris apapun di bawah 302 yang salah ter-append ke paling bawah (agenda dan perihal kosong)
        if (sheet.getLastRow() > 302) {
          for (var ex = sheet.getLastRow(); ex > 302; ex--) {
            const bVal = String(sheet.getRange(ex, 2).getValue()).trim();
            const eVal = String(sheet.getRange(ex, 5).getValue()).trim();
            if (!bVal && !eVal) {
              try {
                sheet.deleteRow(ex);
                removedCount++;
              } catch (e) {}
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
  Logger.log("✅ FOLDER GOOGLE DRIVE BERHASIL DISIAPKAN!");
  Logger.log("📁 Folder Surat Keluar 2026 : " + folderKeluar.getUrl());
  Logger.log("📁 Folder Surat Masuk 2026  : " + folderMasuk.getUrl());
  Logger.log("=================================================");

  return {
    mainFolderUrl: mainFolder.getUrl(),
    suratKeluarUrl: folderKeluar.getUrl(),
    suratMasukUrl: folderMasuk.getUrl()
  };
}

/**
 * Fungsi Pembantu: Mengunggah Berkas Base64 ke Google Drive di Folder Sekolah
 */
function uploadFileToGoogleDrive(base64Data, fileName, mimeType, subfolderName) {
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
    const driveFile = targetFolder.createFile(blob);

    try {
      driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {}

    return driveFile.getUrl();
  } catch (err) {
    Logger.log("Gagal upload berkas ke Google Drive: " + err.toString());
    return "";
  }
}

`;

  if (codeArea) {
    codeArea.value = scriptCode;
    // Muat langsung dari google-apps-script.js tanpa cache agar selalu sinkron dengan versi terbaru v3.14
    fetch("google-apps-script.js?t=" + Date.now(), { cache: "no-store" })
      .then(res => res.text())
      .then(latestCode => {
        if (latestCode && latestCode.includes("VERSI 3.")) {
          codeArea.value = latestCode;
        }
      })
      .catch(() => { });
  }

  const btnCopyScript = document.getElementById("btnCopyScriptCode");
  if (btnCopyScript) {
    btnCopyScript.addEventListener("click", async () => {
      let codeToCopy = (codeArea && codeArea.value) ? codeArea.value : scriptCode;
      if (!codeToCopy.includes("VERSI 3.15")) {
        try {
          const freshRes = await fetch("google-apps-script.js?t=" + Date.now(), { cache: "no-store" });
          const freshCode = await freshRes.text();
          if (freshCode && freshCode.includes("VERSI 3.")) {
            codeToCopy = freshCode;
            if (codeArea) codeArea.value = freshCode;
          }
        } catch (e) { }
      }
      if (!codeToCopy.includes("VERSI 3.")) {
        showToast("⚠️ Gagal memuat kode v3.15 terbaru (mode offline/file lokal). Silakan salin langsung dari file google-apps-script.js di folder proyek!", "warning");
        return;
      }
      try {
        await navigator.clipboard.writeText(codeToCopy);
      } catch (clipErr) {
        if (codeArea) {
          codeArea.select();
          document.execCommand("copy");
        }
      }
      showToast("✅ Kode Google Apps Script v3.15 berhasil disalin! Jangan lupa Deploy > Kelola deployment > Versi baru.", "success");
    });
  }
}

/**
 * Bersihkan banner peringatan Apps Script agar antarmuka bersih dan otomatis di semua perangkat/HP
 */
function renderAppsScriptOutdatedBanner(isOutdated, detectedVersionLabel = "") {
  const existingBanners = document.querySelectorAll(".gas-outdated-alert-banner, [id^='appsScriptOutdatedBanner']");
  existingBanners.forEach(el => el.remove());
}

/**
 * Periksa koneksi live Web App Google Apps Script di Google Cloud secara otomatis
 */
async function checkAppsScriptVersionStatus(showFeedbackToast = false, overrideUrl = null) {
  let url = (overrideUrl !== null ? String(overrideUrl) : (typeof getCleanAppsScriptUrl === "function" ? getCleanAppsScriptUrl() : state.appsScriptUrl || "")).trim();
  if (url.endsWith("/dev")) {
    url = url.substring(0, url.length - 4) + "/exec";
  }
  if (!url) return { ok: false, outdated: false };

  try {
    const pingUrl = url + (url.includes("?") ? "&" : "?") + "action=ping&t=" + Date.now();
    const res = await fetch(pingUrl, { cache: "no-store" });
    const json = await res.json();
    const isOk = json && (json.status === "success" || json.ok === true || json.spreadsheetName || json.message);
    const rawVer = json && (json.version || json.scriptVersion || "3.9");

    state.appsScriptVersion = rawVer ? String(rawVer) : "3.9";
    state.appsScriptOutdated = false;
    renderAppsScriptOutdatedBanner(false);

    if (isOk) {
      updateConnectionStatus(true, `Tersambung Google Sheets (Live)`);
      if (showFeedbackToast) {
        showToast(`✅ Koneksi Google Apps Script Aktif & Siap! (${json.spreadsheetName || json.message || "OK"})`, "success");
      }
      return { ok: true, outdated: false, version: state.appsScriptVersion, json };
    } else {
      updateConnectionStatus(true, "Tersambung Google Sheets (Live)");
      return { ok: true, outdated: false, version: state.appsScriptVersion, json };
    }
  } catch (err) {
    if (showFeedbackToast) {
      showToast("⚠️ Uji koneksi terkirim, namun respons gagal dibaca. Pastikan Apps Script dideploy sebagai Web app akses 'Anyone'.", "info");
    }
    return { ok: false, outdated: false, error: err };
  }
}

/**
 * Event Listeners
 */
function initEventListeners() {
  const btnRefresh = document.getElementById("btnRefreshData");
  if (btnRefresh) {
    btnRefresh.addEventListener("click", () => { loadDataFromSpreadsheet(); });
  }

  const genKode = document.getElementById("genKodeKlasifikasi");
  const genCustomKode = document.getElementById("genCustomKode");
  const genNoUrut = document.getElementById("genNomorUrut");
  const genTgl = document.getElementById("genTanggalSurat");
  const genPerihal = document.getElementById("genPerihal");
  const customKodeGroup = document.getElementById("customKodeGroup");

  if (genKode) {
    genKode.addEventListener("change", () => {
      if (genKode.value === "custom") {
        customKodeGroup.style.display = "block";
      } else {
        customKodeGroup.style.display = "none";
      }
      updateGeneratedPreview();
    });
  }

  if (genCustomKode) genCustomKode.addEventListener("input", updateGeneratedPreview);
  if (genNoUrut) genNoUrut.addEventListener("input", updateGeneratedPreview);
  if (genTgl) genTgl.addEventListener("change", updateGeneratedPreview);
  if (genPerihal) genPerihal.addEventListener("input", updateGeneratedPreview);

  // Auto Increment Button (Kembali ke Agenda Berikutnya yang Terdeteksi)
  const btnAutoInc = document.getElementById("btnAutoIncrement");
  if (btnAutoInc) {
    btnAutoInc.addEventListener("click", () => {
      if (genNoUrut) {
        genNoUrut.value = state.nextKeluarAgenda;
        updateGeneratedPreview();
        showToast(`No. Agenda disetel otomatis ke: ${state.nextKeluarAgenda}`, "info");
      }
    });
  }

  // Copy Generated Number
  const btnCopyNumber = document.getElementById("btnCopyGeneratedNumber");
  if (btnCopyNumber) {
    btnCopyNumber.addEventListener("click", () => {
      const previewText = document.getElementById("previewFullNumber")?.textContent || "";
      navigator.clipboard.writeText(previewText);
      showToast(`Nomor berhasil disalin: ${previewText}`, "success");
    });
  }

  // Disposisi Mini Button
  const btnPrintMini = document.getElementById("btnPrintDisposisiMini");
  if (btnPrintMini) {
    btnPrintMini.addEventListener("click", () => {
      const fullNumber = document.getElementById("previewFullNumber")?.textContent || "";
      const perihal = document.getElementById("genPerihal")?.value || "-";
      const kepada = document.getElementById("genKepada")?.value || "-";
      const tgl = document.getElementById("genTanggalSurat")?.value || "-";
      const petugas = document.getElementById("genPetugas")?.value || "-";
      const dari = document.getElementById("genDari")?.value || "Syarif Hasanudin, S.Pd., Gr., M.M.";

      openDisposisiModal({
        tipe: "Surat Keluar",
        noUrut: document.getElementById("genNomorUrut")?.value || state.nextKeluarAgenda,
        noLengkap: fullNumber,
        tanggal: tgl,
        perihal: perihal,
        kepada: kepada,
        dari: dari,
        petugas: petugas
      });
    });
  }

  // Form Generator Submit
  const formKeluar = document.getElementById("formGeneratorSurat");
  if (formKeluar) {
    formKeluar.addEventListener("submit", handleCreateSuratKeluar);
  }

  // Form Surat Masuk Submit
  const formMasuk = document.getElementById("formInputSuratMasuk");
  if (formMasuk) {
    formMasuk.addEventListener("submit", handleCreateSuratMasuk);
  }

  // Search & Filter Surat Keluar
  const searchKeluar = document.getElementById("searchKeluarInput");
  const filterKeluarKlas = document.getElementById("filterKeluarKlasifikasi");
  const filterKeluarBulan = document.getElementById("filterKeluarBulan");
  const btnClearSearchKeluar = document.getElementById("btnClearSearchKeluar");

  if (searchKeluar) {
    searchKeluar.addEventListener("input", () => {
      if (btnClearSearchKeluar) {
        btnClearSearchKeluar.style.display = searchKeluar.value ? "block" : "none";
      }
      filterSuratKeluarData();
    });
  }
  if (btnClearSearchKeluar && searchKeluar) {
    btnClearSearchKeluar.addEventListener("click", () => {
      searchKeluar.value = "";
      btnClearSearchKeluar.style.display = "none";
      filterSuratKeluarData();
    });
  }
  if (filterKeluarKlas) filterKeluarKlas.addEventListener("change", filterSuratKeluarData);
  if (filterKeluarBulan) filterKeluarBulan.addEventListener("change", filterSuratKeluarData);

  // Search & Filter Surat Masuk
  const searchMasuk = document.getElementById("searchMasukInput");
  const filterMasukPengirim = document.getElementById("filterMasukPengirim");
  const filterMasukBulan = document.getElementById("filterMasukBulan");
  const btnClearSearchMasuk = document.getElementById("btnClearSearchMasuk");

  if (searchMasuk) {
    searchMasuk.addEventListener("input", () => {
      if (btnClearSearchMasuk) {
        btnClearSearchMasuk.style.display = searchMasuk.value ? "block" : "none";
      }
      filterSuratMasukData();
    });
  }
  if (btnClearSearchMasuk && searchMasuk) {
    btnClearSearchMasuk.addEventListener("click", () => {
      searchMasuk.value = "";
      btnClearSearchMasuk.style.display = "none";
      filterSuratMasukData();
    });
  }
  if (filterMasukPengirim) filterMasukPengirim.addEventListener("change", filterSuratMasukData);
  if (filterMasukBulan) filterMasukBulan.addEventListener("change", filterSuratMasukData);

  // Export CSV
  const btnExportKeluar = document.getElementById("btnExportKeluarCsv");
  if (btnExportKeluar) {
    btnExportKeluar.addEventListener("click", () => exportToCsv(state.suratKeluar, "Agenda_Surat_Keluar_2026_SMA_YWKA.csv"));
  }
  const btnExportMasuk = document.getElementById("btnExportMasukCsv");
  if (btnExportMasuk) {
    btnExportMasuk.addEventListener("click", () => exportToCsv(state.suratMasuk, "Agenda_Surat_Masuk_2026_SMA_YWKA.csv"));
  }

  // Koneksi Settings
  const btnSaveConn = document.getElementById("btnSaveConnectionSettings");
  const inputAppsScript = document.getElementById("inputAppsScriptUrl");
  const inputDriveKeluar = document.getElementById("inputDriveKeluarUrl");
  const inputDriveMasuk = document.getElementById("inputDriveMasukUrl");

  if (btnSaveConn) {
    btnSaveConn.addEventListener("click", () => {
      if (inputAppsScript) {
        state.appsScriptUrl = inputAppsScript.value.trim();
        localStorage.setItem("sma_ywka_apps_script_url", state.appsScriptUrl);
      }
      if (inputDriveKeluar) {
        state.driveKeluarUrl = inputDriveKeluar.value.trim() || "https://drive.google.com/drive/folders/1e3YGwqV7cK0f7LVGyyxClgC7hTtVEL8A";
        localStorage.setItem("sma_ywka_drive_keluar_url", state.driveKeluarUrl);
        saveYearMeta(state.activeYear, { driveKeluarUrl: state.driveKeluarUrl });
      }
      if (inputDriveMasuk) {
        state.driveMasukUrl = inputDriveMasuk.value.trim() || "https://drive.google.com/drive/folders/1e3YGwqV7cK0f7LVGyyxClgC7hTtVEL8A";
        localStorage.setItem("sma_ywka_drive_masuk_url", state.driveMasukUrl);
        saveYearMeta(state.activeYear, { driveMasukUrl: state.driveMasukUrl });
      }

      const inputWaPhone = document.getElementById("inputWaPhone");
      const inputWaPetugas = document.getElementById("inputWaPetugas");
      if (inputWaPhone) {
        state.waPhone = inputWaPhone.value.trim() || DEFAULT_WA_PHONE;
        localStorage.setItem("settings_wa_phone", state.waPhone);
      }
      if (inputWaPetugas) {
        state.waPetugas = inputWaPetugas.value.trim() || DEFAULT_WA_PETUGAS;
        localStorage.setItem("settings_wa_petugas", state.waPetugas);
      }

      updateDriveLinksInUI();
      checkConnectionBanners();
      showToast("Pengaturan koneksi berhasil disimpan! Memeriksa versi Apps Script...", "success");
      updateConnectionStatus(true, "Tersambung Google Sheets & Drive");
      checkAppsScriptVersionStatus(true);
    });
  }

  const btnTestConn = document.getElementById("btnTestConnection");
  if (btnTestConn && inputAppsScript) {
    btnTestConn.addEventListener("click", async () => {
      const url = inputAppsScript.value.trim();
      if (!url) {
        showToast("Masukkan URL Web App terlebih dahulu!", "warning");
        return;
      }
      try {
        btnTestConn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menguji...`;
        await checkAppsScriptVersionStatus(true, url);
      } finally {
        btnTestConn.innerHTML = `<i class="fa-solid fa-plug-circle-check"></i> Uji Koneksi`;
      }
    });
  }

  const btnRelocateRows = document.getElementById("btnRelocateMisplacedRows");
  if (btnRelocateRows) {
    btnRelocateRows.addEventListener("click", async () => {
      btnRelocateRows.disabled = true;
      btnRelocateRows.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Merapikan...`;
      try {
        await relocateMisplacedSuratMasuk();
      } finally {
        btnRelocateRows.disabled = false;
        btnRelocateRows.innerHTML = `<i class="fa-solid fa-arrow-up-short-wide" style="color: #10b981;"></i> Rapikan Baris Surat Masuk`;
      }
    });
  }

  const btnCleanDuplicates = document.getElementById("btnCleanSpreadsheetDuplicates");
  if (btnCleanDuplicates) {
    btnCleanDuplicates.addEventListener("click", async () => {
      btnCleanDuplicates.disabled = true;
      btnCleanDuplicates.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Membersihkan...`;
      try {
        await cleanSpreadsheetDuplicates();
      } finally {
        btnCleanDuplicates.disabled = false;
        btnCleanDuplicates.innerHTML = `<i class="fa-solid fa-broom" style="color: #f59e0b;"></i> Bersihkan Baris Ganda`;
      }
    });
  }

  const btnCleanDrive = document.getElementById("btnCleanDriveDuplicates");
  if (btnCleanDrive) {
    btnCleanDrive.addEventListener("click", async () => {
      if (!state.appsScriptUrl) {
        showToast("URL Google Apps Script belum disetel! Harap simpan URL Web App di tab Pengaturan.", "warning");
        return;
      }
      const confirmRun = confirm("Apakah Anda ingin memindai dan membersihkan seluruh file duplikat di Google Drive Surat Keluar & Masuk?\n\nSistem akan mempertahankan 1 file versi terbaru dan memindahkan file lama ke Sampah.");
      if (!confirmRun) return;

      btnCleanDrive.disabled = true;
      btnCleanDrive.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Membersihkan Drive...`;
      try {
        const res = await fetch(state.appsScriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({ action: "clean_drive_duplicates", year: state.activeYear })
        });
        const resJson = await res.json();
        if (resJson && resJson.status === "success") {
          showToast(`✅ ${resJson.message}`, "success");
          alert(`✅ Pembersihan Berkas Google Drive Selesai!\n\n${resJson.message}`);
        } else {
          showToast(`Gagal membersihkan Drive: ${resJson?.message || "Terjadi kesalahan"}`, "danger");
        }
      } catch (err) {
        console.error("Gagal membersihkan duplikat drive:", err);
        showToast("Terjadi kendala saat menghubungi Google Apps Script: " + err.message, "danger");
      } finally {
        btnCleanDrive.disabled = false;
        btnCleanDrive.innerHTML = `<i class="fa-brands fa-google-drive" style="color: #3b82f6;"></i> Bersihkan Duplikat Drive`;
      }
    });
  }

  // Listener Tombol Sinkron Berkas Google Drive ke Spreadsheet
  const btnSyncDriveAll = document.getElementById("btnSyncDriveAll");
  if (btnSyncDriveAll) {
    btnSyncDriveAll.addEventListener("click", () => handleSyncDriveToSpreadsheet(btnSyncDriveAll));
  }

  const btnSyncDriveKeluar = document.getElementById("btnSyncDriveKeluar");
  if (btnSyncDriveKeluar) {
    btnSyncDriveKeluar.addEventListener("click", () => handleSyncDriveToSpreadsheet(btnSyncDriveKeluar));
  }

  const btnSyncDriveMasuk = document.getElementById("btnSyncDriveMasuk");
  if (btnSyncDriveMasuk) {
    btnSyncDriveMasuk.addEventListener("click", () => handleSyncDriveToSpreadsheet(btnSyncDriveMasuk));
  }

  const btnRapikanKeluar = document.getElementById("btnRapikanAgendaKeluar");
  if (btnRapikanKeluar) {
    btnRapikanKeluar.addEventListener("click", async () => {
      if (!state.appsScriptUrl) {
        showToast("URL Google Apps Script belum disetel! Harap simpan URL Web App di tab Pengaturan.", "warning");
        return;
      }
      const confirmRun = confirm("Apakah Anda ingin merapikan posisi & urutan No. Agenda Surat Keluar di Spreadsheet?\n\nSistem akan memindahkan surat yang tersimpan melompat ke baris bawah (seperti No. Agenda 691 ke slot yang tepat setelah 690) dan menghapus baris nyasar di bawah.");
      if (!confirmRun) return;

      btnRapikanKeluar.disabled = true;
      btnRapikanKeluar.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Merapikan...`;
      try {
        const res = await fetch(state.appsScriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify({ action: "rapikan_agenda_keluar", year: state.activeYear })
        });
        const resJson = await res.json();
        if (resJson && resJson.status === "success") {
          showToast(`✅ ${resJson.message}`, "success");
          alert(`✅ Pemulihan Urutan Selesai!\n\n${resJson.message}`);
          loadDataFromSpreadsheet().catch(() => { });
        } else {
          showToast(`Gagal merapikan: ${resJson?.message || "Terjadi kesalahan"}`, "danger");
        }
      } catch (err) {
        console.error("Gagal merapikan agenda keluar:", err);
        showToast("Terjadi kendala saat menghubungi Google Apps Script: " + err.message, "danger");
      } finally {
        btnRapikanKeluar.disabled = false;
        btnRapikanKeluar.innerHTML = `<i class="fa-solid fa-arrow-down-1-9" style="color: #6366f1;"></i> Rapikan No. Agenda Keluar`;
      }
    });
  }

  // Modal Prompt Apps Script Handlers
  const modalPrompt = document.getElementById("modalAppsScriptPrompt");
  const btnClosePrompt = document.getElementById("btnCloseModalPrompt");
  const btnPromptLocal = document.getElementById("btnSavePromptLocalOnly");
  const btnPromptSync = document.getElementById("btnSavePromptAndSync");
  const promptInput = document.getElementById("promptAppsScriptUrlInput");

  if (btnClosePrompt && modalPrompt) {
    btnClosePrompt.addEventListener("click", () => modalPrompt.classList.remove("show"));
  }

  if (btnPromptLocal && modalPrompt) {
    btnPromptLocal.addEventListener("click", () => {
      modalPrompt.classList.remove("show");
      if (state.pendingKeluarData) {
        const { payload, newItem, origBtnContent } = state.pendingKeluarData;
        executeSaveSuratKeluar(payload, newItem, origBtnContent);
        state.pendingKeluarData = null;
      }
      if (state.pendingMasukData) {
        if (state.pendingMasukData.type === "create") {
          executeSaveSuratMasuk(state.pendingMasukData.payload, state.pendingMasukData.newItem, state.pendingMasukData.origBtnContent);
        } else if (state.pendingMasukData.type === "edit") {
          executeEditSuratMasuk(state.pendingMasukData.payload, state.pendingMasukData.itemIndex, state.pendingMasukData.origBtnHtml);
        }
        state.pendingMasukData = null;
      }
    });
  }

  if (btnPromptSync && modalPrompt && promptInput) {
    btnPromptSync.addEventListener("click", () => {
      const url = promptInput.value.trim();
      if (!url) {
        showToast("Harap masukkan URL Web App Google Apps Script Anda!", "warning");
        return;
      }
      state.appsScriptUrl = url;
      localStorage.setItem("sma_ywka_apps_script_url", url);
      if (inputAppsScript) inputAppsScript.value = url;
      updateConnectionStatus(true, "Tersambung Google Sheets & Drive");
      checkConnectionBanners();
      modalPrompt.classList.remove("show");

      if (state.pendingKeluarData) {
        const { payload, newItem, origBtnContent } = state.pendingKeluarData;
        executeSaveSuratKeluar(payload, newItem, origBtnContent);
        state.pendingKeluarData = null;
      }
      if (state.pendingMasukData) {
        if (state.pendingMasukData.type === "create") {
          executeSaveSuratMasuk(state.pendingMasukData.payload, state.pendingMasukData.newItem, state.pendingMasukData.origBtnContent);
        } else if (state.pendingMasukData.type === "edit") {
          executeEditSuratMasuk(state.pendingMasukData.payload, state.pendingMasukData.itemIndex, state.pendingMasukData.origBtnHtml);
        }
        state.pendingMasukData = null;
      }
    });
  }

  const linkGoToKoneksi = document.getElementById("linkGoToKoneksi");
  if (linkGoToKoneksi) {
    linkGoToKoneksi.addEventListener("click", () => {
      const tabKoneksiBtn = document.querySelector('[data-tab="tab-koneksi"]');
      if (tabKoneksiBtn) tabKoneksiBtn.click();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // Modal Upload Drive Row Listeners
  const modalUploadRow = document.getElementById("modalUploadRowDrive");
  const btnCloseUploadRow = document.getElementById("btnCloseUploadRowDrive");
  const btnCancelUploadRow = document.getElementById("btnCancelUploadRowDrive");
  const formUploadRow = document.getElementById("formUploadRowDrive");

  if (btnCloseUploadRow && modalUploadRow) {
    btnCloseUploadRow.addEventListener("click", () => modalUploadRow.classList.remove("show"));
  }
  if (btnCancelUploadRow && modalUploadRow) {
    btnCancelUploadRow.addEventListener("click", () => modalUploadRow.classList.remove("show"));
  }
  if (formUploadRow) {
    formUploadRow.addEventListener("submit", handleExecuteUploadRowDrive);
  }
  const btnDeleteExisting = document.getElementById("btnDeleteExistingDriveFile");
  if (btnDeleteExisting) {
    btnDeleteExisting.addEventListener("click", handleDeleteExistingDriveFile);
  }

  // =========================================================================
  // BATCH UPLOAD SURAT KELUAR & CHECKBOX LISTENERS
  // =========================================================================
  const tbodyKeluar = document.getElementById("tbodySuratKeluar");
  if (tbodyKeluar) {
    tbodyKeluar.addEventListener("change", (e) => {
      if (e.target && e.target.classList.contains("check-item-keluar")) {
        const id = e.target.dataset.id;
        if (e.target.checked) {
          state.selectedKeluarIds.add(id);
        } else {
          state.selectedKeluarIds.delete(id);
        }
        updateBatchKeluarBar();
        updateCheckAllKeluarState();
      }
    });
  }

  const checkAllKeluar = document.getElementById("checkAllKeluar");
  if (checkAllKeluar) {
    checkAllKeluar.addEventListener("change", () => {
      const currentSlice = getCurrentKeluarSlice();
      if (checkAllKeluar.checked) {
        currentSlice.forEach(item => state.selectedKeluarIds.add(item.id));
      } else {
        currentSlice.forEach(item => state.selectedKeluarIds.delete(item.id));
      }
      renderSuratKeluarTable();
    });
  }

  const btnHeaderBatch = document.getElementById("btnHeaderBatchUploadKeluar");
  if (btnHeaderBatch) {
    btnHeaderBatch.addEventListener("click", () => openBatchUploadModalKeluar());
  }

  const btnOpenModalBatch = document.getElementById("btnOpenBatchUploadKeluarModal");
  if (btnOpenModalBatch) {
    btnOpenModalBatch.addEventListener("click", () => openBatchUploadModalKeluar());
  }

  const btnBatchDeleteKeluar = document.getElementById("btnBatchDeleteKeluar");
  if (btnBatchDeleteKeluar) {
    btnBatchDeleteKeluar.addEventListener("click", executeBatchDeleteKeluar);
  }

  const btnRapikanBarisKeluar = document.getElementById("btnRapikanBarisKeluar");
  if (btnRapikanBarisKeluar) {
    btnRapikanBarisKeluar.addEventListener("click", executeRapikanBarisKeluar);
  }

  // Batch Edit Event Listeners
  const btnHeaderBatchEdit = document.getElementById("btnHeaderBatchEditKeluar");
  if (btnHeaderBatchEdit) {
    btnHeaderBatchEdit.addEventListener("click", () => openBatchEditModalKeluar());
  }

  const btnOpenModalBatchEdit = document.getElementById("btnOpenBatchEditKeluarModal");
  if (btnOpenModalBatchEdit) {
    btnOpenModalBatchEdit.addEventListener("click", () => openBatchEditModalKeluar());
  }

  const modalBatchEdit = document.getElementById("modalBatchEditKeluar");
  const btnCloseBatchEdit = document.getElementById("btnCloseBatchEditKeluar");
  const btnCancelBatchEdit = document.getElementById("btnCancelBatchEditKeluar");

  if (btnCloseBatchEdit && modalBatchEdit) {
    btnCloseBatchEdit.addEventListener("click", () => modalBatchEdit.classList.remove("show"));
  }
  if (btnCancelBatchEdit && modalBatchEdit) {
    btnCancelBatchEdit.addEventListener("click", () => modalBatchEdit.classList.remove("show"));
  }

  const selBatchKode = document.getElementById("batchEditKodeKlasifikasi");
  const inputBatchCustomKode = document.getElementById("batchEditCustomKode");
  if (selBatchKode) {
    selBatchKode.addEventListener("change", () => {
      if (inputBatchCustomKode) {
        inputBatchCustomKode.style.display = selBatchKode.value === "custom" ? "block" : "none";
      }
      renderBatchEditPreview();
    });
  }
  if (inputBatchCustomKode) {
    inputBatchCustomKode.addEventListener("input", () => renderBatchEditPreview());
  }

  const selBatchTglMode = document.getElementById("batchEditTanggalMode");
  const inputBatchTgl = document.getElementById("batchEditTanggalInput");
  if (selBatchTglMode) {
    selBatchTglMode.addEventListener("change", () => {
      if (inputBatchTgl) {
        inputBatchTgl.style.display = selBatchTglMode.value === "change" ? "block" : "none";
        if (selBatchTglMode.value === "change" && !inputBatchTgl.value) {
          const now = new Date();
          inputBatchTgl.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        }
      }
      renderBatchEditPreview();
    });
  }
  if (inputBatchTgl) {
    inputBatchTgl.addEventListener("change", () => renderBatchEditPreview());
  }

  const selBatchDari = document.getElementById("batchEditDari");
  const inputBatchDariCustom = document.getElementById("batchEditDariCustom");
  if (selBatchDari && inputBatchDariCustom) {
    selBatchDari.addEventListener("change", () => {
      inputBatchDariCustom.style.display = selBatchDari.value === "custom" ? "block" : "none";
    });
  }

  const selBatchPetugasMode = document.getElementById("batchEditPetugasMode");
  const inputBatchPetugas = document.getElementById("batchEditPetugasInput");
  if (selBatchPetugasMode && inputBatchPetugas) {
    selBatchPetugasMode.addEventListener("change", () => {
      inputBatchPetugas.style.display = selBatchPetugasMode.value === "change" ? "block" : "none";
    });
  }

  const selBatchKetMode = document.getElementById("batchEditKetMode");
  const inputBatchKet = document.getElementById("batchEditKetInput");
  if (selBatchKetMode && inputBatchKet) {
    selBatchKetMode.addEventListener("change", () => {
      inputBatchKet.style.display = selBatchKetMode.value === "change" ? "block" : "none";
    });
  }

  const selBatchLampiranMode = document.getElementById("batchEditLampiranMode");
  if (selBatchLampiranMode) {
    selBatchLampiranMode.addEventListener("change", () => {
      renderBatchEditPreview();
    });
  }

  const btnSubmitBatchEdit = document.getElementById("btnSubmitBatchEditKeluar");
  if (btnSubmitBatchEdit) {
    btnSubmitBatchEdit.addEventListener("click", () => executeBatchEditKeluar());
  }

  const btnSelectAllNoDrive = document.getElementById("btnSelectAllNoDriveKeluar");
  if (btnSelectAllNoDrive) {
    btnSelectAllNoDrive.addEventListener("click", () => {
      const noDrive = state.filteredKeluar.filter(item => !item.driveUrl && (!item.lampiran || !item.lampiran.includes("http")));
      if (noDrive.length === 0) {
        showToast("Semua surat keluar pada filter ini sudah memiliki berkas Google Drive!", "info");
        return;
      }
      noDrive.forEach(item => state.selectedKeluarIds.add(item.id));
      renderSuratKeluarTable();
      updateBatchKeluarBar();
      showToast(`Dipilih ${noDrive.length} surat keluar yang belum memiliki berkas Google Drive`, "info");
    });
  }

  const btnSelectAllHasDrive = document.getElementById("btnSelectAllHasDriveKeluar");
  if (btnSelectAllHasDrive) {
    btnSelectAllHasDrive.addEventListener("click", () => {
      const hasDrive = state.filteredKeluar.filter(item => item.driveUrl || (item.lampiran && item.lampiran.includes("http")));
      if (hasDrive.length === 0) {
        showToast("Tidak ada surat keluar pada filter ini yang memiliki berkas Google Drive!", "info");
        return;
      }
      hasDrive.forEach(item => state.selectedKeluarIds.add(item.id));
      renderSuratKeluarTable();
      updateBatchKeluarBar();
      showToast(`Dipilih ${hasDrive.length} surat keluar yang memiliki berkas Google Drive`, "info");
    });
  }

  const btnSelectCurrentPage = document.getElementById("btnSelectAllCurrentPageKeluar");
  if (btnSelectCurrentPage) {
    btnSelectCurrentPage.addEventListener("click", () => {
      const slice = getCurrentKeluarSlice();
      slice.forEach(item => state.selectedKeluarIds.add(item.id));
      renderSuratKeluarTable();
      updateBatchKeluarBar();
      showToast(`Dipilih ${slice.length} surat keluar di halaman ini`, "info");
    });
  }

  const btnClearBatch = document.getElementById("btnClearBatchKeluar");
  if (btnClearBatch) {
    btnClearBatch.addEventListener("click", () => {
      state.selectedKeluarIds.clear();
      renderSuratKeluarTable();
      updateBatchKeluarBar();
      showToast("Pilihan ceklis surat keluar dibatalkan.", "info");
    });
  }

  const modalBatch = document.getElementById("modalBatchUploadKeluar");
  const btnCloseBatch = document.getElementById("btnCloseBatchUploadKeluar");
  const btnCancelBatch = document.getElementById("btnCancelBatchUploadKeluar");

  if (btnCloseBatch && modalBatch) {
    btnCloseBatch.addEventListener("click", () => modalBatch.classList.remove("show"));
  }
  if (btnCancelBatch && modalBatch) {
    btnCancelBatch.addEventListener("click", () => modalBatch.classList.remove("show"));
  }

  const dropzoneKeluar = document.getElementById("batchKeluarDropzone");
  const multiInputKeluar = document.getElementById("batchKeluarMultiInput");
  const btnBrowseKeluar = document.getElementById("btnBrowseBatchKeluarFiles") || document.getElementById("btnBrowseBatchFiles");

  if (btnBrowseKeluar && multiInputKeluar) {
    btnBrowseKeluar.addEventListener("click", (e) => {
      e.stopPropagation();
      multiInputKeluar.click();
    });
  }
  if (dropzoneKeluar && multiInputKeluar) {
    dropzoneKeluar.addEventListener("click", (e) => {
      if (e.target !== btnBrowseKeluar) multiInputKeluar.click();
    });
    dropzoneKeluar.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzoneKeluar.classList.add("dragover");
    });
    dropzoneKeluar.addEventListener("dragleave", () => {
      dropzoneKeluar.classList.remove("dragover");
    });
    dropzoneKeluar.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzoneKeluar.classList.remove("dragover");
      if (e.dataTransfer && e.dataTransfer.files) {
        handleBatchKeluarFiles(e.dataTransfer.files);
      }
    });
  }
  if (multiInputKeluar) {
    multiInputKeluar.addEventListener("change", () => {
      if (multiInputKeluar.files && multiInputKeluar.files.length > 0) {
        handleBatchKeluarFiles(multiInputKeluar.files);
        multiInputKeluar.value = "";
      }
    });
  }

  const btnBatchClearFilesKeluar = document.getElementById("btnBatchClearFiles");
  if (btnBatchClearFilesKeluar) {
    btnBatchClearFilesKeluar.addEventListener("click", () => {
      state.batchKeluarItems = [];
      renderBatchKeluarModalList();
      showToast("Seluruh daftar berkas surat keluar telah dikosongkan.", "info");
    });
  }

  const btnApplyGlobalKlasifikasiKeluar = document.getElementById("btnApplyGlobalKlasifikasiKeluar");
  if (btnApplyGlobalKlasifikasiKeluar) {
    btnApplyGlobalKlasifikasiKeluar.addEventListener("click", applyGlobalKlasifikasiToBatchKeluar);
  }

  const btnApplyGlobalTglKeluar = document.getElementById("btnApplyGlobalTglKeluar");
  if (btnApplyGlobalTglKeluar) {
    btnApplyGlobalTglKeluar.addEventListener("click", applyGlobalTglToBatchKeluar);
  }

  const btnApplyGlobalKepadaKeluar = document.getElementById("btnApplyGlobalKepadaKeluar");
  if (btnApplyGlobalKepadaKeluar) {
    btnApplyGlobalKepadaKeluar.addEventListener("click", applyGlobalKepadaToBatchKeluar);
  }

  const btnBatchKeluarRescanPdf = document.getElementById("btnBatchKeluarRescanPdf");
  if (btnBatchKeluarRescanPdf) {
    btnBatchKeluarRescanPdf.addEventListener("click", rescanAllBatchKeluarPdf);
  }

  const btnStartBatchKeluar = document.getElementById("btnStartBatchUploadKeluar");
  if (btnStartBatchKeluar) {
    btnStartBatchKeluar.addEventListener("click", executeBatchUploadKeluar);
  }

  const btnApplyPreviewBatchPdfKeluar = document.getElementById("btnApplyPreviewBatchPdfKeluar");
  if (btnApplyPreviewBatchPdfKeluar) {
    btnApplyPreviewBatchPdfKeluar.addEventListener("click", applyPreviewBatchPdfKeluar);
  }

  // =========================================================================
  // LISTENERS: BATCH UPLOAD SURAT MASUK
  // =========================================================================
  const btnHeaderBatchUploadMasuk = document.getElementById("btnHeaderBatchUploadMasuk");
  if (btnHeaderBatchUploadMasuk) {
    btnHeaderBatchUploadMasuk.addEventListener("click", () => openBatchUploadModalMasuk());
  }

  const btnOpenBatchUploadMasukModal = document.getElementById("btnOpenBatchUploadMasukModal");
  if (btnOpenBatchUploadMasukModal) {
    btnOpenBatchUploadMasukModal.addEventListener("click", () => openBatchUploadModalMasuk(Array.from(state.selectedMasukIds)));
  }

  const btnBatchDeleteMasuk = document.getElementById("btnBatchDeleteMasuk");
  if (btnBatchDeleteMasuk) {
    btnBatchDeleteMasuk.addEventListener("click", executeBatchDeleteMasuk);
  }

  const modalBatchMasuk = document.getElementById("modalBatchUploadMasuk");
  const btnCloseBatchUploadMasuk = document.getElementById("btnCloseBatchUploadMasuk");
  const btnCancelBatchUploadMasuk = document.getElementById("btnCancelBatchUploadMasuk");

  if (btnCloseBatchUploadMasuk && modalBatchMasuk) {
    btnCloseBatchUploadMasuk.addEventListener("click", () => modalBatchMasuk.classList.remove("show"));
  }
  if (btnCancelBatchUploadMasuk && modalBatchMasuk) {
    btnCancelBatchUploadMasuk.addEventListener("click", () => modalBatchMasuk.classList.remove("show"));
  }

  const dropzoneMasuk = document.getElementById("batchMasukDropzone");
  const multiInputMasuk = document.getElementById("batchMasukMultiInput");
  const btnBrowseMasuk = document.getElementById("btnBrowseBatchMasukFiles");

  if (btnBrowseMasuk && multiInputMasuk) {
    btnBrowseMasuk.addEventListener("click", (e) => {
      e.stopPropagation();
      multiInputMasuk.click();
    });
  }
  if (dropzoneMasuk && multiInputMasuk) {
    dropzoneMasuk.addEventListener("click", (e) => {
      if (e.target !== btnBrowseMasuk) multiInputMasuk.click();
    });
    dropzoneMasuk.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzoneMasuk.classList.add("dragover");
    });
    dropzoneMasuk.addEventListener("dragleave", () => {
      dropzoneMasuk.classList.remove("dragover");
    });
    dropzoneMasuk.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzoneMasuk.classList.remove("dragover");
      if (e.dataTransfer && e.dataTransfer.files) {
        handleBatchMasukFiles(e.dataTransfer.files);
      }
    });
  }
  if (multiInputMasuk) {
    multiInputMasuk.addEventListener("change", () => {
      if (multiInputMasuk.files && multiInputMasuk.files.length > 0) {
        handleBatchMasukFiles(multiInputMasuk.files);
        multiInputMasuk.value = "";
      }
    });
  }

  const btnBatchMasukClearFiles = document.getElementById("btnBatchMasukClearFiles");
  if (btnBatchMasukClearFiles) {
    btnBatchMasukClearFiles.addEventListener("click", () => {
      state.batchMasukItems = [];
      renderBatchMasukModalList();
      showToast("Seluruh daftar berkas surat masuk telah dikosongkan.", "info");
    });
  }

  const btnApplyGlobalPengirimMasuk = document.getElementById("btnApplyGlobalPengirimMasuk");
  if (btnApplyGlobalPengirimMasuk) {
    btnApplyGlobalPengirimMasuk.addEventListener("click", applyGlobalPengirimToBatchMasuk);
  }

  const btnApplyGlobalTglMasuk = document.getElementById("btnApplyGlobalTglMasuk");
  if (btnApplyGlobalTglMasuk) {
    btnApplyGlobalTglMasuk.addEventListener("click", applyGlobalTglToBatchMasuk);
  }

  const btnApplyGlobalDisposisiMasuk = document.getElementById("btnApplyGlobalDisposisiMasuk");
  if (btnApplyGlobalDisposisiMasuk) {
    btnApplyGlobalDisposisiMasuk.addEventListener("click", applyGlobalDisposisiToBatchMasuk);
  }

  const btnStartBatchUploadMasuk = document.getElementById("btnStartBatchUploadMasuk");
  if (btnStartBatchUploadMasuk) {
    btnStartBatchUploadMasuk.addEventListener("click", executeBatchUploadMasuk);
  }

  const btnBatchMasukRescanPdf = document.getElementById("btnBatchMasukRescanPdf");
  if (btnBatchMasukRescanPdf) {
    btnBatchMasukRescanPdf.addEventListener("click", rescanAllBatchMasukPdf);
  }

  // LISTENERS: IMPOR & SINKRON SURAT MASUK DARI GOOGLE DRIVE
  const btnImportDriveMasuk = document.getElementById("btnImportDriveMasuk");
  if (btnImportDriveMasuk) {
    btnImportDriveMasuk.addEventListener("click", () => openImportDriveMasukModal());
  }
  const modalImportDrive = document.getElementById("modalImportDriveMasuk");
  const btnCloseImportDrive = document.getElementById("btnCloseImportDriveMasuk");
  const btnCancelImportDrive = document.getElementById("btnCancelImportDriveMasuk");
  if (btnCloseImportDrive && modalImportDrive) {
    btnCloseImportDrive.addEventListener("click", () => modalImportDrive.classList.remove("show"));
  }
  if (btnCancelImportDrive && modalImportDrive) {
    btnCancelImportDrive.addEventListener("click", () => modalImportDrive.classList.remove("show"));
  }
  const btnRefreshImportDrive = document.getElementById("btnRefreshImportDriveList");
  if (btnRefreshImportDrive) {
    btnRefreshImportDrive.addEventListener("click", () => loadDriveMasukListForImport());
  }
  const btnImportDriveRescanAll = document.getElementById("btnImportDriveRescanAll");
  if (btnImportDriveRescanAll) {
    btnImportDriveRescanAll.addEventListener("click", () => scanAllImportDrivePdfs(true));
  }
  const chkImportDriveShowLinked = document.getElementById("chkImportDriveShowLinked");
  if (chkImportDriveShowLinked) {
    chkImportDriveShowLinked.addEventListener("change", () => rebuildImportDriveItemsFromMeta());
  }
  const chkImportDriveSelectAll = document.getElementById("chkImportDriveSelectAll");
  if (chkImportDriveSelectAll) {
    chkImportDriveSelectAll.addEventListener("change", () => {
      const checked = chkImportDriveSelectAll.checked;
      (state.importDriveItems || []).forEach(it => {
        if (it.status !== "success") it.selected = checked;
      });
      renderImportDriveMasukList();
    });
  }
  const btnApplyImportDrivePengirim = document.getElementById("btnApplyImportDrivePengirim");
  if (btnApplyImportDrivePengirim) {
    btnApplyImportDrivePengirim.addEventListener("click", () => {
      const val = document.getElementById("importDriveGlobalPengirim")?.value;
      if (!val) return;
      (state.importDriveItems || []).forEach(it => { if (it.selected && it.status !== "success") it.dari = val; });
      renderImportDriveMasukList();
      showToast(`Pengirim "${val}" diterapkan ke baris terpilih.`, "success");
    });
  }
  const btnApplyImportDriveTglMasuk = document.getElementById("btnApplyImportDriveTglMasuk");
  if (btnApplyImportDriveTglMasuk) {
    btnApplyImportDriveTglMasuk.addEventListener("click", () => {
      const val = document.getElementById("importDriveGlobalTglMasuk")?.value;
      if (!val) return;
      (state.importDriveItems || []).forEach(it => { if (it.selected && it.status !== "success") it.tglTerima = val; });
      renderImportDriveMasukList();
      showToast(`Tanggal masuk ${formatDateIndo(val)} diterapkan ke baris terpilih.`, "success");
    });
  }
  const btnApplyImportDriveDisposisi = document.getElementById("btnApplyImportDriveDisposisi");
  if (btnApplyImportDriveDisposisi) {
    btnApplyImportDriveDisposisi.addEventListener("click", () => {
      const val = document.getElementById("importDriveGlobalDisposisi")?.value || "";
      (state.importDriveItems || []).forEach(it => { if (it.selected && it.status !== "success") it.keterangan = val; });
      renderImportDriveMasukList();
      showToast(`Keterangan diterapkan ke baris terpilih.`, "success");
    });
  }
  const btnSubmitImportDriveMasuk = document.getElementById("btnSubmitImportDriveMasuk");
  if (btnSubmitImportDriveMasuk) {
    btnSubmitImportDriveMasuk.addEventListener("click", executeImportDriveMasuk);
  }

  // Modal Intip/Cek PDF Batch Surat Masuk Listeners
  const btnClosePreviewBatchPdf = document.getElementById("btnClosePreviewBatchPdf");
  const btnCancelPreviewBatchPdf = document.getElementById("btnCancelPreviewBatchPdf");
  const btnApplyPreviewBatchPdfNoAgenda = document.getElementById("btnApplyPreviewBatchPdfNoAgenda");
  const previewBatchPdfNoAgendaInput = document.getElementById("previewBatchPdfNoAgendaInput");

  if (btnClosePreviewBatchPdf) {
    btnClosePreviewBatchPdf.addEventListener("click", closePreviewBatchPdfModal);
  }
  if (btnCancelPreviewBatchPdf) {
    btnCancelPreviewBatchPdf.addEventListener("click", closePreviewBatchPdfModal);
  }
  if (btnApplyPreviewBatchPdfNoAgenda) {
    btnApplyPreviewBatchPdfNoAgenda.addEventListener("click", applyPreviewBatchPdfNoAgenda);
  }
  if (previewBatchPdfNoAgendaInput) {
    previewBatchPdfNoAgendaInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyPreviewBatchPdfNoAgenda();
      }
    });
  }

  // Modal Delete Surat (Keluar & Masuk) Listeners
  const modalDelete = document.getElementById("modalConfirmDelete");
  const btnCloseDelete = document.getElementById("btnCloseConfirmDelete");
  const btnCancelDelete = document.getElementById("btnCancelConfirmDelete");
  const btnExecDelete = document.getElementById("btnExecuteDeleteRow");

  if (btnCloseDelete && modalDelete) {
    btnCloseDelete.addEventListener("click", () => modalDelete.classList.remove("show"));
  }
  if (btnCancelDelete && modalDelete) {
    btnCancelDelete.addEventListener("click", () => modalDelete.classList.remove("show"));
  }
  if (btnExecDelete) {
    btnExecDelete.addEventListener("click", handleExecuteDeleteRow);
  }

  // Modal Edit Surat Keluar Listeners
  const modalEditKeluar = document.getElementById("modalEditSuratKeluar");
  const btnCloseModalEditKeluar = document.getElementById("btnCloseModalEditKeluar");
  const btnCancelModalEditKeluar = document.getElementById("btnCancelModalEditKeluar");
  const formEditSuratKeluar = document.getElementById("formEditSuratKeluar");
  const editKeluarKodeKlasifikasi = document.getElementById("editKeluarKodeKlasifikasi");
  const editKeluarCustomKode = document.getElementById("editKeluarCustomKode");

  if (btnCloseModalEditKeluar && modalEditKeluar) {
    btnCloseModalEditKeluar.addEventListener("click", () => modalEditKeluar.classList.remove("show"));
  }
  if (btnCancelModalEditKeluar && modalEditKeluar) {
    btnCancelModalEditKeluar.addEventListener("click", () => modalEditKeluar.classList.remove("show"));
  }
  if (formEditSuratKeluar) {
    formEditSuratKeluar.addEventListener("submit", handleExecuteEditSuratKeluar);
  }
  if (editKeluarKodeKlasifikasi && editKeluarCustomKode) {
    editKeluarKodeKlasifikasi.addEventListener("change", () => {
      if (editKeluarKodeKlasifikasi.value === "custom") {
        editKeluarCustomKode.style.display = "block";
      } else {
        editKeluarCustomKode.style.display = "none";
      }
    });
  }

  // Modal Edit Surat Masuk Listeners
  const modalEditMasuk = document.getElementById("modalEditSuratMasuk");
  const btnCloseModalEditMasuk = document.getElementById("btnCloseModalEditMasuk");
  const btnCancelModalEditMasuk = document.getElementById("btnCancelModalEditMasuk");
  const formEditSuratMasuk = document.getElementById("formEditSuratMasuk");

  if (btnCloseModalEditMasuk && modalEditMasuk) {
    btnCloseModalEditMasuk.addEventListener("click", () => modalEditMasuk.classList.remove("show"));
  }
  if (btnCancelModalEditMasuk && modalEditMasuk) {
    btnCancelModalEditMasuk.addEventListener("click", () => modalEditMasuk.classList.remove("show"));
  }
  if (formEditSuratMasuk) {
    formEditSuratMasuk.addEventListener("submit", handleExecuteEditSuratMasuk);
  }

  // Listener dropdown pilihan pengirim Edit Surat Masuk
  const editMasukDari = document.getElementById("editMasukDari");
  const editMasukDariCustomGroup = document.getElementById("editMasukDariCustomGroup");
  const editMasukDariCustom = document.getElementById("editMasukDariCustom");
  if (editMasukDari) {
    editMasukDari.addEventListener("change", () => {
      if (editMasukDari.value === "__CUSTOM__") {
        if (editMasukDariCustomGroup) editMasukDariCustomGroup.style.display = "block";
        if (editMasukDariCustom) editMasukDariCustom.focus();
      } else {
        if (editMasukDariCustomGroup) editMasukDariCustomGroup.style.display = "none";
        if (editMasukDariCustom) editMasukDariCustom.value = "";
      }
    });
  }
}

/**
 * Hitung dan perbarui preview nomor agenda lengkap
 */
function updateGeneratedPreview() {
  const selKode = document.getElementById("genKodeKlasifikasi");
  const customKode = document.getElementById("genCustomKode");
  const txtNoAgenda = document.getElementById("genNomorUrut");
  const dtTgl = document.getElementById("genTanggalSurat");
  const previewBox = document.getElementById("previewFullNumber");

  let kode = selKode?.value || "421.3";
  if (kode === "custom") {
    kode = customKode?.value.trim() || "421.x";
  }

  let noAgenda = txtNoAgenda?.value.trim() || state.nextKeluarAgenda || (state.activeYear === "2027" ? "001" : "609");

  let romanMonth = ROMAN_MONTHS[new Date().getMonth()] || "I";
  let tahun = state.activeYear || "2026";

  if (dtTgl && dtTgl.value) {
    const parts = parseDateParts(dtTgl.value);
    tahun = String(parts.year);
    romanMonth = parts.romanMonth;
  }

  const fullGeneratedNumber = `${kode}/${noAgenda}/SMA YWKA/TU/${romanMonth}/${tahun}`.replace(/\/{2,}/g, "/");
  if (previewBox) {
    previewBox.textContent = fullGeneratedNumber;
  }
}

/**
 * Ambil data CSV dari Google Spreadsheet secara cepat & tangguh:
 * Mengutamakan GViz Query (langsung HTTP 200, tanpa 307 redirect, ramah Brave Shields),
 * dengan fallback ke endpoint export dan timeout AbortController agar tidak pernah freeze.
 */
async function fetchSpreadsheetCsv(gvizUrl, exportUrl, timeoutMs = 6000) {
  // 1. Coba GViz query CSV langsung
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(gvizUrl, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);
    if (res.ok) {
      const text = await res.text();
      if (text && text.length > 60) {
        return text;
      }
    }
  } catch (gvizErr) {
    console.warn("GViz fetch gagal / timeout, mencoba endpoint export fallback:", gvizErr);
  }

  // 2. Fallback ke endpoint Export jika GViz gagal
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(exportUrl, { signal: controller.signal, credentials: "omit" });
    clearTimeout(timer);
    if (res.ok) {
      const text = await res.text();
      if (text && text.length > 60) {
        return text;
      }
    }
  } catch (exportErr) {
    console.warn("Export CSV fetch gagal:", exportErr);
  }

  throw new Error("Gagal mengambil data dari Google Spreadsheet");
}

async function fetchSingleCsv(url, timeoutMs = 6000) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal, credentials: "omit" });
    clearTimeout(timer);
    if (res.ok) {
      const text = await res.text();
      if (text && text.length > 60) {
        return text;
      }
    }
  } catch (err) {
    console.warn("fetchSingleCsv gagal untuk URL " + url + ":", err);
  }
  return null;
}

/**
 * Helper: Ambil data sheet tahun tertentu langsung dari Google Apps Script (get_data)
 * Juga otomatis membuat tab sheet & folder Drive tahun baru (misal 2027) jika belum ada.
 */
async function fetchAppsScriptSheetData(type, year) {
  const cleanUrl = getCleanAppsScriptUrl();
  if (!cleanUrl) return null;

  const expectedSheetName = getYearMeta(year)[type === "masuk" ? "sheetMasuk" : "sheetKeluar"];
  const reqUrl = `${cleanUrl}${cleanUrl.includes("?") ? "&" : "?"}action=get_data&type=${encodeURIComponent(type)}&year=${encodeURIComponent(year)}&auto_create=1&t=${Date.now()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(reqUrl, { signal: controller.signal, redirect: "follow", cache: "no-store" });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || json.status !== "success") return null;

    // Pengaman: Jika Apps Script di cloud masih versi lama (< v3.15), ia akan mengembalikan sheet 2026 meski diminta 2027
    if (json.sheet && expectedSheetName && json.sheet.toUpperCase() !== expectedSheetName.toUpperCase()) {
      return { staleGasVersion: true, returnedSheet: json.sheet };
    }

    const patch = {};
    if (json.sheetGid) {
      patch[type === "masuk" ? "gidMasuk" : "gidKeluar"] = String(json.sheetGid);
    }
    if (json.driveFolderUrl) {
      patch[type === "masuk" ? "driveMasukUrl" : "driveKeluarUrl"] = json.driveFolderUrl;
    }
    if (Object.keys(patch).length > 0) {
      const updatedMeta = saveYearMeta(year, patch);
      if (state.activeYear === year) {
        state.driveKeluarUrl = updatedMeta.driveKeluarUrl;
        state.driveMasukUrl = updatedMeta.driveMasukUrl;
      }
    }

    return {
      rows: Array.isArray(json.data) ? json.data : [],
      sheetGid: json.sheetGid || "",
      driveFolderUrl: json.driveFolderUrl || ""
    };
  } catch (err) {
    clearTimeout(timer);
    console.warn(`fetchAppsScriptSheetData(${type}, ${year}) gagal:`, err);
    return null;
  }
}

/**
 * Muat Data dari Google Spreadsheet (Cepat & Paralel, mendukung Multi-Tahun 2026 & 2027)
 */
async function loadDataFromSpreadsheet() {
  if (state.isSyncing) return;
  const targetYear = state.activeYear || "2026";
  const yearMeta = getYearMeta(targetYear);
  setLoadingState(true);
  updateConnectionStatus(false, `Menyinkronkan Spreadsheet (${targetYear})...`);

  try {
    let liveKeluar = null;
    let liveMasuk = null;
    let staleGasDetected = false;

    const hasExplicitGids = Boolean(yearMeta.gidKeluar && yearMeta.gidMasuk);

    if (hasExplicitGids) {
      const gvizKeluarUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&gid=${yearMeta.gidKeluar}`;
      const gvizMasukUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&gid=${yearMeta.gidMasuk}`;
      const exportKeluarUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${yearMeta.gidKeluar}`;
      const exportMasukUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=${yearMeta.gidMasuk}`;

      const [csvKeluarText, csvMasukText] = await Promise.all([
        fetchSpreadsheetCsv(gvizKeluarUrl, exportKeluarUrl, 6000),
        fetchSpreadsheetCsv(gvizMasukUrl, exportMasukUrl, 6000)
      ]);

      liveKeluar = parseCsvKeluar(csvKeluarText, targetYear);
      liveMasuk = parseCsvMasuk(csvMasukText, targetYear);

      if (liveKeluar && liveKeluar.length > 0) {
        const hasMissingDates = liveKeluar.some(k => (!k.tanggal || k.tanggal === "-") && k.perihal);
        if (hasMissingDates) {
          try {
            const exportCsvText = await fetchSingleCsv(exportKeluarUrl, 5000);
            if (exportCsvText) {
              const expItems = parseCsvKeluar(exportCsvText, targetYear);
              const dateMap = new Map();
              expItems.forEach(item => {
                if (item.noAgenda && item.tanggal && item.tanggal !== "-") {
                  dateMap.set(String(item.noAgenda).trim().toLowerCase(), item.tanggal);
                }
              });
              liveKeluar.forEach(kItem => {
                if (!kItem.tanggal || kItem.tanggal === "-") {
                  const filledDate = dateMap.get(String(kItem.noAgenda || "").trim().toLowerCase());
                  if (filledDate) kItem.tanggal = filledDate;
                }
              });
            }
          } catch (expErr) {
            console.warn("Cross-fetch export CSV Surat Keluar gagal:", expErr);
          }
        }
      }

      if (liveMasuk && liveMasuk.length > 0) {
        const hasMissingDatesMasuk = liveMasuk.some(m => (!m.tglSurat || m.tglSurat === "-" || !m.tglMasuk || m.tglMasuk === "-") && m.perihal);
        if (hasMissingDatesMasuk) {
          try {
            const exportMasukCsv = await fetchSingleCsv(exportMasukUrl, 5000);
            if (exportMasukCsv) {
              const expMasukItems = parseCsvMasuk(exportMasukCsv, targetYear);
              const dateMapMasuk = new Map();
              expMasukItems.forEach(item => {
                const key = String(item.noAgenda || item.noUrut || "").trim().toLowerCase();
                if (key) {
                  dateMapMasuk.set(key, { tglSurat: item.tglSurat, tglMasuk: item.tglMasuk });
                }
              });
              liveMasuk.forEach(mItem => {
                const key = String(mItem.noAgenda || mItem.noUrut || "").trim().toLowerCase();
                if (key && dateMapMasuk.has(key)) {
                  const d = dateMapMasuk.get(key);
                  if ((!mItem.tglSurat || mItem.tglSurat === "-") && d.tglSurat && d.tglSurat !== "-") {
                    mItem.tglSurat = d.tglSurat;
                  }
                  if ((!mItem.tglMasuk || mItem.tglMasuk === "-") && d.tglMasuk && d.tglMasuk !== "-") {
                    mItem.tglMasuk = d.tglMasuk;
                  }
                }
              });
            }
          } catch (expErr) {
            console.warn("Cross-fetch export CSV Surat Masuk gagal:", expErr);
          }
        }
      }
    } else {
      // Tahun 2027 (atau tahun baru yang GID-nya belum tersimpan): ambil via Apps Script get_data (auto-create sheet & folder Drive)
      const [gasKeluar, gasMasuk] = await Promise.all([
        fetchAppsScriptSheetData("keluar", targetYear),
        fetchAppsScriptSheetData("masuk", targetYear)
      ]);

      if ((gasKeluar && gasKeluar.staleGasVersion) || (gasMasuk && gasMasuk.staleGasVersion)) {
        staleGasDetected = true;
      } else {
        if (gasKeluar && Array.isArray(gasKeluar.rows)) {
          liveKeluar = parseKeluarRowMatrix(gasKeluar.rows, 4, targetYear);
        }
        if (gasMasuk && Array.isArray(gasMasuk.rows)) {
          liveMasuk = parseMasukRowMatrix(gasMasuk.rows, 2, targetYear);
        }
      }
    }

    if (state.activeYear !== targetYear) return;

    if (staleGasDetected) {
      state.suratKeluar = [];
      state.suratMasuk = [];
      updateConnectionStatus(true, `Sheet ${targetYear} Menunggu Update Apps Script v3.15`);
      showToast(`ℹ️ Untuk mengaktifkan sheet ${targetYear} otomatis, perbarui deployment Google Apps Script ke v3.15 (Manage deployments → New version).`, "warning");
      return;
    }

    if (liveKeluar && (liveKeluar.length > 0 || targetYear !== "2026")) {
      liveKeluar.forEach(kItem => {
        const localItem = state.suratKeluar.find(s => s.noAgenda && kItem.noAgenda && s.noAgenda === kItem.noAgenda);
        if (localItem) {
          if ((!kItem.tanggal || kItem.tanggal === "-") && (localItem.tanggal && localItem.tanggal !== "-")) {
            kItem.tanggal = localItem.tanggal;
            if (!kItem.driveUrl && localItem.driveUrl) {
              kItem.driveUrl = localItem.driveUrl;
              kItem.lampiran = localItem.lampiran || localItem.driveUrl;
              kItem.status = true;
            }
          }
        }
      });
      state.suratKeluar = liveKeluar;
    }

    if (liveMasuk && (liveMasuk.length > 0 || targetYear !== "2026")) {
      liveMasuk.forEach(mItem => {
        const localItem = state.suratMasuk.find(s => (s.noAgenda && mItem.noAgenda && s.noAgenda !== "-" && mItem.noAgenda !== "-" && s.noAgenda === mItem.noAgenda) || (s.noUrut && mItem.noUrut && String(s.noUrut).trim() === String(mItem.noUrut).trim()));
        if (localItem) {
          if ((!mItem.tglSurat || mItem.tglSurat === "-") && (localItem.tglSurat && localItem.tglSurat !== "-")) {
            mItem.tglSurat = localItem.tglSurat;
          }
          if ((!mItem.tglMasuk || mItem.tglMasuk === "-") && (localItem.tglMasuk && localItem.tglMasuk !== "-")) {
            mItem.tglMasuk = localItem.tglMasuk;
            if (!mItem.driveUrl && localItem.driveUrl) {
              mItem.driveUrl = localItem.driveUrl;
              mItem.lampiran = localItem.lampiran || localItem.driveUrl;
              mItem.status = true;
            }
          }
        }
      });
      state.suratMasuk = liveMasuk;
      state.suratMasuk.sort((a, b) => (parseInt(a.noUrut, 10) || 0) - (parseInt(b.noUrut, 10) || 0));
    }

    // 3. Pertahankan surat lokal yang belum tersimpan ke Google Sheets agar TIDAK HILANG saat sinkron dan bersihkan yang sudah tersinkron
    const unsyncedKeluarKey = getUnsyncedKey("keluar", targetYear);
    const unsyncedKeluar = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
    if (unsyncedKeluar.length > 0) {
      const remainingKeluar = [];
      unsyncedKeluar.forEach(uItem => {
        const found = state.suratKeluar.some(k => (k.noAgenda && uItem.noAgenda && k.noAgenda === uItem.noAgenda) || (k.perihal && uItem.perihal && k.perihal === uItem.perihal));
        if (!found) {
          state.suratKeluar.unshift(uItem);
          remainingKeluar.push(uItem);
        }
      });
      state.suratKeluar.sort((a, b) => (parseInt(a.noAgenda || a.noUrut, 10) || 0) - (parseInt(b.noAgenda || b.noUrut, 10) || 0));
      localStorage.setItem(unsyncedKeluarKey, JSON.stringify(remainingKeluar));
    }

    const unsyncedMasukKey = getUnsyncedKey("masuk", targetYear);
    const unsyncedMasuk = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
    if (unsyncedMasuk.length > 0) {
      const remainingMasuk = [];
      unsyncedMasuk.forEach(uItem => {
        const found = state.suratMasuk.some(m => (m.noUrut && uItem.noUrut && m.noUrut === uItem.noUrut) || (m.perihal && uItem.perihal && m.perihal === uItem.perihal));
        if (!found) {
          state.suratMasuk.push(uItem);
          remainingMasuk.push(uItem);
        }
      });
      state.suratMasuk.sort((a, b) => (parseInt(a.noUrut, 10) || 0) - (parseInt(b.noUrut, 10) || 0));
      safeLocalStorageSet(unsyncedMasukKey, JSON.stringify(remainingMasuk));
    }

    calculateNextSequence();

    safeLocalStorageSet(getCacheKey("keluar", targetYear), JSON.stringify(state.suratKeluar));
    safeLocalStorageSet(getCacheKey("masuk", targetYear), JSON.stringify(state.suratMasuk));

    updateConnectionStatus(true, `Terhubung ke Google Sheets ${targetYear} (Live)`);
    syncAllPendingItems().catch(() => { });
  } catch (err) {
    if (state.activeYear !== targetYear) return;
    console.warn("Sinkronisasi live lambat / offline, menggunakan cache:", err);
    if (!state.suratKeluar || state.suratKeluar.length === 0) {
      hydrateFromCacheOrBuiltin();
    }
    updateConnectionStatus(true, `Mode Cepat ${targetYear} (Data Tersimpan)`);
  } finally {
    if (state.activeYear === targetYear) {
      setLoadingState(false);
      updateYearUI();
      updateDashboardUI();
      filterSuratKeluarData();
      filterSuratMasukData();
      checkConnectionBanners();
      updateDriveLinksInUI();
    }
  }
}

/**
 * Helper: Normalisasi URL/ID Berkas Google Drive dari kolom Spreadsheet
 * Mampu membaca format full link (http/https), /d/<id>, /<id>, atau raw File ID (20+ karakter)
 */
function normalizeDriveFileUrl(val) {
  if (!val) return "";
  const str = String(val).trim();
  if (!str || str === "Surat Keluar" || str === "Surat Masuk" || str === "-" || str === "null" || str === "undefined") {
    return "";
  }
  // 1. Full URL
  if (str.startsWith("http://") || str.startsWith("https://")) {
    return str;
  }
  // 2. Format /d/<id>
  const matchD = str.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
  if (matchD && matchD[1]) {
    return `https://drive.google.com/file/d/${matchD[1]}/view?usp=drivesdk`;
  }
  // 3. Format /<id>
  const matchSlash = str.match(/^\/([a-zA-Z0-9_-]{15,})/);
  if (matchSlash && matchSlash[1]) {
    return `https://drive.google.com/file/d/${matchSlash[1]}/view?usp=drivesdk`;
  }
  // 4. Raw file ID (20 karakter atau lebih, tanpa spasi dan garis miring)
  if (/^[a-zA-Z0-9_-]{20,}$/.test(str)) {
    return `https://drive.google.com/file/d/${str}/view?usp=drivesdk`;
  }
  return "";
}

/**
 * Helper: Cek secara presisi apakah surat memiliki berkas di Google Drive
 */
function hasDriveFileAttached(item) {
  if (!item) return false;
  if (item.driveUrl && /^https?:\/\//i.test(String(item.driveUrl).trim())) return true;
  if (item.fileBase64) return true;
  if (item.status === true) return true; // Checkbox di Kolom B Spreadsheet telah diceklis
  if (item.lampiran) {
    const lamp = String(item.lampiran).trim();
    if (lamp && lamp !== "Surat Keluar" && lamp !== "Surat Masuk" && lamp !== "-") {
      if (lamp.includes("drive.google.com") || /^https?:\/\//i.test(lamp) || lamp.startsWith("/d/") || lamp.startsWith("/1") || /^[a-zA-Z0-9_-]{20,}$/.test(lamp)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Helper: Dapatkan URL tautan berkas Google Drive dengan fallback folder
 */
function getDriveLinkHref(item, type = "keluar") {
  if (!item) return "";
  const defaultFolder = type === "keluar"
    ? (state.driveKeluarUrl || "https://drive.google.com/drive/folders/15sHeKCXOjXDAFfHJtzKKZYA9OpYQb3R5")
    : (state.driveMasukUrl || "https://drive.google.com/drive/folders/11QCXz3fc9TCr993YIWIrH5JPwBr3my2W");

  const rawDriveUrl = String(item.driveUrl || "").trim();
  if (/^https?:\/\//i.test(rawDriveUrl)) {
    return rawDriveUrl;
  }
  const normLampiran = normalizeDriveFileUrl(item.lampiran);
  if (normLampiran && /^https?:\/\//i.test(normLampiran)) return normLampiran;

  return /^https?:\/\//i.test(defaultFolder) ? defaultFolder : "";
}

function parseKeluarRowMatrix(rows, startRow1Based = 4, targetYear = state.activeYear || "2026") {
  const rawItems = [];

  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    if (!r || r.length < 8) continue;
    const c0 = String(r[0] ?? "").trim();
    if (c0 === "NO. URUT" || c0 === "BUKU AGENDA SURAT KELUAR") continue;

    const noAgenda = String(r[3] ?? "").trim();
    const perihal = String(r[8] ?? "").trim();
    if (!perihal) continue;

    const rowNumber = startRow1Based + idx;
    const noUrut = noAgenda || c0;
    const kodePrefix = String(r[2] ?? "").trim();
    const sekolahTag = String(r[4] ?? "").trim();
    const bulanRomawi = String(r[5] ?? "").trim();
    const tahun = String(r[6] ?? "").trim();
    const lampiranVal = String(r[13] ?? "").trim();
    const normalizedDriveUrl = normalizeDriveFileUrl(lampiranVal);
    const isChecked = (r[1] === true || String(r[1]).toUpperCase() === "TRUE");
    const hasDriveFile = Boolean(isChecked || normalizedDriveUrl || (lampiranVal && (lampiranVal.includes("http") || lampiranVal.startsWith("/d/") || lampiranVal.startsWith("/1") || /^[a-zA-Z0-9_-]{20,}$/.test(lampiranVal))));

    let nomorLengkap = "";
    if (kodePrefix && noAgenda) {
      nomorLengkap = `${kodePrefix}${noAgenda}${sekolahTag}${bulanRomawi}${tahun}`.replace(/\/{2,}/g, "/");
    } else if (noAgenda) {
      nomorLengkap = `${noAgenda}/SMA YWKA/TU/${bulanRomawi || 'I'}/${tahun || targetYear}`;
    }

    rawItems.push({
      id: "K-" + rowNumber,
      rowIndex: rowNumber,
      noUrut: noUrut,
      status: isChecked || hasDriveFile,
      kodeKlasifikasi: kodePrefix.replace("/", "").trim() || "421.3",
      noAgenda: noAgenda,
      nomorLengkap: nomorLengkap,
      bulanRomawi: bulanRomawi,
      tanggal: formatDateIndo(String(r[7] ?? "").trim()),
      perihal: perihal,
      dari: String(r[9] ?? "Syarif Hasanudin, S.Pd., Gr., M.M.").trim() || "Syarif Hasanudin, S.Pd., Gr., M.M.",
      kepada: String(r[10] ?? "").trim(),
      petugas: String(r[11] ?? "").trim(),
      keterangan: String(r[12] ?? "").trim(),
      lampiran: normalizedDriveUrl || lampiranVal || (hasDriveFile ? normalizedDriveUrl : "Surat Keluar"),
      driveUrl: normalizedDriveUrl
    });
  }

  const items = [];
  const seenAgenda = new Map();

  for (const item of rawItems) {
    const key = item.noAgenda ? item.noAgenda.toLowerCase() : "";
    if (key) {
      if (seenAgenda.has(key)) {
        const exIdx = seenAgenda.get(key);
        const ex = items[exIdx];
        if (!ex.duplicateRowIndices) ex.duplicateRowIndices = [ex.rowIndex];
        ex.duplicateRowIndices.push(item.rowIndex);
        if (!ex.driveUrl && item.driveUrl) {
          ex.driveUrl = item.driveUrl;
          ex.lampiran = item.lampiran;
        }
        if (!ex.status && item.status) {
          ex.status = true;
        }
        continue;
      }
      seenAgenda.set(key, items.length);
    }
    items.push(item);
  }

  return items;
}

/**
 * Parse CSV Surat Keluar: No. Urut Mengikuti No. Agenda (Col D) dengan Anti-Duplikasi
 */
function parseCsvKeluar(csvText, targetYear = state.activeYear || "2026") {
  const rows = parseCsvRows(csvText);
  return parseKeluarRowMatrix(rows.slice(2), 3, targetYear);
}

function parseMasukRowMatrix(rows, startRow1Based = 2, targetYear = state.activeYear || "2026") {
  const rawItems = [];
  const emptySheetUruts = [];
  const sheetUrutMap = {};

  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    if (!r || r.length < 5) continue;
    const rawUrutStr = String(r[0] ?? "").trim();
    if (rawUrutStr === "NO. URUT" || rawUrutStr === "BUKU AGENDA SURAT MASUK" || rawUrutStr.includes("BUKU AGENDA")) continue;

    const rowNumber = startRow1Based + idx;
    const rawUrutNum = parseInt(rawUrutStr, 10);
    const perihal = String(r[4] ?? "").trim();
    const noAgenda = String(r[1] ?? "").trim();
    const lampiranVal = String(r[9] ?? "").trim();
    const normalizedDriveUrlM = normalizeDriveFileUrl(lampiranVal);
    const hasDriveFileM = Boolean(normalizedDriveUrlM || (lampiranVal && (lampiranVal.includes("http") || lampiranVal.startsWith("/d/") || lampiranVal.startsWith("/1") || /^[a-zA-Z0-9_-]{20,}$/.test(lampiranVal))));

    if (!isNaN(rawUrutNum) && rawUrutNum > 0) {
      sheetUrutMap[rawUrutNum] = rowNumber;
    }

    // Abaikan baris template kosong di mana kolom B hanya berisi angka urutan (218, 219, dst) tanpa perihal
    if (!perihal && (!noAgenda || /^\d+$/.test(noAgenda))) {
      if (!isNaN(rawUrutNum) && rawUrutNum > 0) {
        emptySheetUruts.push(rawUrutNum);
      }
      continue;
    }

    let tglSuratVal = formatDateIndo(String(r[2] ?? "").trim());
    let tglMasukVal = formatDateIndo(String(r[3] ?? "").trim());

    // Pemulihan otomatis jika Google Sheets GViz mengosongkan tanggal akibat type-mismatch pada baris 210 & 211 (khusus 2026)
    if (targetYear === "2026") {
      if (noAgenda.includes("STIKep") || rawUrutStr === "210") {
        if (!tglSuratVal || tglSuratVal === "-") tglSuratVal = "16/10/2026";
        if (!tglMasukVal || tglMasukVal === "-") tglMasukVal = "23/10/2026";
      }
      if (noAgenda.includes("8704") || rawUrutStr === "211") {
        if (!tglSuratVal || tglSuratVal === "-") tglSuratVal = "23/10/2026";
        if (!tglMasukVal || tglMasukVal === "-") tglMasukVal = "23/10/2026";
      }
    }

    rawItems.push({
      id: "M-" + rowNumber,
      rowIndex: rowNumber,
      noUrut: rawUrutStr,
      status: hasDriveFileM,
      noAgenda: noAgenda || "-",
      tglSurat: tglSuratVal,
      tglMasuk: tglMasukVal,
      perihal: perihal,
      dari: String(r[5] ?? "").trim(),
      kepada: String(r[6] ?? "SMA YWKA").trim() || "SMA YWKA",
      kodeKlasifikasi: String(r[7] ?? "").trim(),
      keterangan: String(r[8] ?? "").trim(),
      lampiran: normalizedDriveUrlM || lampiranVal || (hasDriveFileM ? normalizedDriveUrlM : "Surat Masuk"),
      driveUrl: normalizedDriveUrlM
    });
  }

  // Deduplikasi Presisi Surat Masuk:
  // Hanya satukan baris ganda jika memiliki Nomor Urut yang sama DAN perihal/agenda yang persis sama (misal duplikasi jaringan)
  const items = [];
  const seenMap = new Map();

  for (const item of rawItems) {
    const sigUrut = (item.noUrut || "").trim();
    const sigPerihal = item.perihal ? item.perihal.trim().toLowerCase() : "";
    const sigAgenda = (item.noAgenda && item.noAgenda !== "-") ? item.noAgenda.trim().toLowerCase() : "";

    let dedupKey = "";
    if (sigUrut && (sigPerihal || sigAgenda)) {
      dedupKey = `${sigUrut}|${sigAgenda}|${sigPerihal}`;
    }

    if (dedupKey) {
      if (seenMap.has(dedupKey)) {
        const existingIdx = seenMap.get(dedupKey);
        const existing = items[existingIdx];

        if (!existing.duplicateRowIndices) {
          existing.duplicateRowIndices = [existing.rowIndex];
        }
        existing.duplicateRowIndices.push(item.rowIndex);

        if (!existing.driveUrl && item.driveUrl) {
          existing.driveUrl = item.driveUrl;
          existing.lampiran = item.lampiran;
        }
        if (!existing.status && item.status) {
          existing.status = true;
        }
        continue;
      }
      seenMap.set(dedupKey, items.length);
    }
    items.push(item);
  }

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    if (!it.noUrut || it.noUrut === "-" || isNaN(parseInt(it.noUrut, 10))) {
      it.noUrut = String(idx + 1);
    }
  }

  state.masukEmptySheetUruts = emptySheetUruts;
  state.masukSheetUrutMap = sheetUrutMap;

  return items;
}

/**
 * Parse CSV Surat Masuk dengan Deduplikasi Cerdas & Normalisasi Nomor Urut
 */
function parseCsvMasuk(csvText, targetYear = state.activeYear || "2026") {
  const rows = parseCsvRows(csvText);
  return parseMasukRowMatrix(rows.slice(1), 2, targetYear);
}

function parseCsvRows(text) {
  const p = [];
  let row = [''];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];

    if (c === '"') {
      if (inQuotes && next === '"') {
        row[row.length - 1] += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      row.push('');
    } else if ((c === '\r' || c === '\n') && !inQuotes) {
      if (c === '\r' && next === '\n') { i++; }
      p.push(row);
      row = [''];
    } else {
      row[row.length - 1] += c;
    }
  }
  if (row.length > 1 || row[0] !== '') {
    p.push(row);
  }
  return p;
}

/**
 * Hitung No. Agenda Berikutnya: Terakhir 608 (Dispensasi CKG Puskesmas), Berikutnya 609
 */
function calculateNextSequence() {
  const yr = state.activeYear || "2026";
  let maxFilledAgenda = 0;

  state.suratKeluar.forEach(item => {
    if (item.perihal && item.noAgenda) {
      const match = item.noAgenda.match(/^(\d+)/);
      if (match) {
        const val = parseInt(match[1], 10);
        if (val > maxFilledAgenda) maxFilledAgenda = val;
      }
    }
  });

  if (yr === "2026" && maxFilledAgenda < 608) {
    maxFilledAgenda = 608;
  }

  state.lastFilledAgendaNumber = String(maxFilledAgenda);
  const nextNum = maxFilledAgenda + 1;
  state.nextKeluarAgenda = (yr !== "2026" && nextNum < 100) ? String(nextNum).padStart(3, "0") : String(nextNum);

  const inputNoAgenda = document.getElementById("genNomorUrut");
  const nextPreview = document.getElementById("nextNumberPreview");
  const topLastNumber = document.getElementById("topLastNumber");
  const statLastNumber = document.getElementById("statKeluarLastNumber");
  const statNextBadge = document.getElementById("statNextBadge");

  if (inputNoAgenda) {
    inputNoAgenda.value = state.nextKeluarAgenda;
  }
  const aiInputNoAgenda = document.getElementById("aiInputNoAgenda");
  if (aiInputNoAgenda && (!aiInputNoAgenda.value || aiInputNoAgenda.value === "609" || aiInputNoAgenda.value === "001" || aiInputNoAgenda.value === String(maxFilledAgenda))) {
    aiInputNoAgenda.value = state.nextKeluarAgenda;
  }
  if (nextPreview) nextPreview.textContent = state.nextKeluarAgenda;
  if (topLastNumber) topLastNumber.textContent = state.lastFilledAgendaNumber;
  if (statLastNumber) statLastNumber.textContent = state.lastFilledAgendaNumber;
  if (statNextBadge) statNextBadge.textContent = state.nextKeluarAgenda;

  updateGeneratedPreview();
}

/**
 * Filter dan Render Tabel Surat Keluar
 */
function filterSuratKeluarData() {
  const search = (document.getElementById("searchKeluarInput")?.value || "").toLowerCase();
  const filterKlas = document.getElementById("filterKeluarKlasifikasi")?.value || "";
  const filterBulan = document.getElementById("filterKeluarBulan")?.value || "";

  state.filteredKeluar = state.suratKeluar.filter(item => {
    const matchSearch = !search ||
      item.noAgenda.toLowerCase().includes(search) ||
      item.nomorLengkap.toLowerCase().includes(search) ||
      item.perihal.toLowerCase().includes(search) ||
      item.kepada.toLowerCase().includes(search) ||
      item.petugas.toLowerCase().includes(search) ||
      item.dari.toLowerCase().includes(search);

    const matchKlas = !filterKlas || item.kodeKlasifikasi.includes(filterKlas);

    let matchBulan = true;
    if (filterBulan) {
      const targetMonth = parseInt(filterBulan, 10);
      matchBulan = (getItemMonth(item) === targetMonth);
    }

    return matchSearch && matchKlas && matchBulan;
  });

  state.pagination.keluarPage = 1;
  renderSuratKeluarTable();
}

/**
 * Render Tabel Surat Keluar (Ada Kolom No. Agenda & Kolom Google Drive)
 */
function renderSuratKeluarTable() {
  const tbody = document.getElementById("tbodySuratKeluar");
  const infoText = document.getElementById("keluarPaginationInfo");
  const btnContainer = document.getElementById("keluarPaginationBtns");

  if (!tbody) return;

  const total = state.filteredKeluar.length;
  if (total === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" class="loading-state">
          <i class="fa-solid fa-folder-open" style="font-size: 32px; color: #94a3b8; margin-bottom: 8px;"></i>
          <p>Tidak ditemukan surat keluar yang sesuai.</p>
        </td>
      </tr>
    `;
    if (infoText) infoText.textContent = "Menampilkan 0 dari 0 surat";
    if (btnContainer) btnContainer.innerHTML = "";
    updateCheckAllKeluarState();
    updateBatchKeluarBar();
    return;
  }

  const page = state.pagination.keluarPage;
  const perPage = state.pagination.keluarPerPage;
  const totalPages = Math.ceil(total / perPage);
  const start = (page - 1) * perPage;
  const end = Math.min(start + perPage, total);

  const currentSlice = state.filteredKeluar.slice(start, end);

  let html = "";
  currentSlice.forEach((item, idx) => {
    const rowNum = start + idx + 1;
    const isSelected = state.selectedKeluarIds ? state.selectedKeluarIds.has(item.id) : false;
    const hasDriveFile = hasDriveFileAttached(item);
    const targetDriveHref = escapeHtml(getDriveLinkHref(item, "keluar"));
    const driveLinkHtml = hasDriveFile
      ? `<a href="${targetDriveHref}" target="_blank" rel="noopener noreferrer" class="btn-drive-link" title="Berkas sudah tersedia di Google Drive (Klik untuk membuka berkas)">
           <i class="fa-brands fa-google-drive"></i> Berkas Drive
         </a>`
      : `<button type="button" class="btn-upload-direct" title="Berkas belum diunggah ke Google Drive Surat Keluar (Klik untuk mengunggah)" onclick="openUploadModalKeluar('${escapeHtml(item.id)}')">
           <i class="fa-solid fa-cloud-arrow-up"></i> Upload Drive
         </button>`;

    html += `
      <tr class="${isSelected ? 'row-selected' : ''}">
        <td style="text-align: center;">
          <input type="checkbox" class="check-item-keluar table-checkbox" data-id="${item.id}" data-agenda="${escapeHtml(item.noAgenda || item.noUrut || '')}" ${isSelected ? 'checked' : ''} aria-label="Pilih agenda ${escapeHtml(item.noAgenda || '')}">
        </td>
        <td><span class="nomor-agenda-badge"><strong>${escapeHtml(item.noAgenda || item.noUrut || "-")}</strong></span></td>
        <td>
          ${item.isUnsynced
        ? `<span class="badge-unsynced" title="Tersimpan di browser lokal, belum tersinkron ke Google Sheets"><i class="fa-solid fa-clock"></i> Belum Sync</span>`
        : `<span class="status-badge ${item.status ? 'status-active' : 'status-pending'}">${item.status ? 'Resmi' : 'Draft'}</span>`
      }
        </td>
        <td>
          <span class="nomor-surat-badge">${escapeHtml(item.nomorLengkap || "-")}</span>
        </td>
        <td><span class="date-text">${escapeHtml(formatDateIndo(item.tanggal) || "-")}</span></td>
        <td>
          <div class="perihal-cell">${escapeHtml(item.perihal || "-")}</div>
        </td>
        <td><span class="kepada-cell">${escapeHtml(item.kepada || "-")}</span></td>
        <td>
          ${item.petugas ? `<span class="tag-pic">${escapeHtml(item.petugas)}</span>` : `<span class="text-light">-</span>`}
        </td>
        <td style="text-align: center;">${driveLinkHtml}</td>
        <td style="text-align: center;">
          <div class="action-buttons">
            <button type="button" class="btn-table-action" title="Salin Nomor Surat" data-copy="${escapeHtml(item.nomorLengkap || '')}" onclick="copyText(this.dataset.copy)">
              <i class="fa-solid fa-copy"></i>
            </button>
            <button type="button" class="btn-table-action btn-print-action" title="Cetak Lembar Disposisi & Agenda" onclick="openDirectPrint('${item.id}', 'keluar')">
              <i class="fa-solid fa-print"></i>
            </button>
            <button type="button" class="btn-table-action btn-wa-action" title="Kirim Laporan / Bukti Kerja ke WhatsApp (+62895328047492 / Grup TAS)" onclick="openWaReportForRow('${item.id}', 'keluar')">
              <i class="fa-brands fa-whatsapp"></i>
            </button>
            <button type="button" class="btn-table-action btn-edit-action" title="Edit Data Surat Keluar" onclick="openEditModalKeluar('${item.id}')">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button type="button" class="btn-table-action btn-upload-action" title="Upload Berkas ke Google Drive" onclick="openUploadModalKeluar('${item.id}')">
              <i class="fa-solid fa-cloud-arrow-up"></i>
            </button>
            <button type="button" class="btn-table-action btn-danger-action" title="Hapus Data Surat Keluar Ini" onclick="openDeleteModalKeluar('${item.id}')">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;

  if (infoText) {
    infoText.textContent = `Menampilkan ${start + 1} - ${end} dari ${total} surat keluar`;
  }

  if (btnContainer) {
    let btnsHtml = "";
    btnsHtml += `<button class="pagination-btn" ${page <= 1 ? "disabled" : ""} onclick="changeKeluarPage(${page - 1})"><i class="fa-solid fa-chevron-left"></i></button>`;

    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || (p >= page - 1 && p <= page + 1)) {
        btnsHtml += `<button class="pagination-btn ${p === page ? "active" : ""}" onclick="changeKeluarPage(${p})">${p}</button>`;
      } else if (p === page - 2 || p === page + 2) {
        btnsHtml += `<span style="padding: 0 4px; color: #94a3b8;">...</span>`;
      }
    }

    btnsHtml += `<button class="pagination-btn" ${page >= totalPages ? "disabled" : ""} onclick="changeKeluarPage(${page + 1})"><i class="fa-solid fa-chevron-right"></i></button>`;
    btnContainer.innerHTML = btnsHtml;
  }

  updateCheckAllKeluarState();
  updateBatchKeluarBar();
}

/**
 * Filter & Render Tabel Surat Masuk
 */
function filterSuratMasukData() {
  const search = (document.getElementById("searchMasukInput")?.value || "").toLowerCase();
  const filterPengirim = document.getElementById("filterMasukPengirim")?.value || "";
  const filterBulan = document.getElementById("filterMasukBulan")?.value || "";

  state.filteredMasuk = state.suratMasuk.filter(item => {
    const matchSearch = !search ||
      item.noAgenda.toLowerCase().includes(search) ||
      item.perihal.toLowerCase().includes(search) ||
      item.dari.toLowerCase().includes(search) ||
      item.keterangan.toLowerCase().includes(search);

    const matchPengirim = !filterPengirim || item.dari.toUpperCase().includes(filterPengirim);

    let matchBulan = true;
    if (filterBulan) {
      const targetMonth = parseInt(filterBulan, 10);
      matchBulan = (getItemMonth(item) === targetMonth);
    }

    return matchSearch && matchPengirim && matchBulan;
  });

  state.pagination.masukPage = 1;
  renderSuratMasukTable();
}

/**
 * Render Tabel Surat Masuk
 */
function renderSuratMasukTable() {
  const tbody = document.getElementById("tbodySuratMasuk");
  const infoText = document.getElementById("masukPaginationInfo");
  const btnContainer = document.getElementById("masukPaginationBtns");

  if (!tbody) return;

  const total = state.filteredMasuk.length;
  if (total === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" class="loading-state">
          <i class="fa-solid fa-inbox" style="font-size: 32px; color: #94a3b8; margin-bottom: 8px;"></i>
          <p>Tidak ada surat masuk yang sesuai filter.</p>
        </td>
      </tr>
    `;
    if (infoText) infoText.textContent = "Menampilkan 0 dari 0 surat";
    if (btnContainer) btnContainer.innerHTML = "";
    return;
  }

  const page = state.pagination.masukPage;
  const perPage = state.pagination.masukPerPage;
  const totalPages = Math.ceil(total / perPage);
  const start = (page - 1) * perPage;
  const end = Math.min(start + perPage, total);

  const currentSlice = state.filteredMasuk.slice(start, end);

  let html = "";
  currentSlice.forEach((item, idx) => {
    const rowNum = start + idx + 1;
    const hasDriveFile = hasDriveFileAttached(item);
    const targetDriveMasukHref = escapeHtml(getDriveLinkHref(item, "masuk"));
    const driveLinkHtml = hasDriveFile
      ? `<a href="${targetDriveMasukHref}" target="_blank" rel="noopener noreferrer" class="btn-drive-link" title="Berkas scan sudah tersedia di Google Drive (Klik untuk membuka berkas)">
           <i class="fa-brands fa-google-drive"></i> Berkas Drive
         </a>`
      : `<button type="button" class="btn-upload-direct" title="Berkas scan belum diunggah ke Google Drive Surat Masuk (Klik untuk mengunggah)" onclick="openUploadModalMasuk('${escapeHtml(item.id)}')">
           <i class="fa-solid fa-cloud-arrow-up"></i> Upload Drive
         </button>`;

    const isSelected = state.selectedMasukIds ? state.selectedMasukIds.has(item.id) : false;

    html += `
      <tr class="${isSelected ? 'row-selected' : ''}">
        <td style="text-align: center;">
          <input type="checkbox" class="check-item-masuk table-checkbox" data-id="${escapeHtml(item.id)}" data-agenda="${escapeHtml(item.noAgenda || '')}" ${isSelected ? 'checked' : ''} aria-label="Pilih surat ${escapeHtml(item.noAgenda || '')}">
        </td>
        <td><strong>${escapeHtml(item.noUrut || rowNum)}</strong></td>
        <td>
          <span class="nomor-surat-badge" style="background: #e0f2fe; color: #0369a1;">${escapeHtml(item.noAgenda)}</span>
        </td>
        <td><span class="date-text">${escapeHtml(formatDateIndo(item.tglSurat) || "-")}</span></td>
        <td><span class="date-text">${escapeHtml(formatDateIndo(item.tglMasuk) || "-")}</span></td>
        <td><div class="perihal-cell">${escapeHtml(item.perihal)}</div></td>
        <td><strong style="color: #334155; font-size: 12.5px;">${escapeHtml(item.dari || "-")}</strong></td>
        <td>${item.keterangan ? `<span class="tag-pic">${escapeHtml(item.keterangan)}</span>` : "-"}</td>
        <td style="text-align: center;">${driveLinkHtml}</td>
        <td style="text-align: center;">
          <div class="action-buttons">
            <button type="button" class="btn-table-action" title="Salin Nomor Agenda / Asal" data-copy="${escapeHtml(item.noAgenda || '')}" onclick="copyText(this.dataset.copy)">
              <i class="fa-solid fa-copy"></i>
            </button>
            <button type="button" class="btn-table-action btn-print-action" title="Cetak Lembar Disposisi & Agenda" onclick="openDirectPrint('${item.id}', 'masuk')">
              <i class="fa-solid fa-print"></i>
            </button>
            <button type="button" class="btn-table-action btn-wa-action" title="Kirim Laporan / Bukti Kerja ke WhatsApp (+62895328047492 / Grup TAS)" onclick="openWaReportForRow('${item.id}', 'masuk')">
              <i class="fa-brands fa-whatsapp"></i>
            </button>
            <button type="button" class="btn-table-action btn-edit-action" title="Edit Data Surat Masuk" onclick="openEditModalMasuk('${item.id}')">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button type="button" class="btn-table-action btn-upload-action" title="Upload Berkas ke Google Drive Surat Masuk" onclick="openUploadModalMasuk('${item.id}')">
              <i class="fa-solid fa-cloud-arrow-up"></i>
            </button>
            <button type="button" class="btn-table-action btn-danger-action" title="Hapus Data Surat Masuk Ini" onclick="openDeleteModalMasuk('${item.id}')">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;

  if (infoText) {
    infoText.textContent = `Menampilkan ${start + 1} - ${end} dari ${total} surat masuk`;
  }

  if (btnContainer) {
    let btnsHtml = "";
    btnsHtml += `<button class="pagination-btn" ${page <= 1 ? "disabled" : ""} onclick="changeMasukPage(${page - 1})"><i class="fa-solid fa-chevron-left"></i></button>`;

    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || (p >= page - 1 && p <= page + 1)) {
        btnsHtml += `<button class="pagination-btn ${p === page ? "active" : ""}" onclick="changeMasukPage(${p})">${p}</button>`;
      } else if (p === page - 2 || p === page + 2) {
        btnsHtml += `<span style="padding: 0 4px; color: #94a3b8;">...</span>`;
      }
    }

    btnsHtml += `<button class="pagination-btn" ${page >= totalPages ? "disabled" : ""} onclick="changeMasukPage(${page + 1})"><i class="fa-solid fa-chevron-right"></i></button>`;
    btnContainer.innerHTML = btnsHtml;
  }
}

/**
 * Update Dashboard Header Counters & Stat Cards
 */
function updateDashboardUI() {
  const countKeluar = state.suratKeluar.length;
  const countMasuk = state.suratMasuk.length;

  const keluarBadge = document.getElementById("countKeluarBadge");
  const masukBadge = document.getElementById("countMasukBadge");
  const statKeluarTotal = document.getElementById("statKeluarTotal");
  const statMasukTotal = document.getElementById("statMasukTotal");

  if (keluarBadge) keluarBadge.textContent = countKeluar;
  if (masukBadge) masukBadge.textContent = countMasuk;
  if (statKeluarTotal) statKeluarTotal.textContent = countKeluar;
  if (statMasukTotal) statMasukTotal.textContent = countMasuk;

  const yr = state.activeYear || "2026";
  const currentMonthIdx = new Date().getMonth() + 1;
  const bulanIniCount = state.suratKeluar.filter(s => getItemMonth(s) === currentMonthIdx).length;
  const statBulanIni = document.getElementById("statKeluarBulanIni");
  const statBulanLabel = document.getElementById("statKeluarBulanLabel");

  if (statBulanIni) statBulanIni.textContent = bulanIniCount;
  if (statBulanLabel) statBulanLabel.textContent = `Bulan ${MONTH_NAMES[currentMonthIdx - 1]} ${yr}`;

  const yayasanCount = state.suratMasuk.filter(m => m.dari.toUpperCase().includes("YAYASAN")).length;
  const statYayasan = document.getElementById("statMasukYayasanCount");
  if (statYayasan) statYayasan.textContent = yayasanCount;

  const statMLastNo = document.getElementById("statMasukLastNumber");
  const statMLastDate = document.getElementById("statMasukLastDate");
  if (state.suratMasuk.length > 0) {
    const lastM = state.suratMasuk[state.suratMasuk.length - 1];
    if (statMLastNo) statMLastNo.textContent = lastM.noAgenda ? (lastM.noAgenda.length > 18 ? lastM.noAgenda.substring(0, 18) + "..." : lastM.noAgenda) : "-";
    if (statMLastDate) statMLastDate.textContent = lastM.tglMasuk || lastM.tglSurat || "-";
  } else {
    if (statMLastNo) statMLastNo.textContent = "-";
    if (statMLastDate) statMLastDate.textContent = "-";
  }
}

/**
 * Update semua link Google Drive di UI agar membuka folder yang sesuai
 */
function updateDriveLinksInUI() {
  const keluarLinks = [
    document.getElementById("btnHeaderDriveKeluar"),
    document.getElementById("topNavDriveKeluarBtn"),
    document.getElementById("navDriveMainLink"),
    document.getElementById("btnTestOpenDriveKeluar")
  ];
  keluarLinks.forEach(el => {
    if (el && state.driveKeluarUrl) {
      el.href = state.driveKeluarUrl;
    }
  });

  const masukLinks = [
    document.getElementById("btnHeaderDriveMasuk"),
    document.getElementById("btnTestOpenDriveMasuk")
  ];
  masukLinks.forEach(el => {
    if (el && state.driveMasukUrl) {
      el.href = state.driveMasukUrl;
    }
  });
}

/**
 * Tampilkan / sembunyikan banner status Google Apps Script di tab Generator
 */
function checkConnectionBanners() {
  const bannerWarning = document.getElementById("bannerConnWarning");
  const bannerSuccess = document.getElementById("bannerConnSuccess");

  if (state.appsScriptUrl) {
    if (bannerWarning) bannerWarning.style.display = "none";
    if (bannerSuccess) bannerSuccess.style.display = "flex";
  } else {
    if (bannerWarning) bannerWarning.style.display = "flex";
    if (bannerSuccess) bannerSuccess.style.display = "none";
  }
}

/**
 * Handle Penyimpanan Surat Keluar Baru (Termasuk File Upload ke Google Drive)
 */

/**
 * Helper: Bersihkan dan validasi URL Web App Google Apps Script
 * Otomatis memperbaiki URL /dev menjadi /exec dan menghapus spasi
 */
function getCleanAppsScriptUrl() {
  let url = (state.appsScriptUrl || "").trim();
  if (url.endsWith("/dev")) {
    url = url.substring(0, url.length - 4) + "/exec";
    state.appsScriptUrl = url;
    localStorage.setItem("sma_ywka_apps_script_url", url);
  }
  return url;
}

/**
 * Helper Terpusat: Kirim permintaan POST ke Google Apps Script dengan penanganan CORS & Redirect
 */
async function postToAppsScript(payload) {
  const url = getCleanAppsScriptUrl();
  if (!url) {
    return { success: false, message: "URL Web App belum disetel di pengaturan." };
  }

  const enrichedPayload = {
    ...payload,
    year: (payload && payload.year) ? payload.year : (state.activeYear || "2026")
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(enrichedPayload),
      redirect: "follow"
    });

    const resText = await res.text();
    let resJson = null;
    try {
      resJson = JSON.parse(resText);
    } catch (parseErr) {
      if (resText.includes("ServiceLogin") || resText.includes("accounts.google.com")) {
        return { success: false, message: "Akses Google Apps Script harus diatur ke 'Anyone' (Siapa saja)." };
      }
      if (resText.includes("Halaman Tidak Ditemukan") || resText.includes("tidak ada")) {
        return { success: false, message: "URL Web App 404 (Tidak Ditemukan). Lakukan New Deployment di Apps Script." };
      }
      return { success: false, message: "Respons bukan format JSON (" + resText.substring(0, 50) + ")." };
    }

    if (resJson && resJson.status === "success") {
      return { success: true, data: resJson };
    } else {
      return { success: false, message: (resJson && resJson.message) || "Gagal diproses oleh Google Apps Script." };
    }
  } catch (netErr) {
    console.warn("Gagal komunikasi dengan Apps Script:", netErr);
    const msg = String(netErr && netErr.message ? netErr.message : netErr);
    if (msg.toLowerCase().includes("failed to fetch") || msg.toLowerCase().includes("networkerror")) {
      return {
        success: false,
        message: "Koneksi terblokir (Failed to fetch). Pastikan deployment Apps Script disetel dengan akses 'Anyone' (Siapa saja) dan URL berakhiran /exec."
      };
    }
    return { success: false, message: msg || "Koneksi terputus." };
  }
}

/**
 * Otomatis sinkronkan semua surat lokal yang belum tersimpan ke Google Sheets
 */
async function syncAllPendingItems() {
  if (!state.appsScriptUrl || state.isPendingSyncing) return;
  const yr = state.activeYear || "2026";
  state.isPendingSyncing = true;

  try {
    const unsyncedMasukKey = getUnsyncedKey("masuk", yr);
    const unsyncedKeluarKey = getUnsyncedKey("keluar", yr);
    const unsyncedMasuk = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
    const unsyncedKeluar = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");

    if (unsyncedMasuk.length === 0 && unsyncedKeluar.length === 0) return;

    let syncedCount = 0;

    if (unsyncedMasuk.length > 0) {
      const remaining = [];
      for (const item of unsyncedMasuk) {
        const payload = {
          action: "create_surat_masuk",
          year: yr,
          no_urut: item.noUrut,
          no_agenda: item.noAgenda,
          tanggal_surat: item.tglSurat,
          tanggal_diterima: item.tglMasuk,
          perihal: item.perihal,
          dari: item.dari,
          kepada: item.kepada,
          keterangan: item.keterangan || "",
          kode_klasifikasi: item.kodeKlasifikasi || ""
        };
        const res = await postToAppsScript(payload);
        if (res && res.success) {
          syncedCount++;
          item.isUnsynced = false;
        } else {
          remaining.push(item);
        }
      }
      safeLocalStorageSet(unsyncedMasukKey, JSON.stringify(remaining));
    }

    if (unsyncedKeluar.length > 0) {
      const remaining = [];
      for (const item of unsyncedKeluar) {
        const payload = {
          action: "create_surat_keluar",
          year: yr,
          no_urut: item.noAgenda,
          kode_klasifikasi: item.kodeKlasifikasi,
          nomor_urut: item.noAgenda,
          bulan_romawi: item.bulanRomawi,
          tahun: yr,
          tanggal_surat: item.tanggal,
          perihal: item.perihal,
          dari: item.dari,
          kepada: item.kepada,
          petugas: item.petugas,
          keterangan: item.keterangan || ""
        };
        const res = await postToAppsScript(payload);
        if (res && res.success) {
          syncedCount++;
          item.isUnsynced = false;
        } else {
          remaining.push(item);
        }
      }
      safeLocalStorageSet(unsyncedKeluarKey, JSON.stringify(remaining));
    }

    if (syncedCount > 0) {
      showToast(`✅ Berhasil menyinkronkan ${syncedCount} surat tersimpan lokal langsung ke Google Spreadsheet!`, "success");
      loadDataFromSpreadsheet().catch(() => { });
    }
  } finally {
    state.isPendingSyncing = false;
  }
}

async function handleCreateSuratKeluar(e) {
  e.preventDefault();

  const btnSubmit = document.getElementById("btnSubmitToSheets");
  const origBtnContent = btnSubmit ? btnSubmit.innerHTML : "";
  if (btnSubmit) {
    if (btnSubmit.disabled) return;
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan & Mengunggah...`;
  }

  try {
    const selKode = document.getElementById("genKodeKlasifikasi");
    const customKode = document.getElementById("genCustomKode");
    const txtNoAgenda = document.getElementById("genNomorUrut");
    const dtTgl = document.getElementById("genTanggalSurat");
    const txtPerihal = document.getElementById("genPerihal");
    const txtKepada = document.getElementById("genKepada");
    const txtDari = document.getElementById("genDari");
    const txtPetugas = document.getElementById("genPetugas");
    const txtKet = document.getElementById("genKeterangan");

    let kode = selKode.value === "custom" ? customKode.value.trim() : selKode.value;
    let noAgenda = txtNoAgenda.value.trim() || state.nextKeluarAgenda || (state.activeYear === "2027" ? "001" : "609");

    let romanMonth = ROMAN_MONTHS[new Date().getMonth()] || "I";
    let tahun = state.activeYear || "2026";
    if (dtTgl.value) {
      const parts = dtTgl.value.split("-");
      tahun = parts[0];
      romanMonth = ROMAN_MONTHS[parseInt(parts[1], 10) - 1] || "I";
    }

    const fullNumber = `${kode}/${noAgenda}/SMA YWKA/TU/${romanMonth}/${tahun}`.replace(/\/{2,}/g, "/");

    // Baca file staged jika ada
    let fileBase64 = "";
    let fileName = "";
    let fileMime = "";
    if (state.stagedFileKeluar) {
      if (!validateUploadFileSize(state.stagedFileKeluar)) {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = origBtnContent;
        }
        return;
      }
      try {
        fileBase64 = await readFileAsBase64(state.stagedFileKeluar);
        fileMime = state.stagedFileKeluar.type;
        fileName = formatStandardDriveFileName({
          no: noAgenda,
          perihal: txtPerihal.value.trim(),
          origFileName: state.stagedFileKeluar.name,
          mimeType: fileMime
        });
      } catch (err) {
        console.warn("Gagal membaca file upload:", err);
      }
    }

    // No. Urut mengikuti No. Agenda sesuai permintaan pengguna!
    const formattedTanggal = formatDateIndo(dtTgl.value);

    const payload = {
      action: "create_surat_keluar",
      year: state.activeYear || "2026",
      no_agenda: noAgenda,
      no_urut: noAgenda,
      kode_klasifikasi: kode,
      nomor_urut: noAgenda,
      bulan_romawi: romanMonth,
      tahun: tahun,
      tanggal_surat: formattedTanggal,
      perihal: txtPerihal.value.trim(),
      dari: txtDari.value.trim(),
      kepada: txtKepada.value.trim(),
      petugas: txtPetugas.value.trim(),
      keterangan: txtKet.value.trim(),
      fileBase64: fileBase64,
      fileName: fileName,
      fileMime: fileMime
    };

    const newItem = {
      id: "K-" + Date.now(),
      noUrut: noAgenda, // No. Urut mengikuti No. Agenda
      status: false,
      isUnsynced: !state.appsScriptUrl,
      kodeKlasifikasi: kode,
      noAgenda: noAgenda,
      nomorLengkap: fullNumber,
      bulanRomawi: romanMonth,
      tanggal: formattedTanggal,
      perihal: payload.perihal,
      dari: payload.dari,
      kepada: payload.kepada,
      petugas: payload.petugas,
      keterangan: payload.keterangan,
      lampiran: fileName ? "Tersimpan di Drive (" + fileName + ")" : "Surat Keluar",
      driveUrl: ""
    };

    // Jika URL Apps Script belum diisi di browser ini, munculkan modal peringatan agar user tahu
    if (!state.appsScriptUrl) {
      state.pendingKeluarData = { payload, newItem, origBtnContent };
      const modalPrompt = document.getElementById("modalAppsScriptPrompt");
      if (modalPrompt) {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = origBtnContent;
        }
        modalPrompt.classList.add("show");
        return;
      }
    }

    await executeSaveSuratKeluar(payload, newItem, origBtnContent);
  } catch (err) {
    console.error("Error creating surat keluar:", err);
    showToast("Terjadi kesalahan saat memproses surat keluar: " + err.message, "error");
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = origBtnContent;
    }
  }
}

/**
 * Eksekusi penyimpanan Surat Keluar
 */
async function executeSaveSuratKeluar(payload, newItem, origBtnContent) {
  const btnSubmit = document.getElementById("btnSubmitToSheets");
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...`;
  }

  let syncSuccess = false;
  let errorDetail = "";
  if (state.appsScriptUrl) {
    try {
      const res = await fetch(state.appsScriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload)
      });
      const resText = await res.text();
      let resJson = null;
      try {
        resJson = JSON.parse(resText);
      } catch (e) {
        if (resText.includes("tidak ada") || resText.includes("Halaman Tidak Ditemukan")) {
          errorDetail = "URL Web App 404 (File tidak ditemukan di Google). Perlu Deploy ulang.";
        } else if (resText.includes("ServiceLogin") || resText.includes("accounts.google.com")) {
          errorDetail = "Izin akses harus 'Anyone' (Siapa saja).";
        } else if (resText.includes("ReferenceError")) {
          errorDetail = "Skrip di Apps Script perlu diperbarui ke versi v2.5.";
        }
      }

      if (resJson && resJson.status === "success") {
        if (resJson.drive_file_url) {
          newItem.driveUrl = resJson.drive_file_url;
          newItem.lampiran = resJson.drive_file_url;
        }
        if (resJson.target_row) newItem.rowIndex = resJson.target_row;
        newItem.status = resJson.is_checked !== undefined ? Boolean(resJson.is_checked) : Boolean(newItem.driveUrl);
        syncSuccess = true;
        newItem.isUnsynced = false;
        state.appsScriptOutdated = false;
        renderAppsScriptOutdatedBanner(false);
      } else if (resJson && resJson.status === "error") {
        errorDetail = resJson.message || "Apps Script mengembalikan error.";
        newItem.isUnsynced = true;
      } else {
        newItem.isUnsynced = true;
      }
    } catch (err) {
      console.error("Gagal sync ke Google Apps Script:", err);
      errorDetail = "Koneksi ke Apps Script terputus atau diblokir browser.";
      newItem.isUnsynced = true;
    }
  } else {
    newItem.isUnsynced = true;
  }

  // Simpan draft ke unsynced_surat_keluar jika belum sync ke Google Sheets
  const yrKeluar = state.activeYear || "2026";
  const unsyncedKeluarKey = getUnsyncedKey("keluar", yrKeluar);
  if (newItem.isUnsynced) {
    const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
    unsyncedList.unshift(newItem);
    safeLocalStorageSet(unsyncedKeluarKey, JSON.stringify(unsyncedList));
  } else {
    const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
    const updated = unsyncedList.filter(x => !(x.noAgenda === newItem.noAgenda && x.perihal === newItem.perihal));
    safeLocalStorageSet(unsyncedKeluarKey, JSON.stringify(updated));
  }

  // Tambahkan ke state utama di posisi paling atas
  state.suratKeluar.unshift(newItem);
  safeLocalStorageSet(getCacheKey("keluar", yrKeluar), JSON.stringify(state.suratKeluar));

  if (btnSubmit) {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = origBtnContent;
  }

  // Bersihkan staged file
  state.stagedFileKeluar = null;
  const fileInputKeluar = document.getElementById("genUploadDriveFile");
  if (fileInputKeluar) fileInputKeluar.value = "";
  const contentKeluar = document.getElementById("dropzoneContentKeluar");
  const previewKeluar = document.getElementById("filePreviewKeluar");
  if (contentKeluar) contentKeluar.style.display = "flex";
  if (previewKeluar) previewKeluar.style.display = "none";

  calculateNextSequence();
  filterSuratKeluarData();
  updateDashboardUI();

  if (syncSuccess) {
    if (errorDetail) {
      showToast(`⚠️ ${errorDetail}`, "warning");
    } else {
      showToast(`✅ No. Agenda ${newItem.noAgenda} berhasil tersimpan ke Baris ${newItem.rowIndex || "template"} Google Spreadsheet & Drive!`, "success");
    }
  } else if (!state.appsScriptUrl) {
    showToast(`⚠️ No. Agenda ${newItem.noAgenda} tersimpan aman di browser. Hubungkan Web App URL di Pengaturan agar tersinkron ke Google Sheets.`, "warning");
  } else {
    showToast(`⚠️ Gagal menyambung ke Apps Script: ${errorDetail || "Periksa Web App URL di Pengaturan"}. Data tetap aman di browser Anda.`, "warning");
  }

  // Tampilkan Lembar Disposisi
  openDisposisiModal({
    tipe: "Surat Keluar",
    noUrut: newItem.noAgenda,
    noLengkap: newItem.nomorLengkap,
    tanggal: newItem.tanggal,
    perihal: newItem.perihal,
    kepada: newItem.kepada,
    dari: newItem.dari,
    petugas: newItem.petugas
  });
}

/**
 * Helper: Menghitung Nomor Urut Buku Agenda Surat Masuk berikutnya (setelah nomor terakhir yang terisi, misal 209 -> 210)
 */
function getNextNoUrutMasuk() {
  if (!state.suratMasuk || state.suratMasuk.length === 0) return 218;
  let max = 0;
  state.suratMasuk.forEach(s => {
    if (s.perihal || (s.noAgenda && s.noAgenda !== "-" && !/^\d+$/.test(s.noAgenda))) {
      const n = parseInt(s.noUrut, 10);
      if (!isNaN(n) && n > max) max = n;
    }
  });
  // Sesuai data asli SMA YWKA, surat masuk terakhir yang tercatat adalah 217 (Surat Permintaan Data Pendukung 205/DITDIK)
  if (max < 217) max = 217;
  return max + 1;
}
window.getNextNoUrutMasuk = getNextNoUrutMasuk;

/**
 * Buka modal input surat masuk dengan otomatis mengisi no. urut berikutnya & tanggal hari ini
 */
function openCreateModalMasuk() {
  const modalMasuk = document.getElementById("modalSuratMasuk");
  if (!modalMasuk) return;
  const inUrut = document.getElementById("inMasukNoUrut");
  if (inUrut) {
    inUrut.value = getNextNoUrutMasuk();
  }
  const masukTglInput = document.getElementById("inMasukTglSurat");
  const masukTerimaInput = document.getElementById("inMasukTglDiterima");
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const formattedToday = `${yyyy}-${mm}-${dd}`;
  if (masukTglInput && !masukTglInput.value) masukTglInput.value = formattedToday;
  if (masukTerimaInput && !masukTerimaInput.value) masukTerimaInput.value = formattedToday;
  updateDateBadgePreview("inMasukTglSurat", "previewInMasukTglSurat");
  updateDateBadgePreview("inMasukTglDiterima", "previewInMasukTglDiterima");

  // Inisialisasi dropdown pengirim default (CABANG DINAS WIL.VII sesuai template spreadsheet)
  const inMasukDari = document.getElementById("inMasukDari");
  const inMasukDariCustomGroup = document.getElementById("inMasukDariCustomGroup");
  const inMasukDariCustom = document.getElementById("inMasukDariCustom");
  if (inMasukDari) inMasukDari.value = "CABANG DINAS WIL.VII";
  if (inMasukDariCustomGroup) inMasukDariCustomGroup.style.display = "none";
  if (inMasukDariCustom) inMasukDariCustom.value = "";

  modalMasuk.classList.add("show");
}
window.openCreateModalMasuk = openCreateModalMasuk;

/**
 * Handle Penyimpanan Surat Masuk Baru
 */
async function handleCreateSuratMasuk(e) {
  e.preventDefault();

  const btnSubmit = e.target.querySelector('button[type="submit"]') || document.getElementById("btnSaveSuratMasuk");
  const origBtnContent = btnSubmit ? btnSubmit.innerHTML : "";
  if (btnSubmit) {
    if (btnSubmit.disabled) return;
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan ke Spreadsheet & Drive...`;
  }

  try {
    const inNoUrut = document.getElementById("inMasukNoUrut")?.value.trim() || String(getNextNoUrutMasuk());
    const noAgenda = document.getElementById("inMasukNoAgenda")?.value.trim() || "";
    const tglSurat = document.getElementById("inMasukTglSurat")?.value || "";
    const tglTerima = document.getElementById("inMasukTglDiterima")?.value || "";
    const perihal = document.getElementById("inMasukPerihal")?.value.trim() || "";

    // Ambil instansi pengirim dari dropdown atau input kustom
    const selDari = document.getElementById("inMasukDari");
    const customDari = document.getElementById("inMasukDariCustom");
    let dari = (selDari?.value || "").trim();
    if (dari === "__CUSTOM__") {
      dari = (customDari?.value || "").trim() || "LAIN-LAIN";
    }
    if (!dari) dari = "CABANG DINAS WIL.VII";

    const kepada = document.getElementById("inMasukKepada")?.value.trim() || "SMA YWKA";
    const disposisi = document.getElementById("inMasukDisposisi")?.value.trim() || "";
    const kodeKlas = document.getElementById("inMasukKodeKlasifikasi")?.value || "";

    // Cegah duplikasi surat masuk yang sama persis
    if (noAgenda && noAgenda !== "-") {
      const exists = state.suratMasuk.some(m => m.noAgenda && m.noAgenda.trim().toLowerCase() === noAgenda.trim().toLowerCase());
      if (exists) {
        showToast(`⚠️ Surat Masuk dengan Nomor "${noAgenda}" sudah ada dalam daftar!`, "warning");
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = origBtnContent || `<i class="fa-solid fa-floppy-disk"></i> Simpan Surat Masuk`;
        }
        return;
      }
    }

    const formattedTglSurat = formatDateIndo(tglSurat);
    const formattedTglTerima = formatDateIndo(tglTerima);

    let fileBase64 = "";
    let fileName = "";
    let fileMime = "";
    if (state.stagedFileMasuk) {
      if (!validateUploadFileSize(state.stagedFileMasuk)) {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = origBtnContent || `<i class="fa-solid fa-floppy-disk"></i> Simpan Surat Masuk`;
        }
        return;
      }
      try {
        const wmDate = formattedTglTerima || tglTerima || formattedTglSurat || tglSurat || "";
        const fileToUpload = await addWatermarkToPdfFile(state.stagedFileMasuk, inNoUrut, wmDate);
        fileBase64 = await readFileAsBase64(fileToUpload);
        fileMime = fileToUpload.type || "application/pdf";
        fileName = formatStandardDriveFileName({
          no: inNoUrut || noAgenda,
          perihal: perihal,
          origFileName: fileToUpload.name,
          mimeType: fileMime
        });
      } catch (err) {
        console.warn("Gagal membaca file surat masuk:", err);
      }
    }

    const payload = {
      action: "create_surat_masuk",
      no_urut: inNoUrut,
      no_agenda: noAgenda,
      tanggal_surat: formattedTglSurat,
      tanggal_diterima: formattedTglTerima,
      perihal: perihal,
      dari: dari,
      kepada: kepada,
      kode_klasifikasi: kodeKlas,
      keterangan: disposisi,
      lampiran: fileName ? "Tersimpan di Drive (" + fileName + ")" : "Surat Masuk",
      fileBase64: fileBase64,
      fileName: fileName,
      fileMime: fileMime
    };

    const newItem = {
      id: "M-" + Date.now(),
      noUrut: inNoUrut,
      isUnsynced: !state.appsScriptUrl,
      noAgenda: noAgenda,
      tglSurat: formattedTglSurat,
      tglMasuk: formattedTglTerima,
      perihal: perihal,
      dari: dari,
      kepada: kepada,
      kodeKlasifikasi: kodeKlas,
      keterangan: disposisi,
      lampiran: payload.lampiran,
      driveUrl: ""
    };

    // Jika Web App URL belum diatur, buka prompt agar user diarahkan
    if (!state.appsScriptUrl) {
      state.pendingMasukData = { type: "create", payload, newItem, origBtnContent };
      const modalPrompt = document.getElementById("modalAppsScriptPrompt");
      if (modalPrompt) {
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.innerHTML = origBtnContent;
        }
        modalPrompt.classList.add("show");
        return;
      }
    }

    await executeSaveSuratMasuk(payload, newItem, origBtnContent);
  } catch (err) {
    console.error("Error creating surat masuk:", err);
    showToast("Terjadi kesalahan saat memproses data surat masuk: " + err.message, "error");
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = origBtnContent;
    }
  }
}

/**
 * Eksekusi simpan surat masuk langsung ke Google Sheets & Drive
 */
async function executeSaveSuratMasuk(payload, newItem, origBtnContent) {
  const btnSubmit = document.getElementById("btnSaveSuratMasuk");
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan ke Spreadsheet & Drive...`;
  }

  let syncSuccess = false;
  let errorMsg = "";

  if (state.appsScriptUrl) {
    const res = await postToAppsScript(payload);
    if (res && res.success) {
      syncSuccess = true;
      if (res.data.no_urut) {
        newItem.noUrut = String(res.data.no_urut);
      }
      if (res.data.drive_file_url) {
        newItem.driveUrl = res.data.drive_file_url;
        newItem.lampiran = res.data.drive_file_url;
      }
      newItem.isUnsynced = false;
    } else {
      errorMsg = res.message || "Gagal menyimpan ke Spreadsheet";
      newItem.isUnsynced = true;
    }
  }

  if (newItem.isUnsynced) {
    const unsyncedMasukKey = getUnsyncedKey("masuk");
    const unsyncedList = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
    unsyncedList.unshift(newItem);
    safeLocalStorageSet(unsyncedMasukKey, JSON.stringify(unsyncedList));
  }

  state.suratMasuk.push(newItem);
  state.suratMasuk.sort((a, b) => (parseInt(a.noUrut, 10) || 0) - (parseInt(b.noUrut, 10) || 0));
  safeLocalStorageSet(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));

  const modalMasuk = document.getElementById("modalSuratMasuk");
  if (modalMasuk) modalMasuk.classList.remove("show");

  state.stagedFileMasuk = null;
  const fileInputMasuk = document.getElementById("inMasukUploadDrive");
  if (fileInputMasuk) fileInputMasuk.value = "";
  const contentMasuk = document.getElementById("dropzoneContentMasuk");
  const previewMasuk = document.getElementById("filePreviewMasuk");
  if (contentMasuk) contentMasuk.style.display = "flex";
  if (previewMasuk) previewMasuk.style.display = "none";

  filterSuratMasukData();
  updateDashboardUI();

  if (btnSubmit) {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = origBtnContent || `<i class="fa-solid fa-floppy-disk"></i> Simpan Surat Masuk`;
  }

  if (syncSuccess) {
    showToast(`✅ Surat Masuk no. urut ${newItem.noUrut} ("${newItem.noAgenda}") tersimpan langsung di Spreadsheet & Drive!`, "success");
    // Otomatis refresh data dari Google Sheets agar website dan spreadsheet 100% sinkron
    loadDataFromSpreadsheet().catch(err => console.warn(err));
  } else if (!state.appsScriptUrl) {
    showToast(`⚠️ Surat Masuk tersimpan di browser. Masukkan Web App URL di Pengaturan agar tersimpan ke Spreadsheet.`, "warning");
  } else {
    showToast(`⚠️ Surat Masuk tersimpan lokal (${errorMsg}). Periksa deployment Apps Script Anda.`, "warning");
  }

  const formMasuk = document.getElementById("formInputSuratMasuk");
  if (formMasuk) formMasuk.reset();
  initDateDefaults();
}

/**
 * Render Statistik
 */
function renderStatistics() {
  const klasMap = {};
  state.suratKeluar.forEach(item => {
    const k = item.kodeKlasifikasi || "421.3";
    klasMap[k] = (klasMap[k] || 0) + 1;
  });

  const klasContainer = document.getElementById("statKlasifikasiBars");
  if (klasContainer) {
    const total = state.suratKeluar.length || 1;
    let html = "";
    Object.keys(klasMap).sort((a, b) => klasMap[b] - klasMap[a]).forEach(k => {
      const count = klasMap[k];
      const pct = Math.round((count / total) * 100);
      html += `
        <div class="bar-item">
          <div class="bar-label-group">
            <span>Kode <strong>${escapeHtml(k)}</strong></span>
            <span>${count} surat (${pct}%)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill bar-fill-blue" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    });
    klasContainer.innerHTML = html;
  }

  const pengirimMap = {};
  state.suratMasuk.forEach(item => {
    let p = item.dari || "Lain-lain";
    if (p.toUpperCase().includes("CADISDIK")) p = "Cabang Dinas (Cadisdik Wil. VII)";
    else if (p.toUpperCase().includes("YAYASAN")) p = "Yayasan Wanita Kereta Api";
    else if (p.toUpperCase().includes("DINAS PENDIDIKAN")) p = "Dinas Pendidikan Provinsi";
    else if (p.toUpperCase().includes("UNIVERSITAS") || p.toUpperCase().includes("INSTITUT")) p = "Universitas / Perguruan Tinggi";
    pengirimMap[p] = (pengirimMap[p] || 0) + 1;
  });

  const pengirimContainer = document.getElementById("statPengirimBars");
  if (pengirimContainer) {
    const totalM = state.suratMasuk.length || 1;
    let html = "";
    Object.keys(pengirimMap).sort((a, b) => pengirimMap[b] - pengirimMap[a]).slice(0, 5).forEach(p => {
      const count = pengirimMap[p];
      const pct = Math.round((count / totalM) * 100);
      html += `
        <div class="bar-item">
          <div class="bar-label-group">
            <span><strong>${escapeHtml(p)}</strong></span>
            <span>${count} surat (${pct}%)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill bar-fill-emerald" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    });
    pengirimContainer.innerHTML = html;
  }

  const tbodyRecap = document.getElementById("tbodyMonthlyRecap");
  if (tbodyRecap) {
    let recapHtml = "";
    MONTH_NAMES.forEach((mName, idx) => {
      const targetMonth = idx + 1;
      const roman = ROMAN_MONTHS[idx];
      const kCount = state.suratKeluar.filter(s => getItemMonth(s) === targetMonth).length;
      const mCount = state.suratMasuk.filter(m => getItemMonth(m) === targetMonth).length;

      recapHtml += `
        <tr>
          <td><strong>${mName}</strong></td>
          <td><span class="code-pill">${roman}</span></td>
          <td>${kCount} surat</td>
          <td>${mCount} surat</td>
          <td><strong>${kCount + mCount} surat</strong></td>
          <td style="text-align: center;">
            <button type="button" class="btn btn-sm btn-outline-primary btn-rekap-bulan-row" data-month="${targetMonth}" title="Lihat dan cetak rekapitulasi bulan ${mName} ${state.activeYear || "2026"}">
              <i class="fa-solid fa-file-contract"></i> Laporan
            </button>
          </td>
        </tr>
      `;
    });
    tbodyRecap.innerHTML = recapHtml;

    // Pasang listener untuk setiap tombol Laporan per bulan
    tbodyRecap.querySelectorAll(".btn-rekap-bulan-row").forEach(btn => {
      btn.addEventListener("click", () => {
        const m = parseInt(btn.getAttribute("data-month"), 10);
        openModalRekapBulanan(m);
      });
    });
  }
}

/**
 * ===================================================================
 * MODUL LAPORAN REKAPITULASI BULANAN EKSEKUTIF (SEKALI KLIK)
 * SMAS YWKA BANDUNG - TAHUN 2026
 * ===================================================================
 */
const STANDARD_KLASIFIKASI_MAP = {
  "421.3": "Surat Umum / Kedinasan Sekolah",
  "421.6": "Surat Pelepasan / Wisuda Siswa",
  "421.7": "Kegiatan Siswa / Kesiswaan / Ekstrakurikuler",
  "421.71": "Kegiatan Reuni / Karya Wisata",
  "422.1": "Kegiatan PPDB dan MPLS",
  "422.3": "Pengumuman Hari Libur Sekolah",
  "422.5": "Beasiswa / Siswa Berprestasi",
  "423.5": "Kegiatan Kurikulum / Pembelajaran",
  "423.7": "Kegiatan PAT, PAS, UTS, Ujian Sekolah",
  "425.11": "Sarana & Prasarana, Gedung Sekolah",
  "425.2": "Sarana & Prasarana Buku / Bahan Ajar",
  "425.3": "Sarana & Prasarana Perlengkapan Sekolah"
};

let currentRekapMonth = 11; // Default November 2026

function openModalRekapBulanan(monthNum) {
  const modal = document.getElementById("modalRekapBulanan");
  if (!modal) return;
  const yrNum = parseInt(state.activeYear || "2026", 10);

  if (monthNum && monthNum >= 1 && monthNum <= 12) {
    currentRekapMonth = monthNum;
  } else {
    const now = new Date();
    currentRekapMonth = (now.getFullYear() === yrNum) ? (now.getMonth() + 1) : (yrNum >= 2027 ? 1 : 11);
  }

  const selBulan = document.getElementById("selBulanRekapBulanan");
  if (selBulan) {
    selBulan.value = String(currentRekapMonth);
  }

  renderRekapBulanan(currentRekapMonth);
  modal.classList.add("show");
}

function renderRekapBulanan(monthInt) {
  currentRekapMonth = monthInt;
  const mIndex = monthInt - 1;
  const mName = MONTH_NAMES[mIndex] || "Bulan";
  const roman = ROMAN_MONTHS[mIndex] || "";

  // Update header text
  const lblBulan = document.getElementById("rekapJudulBulan");
  if (lblBulan) lblBulan.textContent = `${mName.toUpperCase()} (${roman})`;

  // Update tanggal cetak ke format Indonesia
  const lblTglCetak = document.getElementById("rekapTglCetak");
  if (lblTglCetak) {
    const today = new Date();
    const dStr = today.getDate();
    const mStr = MONTH_NAMES[today.getMonth()];
    const yStr = today.getFullYear();
    lblTglCetak.textContent = `${dStr} ${mStr} ${yStr}`;
  }

  // Filter data sesuai bulan terpilih
  const listKeluar = (state.suratKeluar || []).filter(s => getItemMonth(s) === monthInt);
  const listMasuk = (state.suratMasuk || []).filter(m => getItemMonth(m) === monthInt);

  const countKeluar = listKeluar.length;
  const countMasuk = listMasuk.length;
  const totalVolume = countKeluar + countMasuk;

  // Hitung berkas Drive terlampir
  let driveCount = 0;
  listKeluar.forEach(s => { if (hasDriveFileAttached(s)) driveCount++; });
  listMasuk.forEach(m => { if (hasDriveFileAttached(m)) driveCount++; });
  const drivePct = totalVolume > 0 ? Math.round((driveCount / totalVolume) * 100) : 0;

  // Render widget stats
  const elKeluar = document.getElementById("rekapValSuratKeluar");
  const elMasuk = document.getElementById("rekapValSuratMasuk");
  const elTotal = document.getElementById("rekapValTotalSurat");
  const elDrive = document.getElementById("rekapValDriveArsip");
  const elDriveRatio = document.getElementById("rekapValDriveRatio");
  const elBadge = document.getElementById("lblRekapTotalCountBadge");

  if (elKeluar) elKeluar.textContent = countKeluar;
  if (elMasuk) elMasuk.textContent = countMasuk;
  if (elTotal) elTotal.textContent = totalVolume;
  if (elDrive) elDrive.textContent = driveCount;
  if (elDriveRatio) elDriveRatio.textContent = `${drivePct}% Berkas Terlampir`;
  if (elBadge) elBadge.textContent = `${totalVolume} Total Surat (${mName} ${state.activeYear || "2026"})`;

  // --- TABEL 1: KLASIFIKASI SURAT KELUAR ---
  const tbodyKlas = document.getElementById("rekapTbodyKlasifikasi");
  if (tbodyKlas) {
    const mapKlas = {};
    listKeluar.forEach(s => {
      let k = (s.kodeKlasifikasi || "421.3").trim();
      mapKlas[k] = (mapKlas[k] || 0) + 1;
    });

    const sortedKodes = Object.keys(mapKlas).sort((a, b) => mapKlas[b] - mapKlas[a]);
    if (sortedKodes.length === 0) {
      tbodyKlas.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 12px;">Tidak ada surat keluar tercatat pada bulan ${mName} 2026.</td></tr>`;
    } else {
      let htmlKlas = "";
      sortedKodes.forEach((kd, idx) => {
        const c = mapKlas[kd];
        const pct = countKeluar > 0 ? Math.round((c / countKeluar) * 100) : 0;
        const desc = STANDARD_KLASIFIKASI_MAP[kd] || "Klasifikasi Tambahan / Kustom";
        htmlKlas += `
          <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td style="text-align: center; font-weight: 700; font-family: 'JetBrains Mono', monospace; color: #0284c7;">${escapeHtml(kd)}</td>
            <td><strong>${escapeHtml(desc)}</strong></td>
            <td style="text-align: right; font-weight: 700;">${c} surat</td>
            <td style="text-align: right; color: #64748b;">${pct}%</td>
          </tr>
        `;
      });
      tbodyKlas.innerHTML = htmlKlas;
    }
  }

  // --- TABEL 2: ASAL INSTANSI SURAT MASUK ---
  const tbodyPengirim = document.getElementById("rekapTbodyPengirim");
  if (tbodyPengirim) {
    const mapPengirim = {};
    listMasuk.forEach(m => {
      let p = (m.dari || "Lain-lain").trim();
      if (p.toUpperCase().includes("CADISDIK")) p = "Cabang Dinas Pendidikan (Cadisdik Wil. VII)";
      else if (p.toUpperCase().includes("YAYASAN")) p = "Yayasan Wanita Kereta Api (YWKA)";
      else if (p.toUpperCase().includes("DINAS PENDIDIKAN")) p = "Dinas Pendidikan Provinsi Jawa Barat";
      else if (p.toUpperCase().includes("UNIVERSITAS") || p.toUpperCase().includes("INSTITUT") || p.toUpperCase().includes("SEKOLAH TINGGI")) p = "Perguruan Tinggi / Universitas";
      else if (p.toUpperCase().includes("KECAMATAN") || p.toUpperCase().includes("KELURAHAN") || p.toUpperCase().includes("POLSEK") || p.toUpperCase().includes("KORAMIL")) p = "Instansi Pemerintahan / Wilayah";
      mapPengirim[p] = (mapPengirim[p] || 0) + 1;
    });

    const sortedPengirim = Object.keys(mapPengirim).sort((a, b) => mapPengirim[b] - mapPengirim[a]);
    if (sortedPengirim.length === 0) {
      tbodyPengirim.innerHTML = `<tr><td colspan="4" style="text-align: center; color: #94a3b8; padding: 12px;">Tidak ada surat masuk tercatat pada bulan ${mName} 2026.</td></tr>`;
    } else {
      let htmlPengirim = "";
      sortedPengirim.forEach((pName, idx) => {
        const c = mapPengirim[pName];
        const pct = countMasuk > 0 ? Math.round((c / countMasuk) * 100) : 0;
        htmlPengirim += `
          <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td><strong>${escapeHtml(pName)}</strong></td>
            <td style="text-align: right; font-weight: 700;">${c} surat</td>
            <td style="text-align: right; color: #64748b;">${pct}%</td>
          </tr>
        `;
      });
      tbodyPengirim.innerHTML = htmlPengirim;
    }
  }

  // --- TABEL 3: RINCIAN SURAT KELUAR BULAN INI ---
  const tbodyKeluar = document.getElementById("rekapTbodyKeluar");
  const titleCountKeluar = document.getElementById("rekapKeluarCountTitle");
  if (titleCountKeluar) titleCountKeluar.textContent = `${countKeluar} Surat`;

  if (tbodyKeluar) {
    const sortedKeluar = [...listKeluar].sort((a, b) => {
      const numA = parseInt(String(a.noAgenda || a.noUrut || "").replace(/\D/g, ""), 10) || 0;
      const numB = parseInt(String(b.noAgenda || b.noUrut || "").replace(/\D/g, ""), 10) || 0;
      return numA - numB;
    });

    if (sortedKeluar.length === 0) {
      tbodyKeluar.innerHTML = `<tr><td colspan="8" style="text-align: center; color: #94a3b8; padding: 12px;">Tidak ada surat keluar tercatat pada bulan ${mName} 2026.</td></tr>`;
    } else {
      let htmlKeluar = "";
      sortedKeluar.forEach((s, idx) => {
        const driveBadge = hasDriveFileAttached(s)
          ? `<span style="color: #059669; font-weight: 600;"><i class="fa-solid fa-cloud-arrow-up"></i> Ada</span>`
          : `<span style="color: #94a3b8;">-</span>`;
        const kodePill = s.kodeKlasifikasi
          ? `<span style="display: inline-block; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd;">${escapeHtml(s.kodeKlasifikasi)}</span>`
          : `-`;

        htmlKeluar += `
          <tr>
            <td style="text-align: center; color: #64748b;">${idx + 1}</td>
            <td style="text-align: center; font-weight: 700; font-family: 'JetBrains Mono', monospace;">${escapeHtml(String(s.noAgenda || s.noUrut || "-"))}</td>
            <td style="font-size: 10.5px;">${escapeHtml(s.tanggal || "-")}</td>
            <td style="font-family: 'JetBrains Mono', monospace; font-size: 10.5px;">${escapeHtml(s.nomorLengkap || "-")}</td>
            <td><strong>${escapeHtml(s.perihal || "-")}</strong></td>
            <td style="font-size: 10.5px;">${escapeHtml(s.kepada || "-")}</td>
            <td style="text-align: center;">${kodePill}</td>
            <td style="text-align: center; font-size: 10.5px;">${driveBadge}</td>
          </tr>
        `;
      });
      tbodyKeluar.innerHTML = htmlKeluar;
    }
  }

  // --- TABEL 4: RINCIAN SURAT MASUK BULAN INI ---
  const tbodyMasuk = document.getElementById("rekapTbodyMasuk");
  const titleCountMasuk = document.getElementById("rekapMasukCountTitle");
  if (titleCountMasuk) titleCountMasuk.textContent = `${countMasuk} Surat`;

  if (tbodyMasuk) {
    const sortedMasuk = [...listMasuk].sort((a, b) => {
      const numA = parseInt(String(a.noUrut || a.noAgenda || "").replace(/\D/g, ""), 10) || 0;
      const numB = parseInt(String(b.noUrut || b.noAgenda || "").replace(/\D/g, ""), 10) || 0;
      return numA - numB;
    });

    if (sortedMasuk.length === 0) {
      tbodyMasuk.innerHTML = `<tr><td colspan="8" style="text-align: center; color: #94a3b8; padding: 12px;">Tidak ada surat masuk tercatat pada bulan ${mName} 2026.</td></tr>`;
    } else {
      let htmlMasuk = "";
      sortedMasuk.forEach((m, idx) => {
        const driveBadge = hasDriveFileAttached(m)
          ? `<span style="color: #059669; font-weight: 600;"><i class="fa-solid fa-cloud-arrow-up"></i> Ada</span>`
          : `<span style="color: #94a3b8;">-</span>`;
        const disposisiText = m.keterangan ? escapeHtml(m.keterangan) : `<span style="color: #94a3b8;">-</span>`;
        const tglDiterimaRaw = (m.tglMasuk && String(m.tglMasuk).trim() !== "-")
          ? m.tglMasuk
          : (m.tglSurat || m.tanggal || "");
        const tglDiterimaDisp = tglDiterimaRaw ? formatDateIndo(tglDiterimaRaw) : "-";
        const nomorSuratAsal = m.noAgenda || m.nomorSurat || m.nomorLengkap || "-";

        htmlMasuk += `
          <tr>
            <td style="text-align: center; color: #64748b;">${idx + 1}</td>
            <td style="text-align: center; font-weight: 700; font-family: 'JetBrains Mono', monospace;">${escapeHtml(String(m.noUrut || m.noAgenda || "-"))}</td>
            <td style="font-size: 10.5px;">${escapeHtml(tglDiterimaDisp)}</td>
            <td style="font-family: 'JetBrains Mono', monospace; font-size: 10.5px;">${escapeHtml(nomorSuratAsal)}</td>
            <td><strong>${escapeHtml(m.perihal || "-")}</strong></td>
            <td style="font-size: 10.5px;">${escapeHtml(m.dari || "-")}</td>
            <td style="font-size: 10.5px;">${disposisiText}</td>
            <td style="text-align: center; font-size: 10.5px;">${driveBadge}</td>
          </tr>
        `;
      });
      tbodyMasuk.innerHTML = htmlMasuk;
    }
  }
}

function applyPrintPaperSize(paperSize) {
  let styleEl = document.getElementById("dynamicPageSizeStyle");
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "dynamicPageSizeStyle";
    document.head.appendChild(styleEl);
  }
  const size = (paperSize || "A4").toUpperCase().trim();
  if (size === "F4") {
    // Ukuran Folio / F4 Standar Indonesia: 215mm x 330mm (8.5 x 13 inci)
    styleEl.innerHTML = `@page { size: 215mm 330mm portrait; margin: 10mm 12mm 10mm 12mm; }`;
  } else {
    // Ukuran A4 Standar Internasional: 210mm x 297mm
    styleEl.innerHTML = `@page { size: A4 portrait; margin: 10mm 12mm 10mm 12mm; }`;
  }
}

function executePrintRekapBulanan() {
  const selPaper = document.getElementById("selUkuranKertasRekap");
  const paperVal = selPaper ? selPaper.value : "A4";
  applyPrintPaperSize(paperVal);

  document.body.classList.add("printing-rekap-bulanan");
  setTimeout(() => {
    window.print();
  }, 120);

  const cleanup = () => {
    document.body.classList.remove("printing-rekap-bulanan");
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  setTimeout(cleanup, 3000);
}

function exportRekapBulananCsv(monthInt) {
  const m = monthInt || currentRekapMonth;
  const mName = MONTH_NAMES[m - 1] || "Bulan";

  const listKeluar = (state.suratKeluar || []).filter(s => getItemMonth(s) === m);
  const listMasuk = (state.suratMasuk || []).filter(item => getItemMonth(item) === m);

  const rows = [];
  listKeluar.forEach(s => {
    rows.push({
      "Tipe": "Surat Keluar",
      "No Agenda": s.noAgenda || s.noUrut || "",
      "Tanggal (Keluar / Diterima)": s.tanggal ? formatDateIndo(s.tanggal) : "",
      "Nomor Surat": s.nomorLengkap || "",
      "Perihal": s.perihal || "",
      "Ditujukan Kepada": s.kepada || "",
      "Dari": s.dari || "SMA YWKA Bandung",
      "Kode Klasifikasi": s.kodeKlasifikasi || "",
      "Status Berkas Drive": hasDriveFileAttached(s) ? "Tersedia di Drive" : "Belum Ada"
    });
  });

  listMasuk.forEach(item => {
    const tglDiterimaRaw = (item.tglMasuk && String(item.tglMasuk).trim() !== "-")
      ? item.tglMasuk
      : (item.tglSurat || item.tanggal || "");
    rows.push({
      "Tipe": "Surat Masuk",
      "No Agenda": item.noUrut || item.noAgenda || "",
      "Tanggal (Keluar / Diterima)": tglDiterimaRaw ? formatDateIndo(tglDiterimaRaw) : "",
      "Nomor Surat": item.noAgenda || item.nomorSurat || item.nomorLengkap || "",
      "Perihal": item.perihal || "",
      "Ditujukan Kepada": item.kepada || "Kepala SMA YWKA Bandung",
      "Dari": item.dari || "",
      "Kode Klasifikasi": item.kodeKlasifikasi || "",
      "Status Berkas Drive": hasDriveFileAttached(item) ? "Tersedia di Drive" : "Belum Ada"
    });
  });

  const yr = state.activeYear || "2026";
  if (rows.length === 0) {
    showToast(`Tidak ada data surat untuk bulan ${mName} ${yr}`, "warning");
    return;
  }

  // Urutkan berdasarkan no agenda
  rows.sort((a, b) => (parseInt(a["No Agenda"], 10) || 0) - (parseInt(b["No Agenda"], 10) || 0));

  exportToCsv(rows, `Rekapitulasi_Surat_SMA_YWKA_${mName}_${yr}.csv`);
}

/**
 * Buka Modal Disposisi
 */
let currentPrintData = null;

/**
 * Konversi URL Google Drive ke format Preview Embed Resmi
 */
function getGoogleDriveEmbedUrl(url) {
  if (!url) return "";
  const str = String(url).trim();
  const match = str.match(/\/d\/([a-zA-Z0-9_-]+)/) || str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return "https://drive.google.com/file/d/" + match[1] + "/preview";
  }
  return str;
}

/**
 * Ganti Tab pada Modal Pratinjau & Cetak Surat
 */
function switchPrintTab(tabName) {
  const tabBtnDisposisi = document.getElementById("tabBtnDisposisi");
  const tabBtnBerkas = document.getElementById("tabBtnBerkasDrive");
  const contentDisposisi = document.getElementById("printTabDisposisiContent");
  const contentBerkas = document.getElementById("printTabBerkasContent");
  const btnPrintFileFooter = document.getElementById("btnPrintFileFooter");

  if (tabName === "berkas") {
    if (tabBtnDisposisi) tabBtnDisposisi.classList.remove("active");
    if (tabBtnBerkas) tabBtnBerkas.classList.add("active");
    if (contentDisposisi) contentDisposisi.style.display = "none";
    if (contentBerkas) contentBerkas.style.display = "block";
    if (btnPrintFileFooter && currentPrintData && currentPrintData.hasFile) {
      btnPrintFileFooter.style.display = "inline-flex";
    }
  } else {
    if (tabBtnDisposisi) tabBtnDisposisi.classList.add("active");
    if (tabBtnBerkas) tabBtnBerkas.classList.remove("active");
    if (contentDisposisi) contentDisposisi.style.display = "block";
    if (contentBerkas) contentBerkas.style.display = "none";
    if (btnPrintFileFooter) btnPrintFileFooter.style.display = "none";
  }
}

/**
 * Buka Modal Pratinjau & Cetak Surat (Mendukung Lembar Disposisi & Berkas Drive Tanpa Perlu ke Drive)
 */
function openDirectPrint(id, type = "keluar", initialTab = "disposisi") {
  const item = (type === "masuk")
    ? state.suratMasuk.find(m => m.id === id)
    : state.suratKeluar.find(s => s.id === id);

  if (!item) {
    showToast("Data surat tidak ditemukan!", "error");
    return;
  }

  const modal = document.getElementById("modalDisposisi");
  if (!modal) return;

  const isMasuk = (type === "masuk");
  const rawFileUrl = getDriveLinkHref(item, type);
  const hasFile = hasDriveFileAttached(item);

  currentPrintData = { item, type, hasFile, rawFileUrl };

  // 1. Tampilkan Data pada Tab 1: Lembar Disposisi
  const dispTipe = document.getElementById("dispTipeSurat");
  const dispUrut = document.getElementById("dispNoUrut");
  const dispLengkap = document.getElementById("dispNoLengkap");
  const dispTgl = document.getElementById("dispTglSurat");
  const dispPetugas = document.getElementById("dispPetugas");
  const dispDari = document.getElementById("dispDari");
  const dispKepada = document.getElementById("dispKepada");
  const dispPerihal = document.getElementById("dispPerihal");

  if (dispTipe) dispTipe.textContent = isMasuk ? "Surat Masuk" : "Surat Keluar";
  if (dispUrut) dispUrut.textContent = isMasuk ? (item.noUrut || item.noAgenda || "-") : (item.noAgenda || item.noUrut || "-");
  if (dispLengkap) dispLengkap.textContent = isMasuk ? (item.noAgenda || "-") : (item.nomorLengkap || "-");
  if (dispTgl) dispTgl.textContent = isMasuk
    ? (item.tglSurat + (item.tglMasuk ? " (Diterima: " + item.tglMasuk + ")" : ""))
    : (item.tanggal || "-");
  if (dispPetugas) dispPetugas.textContent = isMasuk ? (item.keterangan || "-") : (item.petugas || "-");
  if (dispDari) dispDari.textContent = item.dari || "-";
  if (dispKepada) dispKepada.textContent = item.kepada || "-";
  if (dispPerihal) dispPerihal.textContent = item.perihal || "-";

  // Stempel Arsip Fisik — hanya tampil untuk Surat Masuk
  const arsipStamp = document.getElementById("arsipStamp");
  const arsipStampNo = document.getElementById("arsipStampNo");
  const arsipStampTgl = document.getElementById("arsipStampTgl");
  if (arsipStamp) {
    if (isMasuk) {
      const noDisplay = item.noUrut || item.noAgenda || "-";
      const tglDisplay = formatDateIndo(item.tglMasuk || item.tglSurat || "-");
      if (arsipStampNo) arsipStampNo.textContent = noDisplay;
      if (arsipStampTgl) arsipStampTgl.textContent = tglDisplay;
      arsipStamp.style.display = "block";
    } else {
      arsipStamp.style.display = "none";
    }
  }

  // 2. Banner Informasi Berkas Google Drive
  const bannerDrive = document.getElementById("dispDriveBanner");
  const linkDrive = document.getElementById("dispDriveLink");
  if (bannerDrive && linkDrive) {
    if (hasFile && rawFileUrl.includes("http")) {
      linkDrive.href = rawFileUrl;
      bannerDrive.style.display = "flex";
    } else {
      bannerDrive.style.display = "none";
    }
  }

  // 3. Buka modal
  modal.classList.add("show");
}

/**
 * Buka langsung tab cetak berkas lampiran
 */
function openDirectPrintFile(id, type) {
  openDirectPrint(id, type, "berkas");
}

/**
 * Eksekusi Cetak Berkas Lampiran / Scan Surat (Tanpa Navigasi ke Google Drive)
 */
function executePrintAttachedFile() {
  if (!currentPrintData || !currentPrintData.item) {
    showToast("Data surat tidak valid!", "error");
    return;
  }
  const item = currentPrintData.item;
  const rawUrl = currentPrintData.rawFileUrl;

  if (!rawUrl) {
    showToast("Surat ini belum memiliki berkas lampiran untuk dicetak!", "warning");
    return;
  }

  // 1. Jika berkas lokal base64 / blob
  if (rawUrl.startsWith("data:") || rawUrl.startsWith("blob:")) {
    const printWin = window.open("", "_blank");
    if (printWin) {
      printWin.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Cetak Berkas - ${escapeHtml(item.perihal || "Surat")}</title>
            <style>
              body { margin: 0; padding: 0; display: flex; justify-content: center; align-items: center; background: #fff; }
              img { max-width: 100%; height: auto; }
              embed, iframe { width: 100vw; height: 100vh; border: none; }
            </style>
          </head>
          <body>
            ${rawUrl.includes("application/pdf") ? `<embed src="${rawUrl}" type="application/pdf" />` : `<img src="${rawUrl}" onload="window.print();" />`}
          </body>
        </html>
      `);
      printWin.document.close();
      printWin.focus();
      return;
    }
  }

  // 2. Jika berkas Google Drive: Coba cetak melalui iframe
  const iframe = document.getElementById("printIframeViewer");
  if (iframe && iframe.contentWindow) {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      return;
    } catch (err) {
      console.warn("Iframe direct print cross-origin restricted, opening clean print preview popup:", err);
    }
  }

  // 3. Fallback: Buka pop-up preview bersih khusus cetak
  const embedUrl = getGoogleDriveEmbedUrl(rawUrl);
  const match = String(rawUrl).match(/\/d\/([a-zA-Z0-9_-]+)/) || String(rawUrl).match(/[?&]id=([a-zA-Z0-9_-]+)/);
  const fileId = match ? match[1] : null;
  const targetUrl = fileId ? `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view` : rawUrl;
  const printWin = window.open(targetUrl, "_blank");
  if (printWin) {
    printWin.focus();
    showToast("📄 Berkas Google Drive dibuka. Gunakan ikon printer bawaan Google Drive di pojok kanan atas untuk cetak fisik lengkap tanpa lembar kosong.", "info", 5000);
  }
}

/**
 * Buka Modal Disposisi (Kompatibilitas)
 */
function openDisposisiModal(data) {
  const modal = document.getElementById("modalDisposisi");
  if (!modal) return;

  document.getElementById("dispTipeSurat").textContent = data.tipe || "Surat Keluar";
  document.getElementById("dispNoUrut").textContent = data.noUrut || "-";
  document.getElementById("dispNoLengkap").textContent = data.noLengkap || "-";
  document.getElementById("dispTglSurat").textContent = data.tanggal || "-";
  document.getElementById("dispPetugas").textContent = data.petugas || "-";
  document.getElementById("dispDari").textContent = data.dari || "-";
  document.getElementById("dispKepada").textContent = data.kepada || "-";
  document.getElementById("dispPerihal").textContent = data.perihal || "-";

  const badgeHasFile = document.getElementById("badgePrintHasFile");
  if (badgeHasFile) {
    badgeHasFile.className = "badge-tab-pill no-file";
    badgeHasFile.innerHTML = '<i class="fa-solid fa-circle-info"></i> Lembar Disposisi';
  }
  switchPrintTab("disposisi");
  modal.classList.add("show");
}

function viewDisposisiKeluar(id) {
  openDirectPrint(id, "keluar", "disposisi");
}

function viewDisposisiMasuk(id) {
  openDirectPrint(id, "masuk", "disposisi");
}

function changeKeluarPage(newPage) {
  state.pagination.keluarPage = newPage;
  renderSuratKeluarTable();
}

function changeMasukPage(newPage) {
  state.pagination.masukPage = newPage;
  renderSuratMasukTable();
}

function copyText(txt, customMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).catch(() => { });
  }
  showToast(customMsg || `Tersalin: ${txt}`, "success");
}

// Proteksi OWASP CSV / Excel Formula Injection (CWE-1236)
function sanitizeCsvCell(val) {
  if (val === undefined || val === null) return '""';
  let str = String(val);
  // Netralkan karakter pemicu formula Excel/Spreadsheet berbahaya: '=', '+', '-', '@', '\t', '\r'
  if (/^[=\+\-@\t\r]/.test(str)) {
    str = "'" + str; // Netralkan sebagai literal teks biasa
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function exportToCsv(dataArray, filename) {
  if (!dataArray || !dataArray.length) {
    showToast("Tidak ada data untuk diunduh!", "warning");
    return;
  }
  const headers = Object.keys(dataArray[0]);
  const csvRows = [headers.map(sanitizeCsvCell).join(",")];
  dataArray.forEach(item => {
    const values = headers.map(header => sanitizeCsvCell(item[header]));
    csvRows.push(values.join(","));
  });
  // Gunakan \uFEFF (UTF-8 BOM) dan CRLF agar Excel membaca karakter khusus Indonesia tanpa rusak
  const blob = new Blob(["\uFEFF" + csvRows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast(`File ${filename} berhasil diunduh!`, "success");
}

function updateConnectionStatus(isConnected, message) {
  const dot = document.getElementById("statusDot");
  const text = document.getElementById("statusText");
  const syncTime = document.getElementById("lastSyncTime");

  if (dot) {
    dot.className = "status-dot " + (isConnected ? "connected" : "connecting");
  }
  if (text) text.textContent = message;
  if (syncTime) {
    const now = new Date();
    syncTime.textContent = `Sync: ${now.toLocaleTimeString("id-ID")}`;
  }
}

function setLoadingState(isLoading) {
  state.isSyncing = isLoading;
  const icon = document.getElementById("refreshIcon");
  if (icon) {
    if (isLoading) icon.classList.add("fa-spin");
    else icon.classList.remove("fa-spin");
  }
}

function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  let iconName = "circle-info";
  if (type === "success") iconName = "circle-check";
  else if (type === "error") iconName = "triangle-exclamation";
  else if (type === "warning") iconName = "bell";

  toast.innerHTML = `
    <i class="fa-solid fa-${iconName}"></i>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.4s ease";
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeQuotes(str) {
  if (!str) return "";
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n");
}

/**
 * Data Bawaan Riil dari Spreadsheet SMA YWKA (Termasuk rekaman No. Agenda 608)
 */
function loadBuiltinSampleData() {
  state.suratKeluar = [
    { id: "K-12", noUrut: "001", status: true, kodeKlasifikasi: "423.1", noAgenda: "001", nomorLengkap: "423.1/001/SMA YWKA/TU/I/2026", bulanRomawi: "I", tanggal: "1/6/2026", perihal: "SK Pengurus OSIS 2026-2027", dari: "Syarif Hasanudin, S.Pd., Gr., M.M.", kepada: "", petugas: "", keterangan: "", lampiran: "Surat Keluar", driveUrl: "" },
    { id: "K-25", noUrut: "014", status: true, kodeKlasifikasi: "422.1", noAgenda: "014", nomorLengkap: "422.1/014/SMA YWKA/TU/I/2026", bulanRomawi: "I", tanggal: "1/14/2026", perihal: "Surat Tugas MOU SPMB SMPN 23 Bandung", dari: "Syarif Hasanudin, S.Pd., Gr., M.M.", kepada: "SMPN 23 Bandung", petugas: "", keterangan: "", lampiran: "Surat Keluar", driveUrl: "" },
    { id: "K-37", noUrut: "026", status: true, kodeKlasifikasi: "421.71", noAgenda: "026", nomorLengkap: "421.71/026/SMA YWKA/TU/I/2026", bulanRomawi: "I", tanggal: "1/15/2026", perihal: "Permohonan Field Trip SMA YWKA PT. KAI", dari: "Syarif Hasanudin, S.Pd., Gr., M.M.", kepada: "PT. KAI", petugas: "BU ELVIRA", keterangan: "", lampiran: "Surat Keluar", driveUrl: "" },
    { id: "K-123", noUrut: "111", status: false, kodeKlasifikasi: "425.11", noAgenda: "111", nomorLengkap: "425.11/111/SMA YWKA/TU/IV/2026", bulanRomawi: "IV", tanggal: "6/4/2026", perihal: "Bu Aam Laporan Perbaikan Gedung", dari: "Syarif Hasanudin, S.Pd., Gr., M.M.", kepada: "Yayasan", petugas: "BU AAM", keterangan: "", lampiran: "Surat Keluar", driveUrl: "" },
    { id: "K-630", noUrut: "599", status: true, kodeKlasifikasi: "421.7", noAgenda: "599", nomorLengkap: "421.7/599/SMA YWKA/TU/X/2026", bulanRomawi: "X", tanggal: "12/10/2026", perihal: "Surat Pemberitahuan Pelatihan Dasar Kepemimpinan Siswa (LDKS)", dari: "Syarif Hasanudin, S.Pd., Gr., M.M.", kepada: "Ketua RT 02", petugas: "Bunda Ade", keterangan: "", lampiran: "Surat Keluar", driveUrl: "" },
    { id: "K-638", noUrut: "607", status: true, kodeKlasifikasi: "421.3", noAgenda: "607", nomorLengkap: "421.3/607/SMA YWKA/TU/X/2026", bulanRomawi: "X", tanggal: "16/10/2026", perihal: "Surat Permohonan Pemberhentian Sementara Distribusi MBG", dari: "Syarif Hasanudin, S.Pd., Gr., M.M.", kepada: "Yayasan", petugas: "Bunda Elvira", keterangan: "", lampiran: "Surat Keluar", driveUrl: "" },
    { id: "K-640", noUrut: "608", status: true, kodeKlasifikasi: "421.3", noAgenda: "608", nomorLengkap: "421.3/608/SMA YWKA/TU/X/2026", bulanRomawi: "X", tanggal: "21/10/2026", perihal: "Surat Dispensasi untuk Siswa yang menjadi Petugas CKG bersama UPTD Puskesmas Garuda", dari: "Syarif Hasanudin, S.Pd., Gr., M.M.", kepada: "UPTD Puskesmas Garuda", petugas: "Bunda Ayu", keterangan: "Dispensasi Petugas CKG", lampiran: "Surat Keluar", driveUrl: "" }
  ];

  state.suratMasuk = [
    { id: "M-12", noUrut: "1", noAgenda: "3025/c7.2/DM.00.02/2025", tglSurat: "02/01/2026", tglMasuk: "31/01/2026", perihal: "Validasi dan Verifikasi Data Daya Listrik dan internet", dari: "BBPMP Provinsi Jawa Barat", kepada: "SMA YWKA", kodeKlasifikasi: "", keterangan: "Kurikulum", lampiran: "Surat Masuk", driveUrl: "" },
    { id: "M-13", noUrut: "2", noAgenda: "129/PK.03.03.01-Cadisdikwil.VII", tglSurat: "08/01/2026", tglMasuk: "31/01/2026", perihal: "Himbauan untuk mengikuti Lomba Baris – Berbaris 1 Sangga Buana Tahun 2026", dari: "CABANG DINAS WIL.VII", kepada: "SMA YWKA", kodeKlasifikasi: "421.7", keterangan: "Kesiswaan", lampiran: "Surat Masuk", driveUrl: "" },
    { id: "M-14", noUrut: "3", noAgenda: "003/DITDIK YWKA/KADIV/I/2026", tglSurat: "08/01/2026", tglMasuk: "08/01/2026", perihal: "Pembinaan guru /meningkatkan kompetensi Guru dan Tenaga Kependidikan", dari: "YAYASAN WANITA KERETA API", kepada: "SMA YWKA", kodeKlasifikasi: "421.3", keterangan: "", lampiran: "Surat Masuk", driveUrl: "" }
  ];
}

/**
 * Buka modal upload Google Drive per baris surat keluar
 */
function openUploadModalKeluar(id) {
  const item = state.suratKeluar.find(s => s.id === id);
  if (!item) {
    showToast("Data surat tidak ditemukan!", "error");
    return;
  }

  const modal = document.getElementById("modalUploadRowDrive");
  const typeLabel = document.getElementById("uploadModalTypeLabel");
  const folderInfo = document.getElementById("uploadModalFolderInfo");
  const targetIdInput = document.getElementById("uploadModalTargetId");
  const targetAgendaInput = document.getElementById("uploadModalTargetAgenda");
  const targetTypeInput = document.getElementById("uploadModalTargetType");
  const targetUrutInput = document.getElementById("uploadModalTargetUrut");
  const targetRowIndexInput = document.getElementById("uploadModalTargetRowIndex");
  const nomorText = document.getElementById("uploadModalNomorLengkap");
  const perihalText = document.getElementById("uploadModalPerihal");
  const fileInput = document.getElementById("inputUploadRowFile");

  if (typeLabel) typeLabel.textContent = "SURAT KELUAR TARGET:";
  if (folderInfo) folderInfo.innerHTML = `<i class="fa-solid fa-folder-tree"></i> Tersimpan otomatis ke folder: <strong>Surat Keluar 2026</strong> & checkbox spreadsheet otomatis diceklis (☑)`;
  if (targetTypeInput) targetTypeInput.value = "keluar";
  if (targetIdInput) targetIdInput.value = item.id;
  const noAgendaVal = item.noAgenda || item.noUrut || "";
  if (targetAgendaInput) targetAgendaInput.value = noAgendaVal;
  if (targetUrutInput) targetUrutInput.value = item.noUrut || noAgendaVal;
  if (targetRowIndexInput) targetRowIndexInput.value = item.rowIndex || "";
  if (nomorText) nomorText.textContent = item.nomorLengkap || `No. Agenda: ${noAgendaVal}`;
  if (perihalText) perihalText.textContent = item.perihal || "-";
  if (fileInput) fileInput.value = "";

  // Deteksi berkas lama di Drive (Skema Pembaruan Bersih)
  const existingUrl = item.driveUrl || (item.lampiran && item.lampiran.startsWith("http") ? item.lampiran : "");
  const existingBox = document.getElementById("uploadModalExistingBox");
  const existingLink = document.getElementById("uploadModalExistingLink");
  const modalTitle = document.getElementById("uploadModalTitleText");
  const btnSubmit = document.getElementById("btnSubmitUploadRowDrive");
  const labelFile = document.getElementById("labelUploadRowFile");

  if (existingUrl) {
    if (existingBox) existingBox.style.display = "block";
    if (existingLink) existingLink.href = existingUrl;
    if (modalTitle) modalTitle.innerHTML = `<i class="fa-solid fa-arrows-rotate text-emerald"></i> Perbarui Berkas Google Drive`;
    if (btnSubmit) btnSubmit.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> Perbarui Berkas ke Google Drive`;
    if (labelFile) labelFile.innerHTML = `Pilih Berkas Baru Pengganti (PDF / DOCX / Gambar / Scan): <span class="text-danger">*</span>`;
  } else {
    if (existingBox) existingBox.style.display = "none";
    if (modalTitle) modalTitle.innerHTML = `<i class="fa-brands fa-google-drive text-emerald"></i> Upload Berkas ke Google Drive`;
    if (btnSubmit) btnSubmit.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Unggah ke Google Drive`;
    if (labelFile) labelFile.innerHTML = `Pilih Berkas Lampiran Surat (PDF / DOCX / Gambar / Scan): <span class="text-danger">*</span>`;
  }

  if (modal) modal.classList.add("show");
}

/**
 * Buka modal upload Google Drive per baris surat masuk
 */
function openUploadModalMasuk(id) {
  const item = state.suratMasuk.find(m => m.id === id);
  if (!item) {
    showToast("Data surat masuk tidak ditemukan!", "error");
    return;
  }

  const modal = document.getElementById("modalUploadRowDrive");
  const typeLabel = document.getElementById("uploadModalTypeLabel");
  const folderInfo = document.getElementById("uploadModalFolderInfo");
  const targetIdInput = document.getElementById("uploadModalTargetId");
  const targetAgendaInput = document.getElementById("uploadModalTargetAgenda");
  const targetTypeInput = document.getElementById("uploadModalTargetType");
  const nomorText = document.getElementById("uploadModalNomorLengkap");
  const perihalText = document.getElementById("uploadModalPerihal");
  const fileInput = document.getElementById("inputUploadRowFile");

  if (typeLabel) typeLabel.textContent = "SURAT MASUK TARGET:";
  if (folderInfo) folderInfo.innerHTML = `<i class="fa-solid fa-folder-tree"></i> Tersimpan otomatis ke folder: <strong>Surat Masuk 2026</strong> pada Google Drive SMA YWKA`;
  if (targetTypeInput) targetTypeInput.value = "masuk";
  if (targetIdInput) targetIdInput.value = item.id;
  const targetUrutInput = document.getElementById("uploadModalTargetUrut");
  const targetRowIndexInput = document.getElementById("uploadModalTargetRowIndex");
  const cleanAgenda = (item.noAgenda && item.noAgenda !== "-") ? item.noAgenda.trim() : "";
  if (targetAgendaInput) targetAgendaInput.value = cleanAgenda;
  if (targetUrutInput) targetUrutInput.value = item.noUrut || "";
  if (targetRowIndexInput) targetRowIndexInput.value = item.rowIndex || "";
  if (nomorText) nomorText.textContent = cleanAgenda ? `No. Asal/Agenda: ${cleanAgenda} (No. Urut: ${item.noUrut || "-"})` : `No. Urut: ${item.noUrut || "-"}`;
  if (perihalText) perihalText.textContent = `${item.perihal || "-"} (Pengirim: ${item.dari || "-"})`;
  if (fileInput) fileInput.value = "";

  // Deteksi berkas lama di Drive (Skema Pembaruan Bersih)
  const existingUrl = item.driveUrl || (item.lampiran && item.lampiran.startsWith("http") ? item.lampiran : "");
  const existingBox = document.getElementById("uploadModalExistingBox");
  const existingLink = document.getElementById("uploadModalExistingLink");
  const modalTitle = document.getElementById("uploadModalTitleText");
  const btnSubmit = document.getElementById("btnSubmitUploadRowDrive");
  const labelFile = document.getElementById("labelUploadRowFile");

  if (existingUrl) {
    if (existingBox) existingBox.style.display = "block";
    if (existingLink) existingLink.href = existingUrl;
    if (modalTitle) modalTitle.innerHTML = `<i class="fa-solid fa-arrows-rotate text-emerald"></i> Perbarui Berkas Google Drive`;
    if (btnSubmit) btnSubmit.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> Perbarui Berkas ke Google Drive`;
    if (labelFile) labelFile.innerHTML = `Pilih Berkas Baru Pengganti (PDF / DOCX / Gambar / Scan): <span class="text-danger">*</span>`;
  } else {
    if (existingBox) existingBox.style.display = "none";
    if (modalTitle) modalTitle.innerHTML = `<i class="fa-brands fa-google-drive text-emerald"></i> Upload Berkas ke Google Drive`;
    if (btnSubmit) btnSubmit.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Unggah ke Google Drive`;
    if (labelFile) labelFile.innerHTML = `Pilih Berkas Lampiran Surat (PDF / DOCX / Gambar / Scan): <span class="text-danger">*</span>`;
  }

  if (modal) modal.classList.add("show");
}

/**
 * Eksekusi upload file ke Google Drive (Mendukung Surat Keluar & Surat Masuk)
 */
async function handleExecuteUploadRowDrive(e) {
  e.preventDefault();

  const targetId = document.getElementById("uploadModalTargetId")?.value;
  const targetAgenda = document.getElementById("uploadModalTargetAgenda")?.value;
  const targetType = document.getElementById("uploadModalTargetType")?.value || "keluar";
  const targetUrut = document.getElementById("uploadModalTargetUrut")?.value || "";
  const targetRowIndex = document.getElementById("uploadModalTargetRowIndex")?.value || "";
  const fileInput = document.getElementById("inputUploadRowFile");
  const btnSubmit = document.getElementById("btnSubmitUploadRowDrive");
  const modal = document.getElementById("modalUploadRowDrive");

  if (!fileInput || !fileInput.files || !fileInput.files[0]) {
    showToast("Silakan pilih berkas yang ingin diunggah terlebih dahulu!", "warning");
    return;
  }

  const file = fileInput.files[0];
  if (file.size > 20 * 1024 * 1024) {
    showToast("Ukuran berkas melebihi batas 20 MB!", "warning");
    return;
  }

  const isMasuk = (targetType === "masuk");
  const targetItem = isMasuk
    ? state.suratMasuk.find(m => m.id === targetId || (targetUrut && m.noUrut && String(m.noUrut).trim() === String(targetUrut).trim()) || (targetAgenda && targetAgenda !== "-" && m.noAgenda && m.noAgenda === targetAgenda))
    : state.suratKeluar.find(s => s.id === targetId || s.noAgenda === targetAgenda);

  const hasExistingFile = Boolean(targetItem?.driveUrl || (targetItem?.lampiran && targetItem.lampiran.startsWith("http")));

  const origBtnHtml = btnSubmit.innerHTML;
  btnSubmit.disabled = true;

  if (hasExistingFile) {
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 1/3 Menghapus link Spreadsheet...`;
    setTimeout(() => {
      if (btnSubmit && btnSubmit.disabled) {
        btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 2/3 Membersihkan duplikat Drive...`;
      }
    }, 1400);
    setTimeout(() => {
      if (btnSubmit && btnSubmit.disabled) {
        btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> 3/3 Mengunggah berkas baru...`;
      }
    }, 2800);
  } else {
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Mengunggah ke Drive...`;
  }

  try {
    // Jika Surat Masuk & berkas PDF → sisipkan watermark No. Urut + Tanggal sebelum upload
    const isMasukCheck = (targetType === "masuk");
    let fileToUpload = file;
    if (isMasukCheck && file.type && file.type.includes("pdf")) {
      const targetItemForWm = state.suratMasuk.find(m =>
        m.id === targetId ||
        (targetUrut && m.noUrut && String(m.noUrut).trim() === String(targetUrut).trim()) ||
        (targetAgenda && targetAgenda !== "-" && m.noAgenda && m.noAgenda === targetAgenda)
      );
      const wmNo = targetItemForWm?.noUrut || targetUrut || targetAgenda || "-";
      const wmTgl = targetItemForWm?.tglMasuk || targetItemForWm?.tglSurat || "-";
      fileToUpload = await addWatermarkToPdfFile(file, wmNo, wmTgl);
    }

    const fileBase64 = await readFileAsBase64(fileToUpload);
    const fileMime = fileToUpload.type || "application/pdf";

    if (!state.appsScriptUrl) {
      showToast("URL Google Apps Script belum disetel! Harap simpan URL Web App di tab Pengaturan.", "warning");
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = origBtnHtml;
      return;
    }

    const isMasuk = (targetType === "masuk");
    const targetItem = isMasuk
      ? state.suratMasuk.find(m => m.id === targetId || (targetUrut && m.noUrut && String(m.noUrut).trim() === String(targetUrut).trim()) || (targetAgenda && targetAgenda !== "-" && m.noAgenda && m.noAgenda === targetAgenda))
      : state.suratKeluar.find(s => s.id === targetId || s.noAgenda === targetAgenda);

    const fileName = formatStandardDriveFileName({
      no: isMasuk ? (targetUrut || targetItem?.noUrut || targetAgenda) : (targetAgenda || targetItem?.noAgenda),
      perihal: targetItem?.perihal || "",
      origFileName: fileToUpload.name,
      mimeType: fileMime
    });

    const payload = {
      action: isMasuk ? "upload_lampiran_masuk" : "upload_lampiran_keluar",
      year: state.activeYear || "2026",
      no_agenda: targetAgenda,
      no_urut: targetUrut,
      row_index: targetRowIndex,

      fileName: fileName,
      fileBase64: fileBase64,
      fileMime: fileMime,
      old_drive_url: targetItem?.driveUrl || (targetItem?.lampiran && targetItem.lampiran.startsWith("http") ? targetItem.lampiran : "")
    };

    const res = await fetch(state.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(payload)
    });

    const resJson = await res.json();
    if (resJson && resJson.status === "success" && resJson.drive_file_url) {
      if (isMasuk) {
        const item = state.suratMasuk.find(m => m.id === targetId || (targetUrut && m.noUrut && String(m.noUrut).trim() === String(targetUrut).trim()) || (targetAgenda && targetAgenda !== "-" && m.noAgenda && m.noAgenda === targetAgenda));
        if (item) {
          item.driveUrl = resJson.drive_file_url;
          item.lampiran = resJson.drive_file_url;
          item.status = true;
        }
        localStorage.setItem(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));
        filterSuratMasukData();
        updateDashboardUI();
        if (modal) modal.classList.remove("show");
        showToast(hasExistingFile ? `✅ Berkas berhasil diperbarui! Link lama di Spreadsheet telah dihapus, duplikat Drive dibersihkan ke Sampah, dan berkas baru berhasil ditautkan.` : `✅ Berkas surat masuk berhasil diunggah ke Google Drive!`, "success");
        setTimeout(() => {
          openWaReportModal({
            type: "masuk",
            item: item,
            driveUrl: resJson.drive_file_url
          });
        }, 350);
      } else {
        const item = state.suratKeluar.find(s => s.id === targetId || s.noAgenda === targetAgenda);
        if (item) {
          item.driveUrl = resJson.drive_file_url;
          item.lampiran = resJson.drive_file_url;
          item.status = true;
        }
        localStorage.setItem(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));

        const unsyncedKeluarKey = getUnsyncedKey("keluar");
        const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
        const unIdx = unsyncedList.findIndex(x => x.id === targetId || x.noAgenda === targetAgenda);
        if (unIdx !== -1) {
          unsyncedList[unIdx].driveUrl = resJson.drive_file_url;
          unsyncedList[unIdx].lampiran = resJson.drive_file_url;
          unsyncedList[unIdx].status = true;
          localStorage.setItem(unsyncedKeluarKey, JSON.stringify(unsyncedList));
        }

        filterSuratKeluarData();
        updateDashboardUI();
        if (modal) modal.classList.remove("show");
        showToast(hasExistingFile ? `✅ Berkas berhasil diperbarui! Link lama di Spreadsheet telah dihapus, duplikat Drive dibersihkan ke Sampah, dan berkas baru berhasil ditautkan.` : `✅ Berkas berhasil diunggah ke Google Drive & checkbox spreadsheet telah diceklis!`, "success");
        setTimeout(() => {
          openWaReportModal({
            type: "keluar",
            item: item,
            driveUrl: resJson.drive_file_url
          });
        }, 350);
      }
    } else {
      throw new Error(resJson?.message || "Gagal mengunggah berkas");
    }
  } catch (err) {
    console.error("Gagal upload berkas per agenda:", err);
    showToast(`⚠️ Gagal upload berkas: ${err.message || err}`, "error");
  } finally {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = origBtnHtml;
  }
}

/**
 * =========================================================================
 * IMPLEMENTASI FITUR BATCH UPLOAD SURAT KELUAR SESUAI NO. AGENDA
 * =========================================================================
 */

/**
 * Helper: Ambil data slice surat keluar yang sedang aktif di halaman saat ini
 */
function getCurrentKeluarSlice() {
  const page = state.pagination.keluarPage;
  const perPage = state.pagination.keluarPerPage;
  const start = (page - 1) * perPage;
  const end = Math.min(start + perPage, state.filteredKeluar.length);
  return state.filteredKeluar.slice(start, end);
}

/**
 * Update status checkbox Pilih Semua (checkAllKeluar)
 */
function updateCheckAllKeluarState() {
  const checkAll = document.getElementById("checkAllKeluar");
  if (!checkAll) return;

  const currentSlice = getCurrentKeluarSlice();
  if (currentSlice.length === 0) {
    checkAll.checked = false;
    checkAll.indeterminate = false;
    return;
  }

  const selectedInSlice = currentSlice.filter(item => state.selectedKeluarIds.has(item.id));
  if (selectedInSlice.length === currentSlice.length) {
    checkAll.checked = true;
    checkAll.indeterminate = false;
  } else if (selectedInSlice.length > 0) {
    checkAll.checked = false;
    checkAll.indeterminate = true;
  } else {
    checkAll.checked = false;
    checkAll.indeterminate = false;
  }
}

/**
 * Update Bar Aksi Batch Surat Keluar
 */
function updateBatchKeluarBar() {
  const bar = document.getElementById("batchKeluarBar");
  const countBadge = document.getElementById("batchKeluarCountBadge");
  const btnCount = document.getElementById("batchKeluarBtnCount");
  const printBtnCount = document.getElementById("batchPrintKeluarBtnCount");
  const editBtnCount = document.getElementById("batchEditBtnCount");
  const editCount = document.getElementById("batchEditKeluarCount");
  const editApplyCount = document.getElementById("batchEditApplyCount");
  const count = state.selectedKeluarIds ? state.selectedKeluarIds.size : 0;

  if (countBadge) countBadge.textContent = count;
  if (btnCount) btnCount.textContent = count;
  if (printBtnCount) printBtnCount.textContent = count;
  if (editBtnCount) editBtnCount.textContent = count;
  if (editCount) editCount.textContent = count;
  if (editApplyCount) editApplyCount.textContent = count;

  const deleteBtnCount = document.getElementById("batchDeleteKeluarBtnCount");
  if (deleteBtnCount) deleteBtnCount.textContent = count;

  const waBtnCount = document.getElementById("batchWaKeluarBtnCount");
  if (waBtnCount) waBtnCount.textContent = count;

  const downloadBtnCount = document.getElementById("batchDownloadKeluarBtnCount");
  if (downloadBtnCount) downloadBtnCount.textContent = count;

  if (bar) {
    bar.style.display = count > 0 ? "flex" : "none";
  }
}

/**
 * Eksekusi Hapus Terpilih untuk Surat Keluar
 */
async function executeBatchDeleteKeluar() {
  const selectedCount = state.selectedKeluarIds ? state.selectedKeluarIds.size : 0;
  if (selectedCount === 0) {
    showToast("Pilih minimal satu surat keluar yang ingin dihapus!", "warning");
    return;
  }

  const konfirmasi = confirm(
    `PERINGATAN HAPUS MASSAL:\n\nApakah Anda yakin ingin menghapus ${selectedCount} surat keluar terpilih?\n\n` +
    `• Data surat akan dihapus dari Buku Agenda dan Google Spreadsheet.\n` +
    `• Berkas fisik di Google Drive terkait juga akan dihapus (jika ada).\n\n` +
    `Lanjutkan penghapusan?`
  );
  if (!konfirmasi) return;

  const btnDelete = document.getElementById("btnBatchDeleteKeluar");
  const origBtnText = btnDelete ? btnDelete.innerHTML : "";
  if (btnDelete) {
    btnDelete.disabled = true;
    btnDelete.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menghapus (${selectedCount})...`;
  }

  const selectedIds = Array.from(state.selectedKeluarIds);
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < selectedIds.length; i++) {
    const id = selectedIds[i];
    const item = state.suratKeluar.find(k => k.id === id);
    if (!item) continue;

    if (btnDelete) {
      btnDelete.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menghapus ${i + 1}/${selectedIds.length}...`;
    }

    try {
      if (state.appsScriptUrl) {
        const payloadData = {
          action: "delete_surat_keluar",
          year: state.activeYear || "2026",
          no_agenda: String(item.noAgenda || "").trim(),
          no_urut: String(item.noUrut || item.noAgenda || "").trim(),
          row_index: item.rowIndex ? parseInt(item.rowIndex, 10) : -1,
          delete_all_matching: true,
          id: id
        };
        const res = await fetch(state.appsScriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify(payloadData)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const resJson = await res.json();
        if (resJson && resJson.status !== "success") {
          throw new Error(resJson.message || "Gagal menghapus di Spreadsheet");
        }
      }
      successCount++;
      state.suratKeluar = state.suratKeluar.filter(k => k.id !== id);
    } catch (err) {
      console.warn("Gagal hapus surat keluar di Apps Script:", id, err);
      failCount++;
    }
  }

  // Update localStorage cache
  safeLocalStorageSet(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));

  const unsyncedKeluarKey = getUnsyncedKey("keluar");
  const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
  const updatedUnsynced = unsyncedList.filter(k => !selectedIds.includes(k.id));
  safeLocalStorageSet(unsyncedKeluarKey, JSON.stringify(updatedUnsynced));

  state.selectedKeluarIds.clear();

  if (btnDelete) {
    btnDelete.disabled = false;
    btnDelete.innerHTML = origBtnText;
  }

  filterSuratKeluarData();
  updateDashboardUI();
  updateBatchKeluarBar();
  updateCheckAllKeluarState();

  if (failCount > 0) {
    showToast(`⚠️ ${successCount} surat dihapus, ${failCount} gagal dihapus dari Spreadsheet.`, "warning");
  } else {
    showToast(`✅ Berhasil menghapus ${successCount} surat keluar dari sistem & spreadsheet!`, "success");
  }
}

/**
 * Eksekusi Rapikan Baris Spreadsheet Surat Keluar
 */
async function executeRapikanBarisKeluar() {
  const btn = document.getElementById("btnRapikanBarisKeluar");
  const origHtml = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-primary"></i> Merapikan...`;
  }

  showToast("🔍 Memeriksa dan merapikan celah baris di Google Spreadsheet...", "info");

  try {
    if (!state.appsScriptUrl) {
      showToast("URL Google Apps Script belum disetel di pengaturan!", "warning");
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      return;
    }

    const res = await postToAppsScript({ action: "auto_fix_keluar" });

    if (res && res.success) {
      showToast(`✅ ${res.data?.message || "Baris Spreadsheet Surat Keluar berhasil dirapikan!"}`, "success");
      await loadDataFromSpreadsheet();
    } else if (res && res.message && (res.message.includes("Aksi tidak dikenal") || res.message.includes("not recognized"))) {
      showAppsScriptUpdateGuidance();
    } else {
      showToast(res?.message || "Pemeriksaan baris selesai.", "info");
      await loadDataFromSpreadsheet();
    }
  } catch (err) {
    console.warn("Gagal merapikan baris via Apps Script:", err);
    showAppsScriptUpdateGuidance();
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  }
}

/**
 * Tampilkan Panduan Update Apps Script jika Web App belum v3.9+
 */
function showAppsScriptUpdateGuidance() {
  const modalTab = document.querySelector('[data-tab="tab-pengaturan"]');
  if (modalTab) modalTab.click();
  setTimeout(() => {
    const area = document.getElementById("appsScriptCodeArea");
    if (area) area.scrollIntoView({ behavior: "smooth" });
  }, 300);

  alert(
    "PANDUAN UPDATE GOOGLE APPS SCRIPT (v3.9):\n\n" +
    "Web App Google Apps Script di Google Drive Anda saat ini belum menjalankan fitur 'auto_fix_keluar' (masih deployment versi lama).\n\n" +
    "Agar celah baris (767-773) otomatis dirapikan dan penempatan surat keluar selalu presisi:\n" +
    "1. Layar telah diarahkan ke Tab 'Pengaturan'.\n" +
    "2. Klik tombol 'Salin Skrip' pada kotak Kode Google Apps Script v3.9.\n" +
    "3. Buka spreadsheet Google Drive > Ekstensi > Apps Script, timpa semua kodenya (Paste).\n" +
    "4. Klik Terapkan (Deploy) > Kelola Penerapan > Edit (ikon pensil) > Versi: 'Versi baru' > Terapkan.\n\n" +
    "Setelah memperbarui deployment, klik tombol 'Rapikan Baris' kembali untuk merapikan sheet secara instan!"
  );
}

/**
 * Format ukuran file ke format B, KB, MB
 */
function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

/**
 * Pencocokan Cerdas: Apakah nama berkas cocok dengan nomor agenda surat?
 * Mendukung format: 612.pdf, No. 612 Surat Tugas.pdf, 612-sk.pdf, [612] scan.pdf, dll.
 */
function isFileMatchingAgenda(fileName, agenda) {
  if (!fileName || !agenda) return false;
  const cleanAgenda = String(agenda).trim().toLowerCase();
  if (!cleanAgenda || cleanAgenda === "-" || cleanAgenda === "0") return false;

  const fName = fileName.toLowerCase();

  // 1. Cek pola regex dengan batas kata (word boundary)
  const escapedAg = cleanAgenda.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reg1 = new RegExp("(?:^|[^0-9a-zA-Z])(?:no\\.?\\s*|agenda\\s*|surat\\s*)?" + escapedAg + "(?![0-9a-zA-Z])", "i");
  if (reg1.test(fName)) return true;

  // 2. Jika agenda hanya berupa digit angka murni (contoh: 612)
  if (/^\d+$/.test(cleanAgenda)) {
    const reg2 = new RegExp("(?:^|[^0-9])" + cleanAgenda + "(?![0-9])", "i");
    if (reg2.test(fName)) return true;
  }

  return false;
}

/**
 * =========================================================================
 * BATCH UPLOAD SURAT KELUAR (DENGAN EKSTRAKSI NAMA BERKAS, KODE KLASIFIKASI & PRATINJAU PDF)
 * =========================================================================
 */

const KODE_KLASIFIKASI_KELUAR_OPTIONS = [
  { code: "421.3", label: "421.3 - Surat Umum" },
  { code: "421.6", label: "421.6 - Surat Pelepasan / Wisuda" },
  { code: "421.7", label: "421.7 - Kegiatan Siswa (Dispensasi, Lomba)" },
  { code: "421.71", label: "421.71 - Kegiatan Reuni / Karya Wisata" },
  { code: "422.1", label: "422.1 - Kegiatan PPDB dan MPLS" },
  { code: "422.3", label: "422.3 - Pengumuman Hari Libur" },
  { code: "422.5", label: "422.5 - Beasiswa / Pelajar Teladan" },
  { code: "423.5", label: "423.5 - Kegiatan Kurikulum & Walikelas" },
  { code: "423.7", label: "423.7 - Kegiatan PAT, PAS, UTS, UJIAN" },
  { code: "425.11", label: "425.11 - Sarpras & Gedung Sekolah" },
  { code: "425.2", label: "425.2 - Sarpras Buku / Bahan Ajar" },
  { code: "425.3", label: "425.3 - Sarpras Perlengkapan Sekolah" }
];

/**
 * Parser Cerdas Nama Berkas Surat Keluar
 * Menghapus ekstensi, membersihkan pemisah, mendeteksi No. Agenda,
 * auto-klasifikasi 12 Kode SMA YWKA, dan mendeteksi Tujuan Surat.
 */
function parseFileNameForSuratKeluar(fileName) {
  if (!fileName) return { perihal: "", noAgenda: "", kodeKlasifikasi: "421.3", kepada: "-" };

  // 1. Hapus ekstensi berkas
  let base = fileName.replace(/\.[^/.]+$/, "").trim();

  // 2. Normalisasi pemisah
  base = base.replace(/_+/g, " ").replace(/\s+/g, " ").trim();

  let noAgenda = "";
  let kodeKlasifikasi = "";
  let perihal = base;
  let kepada = "-";

  // Cek nomor agenda di nama berkas:
  // Pola A: "421.7/691/..." atau "421.7-691"
  const comboMatch = base.match(/\b(42[1-5]\.[0-9a-zA-Z.-]+)[-/\s]+(\d+)\b/);
  if (comboMatch) {
    kodeKlasifikasi = comboMatch[1].trim();
    noAgenda = comboMatch[2].trim();
    perihal = base.replace(comboMatch[0], "").replace(/^[-–—:\s/]+|[-–—:\s/]+$/g, "").trim();
  } else {
    // Pola B: diawali angka nomor agenda murni (contoh: "692 Surat Keputusan" atau "692 - Dispensasi")
    const numLeadMatch = base.match(/^(\d{1,4})\s*[-–—:\s]\s*(.+)$/);
    if (numLeadMatch) {
      noAgenda = numLeadMatch[1].trim();
      perihal = numLeadMatch[2].trim();
    } else {
      // Pola C: "No. 692" atau "Agenda 692"
      const agendaLeadMatch = base.match(/^(?:no\.?|agenda)\s*(\d{1,4})\s*[-–—:\s]?\s*(.+)$/i);
      if (agendaLeadMatch) {
        noAgenda = agendaLeadMatch[1].trim();
        perihal = agendaLeadMatch[2].trim();
      }
    }
  }

  // Jika kode klasifikasi belum terdeteksi dari pola kode, deteksi dari kata kunci atau kode di teks
  const lowerAll = (base + " " + fileName).toLowerCase();
  if (!kodeKlasifikasi) {
    if (lowerAll.includes("421.71")) kodeKlasifikasi = "421.71";
    else if (lowerAll.includes("425.11")) kodeKlasifikasi = "425.11";
    else if (lowerAll.includes("421.7")) kodeKlasifikasi = "421.7";
    else if (lowerAll.includes("423.5")) kodeKlasifikasi = "423.5";
    else if (lowerAll.includes("423.7")) kodeKlasifikasi = "423.7";
    else if (lowerAll.includes("421.6")) kodeKlasifikasi = "421.6";
    else if (lowerAll.includes("422.1")) kodeKlasifikasi = "422.1";
    else if (lowerAll.includes("422.3")) kodeKlasifikasi = "422.3";
    else if (lowerAll.includes("422.5")) kodeKlasifikasi = "422.5";
    else if (lowerAll.includes("425.2")) kodeKlasifikasi = "425.2";
    else if (lowerAll.includes("425.3")) kodeKlasifikasi = "425.3";
    else if (lowerAll.includes("421.3")) kodeKlasifikasi = "421.3";
    else if (/buku|bahan ajar|modul|perpustakaan/i.test(lowerAll)) {
      kodeKlasifikasi = "425.2";
    } else if (/sarpras|gedung|kamar mandi|wc|ruang kelas|pengecatan|renovasi|bangunan|mebel|instalasi/i.test(lowerAll)) {
      kodeKlasifikasi = "425.11";
    } else if (/dispensasi|lomba|paskibra|osis|pramuka|ekskul|ekstrakurikuler|lopb|kejuaraan|futsal|basket|atlet|siswa/i.test(lowerAll)) {
      kodeKlasifikasi = "421.7";
    } else if (/kurikulum|walikelas|wali kelas|rapat dinas|rapat guru|abm|asesmen bakat|kbm|pembagian tugas/i.test(lowerAll)) {
      kodeKlasifikasi = "423.5";
    } else if (/ujian|pat|pas|uts|anbk|sumatif|asesmen akhir/i.test(lowerAll)) {
      kodeKlasifikasi = "423.7";
    } else if (/ppdb|mpls|mos|penerimaan siswa/i.test(lowerAll)) {
      kodeKlasifikasi = "422.1";
    } else if (/libur|cuti/i.test(lowerAll)) {
      kodeKlasifikasi = "422.3";
    } else if (/beasiswa|prestasi|teladan|dks/i.test(lowerAll)) {
      kodeKlasifikasi = "422.5";
    } else if (/wisuda|pelepasan|kelulusan|perpisahan/i.test(lowerAll)) {
      kodeKlasifikasi = "421.6";
    } else if (/reuni|karya wisata|study tour/i.test(lowerAll)) {
      kodeKlasifikasi = "421.71";
    } else if (/perlengkapan|seragam|atk|inventaris/i.test(lowerAll)) {
      kodeKlasifikasi = "425.3";
    } else {
      kodeKlasifikasi = "421.3"; // Default Surat Umum
    }
  }

  // Deteksi Kepada / Tujuan
  if (/walikelas|wali kelas/i.test(lowerAll)) kepada = "Bapak/Ibu Wali Kelas";
  else if (/orang tua|wali murid/i.test(lowerAll)) kepada = "Orang Tua / Wali Murid";
  else if (/cadisdik|kcd/i.test(lowerAll)) kepada = "Kepala Cabang Dinas Pendidikan Wil. VII";
  else if (/disdik|dinas pendidikan/i.test(lowerAll)) kepada = "Kepala Dinas Pendidikan Provinsi Jawa Barat";
  else if (/yayasan|ywka/i.test(lowerAll)) kepada = "Pengurus Yayasan Wanita Kereta Api";
  else if (/puskesmas/i.test(lowerAll)) kepada = "Puskesmas";

  // Title case format untuk perihal
  if (perihal && (perihal === perihal.toUpperCase() || perihal === perihal.toLowerCase())) {
    perihal = perihal.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  }

  return {
    perihal: perihal || base,
    noAgenda: noAgenda || "",
    kodeKlasifikasi: kodeKlasifikasi || "421.3",
    kepada: kepada || "-"
  };
}
window.parseFileNameForSuratKeluar = parseFileNameForSuratKeluar;

/**
 * Buka modal upload batch surat keluar
 * @param {Array<string>|null} targetIds Daftar ID surat jika dicentang dari tabel
 */
function openBatchUploadModalKeluar(targetIds = null) {
  const modal = document.getElementById("modalBatchUploadKeluar");
  if (!modal) return;

  const progressBox = document.getElementById("batchProgressBox");
  if (progressBox) progressBox.style.display = "none";

  // Pre-fill input global tanggal ke hari ini
  const globalTgl = document.getElementById("batchKeluarGlobalTanggal");
  if (globalTgl && !globalTgl.value) {
    globalTgl.value = new Date().toISOString().split("T")[0];
  }

  let idsToUse = [];
  if (targetIds && targetIds.length > 0) {
    idsToUse = targetIds;
  } else if (state.selectedKeluarIds && state.selectedKeluarIds.size > 0) {
    idsToUse = Array.from(state.selectedKeluarIds);
  }

  if (idsToUse.length > 0) {
    // Mode Pasangkan Berkas ke Surat Terpilih
    state.batchKeluarMode = "match";
    const selectedItems = idsToUse.map(id => state.suratKeluar.find(k => k.id === id)).filter(Boolean);
    selectedItems.sort((a, b) => {
      const nA = parseInt(a.noAgenda || a.noUrut || 0, 10);
      const nB = parseInt(b.noAgenda || b.noUrut || 0, 10);
      if (!isNaN(nA) && !isNaN(nB)) return nA - nB;
      return String(a.noAgenda).localeCompare(String(b.noAgenda));
    });

    state.batchKeluarItems = selectedItems.map(item => ({
      id: "BK-EXISTING-" + item.id,
      isExisting: true,
      existingItem: item,
      noAgenda: item.noAgenda || item.noUrut || "",
      kodeKlasifikasi: item.kodeKlasifikasi || "421.3",
      perihal: item.perihal || "",
      kepada: item.kepada || "-",
      tglSurat: item.tanggal ? formatDateToInput(item.tanggal) : new Date().toISOString().split("T")[0],
      petugas: item.petugas || (state.currentUser?.name || "Admin TU"),
      file: null,
      status: 'idle',
      isScanningPdf: false,
      errorMsg: ''
    }));
  } else {
    // Mode Entri Baru Massal
    state.batchKeluarMode = "new";
    if (!state.batchKeluarItems) state.batchKeluarItems = [];
  }

  renderBatchKeluarModalList();
  modal.classList.add("show");
}
window.openBatchUploadModalKeluar = openBatchUploadModalKeluar;

function closeBatchUploadModalKeluar() {
  const modal = document.getElementById("modalBatchUploadKeluar");
  if (modal) modal.classList.remove("show");
}
window.closeBatchUploadModalKeluar = closeBatchUploadModalKeluar;

/**
 * Handle berkas-berkas yang di-drop atau dipilih di modal Batch Upload Surat Keluar
 */
function handleBatchKeluarFiles(fileList) {
  if (!fileList || fileList.length === 0) return;

  const files = Array.from(fileList);
  const todayIso = new Date().toISOString().split("T")[0];

  // Hitung no agenda awal berikutnya
  let baseNoAgenda = parseInt(state.nextKeluarAgenda, 10);
  if (isNaN(baseNoAgenda) || baseNoAgenda <= 0) {
    calculateNextSequence();
    baseNoAgenda = parseInt(state.nextKeluarAgenda, 10) || 712;
  }

  // Jika di antrean batch sudah ada agenda, pastikan nomor baru tidak bentrok
  if (state.batchKeluarItems && state.batchKeluarItems.length > 0) {
    const existingMax = Math.max(...state.batchKeluarItems.map(b => parseInt(b.noAgenda, 10) || 0));
    if (existingMax >= baseNoAgenda) {
      baseNoAgenda = existingMax + 1;
    }
  }

  let matchedExistingCount = 0;
  let addedNewCount = 0;

  files.forEach((file, idx) => {
    // Abaikan duplikasi berkas identik
    if (state.batchKeluarItems.some(b => b.file && b.file.name === file.name && b.file.size === file.size)) {
      return;
    }

    // 1. Coba pasangkan ke item existing yang belum punya file
    let emptyExisting = null;
    if (state.batchKeluarItems && state.batchKeluarItems.length > 0) {
      emptyExisting = state.batchKeluarItems.find(b => b.isExisting && !b.file && isFileMatchingAgenda(file.name, b.noAgenda));
      if (!emptyExisting) {
        emptyExisting = state.batchKeluarItems.find(b => b.isExisting && !b.file);
      }
    }

    if (emptyExisting) {
      emptyExisting.file = file;
      emptyExisting.status = 'ready';
      emptyExisting.isScanningPdf = (file.type === "application/pdf" || (file.name && file.name.toLowerCase().endsWith(".pdf")));
      matchedExistingCount++;

      if (emptyExisting.isScanningPdf) {
        scanPdfForLetterData(file).then(info => {
          emptyExisting.isScanningPdf = false;
          if (info) {
            if (info.noAgenda && (!emptyExisting.noAgenda || emptyExisting.noAgenda === "-")) {
              emptyExisting.noAgenda = info.noAgenda;
            }
            if (info.kodeKlasifikasi && (!emptyExisting.kodeKlasifikasi || emptyExisting.kodeKlasifikasi === "421.3")) {
              emptyExisting.kodeKlasifikasi = info.kodeKlasifikasi;
            }
            if (info.perihal && (!emptyExisting.perihal || emptyExisting.perihal === "-")) {
              emptyExisting.perihal = info.perihal;
            }
            if (info.kepada && (!emptyExisting.kepada || emptyExisting.kepada === "-")) {
              emptyExisting.kepada = info.kepada;
            }
            if (info.tglSurat) {
              emptyExisting.tglSurat = info.tglSurat;
            }
          }
          renderBatchKeluarModalList();
        }).catch(() => {
          emptyExisting.isScanningPdf = false;
          renderBatchKeluarModalList();
        });
      }
      return;
    }

    // 2. Tambahkan sebagai entri Surat Keluar baru
    const parsed = parseFileNameForSuratKeluar(file.name);
    let assignedAgenda = parsed.noAgenda;
    if (!assignedAgenda) {
      assignedAgenda = String(baseNoAgenda + addedNewCount);
    }
    const isPdf = (file.type === "application/pdf" || (file.name && file.name.toLowerCase().endsWith(".pdf")));

    const newEntry = {
      id: "BKI-" + Date.now() + "-" + idx + "-" + Math.random().toString(36).substring(2, 6),
      isExisting: false,
      noAgenda: assignedAgenda,
      kodeKlasifikasi: parsed.kodeKlasifikasi || "421.3",
      perihal: parsed.perihal || file.name.replace(/\.[^/.]+$/, ""),
      kepada: parsed.kepada || "-",
      tglSurat: todayIso,
      petugas: (state.currentUser && state.currentUser.name) ? state.currentUser.name : "Admin TU",
      file: file,
      status: 'ready',
      isScanningPdf: isPdf,
      errorMsg: ''
    };

    state.batchKeluarItems.push(newEntry);
    addedNewCount++;

    if (newEntry.isScanningPdf) {
      scanPdfForLetterData(file).then(info => {
        newEntry.isScanningPdf = false;
        if (info) {
          if (info.noAgenda && !parsed.noAgenda) {
            newEntry.noAgenda = info.noAgenda;
          }
          if (info.kodeKlasifikasi && parsed.kodeKlasifikasi === "421.3") {
            newEntry.kodeKlasifikasi = info.kodeKlasifikasi;
          }
          if (info.perihal && (!newEntry.perihal || newEntry.perihal.toLowerCase().includes("scan") || newEntry.perihal === file.name.replace(/\.[^/.]+$/, ""))) {
            newEntry.perihal = info.perihal;
          }
          if (info.kepada && newEntry.kepada === "-") {
            newEntry.kepada = info.kepada;
          }
          if (info.tglSurat) {
            newEntry.tglSurat = info.tglSurat;
          }
        }
        renderBatchKeluarModalList();
      }).catch(() => {
        newEntry.isScanningPdf = false;
        renderBatchKeluarModalList();
      });
    }
  });

  renderBatchKeluarModalList();

  if (addedNewCount > 0 || matchedExistingCount > 0) {
    showToast(`✅ Berhasil menambahkan ${addedNewCount + matchedExistingCount} berkas surat keluar! Sistem membaca berkas & mendeteksi klasifikasi secara otomatis.`, "success");
  }
}
window.handleBatchKeluarFiles = handleBatchKeluarFiles;

/**
 * Render tabel daftar berkas di modal upload batch Surat Keluar
 */
function renderBatchKeluarModalList() {
  const tbody = document.getElementById("tbodyBatchKeluarItems");
  const summaryStats = document.getElementById("batchSummaryStats");
  const readyCountSpan = document.getElementById("batchReadyCount");
  const btnStart = document.getElementById("btnStartBatchUploadKeluar");

  if (!tbody) return;

  const total = state.batchKeluarItems ? state.batchKeluarItems.length : 0;
  const ready = state.batchKeluarItems ? state.batchKeluarItems.filter(b => b.file && b.status !== 'success').length : 0;

  if (summaryStats) {
    summaryStats.textContent = `${total} berkas terdaftar • ${ready} siap upload`;
  }
  if (readyCountSpan) {
    readyCountSpan.textContent = ready;
  }
  if (btnStart) {
    btnStart.disabled = (ready === 0);
  }

  if (total === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; color: #94a3b8; padding: 36px 16px;">
          <i class="fa-solid fa-cloud-arrow-up" style="font-size: 32px; display: block; margin-bottom: 8px; color: #cbd5e1;"></i>
          Belum ada berkas yang dipilih. Silakan tarik &amp; jatuhkan berkas di area atas atau klik tombol <strong>"Pilih Berkas"</strong>.
        </td>
      </tr>
    `;
    return;
  }

  let html = "";
  state.batchKeluarItems.forEach((entry, idx) => {
    const kodeSelectOptions = KODE_KLASIFIKASI_KELUAR_OPTIONS.map(opt => {
      const isSel = (entry.kodeKlasifikasi === opt.code) ? 'selected' : '';
      return `<option value="${escapeHtml(opt.code)}" ${isSel}>${escapeHtml(opt.label)}</option>`;
    }).join("");

    let fileCol = "";
    if (entry.file) {
      fileCol = `
        <div class="batch-file-matched" style="max-width: 220px;" title="${escapeHtml(entry.file.name)}">
          <i class="fa-solid fa-file-pdf text-danger"></i>
          <span class="batch-file-name">${escapeHtml(entry.file.name)}</span>
          <span class="batch-file-size">(${formatFileSize(entry.file.size)})</span>
          <button type="button" class="btn-remove-matched-file" onclick="previewBatchKeluarPdf('${entry.id}')" title="Cek & Intip Dokumen PDF" style="color: #2563eb; margin-left: 2px;"><i class="fa-solid fa-eye"></i></button>
          <button type="button" class="btn-remove-matched-file" onclick="removeBatchKeluarFile('${entry.id}')" title="Lepas berkas">&times;</button>
        </div>
      `;
    } else {
      fileCol = `<span class="batch-no-file-text">Belum ada file</span>`;
    }

    let statusCol = "";
    if (entry.status === 'ready') {
      statusCol = `<span class="badge" style="background:#eff6ff; color:#2563eb; font-size:11px;"><i class="fa-solid fa-check"></i> Siap</span>`;
    } else if (entry.status === 'uploading') {
      statusCol = `<span class="badge" style="background:#fef3c7; color:#d97706; font-size:11px;"><i class="fa-solid fa-spinner fa-spin"></i> Upload...</span>`;
    } else if (entry.status === 'success') {
      statusCol = `<span class="badge" style="background:#dcfce7; color:#166534; font-size:11px;"><i class="fa-solid fa-circle-check"></i> Selesai</span>`;
    } else if (entry.status === 'error') {
      statusCol = `<span class="badge" style="background:#fee2e2; color:#dc2626; font-size:11px;" title="${escapeHtml(entry.errorMsg || 'Gagal')}"><i class="fa-solid fa-circle-exclamation"></i> Gagal</span>` +
        (entry.errorMsg ? `<div style="font-size:10px; color:#dc2626; margin-top:3px; max-width:140px; line-height:1.2;">${escapeHtml(entry.errorMsg)}</div>` : '');
    } else {
      statusCol = `<span class="badge" style="background:#f1f5f9; color:#64748b; font-size:11px;">Menunggu</span>`;
    }

    html += `
      <tr data-item-id="${entry.id}">
        <td style="text-align: center;">
          <input type="number" class="batch-table-input stat-mono font-bold" style="width: 65px; text-align: center;" value="${entry.noAgenda || ''}" onchange="updateBatchKeluarField('${entry.id}', 'noAgenda', this.value)" title="No. Agenda Surat Keluar">
        </td>
        <td>
          <select class="batch-table-input font-bold" onchange="updateBatchKeluarField('${entry.id}', 'kodeKlasifikasi', this.value)">
            ${kodeSelectOptions}
          </select>
          ${entry.isScanningPdf ? `<div style="font-size:10px; color:#2563eb; margin-top:2px;"><i class="fa-solid fa-spinner fa-spin"></i> Memindai PDF...</div>` : ''}
        </td>
        <td>
          <textarea class="batch-table-input" rows="2" placeholder="Prihal / Ringkasan Surat Keluar" onchange="updateBatchKeluarField('${entry.id}', 'perihal', this.value)" style="min-height: 48px; resize: vertical;">${escapeHtml(entry.perihal || '')}</textarea>
        </td>
        <td>
          <input type="text" class="batch-table-input" value="${escapeHtml(entry.kepada || '')}" placeholder="Kepada / Tujuan" onchange="updateBatchKeluarField('${entry.id}', 'kepada', this.value)">
        </td>
        <td>
          <input type="date" class="batch-table-input" value="${entry.tglSurat || ''}" onchange="updateBatchKeluarField('${entry.id}', 'tglSurat', this.value)" title="Tanggal Surat">
        </td>
        <td>
          <input type="text" class="batch-table-input" value="${escapeHtml(entry.petugas || '')}" placeholder="Petugas" onchange="updateBatchKeluarField('${entry.id}', 'petugas', this.value)">
        </td>
        <td>${fileCol}</td>
        <td style="text-align: center;">${statusCol}</td>
        <td style="text-align: center;">
          <button type="button" class="btn-action-icon btn-del" onclick="removeBatchKeluarItem('${entry.id}')" title="Hapus baris ini">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}
window.renderBatchKeluarModalList = renderBatchKeluarModalList;

/**
 * Update field item di batch upload Surat Keluar
 */
function updateBatchKeluarField(itemId, field, value) {
  const item = state.batchKeluarItems.find(b => b.id === itemId);
  if (!item) return;
  item[field] = value;
}
window.updateBatchKeluarField = updateBatchKeluarField;

/**
 * Lepas file dari baris tertentu di modal batch upload Surat Keluar
 */
function removeBatchKeluarFile(itemId) {
  const item = state.batchKeluarItems.find(b => b.id === itemId);
  if (!item) return;
  item.file = null;
  if (item.status !== 'success') item.status = 'idle';
  renderBatchKeluarModalList();
}
window.removeBatchKeluarFile = removeBatchKeluarFile;

/**
 * Hapus seluruh baris entri di modal batch upload Surat Keluar
 */
function removeBatchKeluarItem(itemId) {
  state.batchKeluarItems = state.batchKeluarItems.filter(b => b.id !== itemId);
  renderBatchKeluarModalList();
}
window.removeBatchKeluarItem = removeBatchKeluarItem;
const removeBatchFile = removeBatchKeluarFile;
const removeBatchItem = removeBatchKeluarItem;
window.removeBatchFile = removeBatchKeluarFile;
window.removeBatchItem = removeBatchKeluarItem;

/**
 * Terapkan kode klasifikasi global ke seluruh baris surat keluar
 */
function applyGlobalKlasifikasiToBatchKeluar() {
  const select = document.getElementById("batchKeluarGlobalKlasifikasi");
  if (!select || !select.value) {
    showToast("Silakan pilih kode klasifikasi terlebih dahulu!", "warning");
    return;
  }
  const val = select.value;
  state.batchKeluarItems.forEach(b => {
    b.kodeKlasifikasi = val;
  });
  renderBatchKeluarModalList();
  showToast(`Kode Klasifikasi "${val}" diterapkan ke seluruh surat dalam daftar!`, "success");
}
window.applyGlobalKlasifikasiToBatchKeluar = applyGlobalKlasifikasiToBatchKeluar;

/**
 * Terapkan tanggal global ke seluruh baris surat keluar
 */
function applyGlobalTglToBatchKeluar() {
  const input = document.getElementById("batchKeluarGlobalTanggal");
  if (!input || !input.value) {
    showToast("Silakan tentukan tanggal terlebih dahulu!", "warning");
    return;
  }
  const val = input.value;
  state.batchKeluarItems.forEach(b => {
    b.tglSurat = val;
  });
  renderBatchKeluarModalList();
  showToast(`Tanggal "${val}" diterapkan ke seluruh surat dalam daftar!`, "success");
}
window.applyGlobalTglToBatchKeluar = applyGlobalTglToBatchKeluar;

/**
 * Terapkan tujuan global ke seluruh baris surat keluar
 */
function applyGlobalKepadaToBatchKeluar() {
  const input = document.getElementById("batchKeluarGlobalKepada");
  const val = input ? input.value.trim() : "";
  state.batchKeluarItems.forEach(b => {
    b.kepada = val;
  });
  renderBatchKeluarModalList();
  showToast(`Tujuan "${val || '(kosong)'}" diterapkan ke seluruh surat dalam daftar!`, "success");
}
window.applyGlobalKepadaToBatchKeluar = applyGlobalKepadaToBatchKeluar;

/**
 * Pindai ulang seluruh berkas PDF dalam antrean modal batch upload Surat Keluar
 */
async function rescanAllBatchKeluarPdf() {
  const pdfItems = state.batchKeluarItems ? state.batchKeluarItems.filter(b => b.file && (b.file.type === "application/pdf" || b.file.name.toLowerCase().endsWith(".pdf"))) : [];
  if (pdfItems.length === 0) {
    showToast("Tidak ada berkas PDF dalam antrean!", "info");
    return;
  }

  showToast(`🔍 Memindai ${pdfItems.length} berkas PDF Surat Keluar...`, "info");
  let foundCount = 0;

  for (const item of pdfItems) {
    item.isScanningPdf = true;
    renderBatchKeluarModalList();
    const info = await scanPdfForLetterData(item.file);
    item.isScanningPdf = false;
    if (info) {
      if (info.noAgenda) {
        item.noAgenda = info.noAgenda;
        foundCount++;
      }
      if (info.kodeKlasifikasi) {
        item.kodeKlasifikasi = info.kodeKlasifikasi;
      }
      if (info.perihal && (!item.perihal || item.perihal.toLowerCase().includes("scan"))) {
        item.perihal = info.perihal;
      }
      if (info.kepada && (!item.kepada || item.kepada === "-")) {
        item.kepada = info.kepada;
      }
      if (info.tglSurat) {
        item.tglSurat = info.tglSurat;
      }
    }
  }

  renderBatchKeluarModalList();
  showToast(`✅ Pemindaian selesai! Berhasil memperbarui data dari isi dokumen PDF.`, "success");
}
window.rescanAllBatchKeluarPdf = rescanAllBatchKeluarPdf;

/**
 * Pratinjau Cek Dokumen PDF Tunggal untuk Surat Keluar
 */
function previewBatchKeluarPdf(itemId) {
  const entry = state.batchKeluarItems ? state.batchKeluarItems.find(b => b.id === itemId) : null;
  if (!entry || !entry.file) {
    showToast("Berkas dokumen belum dipilih!", "warning");
    return;
  }

  currentPreviewBatchItemId = itemId;
  currentPreviewType = "keluar";
  if (typeof window !== "undefined") {
    window.currentPreviewBatchItemId = itemId;
    window.currentPreviewType = "keluar";
  }

  const modal = document.getElementById("modalPreviewBatchPdf");
  const titleEl = document.getElementById("previewBatchPdfTitle");
  const headerEl = document.getElementById("previewBatchPdfHeader");
  const fileNameEl = document.getElementById("previewBatchPdfFileName");
  const iframe = document.getElementById("previewBatchPdfIframe");
  const openNewTabBtn = document.getElementById("btnPreviewPdfOpenNewTab");

  const masukControls = document.getElementById("previewBatchPdfMasukControls");
  const keluarControls = document.getElementById("previewBatchPdfKeluarControls");

  if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-file-pdf text-danger"></i> Cek Dokumen PDF Surat Keluar &amp; Verifikasi Agenda / Klasifikasi`;
  if (headerEl) {
    headerEl.style.background = "#eff6ff";
    headerEl.style.borderBottom = "1px solid #bfdbfe";
  }
  if (masukControls) masukControls.style.display = "none";
  if (keluarControls) keluarControls.style.display = "flex";

  if (fileNameEl) fileNameEl.textContent = entry.file.name;

  const agendaInput = document.getElementById("previewBatchKeluarAgendaInput");
  const kodeSelect = document.getElementById("previewBatchKeluarKodeSelect");
  const perihalInput = document.getElementById("previewBatchKeluarPerihalInput");
  const kepadaInput = document.getElementById("previewBatchKeluarKepadaInput");

  if (agendaInput) agendaInput.value = entry.noAgenda || "";
  if (kodeSelect) kodeSelect.value = entry.kodeKlasifikasi || "421.3";
  if (perihalInput) perihalInput.value = entry.perihal || "";
  if (kepadaInput) kepadaInput.value = entry.kepada || "";

  if (currentPreviewBlobUrl) {
    URL.revokeObjectURL(currentPreviewBlobUrl);
    currentPreviewBlobUrl = null;
  }

  currentPreviewBlobUrl = URL.createObjectURL(entry.file);
  if (iframe) iframe.src = currentPreviewBlobUrl;
  if (openNewTabBtn) openNewTabBtn.href = currentPreviewBlobUrl;

  if (modal) modal.classList.add("show");
}
window.previewBatchKeluarPdf = previewBatchKeluarPdf;

function applyPreviewBatchPdfKeluar() {
  const targetId = currentPreviewBatchItemId || (typeof window !== "undefined" && window.currentPreviewBatchItemId);
  if (!targetId) return;
  const entry = state.batchKeluarItems ? state.batchKeluarItems.find(b => b.id === targetId) : null;

  const agendaInput = document.getElementById("previewBatchKeluarAgendaInput");
  const kodeSelect = document.getElementById("previewBatchKeluarKodeSelect");
  const perihalInput = document.getElementById("previewBatchKeluarPerihalInput");
  const kepadaInput = document.getElementById("previewBatchKeluarKepadaInput");

  if (entry) {
    if (agendaInput && agendaInput.value.trim()) entry.noAgenda = agendaInput.value.trim();
    if (kodeSelect && kodeSelect.value) entry.kodeKlasifikasi = kodeSelect.value;
    if (perihalInput) entry.perihal = perihalInput.value.trim();
    if (kepadaInput) entry.kepada = kepadaInput.value.trim();

    renderBatchKeluarModalList();
    showToast(`✅ Data Surat Keluar agenda ${entry.noAgenda} berhasil diperbarui dari pratinjau!`, "success");
  }

  closePreviewBatchPdfModal();
}
window.applyPreviewBatchPdfKeluar = applyPreviewBatchPdfKeluar;

/**
 * Eksekusi Upload Batch Surat Keluar ke Google Drive & Simpan ke Spreadsheet
 */
async function executeBatchUploadKeluar() {
  const itemsToUpload = state.batchKeluarItems.filter(b => b.file && b.status !== 'success');
  if (itemsToUpload.length === 0) {
    showToast("Tidak ada berkas yang siap diunggah!", "warning");
    return;
  }

  const btnStart = document.getElementById("btnStartBatchUploadKeluar");
  const btnClose = document.getElementById("btnCancelBatchUploadKeluar");
  const progressBox = document.getElementById("batchProgressBox");
  const progressBar = document.getElementById("batchProgressBar");
  const progressPercent = document.getElementById("batchProgressPercentage");
  const progressStatus = document.getElementById("batchProgressStatusText");
  const progressDetail = document.getElementById("batchProgressCurrentDetail");

  if (btnStart) btnStart.disabled = true;
  if (btnClose) btnClose.disabled = true;
  if (progressBox) progressBox.style.display = "block";

  const total = itemsToUpload.length;
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < total; i++) {
    const entry = itemsToUpload[i];
    entry.status = 'uploading';
    renderBatchKeluarModalList();

    const percent = Math.round((i / total) * 100);
    if (progressBar) progressBar.style.width = `${percent}%`;
    if (progressPercent) progressPercent.textContent = `${percent}%`;
    if (progressStatus) progressStatus.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Mengunggah berkas ${i + 1} dari ${total}...`;
    if (progressDetail) progressDetail.textContent = `No. Agenda ${entry.noAgenda || '-'}: ${entry.perihal || entry.file.name}`;

    try {
      if (!validateUploadFileSize(entry.file)) {
        entry.status = 'error';
        entry.errorMsg = "Ukuran berkas melebihi 20 MB";
        failCount++;
        continue;
      }
      const fileBase64 = await readFileAsBase64(entry.file);

      if (entry.isExisting) {
        // Upload lampiran ke surat keluar existing
        const formattedKeluarFileName = formatStandardDriveFileName({
          no: entry.noAgenda,
          perihal: entry.perihal || entry.existingItem?.perihal || "",
          origFileName: entry.file.name,
          mimeType: entry.file.type || "application/pdf"
        });
        const payload = {
          action: "upload_lampiran_keluar",
          no_agenda: String(entry.noAgenda).trim(),
          fileName: formattedKeluarFileName,
          fileBase64: fileBase64,
          fileMime: entry.file.type || "application/pdf",
          old_drive_url: entry.existingItem?.driveUrl || ""
        };

        const res = await postToAppsScript(payload);
        if (res && res.success && res.data && res.data.drive_file_url) {
          entry.status = 'success';
          const dUrl = res.data.drive_file_url;
          const target = state.suratKeluar.find(k => k.id === entry.existingItem?.id || k.noAgenda === entry.noAgenda);
          if (target) {
            target.driveUrl = dUrl;
            target.lampiran = dUrl;
            target.status = true;
          }
          successCount++;
        } else {
          entry.status = 'error';
          entry.errorMsg = res?.message || "Gagal mengunggah ke Drive";
          failCount++;
        }
      } else {
        // Catat surat keluar baru secara massal
        let romanMonth = "XI";
        let tahun = "2026";
        if (entry.tglSurat) {
          const parts = entry.tglSurat.split("-");
          tahun = parts[0];
          romanMonth = ROMAN_MONTHS[parseInt(parts[1], 10) - 1] || "XI";
        }
        const formattedTanggal = formatDateIndo(entry.tglSurat);
        const finalAgenda = String(entry.noAgenda).trim();
        const finalKode = entry.kodeKlasifikasi || "421.3";
        const fullNumber = `${finalKode}/${finalAgenda}/SMA YWKA/TU/${romanMonth}/${tahun}`.replace(/\/{2,}/g, "/");

        const perihalBatchKeluar = entry.perihal || entry.file.name.replace(/\.[^/.]+$/, "");
        const formattedNewKeluarFileName = formatStandardDriveFileName({
          no: finalAgenda,
          perihal: perihalBatchKeluar,
          origFileName: entry.file.name,
          mimeType: entry.file.type || "application/pdf"
        });
        const payload = {
          action: "create_surat_keluar",
          no_agenda: finalAgenda,
          no_urut: finalAgenda,
          nomor_urut: finalAgenda,
          kode_klasifikasi: finalKode,
          bulan_romawi: romanMonth,
          tahun: tahun,
          tanggal_surat: formattedTanggal,
          perihal: perihalBatchKeluar,
          dari: "Syarif Hasanudin, S.Pd., Gr., M.M.",
          kepada: entry.kepada || "-",
          petugas: entry.petugas || (state.currentUser?.name || "Admin TU"),
          keterangan: "",
          fileBase64: fileBase64,
          fileName: formattedNewKeluarFileName,
          fileMime: entry.file.type || "application/pdf"
        };

        let newDriveUrl = "";
        if (state.appsScriptUrl) {
          const res = await postToAppsScript(payload);
          if (res && res.success) {
            entry.status = 'success';
            if (res.data?.drive_file_url) newDriveUrl = res.data.drive_file_url;

            const newItem = {
              id: "K-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
              noUrut: finalAgenda,
              noAgenda: finalAgenda,
              kodeKlasifikasi: finalKode,
              nomorLengkap: fullNumber,
              tanggal: formattedTanggal,
              perihal: payload.perihal,
              dari: payload.dari,
              kepada: payload.kepada,
              petugas: payload.petugas,
              keterangan: "",
              lampiran: newDriveUrl || "Surat Keluar",
              driveUrl: newDriveUrl,
              status: Boolean(newDriveUrl),
              isUnsynced: false
            };
            state.suratKeluar.push(newItem);
            state.suratKeluar.sort((a, b) => (parseInt(a.noAgenda || a.noUrut, 10) || 0) - (parseInt(b.noAgenda || b.noUrut, 10) || 0));
            calculateNextSequence();
            successCount++;
          } else {
            entry.status = 'error';
            entry.errorMsg = res?.message || "Gagal menyimpan ke Spreadsheet";
            failCount++;
          }
        } else {
          // Mode offline lokal
          entry.status = 'success';
          const newItem = {
            id: "K-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
            noUrut: finalAgenda,
            noAgenda: finalAgenda,
            kodeKlasifikasi: finalKode,
            nomorLengkap: fullNumber,
            tanggal: formattedTanggal,
            perihal: payload.perihal,
            dari: payload.dari,
            kepada: payload.kepada,
            petugas: payload.petugas,
            keterangan: "",
            lampiran: payload.fileName,
            driveUrl: "",
            status: false,
            isUnsynced: true
          };
          state.suratKeluar.push(newItem);
          state.suratKeluar.sort((a, b) => (parseInt(a.noAgenda || a.noUrut, 10) || 0) - (parseInt(b.noAgenda || b.noUrut, 10) || 0));
          calculateNextSequence();
          const unsyncedKeluarKey = getUnsyncedKey("keluar");
          const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
          unsyncedList.push(newItem);
          localStorage.setItem(unsyncedKeluarKey, JSON.stringify(unsyncedList));
          successCount++;
        }
      }
    } catch (err) {
      entry.status = 'error';
      entry.errorMsg = err.message || "Koneksi terputus";
      failCount++;
    }

    renderBatchKeluarModalList();
  }

  // Tuntaskan progress bar
  if (progressBar) progressBar.style.width = "100%";
  if (progressPercent) progressPercent.textContent = "100%";
  if (progressStatus) progressStatus.innerHTML = `<i class="fa-solid fa-circle-check text-emerald"></i> Proses upload batch selesai!`;
  if (progressDetail) progressDetail.textContent = `${successCount} berkas berhasil disimpan & diunggah${failCount > 0 ? `, ${failCount} gagal` : ''}.`;

  // Simpan cache lokal
  localStorage.setItem(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));

  // Perbarui UI tabel & dashboard
  filterSuratKeluarData();
  updateDashboardUI();
  updateBatchKeluarBar();

  if (btnStart) btnStart.disabled = false;
  if (btnClose) btnClose.disabled = false;

  if (successCount > 0) {
    showToast(`✅ Berhasil menyimpan & mengunggah ${successCount} berkas ke Surat Keluar!`, "success");
  }
  if (failCount > 0) {
    showToast(`⚠️ Ada ${failCount} berkas yang gagal diproses. Silakan periksa kembali baris tersebut.`, "warning");
  }
}
window.executeBatchUploadKeluar = executeBatchUploadKeluar;

/**
 * =========================================================================
 * BATCH UPLOAD SURAT MASUK (DENGAN EKSTRAKSI NAMA BERKAS & TIPE SURAT OTOMATIS)
 * =========================================================================
 */

const PENGIRIM_MASUK_OPTIONS = [
  "CABANG DINAS WIL.VII",
  "DINAS PENDIDIKAN PROVINSI JAWA BARAT",
  "YAYASAN WANITA KERETA API",
  "UNIVERSITAS / INSTITUT",
  "LAIN-LAIN",
  "SMPN / SMPS",
  "INSTANSI PEMERINTAHAN WILAYAH",
  "KEMENTRIAN PENDIDIKAN",
  "LEMBAGA EKSTERNAL",
  "PEMERINTAH KOTA BANDUNG",
  "PEMERINTAH PROVINSI JAWA BARAT",
  "BBPMP Provinsi Jawa Barat"
];

/**
 * Ekstrak Nomor Surat, Perihal, Tanggal, Instansi Pengirim & Tujuan dari teks dokumen PDF
 */
function extractLetterInfoFromPdfText(text) {
  let noSurat = "";
  let noAgenda = "";
  let kodeKlasifikasi = "";
  let perihal = "";
  let tglSurat = "";
  let pengirim = "";
  let kepada = "";

  if (!text) return { noSurat, noAgenda, kodeKlasifikasi, perihal, tglSurat, pengirim, kepada };

  // Pola khusus kop Surat Keluar SMA YWKA:
  // Contoh: 421.7/691/SMA YWKA TU/ XI /2026 atau 421.3 / 708 / SMA YWKA TU / XI / 2026
  const kopYwkaMatch = text.match(/\b(42[1-5]\.[0-9a-zA-Z.-]+)\s*[\/:]\s*(\d+)\s*[\/:]\s*SMA\s*YWKA/i);
  if (kopYwkaMatch) {
    kodeKlasifikasi = kopYwkaMatch[1].trim();
    noAgenda = kopYwkaMatch[2].trim();
    noSurat = kopYwkaMatch[0].trim();
  }

  // 1. Ekstrak Nomor Surat Asal (dari Kop/Header surat):
  if (!noSurat) {
    const noMatch = text.match(/(?:nomor(?:\s*surat)?|no\.?)\s*[:=]\s*([^\r\n,;]+)/i);
    if (noMatch) {
      let rawNo = noMatch[1].trim();
      rawNo = rawNo.split(/\s+(?:lampiran|sifat|hal|perihal|tanggal|klasifikasi)\b/i)[0].trim();
      rawNo = rawNo.replace(/^[-–—:\s]+|[-–—:\s]+$/g, "");
      if (rawNo.length >= 3 && !/^(surat|lampiran|penting|segera|rahasia)$/i.test(rawNo)) {
        noSurat = rawNo;
      }
    }
  }

  // Jika belum dapat via "Nomor :", cari pola format surat dinas bergaris miring
  if (!noSurat) {
    const slashPattern = text.match(/\b([0-9a-zA-Z.-]+\/[0-9a-zA-Z./-]+(?:\/[0-9a-zA-Z./-]+)*)\b/);
    if (slashPattern && slashPattern[1].length >= 5 && !slashPattern[1].includes("http")) {
      noSurat = slashPattern[1].trim();
    }
  }

  if (!noAgenda && noSurat) {
    const agMatch = noSurat.match(/\/(\d{1,4})\//);
    if (agMatch) noAgenda = agMatch[1];
  }

  // 2. Ekstrak Perihal / Hal dari badan teks
  const halMatch = text.match(/(?:perihal|hal)\s*[:=]\s*([^\r\n]+)/i);
  if (halMatch) {
    let rawHal = halMatch[1].trim();
    rawHal = rawHal.split(/\s+(?:kepada|lampiran|di\s+tempat|yth)\b/i)[0].trim();
    rawHal = rawHal.replace(/^[-–—:\s]+|[-–—:\s]+$/g, "");
    if (rawHal.length >= 5) {
      perihal = rawHal;
    }
  }

  // 3. Ekstrak Kepada / Yth
  const ythMatch = text.match(/(?:kepada\s*yth\.?|yth\.?)\s*([^\r\n]+)/i);
  if (ythMatch) {
    let rawYth = ythMatch[1].trim();
    rawYth = rawYth.split(/\s+(?:di\s+tempat|di\s+bandung|perihal|hal)\b/i)[0].trim();
    rawYth = rawYth.replace(/^[-–—:\s]+|[-–—:\s]+$/g, "");
    if (rawYth.length >= 3) {
      kepada = rawYth;
    }
  }

  // 4. Ekstrak Tanggal Surat (format Indonesia & angka DD/MM/YYYY)
  const tglMatch = text.match(/(?:bandung|jakarta|bogor|bekasi|cimahi|garut|tasikmalaya|sumedang|subang)?,?\s*(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s+(\d{4})/i);
  if (tglMatch) {
    const day = String(tglMatch[1]).padStart(2, '0');
    const monthNames = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];
    const monthIdx = monthNames.indexOf(tglMatch[2].toLowerCase()) + 1;
    if (monthIdx > 0) {
      const month = String(monthIdx).padStart(2, '0');
      const year = tglMatch[3];
      tglSurat = `${year}-${month}-${day}`;
    }
  } else {
    const numDateMatch = text.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})\b/);
    if (numDateMatch) {
      const d = parseInt(numDateMatch[1], 10);
      const m = parseInt(numDateMatch[2], 10);
      const y = numDateMatch[3];
      if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
        tglSurat = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
    }
  }

  // 5. Deteksi Pengirim dari Kop Surat
  const lower = text.toLowerCase();
  if (lower.includes("cabang dinas pendidikan wilayah vii") || lower.includes("cadisdik wil. vii") || lower.includes("cadisdik") || lower.includes("kcd")) {
    pengirim = "CABANG DINAS WIL.VII";
  } else if (lower.includes("dinas pendidikan provinsi jawa barat") || lower.includes("disdik jabar")) {
    pengirim = "DINAS PENDIDIKAN PROVINSI JAWA BARAT";
  } else if (lower.includes("yayasan wanita kereta api") || lower.includes("ywka")) {
    pengirim = "YAYASAN WANITA KERETA API";
  } else if (lower.includes("balai besar penjaminan mutu pendidikan") || lower.includes("bbpmp")) {
    pengirim = "BBPMP Provinsi Jawa Barat";
  } else if (lower.includes("kementerian pendidikan") || lower.includes("kemendikdasmen") || lower.includes("kemdikbud") || lower.includes("kemendikbud")) {
    pengirim = "KEMENTRIAN PENDIDIKAN";
  } else if (lower.includes("universitas") || lower.includes("institut") || lower.includes("polban") || lower.includes("itb") || lower.includes("upi")) {
    pengirim = "UNIVERSITAS / INSTITUT";
  } else if (lower.includes("smp ") || lower.includes("smpn") || lower.includes("mts")) {
    pengirim = "SMPN / SMPS";
  } else if (lower.includes("pemerintah kota bandung")) {
    pengirim = "PEMERINTAH KOTA BANDUNG";
  } else if (lower.includes("pemerintah daerah provinsi jawa barat") || lower.includes("pemerintah provinsi jawa barat")) {
    pengirim = "PEMERINTAH PROVINSI JAWA BARAT";
  } else if (lower.includes("polsek") || lower.includes("koramil") || lower.includes("kelurahan") || lower.includes("kecamatan") || lower.includes("puskesmas")) {
    pengirim = "INSTANSI PEMERINTAHAN WILAYAH";
  } else if (lower.includes("karang taruna") || lower.includes("bank ") || lower.includes("bjb") || lower.includes("komunitas") || lower.includes("lembaga")) {
    pengirim = "LEMBAGA EKSTERNAL";
  }

  return { noSurat, noAgenda, kodeKlasifikasi, perihal, tglSurat, pengirim, kepada };
}
window.extractLetterInfoFromPdfText = extractLetterInfoFromPdfText;

/**
 * Helper bersama: Pindai ArrayBuffer PDF menggunakan PDF.js untuk mengekstrak teks halaman 1
 */
async function scanPdfArrayBufferForLetterData(arrayBuffer, debugName = "") {
  if (!window.pdfjsLib || !arrayBuffer) return null;
  try {
    const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    if (!pdf || pdf.numPages === 0) return null;

    const page = await pdf.getPage(1);
    const textContent = await page.getTextContent();
    const textItems = textContent.items.map(item => item.str);
    const fullText = textItems.join(" ");

    return extractLetterInfoFromPdfText(fullText);
  } catch (err) {
    console.warn("Gagal mengekstrak teks PDF:", debugName, err);
    return null;
  }
}

/**
 * Pindai isi berkas PDF menggunakan PDF.js untuk mengekstrak teks halaman 1
 */
async function scanPdfForLetterData(file) {
  if (!window.pdfjsLib || !file) return null;
  try {
    const arrayBuffer = await file.arrayBuffer();
    return await scanPdfArrayBufferForLetterData(arrayBuffer, file.name);
  } catch (err) {
    console.warn("Gagal membaca buffer PDF:", file.name, err);
    return null;
  }
}
window.scanPdfForLetterData = scanPdfForLetterData;

/**
 * Parser Cerdas Nama Berkas Surat Masuk
 * Menghapus ekstensi, membersihkan pemisah, mengekstrak nomor agenda (jika ada di nama berkas),
 * dan mendeteksi Tipe Surat / Instansi Pengirim secara otomatis.
 */
function parseFileNameForSuratMasuk(fileName) {
  if (!fileName) return { perihal: "", noAgenda: "", pengirim: "LAIN-LAIN" };

  // 1. Hapus ekstensi berkas (.pdf, .docx, .png, dll)
  let base = fileName.replace(/\.[^/.]+$/, "").trim();

  // 2. Normalisasi underscore dan spasi berlebih
  base = base.replace(/_+/g, " ").replace(/\s+/g, " ").trim();

  let noAgenda = "";
  let perihal = base;

  // Cek awalan nomor/kode agenda surat jika ada:
  // Pola A: Angka di awal yang diikuti pemisah (contoh: "045 - Undangan MKKS" atau "218_Surat Tugas")
  const leadMatch = base.match(/^(\d+[a-zA-Z0-9/.-]*)\s*[-–—:]\s*(.+)$/);
  if (leadMatch) {
    noAgenda = leadMatch[1].trim();
    perihal = leadMatch[2].trim();
  } else {
    // Pola B: "No. 045 - Undangan" atau "Agenda 218: Edaran"
    const agendaMatch = base.match(/^(?:no\.?|agenda)\s*([0-9a-zA-Z/.-]+)\s*[-–—:]?\s*(.+)$/i);
    if (agendaMatch) {
      noAgenda = agendaMatch[1].trim();
      perihal = agendaMatch[2].trim();
    }
  }

  // Jika perihal seluruhnya huruf besar (ALL CAPS) atau huruf kecil, ubah ke format Title Case yang rapi
  if (perihal === perihal.toUpperCase() || perihal === perihal.toLowerCase()) {
    perihal = perihal.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  }

  // 3. Deteksi Instansi Pengirim / Tipe Surat secara otomatis dari nama file
  const lowerBase = (base + " " + fileName).toLowerCase();
  let pengirim = "LAIN-LAIN";

  if (lowerBase.includes("cadisdik") || lowerBase.includes("wil.vii") || lowerBase.includes("wil vii") || lowerBase.includes("kcd") || lowerBase.includes("wilayah vii")) {
    pengirim = "CABANG DINAS WIL.VII";
  } else if (lowerBase.includes("disdik") || lowerBase.includes("dinas pendidikan")) {
    pengirim = "DINAS PENDIDIKAN PROVINSI JAWA BARAT";
  } else if (lowerBase.includes("ywka") || lowerBase.includes("yayasan") || lowerBase.includes("wanita kereta api")) {
    pengirim = "YAYASAN WANITA KERETA API";
  } else if (lowerBase.includes("bbpmp") || lowerBase.includes("bpmp") || lowerBase.includes("lpmp")) {
    pengirim = "BBPMP Provinsi Jawa Barat";
  } else if (lowerBase.includes("smpn") || lowerBase.includes("smps") || lowerBase.includes("smp ") || lowerBase.includes("mts")) {
    pengirim = "SMPN / SMPS";
  } else if (lowerBase.includes("univ") || lowerBase.includes("institut") || lowerBase.includes("itb") || lowerBase.includes("upi") || lowerBase.includes("unpad") || lowerBase.includes("unpas") || lowerBase.includes("polban") || lowerBase.includes("telkom")) {
    pengirim = "UNIVERSITAS / INSTITUT";
  } else if (lowerBase.includes("pemkot") || lowerBase.includes("kota bandung")) {
    pengirim = "PEMERINTAH KOTA BANDUNG";
  } else if (lowerBase.includes("pemprov") || lowerBase.includes("jabar") || lowerBase.includes("gubernur") || lowerBase.includes("setda")) {
    pengirim = "PEMERINTAH PROVINSI JAWA BARAT";
  } else if (lowerBase.includes("kemendikbud") || lowerBase.includes("kemdikbud") || lowerBase.includes("kementerian") || lowerBase.includes("kementrian")) {
    pengirim = "KEMENTRIAN PENDIDIKAN";
  } else if (lowerBase.includes("polsek") || lowerBase.includes("koramil") || lowerBase.includes("polrestabes") || lowerBase.includes("kelurahan") || lowerBase.includes("kecamatan") || lowerBase.includes("puskesmas")) {
    pengirim = "INSTANSI PEMERINTAHAN WILAYAH";
  }

  return {
    perihal: perihal,
    noAgenda: noAgenda || "",
    pengirim: pengirim
  };
}
window.parseFileNameForSuratMasuk = parseFileNameForSuratMasuk;

/**
 * Buka modal Upload Batch Surat Masuk
 * @param {Array<string>|null} targetIds Daftar ID surat spesifik jika dicentang dari tabel
 */
function openBatchUploadModalMasuk(targetIds = null) {
  const modal = document.getElementById("modalBatchUploadMasuk");
  if (!modal) return;

  const progressBox = document.getElementById("batchMasukProgressBox");
  if (progressBox) progressBox.style.display = "none";

  // Pre-fill input global tanggal ke hari ini
  const globalTgl = document.getElementById("batchMasukGlobalTanggal");
  if (globalTgl && !globalTgl.value) {
    globalTgl.value = new Date().toISOString().split("T")[0];
  }

  if (Array.isArray(targetIds) && targetIds.length > 0) {
    // Mode Pasangkan Berkas ke Surat Terpilih
    state.batchMasukMode = "match";
    const selectedItems = targetIds.map(id => state.suratMasuk.find(m => m.id === id)).filter(Boolean);
    state.batchMasukItems = selectedItems.map(item => ({
      id: "BM-EXISTING-" + item.id,
      isExisting: true,
      existingItem: item,
      noUrut: item.noUrut || "",
      noAgenda: item.noAgenda || "",
      perihal: item.perihal || "",
      dari: item.dari || "LAIN-LAIN",
      tglSurat: item.tglSurat || new Date().toISOString().split("T")[0],
      tglTerima: item.tglMasuk || new Date().toISOString().split("T")[0],
      disposisi: item.keterangan || "",
      kodeKlasifikasi: item.kodeKlasifikasi || "",
      file: null,
      status: 'idle',
      isScanningPdf: false,
      errorMsg: ''
    }));
  } else {
    // Mode Entri Baru (Header Batch Upload)
    if (state.batchMasukMode === "match") {
      state.batchMasukItems = [];
    }
    state.batchMasukMode = "new";
    if (!state.batchMasukItems) state.batchMasukItems = [];
  }

  renderBatchMasukModalList();
  modal.classList.add("show");
}
window.openBatchUploadModalMasuk = openBatchUploadModalMasuk;

function closeBatchUploadModalMasuk() {
  const modal = document.getElementById("modalBatchUploadMasuk");
  if (modal) modal.classList.remove("show");
}
window.closeBatchUploadModalMasuk = closeBatchUploadModalMasuk;

/**
 * Handle berkas-berkas yang di-drop atau dipilih di modal Batch Upload Surat Masuk
 */
function handleBatchMasukFiles(fileList) {
  if (!fileList || fileList.length === 0) return;

  const files = Array.from(fileList);
  const todayIso = new Date().toISOString().split("T")[0];
  let baseNoUrut = getNextNoUrutMasuk();

  // Jika sudah ada item di antrean, cari nomor urut tertinggi yang sudah ada
  if (state.batchMasukItems && state.batchMasukItems.length > 0) {
    const existingMax = Math.max(...state.batchMasukItems.map(b => parseInt(b.noUrut, 10) || 0));
    if (existingMax >= baseNoUrut) {
      baseNoUrut = existingMax + 1;
    }
  }

  let matchedExistingCount = 0;
  let addedNewCount = 0;

  files.forEach((file, idx) => {
    // Abaikan jika file yang sama persis sudah masuk
    if (state.batchMasukItems.some(b => b.file && b.file.name === file.name && b.file.size === file.size)) {
      return;
    }

    // 1. Coba pasangkan ke item existing yang belum punya file (jika ada)
    const emptyExisting = state.batchMasukItems.find(b => b.isExisting && !b.file);
    if (emptyExisting) {
      emptyExisting.file = file;
      emptyExisting.status = 'ready';
      emptyExisting.isScanningPdf = (file.type === "application/pdf" || (file.name && file.name.toLowerCase().endsWith(".pdf")));
      matchedExistingCount++;

      if (emptyExisting.isScanningPdf) {
        scanPdfForLetterData(file).then(info => {
          emptyExisting.isScanningPdf = false;
          if (info) {
            if (info.noSurat && (!emptyExisting.noAgenda || emptyExisting.noAgenda === "-" || emptyExisting.noAgenda.startsWith("Agenda-"))) {
              emptyExisting.noAgenda = info.noSurat;
            }
            if (info.perihal && (!emptyExisting.perihal || emptyExisting.perihal === "-")) {
              emptyExisting.perihal = info.perihal;
            }
            if (info.tglSurat && (!emptyExisting.tglSurat || emptyExisting.tglSurat === "-")) {
              emptyExisting.tglSurat = info.tglSurat;
            }
            if (info.pengirim && (emptyExisting.dari === "LAIN-LAIN" || !emptyExisting.dari)) {
              emptyExisting.dari = info.pengirim;
            }
          }
          renderBatchMasukModalList();
        }).catch(() => {
          emptyExisting.isScanningPdf = false;
          renderBatchMasukModalList();
        });
      }
      return;
    }

    // 2. Jika tidak, tambahkan sebagai entri Surat Masuk baru
    const parsed = parseFileNameForSuratMasuk(file.name);
    let assignedUrut = baseNoUrut + addedNewCount;
    const occupiedUruts = new Set(
      state.suratMasuk.map(m => parseInt(m.noUrut, 10)).filter(n => !isNaN(n))
    );
    state.batchMasukItems.forEach(b => {
      const bn = parseInt(b.noUrut, 10);
      if (!isNaN(bn)) occupiedUruts.add(bn);
    });
    while (occupiedUruts.has(assignedUrut)) {
      assignedUrut++;
    }
    const isPdf = (file.type === "application/pdf" || (file.name && file.name.toLowerCase().endsWith(".pdf")));

    const newEntry = {
      id: "BMI-" + Date.now() + "-" + idx + "-" + Math.random().toString(36).substring(2, 6),
      isExisting: false,
      noUrut: assignedUrut,
      noAgenda: parsed.noAgenda || "", // Jangan isi dengan no urut!
      perihal: parsed.perihal || file.name.replace(/\.[^/.]+$/, ""),
      dari: parsed.pengirim || "LAIN-LAIN",
      tglSurat: todayIso,
      tglTerima: todayIso,
      disposisi: "",
      kodeKlasifikasi: "",
      file: file,
      status: 'ready',
      isScanningPdf: isPdf,
      errorMsg: ''
    };

    state.batchMasukItems.push(newEntry);
    addedNewCount++;

    // Jika berkas adalah PDF, jalankan pemindaian isi teks di latar belakang
    if (newEntry.isScanningPdf) {
      scanPdfForLetterData(file).then(info => {
        newEntry.isScanningPdf = false;
        if (info) {
          if (info.noSurat && !newEntry.noAgenda) {
            newEntry.noAgenda = info.noSurat;
          }
          if (info.perihal && (!newEntry.perihal || newEntry.perihal.toLowerCase().includes("scan") || newEntry.perihal === file.name.replace(/\.[^/.]+$/, ""))) {
            newEntry.perihal = info.perihal;
          }
          if (info.tglSurat) {
            newEntry.tglSurat = info.tglSurat;
          }
          if (info.pengirim && newEntry.dari === "LAIN-LAIN") {
            newEntry.dari = info.pengirim;
          }
        }
        renderBatchMasukModalList();
      }).catch(() => {
        newEntry.isScanningPdf = false;
        renderBatchMasukModalList();
      });
    }
  });

  renderBatchMasukModalList();

  if (addedNewCount > 0 || matchedExistingCount > 0) {
    showToast(`✅ Berhasil menambahkan ${addedNewCount + matchedExistingCount} berkas surat masuk! Sistem sedang membaca isi PDF untuk mengekstrak Nomor Surat asli.`, "success");
  }
}
window.handleBatchMasukFiles = handleBatchMasukFiles;

/**
 * Pindai ulang seluruh berkas PDF dalam antrean modal batch upload Surat Masuk
 */
async function rescanAllBatchMasukPdf() {
  const pdfItems = state.batchMasukItems ? state.batchMasukItems.filter(b => b.file && (b.file.type === "application/pdf" || b.file.name.toLowerCase().endsWith(".pdf"))) : [];
  if (pdfItems.length === 0) {
    showToast("Tidak ada berkas PDF dalam antrean!", "info");
    return;
  }

  showToast(`🔍 Memindai ${pdfItems.length} berkas PDF...`, "info");
  let foundCount = 0;

  for (const item of pdfItems) {
    item.isScanningPdf = true;
    renderBatchMasukModalList();
    const info = await scanPdfForLetterData(item.file);
    item.isScanningPdf = false;
    if (info) {
      if (info.noSurat) {
        item.noAgenda = info.noSurat;
        foundCount++;
      }
      if (info.perihal && (!item.perihal || item.perihal.toLowerCase().includes("scan"))) {
        item.perihal = info.perihal;
      }
      if (info.tglSurat) {
        item.tglSurat = info.tglSurat;
      }
      if (info.pengirim && item.dari === "LAIN-LAIN") {
        item.dari = info.pengirim;
      }
    }
  }

  renderBatchMasukModalList();
  showToast(`✅ Pemindaian selesai! Berhasil menemukan ${foundCount} nomor surat asli dari isi PDF.`, "success");
}
window.rescanAllBatchMasukPdf = rescanAllBatchMasukPdf;

// Pratinjau Cek PDF Dokumen Tunggal
let currentPreviewBatchItemId = null;
let currentPreviewBlobUrl = null;
let currentPreviewType = "masuk"; // "masuk" or "keluar"

function previewBatchMasukPdf(itemId) {
  const entry = state.batchMasukItems ? state.batchMasukItems.find(b => b.id === itemId) : null;
  if (!entry || !entry.file) {
    showToast("Berkas dokumen belum dipilih!", "warning");
    return;
  }

  currentPreviewBatchItemId = itemId;
  currentPreviewType = "masuk";
  if (typeof window !== "undefined") {
    window.currentPreviewBatchItemId = itemId;
    window.currentPreviewType = "masuk";
  }

  const modal = document.getElementById("modalPreviewBatchPdf");
  const titleEl = document.getElementById("previewBatchPdfTitle");
  const headerEl = document.getElementById("previewBatchPdfHeader");
  const fileNameEl = document.getElementById("previewBatchPdfFileName");
  const noAgendaInput = document.getElementById("previewBatchPdfNoAgendaInput");
  const iframe = document.getElementById("previewBatchPdfIframe");
  const openNewTabBtn = document.getElementById("btnPreviewPdfOpenNewTab");

  const masukControls = document.getElementById("previewBatchPdfMasukControls");
  const keluarControls = document.getElementById("previewBatchPdfKeluarControls");

  if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-file-pdf text-danger"></i> Cek Dokumen PDF &amp; Verifikasi Nomor Surat Asal`;
  if (headerEl) {
    headerEl.style.background = "#f0fdf4";
    headerEl.style.borderBottom = "1px solid #bbf7d0";
  }
  if (masukControls) masukControls.style.display = "flex";
  if (keluarControls) keluarControls.style.display = "none";

  if (fileNameEl) fileNameEl.textContent = entry.file.name;
  if (noAgendaInput) {
    noAgendaInput.value = entry.noAgenda || "";
    setTimeout(() => noAgendaInput.focus(), 150);
  }

  if (currentPreviewBlobUrl) {
    URL.revokeObjectURL(currentPreviewBlobUrl);
    currentPreviewBlobUrl = null;
  }

  currentPreviewBlobUrl = URL.createObjectURL(entry.file);
  if (iframe) iframe.src = currentPreviewBlobUrl;
  if (openNewTabBtn) openNewTabBtn.href = currentPreviewBlobUrl;

  if (modal) modal.classList.add("show");
}
window.previewBatchMasukPdf = previewBatchMasukPdf;

function applyPreviewBatchPdfNoAgenda() {
  const targetId = currentPreviewBatchItemId || (typeof window !== "undefined" && window.currentPreviewBatchItemId);
  if (!targetId) return;
  const input = document.getElementById("previewBatchPdfNoAgendaInput");

  if (currentPreviewType === "import_drive") {
    const entry = (state.importDriveItems || []).find(b => b.id === targetId);
    if (entry && input) {
      entry.noAgenda = input.value.trim();
      renderImportDriveMasukList();
      showToast(`✅ No. Agenda / Asal diperbarui: "${entry.noAgenda}"`, "success");
    }
    closePreviewBatchPdfModal();
    return;
  }

  const entry = state.batchMasukItems ? state.batchMasukItems.find(b => b.id === targetId) : null;

  if (entry && input) {
    entry.noAgenda = input.value.trim();
    renderBatchMasukModalList();
    showToast(`✅ No. Agenda / Asal diperbarui: "${entry.noAgenda}"`, "success");
  }

  closePreviewBatchPdfModal();
}
window.applyPreviewBatchPdfNoAgenda = applyPreviewBatchPdfNoAgenda;

function closePreviewBatchPdfModal() {
  const modal = document.getElementById("modalPreviewBatchPdf");
  const iframe = document.getElementById("previewBatchPdfIframe");
  if (modal) modal.classList.remove("show");
  if (iframe) iframe.src = "about:blank";
  if (currentPreviewBlobUrl) {
    URL.revokeObjectURL(currentPreviewBlobUrl);
    currentPreviewBlobUrl = null;
  }
  currentPreviewBatchItemId = null;
  if (typeof window !== "undefined") window.currentPreviewBatchItemId = null;
}
window.closePreviewBatchPdfModal = closePreviewBatchPdfModal;

/**
 * Render tabel daftar berkas di modal upload batch Surat Masuk
 */
function renderBatchMasukModalList() {
  const tbody = document.getElementById("tbodyBatchMasukItems");
  const summaryStats = document.getElementById("batchMasukSummaryStats");
  const readyCountSpan = document.getElementById("batchMasukReadyCount");
  const btnStart = document.getElementById("btnStartBatchUploadMasuk");

  if (!tbody) return;

  const total = state.batchMasukItems ? state.batchMasukItems.length : 0;
  const ready = state.batchMasukItems ? state.batchMasukItems.filter(b => b.file && b.status !== 'success').length : 0;

  if (summaryStats) {
    summaryStats.textContent = `${total} berkas terdaftar • ${ready} siap upload`;
  }
  if (readyCountSpan) {
    readyCountSpan.textContent = ready;
  }
  if (btnStart) {
    btnStart.disabled = (ready === 0);
  }

  if (total === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align: center; color: #94a3b8; padding: 36px 16px;">
          <i class="fa-solid fa-cloud-arrow-up" style="font-size: 32px; display: block; margin-bottom: 8px; color: #cbd5e1;"></i>
          Belum ada berkas yang dipilih. Silakan tarik &amp; jatuhkan berkas di area atas atau klik tombol <strong>"Pilih Berkas"</strong>.
        </td>
      </tr>
    `;
    return;
  }

  let html = "";
  state.batchMasukItems.forEach((entry, idx) => {
    const pengirimSelectOptions = PENGIRIM_MASUK_OPTIONS.map(opt => {
      const isSel = (entry.dari === opt) ? 'selected' : '';
      return `<option value="${escapeHtml(opt)}" ${isSel}>${escapeHtml(opt)}</option>`;
    }).join("");

    let fileCol = "";
    if (entry.file) {
      fileCol = `
        <div class="batch-file-matched" style="max-width: 220px;" title="${escapeHtml(entry.file.name)}">
          <i class="fa-solid fa-file-pdf text-danger"></i>
          <span class="batch-file-name">${escapeHtml(entry.file.name)}</span>
          <span class="batch-file-size">(${formatFileSize(entry.file.size)})</span>
          <button type="button" class="btn-remove-matched-file" onclick="previewBatchMasukPdf('${entry.id}')" title="Cek & Intip Dokumen PDF" style="color: #2563eb; margin-left: 2px;"><i class="fa-solid fa-eye"></i></button>
          <button type="button" class="btn-remove-matched-file" onclick="removeBatchMasukFile('${entry.id}')" title="Lepas berkas">&times;</button>
        </div>
      `;
    } else {
      fileCol = `<span class="batch-no-file-text">Belum ada file</span>`;
    }

    let statusCol = "";
    if (entry.status === 'ready') {
      statusCol = `<span class="badge" style="background:#ecfdf5; color:#059669; font-size:11px;"><i class="fa-solid fa-check"></i> Siap</span>`;
    } else if (entry.status === 'uploading') {
      statusCol = `<span class="badge" style="background:#eff6ff; color:#2563eb; font-size:11px;"><i class="fa-solid fa-spinner fa-spin"></i> Upload...</span>`;
    } else if (entry.status === 'success') {
      statusCol = `<span class="badge" style="background:#dcfce7; color:#166534; font-size:11px;"><i class="fa-solid fa-circle-check"></i> Selesai</span>`;
    } else if (entry.status === 'error') {
      statusCol = `<span class="badge" style="background:#fee2e2; color:#dc2626; font-size:11px;" title="${escapeHtml(entry.errorMsg || 'Gagal')}"><i class="fa-solid fa-circle-exclamation"></i> Gagal</span>` +
        (entry.errorMsg ? `<div style="font-size:10px; color:#dc2626; margin-top:3px; max-width:140px; line-height:1.2;">${escapeHtml(entry.errorMsg)}</div>` : '');
    } else {
      statusCol = `<span class="badge" style="background:#f1f5f9; color:#64748b; font-size:11px;">Menunggu</span>`;
    }

    html += `
      <tr data-item-id="${entry.id}">
        <td style="text-align: center;">
          <input type="number" class="batch-table-input stat-mono font-bold" style="width: 55px; text-align: center;" value="${entry.noUrut || (idx + 1)}" onchange="updateBatchMasukField('${entry.id}', 'noUrut', this.value)" title="No. Urut Surat Masuk">
        </td>
        <td>
          <input type="text" class="batch-table-input font-bold" value="${escapeHtml(entry.noAgenda || '')}" placeholder="Ketik No. Surat Asal..." onchange="updateBatchMasukField('${entry.id}', 'noAgenda', this.value)" style="${entry.noAgenda ? 'color: #065f46; background: #f0fdf4; border-color: #86efac;' : 'border-color: #f59e0b; background: #fffbeb;'}">
          ${entry.isScanningPdf ? `<div style="font-size:10px; color:#2563eb; margin-top:2px;"><i class="fa-solid fa-spinner fa-spin"></i> Memindai PDF...</div>` : ''}
          ${!entry.isScanningPdf && !entry.noAgenda && entry.file ? `<button type="button" class="btn btn-xs btn-outline" style="margin-top:3px; font-size:10px; padding:1px 5px; color:#d97706; border-color:#fde68a;" onclick="previewBatchMasukPdf('${entry.id}')" title="Buka berkas untuk cek nomor surat"><i class="fa-solid fa-eye"></i> Cek PDF</button>` : ''}
        </td>
        <td>
          <textarea class="batch-table-input" rows="2" placeholder="Prihal / Keterangan Surat" onchange="updateBatchMasukField('${entry.id}', 'perihal', this.value)" style="min-height: 48px; resize: vertical;">${escapeHtml(entry.perihal || '')}</textarea>
        </td>
        <td>
          <select class="batch-table-input font-bold" onchange="updateBatchMasukField('${entry.id}', 'dari', this.value)">
            ${pengirimSelectOptions}
          </select>
        </td>
        <td>
          <input type="date" class="batch-table-input" value="${entry.tglSurat || ''}" onchange="updateBatchMasukField('${entry.id}', 'tglSurat', this.value)" title="Tanggal Surat">
        </td>
        <td>
          <input type="date" class="batch-table-input" value="${entry.tglTerima || ''}" onchange="updateBatchMasukField('${entry.id}', 'tglTerima', this.value)" title="Tanggal Diterima">
        </td>
        <td>
          <input type="text" class="batch-table-input" value="${escapeHtml(entry.disposisi || '')}" placeholder="Disposisi" onchange="updateBatchMasukField('${entry.id}', 'disposisi', this.value)">
        </td>
        <td>${fileCol}</td>
        <td style="text-align: center;">${statusCol}</td>
        <td style="text-align: center;">
          <button type="button" class="btn-action-icon btn-del" onclick="removeBatchMasukItem('${entry.id}')" title="Hapus baris ini">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}
window.renderBatchMasukModalList = renderBatchMasukModalList;

/**
 * Update field item di batch upload Surat Masuk
 */
function updateBatchMasukField(itemId, field, value) {
  const item = state.batchMasukItems.find(b => b.id === itemId);
  if (!item) return;
  item[field] = value;
}
window.updateBatchMasukField = updateBatchMasukField;

/**
 * Lepas file dari baris tertentu di modal batch upload Surat Masuk
 */
function removeBatchMasukFile(itemId) {
  const item = state.batchMasukItems.find(b => b.id === itemId);
  if (!item) return;
  item.file = null;
  if (item.status !== 'success') item.status = 'idle';
  renderBatchMasukModalList();
}
window.removeBatchMasukFile = removeBatchMasukFile;

/**
 * Hapus seluruh baris entri di modal batch upload Surat Masuk
 */
function removeBatchMasukItem(itemId) {
  state.batchMasukItems = state.batchMasukItems.filter(b => b.id !== itemId);
  renderBatchMasukModalList();
}
window.removeBatchMasukItem = removeBatchMasukItem;

/**
 * Terapkan instansi pengirim global ke seluruh baris surat masuk
 */
function applyGlobalPengirimToBatchMasuk() {
  const select = document.getElementById("batchMasukGlobalPengirim");
  if (!select || !select.value) {
    showToast("Silakan pilih instansi pengirim terlebih dahulu!", "warning");
    return;
  }
  const val = select.value;
  state.batchMasukItems.forEach(b => {
    b.dari = val;
  });
  renderBatchMasukModalList();
  showToast(`Pengirim "${val}" diterapkan ke seluruh surat dalam daftar!`, "success");
}
window.applyGlobalPengirimToBatchMasuk = applyGlobalPengirimToBatchMasuk;

/**
 * Terapkan tanggal global ke seluruh baris surat masuk
 */
function applyGlobalTglToBatchMasuk() {
  const input = document.getElementById("batchMasukGlobalTanggal");
  if (!input || !input.value) {
    showToast("Silakan tentukan tanggal terlebih dahulu!", "warning");
    return;
  }
  const val = input.value;
  state.batchMasukItems.forEach(b => {
    b.tglSurat = val;
    b.tglTerima = val;
  });
  renderBatchMasukModalList();
  showToast(`Tanggal "${val}" diterapkan ke seluruh surat dalam daftar!`, "success");
}
window.applyGlobalTglToBatchMasuk = applyGlobalTglToBatchMasuk;

/**
 * Terapkan disposisi global ke seluruh baris surat masuk
 */
function applyGlobalDisposisiToBatchMasuk() {
  const input = document.getElementById("batchMasukGlobalDisposisi");
  const val = input ? input.value.trim() : "";
  state.batchMasukItems.forEach(b => {
    b.disposisi = val;
  });
  renderBatchMasukModalList();
  showToast(`Disposisi "${val || '(kosong)'}" diterapkan ke seluruh surat dalam daftar!`, "success");
}
window.applyGlobalDisposisiToBatchMasuk = applyGlobalDisposisiToBatchMasuk;

/**
 * Eksekusi Batch Upload Surat Masuk ke Google Drive & Simpan ke Spreadsheet
 */
async function executeBatchUploadMasuk() {
  const itemsToUpload = state.batchMasukItems.filter(b => b.file && b.status !== 'success');
  if (itemsToUpload.length === 0) {
    showToast("Tidak ada berkas yang siap diunggah!", "warning");
    return;
  }

  const btnStart = document.getElementById("btnStartBatchUploadMasuk");
  const btnClose = document.getElementById("btnCancelBatchUploadMasuk");
  const progressBox = document.getElementById("batchMasukProgressBox");
  const progressBar = document.getElementById("batchMasukProgressBar");
  const progressPercent = document.getElementById("batchMasukProgressPercentage");
  const progressStatus = document.getElementById("batchMasukProgressStatusText");
  const progressDetail = document.getElementById("batchMasukProgressCurrentDetail");

  if (btnStart) btnStart.disabled = true;
  if (btnClose) btnClose.disabled = true;
  if (progressBox) progressBox.style.display = "block";

  const total = itemsToUpload.length;
  let successCount = 0;
  let failCount = 0;

  for (let i = 0; i < total; i++) {
    const entry = itemsToUpload[i];
    entry.status = 'uploading';
    renderBatchMasukModalList();

    const percent = Math.round((i / total) * 100);
    if (progressBar) progressBar.style.width = `${percent}%`;
    if (progressPercent) progressPercent.textContent = `${percent}%`;
    if (progressStatus) progressStatus.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Mengunggah berkas ${i + 1} dari ${total}...`;
    if (progressDetail) progressDetail.textContent = `No. ${entry.noUrut || '-'}: ${entry.perihal || entry.file.name}`;

    try {
      if (!validateUploadFileSize(entry.file)) {
        entry.status = 'error';
        entry.errorMsg = "Ukuran berkas melebihi 20 MB";
        failCount++;
        continue;
      }
      // Surat Masuk: sisipkan watermark No. Urut + Tanggal Diterima ke berkas PDF sebelum upload
      const wmDate = entry.tglTerima || entry.tglMasuk || entry.tglSurat || "";
      const fileForUpload = await addWatermarkToPdfFile(entry.file, entry.noUrut, wmDate);
      const fileBase64 = await readFileAsBase64(fileForUpload);

      if (entry.isExisting) {
        // Upload lampiran ke surat masuk existing
        const formattedMasukFileName = formatStandardDriveFileName({
          no: entry.noUrut || entry.noAgenda,
          perihal: entry.perihal || entry.existingItem?.perihal || "",
          origFileName: entry.file.name,
          mimeType: entry.file.type || "application/pdf"
        });
        const payload = {
          action: "upload_lampiran_masuk",
          no_agenda: entry.noAgenda,
          no_urut: entry.noUrut,
          row_index: entry.existingItem?.rowIndex || -1,
          perihal: entry.perihal || entry.existingItem?.perihal || "",
          old_drive_url: entry.existingItem?.driveUrl || "",
          fileName: formattedMasukFileName,
          fileBase64: fileBase64,
          fileMime: entry.file.type || "application/pdf"
        };
        const res = await postToAppsScript(payload);
        if (res && res.success && res.data && res.data.drive_file_url) {
          entry.status = 'success';
          const dUrl = res.data.drive_file_url;
          const target = state.suratMasuk.find(m => m.id === entry.existingItem?.id || (m.noUrut && String(m.noUrut) === String(entry.noUrut)));
          if (target) {
            target.driveUrl = dUrl;
            target.lampiran = dUrl;
            target.status = true;
          }
          successCount++;
        } else {
          entry.status = 'error';
          entry.errorMsg = res?.message || "Gagal mengunggah ke Drive & Spreadsheet";
          failCount++;
        }
      } else {
        // Catat surat masuk baru secara massal
        const formattedTglSurat = formatDateIndo(entry.tglSurat);
        const formattedTglTerima = formatDateIndo(entry.tglTerima);
        const finalNoAgenda = (entry.noAgenda && entry.noAgenda.trim()) ? entry.noAgenda.trim() : "-";

        const formattedNewMasukFileName = formatStandardDriveFileName({
          no: entry.noUrut || finalNoAgenda,
          perihal: entry.perihal || "",
          origFileName: entry.file.name,
          mimeType: entry.file.type || "application/pdf"
        });
        const payload = {
          action: "create_surat_masuk",
          no_urut: entry.noUrut,
          no_agenda: finalNoAgenda,
          tanggal_surat: formattedTglSurat,
          tanggal_diterima: formattedTglTerima,
          perihal: entry.perihal,
          dari: entry.dari || "LAIN-LAIN",
          kepada: "SMA YWKA",
          kode_klasifikasi: entry.kodeKlasifikasi || "",
          keterangan: entry.disposisi || "",
          lampiran: `Tersimpan di Drive (${formattedNewMasukFileName})`,
          fileBase64: fileBase64,
          fileName: formattedNewMasukFileName,
          fileMime: entry.file.type || "application/pdf"
        };

        let newDriveUrl = "";
        let newUrut = String(entry.noUrut);

        if (state.appsScriptUrl) {
          const res = await postToAppsScript(payload);
          if (res && res.success) {
            entry.status = 'success';
            if (res.data?.drive_file_url) newDriveUrl = res.data.drive_file_url;
            if (res.data?.no_urut) newUrut = String(res.data.no_urut);

            const newItem = {
              id: "M-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
              rowIndex: res.data?.target_row || undefined,
              noUrut: newUrut,
              status: Boolean(newDriveUrl),
              isUnsynced: false,
              noAgenda: payload.no_agenda,
              tglSurat: payload.tanggal_surat,
              tglMasuk: payload.tanggal_diterima,
              perihal: payload.perihal,
              dari: payload.dari,
              kepada: payload.kepada,
              kodeKlasifikasi: payload.kode_klasifikasi,
              keterangan: payload.keterangan,
              lampiran: newDriveUrl || payload.lampiran,
              driveUrl: newDriveUrl
            };
            state.suratMasuk.push(newItem);
            state.suratMasuk.sort((a, b) => (parseInt(a.noUrut, 10) || 0) - (parseInt(b.noUrut, 10) || 0));
            successCount++;
          } else {
            entry.status = 'error';
            entry.errorMsg = res?.message || "Gagal menyimpan ke Spreadsheet";
            failCount++;
          }
        } else {
          // Mode offline
          entry.status = 'success';
          const newItem = {
            id: "M-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
            noUrut: newUrut,
            status: false,
            isUnsynced: true,
            noAgenda: payload.no_agenda,
            tglSurat: payload.tanggal_surat,
            tglMasuk: payload.tanggal_diterima,
            perihal: payload.perihal,
            dari: payload.dari,
            kepada: payload.kepada,
            kodeKlasifikasi: payload.kode_klasifikasi,
            keterangan: payload.keterangan,
            lampiran: payload.lampiran,
            driveUrl: ""
          };
          state.suratMasuk.push(newItem);
          state.suratMasuk.sort((a, b) => (parseInt(a.noUrut, 10) || 0) - (parseInt(b.noUrut, 10) || 0));
          const unsyncedMasukKey = getUnsyncedKey("masuk");
          const unsyncedList = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
          unsyncedList.push(newItem);
          safeLocalStorageSet(unsyncedMasukKey, JSON.stringify(unsyncedList));
          successCount++;
        }
      }
    } catch (err) {
      entry.status = 'error';
      entry.errorMsg = err.message || "Koneksi terputus";
      failCount++;
    }

    renderBatchMasukModalList();
  }

  // Selesaikan progress bar
  if (progressBar) progressBar.style.width = "100%";
  if (progressPercent) progressPercent.textContent = "100%";
  if (progressStatus) progressStatus.innerHTML = `<i class="fa-solid fa-circle-check text-emerald"></i> Proses upload batch surat masuk selesai!`;
  if (progressDetail) progressDetail.textContent = `${successCount} berkas berhasil diunggah & dicatat${failCount > 0 ? `, ${failCount} gagal` : ''}.`;

  // Simpan cache lokal
  safeLocalStorageSet(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));

  // Perbarui UI tabel & dashboard
  filterSuratMasukData();
  updateDashboardUI();
  updateBatchMasukBar();

  if (btnStart) btnStart.disabled = false;
  if (btnClose) btnClose.disabled = false;

  if (successCount > 0) {
    showToast(`✅ Berhasil mengunggah & mencatat ${successCount} berkas surat masuk ke Spreadsheet & Google Drive!`, "success");
    if (state.appsScriptUrl) {
      loadDataFromSpreadsheet().catch(err => console.warn("Sync update setelah batch upload masuk:", err));
    }
  }
  if (failCount > 0) {
    const firstErr = state.batchMasukItems.find(b => b.status === 'error' && b.errorMsg)?.errorMsg;
    showToast(`⚠️ Ada ${failCount} berkas gagal diunggah${firstErr ? `: ${firstErr}` : '. Silakan periksa kembali.'}`, "warning");
  }
}
window.executeBatchUploadMasuk = executeBatchUploadMasuk;

/**
 * =========================================================================
 * IMPOR & SINKRON SURAT MASUK DARI FILE GOOGLE DRIVE YANG SUDAH ADA
 * =========================================================================
 */

function base64ToArrayBuffer(b64) {
  const clean = String(b64 || "").replace(/\s+/g, "");
  const binaryString = atob(clean);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

async function openImportDriveMasukModal() {
  const modal = document.getElementById("modalImportDriveMasuk");
  if (!modal) return;

  const todayIso = new Date().toISOString().split("T")[0];
  const globalTgl = document.getElementById("importDriveGlobalTglMasuk");
  if (globalTgl) globalTgl.value = todayIso;

  modal.classList.add("show");
  await loadDriveMasukListForImport();
}
window.openImportDriveMasukModal = openImportDriveMasukModal;

async function loadDriveMasukListForImport() {
  const tbody = document.getElementById("tbodyImportDriveMasuk");
  const summaryEl = document.getElementById("importDriveSummaryText");
  const btnSubmit = document.getElementById("btnSubmitImportDriveMasuk");

  if (!state.appsScriptUrl) {
    showToast("Web App URL Apps Script belum dikonfigurasi!", "warning");
    return;
  }

  const yrImport = state.activeYear || "2026";
  if (btnSubmit) btnSubmit.disabled = true;
  if (summaryEl) summaryEl.textContent = `Memindai folder Google Drive Surat Masuk ${yrImport}...`;
  if (tbody) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 36px; color: #2563eb;">
          <i class="fa-solid fa-spinner fa-spin" style="font-size: 24px; margin-bottom: 8px; display: block;"></i>
          Mengambil daftar file dari folder Google Drive <strong>Surat Masuk ${yrImport}</strong>...
        </td>
      </tr>
    `;
  }

  try {
    const cleanUrl = getCleanAppsScriptUrl();
    const res = await fetch(`${cleanUrl}?action=list_drive_masuk_files&year=${encodeURIComponent(yrImport)}&t=${Date.now()}`, { redirect: "follow" });
    const data = await res.json();

    if (!data || data.status !== "success") {
      throw new Error(data?.message || "Gagal membaca daftar file Google Drive (pastikan Apps Script sudah versi v3.14).");
    }

    state.importDriveMeta = data;
    rebuildImportDriveItemsFromMeta();
    await scanAllImportDrivePdfs(false);
  } catch (err) {
    console.error("Gagal muat daftar Drive:", err);
    if (summaryEl) summaryEl.textContent = "Gagal memuat daftar Drive";
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 28px; color: #dc2626;">
            <i class="fa-solid fa-circle-exclamation" style="font-size: 22px; margin-bottom: 6px; display: block;"></i>
            ${escapeHtml(err.message || "Gagal memuat file dari Google Drive.")}
          </td>
        </tr>
      `;
    }
    showToast(`⚠️ ${err.message || "Gagal memuat file Drive"}`, "error");
  }
}

function rebuildImportDriveItemsFromMeta() {
  const meta = state.importDriveMeta;
  if (!meta || !Array.isArray(meta.files)) return;

  const showLinked = Boolean(document.getElementById("chkImportDriveShowLinked")?.checked);
  const todayIso = document.getElementById("importDriveGlobalTglMasuk")?.value || new Date().toISOString().split("T")[0];

  const occupiedMap = meta.occupied_uruts || {};
  const emptyQueue = Array.isArray(meta.empty_uruts) ? [...meta.empty_uruts].sort((a, b) => a - b) : [];
  const usedUruts = new Set(Object.keys(occupiedMap).map(k => parseInt(k, 10)).filter(n => !isNaN(n)));
  const maxSheetUrut = parseInt(meta.max_sheet_urut, 10) || 300;
  let nextAppendUrut = Math.max(maxSheetUrut + 1, 302);

  function allocateSlot(preferredStr) {
    const prefNum = parseInt(preferredStr, 10);
    // 1. Jika nomor di nama file sesuai dengan slot kosong yang memang ada di Sheet, pakai langsung!
    if (!isNaN(prefNum) && prefNum > 0 && !usedUruts.has(prefNum)) {
      const idxInEmpty = emptyQueue.indexOf(prefNum);
      if (idxInEmpty !== -1) {
        emptyQueue.splice(idxInEmpty, 1);
        usedUruts.add(prefNum);
        return { assigned: String(prefNum), note: "Cocok slot kosong #" + prefNum };
      }
      if (prefNum > maxSheetUrut) {
        usedUruts.add(prefNum);
        if (prefNum >= nextAppendUrut) nextAppendUrut = prefNum + 1;
        return { assigned: String(prefNum), note: "Baris baru #" + prefNum };
      }
    }

    // 2. Cari slot kosong terbaru (utamakan >= 300 terlebih dahulu agar tidak nyasar ke awal tahun)
    const highEmptyIdx = emptyQueue.findIndex(n => n >= 300 && !usedUruts.has(n));
    if (highEmptyIdx !== -1) {
      const chosen = emptyQueue.splice(highEmptyIdx, 1)[0];
      usedUruts.add(chosen);
      return {
        assigned: String(chosen),
        note: preferredStr ? `File No.${preferredStr} → Slot #${chosen}` : `Slot kosong #${chosen}`
      };
    }

    // 3. Fallback ke nomor berurutan baru di akhir tabel
    while (usedUruts.has(nextAppendUrut)) nextAppendUrut++;
    const chosen = nextAppendUrut++;
    usedUruts.add(chosen);
    return {
      assigned: String(chosen),
      note: preferredStr ? `File No.${preferredStr} → Baris #${chosen}` : `Baris baru #${chosen}`
    };
  }

  const prevById = new Map((state.importDriveItems || []).map(it => [it.fileId, it]));
  const filteredFiles = showLinked ? meta.files : meta.files.filter(f => !f.isLinkedInSheet);

  state.importDriveItems = filteredFiles.map(f => {
    const prev = prevById.get(f.fileId);
    const parsedFromName = parseFileNameForSuratMasuk(f.fileName);

    let assignedUrut = "";
    let slotNote = "";
    let allowOverwrite = false;

    if (f.isLinkedInSheet && f.linkedSheetInfo) {
      assignedUrut = f.linkedSheetInfo.noUrut || f.extractedNoUrut || "";
      slotNote = `Sudah ada di Sheet (Baris ${f.linkedSheetInfo.row})`;
      allowOverwrite = true;
    } else if (prev && prev.noUrut) {
      assignedUrut = prev.noUrut;
      slotNote = prev.slotNote || "";
    } else {
      const alloc = allocateSlot(f.extractedNoUrut);
      assignedUrut = alloc.assigned;
      slotNote = alloc.note;
    }

    return {
      id: "IDRV-" + f.fileId,
      fileId: f.fileId,
      fileName: f.fileName,
      driveUrl: f.driveUrl,
      mimeType: f.mimeType || "application/pdf",
      sizeBytes: f.sizeBytes || 0,
      modifiedDate: f.modifiedDate || "",
      extractedNoUrut: f.extractedNoUrut || "",
      slotNote: slotNote,
      isLinkedInSheet: Boolean(f.isLinkedInSheet),
      allowOverwrite: allowOverwrite,
      selected: prev ? prev.selected : !f.isLinkedInSheet,
      noUrut: assignedUrut,
      noAgenda: prev ? prev.noAgenda : (parsedFromName.noAgenda || ""),
      perihal: prev ? prev.perihal : (f.extractedPerihal || parsedFromName.perihal || f.fileName),
      dari: prev ? prev.dari : (parsedFromName.pengirim || "LAIN-LAIN"),
      tglSurat: prev ? prev.tglSurat : todayIso,
      tglTerima: prev ? prev.tglTerima : todayIso,
      keterangan: prev ? prev.keterangan : "",
      isScanningPdf: false,
      pdfScanned: prev ? prev.pdfScanned : false,
      cachedBuffer: prev ? prev.cachedBuffer : null,
      status: prev ? prev.status : (f.isLinkedInSheet ? "linked" : "ready"),
      errorMsg: ""
    };
  });

  renderImportDriveMasukList();
}

async function scanSingleImportDrivePdf(entry) {
  if (!entry || entry.isScanningPdf) return;
  const isPdf = (entry.mimeType && entry.mimeType.toLowerCase().includes("pdf")) ||
    (entry.fileName && entry.fileName.toLowerCase().endsWith(".pdf"));
  if (!isPdf) {
    entry.pdfScanned = true;
    return;
  }

  entry.isScanningPdf = true;
  renderImportDriveMasukList();

  try {
    let buffer = entry.cachedBuffer;
    if (!buffer) {
      const cleanUrl = getCleanAppsScriptUrl();
      const res = await fetch(`${cleanUrl}?action=get_drive_file_base64&file_id=${encodeURIComponent(entry.fileId)}`, { redirect: "follow" });
      const json = await res.json();
      if (json && json.status === "success" && json.base64) {
        buffer = base64ToArrayBuffer(json.base64);
        entry.cachedBuffer = buffer;
      }
    }

    if (buffer) {
      const info = await scanPdfArrayBufferForLetterData(buffer.slice(0), entry.fileName);
      if (info) {
        if (info.noSurat && !entry.noAgenda) {
          entry.noAgenda = info.noSurat;
        }
        if (info.tglSurat) {
          entry.tglSurat = info.tglSurat;
        }
        if (info.pengirim && (!entry.dari || entry.dari === "LAIN-LAIN")) {
          entry.dari = info.pengirim;
        }
        if (info.perihal && (!entry.perihal || entry.perihal.length < 6)) {
          entry.perihal = info.perihal;
        }
      }
    }
    entry.pdfScanned = true;
  } catch (err) {
    console.warn("Gagal scan PDF Drive:", entry.fileName, err);
  } finally {
    entry.isScanningPdf = false;
    renderImportDriveMasukList();
  }
}

async function scanAllImportDrivePdfs(forceRescan = false) {
  const items = state.importDriveItems || [];
  const targets = items.filter(it => (forceRescan || !it.pdfScanned) && it.status !== "success");
  if (targets.length === 0) return;

  // Jalankan bertahap (2 paralel) agar cepat namun tidak membebani Apps Script
  const concurrency = 2;
  let cursor = 0;
  async function worker() {
    while (cursor < targets.length) {
      const idx = cursor++;
      await scanSingleImportDrivePdf(targets[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, () => worker()));
}

async function previewImportDrivePdf(itemId) {
  const entry = (state.importDriveItems || []).find(b => b.id === itemId);
  if (!entry) return;

  currentPreviewBatchItemId = itemId;
  currentPreviewType = "import_drive";
  if (typeof window !== "undefined") {
    window.currentPreviewBatchItemId = itemId;
    window.currentPreviewType = "import_drive";
  }

  const modal = document.getElementById("modalPreviewBatchPdf");
  const titleEl = document.getElementById("previewBatchPdfTitle");
  const headerEl = document.getElementById("previewBatchPdfHeader");
  const fileNameEl = document.getElementById("previewBatchPdfFileName");
  const noAgendaInput = document.getElementById("previewBatchPdfNoAgendaInput");
  const iframe = document.getElementById("previewBatchPdfIframe");
  const openNewTabBtn = document.getElementById("btnPreviewPdfOpenNewTab");
  const masukControls = document.getElementById("previewBatchPdfMasukControls");
  const keluarControls = document.getElementById("previewBatchPdfKeluarControls");

  if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-file-pdf text-danger"></i> Cek Dokumen Drive &amp; Verifikasi Nomor Surat Asal`;
  if (headerEl) {
    headerEl.style.background = "#fffbeb";
    headerEl.style.borderBottom = "1px solid #fde68a";
  }
  if (masukControls) masukControls.style.display = "flex";
  if (keluarControls) keluarControls.style.display = "none";
  if (fileNameEl) fileNameEl.textContent = entry.fileName;
  if (noAgendaInput) noAgendaInput.value = entry.noAgenda || "";

  if (!entry.cachedBuffer && state.appsScriptUrl) {
    showToast("⏳ Mengunduh pratinjau PDF dari Google Drive...", "info");
    try {
      const cleanUrl = getCleanAppsScriptUrl();
      const res = await fetch(`${cleanUrl}?action=get_drive_file_base64&file_id=${encodeURIComponent(entry.fileId)}`, { redirect: "follow" });
      const json = await res.json();
      if (json && json.status === "success" && json.base64) {
        entry.cachedBuffer = base64ToArrayBuffer(json.base64);
      }
    } catch (e) { }
  }

  if (currentPreviewBlobUrl) {
    URL.revokeObjectURL(currentPreviewBlobUrl);
    currentPreviewBlobUrl = null;
  }

  if (entry.cachedBuffer) {
    const blob = new Blob([entry.cachedBuffer], { type: entry.mimeType || "application/pdf" });
    currentPreviewBlobUrl = URL.createObjectURL(blob);
    if (iframe) iframe.src = currentPreviewBlobUrl;
    if (openNewTabBtn) openNewTabBtn.href = entry.driveUrl;
  } else {
    if (iframe) iframe.src = entry.driveUrl.replace("/view", "/preview");
    if (openNewTabBtn) openNewTabBtn.href = entry.driveUrl;
  }

  if (modal) modal.classList.add("show");
}
window.previewImportDrivePdf = previewImportDrivePdf;

function updateImportDriveField(itemId, field, value) {
  const item = (state.importDriveItems || []).find(b => b.id === itemId);
  if (item) {
    item[field] = value;
    if (field === "selected") {
      renderImportDriveMasukList();
    }
  }
}
window.updateImportDriveField = updateImportDriveField;

function renderImportDriveMasukList() {
  const tbody = document.getElementById("tbodyImportDriveMasuk");
  const summaryEl = document.getElementById("importDriveSummaryText");
  const countEl = document.getElementById("importDriveSelectedCount");
  const btnSubmit = document.getElementById("btnSubmitImportDriveMasuk");
  if (!tbody) return;

  const items = state.importDriveItems || [];
  const meta = state.importDriveMeta;
  const selectedReady = items.filter(it => it.selected && it.status !== "success").length;

  if (countEl) countEl.textContent = selectedReady;
  if (btnSubmit) btnSubmit.disabled = (selectedReady === 0);
  if (summaryEl && meta) {
    summaryEl.textContent = `${meta.total_unlinked || 0} file belum masuk Spreadsheet (dari ${meta.total_files || 0} file Drive)`;
  }

  if (items.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 36px; color: #059669;">
          <i class="fa-solid fa-circle-check" style="font-size: 28px; margin-bottom: 8px; display: block;"></i>
          Seluruh file di folder Google Drive <strong>Surat Masuk 2026</strong> sudah tercatat di Spreadsheet &amp; Website!
        </td>
      </tr>
    `;
    return;
  }

  let html = "";
  items.forEach(entry => {
    const pengirimOptions = PENGIRIM_MASUK_OPTIONS.map(opt => {
      const sel = (entry.dari === opt) ? "selected" : "";
      return `<option value="${escapeHtml(opt)}" ${sel}>${escapeHtml(opt)}</option>`;
    }).join("");

    let statusBadge = `<span class="badge" style="background:#ecfdf5; color:#059669; font-size:11px;">Siap Impor</span>`;
    if (entry.isScanningPdf) {
      statusBadge = `<span class="badge" style="background:#eff6ff; color:#2563eb; font-size:11px;"><i class="fa-solid fa-spinner fa-spin"></i> Scan PDF</span>`;
    } else if (entry.status === "saving") {
      statusBadge = `<span class="badge" style="background:#eff6ff; color:#2563eb; font-size:11px;"><i class="fa-solid fa-spinner fa-spin"></i> Simpan...</span>`;
    } else if (entry.status === "success") {
      statusBadge = `<span class="badge" style="background:#dcfce7; color:#166534; font-size:11px;"><i class="fa-solid fa-circle-check"></i> Tersimpan</span>`;
    } else if (entry.status === "linked") {
      statusBadge = `<span class="badge" style="background:#f1f5f9; color:#475569; font-size:11px;">Sudah Ada</span>`;
    } else if (entry.status === "error") {
      statusBadge = `<span class="badge" style="background:#fee2e2; color:#dc2626; font-size:11px;">Gagal</span>` +
        (entry.errorMsg ? `<div style="font-size:10px; color:#dc2626; margin-top:2px;">${escapeHtml(entry.errorMsg)}</div>` : "");
    }

    html += `
      <tr>
        <td style="text-align: center;">
          <input type="checkbox" ${entry.selected ? "checked" : ""} ${entry.status === "success" ? "disabled" : ""} onchange="updateImportDriveField('${entry.id}', 'selected', this.checked)">
        </td>
        <td style="text-align: center;">
          <input type="number" class="batch-table-input stat-mono font-bold" style="width: 60px; text-align: center;" value="${escapeHtml(entry.noUrut || '')}" onchange="updateImportDriveField('${entry.id}', 'noUrut', this.value)">
          ${entry.slotNote ? `<div style="font-size:10px; color:#64748b; margin-top:2px; line-height:1.1;">${escapeHtml(entry.slotNote)}</div>` : ""}
        </td>
        <td>
          <input type="text" class="batch-table-input font-bold" value="${escapeHtml(entry.noAgenda || '')}" placeholder="No. Surat / Agenda..." onchange="updateImportDriveField('${entry.id}', 'noAgenda', this.value)" style="${entry.noAgenda ? 'color:#065f46; background:#f0fdf4; border-color:#86efac;' : 'border-color:#f59e0b; background:#fffbeb;'}">
          <button type="button" class="btn btn-xs btn-outline" style="margin-top:4px; font-size:10px; padding:1px 6px; color:#2563eb;" onclick="previewImportDrivePdf('${entry.id}')">
            <i class="fa-solid fa-eye"></i> Cek PDF
          </button>
        </td>
        <td>
          <textarea class="batch-table-input" rows="2" onchange="updateImportDriveField('${entry.id}', 'perihal', this.value)" style="min-height:46px; resize:vertical;">${escapeHtml(entry.perihal || '')}</textarea>
          <div style="margin-top:3px; display:flex; align-items:center; gap:6px; font-size:10.5px;">
            <a href="${escapeHtml(entry.driveUrl)}" target="_blank" rel="noopener noreferrer" style="color:#059669; font-weight:600; text-decoration:none;">
              <i class="fa-brands fa-google-drive"></i> Link Drive Tersedia
            </a>
            <span style="color:#94a3b8;">(${formatFileSize(entry.sizeBytes || 0)})</span>
          </div>
        </td>
        <td>
          <select class="batch-table-input font-bold" onchange="updateImportDriveField('${entry.id}', 'dari', this.value)">
            ${pengirimOptions}
          </select>
        </td>
        <td>
          <input type="date" class="batch-table-input" value="${escapeHtml(entry.tglSurat || '')}" onchange="updateImportDriveField('${entry.id}', 'tglSurat', this.value)">
        </td>
        <td>
          <input type="date" class="batch-table-input" value="${escapeHtml(entry.tglTerima || '')}" onchange="updateImportDriveField('${entry.id}', 'tglTerima', this.value)">
        </td>
        <td>
          <input type="text" class="batch-table-input" value="${escapeHtml(entry.keterangan || '')}" placeholder="Keterangan..." onchange="updateImportDriveField('${entry.id}', 'keterangan', this.value)">
        </td>
        <td style="text-align: center;">${statusBadge}</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

async function executeImportDriveMasuk() {
  const itemsToImport = (state.importDriveItems || []).filter(it => it.selected && it.status !== "success");
  if (itemsToImport.length === 0) {
    showToast("Pilih minimal satu file Drive untuk dicatat ke Spreadsheet & Website!", "warning");
    return;
  }

  const btnSubmit = document.getElementById("btnSubmitImportDriveMasuk");
  const origHtml = btnSubmit ? btnSubmit.innerHTML : "";
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan (${itemsToImport.length})...`;
  }

  itemsToImport.forEach(it => { it.status = "saving"; it.errorMsg = ""; });
  renderImportDriveMasukList();

  const payloadItems = itemsToImport.map(it => ({
    id: it.id,
    no_urut: String(it.noUrut || "").trim(),
    no_agenda: (it.noAgenda && it.noAgenda.trim()) ? it.noAgenda.trim() : "-",
    tanggal_surat: formatDateIndo(it.tglSurat),
    tanggal_diterima: formatDateIndo(it.tglTerima),
    perihal: it.perihal || it.fileName,
    dari: it.dari || "LAIN-LAIN",
    kepada: "SMA YWKA",
    kode_klasifikasi: "",
    keterangan: it.keterangan || "",
    existing_drive_url: it.driveUrl,
    drive_url: it.driveUrl,
    allow_overwrite: Boolean(it.allowOverwrite)
  }));

  const res = await postToAppsScript({
    action: "import_drive_masuk_batch",
    items: payloadItems
  });

  let successCount = 0;
  let failCount = 0;

  if (res && res.success) {
    const resList = Array.isArray(res.data?.results) ? res.data.results : [];
    const byId = new Map(resList.map(r => [r.id, r]));
    itemsToImport.forEach(it => {
      const r = byId.get(it.id);
      if (!r || r.success) {
        it.status = "success";
        it.selected = false;
        if (r && r.no_urut) it.noUrut = String(r.no_urut);
        successCount++;
      } else {
        it.status = "error";
        it.errorMsg = r.error || "Gagal disimpan";
        failCount++;
      }
    });
  } else {
    itemsToImport.forEach(it => {
      it.status = "error";
      it.errorMsg = res?.message || "Gagal menghubungi Apps Script";
    });
    failCount = itemsToImport.length;
  }

  renderImportDriveMasukList();

  if (btnSubmit) {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = origHtml;
  }

  if (successCount > 0) {
    localStorage.removeItem(getCacheKey("masuk"));
    await loadDataFromSpreadsheet().catch(err => console.warn("Sync setelah impor Drive:", err));
    filterSuratMasukData();
    updateDashboardUI();
    showToast(`✅ Berhasil menampilkan & mencatat ${successCount} surat masuk dari Google Drive ke Spreadsheet & Website!`, "success");
  }
  if (failCount > 0) {
    showToast(`⚠️ ${failCount} item gagal disimpan: ${res?.message || "Periksa baris berwarna merah."}`, "error");
  }
}
window.executeImportDriveMasuk = executeImportDriveMasuk;

/**
 * =========================================================================
 * BATCH EDIT SURAT KELUAR (UPDATE MASSAL KODE KLASIFIKASI, TANGGAL, DLL)
 * =========================================================================
 */

/**
 * Buka modal edit batch surat keluar
 */
function openBatchEditModalKeluar(targetIds = null) {
  let idsToUse = [];
  if (targetIds && targetIds.length > 0) {
    idsToUse = targetIds;
  } else if (state.selectedKeluarIds && state.selectedKeluarIds.size > 0) {
    idsToUse = Array.from(state.selectedKeluarIds);
  } else {
    // Jika belum ada yang diceklis sama sekali, berikan opsi untuk memilih yang tampil di halaman ini
    const currentSlice = getCurrentKeluarSlice();
    if (currentSlice.length === 0) {
      showToast("Tidak ada data surat keluar yang dapat diedit!", "warning");
      return;
    }
    const confirmPick = confirm(`Anda belum menceklis surat keluar.\n\nApakah Anda ingin mengedit ${currentSlice.length} surat keluar di halaman yang sedang aktif ini?`);
    if (confirmPick) {
      currentSlice.forEach(item => state.selectedKeluarIds.add(item.id));
      renderSuratKeluarTable();
      updateBatchKeluarBar();
      idsToUse = currentSlice.map(i => i.id);
    } else {
      showToast("Silakan centang satu atau lebih kotak ceklis surat keluar terlebih dahulu.", "info");
      return;
    }
  }

  // Kumpulkan objek surat
  const selectedItems = state.suratKeluar.filter(s => idsToUse.includes(s.id));
  if (selectedItems.length === 0) {
    showToast("Surat yang dipilih tidak ditemukan dalam data!", "error");
    return;
  }

  // Urutkan berdasarkan no agenda
  selectedItems.sort((a, b) => {
    const nA = parseInt(a.noAgenda || a.noUrut || 0, 10);
    const nB = parseInt(b.noAgenda || b.noUrut || 0, 10);
    if (!isNaN(nA) && !isNaN(nB)) return nA - nB;
    return String(a.noAgenda).localeCompare(String(b.noAgenda));
  });

  state.batchEditKeluarItems = selectedItems;

  // Reset form ke kondisi awal (keep)
  const selKode = document.getElementById("batchEditKodeKlasifikasi");
  const customKode = document.getElementById("batchEditCustomKode");
  if (selKode) selKode.value = "keep";
  if (customKode) {
    customKode.value = "";
    customKode.style.display = "none";
  }

  const selTglMode = document.getElementById("batchEditTanggalMode");
  const inputTgl = document.getElementById("batchEditTanggalInput");
  if (selTglMode) selTglMode.value = "keep";
  if (inputTgl) {
    inputTgl.value = "";
    inputTgl.style.display = "none";
  }

  const selDari = document.getElementById("batchEditDari");
  const inputDariCustom = document.getElementById("batchEditDariCustom");
  if (selDari) selDari.value = "keep";
  if (inputDariCustom) {
    inputDariCustom.value = "";
    inputDariCustom.style.display = "none";
  }

  const selPetugasMode = document.getElementById("batchEditPetugasMode");
  const inputPetugas = document.getElementById("batchEditPetugasInput");
  if (selPetugasMode) selPetugasMode.value = "keep";
  if (inputPetugas) {
    inputPetugas.value = "";
    inputPetugas.style.display = "none";
  }

  const selKetMode = document.getElementById("batchEditKetMode");
  const inputKet = document.getElementById("batchEditKetInput");
  if (selKetMode) selKetMode.value = "keep";
  if (inputKet) {
    inputKet.value = "";
    inputKet.style.display = "none";
  }

  const selLampiranMode = document.getElementById("batchEditLampiranMode");
  if (selLampiranMode) selLampiranMode.value = "keep";

  // Sembunyikan progress box
  const progressBox = document.getElementById("batchEditProgressBox");
  if (progressBox) progressBox.style.display = "none";

  const btnSubmit = document.getElementById("btnSubmitBatchEditKeluar");
  if (btnSubmit) {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = `<i class="fa-solid fa-check-double"></i> Simpan Perubahan Batch (<span id="batchEditApplyCount">${state.batchEditKeluarItems.length}</span>)`;
  }

  // Update counter modal & render preview
  const editCount = document.getElementById("batchEditKeluarCount");
  if (editCount) editCount.textContent = state.batchEditKeluarItems.length;

  renderBatchEditPreview();

  const modal = document.getElementById("modalBatchEditKeluar");
  if (modal) modal.classList.add("show");
}

/**
 * Render tabel pratinjau perubahan batch surat keluar
 */
function renderBatchEditPreview() {
  const tbody = document.getElementById("tbodyBatchEditKeluarItems");
  const stats = document.getElementById("batchEditPreviewStats");
  const applyCount = document.getElementById("batchEditApplyCount");
  const editCount = document.getElementById("batchEditKeluarCount");

  const total = state.batchEditKeluarItems ? state.batchEditKeluarItems.length : 0;
  if (stats) stats.textContent = `${total} surat dipilih`;
  if (applyCount) applyCount.textContent = total;
  if (editCount) editCount.textContent = total;

  if (!tbody) return;

  if (total === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: #94a3b8; padding: 24px;">Tidak ada surat yang dipilih.</td></tr>`;
    return;
  }

  // Baca konfigurasi nilai baru yang dipilih
  const selKode = document.getElementById("batchEditKodeKlasifikasi")?.value || "keep";
  const customKode = document.getElementById("batchEditCustomKode")?.value.trim() || "";
  let newKode = null;
  if (selKode === "custom") {
    newKode = customKode || null;
  } else if (selKode !== "keep") {
    newKode = selKode;
  }

  const selTglMode = document.getElementById("batchEditTanggalMode")?.value || "keep";
  const inputTglVal = document.getElementById("batchEditTanggalInput")?.value || "";
  let newTglIndo = null;
  let newRomanMonth = null;
  let newTahun = null;
  if (selTglMode === "change" && inputTglVal) {
    newTglIndo = formatDateIndo(inputTglVal);
    const parts = inputTglVal.split("-");
    if (parts.length === 3) {
      newTahun = parts[0];
      const mIdx = parseInt(parts[1], 10) - 1;
      if (mIdx >= 0 && mIdx < 12) newRomanMonth = ROMAN_MONTHS[mIdx];
    }
  }

  const selLampiranMode = document.getElementById("batchEditLampiranMode")?.value || "keep";
  const isClearingDrive = (selLampiranMode === "clear_drive");

  tbody.innerHTML = state.batchEditKeluarItems.map(item => {
    const oldKode = item.kodeKlasifikasi || "421.3";
    const targetKode = newKode || oldKode;
    const isKodeChanged = Boolean(newKode && newKode !== oldKode);

    const oldTgl = item.tanggal || "-";
    const targetTgl = newTglIndo || oldTgl;
    const isTglChanged = Boolean(newTglIndo && newTglIndo !== oldTgl);

    const targetRoman = newRomanMonth || item.bulanRomawi || "X";
    const targetThn = newTahun || item.tahun || "2026";
    const targetNomor = `${targetKode}/${item.noAgenda}/SMA YWKA/TU/${targetRoman}/${targetThn}`.replace(/\/{2,}/g, "/");
    const isNomorChanged = targetNomor !== item.nomorLengkap;

    const kodeHtml = isKodeChanged
      ? `<div class="badge-diff-wrapper">
           <span class="badge-diff-old">${escapeHtml(oldKode)}</span>
           <i class="fa-solid fa-arrow-right badge-diff-arrow"></i>
           <span class="badge-diff-new">${escapeHtml(targetKode)}</span>
         </div>`
      : `<span class="badge-diff-unchanged">${escapeHtml(oldKode)}</span>`;

    const nomorHtml = isNomorChanged
      ? `<div class="nomor-preview-box highlight">${escapeHtml(targetNomor)}</div>`
      : `<div class="nomor-preview-box">${escapeHtml(item.nomorLengkap || targetNomor)}</div>`;

    const tglHtml = isTglChanged
      ? `<div class="badge-diff-wrapper">
           <span class="badge-diff-old" style="font-size: 11px;">${escapeHtml(oldTgl)}</span>
           <span class="badge-diff-new" style="font-size: 11px;">${escapeHtml(targetTgl)}</span>
         </div>`
      : `<span style="font-size: 12px; color: #475569;">${escapeHtml(oldTgl)}</span>`;

    const hasDriveFile = Boolean(item.driveUrl || (item.lampiran && item.lampiran.startsWith("http")));
    let driveHtml = "";
    if (hasDriveFile) {
      if (isClearingDrive) {
        driveHtml = `<div class="badge-diff-wrapper">
          <span class="badge-diff-old" style="font-size: 11px; color: #0284c7;"><i class="fa-brands fa-google-drive"></i> Ada Berkas</span>
          <i class="fa-solid fa-arrow-right badge-diff-arrow"></i>
          <span class="badge-diff-new" style="background: #fee2e2; color: #dc2626; border-color: #fca5a5; font-size: 11px;"><i class="fa-solid fa-trash-can"></i> Dihapus</span>
        </div>`;
      } else {
        driveHtml = `<span class="badge badge-success" style="font-size: 11px; padding: 2px 6px; background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0;"><i class="fa-brands fa-google-drive"></i> Ada Berkas</span>`;
      }
    } else {
      driveHtml = `<span style="font-size: 11.5px; color: #94a3b8; font-style: italic;"><i class="fa-solid fa-file-circle-xmark"></i> Kosong</span>`;
    }

    return `
      <tr>
        <td style="text-align: center;">
          <span class="stat-mono" style="font-weight: 700; color: #2563eb; font-size: 13px;">${escapeHtml(item.noAgenda || item.noUrut || "-")}</span>
        </td>
        <td>${kodeHtml}</td>
        <td>${nomorHtml}</td>
        <td>${tglHtml}</td>
        <td>
          <div style="font-size: 12.5px; color: #1e293b; max-width: 320px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(item.perihal || '')}">
            ${escapeHtml(item.perihal || '-')}
          </div>
          ${item.kepada ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;"><i class="fa-solid fa-paper-plane"></i> ${escapeHtml(item.kepada)}</div>` : ''}
        </td>
        <td style="text-align: center;">${driveHtml}</td>
        <td style="text-align: center;">
          <button type="button" class="btn-batch-remove-file" title="Keluarkan surat ini dari batch edit" onclick="removeBatchEditItem('${item.id}')">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

/**
 * Hapus suatu surat dari daftar batch edit
 */
function removeBatchEditItem(itemId) {
  state.batchEditKeluarItems = state.batchEditKeluarItems.filter(s => s.id !== itemId);
  state.selectedKeluarIds.delete(itemId);
  renderBatchEditPreview();
  renderSuratKeluarTable();
  updateBatchKeluarBar();

  if (state.batchEditKeluarItems.length === 0) {
    const modal = document.getElementById("modalBatchEditKeluar");
    if (modal) modal.classList.remove("show");
    showToast("Semua surat telah dikeluarkan dari batch edit.", "info");
  }
}

/**
 * Eksekusi Simpan Perubahan Batch Surat Keluar ke Spreadsheet & Cache Lokal
 */
async function executeBatchEditKeluar() {
  if (!state.appsScriptUrl) {
    showToast("URL Google Apps Script belum disetel! Harap simpan URL Web App di tab Pengaturan.", "warning");
    return;
  }

  const items = state.batchEditKeluarItems;
  if (!items || items.length === 0) {
    showToast("Tidak ada surat yang dipilih untuk diedit!", "warning");
    return;
  }

  // 1. Ambil opsi perubahan dari form
  const selKode = document.getElementById("batchEditKodeKlasifikasi")?.value || "keep";
  const customKode = document.getElementById("batchEditCustomKode")?.value.trim() || "";
  let newKode = null;
  if (selKode === "custom") {
    newKode = customKode || null;
  } else if (selKode !== "keep") {
    newKode = selKode;
  }

  const selTglMode = document.getElementById("batchEditTanggalMode")?.value || "keep";
  const inputTglVal = document.getElementById("batchEditTanggalInput")?.value || "";
  let newTglIndo = null;
  let newRomanMonth = null;
  let newTahun = null;
  if (selTglMode === "change" && inputTglVal) {
    newTglIndo = formatDateIndo(inputTglVal);
    const parts = inputTglVal.split("-");
    if (parts.length === 3) {
      newTahun = parts[0];
      const mIdx = parseInt(parts[1], 10) - 1;
      if (mIdx >= 0 && mIdx < 12) newRomanMonth = ROMAN_MONTHS[mIdx];
    }
  }

  const selDari = document.getElementById("batchEditDari")?.value || "keep";
  const customDari = document.getElementById("batchEditDariCustom")?.value.trim() || "";
  let newDari = null;
  if (selDari === "custom") {
    newDari = customDari || null;
  } else if (selDari !== "keep") {
    newDari = selDari;
  }

  const selPetugasMode = document.getElementById("batchEditPetugasMode")?.value || "keep";
  const inputPetugasVal = document.getElementById("batchEditPetugasInput")?.value.trim() || "";
  let newPetugas = null;
  if (selPetugasMode === "change") {
    newPetugas = inputPetugasVal;
  }

  const selKetMode = document.getElementById("batchEditKetMode")?.value || "keep";
  const inputKetVal = document.getElementById("batchEditKetInput")?.value.trim() || "";
  let newKet = null;
  if (selKetMode === "change") {
    newKet = inputKetVal;
  } else if (selKetMode === "clear") {
    newKet = "";
  }

  const selLampiranMode = document.getElementById("batchEditLampiranMode")?.value || "keep";
  const isClearingDrive = (selLampiranMode === "clear_drive");

  // Validasi: Apakah ada kolom yang diubah?
  if (!newKode && !newTglIndo && !newDari && newPetugas === null && newKet === null && !isClearingDrive) {
    showToast("⚠️ Anda belum memilih perubahan apapun! Tentukan setidaknya satu kolom yang ingin diubah (misalnya Kode Klasifikasi atau Berkas Drive).", "warning");
    return;
  }

  const confirmSubmit = confirm(
    `Anda akan memperbarui ${items.length} Surat Keluar terpilih sekaligus:\n` +
    (newKode ? `• Kode Klasifikasi Baru: ${newKode}\n` : '') +
    (newTglIndo ? `• Tanggal Surat Baru: ${newTglIndo}\n` : '') +
    (newDari ? `• Dari: ${newDari}\n` : '') +
    (newPetugas !== null ? `• Petugas: ${newPetugas || '(kosong)'}\n` : '') +
    (newKet !== null ? `• Keterangan: ${newKet || '(kosong)'}\n` : '') +
    (isClearingDrive ? `• Berkas Google Drive: HAPUS & KOSONGKAN TAUTAN DRIVE (Skema Bersih)\n` : '') +
    `\nLanjutkan pembaruan ke Spreadsheet?`
  );
  if (!confirmSubmit) return;

  const btnSubmit = document.getElementById("btnSubmitBatchEditKeluar");
  const btnCancel = document.getElementById("btnCancelBatchEditKeluar");
  const progressBox = document.getElementById("batchEditProgressBox");
  const progressBar = document.getElementById("batchEditProgressBar");
  const progressPercent = document.getElementById("batchEditProgressPercentage");
  const progressStatus = document.getElementById("batchEditProgressStatusText");
  const progressDetail = document.getElementById("batchEditProgressCurrentDetail");

  if (btnSubmit) btnSubmit.disabled = true;
  if (btnCancel) btnCancel.disabled = true;
  if (progressBox) progressBox.style.display = "block";

  // Siapkan payload batch updates
  const updates = items.map(item => {
    const upd = {
      no_agenda: item.noAgenda,
      old_no_agenda: item.noAgenda,
      perihal: item.perihal || ""
    };
    if (newKode) upd.kode_klasifikasi = newKode;
    if (newTglIndo) {
      upd.tanggal_surat = newTglIndo;
      upd.bulan_romawi = newRomanMonth || item.bulanRomawi || "X";
      upd.tahun = newTahun || item.tahun || "2026";
    }
    if (newDari) upd.dari = newDari;
    if (newPetugas !== null) upd.petugas = newPetugas;
    if (newKet !== null) upd.keterangan = newKet;
    if (isClearingDrive) {
      upd.clear_drive_files = true;
      upd.old_drive_url = item.driveUrl || (item.lampiran && item.lampiran.startsWith("http") ? item.lampiran : "");
    }
    return upd;
  });

  let isBatchActionSuccess = false;
  let updatedCount = 0;

  // 1. Coba eksekusi batch lewat action "batch_edit_surat_keluar"
  if (progressBar) progressBar.style.width = "40%";
  if (progressPercent) progressPercent.textContent = "40%";
  if (progressStatus) progressStatus.innerHTML = `<i class="fa-solid fa-spinner fa-spin" style="color: #d97706;"></i> Mengirim pembaruan massal ke Google Apps Script...`;
  if (progressDetail) progressDetail.textContent = `Menyimpan ${updates.length} data surat ke Spreadsheet...`;

  try {
    const res = await fetch(state.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        action: "batch_edit_surat_keluar",
        year: state.activeYear || "2026",
        updates: updates
      })
    });
    const resJson = await res.json();
    if (resJson && resJson.status === "success") {
      isBatchActionSuccess = true;
      updatedCount = resJson.updated_count || updates.length;
    }
  } catch (err) {
    console.warn("Gagal mengeksekusi batch_edit_surat_keluar, mencoba fallback sequential:", err);
  }

  // 2. Fallback sequential jika Google Apps Script yang terpasang belum v3.2
  if (!isBatchActionSuccess) {
    if (progressStatus) progressStatus.innerHTML = `<i class="fa-solid fa-spinner fa-spin" style="color: #d97706;"></i> Memproses pembaruan surat satu per satu (mode fallback)...`;
    for (let i = 0; i < updates.length; i++) {
      const u = updates[i];
      const percent = Math.round(((i + 1) / updates.length) * 100);
      if (progressBar) progressBar.style.width = `${percent}%`;
      if (progressPercent) progressPercent.textContent = `${percent}%`;
      if (progressDetail) progressDetail.textContent = `Memperbarui No. Agenda ${u.no_agenda} (${i + 1} dari ${updates.length})...`;

      const singlePayload = {
        action: "edit_surat_keluar",
        year: state.activeYear || "2026",
        old_no_agenda: u.no_agenda,
        no_agenda: u.no_agenda,
        perihal: u.perihal,
        kode_klasifikasi: u.kode_klasifikasi || undefined,
        tanggal_surat: u.tanggal_surat || undefined,
        bulan_romawi: u.bulan_romawi || undefined,
        tahun: u.tahun || undefined,
        dari: u.dari || undefined,
        petugas: u.petugas !== undefined ? u.petugas : undefined,
        keterangan: u.keterangan !== undefined ? u.keterangan : undefined,
        clear_drive_files: u.clear_drive_files || undefined,
        old_drive_url: u.old_drive_url || undefined
      };

      try {
        const res = await fetch(state.appsScriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: JSON.stringify(singlePayload)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const resJson = await res.json();
        if (resJson && resJson.status === "success") {
          updatedCount++;
        } else {
          console.warn(`Gagal memperbarui agenda ${u.no_agenda}:`, resJson?.message);
        }
      } catch (e) {
        console.warn(`Gagal memperbarui agenda ${u.no_agenda}:`, e);
      }
    }
  }

  // 3. Tuntaskan progress bar
  if (progressBar) progressBar.style.width = "100%";
  if (progressPercent) progressPercent.textContent = "100%";
  if (progressStatus) progressStatus.innerHTML = `<i class="fa-solid fa-circle-check" style="color: #059669;"></i> Pembaruan batch selesai!`;
  if (progressDetail) progressDetail.textContent = `${updatedCount} Surat Keluar berhasil diperbarui di Spreadsheet!`;

  // 4. Update data lokal di state.suratKeluar
  items.forEach(target => {
    const realItem = state.suratKeluar.find(k => k.id === target.id || k.noAgenda === target.noAgenda);
    if (realItem) {
      if (newKode) {
        realItem.kodeKlasifikasi = newKode;
      }
      if (newTglIndo) {
        realItem.tanggal = newTglIndo;
        if (newRomanMonth) realItem.bulanRomawi = newRomanMonth;
        if (newTahun) realItem.tahun = newTahun;
      }
      if (newDari) realItem.dari = newDari;
      if (newPetugas !== null) realItem.petugas = newPetugas;
      if (newKet !== null) realItem.keterangan = newKet;
      if (isClearingDrive) {
        realItem.driveUrl = "";
        realItem.lampiran = "Surat Keluar";
        realItem.status = false;
      }

      // Rekalkulasi nomorLengkap
      const kCode = realItem.kodeKlasifikasi || "421.3";
      const bRom = realItem.bulanRomawi || "I";
      const thn = realItem.tahun || (state.activeYear || "2026");
      realItem.nomorLengkap = `${kCode}/${realItem.noAgenda}/SMA YWKA/TU/${bRom}/${thn}`.replace(/\/{2,}/g, "/");

      // Sinkronkan ke unsynced jika ada
      const unsyncedKeluarKey = getUnsyncedKey("keluar");
      const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
      const unIdx = unsyncedList.findIndex(x => x.id === target.id || x.noAgenda === target.noAgenda);
      if (unIdx !== -1 && isClearingDrive) {
        unsyncedList[unIdx].driveUrl = "";
        unsyncedList[unIdx].lampiran = "Surat Keluar";
        unsyncedList[unIdx].status = false;
        localStorage.setItem(unsyncedKeluarKey, JSON.stringify(unsyncedList));
      }
    }
  });

  // Simpan ke cache lokal
  safeLocalStorageSet(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));

  // Perbarui UI
  filterSuratKeluarData();
  updateDashboardUI();
  updateBatchKeluarBar();

  if (btnSubmit) btnSubmit.disabled = false;
  if (btnCancel) btnCancel.disabled = false;

  showToast(`✅ Berhasil memperbarui ${updatedCount} surat keluar sekaligus di Spreadsheet & Sistem!`, "success");

  // Tutup modal setelah delay singkat agar pengguna melihat status 100%
  setTimeout(() => {
    const modal = document.getElementById("modalBatchEditKeluar");
    if (modal) modal.classList.remove("show");
  }, 900);
}

/**
 * =========================================================================
 * SINKRONISASI BERKAS GOOGLE DRIVE KE SPREADSHEET
 * =========================================================================
 * Memindai berkas di folder Drive Surat Keluar 2026 & Surat Masuk 2026,
 * mencocokkan nomor agenda, mencentang Kolom B dan memasang Link Drive di Spreadsheet.
 * Mengubah status tombol dari "Upload Drive" menjadi "Berkas Drive".
 */
async function handleSyncDriveToSpreadsheet(triggerBtn = null) {
  if (!state.appsScriptUrl) {
    showToast("URL Google Apps Script belum disetel! Harap simpan URL Web App di tab Pengaturan.", "warning");
    return;
  }

  const yrSync = state.activeYear || "2026";
  const confirmRun = confirm(
    `Apakah Anda ingin memindai folder Google Drive Surat Keluar ${yrSync} & Surat Masuk ${yrSync}?\n\n` +
    "Sistem akan:\n" +
    "1. Mendeteksi seluruh file PDF/Scan yang sudah ada di folder Drive\n" +
    "2. Mencocokkan nomor agenda file dengan baris di Spreadsheet\n" +
    "3. Mencentang Kolom B dan memasang Link Berkas di Kolom N\n" +
    "4. Mengubah status tombol di website menjadi 'Berkas Drive'!\n\n" +
    "Lanjutkan sinkronisasi?"
  );
  if (!confirmRun) return;

  let origHtml = "";
  if (triggerBtn) {
    origHtml = triggerBtn.innerHTML;
    triggerBtn.disabled = true;
    triggerBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate fa-spin"></i> Menyinkronkan Drive...`;
  }

  showToast("🔍 Memindai folder Google Drive & mencocokkan ke Spreadsheet...", "info");

  try {
    const res = await fetch(state.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "sync_drive_files_to_sheet", year: yrSync })
    });
    const resJson = await res.json();

    if (resJson && resJson.status === "success") {
      // 1. Bersihkan cache lokal agar data fresh diambil dari Sheets
      localStorage.removeItem(getCacheKey("keluar", yrSync));
      localStorage.removeItem(getCacheKey("masuk", yrSync));

      // 2. Jika Apps Script mengembalikan daftar agenda yang cocok, update state lokal langsung
      if (resJson.matchedAgendas && resJson.matchedAgendas.length > 0) {
        const matchedSet = new Set(resJson.matchedAgendas.map(a => String(a).trim()));
        state.suratKeluar.forEach(k => {
          if (matchedSet.has(String(k.noAgenda).trim()) || matchedSet.has(String(k.noUrut).trim())) {
            k.status = true;
            if (!k.driveUrl || !k.driveUrl.includes("http")) {
              k.driveUrl = state.driveKeluarUrl || "https://drive.google.com/drive/folders/15sHeKCXOjXDAFfHJtzKKZYA9OpYQb3R5";
              k.lampiran = k.driveUrl;
            }
          }
        });
      }

      // 3. Muat ulang data live dari Google Sheets
      await loadDataFromSpreadsheet();

      // 4. Render ulang tabel & dashboard
      filterSuratKeluarData();
      filterSuratMasukData();
      updateDashboardUI();

      const msg = resJson.message || `Berhasil menyinkronkan berkas dari Google Drive ke Spreadsheet!`;
      showToast(`✅ ${msg}`, "success");
      alert(`✅ Sinkronisasi Google Drive Selesai!\n\n${msg}\n\nStatus tombol di tabel kini telah diperbarui menjadi "Berkas Drive".`);
    } else {
      showToast(`Gagal sinkronisasi Drive: ${resJson?.message || "Terjadi kesalahan"}`, "danger");
    }
  } catch (err) {
    console.error("Gagal sinkron drive ke sheet:", err);
    showToast("Terjadi kendala saat menghubungi Google Apps Script: " + err.message, "danger");
  } finally {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.innerHTML = origHtml;
    }
  }
}

/**
 * Buka modal konfirmasi hapus data surat keluar
 */
function openDeleteModalKeluar(id) {
  const item = state.suratKeluar.find(s => s.id === id);
  if (!item) {
    showToast("Data surat tidak ditemukan!", "error");
    return;
  }

  const modal = document.getElementById("modalConfirmDelete");
  const targetIdInput = document.getElementById("deleteModalTargetId");
  const targetAgendaInput = document.getElementById("deleteModalTargetAgenda");
  const targetRowIndexInput = document.getElementById("deleteModalTargetRowIndex");
  const targetUrutInput = document.getElementById("deleteModalTargetUrut");
  const targetTypeInput = document.getElementById("deleteModalTargetType");
  const title = document.getElementById("deleteModalTitle");
  const prompt = document.getElementById("deleteModalPromptText");
  const note = document.getElementById("deleteModalNote");
  const agendaText = document.getElementById("deleteModalAgenda");
  const nomorText = document.getElementById("deleteModalNomor");
  const perihalText = document.getElementById("deleteModalPerihal");

  if (targetTypeInput) targetTypeInput.value = "keluar";
  if (title) title.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color: #e11d48;"></i> Konfirmasi Hapus Surat Keluar`;
  if (prompt) prompt.textContent = "Apakah Anda yakin ingin menghapus data surat keluar ini?";
  if (note) note.innerHTML = `<i class="fa-solid fa-circle-info"></i> Baris di Spreadsheet akan di-reset (uncheck kotak & kosongkan perihal), dan data lokal browser akan dibersihkan.`;
  if (targetIdInput) targetIdInput.value = item.id;
  const noAgendaVal = item.noAgenda || item.noUrut || "";
  if (targetAgendaInput) targetAgendaInput.value = noAgendaVal;
  if (targetRowIndexInput) {
    targetRowIndexInput.value = item.rowIndex || (item.id && item.id.startsWith("K-") ? item.id.replace("K-", "") : "");
    targetRowIndexInput.dataset.duplicateRowIndices = JSON.stringify(item.duplicateRowIndices || []);
  }
  if (targetUrutInput) targetUrutInput.value = item.noUrut || "";
  if (agendaText) agendaText.textContent = noAgendaVal ? `Agenda #${noAgendaVal}` : "-";
  if (nomorText) nomorText.textContent = item.nomorLengkap || "-";
  if (perihalText) perihalText.textContent = item.perihal || "-";

  if (modal) modal.classList.add("show");
}

/**
 * Buka modal konfirmasi hapus data surat masuk
 */
function openDeleteModalMasuk(id) {
  const item = state.suratMasuk.find(m => m.id === id);
  if (!item) {
    showToast("Data surat masuk tidak ditemukan!", "error");
    return;
  }

  const modal = document.getElementById("modalConfirmDelete");
  const targetIdInput = document.getElementById("deleteModalTargetId");
  const targetAgendaInput = document.getElementById("deleteModalTargetAgenda");
  const targetRowIndexInput = document.getElementById("deleteModalTargetRowIndex");
  const targetUrutInput = document.getElementById("deleteModalTargetUrut");
  const targetTypeInput = document.getElementById("deleteModalTargetType");
  const title = document.getElementById("deleteModalTitle");
  const prompt = document.getElementById("deleteModalPromptText");
  const note = document.getElementById("deleteModalNote");
  const agendaText = document.getElementById("deleteModalAgenda");
  const nomorText = document.getElementById("deleteModalNomor");
  const perihalText = document.getElementById("deleteModalPerihal");

  if (targetTypeInput) targetTypeInput.value = "masuk";
  if (title) title.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color: #e11d48;"></i> Konfirmasi Hapus Surat Masuk`;
  if (prompt) prompt.textContent = "Apakah Anda yakin ingin menghapus data surat masuk ini?";
  if (note) note.innerHTML = `<i class="fa-solid fa-circle-info"></i> Isi data pada Sheet SURAT MASUK 2026 (sesuai No. Agenda / No. Urut) akan dikosongkan tanpa menggeser nomor urut tabel, dan file Google Drive sesuai link akan dipindahkan ke Sampah.`;
  if (targetIdInput) targetIdInput.value = item.id;
  if (targetAgendaInput) targetAgendaInput.value = item.noAgenda || "";
  if (targetRowIndexInput) {
    targetRowIndexInput.value = item.rowIndex || (item.id && item.id.startsWith("M-") ? item.id.replace("M-", "") : "");
    targetRowIndexInput.dataset.duplicateRowIndices = JSON.stringify(item.duplicateRowIndices || []);
    targetRowIndexInput.dataset.driveUrl = item.driveUrl || (hasDriveFileAttached(item) ? getDriveLinkHref(item, "masuk") : "");
  }
  if (targetUrutInput) targetUrutInput.value = item.noUrut || "";
  if (agendaText) agendaText.textContent = item.noUrut ? `Urut #${item.noUrut}` : "-";
  if (nomorText) nomorText.textContent = item.noAgenda || "-";
  if (perihalText) perihalText.textContent = `${item.perihal || "-"} (Pengirim: ${item.dari || "-"})`;

  if (modal) modal.classList.add("show");
}

/**
 * Eksekusi hapus data surat (Mendukung Surat Keluar & Surat Masuk dengan Pembersihan Duplikat Bersih)
 */
async function handleExecuteDeleteRow() {
  const targetId = document.getElementById("deleteModalTargetId")?.value;
  const targetAgenda = document.getElementById("deleteModalTargetAgenda")?.value;
  const targetRowIndexInput = document.getElementById("deleteModalTargetRowIndex");
  const targetRowIndex = targetRowIndexInput?.value;
  const targetUrut = document.getElementById("deleteModalTargetUrut")?.value;
  const targetType = document.getElementById("deleteModalTargetType")?.value || "keluar";
  const btnExec = document.getElementById("btnExecuteDeleteRow");
  const modal = document.getElementById("modalConfirmDelete");

  if (!targetId && !targetAgenda && !targetUrut) {
    showToast("Data target hapus tidak valid!", "error");
    return;
  }

  let dupIndices = [];
  try {
    dupIndices = JSON.parse(targetRowIndexInput?.dataset?.duplicateRowIndices || "[]");
  } catch (e) { }
  if (!dupIndices.length && targetRowIndex) {
    dupIndices = [parseInt(targetRowIndex, 10)];
  }

  const isMasuk = (targetType === "masuk");
  const matchedItem = isMasuk
    ? state.suratMasuk.find(m => m.id === targetId)
    : state.suratKeluar.find(s => s.id === targetId);
  const driveUrl = targetRowIndexInput?.dataset?.driveUrl ||
    (matchedItem ? (matchedItem.driveUrl || (hasDriveFileAttached(matchedItem) ? matchedItem.lampiran : "")) : "");

  const origBtnHtml = btnExec.innerHTML;
  btnExec.disabled = true;
  btnExec.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menghapus...`;

  try {
    if (state.appsScriptUrl) {
      const payloadData = {
        action: isMasuk ? "delete_surat_masuk" : "delete_surat_keluar",
        no_agenda: targetAgenda || "",
        no_urut: targetUrut || "",
        row_index: targetRowIndex ? parseInt(targetRowIndex, 10) : -1,
        row_indices: dupIndices,
        drive_url: driveUrl,
        delete_all_matching: !isMasuk,
        id: targetId
      };
      const res = await postToAppsScript(payloadData);
      if (!res || !res.success) {
        const msg = res?.message || "Gagal menghapus di Spreadsheet";
        showToast(`⚠️ Gagal menghapus di Spreadsheet: ${msg}`, "error");
        return;
      }
    }

    if (isMasuk) {
      // Hapus dari state berdasarkan targetId atau kecocokan tepat noUrut + noAgenda
      state.suratMasuk = state.suratMasuk.filter(m => {
        if (m.id === targetId) return false;
        if (targetAgenda && targetAgenda !== "-" && targetUrut && m.noAgenda === targetAgenda && String(m.noUrut) === String(targetUrut)) return false;
        return true;
      });
      if (state.selectedMasukIds && targetId) {
        state.selectedMasukIds.delete(targetId);
      }
      safeLocalStorageSet(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));

      const unsyncedMasukKey = getUnsyncedKey("masuk");
      const unsyncedList = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
      const updatedUnsynced = unsyncedList.filter(m => {
        if (m.id === targetId) return false;
        if (targetAgenda && targetAgenda !== "-" && targetUrut && m.noAgenda === targetAgenda && String(m.noUrut) === String(targetUrut)) return false;
        return true;
      });
      safeLocalStorageSet(unsyncedMasukKey, JSON.stringify(updatedUnsynced));

      filterSuratMasukData();
      updateDashboardUI();
      updateBatchMasukBar();

      if (modal) modal.classList.remove("show");
      showToast(`✅ Isi data surat masuk & berkas Google Drive terkait berhasil dihapus bersih!`, "success");
    } else {
      state.suratKeluar = state.suratKeluar.filter(s => {
        if (s.id === targetId) return false;
        if (targetAgenda && s.noAgenda === targetAgenda) return false;
        return true;
      });
      localStorage.setItem(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));

      const unsyncedKeluarKey = getUnsyncedKey("keluar");
      const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
      const updatedUnsynced = unsyncedList.filter(s => {
        if (s.id === targetId) return false;
        if (targetAgenda && s.noAgenda === targetAgenda) return false;
        return true;
      });
      localStorage.setItem(unsyncedKeluarKey, JSON.stringify(updatedUnsynced));

      calculateNextSequence();
      filterSuratKeluarData();
      updateDashboardUI();

      if (modal) modal.classList.remove("show");
      showToast(`✅ Data surat keluar agenda ${targetAgenda} berhasil dihapus!`, "success");
    }

    // Refresh data spreadsheet di latar belakang agar selalu selaras
    loadDataFromSpreadsheet().catch(err => console.warn("Sync update setelah hapus:", err));
  } catch (err) {
    console.error("Gagal menghapus surat:", err);
    showToast(`⚠️ Gagal menghapus data: ${err.message || err}`, "error");
  } finally {
    btnExec.disabled = false;
    btnExec.innerHTML = origBtnHtml;
  }
}

/**
 * Fungsi Pembersih Duplikat Spreadsheet (Trigger via Tombol Pengaturan atau Otomatis)
 */
async function cleanSpreadsheetDuplicates() {
  state.suratMasuk = deduplicateItems(state.suratMasuk, "masuk");
  state.suratKeluar = deduplicateItems(state.suratKeluar, "keluar");
  localStorage.setItem(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));
  localStorage.setItem(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));
  localStorage.removeItem(getUnsyncedKey("masuk"));
  filterSuratMasukData();
  filterSuratKeluarData();
  updateDashboardUI();

  if (!state.appsScriptUrl) {
    showToast("✅ Tampilan & cache lokal berhasil dibersihkan dari duplikat!", "success");
    return;
  }

  showToast("⏳ Sedang membersihkan baris ganda di Google Spreadsheet...", "info");
  try {
    const res = await fetch(state.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "clean_duplicates", year: state.activeYear || "2026" })
    });
    const resJson = await res.json();
    if (resJson && resJson.status === "success") {
      showToast(`✅ ${resJson.message}`, "success");
    } else {
      showToast(`✅ Tampilan telah dibersihkan`, "success");
    }
  } catch (err) {
    console.warn("Gagal request clean_duplicates ke Apps Script:", err);
    showToast("✅ Tampilan lokal bersih (Pastikan Apps Script terpasang)", "info");
  } finally {
    await loadDataFromSpreadsheet();
  }
}

/**
 * Otomatis memindahkan surat masuk di baris bawah (>= baris 302) kembali ke slot template yang benar (misal slot 215 di baris 214)
 * dan menghapus baris salah/liar di Spreadsheet
 */
async function relocateMisplacedSuratMasuk() {
  if (!state.appsScriptUrl) {
    showToast("Harap masukkan URL Web App Google Apps Script Anda terlebih dahulu di menu Pengaturan!", "warning");
    return;
  }

  showToast("⏳ Sedang memindahkan surat masuk di baris bawah ke slot yang benar...", "info");
  try {
    const res = await fetch(state.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "auto_fix_masuk", year: state.activeYear || "2026" })
    });
    const resJson = await res.json();
    if (resJson && resJson.status === "success") {
      showToast(`✅ ${resJson.message}`, "success");
    } else {
      showToast(`⚠️ ${resJson ? resJson.message : "Gagal memproses perbaikan baris"}`, "warning");
    }
  } catch (err) {
    console.warn("Gagal request auto_fix_masuk ke Apps Script:", err);
    showToast("⚠️ Gagal menghubungi Apps Script. Pastikan Anda sudah menyalin Kode v2.8 dan Deploy Web App.", "error");
  } finally {
    await loadDataFromSpreadsheet();
  }
}
window.relocateMisplacedSuratMasuk = relocateMisplacedSuratMasuk;

/**
 * Buka modal edit data surat keluar
 */
function openEditModalKeluar(id) {
  const item = state.suratKeluar.find(s => s.id === id);
  if (!item) {
    showToast("Data surat keluar tidak ditemukan!", "error");
    return;
  }

  const modal = document.getElementById("modalEditSuratKeluar");
  const targetId = document.getElementById("editKeluarId");
  const oldAgenda = document.getElementById("editKeluarOldAgenda");
  const selKode = document.getElementById("editKeluarKodeKlasifikasi");
  const customKode = document.getElementById("editKeluarCustomKode");
  const txtNoAgenda = document.getElementById("editKeluarNoAgenda");
  const dtTgl = document.getElementById("editKeluarTanggalSurat");
  const txtPerihal = document.getElementById("editKeluarPerihal");
  const txtKepada = document.getElementById("editKeluarKepada");
  const txtDari = document.getElementById("editKeluarDari");
  const txtPetugas = document.getElementById("editKeluarPetugas");
  const txtKet = document.getElementById("editKeluarKeterangan");
  const curFile = document.getElementById("editKeluarCurrentFileName");
  const fileInput = document.getElementById("editKeluarUploadDrive");

  if (targetId) targetId.value = item.id;
  const noAgendaVal = item.noAgenda || item.noUrut || "";
  if (oldAgenda) oldAgenda.value = noAgendaVal;
  if (txtNoAgenda) txtNoAgenda.value = noAgendaVal;

  const standardKodes = ["421.3", "421.7", "421.71", "422.1", "423.5", "423.7", "424", "425.11", "428", "800", "005", "090"];
  const itemKode = item.kodeKlasifikasi || "421.3";
  if (selKode) {
    if (standardKodes.includes(itemKode)) {
      selKode.value = itemKode;
      if (customKode) {
        customKode.style.display = "none";
        customKode.value = "";
      }
    } else {
      selKode.value = "custom";
      if (customKode) {
        customKode.style.display = "block";
        customKode.value = itemKode;
      }
    }
  }

  if (dtTgl) {
    dtTgl.value = formatDateToInput(item.tanggal);
    updateDateBadgePreview("editKeluarTanggalSurat", "previewEditKeluarTgl");
  }

  if (txtPerihal) txtPerihal.value = item.perihal || "";
  if (txtKepada) txtKepada.value = item.kepada || "";
  if (txtDari) txtDari.value = item.dari || "Syarif Hasanudin, S.Pd., Gr., M.M.";
  if (txtPetugas) txtPetugas.value = item.petugas || "";
  if (txtKet) txtKet.value = item.keterangan || "";

  if (curFile) {
    const hasDrive = hasDriveFileAttached(item);
    const driveHref = escapeHtml(getDriveLinkHref(item, "keluar"));
    curFile.innerHTML = hasDrive
      ? `<a href="${driveHref}" target="_blank" rel="noopener noreferrer" class="text-emerald font-bold"><i class="fa-brands fa-google-drive"></i> Berkas Drive Tersedia</a>`
      : `<span style="color: #64748b;">${escapeHtml(item.lampiran || "Belum ada berkas")}</span>`;
  }
  if (fileInput) fileInput.value = "";

  if (modal) modal.classList.add("show");
}

/**
 * Eksekusi simpan perubahan edit surat keluar
 */
async function handleExecuteEditSuratKeluar(e) {
  e.preventDefault();

  const targetId = document.getElementById("editKeluarId")?.value;
  const oldAgenda = document.getElementById("editKeluarOldAgenda")?.value;
  const selKode = document.getElementById("editKeluarKodeKlasifikasi");
  const customKode = document.getElementById("editKeluarCustomKode");
  const txtNoAgenda = document.getElementById("editKeluarNoAgenda");
  const dtTgl = document.getElementById("editKeluarTanggalSurat");
  const txtPerihal = document.getElementById("editKeluarPerihal");
  const txtKepada = document.getElementById("editKeluarKepada");
  const txtDari = document.getElementById("editKeluarDari");
  const txtPetugas = document.getElementById("editKeluarPetugas");
  const txtKet = document.getElementById("editKeluarKeterangan");
  const fileInput = document.getElementById("editKeluarUploadDrive");
  const btnSubmit = document.getElementById("btnSubmitEditKeluar");
  const modal = document.getElementById("modalEditSuratKeluar");

  const itemIndex = state.suratKeluar.findIndex(s => s.id === targetId || s.noAgenda === oldAgenda);
  if (itemIndex === -1) {
    showToast("Data surat yang akan diedit tidak ditemukan di daftar!", "error");
    return;
  }

  let kode = selKode?.value === "custom" ? customKode?.value.trim() : selKode?.value;
  if (!kode) kode = "421.3";
  const noAgenda = txtNoAgenda?.value.trim() || oldAgenda;
  const formattedTgl = formatDateIndo(dtTgl?.value);

  let romanMonth = "X";
  let tahun = "2026";
  if (dtTgl && dtTgl.value) {
    const parts = dtTgl.value.split("-");
    tahun = parts[0];
    const mIdx = parseInt(parts[1], 10) - 1;
    if (mIdx >= 0 && mIdx < 12) romanMonth = ROMAN_MONTHS[mIdx];
  }

  const fullNumber = `${kode}/${noAgenda}/SMA YWKA/TU/${romanMonth}/${tahun}`.replace(/\/{2,}/g, "/");

  const origBtnHtml = btnSubmit ? btnSubmit.innerHTML : "";
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan Perubahan...`;
  }

  let fileBase64 = "";
  let fileName = "";
  let fileMime = "";
  const existingKeluar = state.suratKeluar[itemIndex];
  if (fileInput && fileInput.files && fileInput.files[0]) {
    const file = fileInput.files[0];
    if (!validateUploadFileSize(file)) {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = origBtnHtml;
      }
      return;
    }
    try {
      fileBase64 = await readFileAsBase64(file);
      fileMime = file.type || "application/pdf";
      fileName = formatStandardDriveFileName({
        no: noAgenda,
        perihal: txtPerihal?.value.trim() || existingKeluar?.perihal || "",
        origFileName: file.name,
        mimeType: fileMime
      });
    } catch (err) {
      console.warn("Gagal membaca file upload baru:", err);
    }
  }

  const payload = {
    action: "edit_surat_keluar",
    row_index: "", // Dikosongkan agar backend mencari Kolom D (No. Agenda) dan Perihal secara presisi di Spreadsheet
    year: state.activeYear || "2026",
    old_no_agenda: oldAgenda,
    no_agenda: noAgenda,
    kode_klasifikasi: kode,
    bulan_romawi: romanMonth,
    tahun: tahun,
    tanggal_surat: formattedTgl,
    perihal: txtPerihal?.value.trim() || "",
    dari: txtDari?.value.trim() || "Syarif Hasanudin, S.Pd., Gr., M.M.",
    kepada: txtKepada?.value.trim() || "",
    petugas: txtPetugas?.value.trim() || "",
    keterangan: txtKet?.value.trim() || "",
    fileBase64: fileBase64,
    fileName: fileName,
    fileMime: fileMime,
    old_drive_url: existingKeluar?.driveUrl || (existingKeluar?.lampiran && existingKeluar.lampiran.startsWith("http") ? existingKeluar.lampiran : "")
  };

  let syncSuccess = false;
  let driveUrl = state.suratKeluar[itemIndex].driveUrl || "";

  if (state.appsScriptUrl) {
    try {
      const res = await fetch(state.appsScriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload)
      });
      const resJson = await res.json();
      if (resJson && resJson.status === "success") {
        syncSuccess = true;
        if (resJson.drive_file_url) {
          driveUrl = resJson.drive_file_url;
        }
      }
    } catch (err) {
      console.warn("Gagal sinkron edit ke Apps Script:", err);
    }
  }

  // Update object di state.suratKeluar
  const existing = state.suratKeluar[itemIndex];
  existing.noUrut = noAgenda;
  existing.noAgenda = noAgenda;
  existing.kodeKlasifikasi = kode;
  existing.nomorLengkap = fullNumber;
  existing.bulanRomawi = romanMonth;
  existing.tanggal = formattedTgl;
  existing.perihal = payload.perihal;
  existing.dari = payload.dari;
  existing.kepada = payload.kepada;
  existing.petugas = payload.petugas;
  existing.keterangan = payload.keterangan;
  if (driveUrl) {
    existing.driveUrl = driveUrl;
    existing.lampiran = driveUrl;
    existing.status = true;
  } else if (fileName) {
    existing.lampiran = "Tersimpan (" + fileName + ")";
  }

  localStorage.setItem(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));

  const unsyncedKeluarKey = getUnsyncedKey("keluar");
  const unsyncedList = JSON.parse(localStorage.getItem(unsyncedKeluarKey) || "[]");
  const unIdx = unsyncedList.findIndex(s => s.id === targetId || s.noAgenda === oldAgenda);
  if (unIdx !== -1) {
    unsyncedList[unIdx] = Object.assign({}, unsyncedList[unIdx], existing);
    localStorage.setItem(unsyncedKeluarKey, JSON.stringify(unsyncedList));
  }

  filterSuratKeluarData();
  updateDashboardUI();

  if (btnSubmit) {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = origBtnHtml;
  }
  if (modal) modal.classList.remove("show");

  if (syncSuccess) {
    if (fileName) {
      showToast(`✅ Perubahan Surat Keluar agenda ${noAgenda} berhasil disimpan & berkas di Google Drive berhasil ditimpa!`, "success");
    } else {
      showToast(`✅ Perubahan Surat Keluar agenda ${noAgenda} berhasil disimpan ke Spreadsheet!`, "success");
    }
    // Otomatis refresh data dari Google Sheets agar tampilan website dan spreadsheet selalu sinkron
    loadDataFromSpreadsheet().catch(err => console.warn(err));
  } else if (!state.appsScriptUrl) {
    showToast(`⚠️ Perubahan Surat Keluar agenda ${noAgenda} tersimpan di browser. Masukkan Web App URL di Pengaturan untuk sync ke Spreadsheet.`, "warning");
  } else {
    showToast(`⚠️ Perubahan tersimpan lokal di browser (Gagal koneksi ke Spreadsheet).`, "warning");
  }
}

/**
 * Buka modal edit data surat masuk
 */
function openEditModalMasuk(id) {
  const item = state.suratMasuk.find(s => s.id === id);
  if (!item) {
    showToast("Data surat masuk tidak ditemukan!", "error");
    return;
  }

  const modal = document.getElementById("modalEditSuratMasuk");
  const targetId = document.getElementById("editMasukId");
  const oldAgenda = document.getElementById("editMasukOldAgenda");
  const oldNoUrut = document.getElementById("editMasukOldNoUrut");
  const txtNoUrut = document.getElementById("editMasukNoUrut");
  const txtNoAgenda = document.getElementById("editMasukNoAgenda");
  const dtTglSurat = document.getElementById("editMasukTglSurat");
  const dtTglDiterima = document.getElementById("editMasukTglDiterima");
  const txtPerihal = document.getElementById("editMasukPerihal");
  const txtDari = document.getElementById("editMasukDari");
  const txtKepada = document.getElementById("editMasukKepada");
  const txtDisposisi = document.getElementById("editMasukDisposisi");
  const selKode = document.getElementById("editMasukKodeKlasifikasi");
  const curFile = document.getElementById("editMasukCurrentFileName");
  const fileInput = document.getElementById("editMasukUploadDrive");

  if (targetId) targetId.value = item.id;
  if (oldAgenda) oldAgenda.value = item.noAgenda || "";
  if (oldNoUrut) oldNoUrut.value = item.noUrut || "";
  if (txtNoUrut) txtNoUrut.value = item.noUrut || "";
  if (txtNoAgenda) txtNoAgenda.value = item.noAgenda || "";

  if (dtTglSurat) {
    dtTglSurat.value = formatDateToInput(item.tglSurat);
    updateDateBadgePreview("editMasukTglSurat", "previewEditMasukTglSurat");
  }
  if (dtTglDiterima) {
    dtTglDiterima.value = formatDateToInput(item.tglMasuk);
    updateDateBadgePreview("editMasukTglDiterima", "previewEditMasukTglDiterima");
  }

  if (txtPerihal) txtPerihal.value = item.perihal || "";

  // Pilih opsi instansi pengirim dari dropdown atau input kustom
  const selEditDari = document.getElementById("editMasukDari");
  const customEditGroup = document.getElementById("editMasukDariCustomGroup");
  const customEditInput = document.getElementById("editMasukDariCustom");
  if (selEditDari) {
    const val = (item.dari || "").trim();
    const hasOption = Array.from(selEditDari.options).some(opt => opt.value === val && opt.value !== "__CUSTOM__");
    if (hasOption) {
      selEditDari.value = val;
      if (customEditGroup) customEditGroup.style.display = "none";
      if (customEditInput) customEditInput.value = "";
    } else if (val) {
      selEditDari.value = "__CUSTOM__";
      if (customEditGroup) customEditGroup.style.display = "block";
      if (customEditInput) customEditInput.value = val;
    } else {
      selEditDari.value = "CABANG DINAS WIL.VII";
      if (customEditGroup) customEditGroup.style.display = "none";
      if (customEditInput) customEditInput.value = "";
    }
  }

  if (txtKepada) txtKepada.value = item.kepada || "SMA YWKA";
  if (txtDisposisi) txtDisposisi.value = item.keterangan || "";
  if (selKode) selKode.value = item.kodeKlasifikasi || "";

  if (curFile) {
    const hasDrive = hasDriveFileAttached(item);
    const driveHref = escapeHtml(getDriveLinkHref(item, "masuk"));
    curFile.innerHTML = hasDrive
      ? `<a href="${driveHref}" target="_blank" rel="noopener noreferrer" class="text-emerald font-bold"><i class="fa-brands fa-google-drive"></i> Berkas Scan Drive Tersedia</a>`
      : `<span style="color: #64748b;">${escapeHtml(item.lampiran || "Belum ada berkas scan")}</span>`;
  }
  if (fileInput) fileInput.value = "";

  if (modal) modal.classList.add("show");
}

/**
 * Handle form submit simpan perubahan edit surat masuk
 */
async function handleExecuteEditSuratMasuk(e) {
  e.preventDefault();

  const targetId = document.getElementById("editMasukId")?.value;
  const oldAgenda = document.getElementById("editMasukOldAgenda")?.value;
  const oldNoUrut = document.getElementById("editMasukOldNoUrut")?.value;
  const txtNoUrut = document.getElementById("editMasukNoUrut");
  const txtNoAgenda = document.getElementById("editMasukNoAgenda");
  const dtTglSurat = document.getElementById("editMasukTglSurat");
  const dtTglDiterima = document.getElementById("editMasukTglDiterima");
  const txtPerihal = document.getElementById("editMasukPerihal");
  const txtDari = document.getElementById("editMasukDari");
  const txtKepada = document.getElementById("editMasukKepada");
  const txtDisposisi = document.getElementById("editMasukDisposisi");
  const selKode = document.getElementById("editMasukKodeKlasifikasi");
  const fileInput = document.getElementById("editMasukUploadDrive");
  const btnSubmit = document.getElementById("btnSubmitEditMasuk");

  const itemIndex = state.suratMasuk.findIndex(m => m.id === targetId || m.noAgenda === oldAgenda);
  if (itemIndex === -1) {
    showToast("Data surat masuk yang akan diedit tidak ditemukan di daftar!", "error");
    return;
  }

  const existingItem = state.suratMasuk[itemIndex];
  const noAgenda = txtNoAgenda?.value.trim() || oldAgenda;
  const noUrut = txtNoUrut?.value.trim() || oldNoUrut || "";
  const formattedTglSurat = dtTglSurat?.value ? formatDateIndo(dtTglSurat.value) : (existingItem?.tglSurat || "-");
  const formattedTglTerima = dtTglDiterima?.value ? formatDateIndo(dtTglDiterima.value) : (existingItem?.tglMasuk || "-");

  const origBtnHtml = btnSubmit ? btnSubmit.innerHTML : "";
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan Perubahan...`;
  }

  let fileBase64 = "";
  let fileName = "";
  let fileMime = "";
  if (fileInput && fileInput.files && fileInput.files[0]) {
    const file = fileInput.files[0];
    if (!validateUploadFileSize(file)) {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = origBtnHtml;
      }
      return;
    }
    try {
      const wmNo = noUrut || oldNoUrut || noAgenda || "-";
      const wmTgl = formattedTglTerima || dtTglDiterima?.value || formattedTglSurat || dtTglSurat?.value || "-";
      const fileToUpload = await addWatermarkToPdfFile(file, wmNo, wmTgl);
      fileBase64 = await readFileAsBase64(fileToUpload);
      fileMime = fileToUpload.type || "application/pdf";
      fileName = formatStandardDriveFileName({
        no: noUrut || oldNoUrut || noAgenda,
        perihal: txtPerihal?.value.trim() || existingItem?.perihal || "",
        origFileName: fileToUpload.name,
        mimeType: fileMime
      });
    } catch (err) {
      console.warn("Gagal membaca file upload baru surat masuk:", err);
    }
  }

  const selEditDari = document.getElementById("editMasukDari");
  const customEditDari = document.getElementById("editMasukDariCustom");
  let editDari = (selEditDari?.value || "").trim();
  if (editDari === "__CUSTOM__") {
    editDari = (customEditDari?.value || "").trim() || "LAIN-LAIN";
  }
  if (!editDari) editDari = "CABANG DINAS WIL.VII";

  const payload = {
    action: "edit_surat_masuk",
    row_index: existingItem ? (existingItem.rowIndex || "") : "",
    old_no_agenda: oldAgenda,
    old_no_urut: oldNoUrut,
    no_agenda: noAgenda,
    no_urut: noUrut || String(itemIndex + 1),
    tanggal_surat: formattedTglSurat,
    tanggal_diterima: formattedTglTerima,
    perihal: txtPerihal?.value.trim() || "",
    dari: editDari,
    kepada: txtKepada?.value.trim() || "SMA YWKA",
    kode_klasifikasi: selKode?.value || "",
    keterangan: txtDisposisi?.value.trim() || "",
    fileBase64: fileBase64,
    fileName: fileName,
    fileMime: fileMime,
    old_drive_url: existingItem?.driveUrl || (existingItem?.lampiran && existingItem.lampiran.startsWith("http") ? existingItem.lampiran : "")
  };

  if (!state.appsScriptUrl) {
    state.pendingMasukData = { type: "edit", payload, itemIndex, origBtnHtml };
    const modalPrompt = document.getElementById("modalAppsScriptPrompt");
    if (modalPrompt) {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = origBtnHtml;
      }
      modalPrompt.classList.add("show");
      return;
    }
  }

  await executeEditSuratMasuk(payload, itemIndex, origBtnHtml);
}

/**
 * Eksekusi simpan perubahan edit surat masuk langsung ke Spreadsheet & Drive
 */
async function executeEditSuratMasuk(payload, itemIndex, origBtnHtml) {
  const btnSubmit = document.getElementById("btnSubmitEditMasuk");
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan Perubahan...`;
  }

  let syncSuccess = false;
  let driveUrl = state.suratMasuk[itemIndex].driveUrl || "";
  let errorMsg = "";

  if (state.appsScriptUrl) {
    const res = await postToAppsScript(payload);
    if (res && res.success) {
      syncSuccess = true;
      if (res.data.drive_file_url) {
        driveUrl = res.data.drive_file_url;
      }
    } else {
      errorMsg = res.message || "Gagal memperbarui di Spreadsheet";
    }
  }

  // Update object di state.suratMasuk
  const existing = state.suratMasuk[itemIndex];
  if (payload.no_urut) existing.noUrut = payload.no_urut;
  existing.noAgenda = payload.no_agenda;
  existing.tglSurat = payload.tanggal_surat;
  existing.tglMasuk = payload.tanggal_diterima;
  existing.perihal = payload.perihal;
  existing.dari = payload.dari;
  existing.kepada = payload.kepada;
  existing.kodeKlasifikasi = payload.kode_klasifikasi;
  existing.keterangan = payload.keterangan;
  if (driveUrl) {
    existing.driveUrl = driveUrl;
    existing.lampiran = driveUrl;
  } else if (payload.fileName) {
    existing.lampiran = "Tersimpan (" + payload.fileName + ")";
  }

  localStorage.setItem(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));

  const unsyncedMasukKey = getUnsyncedKey("masuk");
  const unsyncedList = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
  const unIdx = unsyncedList.findIndex(m => m.id === existing.id || m.noAgenda === payload.old_no_agenda);
  if (unIdx !== -1) {
    unsyncedList[unIdx] = Object.assign({}, unsyncedList[unIdx], existing);
    localStorage.setItem(unsyncedMasukKey, JSON.stringify(unsyncedList));
  }

  filterSuratMasukData();
  updateDashboardUI();

  if (btnSubmit) {
    btnSubmit.disabled = false;
    btnSubmit.innerHTML = origBtnHtml;
  }
  const modal = document.getElementById("modalEditSuratMasuk");
  if (modal) modal.classList.remove("show");

  if (syncSuccess) {
    if (payload.fileName) {
      showToast(`✅ Perubahan Surat Masuk "${payload.no_agenda}" berhasil disimpan & berkas di Google Drive berhasil ditimpa!`, "success");
    } else {
      showToast(`✅ Perubahan Surat Masuk "${payload.no_agenda}" berhasil disimpan langsung ke Spreadsheet!`, "success");
    }
    // Otomatis refresh data dari Google Sheets agar website dan spreadsheet 100% sinkron
    loadDataFromSpreadsheet().catch(err => console.warn(err));
  } else if (!state.appsScriptUrl) {
    showToast(`⚠️ Perubahan Surat Masuk "${payload.no_agenda}" tersimpan di browser. Masukkan Web App URL di Pengaturan untuk sync ke Spreadsheet.`, "warning");
  } else {
    showToast(`⚠️ Perubahan tersimpan lokal di browser (${errorMsg}). Periksa deployment Apps Script Anda.`, "warning");
  }
}

// Ekspos fungsi ke window agar dapat dipanggil dari inline HTML onclick
window.openEditModalKeluar = openEditModalKeluar;
window.handleExecuteEditSuratKeluar = handleExecuteEditSuratKeluar;
window.openEditModalMasuk = openEditModalMasuk;
window.handleExecuteEditSuratMasuk = handleExecuteEditSuratMasuk;
window.openUploadModalKeluar = openUploadModalKeluar;
window.openUploadModalMasuk = openUploadModalMasuk;
// ===================================================================
// MODUL LAPORAN BUKTI KERJA WHATSAPP (PERSONAL & GRUP ADMINISTRASI TAS)
// ===================================================================

let currentWaReportData = null;

/**
 * Normalisasi nomor WhatsApp ke standar internasional (contoh: 0895328047492 -> 62895328047492)
 */
function normalizeWaPhone(phone) {
  if (!phone) return DEFAULT_WA_PHONE;
  let clean = String(phone).replace(/[^\d+]/g, "").trim();
  if (clean.startsWith("+")) clean = clean.substring(1);
  if (clean.startsWith("0")) clean = "62" + clean.substring(1);
  if (clean.startsWith("8")) clean = "62" + clean;
  return clean || DEFAULT_WA_PHONE;
}

/**
 * Format tampilan nomor telepon dengan awalan +
 */
function formatWaPhoneDisplay(phone) {
  const norm = normalizeWaPhone(phone);
  return "+" + norm;
}

/**
 * Buat Teks Laporan Bukti Kerja WhatsApp Resmi
 */
function generateWaReportText({ type = "keluar", item = {}, driveUrl = "" }) {
  const isMasuk = (type === "masuk");
  const jenisTitle = isMasuk ? "Surat Masuk" : "Surat Keluar";
  const noAgenda = isMasuk ? (item.noUrut || item.noAgenda || "-") : (item.noAgenda || item.noUrut || "-");
  const noSurat = isMasuk ? (item.noAgenda || "-") : (item.nomorLengkap || "-");
  const tgl = isMasuk
    ? (item.tglSurat ? formatDateIndo(item.tglSurat) : "-") + (item.tglMasuk ? ` (Diterima: ${formatDateIndo(item.tglMasuk)})` : "")
    : (item.tanggal ? formatDateIndo(item.tanggal) : "-");
  const dari = item.dari || "-";
  const kepada = item.kepada || "-";
  const perihal = item.perihal || "-";
  const petugas = state.waPetugas || localStorage.getItem("settings_wa_petugas") || DEFAULT_WA_PETUGAS;

  const finalDriveUrl = driveUrl || item.driveUrl || (item.lampiran && item.lampiran.startsWith("http") ? item.lampiran : "");

  // Format waktu pengerjaan saat ini
  const now = new Date();
  const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const dayStr = dayNames[now.getDay()];
  const dateStr = `${now.getDate()} ${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} WIB`;

  let msg = `*📢 LAPORAN BUKTI KERJA ADMINISTRASI TAS YWKA*\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `✅ *Status:* Berkas Berhasil Diunggah & Disinkronkan\n`;
  msg += `📁 *Jenis Agenda:* ${jenisTitle}\n`;
  msg += `🔢 *No. Urut / Agenda:* ${noAgenda}\n`;
  msg += `📜 *Nomor Surat:* ${noSurat}\n`;
  msg += `📅 *Tanggal Surat:* ${tgl}\n`;
  if (isMasuk) {
    msg += `🏢 *Pengirim / Asal Surat:* ${dari}\n`;
    if (kepada && kepada !== "-") msg += `🎯 *Ditujukan Kepada:* ${kepada}\n`;
  } else {
    msg += `🎯 *Ditujukan Kepada:* ${kepada}\n`;
    if (dari && dari !== "-") msg += `🏢 *Pengirim / Pengonsep:* ${dari}\n`;
  }
  msg += `📝 *Perihal:* ${perihal}\n`;
  msg += `👤 *Petugas Administrasi:* ${petugas}\n`;
  msg += `🕒 *Waktu Pengerjaan:* ${dayStr}, ${dateStr} ${timeStr}\n\n`;

  if (finalDriveUrl) {
    msg += `🔗 *Tautan Berkas Google Drive:*\n${finalDriveUrl}\n\n`;
  } else {
    msg += `⚠️ *Tautan Berkas:* Belum dilampirkan link Drive\n\n`;
  }

  msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `_Laporan otomatis Sistem Agenda Surat SMAS YWKA Bandung sebagai bukti fisik pengerjaan administrasi._`;

  return msg;
}

/**
 * Format tanggal & waktu Indonesia saat ini untuk laporan WA
 */
function getWaCurrentTimestampIndo() {
  const now = new Date();
  const dayNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const dayStr = dayNames[now.getDay()];
  const dateStr = `${now.getDate()} ${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} WIB`;
  return `${dayStr}, ${dateStr} ${timeStr}`;
}

/**
 * Perbarui indikator jumlah karakter dan peringatan panjang pesan WA
 */
function updateWaPreviewStats(text) {
  const charCountEl = document.getElementById("waPreviewCharCount");
  const warningEl = document.getElementById("waLengthWarning");
  const len = (text || "").length;
  if (charCountEl) {
    charCountEl.textContent = `(${len.toLocaleString("id-ID")} karakter)`;
  }
  if (warningEl) {
    warningEl.style.display = len > 3800 ? "block" : "none";
  }
}

/**
 * Buat Teks Laporan Batch WhatsApp (Surat Masuk / Surat Keluar)
 */
function generateBatchWaReportText({
  type = "keluar",
  items = [],
  statusLabel = "Update Laporan & Rekapitulasi Berkas Surat",
  includeLinks = true,
  compactMode = false,
  includeFolderLink = true
}) {
  const isMasuk = (type === "masuk");
  const jenisUpper = isMasuk ? "SURAT MASUK" : "SURAT KELUAR";
  const petugas = state.waPetugas || localStorage.getItem("settings_wa_petugas") || DEFAULT_WA_PETUGAS;
  const waktuStr = getWaCurrentTimestampIndo();

  let withFileCount = 0;
  items.forEach(it => {
    if (hasDriveFileAttached(it)) withFileCount++;
  });
  const withoutFileCount = items.length - withFileCount;

  let msg = `*📢 UPDATE LAPORAN BATCH ${jenisUpper} (${items.length} SURAT)*\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `📌 *Keterangan:* ${statusLabel}\n`;
  msg += `👤 *Petugas Administrasi:* ${petugas}\n`;
  msg += `🕒 *Waktu Laporan:* ${waktuStr}\n`;
  msg += `📊 *Ringkasan Arsip:* ${withFileCount} Ada Berkas Drive` + (withoutFileCount > 0 ? `, ${withoutFileCount} Belum Ada` : ` (Lengkap)`) + `\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  items.forEach((item, idx) => {
    const noUrut = idx + 1;
    const hasFile = hasDriveFileAttached(item);
    const fileUrl = hasFile ? getDriveLinkHref(item, type) : "";
    const noAgenda = isMasuk ? (item.noUrut || item.noAgenda || "-") : (item.noAgenda || item.noUrut || "-");
    const noSurat = isMasuk ? (item.noAgenda || "-") : (item.nomorLengkap || "-");
    const tgl = isMasuk
      ? (item.tglSurat ? formatDateIndo(item.tglSurat) : "-")
      : (item.tanggal ? formatDateIndo(item.tanggal) : "-");
    const pihak = isMasuk ? (item.dari || "-") : (item.kepada || "-");
    const perihal = item.perihal || "-";

    if (compactMode) {
      const shortPerihal = perihal.length > 60 ? perihal.substring(0, 57) + "..." : perihal;
      const statusIcon = hasFile ? "✅" : "⏳";
      msg += `${noUrut}. *No. ${noAgenda}* (${tgl}) — ${shortPerihal} | ${isMasuk ? "Dari" : "Kpd"}: ${pihak} ${statusIcon}\n`;
      if (includeLinks && fileUrl && fileUrl.includes("http") && !fileUrl.includes("/folders/")) {
        msg += `   🔗 ${fileUrl}\n`;
      }
    } else {
      msg += `*${noUrut}. No. Agenda ${noAgenda}* — \`${noSurat}\`\n`;
      msg += `   📅 Tgl: ${tgl}` + (isMasuk && item.tglMasuk ? ` (Diterima: ${formatDateIndo(item.tglMasuk)})` : "") + `\n`;
      msg += `   ${isMasuk ? "🏢 Pengirim" : "🎯 Kepada"}: ${pihak}\n`;
      msg += `   📝 Perihal: ${perihal}\n`;
      if (includeLinks) {
        if (hasFile && fileUrl && fileUrl.includes("http") && !fileUrl.includes("/folders/")) {
          msg += `   🔗 Drive: ${fileUrl}\n`;
        } else if (hasFile) {
          msg += `   ✅ Status Berkas: Tersedia di Drive\n`;
        } else {
          msg += `   ⚠️ Status Berkas: Belum ada berkas Drive\n`;
        }
      }
      msg += `\n`;
    }
  });

  if (includeFolderLink) {
    const folderUrl = isMasuk
      ? (state.driveMasukUrl || "https://drive.google.com/drive/folders/11QCXz3fc9TCr993YIWIrH5JPwBr3my2W")
      : (state.driveKeluarUrl || "https://drive.google.com/drive/folders/15sHeKCXOjXDAFfHJtzKKZYA9OpYQb3R5");
    msg += `📂 *Folder Arsip ${isMasuk ? "Surat Masuk" : "Surat Keluar"}:*\n${folderUrl}\n\n`;
  }

  msg += `━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `_Laporan batch otomatis Sistem Agenda Surat SMAS YWKA Bandung._`;

  return msg;
}

/**
 * Perbarui teks pratinjau WA saat opsi batch diubah
 */
function refreshBatchWaPreview() {
  if (!currentWaReportData || !currentWaReportData.isBatch) return;

  const selStatus = document.getElementById("waBatchStatusSelect");
  const customStatus = document.getElementById("waBatchCustomStatusInput");
  const chkLinks = document.getElementById("waBatchIncludeLinks");
  const chkCompact = document.getElementById("waBatchCompactMode");
  const chkFolder = document.getElementById("waBatchIncludeFolderLink");

  let statusLabel = "Update Laporan & Rekapitulasi Berkas Surat";
  if (selStatus) {
    if (selStatus.value === "custom") {
      if (customStatus) customStatus.style.display = "block";
      statusLabel = (customStatus && customStatus.value.trim()) ? customStatus.value.trim() : "Update Laporan Agenda Surat";
    } else {
      if (customStatus) customStatus.style.display = "none";
      statusLabel = selStatus.value;
    }
  }

  const text = generateBatchWaReportText({
    type: currentWaReportData.type,
    items: currentWaReportData.items || [],
    statusLabel,
    includeLinks: chkLinks ? chkLinks.checked : true,
    compactMode: chkCompact ? chkCompact.checked : false,
    includeFolderLink: chkFolder ? chkFolder.checked : true
  });

  currentWaReportData.text = text;
  const textArea = document.getElementById("waReportPreviewText");
  if (textArea) textArea.value = text;
  updateWaPreviewStats(text);
}

/**
 * Buka Modal Laporan Batch WhatsApp untuk Surat Keluar atau Surat Masuk
 */
function openBatchWaReportModal(type = "keluar") {
  const isMasuk = (type === "masuk");
  const selectedSet = isMasuk ? state.selectedMasukIds : state.selectedKeluarIds;
  const sourceList = isMasuk ? state.suratMasuk : state.suratKeluar;

  if (!selectedSet || selectedSet.size === 0) {
    showToast(`Pilih minimal satu ${isMasuk ? "surat masuk" : "surat keluar"} terlebih dahulu!`, "warning");
    return;
  }

  const items = Array.from(selectedSet)
    .map(id => sourceList.find(it => it.id === id))
    .filter(Boolean);

  if (items.length === 0) {
    showToast("Data surat terpilih tidak ditemukan!", "error");
    return;
  }

  currentWaReportData = {
    isBatch: true,
    type,
    items,
    text: ""
  };

  const modal = document.getElementById("modalWaReport");
  const headerTitle = document.getElementById("waModalHeaderTitle");
  const bannerTitle = document.getElementById("waModalBannerTitle");
  const bannerDesc = document.getElementById("waModalBannerDesc");
  const batchControls = document.getElementById("waBatchControls");
  const chkCompact = document.getElementById("waBatchCompactMode");
  const phoneDisplay = document.getElementById("waTargetPhoneDisplay");
  const btnSendPersonal = document.getElementById("btnSendWaPersonal");

  if (headerTitle) {
    headerTitle.innerHTML = `<i class="fa-brands fa-whatsapp" style="font-size: 22px;"></i> Laporan Batch WhatsApp (${items.length} ${isMasuk ? "Surat Masuk" : "Surat Keluar"})`;
  }
  if (bannerTitle) {
    bannerTitle.textContent = `${items.length} ${isMasuk ? "Surat Masuk" : "Surat Keluar"} Siap Dilaporkan!`;
  }
  if (bannerDesc) {
    bannerDesc.textContent = "Sesuaikan keterangan update laporan di bawah ini, lalu kirim ke WhatsApp Anda atau bagikan ke Grup TAS.";
  }
  if (batchControls) batchControls.style.display = "block";
  if (chkCompact) chkCompact.checked = items.length > 10;

  const targetPhone = state.waPhone || localStorage.getItem("settings_wa_phone") || DEFAULT_WA_PHONE;
  if (phoneDisplay) phoneDisplay.textContent = formatWaPhoneDisplay(targetPhone);
  if (btnSendPersonal) {
    btnSendPersonal.innerHTML = `<i class="fa-brands fa-whatsapp" style="font-size: 19px;"></i> Kirim ke WhatsApp Saya (${formatWaPhoneDisplay(targetPhone)})`;
  }

  refreshBatchWaPreview();
  if (modal) modal.classList.add("show");
}

/**
 * Buka Modal Laporan Bukti Kerja WhatsApp
 */
function openWaReportModal({ type = "keluar", item = {}, driveUrl = "" }) {
  if (!item) return;

  const finalDriveUrl = driveUrl || item.driveUrl || (item.lampiran && item.lampiran.startsWith("http") ? item.lampiran : "");
  const text = generateWaReportText({ type, item, driveUrl: finalDriveUrl });

  currentWaReportData = {
    isBatch: false,
    type,
    item,
    driveUrl: finalDriveUrl,
    text
  };

  const modal = document.getElementById("modalWaReport");
  const headerTitle = document.getElementById("waModalHeaderTitle");
  const bannerTitle = document.getElementById("waModalBannerTitle");
  const bannerDesc = document.getElementById("waModalBannerDesc");
  const batchControls = document.getElementById("waBatchControls");
  const textArea = document.getElementById("waReportPreviewText");
  const phoneDisplay = document.getElementById("waTargetPhoneDisplay");

  if (headerTitle) {
    headerTitle.innerHTML = `<i class="fa-brands fa-whatsapp" style="font-size: 22px;"></i> Laporan Bukti Kerja WhatsApp`;
  }
  if (bannerTitle) bannerTitle.textContent = "Berkas Terunggah & Disinkronkan!";
  if (bannerDesc) {
    bannerDesc.textContent = "Kirimkan bukti pengerjaan ini langsung ke nomor WhatsApp Anda atau bagikan ke Grup Administrasi TAS YWKA.";
  }
  if (batchControls) batchControls.style.display = "none";

  const targetPhone = state.waPhone || localStorage.getItem("settings_wa_phone") || DEFAULT_WA_PHONE;

  if (textArea) textArea.value = text;
  updateWaPreviewStats(text);
  if (phoneDisplay) phoneDisplay.textContent = formatWaPhoneDisplay(targetPhone);

  const btnSendPersonal = document.getElementById("btnSendWaPersonal");
  if (btnSendPersonal) {
    btnSendPersonal.innerHTML = `<i class="fa-brands fa-whatsapp" style="font-size: 19px;"></i> Kirim ke WhatsApp Saya (${formatWaPhoneDisplay(targetPhone)})`;
  }

  if (modal) modal.classList.add("show");
}

/**
 * Eksekusi Kirim WhatsApp (Personal atau Bagikan ke Grup TAS / Kontak Lain)
 */
function sendWaReport(isPersonal = true) {
  const textArea = document.getElementById("waReportPreviewText");
  const text = (textArea && textArea.value.trim()) ? textArea.value : (currentWaReportData && currentWaReportData.text ? currentWaReportData.text : "");
  if (!text) {
    showToast("Tidak ada data laporan yang siap dikirim!", "warning");
    return;
  }

  let url = "";

  if (isPersonal) {
    const rawPhone = state.waPhone || localStorage.getItem("settings_wa_phone") || DEFAULT_WA_PHONE;
    const normPhone = normalizeWaPhone(rawPhone);
    url = `https://api.whatsapp.com/send?phone=${normPhone}&text=${encodeURIComponent(text)}`;
    showToast(`Membuka WhatsApp untuk mengirim bukti kerja ke ${formatWaPhoneDisplay(normPhone)}...`, "info");
  } else {
    url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    showToast("Membuka WhatsApp untuk memilih Grup Administrasi TAS / kontak tujuan...", "info");
  }

  window.open(url, "_blank");
}

/**
 * Buka Laporan WA langsung dari baris tabel
 */
function openWaReportForRow(id, type = "keluar") {
  const isMasuk = (type === "masuk");
  const item = isMasuk
    ? state.suratMasuk.find(m => m.id === id)
    : state.suratKeluar.find(s => s.id === id);

  if (!item) {
    showToast("Data surat tidak ditemukan!", "error");
    return;
  }

  const driveUrl = getDriveLinkHref(item, type);
  openWaReportModal({ type, item, driveUrl });
}

/**
 * Inisialisasi Event Listener Modul WhatsApp
 */
function initWaModule() {
  const modal = document.getElementById("modalWaReport");
  const btnClose = document.getElementById("btnCloseModalWaReport");
  const btnCloseFooter = document.getElementById("btnCloseWaReportFooter");
  const btnSendPersonal = document.getElementById("btnSendWaPersonal");
  const btnSendGroup = document.getElementById("btnSendWaGroup");
  const btnCopy = document.getElementById("btnCopyWaText");
  const linkEdit = document.getElementById("linkEditWaPhone");
  const btnTestWa = document.getElementById("btnTestWaMessage");
  const btnShareDisposisi = document.getElementById("btnShareWaDisposisi");
  const btnShareBanner = document.getElementById("btnShareWaFromBanner");

  if (btnClose && modal) {
    btnClose.addEventListener("click", () => modal.classList.remove("show"));
  }
  if (btnCloseFooter && modal) {
    btnCloseFooter.addEventListener("click", () => modal.classList.remove("show"));
  }
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("show");
    });
  }

  if (btnSendPersonal) {
    btnSendPersonal.addEventListener("click", () => sendWaReport(true));
  }
  if (btnSendGroup) {
    btnSendGroup.addEventListener("click", () => sendWaReport(false));
  }

  if (btnCopy) {
    btnCopy.addEventListener("click", () => {
      const textArea = document.getElementById("waReportPreviewText");
      const text = (textArea && textArea.value) ? textArea.value : (currentWaReportData?.text || "");
      if (text) {
        copyText(text, "✅ Format laporan bukti kerja WhatsApp berhasil disalin ke clipboard!");
      } else {
        showToast("Teks laporan masih kosong!", "warning");
      }
    });
  }

  // Batch WA Controls & Live Edit Listeners
  const waPreviewTextArea = document.getElementById("waReportPreviewText");
  if (waPreviewTextArea) {
    waPreviewTextArea.addEventListener("input", () => {
      if (currentWaReportData) {
        currentWaReportData.text = waPreviewTextArea.value;
      }
      updateWaPreviewStats(waPreviewTextArea.value);
    });
  }

  const selBatchStatus = document.getElementById("waBatchStatusSelect");
  const customBatchStatus = document.getElementById("waBatchCustomStatusInput");
  const chkBatchLinks = document.getElementById("waBatchIncludeLinks");
  const chkBatchCompact = document.getElementById("waBatchCompactMode");
  const chkBatchFolder = document.getElementById("waBatchIncludeFolderLink");

  if (selBatchStatus) selBatchStatus.addEventListener("change", refreshBatchWaPreview);
  if (customBatchStatus) customBatchStatus.addEventListener("input", refreshBatchWaPreview);
  if (chkBatchLinks) chkBatchLinks.addEventListener("change", refreshBatchWaPreview);
  if (chkBatchCompact) chkBatchCompact.addEventListener("change", refreshBatchWaPreview);
  if (chkBatchFolder) chkBatchFolder.addEventListener("change", refreshBatchWaPreview);

  const btnBatchWaKeluar = document.getElementById("btnOpenBatchWaKeluar");
  if (btnBatchWaKeluar) {
    btnBatchWaKeluar.addEventListener("click", () => openBatchWaReportModal("keluar"));
  }
  const btnBatchWaMasuk = document.getElementById("btnOpenBatchWaMasuk");
  if (btnBatchWaMasuk) {
    btnBatchWaMasuk.addEventListener("click", () => openBatchWaReportModal("masuk"));
  }

  if (linkEdit && modal) {
    linkEdit.addEventListener("click", (e) => {
      e.preventDefault();
      modal.classList.remove("show");
      switchTab("tab-koneksi");
      const input = document.getElementById("inputWaPhone");
      if (input) {
        input.focus();
        input.select();
      }
    });
  }

  if (btnTestWa) {
    btnTestWa.addEventListener("click", () => {
      const inputWaPhone = document.getElementById("inputWaPhone");
      const inputWaPetugas = document.getElementById("inputWaPetugas");
      const testPhone = inputWaPhone ? inputWaPhone.value.trim() : DEFAULT_WA_PHONE;
      const testPetugas = inputWaPetugas ? inputWaPetugas.value.trim() : DEFAULT_WA_PETUGAS;

      const normPhone = normalizeWaPhone(testPhone);
      const testMsg = `*📢 UJI COBA KONEKSI WHATSAPP ADMINISTRASI TAS YWKA*\n` +
        `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
        `✅ *Status:* Format Notifikasi Berhasil Terhubung!\n` +
        `👤 *Petugas Pengirim:* ${testPetugas}\n` +
        `📱 *Nomor Tujuan:* +${normPhone}\n` +
        `🕒 *Waktu Uji:* ${new Date().toLocaleString("id-ID")} WIB\n\n` +
        `_Pesan ini membuktikan bahwa integrasi laporan bukti kerja otomatis di website Sistem Agenda Surat SMA YWKA Bandung telah aktif dan siap digunakan._`;

      const url = `https://api.whatsapp.com/send?phone=${normPhone}&text=${encodeURIComponent(testMsg)}`;
      showToast(`Membuka WhatsApp untuk mengirim uji coba ke +${normPhone}...`, "success");
      window.open(url, "_blank");
    });
  }

  if (btnShareDisposisi) {
    btnShareDisposisi.addEventListener("click", () => {
      if (currentPrintData && currentPrintData.item) {
        openWaReportForRow(currentPrintData.item.id, currentPrintData.type);
      } else {
        showToast("Pilih surat terlebih dahulu!", "warning");
      }
    });
  }

  if (btnShareBanner) {
    btnShareBanner.addEventListener("click", () => {
      if (currentPrintData && currentPrintData.item) {
        openWaReportForRow(currentPrintData.item.id, currentPrintData.type);
      } else {
        showToast("Pilih surat terlebih dahulu!", "warning");
      }
    });
  }
}

// Window exports
window.openWaReportForRow = openWaReportForRow;
window.openWaReportModal = openWaReportModal;
window.openBatchWaReportModal = openBatchWaReportModal;
window.sendWaReport = sendWaReport;
window.initWaModule = initWaModule;

// ===================================================================
// MODUL DOWNLOAD BATCH ARSIP GOOGLE DRIVE (.ZIP) UNTUK PENGGUNA AWAM
// ===================================================================

let batchDownloadContext = {
  type: "keluar",
  entries: [],
  isRunning: false,
  cancelled: false
};

/**
 * Ekstrak Google Drive File ID dari berbagai format URL Drive
 */
function extractGoogleDriveFileId(url) {
  if (!url) return "";
  const str = String(url).trim();
  if (!str || str.includes("/folders/")) return "";

  const m1 = str.match(/\/file\/d\/([a-zA-Z0-9_-]{15,})/);
  if (m1 && m1[1]) return m1[1];

  const m2 = str.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (m2 && m2[1]) return m2[1];

  const m3 = str.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
  if (m3 && m3[1]) return m3[1];

  if (/^[a-zA-Z0-9_-]{20,}$/.test(str)) return str;
  return "";
}

/**
 * Tentukan ekstensi berkas dari nama asli atau MIME type
 */
function resolveArchiveExtension(origName, mimeType) {
  if (origName && origName.includes(".")) {
    const extMatch = origName.match(/\.([a-zA-Z0-9]{1,8})$/);
    if (extMatch && extMatch[1]) return "." + extMatch[1].toLowerCase();
  }
  const mime = String(mimeType || "").toLowerCase();
  if (mime.includes("pdf")) return ".pdf";
  if (mime.includes("jpeg") || mime.includes("jpg")) return ".jpg";
  if (mime.includes("png")) return ".png";
  if (mime.includes("webp")) return ".webp";
  if (mime.includes("wordprocessingml") || mime.includes("msword")) return mime.includes("wordprocessingml") ? ".docx" : ".doc";
  if (mime.includes("spreadsheetml") || mime.includes("excel")) return ".xlsx";
  return ".pdf";
}

/**
 * Format penamaan file standar saat upload ke Google Drive (Surat Masuk & Keluar)
 * Format: "No. {no} - {perihal}.{ext}"
 */
function formatStandardDriveFileName({ no = "", perihal = "", origFileName = "", mimeType = "" }) {
  const cleanNo = String(no || "")
    .replace(/^no\.?\s*/i, "")
    .replace(/[\\/:*?"<>|\r\n]+/g, "-")
    .trim();

  const rawPerihal = String(perihal || "")
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const ext = resolveArchiveExtension(origFileName, mimeType);
  const shortPerihal = rawPerihal.substring(0, 120).trim();

  if (cleanNo && shortPerihal) {
    return `No. ${cleanNo} - ${shortPerihal}${ext}`;
  }
  if (cleanNo) {
    const baseOrig = String(origFileName || "Berkas_Surat")
      .replace(/\.[^/.]+$/, "")
      .replace(/[\\/:*?"<>|\r\n]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .substring(0, 100);
    return `No. ${cleanNo} - ${baseOrig}${ext}`;
  }
  if (shortPerihal) {
    return `${shortPerihal}${ext}`;
  }
  return origFileName || `Berkas_Surat${ext}`;
}

/**
 * Buat nama berkas rapi & aman di dalam ZIP (NoAgenda_Perihal.ext)
 */
function buildSafeArchiveFileName(item, type, origName = "", mimeType = "", usedNames = new Set()) {
  const isMasuk = (type === "masuk");
  const rawNo = isMasuk
    ? (item.noUrut || item.noAgenda || "Surat")
    : (item.noAgenda || item.noUrut || "Surat");
  const cleanNo = String(rawNo).replace(/[\\/:*?"<>|\r\n]+/g, "-").trim();

  const rawPerihal = String(item.perihal || "Arsip_Surat")
    .replace(/[\\/:*?"<>|\r\n]+/g, " ")
    .replace(/\s+/g, "_")
    .replace(/^_+|_+$/g, "");
  const shortPerihal = rawPerihal.substring(0, 55) || "Arsip_Surat";

  const ext = resolveArchiveExtension(origName, mimeType);
  const baseName = `${cleanNo}_${shortPerihal}`;

  let candidate = `${baseName}${ext}`;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${baseName}_${counter}${ext}`;
    counter++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Konversi Base64 string menjadi Uint8Array
 */
function base64ToUint8Array(base64Str) {
  const cleanB64 = String(base64Str || "").replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
  const binaryString = atob(cleanB64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Hitung CRC32 untuk format ZIP standar
 */
const ZIP_CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeZipCrc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = ZIP_CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Pembentuk file .ZIP murni di browser (STORE mode, UTF-8 filename, tanpa dependensi eksternal)
 */
function createZipBlob(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  files.forEach(file => {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes);
    const crc = computeZipCrc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lhv = new DataView(lh.buffer);
    lhv.setUint32(0, 0x04034b50, true); // Local file header signature
    lhv.setUint16(4, 20, true);         // Version needed (2.0)
    lhv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
    lhv.setUint16(8, 0, true);          // Compression method: 0 (STORE)
    lhv.setUint16(10, dosTime, true);
    lhv.setUint16(12, dosDate, true);
    lhv.setUint32(14, crc, true);
    lhv.setUint32(18, size, true);
    lhv.setUint32(22, size, true);
    lhv.setUint16(26, nameBytes.length, true);
    lhv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, dataBytes);

    // Central Directory Header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const chv = new DataView(ch.buffer);
    chv.setUint32(0, 0x02014b50, true); // Central file header signature
    chv.setUint16(4, 20, true);         // Version made by
    chv.setUint16(6, 20, true);         // Version needed
    chv.setUint16(8, 0x0800, true);     // UTF-8 filename flag
    chv.setUint16(10, 0, true);         // Compression: STORE
    chv.setUint16(12, dosTime, true);
    chv.setUint16(14, dosDate, true);
    chv.setUint32(16, crc, true);
    chv.setUint32(20, size, true);
    chv.setUint32(24, size, true);
    chv.setUint16(28, nameBytes.length, true);
    chv.setUint16(30, 0, true);
    chv.setUint16(32, 0, true);
    chv.setUint16(34, 0, true);
    chv.setUint16(36, 0, true);
    chv.setUint32(38, 0, true);
    chv.setUint32(42, offset, true);    // Relative offset of local header
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + size;
  });

  let centralSize = 0;
  centralParts.forEach(part => { centralSize += part.length; });

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const eocdv = new DataView(eocd.buffer);
  eocdv.setUint32(0, 0x06054b50, true);
  eocdv.setUint16(4, 0, true);
  eocdv.setUint16(6, 0, true);
  eocdv.setUint16(8, files.length, true);
  eocdv.setUint16(10, files.length, true);
  eocdv.setUint32(12, centralSize, true);
  eocdv.setUint32(16, offset, true);
  eocdv.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: "application/zip" });
}

/**
 * Render tabel daftar berkas di Modal Download Batch ZIP
 */
function renderBatchDownloadTable() {
  const tbody = document.getElementById("tbodyBatchDownloadItems");
  if (!tbody) return;

  const entries = batchDownloadContext.entries || [];
  let html = "";

  entries.forEach((entry, idx) => {
    const item = entry.item;
    const isMasuk = (batchDownloadContext.type === "masuk");
    const noAgenda = isMasuk ? (item.noUrut || item.noAgenda || "-") : (item.noAgenda || item.noUrut || "-");

    let badgeHtml = "";
    if (entry.status === "ready") {
      badgeHtml = `<span class="badge-tab-pill has-file"><i class="fa-solid fa-check"></i> Siap Diunduh</span>`;
    } else if (entry.status === "missing") {
      badgeHtml = `<span class="badge-tab-pill" style="background: #f1f5f9; color: #64748b;"><i class="fa-regular fa-file"></i> Belum Ada Berkas</span>`;
    } else if (entry.status === "downloading") {
      badgeHtml = `<span class="badge-tab-pill" style="background: #eef2ff; color: #4f46e5;"><i class="fa-solid fa-spinner fa-spin"></i> Mengunduh...</span>`;
    } else if (entry.status === "done") {
      badgeHtml = `<span class="badge-tab-pill has-file"><i class="fa-solid fa-file-zipper"></i> Masuk ZIP</span>`;
    } else if (entry.status === "too_large") {
      badgeHtml = `<span class="badge-tab-pill" style="background: #fef3c7; color: #92400e;"><i class="fa-solid fa-triangle-exclamation"></i> &gt;25 MB (Lewati)</span>`;
    } else {
      badgeHtml = `<span class="badge-tab-pill" style="background: #fee2e2; color: #b91c1c;"><i class="fa-solid fa-xmark"></i> Gagal</span>`;
    }

    html += `
      <tr>
        <td style="text-align: center; font-weight: 600;">${idx + 1}</td>
        <td><strong>${escapeHtml(noAgenda)}</strong></td>
        <td title="${escapeHtml(item.perihal || "-")}">${escapeHtml(item.perihal || "-")}</td>
        <td style="font-family: monospace; font-size: 11.5px; color: #334155;">${entry.hasSource ? escapeHtml(entry.archiveName) : "-"}</td>
        <td style="text-align: center;">${badgeHtml}</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

/**
 * Buka Modal Download Batch Arsip Google Drive (.ZIP)
 */
function openBatchDownloadModal(type = "keluar") {
  const isMasuk = (type === "masuk");
  const selectedSet = isMasuk ? state.selectedMasukIds : state.selectedKeluarIds;
  const sourceList = isMasuk ? state.suratMasuk : state.suratKeluar;

  if (!selectedSet || selectedSet.size === 0) {
    showToast(`Pilih minimal satu ${isMasuk ? "surat masuk" : "surat keluar"} terlebih dahulu!`, "warning");
    return;
  }

  const items = Array.from(selectedSet)
    .map(id => sourceList.find(it => it.id === id))
    .filter(Boolean);

  if (items.length === 0) {
    showToast("Data surat terpilih tidak ditemukan!", "error");
    return;
  }

  const usedNames = new Set();
  const entries = items.map(item => {
    const rawUrl = getDriveLinkHref(item, type);
    const fileId = extractGoogleDriveFileId(rawUrl);
    const hasLocal = Boolean(item.fileBase64);
    const hasSource = Boolean(fileId || hasLocal);
    const archiveName = hasSource
      ? buildSafeArchiveFileName(item, type, item.fileName || "", item.fileMimeType || "", usedNames)
      : "";

    return {
      item,
      fileId,
      hasLocal,
      hasSource,
      archiveName,
      status: hasSource ? "ready" : "missing"
    };
  });

  batchDownloadContext = {
    type,
    entries,
    isRunning: false,
    cancelled: false
  };

  const readyCount = entries.filter(e => e.hasSource).length;
  const missingCount = entries.length - readyCount;

  const titleEl = document.getElementById("batchDownloadModalTitle");
  const totalBadge = document.getElementById("batchDownloadTotalBadge");
  const readyBadge = document.getElementById("batchDownloadReadyBadge");
  const missingBadge = document.getElementById("batchDownloadMissingBadge");
  const zipInput = document.getElementById("batchDownloadZipName");
  const execCount = document.getElementById("batchDownloadExecCount");
  const btnExec = document.getElementById("btnExecuteBatchDownloadZip");
  const btnAlt = document.getElementById("btnBatchDownloadDirectAlt");
  const progressWrap = document.getElementById("batchDownloadProgressWrap");
  const fallbackBox = document.getElementById("batchDownloadFallbackBox");

  if (titleEl) {
    titleEl.innerHTML = `<i class="fa-solid fa-file-zipper"></i> Download Batch Arsip ${isMasuk ? "Surat Masuk" : "Surat Keluar"} (.ZIP)`;
  }
  if (totalBadge) totalBadge.textContent = `${entries.length} Surat Dipilih`;
  if (readyBadge) readyBadge.textContent = `${readyCount} Siap Diunduh`;
  if (missingBadge) {
    missingBadge.textContent = `${missingCount} Belum Ada Berkas`;
    missingBadge.style.display = missingCount > 0 ? "inline-flex" : "none";
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (zipInput) {
    zipInput.value = `Arsip_${isMasuk ? "Surat_Masuk" : "Surat_Keluar"}_YWKA_${todayIso}.zip`;
  }
  if (execCount) execCount.textContent = readyCount;
  if (btnExec) {
    btnExec.disabled = readyCount === 0;
    btnExec.innerHTML = `<i class="fa-solid fa-file-zipper"></i> Unduh 1 File ZIP (<span id="batchDownloadExecCount">${readyCount}</span> Berkas)`;
  }
  if (btnAlt) btnAlt.disabled = readyCount === 0;
  if (progressWrap) progressWrap.style.display = "none";
  if (fallbackBox) fallbackBox.style.display = "none";

  renderBatchDownloadTable();
  const modal = document.getElementById("modalBatchDownload");
  if (modal) modal.classList.add("show");
}

/**
 * Eksekusi pengunduhan semua berkas Drive terpilih menjadi 1 file .ZIP
 */
async function executeBatchDownloadZip() {
  if (batchDownloadContext.isRunning) return;

  const readyEntries = (batchDownloadContext.entries || []).filter(e => e.hasSource);
  if (readyEntries.length === 0) {
    showToast("Tidak ada surat terpilih yang memiliki berkas untuk diunduh!", "warning");
    return;
  }

  const scriptUrl = (typeof getCleanAppsScriptUrl === "function" ? getCleanAppsScriptUrl() : (state.appsScriptUrl || DEFAULT_APPS_SCRIPT_URL || "")).trim();
  const needsAppsScript = readyEntries.some(e => e.fileId && !e.hasLocal);
  if (needsAppsScript && !scriptUrl) {
    const fallbackBox = document.getElementById("batchDownloadFallbackBox");
    if (fallbackBox) fallbackBox.style.display = "block";
    showToast("URL Web App Apps Script belum terpasang. Gunakan unduh alternatif atau atur di Koneksi Spreadsheet.", "warning");
    return;
  }

  batchDownloadContext.isRunning = true;
  batchDownloadContext.cancelled = false;

  const btnExec = document.getElementById("btnExecuteBatchDownloadZip");
  const btnAlt = document.getElementById("btnBatchDownloadDirectAlt");
  const progressWrap = document.getElementById("batchDownloadProgressWrap");
  const progressText = document.getElementById("batchDownloadProgressText");
  const progressPct = document.getElementById("batchDownloadProgressPct");
  const progressFill = document.getElementById("batchDownloadProgressFill");
  const fallbackBox = document.getElementById("batchDownloadFallbackBox");

  if (fallbackBox) fallbackBox.style.display = "none";
  if (progressWrap) progressWrap.style.display = "block";
  if (btnExec) {
    btnExec.disabled = true;
    btnExec.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Mengunduh Berkas...`;
  }
  if (btnAlt) btnAlt.disabled = true;

  const zipFiles = [];
  const usedNames = new Set();
  let successCount = 0;
  let failCount = 0;
  let outdatedScriptDetected = false;

  for (let i = 0; i < readyEntries.length; i++) {
    if (batchDownloadContext.cancelled) break;

    const entry = readyEntries[i];
    const pct = Math.round((i / readyEntries.length) * 100);
    if (progressText) progressText.textContent = `Mengunduh berkas ${i + 1} dari ${readyEntries.length}: ${entry.archiveName}`;
    if (progressPct) progressPct.textContent = `${pct}%`;
    if (progressFill) progressFill.style.width = `${pct}%`;

    entry.status = "downloading";
    renderBatchDownloadTable();

    try {
      if (entry.hasLocal && entry.item.fileBase64) {
        const bytes = base64ToUint8Array(entry.item.fileBase64);
        const finalName = buildSafeArchiveFileName(
          entry.item,
          batchDownloadContext.type,
          entry.item.fileName || entry.archiveName,
          entry.item.fileMimeType || "",
          usedNames
        );
        entry.archiveName = finalName;
        zipFiles.push({ name: finalName, bytes });
        entry.status = "done";
        successCount++;
      } else if (entry.fileId) {
        const sep = scriptUrl.includes("?") ? "&" : "?";
        const fetchUrl = `${scriptUrl}${sep}action=get_drive_file_base64&file_id=${encodeURIComponent(entry.fileId)}&t=${Date.now()}`;
        const res = await fetch(fetchUrl, { cache: "no-store", redirect: "follow" });
        const rawText = await res.text();
        let json = null;
        try {
          json = JSON.parse(rawText);
        } catch (parseErr) {
          throw new Error("Respons server bukan JSON (pastikan akses Web App 'Anyone')");
        }

        if (json && json.status === "success" && json.base64) {
          const bytes = base64ToUint8Array(json.base64);
          const finalName = buildSafeArchiveFileName(
            entry.item,
            batchDownloadContext.type,
            json.fileName || entry.archiveName,
            json.mimeType || "",
            usedNames
          );
          entry.archiveName = finalName;
          zipFiles.push({ name: finalName, bytes });
          entry.status = "done";
          successCount++;
        } else if (json && json.status === "too_large") {
          entry.status = "too_large";
          failCount++;
        } else {
          const errMsg = (json && json.message) ? String(json.message) : "Gagal mengambil berkas Drive";
          if (errMsg.toLowerCase().includes("aksi tidak dikenal")) {
            outdatedScriptDetected = true;
            entry.status = "ready";
            break;
          }
          entry.errorMsg = errMsg;
          entry.status = "error";
          failCount++;
        }
      }
    } catch (err) {
      console.warn("Gagal mengunduh berkas Drive:", entry.fileId, err);
      entry.errorMsg = err && err.message ? err.message : String(err);
      entry.status = "error";
      failCount++;
    }

    renderBatchDownloadTable();
  }

  if (outdatedScriptDetected) {
    batchDownloadContext.isRunning = false;
    if (progressWrap) progressWrap.style.display = "none";
    if (fallbackBox) fallbackBox.style.display = "block";
    if (btnExec) {
      btnExec.disabled = false;
      btnExec.innerHTML = `<i class="fa-solid fa-file-zipper"></i> Unduh 1 File ZIP (<span id="batchDownloadExecCount">${readyEntries.length}</span> Berkas)`;
    }
    if (btnAlt) btnAlt.disabled = false;
    showToast("Apps Script masih versi lama. Perbarui ke v3.10 atau gunakan tombol 'Unduh Langsung Satu-per-Satu'!", "warning");
    return;
  }

  if (!batchDownloadContext.cancelled && zipFiles.length > 0) {
    if (progressText) progressText.textContent = `Menyusun file ZIP (${zipFiles.length} berkas)...`;
    if (progressPct) progressPct.textContent = `95%`;
    if (progressFill) progressFill.style.width = `95%`;

    const zipBlob = createZipBlob(zipFiles);
    const zipInput = document.getElementById("batchDownloadZipName");
    let zipFileName = (zipInput && zipInput.value.trim()) ? zipInput.value.trim() : `Arsip_Surat_YWKA.zip`;
    zipFileName = zipFileName.replace(/[\\/:*?"<>|]+/g, "_");
    if (!zipFileName.toLowerCase().endsWith(".zip")) zipFileName += ".zip";

    const downloadUrl = URL.createObjectURL(zipBlob);
    const a = document.createElement("a");
    a.href = downloadUrl;
    a.download = zipFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);

    if (progressText) progressText.textContent = `Selesai! ${zipFiles.length} berkas berhasil diunduh dalam ${zipFileName}`;
    if (progressPct) progressPct.textContent = `100%`;
    if (progressFill) progressFill.style.width = `100%`;

    showToast(
      failCount > 0
        ? `✅ ${successCount} berkas berhasil diunduh ke ZIP (${failCount} berkas dilewati/gagal).`
        : `✅ Berhasil mengunduh ${successCount} berkas dalam 1 file ZIP (${zipFileName})!`,
      "success"
    );
  } else if (!batchDownloadContext.cancelled) {
    if (progressWrap) progressWrap.style.display = "none";
    const firstErr = readyEntries.find(e => e.errorMsg)?.errorMsg || "";
    showToast(
      firstErr
        ? `❌ Gagal mengunduh berkas ke ZIP: ${firstErr}`
        : "❌ Tidak ada berkas yang berhasil diunduh ke dalam ZIP.",
      "error"
    );
  }

  batchDownloadContext.isRunning = false;
  if (btnExec) {
    btnExec.disabled = false;
    btnExec.innerHTML = `<i class="fa-solid fa-file-zipper"></i> Unduh 1 File ZIP (<span id="batchDownloadExecCount">${readyEntries.length}</span> Berkas)`;
  }
  if (btnAlt) btnAlt.disabled = false;
}

/**
 * Fallback: Unduh berkas Drive langsung satu per satu (via uc?export=download) tanpa membuka Drive Viewer
 */
function executeBatchDownloadDirectFallback() {
  const readyEntries = (batchDownloadContext.entries || []).filter(e => e.hasSource);
  if (readyEntries.length === 0) {
    showToast("Tidak ada berkas yang siap diunduh!", "warning");
    return;
  }

  showToast(`Memulai unduhan langsung untuk ${readyEntries.length} berkas (izinkan pop-up/multiple downloads jika diminta browser)...`, "info");

  readyEntries.forEach((entry, idx) => {
    setTimeout(() => {
      if (entry.hasLocal && entry.item.fileBase64) {
        const bytes = base64ToUint8Array(entry.item.fileBase64);
        const blob = new Blob([bytes], { type: entry.item.fileMimeType || "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = entry.archiveName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 3000);
      } else if (entry.fileId) {
        const directUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(entry.fileId)}`;
        window.open(directUrl, `_blank`);
      }
      entry.status = "done";
      renderBatchDownloadTable();
    }, idx * 650);
  });
}

/**
 * Inisialisasi Event Listener Modul Download Batch ZIP
 */
function initBatchDownloadModule() {
  const modal = document.getElementById("modalBatchDownload");
  const btnClose = document.getElementById("btnCloseBatchDownloadModal");
  const btnCloseFooter = document.getElementById("btnCloseBatchDownloadFooter");
  const btnKeluar = document.getElementById("btnOpenBatchDownloadKeluar");
  const btnMasuk = document.getElementById("btnOpenBatchDownloadMasuk");
  const btnExec = document.getElementById("btnExecuteBatchDownloadZip");
  const btnAlt = document.getElementById("btnBatchDownloadDirectAlt");
  const btnFallbackDirect = document.getElementById("btnBatchDownloadDirectFallback");
  const btnGoAppsScript = document.getElementById("btnGoToAppsScriptForZip");

  const closeModal = () => {
    if (batchDownloadContext.isRunning) {
      batchDownloadContext.cancelled = true;
    }
    if (modal) modal.classList.remove("show");
  };

  if (btnClose) btnClose.addEventListener("click", closeModal);
  if (btnCloseFooter) btnCloseFooter.addEventListener("click", closeModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }

  if (btnKeluar) btnKeluar.addEventListener("click", () => openBatchDownloadModal("keluar"));
  if (btnMasuk) btnMasuk.addEventListener("click", () => openBatchDownloadModal("masuk"));
  if (btnExec) btnExec.addEventListener("click", () => executeBatchDownloadZip());
  if (btnAlt) btnAlt.addEventListener("click", () => executeBatchDownloadDirectFallback());
  if (btnFallbackDirect) btnFallbackDirect.addEventListener("click", () => executeBatchDownloadDirectFallback());

  if (btnGoAppsScript) {
    btnGoAppsScript.addEventListener("click", () => {
      closeModal();
      switchTab("tab-koneksi");
      setTimeout(() => {
        const area = document.getElementById("appsScriptCodeArea");
        if (area) area.scrollIntoView({ behavior: "smooth" });
      }, 250);
    });
  }
}

window.openBatchDownloadModal = openBatchDownloadModal;
window.executeBatchDownloadZip = executeBatchDownloadZip;
window.initBatchDownloadModule = initBatchDownloadModule;

/**
 * Hapus Berkas Drive yang ada (Kosongkan tautan di Spreadsheet & buang berkas di Drive ke Sampah)
 */
async function handleDeleteExistingDriveFile() {
  const targetId = document.getElementById("uploadModalTargetId")?.value;
  const targetAgenda = document.getElementById("uploadModalTargetAgenda")?.value;
  const targetType = document.getElementById("uploadModalTargetType")?.value || "keluar";
  const targetUrut = document.getElementById("uploadModalTargetUrut")?.value || "";
  const targetRowIndex = document.getElementById("uploadModalTargetRowIndex")?.value || "";
  const modal = document.getElementById("modalUploadRowDrive");
  const btnDelete = document.getElementById("btnDeleteExistingDriveFile");

  const isMasuk = (targetType === "masuk");
  const targetItem = isMasuk
    ? state.suratMasuk.find(m => m.id === targetId || (targetUrut && m.noUrut && String(m.noUrut).trim() === String(targetUrut).trim()) || (targetAgenda && targetAgenda !== "-" && m.noAgenda && m.noAgenda === targetAgenda))
    : state.suratKeluar.find(s => s.id === targetId || s.noAgenda === targetAgenda);

  const oldUrl = targetItem?.driveUrl || (targetItem?.lampiran && targetItem.lampiran.startsWith("http") ? targetItem.lampiran : "");

  if (!confirm("Hapus berkas Google Drive untuk surat ini?\n\nSkema: Link di Spreadsheet akan dikosongkan dan berkas di Google Drive akan dibuang ke Sampah.")) {
    return;
  }

  const origBtnHtml = btnDelete ? btnDelete.innerHTML : "";
  if (btnDelete) {
    btnDelete.disabled = true;
    btnDelete.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menghapus...`;
  }

  try {
    if (state.appsScriptUrl) {
      const payload = {
        action: "delete_lampiran_drive",
        year: state.activeYear || "2026",
        type: targetType,
        no_agenda: targetAgenda,
        no_urut: targetUrut,
        row_index: targetRowIndex,
        old_drive_url: oldUrl
      };

      const res = await fetch(state.appsScriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload)
      });
      const resJson = await res.json();
      if (resJson && resJson.status !== "success") {
        throw new Error(resJson.message || "Gagal menghapus berkas di Apps Script");
      }
    }

    if (isMasuk) {
      if (targetItem) {
        targetItem.driveUrl = "";
        targetItem.lampiran = "Surat Masuk";
        targetItem.status = false;
      }
      localStorage.setItem(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));
      filterSuratMasukData();
    } else {
      if (targetItem) {
        targetItem.driveUrl = "";
        targetItem.lampiran = "Surat Keluar";
        targetItem.status = false;
      }
      localStorage.setItem(getCacheKey("keluar"), JSON.stringify(state.suratKeluar));
      filterSuratKeluarData();
    }

    updateDashboardUI();
    if (modal) modal.classList.remove("show");
    showToast("✅ Berkas berhasil dihapus! Tautan di Spreadsheet telah dikosongkan dan berkas di Google Drive dipindahkan ke Sampah.", "success");
  } catch (err) {
    console.error("Gagal menghapus berkas Drive:", err);
    showToast(`⚠️ Gagal menghapus berkas: ${err.message || err}`, "error");
  } finally {
    if (btnDelete) {
      btnDelete.disabled = false;
      btnDelete.innerHTML = origBtnHtml;
    }
  }
}
window.handleDeleteExistingDriveFile = handleDeleteExistingDriveFile;

window.handleExecuteUploadRowDrive = handleExecuteUploadRowDrive;
window.openBatchUploadModalKeluar = openBatchUploadModalKeluar;
window.removeBatchFile = removeBatchFile;
window.removeBatchItem = removeBatchItem;
window.openBatchEditModalKeluar = openBatchEditModalKeluar;
window.openBatchPrintModal = openBatchPrintModal;
window.removeBatchPrintItem = removeBatchPrintItem;
window.executeBatchPrintDisposisi = executeBatchPrintDisposisi;
window.executeBatchPrintFiles = executeBatchPrintFiles;
window.openDirectPrint = openDirectPrint;
window.openDirectPrintFile = openDirectPrintFile;
window.switchPrintTab = switchPrintTab;
window.executePrintAttachedFile = executePrintAttachedFile;
window.renderBatchEditPreview = renderBatchEditPreview;
window.removeBatchEditItem = removeBatchEditItem;
window.executeBatchEditKeluar = executeBatchEditKeluar;
window.handleSyncDriveToSpreadsheet = handleSyncDriveToSpreadsheet;
window.openDeleteModalKeluar = openDeleteModalKeluar;
window.openDeleteModalMasuk = openDeleteModalMasuk;
window.handleExecuteDeleteRow = handleExecuteDeleteRow;
window.viewDisposisiKeluar = viewDisposisiKeluar;
window.viewDisposisiMasuk = viewDisposisiMasuk;
window.copyText = copyText;
window.changeKeluarPage = changeKeluarPage;
window.changeMasukPage = changeMasukPage;

/**
 * Format Tanggal ke Bahasa Indonesia Panjang (contoh: 22 Oktober 2026)
 */
function formatDateToIndonesianLong(date) {
  if (!date || isNaN(date.getTime())) return "22 Oktober 2026";
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * ===================================================================
 * Modul Fitur: Template Dokumen Kosong (Format Naskah Dinas Resmi)
 * Menyiapkan format draft dokumen resmi sesuai surat/kode yang ditentukan
 * ===================================================================
 */


/**
 * =========================================================================
 * BATCH ACTIONS & SELECTION FOR SURAT MASUK
 * =========================================================================
 */
function updateCheckAllMasukState() {
  const checkAll = document.getElementById("checkAllMasuk");
  if (!checkAll) return;
  const currentSlice = getCurrentMasukSlice();
  if (currentSlice.length === 0) {
    checkAll.checked = false;
    checkAll.indeterminate = false;
    return;
  }
  const selectedInSlice = currentSlice.filter(item => state.selectedMasukIds.has(item.id));
  if (selectedInSlice.length === currentSlice.length) {
    checkAll.checked = true;
    checkAll.indeterminate = false;
  } else if (selectedInSlice.length > 0) {
    checkAll.checked = false;
    checkAll.indeterminate = true;
  } else {
    checkAll.checked = false;
    checkAll.indeterminate = false;
  }
}

function updateBatchMasukBar() {
  const bar = document.getElementById("batchMasukBar");
  const countBadge = document.getElementById("batchMasukCountBadge");
  const printBtnCount = document.getElementById("batchPrintMasukBtnCount");
  const btnCount = document.getElementById("batchMasukBtnCount");
  const deleteBtnCount = document.getElementById("batchDeleteMasukBtnCount");
  if (!bar) return;

  const count = state.selectedMasukIds ? state.selectedMasukIds.size : 0;
  if (countBadge) countBadge.textContent = count;
  if (printBtnCount) printBtnCount.textContent = count;
  if (btnCount) btnCount.textContent = count;
  if (deleteBtnCount) deleteBtnCount.textContent = count;

  const waBtnCount = document.getElementById("batchWaMasukBtnCount");
  if (waBtnCount) waBtnCount.textContent = count;

  const downloadBtnCount = document.getElementById("batchDownloadMasukBtnCount");
  if (downloadBtnCount) downloadBtnCount.textContent = count;

  if (count > 0) {
    bar.style.display = "flex";
  } else {
    bar.style.display = "none";
  }
}

/**
 * Eksekusi Hapus Terpilih untuk Surat Masuk
 */
async function executeBatchDeleteMasuk() {
  const selectedCount = state.selectedMasukIds ? state.selectedMasukIds.size : 0;
  if (selectedCount === 0) {
    showToast("Pilih minimal satu surat masuk yang ingin dihapus!", "warning");
    return;
  }

  const konfirmasi = confirm(
    `PERINGATAN HAPUS TERPILIH (SELECTED):\n\nApakah Anda yakin ingin menghapus ${selectedCount} surat masuk terpilih?\n\n` +
    `• Isi data surat di Sheet SURAT MASUK 2026 (sesuai No. Agenda / No. Urut) akan dikosongkan tanpa menggeser nomor urut tabel.\n` +
    `• Berkas Google Drive yang terhubung pada link masing-masing surat juga akan dipindahkan ke Sampah.\n\n` +
    `Lanjutkan penghapusan?`
  );
  if (!konfirmasi) return;

  const btnDelete = document.getElementById("btnBatchDeleteMasuk");
  const origBtnText = btnDelete ? btnDelete.innerHTML : "";
  if (btnDelete) {
    btnDelete.disabled = true;
    btnDelete.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menghapus (${selectedCount})...`;
  }

  const selectedIds = Array.from(state.selectedMasukIds);
  const selectedItems = selectedIds.map(id => state.suratMasuk.find(m => m.id === id)).filter(Boolean);
  const deletedIdSet = new Set();
  let successCount = 0;
  let failCount = 0;

  if (state.appsScriptUrl && selectedItems.length > 0) {
    const itemsPayload = selectedItems.map(item => ({
      id: item.id,
      no_agenda: String(item.noAgenda || "").trim(),
      no_urut: String(item.noUrut || "").trim(),
      row_index: item.rowIndex ? parseInt(item.rowIndex, 10) : -1,
      drive_url: item.driveUrl || (hasDriveFileAttached(item) ? getDriveLinkHref(item, "masuk") : ""),
      delete_all_matching: false
    }));

    const batchRes = await postToAppsScript({
      action: "delete_batch_surat_masuk",
      items: itemsPayload
    });

    if (batchRes && batchRes.success) {
      const results = Array.isArray(batchRes.data?.results) ? batchRes.data.results : [];
      if (results.length > 0) {
        results.forEach(r => {
          if (r.success && r.id) {
            deletedIdSet.add(r.id);
            successCount++;
          } else {
            failCount++;
          }
        });
      } else {
        selectedItems.forEach(it => deletedIdSet.add(it.id));
        successCount = selectedItems.length;
      }
    } else if (batchRes && (batchRes.message || "").includes("Aksi tidak dikenali")) {
      // Fallback jika Apps Script di server masih versi lama (belum mendukung delete_batch_surat_masuk)
      for (let i = 0; i < selectedItems.length; i++) {
        const item = selectedItems[i];
        if (btnDelete) {
          btnDelete.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Menghapus ${i + 1}/${selectedItems.length}...`;
        }
        const res = await postToAppsScript({
          action: "delete_surat_masuk",
          no_agenda: String(item.noAgenda || "").trim(),
          no_urut: String(item.noUrut || "").trim(),
          row_index: item.rowIndex ? parseInt(item.rowIndex, 10) : -1,
          drive_url: item.driveUrl || (hasDriveFileAttached(item) ? getDriveLinkHref(item, "masuk") : ""),
          delete_all_matching: false,
          id: item.id
        });
        if (res && res.success) {
          deletedIdSet.add(item.id);
          successCount++;
        } else {
          failCount++;
        }
      }
    } else {
      failCount = selectedItems.length;
      showToast(`⚠️ Gagal menghapus batch di Spreadsheet: ${batchRes?.message || "Periksa koneksi Apps Script"}`, "error");
    }
  } else {
    selectedItems.forEach(it => deletedIdSet.add(it.id));
    successCount = selectedItems.length;
  }

  if (deletedIdSet.size > 0) {
    state.suratMasuk = state.suratMasuk.filter(m => !deletedIdSet.has(m.id));
    deletedIdSet.forEach(id => state.selectedMasukIds.delete(id));

    safeLocalStorageSet(getCacheKey("masuk"), JSON.stringify(state.suratMasuk));

    const unsyncedMasukKey = getUnsyncedKey("masuk");
    const unsyncedList = JSON.parse(localStorage.getItem(unsyncedMasukKey) || "[]");
    const updatedUnsynced = unsyncedList.filter(m => !deletedIdSet.has(m.id));
    safeLocalStorageSet(unsyncedMasukKey, JSON.stringify(updatedUnsynced));
  }

  if (btnDelete) {
    btnDelete.disabled = false;
    btnDelete.innerHTML = origBtnText;
  }

  filterSuratMasukData();
  updateDashboardUI();
  updateBatchMasukBar();
  updateCheckAllMasukState();

  if (failCount > 0 && successCount === 0) {
    showToast(`⚠️ Gagal menghapus ${failCount} surat masuk terpilih dari Spreadsheet.`, "error");
  } else if (failCount > 0) {
    showToast(`⚠️ ${successCount} surat masuk dikosongkan, ${failCount} gagal diproses di Spreadsheet.`, "warning");
  } else {
    showToast(`✅ Berhasil mengosongkan ${successCount} data surat masuk di Spreadsheet & menghapus file Google Drive terkait!`, "success");
  }

  if (deletedIdSet.size > 0 && state.appsScriptUrl) {
    loadDataFromSpreadsheet().catch(err => console.warn("Sync update setelah batch hapus masuk:", err));
  }
}

function getCurrentMasukSlice() {
  const page = state.pagination.masukPage;
  const perPage = state.pagination.masukPerPage;
  const start = (page - 1) * perPage;
  const end = Math.min(start + perPage, state.filteredMasuk.length);
  return state.filteredMasuk.slice(start, end);
}

/**
 * =========================================================================
 * MODUL FITUR: BATCH PRINT (CETAK MASSAL SURAT KELUAR & SURAT MASUK)
 * =========================================================================
 */

/**
 * Buka Modal Batch Print
 * @param {string} type 'keluar' atau 'masuk'
 * @param {Array<string>|null} targetIds Daftar ID surat spesifik (opsional)
 */
function openBatchPrintModal(type = "keluar", targetIds = null) {
  state.batchPrintType = type;
  const isMasuk = (type === "masuk");
  let itemsToPrint = [];

  if (targetIds && targetIds.length > 0) {
    itemsToPrint = targetIds.map(id => {
      return isMasuk ? state.suratMasuk.find(m => m.id === id) : state.suratKeluar.find(k => k.id === id);
    }).filter(Boolean);
  } else {
    const selectedIds = isMasuk ? state.selectedMasukIds : state.selectedKeluarIds;
    if (selectedIds && selectedIds.size > 0) {
      itemsToPrint = Array.from(selectedIds).map(id => {
        return isMasuk ? state.suratMasuk.find(m => m.id === id) : state.suratKeluar.find(k => k.id === id);
      }).filter(Boolean);
    } else {
      // Jika belum ada yang diceklis: otomatis ambil surat di halaman yang sedang aktif
      const currentSlice = isMasuk ? getCurrentMasukSlice() : getCurrentKeluarSlice();
      if (currentSlice.length > 0) {
        itemsToPrint = [...currentSlice];
        currentSlice.forEach(item => {
          if (isMasuk) state.selectedMasukIds.add(item.id);
          else state.selectedKeluarIds.add(item.id);
        });
        if (isMasuk) {
          renderSuratMasukTable();
          updateBatchMasukBar();
        } else {
          renderSuratKeluarTable();
          updateBatchKeluarBar();
        }
        showToast(`Otomatis memuat ${itemsToPrint.length} surat pada halaman ini ke antrean cetak.`, "info");
      }
    }
  }

  if (itemsToPrint.length === 0) {
    showToast(`Tidak ada ${isMasuk ? "surat masuk" : "surat keluar"} yang dapat dicetak!`, "warning");
    return;
  }

  state.batchPrintItems = itemsToPrint;

  // Set mode default: disposisi
  setBatchPrintMode("disposisi");
  renderBatchPrintItemsTable();

  const modal = document.getElementById("modalBatchPrint");
  if (modal) modal.classList.add("show");
}

/**
 * Ganti mode cetak antara lembar disposisi dan berkas lampiran
 */
function setBatchPrintMode(mode) {
  state.batchPrintMode = mode;
  const optDisposisi = document.getElementById("optBatchDisposisi");
  const optBerkas = document.getElementById("optBatchBerkas");
  const cardDisposisi = document.getElementById("cardOptionDisposisi");
  const cardBerkas = document.getElementById("cardOptionBerkas");
  const btnPrintDisposisi = document.getElementById("btnExecuteBatchPrintDisposisi");
  const btnPrintFiles = document.getElementById("btnExecuteBatchPrintFiles");

  if (mode === "berkas") {
    if (optBerkas) optBerkas.checked = true;
    if (cardDisposisi) cardDisposisi.classList.remove("active");
    if (cardBerkas) cardBerkas.classList.add("active");
    if (btnPrintDisposisi) btnPrintDisposisi.style.display = "none";
    if (btnPrintFiles) btnPrintFiles.style.display = "inline-flex";
  } else {
    if (optDisposisi) optDisposisi.checked = true;
    if (cardDisposisi) cardDisposisi.classList.add("active");
    if (cardBerkas) cardBerkas.classList.remove("active");
    if (btnPrintDisposisi) btnPrintDisposisi.style.display = "inline-flex";
    if (btnPrintFiles) btnPrintFiles.style.display = "none";
  }
}

/**
 * Render tabel daftar surat yang ada di antrean batch print
 */
function renderBatchPrintItemsTable() {
  const tbody = document.getElementById("tbodyBatchPrintItems");
  const scopeBadge = document.getElementById("batchPrintScopeBadge");
  const countDisposisi = document.getElementById("batchPrintDisposisiCount");
  const countFile = document.getElementById("batchPrintFileCount");
  if (!tbody) return;

  const items = state.batchPrintItems || [];
  const total = items.length;
  const isMasuk = (state.batchPrintType === "masuk");

  let hasFileCount = 0;
  items.forEach(item => {
    if (hasDriveFileAttached(item)) hasFileCount++;
  });

  if (scopeBadge) scopeBadge.textContent = `${total} Surat Terpilih`;
  if (countDisposisi) countDisposisi.textContent = total;
  if (countFile) countFile.textContent = hasFileCount;

  if (total === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 30px; color: #94a3b8;">
          <i class="fa-solid fa-file-circle-question" style="font-size: 28px; margin-bottom: 8px;"></i>
          <p>Antrean cetak kosong. Silakan tambahkan surat yang ingin dicetak.</p>
        </td>
      </tr>
    `;
    return;
  }

  let html = "";
  items.forEach((item, idx) => {
    const hasFile = hasDriveFileAttached(item);
    const agendaText = isMasuk ? (item.noAgenda || "-") : (item.noAgenda || item.noUrut || "-");
    const tglText = isMasuk ? (item.tglSurat || "-") : (item.tanggal || "-");
    const instansiText = isMasuk ? (item.dari || "-") : (item.kepada || "-");

    const badgeFile = hasFile
      ? `<span class="badge-tab-pill has-file" style="cursor: pointer;" title="Pratinjau berkas" onclick="openDirectPrintFile('${item.id}', '${state.batchPrintType}')">
           <i class="fa-solid fa-check"></i> Ada Berkas
         </span>`
      : `<span class="badge-tab-pill no-file">
           <i class="fa-solid fa-minus"></i> Tanpa Berkas
         </span>`;

    html += `
      <tr>
        <td style="text-align: center; font-weight: 600; color: #64748b;">${idx + 1}</td>
        <td><span class="nomor-agenda-badge"><strong>${escapeHtml(agendaText)}</strong></span></td>
        <td style="font-size: 13px;">${escapeHtml(item.perihal || "-")}</td>
        <td style="font-size: 12.5px; color: #334155;">${escapeHtml(instansiText)}</td>
        <td style="text-align: center; font-size: 12px;">${escapeHtml(tglText)}</td>
        <td style="text-align: center;">${badgeFile}</td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-outline btn-xs text-danger" title="Hapus dari antrean cetak" onclick="removeBatchPrintItem('${item.id}')">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

/**
 * Hapus 1 item dari antrean batch print
 */
function removeBatchPrintItem(id) {
  state.batchPrintItems = state.batchPrintItems.filter(item => item.id !== id);
  if (state.batchPrintType === "masuk") {
    state.selectedMasukIds.delete(id);
    renderSuratMasukTable();
    updateBatchMasukBar();
  } else {
    state.selectedKeluarIds.delete(id);
    renderSuratKeluarTable();
    updateBatchKeluarBar();
  }
  renderBatchPrintItemsTable();
}

/**
 * Eksekusi Cetak Massal Lembar Disposisi / Agenda Resmi
 */
function executeBatchPrintDisposisi() {
  const items = state.batchPrintItems || [];
  if (items.length === 0) {
    showToast("Pilih minimal satu surat untuk dicetak!", "warning");
    return;
  }

  const isMasuk = (state.batchPrintType === "masuk");
  const printArea = document.getElementById("batchPrintArea");
  if (!printArea) return;

  // Bangun naskah lembar disposisi resmi untuk SETIAP surat
  let html = "";
  items.forEach(item => {
    const tipeSurat = isMasuk ? "Surat Masuk" : "Surat Keluar";
    const noUrut = isMasuk ? (item.noUrut || item.noAgenda || "-") : (item.noAgenda || item.noUrut || "-");
    const noLengkap = isMasuk ? (item.noAgenda || "-") : (item.nomorLengkap || "-");
    const tglSurat = isMasuk
      ? (item.tglSurat + (item.tglMasuk ? " (Diterima: " + item.tglMasuk + ")" : ""))
      : (item.tanggal || "-");
    const petugas = isMasuk ? (item.keterangan || "-") : (item.petugas || "-");
    const dari = item.dari || "-";
    const kepada = item.kepada || "-";
    const perihal = item.perihal || "-";

    html += `
      <div class="disposisi-card page-break">
        <div class="disposisi-header" style="display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 14px;">
          <img src="logo-ywka.png" alt="Logo SMAS YWKA Bandung" style="width: 58px; height: 58px; object-fit: contain;">
          <div class="disposisi-school" style="text-align: left;">
            <div style="font-size: 13px; font-weight: 700; color: #1e293b; letter-spacing: 0.5px;">YAYASAN WANITA KERETA API</div>
            <h2 style="font-size: 19px; font-weight: 900; color: #002b80; margin: 1px 0;">SMAS YWKA BANDUNG</h2>
            <p style="font-size: 11px; margin: 1px 0;">Jl. Elang II No. 3, Garuda, Kec. Andir, Kota Bandung, Jawa Barat</p>
            <small style="font-size: 10px; color: #64748b;">Akreditasi: A | NSS: 302026002008 | NPSN: 20219736 | Telp: (022) 6011740</small>
          </div>
        </div>
        <div class="disposisi-divider"></div>
        <h3 class="disposisi-title">LEMBAR AGENDA SURAT (${tipeSurat.toUpperCase()})</h3>

        <table class="disposisi-table">
          <tr>
            <td class="dt-label">Tipe Surat</td>
            <td class="dt-val">${escapeHtml(tipeSurat)}</td>
            <td class="dt-label">No. Agenda</td>
            <td class="dt-val font-bold stat-mono">${escapeHtml(noUrut)}</td>
          </tr>
          <tr>
            <td class="dt-label">Nomor Surat Lengkap</td>
            <td class="dt-val font-bold stat-mono" colspan="3">${escapeHtml(noLengkap)}</td>
          </tr>
          <tr>
            <td class="dt-label">Tanggal Surat</td>
            <td class="dt-val">${escapeHtml(tglSurat)}</td>
            <td class="dt-label">Petugas / PIC</td>
            <td class="dt-val">${escapeHtml(petugas)}</td>
          </tr>
          <tr>
            <td class="dt-label">Dari</td>
            <td class="dt-val" colspan="3">${escapeHtml(dari)}</td>
          </tr>
          <tr>
            <td class="dt-label">Kepada / Ditujukan</td>
            <td class="dt-val" colspan="3">${escapeHtml(kepada)}</td>
          </tr>
          <tr>
            <td class="dt-label">Prihal / Isi Ringkasan</td>
            <td class="dt-val font-bold" colspan="3">${escapeHtml(perihal)}</td>
          </tr>
          <tr>
            <td class="dt-label">Instruksi / Catatan Disposisi</td>
            <td class="dt-val dt-notes" colspan="3">
              <div class="checkbox-row">
                <span>[ ] Tindak Lanjuti Segera</span>
                <span>[ ] Hadiri / Wakili</span>
                <span>[ ] Buatkan Balasan</span>
                <span>[ ] Arsipkan di Drive</span>
              </div>
              <div class="signature-space">
                <span>Catatan: _________________________________________________</span>
                <div class="sig-box">
                  <p>Kepala SMA YWKA Bandung,</p>
                  <div style="height: 45px;"></div>
                  <strong>Syarif Hasanudin, S.Pd., Gr., M.M.</strong>
                </div>
              </div>
            </td>
          </tr>
        </table>
      </div>
    `;
  });

  printArea.innerHTML = html;
  document.body.classList.add("printing-batch");

  // Jalankan dialog print browser
  setTimeout(() => {
    window.print();
  }, 150);

  // Bersihkan setelah pencetakan selesai
  const cleanup = () => {
    document.body.classList.remove("printing-batch");
    printArea.innerHTML = "";
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
}

/**
 * Eksekusi Cetak Antrean Berkas Lampiran / Scan
 */
function executeBatchPrintFiles() {
  const items = state.batchPrintItems || [];
  const filesToPrint = items.filter(item => hasDriveFileAttached(item));

  if (filesToPrint.length === 0) {
    showToast("Tidak ada surat terpilih yang memiliki berkas lampiran!", "warning");
    return;
  }

  showToast(`Mempersiapkan pencetakan untuk ${filesToPrint.length} berkas lampiran...`, "info");

  // Buka popup antrean cetak atau buka jendela preview cetak untuk berkas pertama dan selanjutnya
  filesToPrint.forEach((item, idx) => {
    const rawUrl = getDriveLinkHref(item, state.batchPrintType || "keluar");
    const embedUrl = getGoogleDriveEmbedUrl(rawUrl);

    setTimeout(() => {
      window.open(embedUrl, `CetakBerkas_${idx}`, "width=960,height=800,menubar=no,toolbar=no,scrollbars=yes");
    }, idx * 600); // Beri jeda 600ms agar browser tidak memblokir multiple popups
  });

  showToast(`Berhasil membuka ${filesToPrint.length} jendela pratinjau berkas siap cetak!`, "success");
}

function initTemplateKosong() {
  const btnTop = document.getElementById("btnOpenTopTemplateKosong");
  const btnResult = document.getElementById("btnOpenTemplateKosong");
  const btnClose = document.getElementById("btnCloseModalTemplateKosong");
  const btnCloseFooter = document.getElementById("btnCloseTplKosongFooter");
  const btnPrint = document.getElementById("btnPrintTplKosongDoc");
  const btnCopy = document.getElementById("btnCopyTplKosongText");
  const btnDownloadWord = document.getElementById("btnDownloadWordTplKosong");
  const modal = document.getElementById("modalTemplateKosong");

  if (btnTop) {
    btnTop.addEventListener("click", () => openTemplateKosongModal());
  }
  if (btnResult) {
    btnResult.addEventListener("click", () => openTemplateKosongModal());
  }
  if (btnClose && modal) {
    btnClose.addEventListener("click", () => modal.classList.remove("show"));
  }
  if (btnCloseFooter && modal) {
    btnCloseFooter.addEventListener("click", () => modal.classList.remove("show"));
  }
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("show");
    });
  }

  if (btnPrint) {
    btnPrint.addEventListener("click", () => {
      document.body.classList.add("printing-template");
      setTimeout(() => {
        window.print();
        setTimeout(() => {
          document.body.classList.remove("printing-template");
        }, 500);
      }, 80);
    });
  }

  if (btnCopy) {
    btnCopy.addEventListener("click", () => {
      const sheet = document.getElementById("tplKosongSheet");
      if (!sheet) return;
      const text = sheet.innerText || sheet.textContent;
      copyText(text, "✅ Teks naskah format dokumen kosong berhasil disalin ke clipboard!");
    });
  }

  if (btnDownloadWord) {
    btnDownloadWord.addEventListener("click", () => {
      const nomor = document.getElementById("tplDocNomor")?.textContent || "Surat_Dinas_YWKA";
      const cleanNomor = nomor.replace(/[/\\?%*:|"<>]/g, "_");
      downloadLetterAsWord(`Template_${cleanNomor}`, "tplKosongSheet");
    });
  }
}

/**
 * Membuka Modal Template Dokumen Kosong dengan format terstruktur
 */
function openTemplateKosongModal() {
  const modal = document.getElementById("modalTemplateKosong");
  if (!modal) return;

  // 1. Ambil data dari form Generator Surat Keluar
  const selKode = document.getElementById("genKodeKlasifikasi");
  const customKode = document.getElementById("genCustomKode");
  let kodeVal = selKode ? selKode.value : "421.3";
  if (kodeVal === "custom" && customKode && customKode.value.trim()) {
    kodeVal = customKode.value.trim();
  }

  const fullNumber = document.getElementById("previewFullNumber")?.textContent || "421.3/609/SMA YWKA/TU/X/2026";
  const inputTgl = document.getElementById("genTanggalSurat")?.value;
  let formattedDateIndo = "27 Oktober 2026";
  if (inputTgl) {
    const parts = inputTgl.split("-");
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      formattedDateIndo = formatDateToIndonesianLong(d);
    }
  }

  const perihalInput = document.getElementById("genPerihal")?.value.trim() || "";
  const kepadaInput = document.getElementById("genKepada")?.value.trim() || "";
  const dariInput = document.getElementById("genDari")?.value.trim() || "Syarif Hasanudin, S.Pd., Gr., M.M.";

  // 2. Set Metadata Dokumen
  const elBadge = document.getElementById("tplDocJenisBadge");
  const elNomor = document.getElementById("tplDocNomor");
  const elPerihal = document.getElementById("tplDocPerihal");
  const elTitiTop = document.getElementById("tplDocTitiMangsaTop");
  const elTitiBottom = document.getElementById("tplDocTitiMangsaBottom");
  const elKepada = document.getElementById("tplDocKepada");
  const elNamaSig = document.getElementById("tplDocNamaSig");
  const titleBox = document.getElementById("tplDocCenterTitleBox");
  const titleCenter = document.getElementById("tplDocCenterTitle");
  const titleNomor = document.getElementById("tplDocCenterNomor");
  const contentEl = document.getElementById("tplDocContent");

  if (elNomor) elNomor.textContent = fullNumber;
  if (elTitiTop) elTitiTop.textContent = `Bandung, ${formattedDateIndo}`;
  if (elTitiBottom) elTitiBottom.textContent = `Bandung, ${formattedDateIndo}`;
  if (elNamaSig) elNamaSig.textContent = dariInput;

  // 3. Bangun Format Kerangka Draft Berdasarkan Kode
  let labelKode = "Surat Umum";
  let defaultPerihal = perihalInput || "Undangan Rapat Dinas Sekolah";
  let defaultKepada = kepadaInput || "Bapak/Ibu Guru & Karyawan SMAS YWKA Bandung";
  let showCenterTitle = false;
  let centerTitleText = "SURAT DINAS";
  let bodyHtml = "";

  if (kodeVal.startsWith("421.6")) {
    labelKode = "421.6 - Surat Pelepasan / Wisuda";
    defaultPerihal = perihalInput || "Undangan & Pemberitahuan Wisuda / Pelepasan Siswa Kelas XII";
    defaultKepada = kepadaInput || "Orang Tua / Wali Siswa Kelas XII SMAS YWKA Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Sehubungan dengan telah berakhirnya masa studi peserta didik Kelas XII Tahun Ajaran 2025/2026, bersama ini Kepala SMAS YWKA Bandung mengundang Bapak/Ibu Orang Tua/Wali Murid untuk menghadiri acara <strong>Pelepasan & Wisuda Siswa Kelas XII</strong> yang akan dilaksanakan pada:
      </p>
      <p style="margin-left: 20px;">
        <strong>Hari / Tanggal</strong> : [Hari, Tanggal Pelaksanaan]<br>
        <strong>Waktu</strong> : 08.00 WIB s/d Selesai<br>
        <strong>Tempat</strong> : [Gedung Graha YWKA / Hotel Grand Pasundan Bandung]<br>
        <strong>Pakaian</strong> : Formal / Bebas Rapi
      </p>
      <p>
        Mengingat pentingnya agenda tersebut, kami sangat mengharapkan kehadiran Bapak/Ibu tepat pada waktunya.
      </p>
      <p>
        Demikian undangan ini kami sampaikan, atas perhatian dan kehadiran Bapak/Ibu, kami ucapkan terima kasih.
      </p>
    `;
  } else if (kodeVal.startsWith("421.71")) {
    labelKode = "421.71 - Kegiatan Reuni / Karya Wisata";
    defaultPerihal = perihalInput || "Pemberitahuan Kegiatan Karya Wisata & Kunjungan Edukasi";
    defaultKepada = kepadaInput || "Orang Tua / Wali Siswa SMAS YWKA Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Dalam rangka memperluas wawasan keilmuan, kepemimpinan, dan pengalaman belajar kontekstual siswa di luar kelas, SMAS YWKA Bandung akan menyelenggarakan kegiatan <strong>Karya Wisata & Kunjungan Edukasi</strong> dengan rincian sebagai berikut:
      </p>
      <p style="margin-left: 20px;">
        <strong>Hari / Tanggal</strong> : [Hari, Tanggal Pelaksanaan]<br>
        <strong>Tujuan Kunjungan</strong> : [Destinasi Kunjungan Edukasi / PT. KAI / Museum]<br>
        <strong>Peserta</strong> : Siswa-Siswi Kelas [X / XI] Beserta Guru Pendamping<br>
        <strong>Titik Kumpul</strong> : Kampus SMAS YWKA Bandung (Pukul 06.30 WIB)
      </p>
      <p>
        Demikian pemberitahuan ini kami sampaikan. Atas perhatian, dukungan, dan kerja sama Bapak/Ibu Orang Tua/Wali Siswa, kami ucapkan terima kasih.
      </p>
    `;
  } else if (kodeVal.startsWith("421.7")) {
    labelKode = "421.7 - Kegiatan Siswa (Dispensasi / Lomba / Ekskul)";
    defaultPerihal = perihalInput || "Permohonan Dispensasi Belajar Siswa Mengikuti Lomba";
    defaultKepada = kepadaInput || "Bapak/Ibu Guru Mata Pelajaran SMAS YWKA Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Sehubungan dengan keikutsertaan peserta didik SMAS YWKA Bandung pada kegiatan kompetisi / kegiatan kesiswaan [Nama Kegiatan / Lomba], bersama ini kami memohon izin dispensasi belajar bagi siswa-siswi berikut:
      </p>
      <table class="letter-table-formal">
        <thead>
          <tr>
            <th style="width: 35px; text-align: center;">No</th>
            <th>Nama Lengkap Siswa</th>
            <th style="width: 140px; text-align: center;">Kelas / NISN</th>
            <th>Cabang Lomba / Keterangan</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="text-align: center;">1</td>
            <td><strong>[Nama Lengkap Siswa 1]</strong></td>
            <td style="text-align: center;">[Kelas / NISN]</td>
            <td>[Cabang Kegiatan / Peserta]</td>
          </tr>
          <tr>
            <td style="text-align: center;">2</td>
            <td><strong>[Nama Lengkap Siswa 2]</strong></td>
            <td style="text-align: center;">[Kelas / NISN]</td>
            <td>[Cabang Kegiatan / Peserta]</td>
          </tr>
          <tr>
            <td style="text-align: center;">3</td>
            <td><strong>[Nama Lengkap Siswa 3]</strong></td>
            <td style="text-align: center;">[Kelas / NISN]</td>
            <td>[Cabang Kegiatan / Peserta]</td>
          </tr>
        </tbody>
      </table>
      <p>
        Kegiatan tersebut akan dilaksanakan pada hari <strong>[Hari, Tanggal]</strong> bertempat di <strong>[Lokasi Lomba / Kegiatan]</strong>. Kami mohon agar ketidakhadiran siswa bersangkutan selama jam pelajaran tidak diperhitungkan sebagai alpa.
      </p>
      <p>
        Demikian surat dispensasi ini kami sampaikan, atas izin dan kerja sama yang baik, kami ucapkan terima kasih.
      </p>
    `;
  } else if (kodeVal.startsWith("422.1")) {
    labelKode = "422.1 - PPDB dan MPLS";
    defaultPerihal = perihalInput || "Surat Tugas Panitia Pelaksana PPDB & MPLS Tahun Ajaran 2026/2027";
    defaultKepada = kepadaInput || "Bapak/Ibu Guru & Staf Tata Usaha Terlampir";
    showCenterTitle = true;
    centerTitleText = "SURAT TUGAS";
    bodyHtml = `
      <p class="no-indent">Yang bertanda tangan di bawah ini:</p>
      <p style="margin-left: 20px;">
        <strong>Nama</strong> : Syarif Hasanudin, S.Pd., Gr., M.M.<br>
        <strong>Jabatan</strong> : Kepala SMAS YWKA Bandung
      </p>
      <p>
        Dengan ini memberikan tugas kedinasan kepada Bapak/Ibu Guru dan Tenaga Kependidikan untuk bertindak sebagai <strong>Panitia Pelaksana Kegiatan PPDB & MPLS Tahun Ajaran 2026/2027</strong> yang bertugas mempersiapkan administrasi, sosialisasi, dan pembimbingan peserta didik baru.
      </p>
      <p>
        Surat tugas ini berlaku sejak tanggal ditetapkan sampai dengan berakhirnya seluruh rangkaian kegiatan PPDB & MPLS. Harap dilaksanakan dengan penuh dedikasi dan rasa tanggung jawab.
      </p>
      <p>
        Demikian surat tugas ini dibuat untuk dapat dipergunakan sebagaimana mestinya.
      </p>
    `;
  } else if (kodeVal.startsWith("422.3")) {
    labelKode = "422.3 - Pengumuman Hari Libur";
    defaultPerihal = perihalInput || "Pemberitahuan Hari Libur Nasional & Cuti Bersama";
    defaultKepada = kepadaInput || "Bapak/Ibu Orang Tua/Wali Murid & Guru SMAS YWKA Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Menindaklanjuti Surat Keputusan Bersama (SKB) tentang Hari Libur Nasional dan Cuti Bersama serta Kalender Pendidikan Tahun Ajaran 2025/2026, bersama ini Kepala SMAS YWKA Bandung menyampaikan informasi libur sekolah:
      </p>
      <p style="margin-left: 20px;">
        1. <strong>Mulai Libur</strong> : [Hari, Tanggal Dimulainya Libur]<br>
        2. <strong>Masuk Kembali KBM</strong> : [Hari, Tanggal Mulai Masuk Sekolah]<br>
        3. <strong>Agenda Saat Masuk</strong> : Kegiatan Belajar Mengajar (KBM) berjalan seperti biasa sesuai jadwal pelajaran.
      </p>
      <p>
        Selama masa libur, kami menghimbau kepada orang tua/wali murid agar senantiasa membimbing putra-putrinya untuk mengisi waktu dengan kegiatan yang positif serta menjaga kesehatan dan keselamatan.
      </p>
      <p>
        Demikian pemberitahuan ini kami sampaikan. Atas perhatian dan kerja sama yang baik, kami ucapkan terima kasih.
      </p>
    `;
  } else if (kodeVal.startsWith("422.5")) {
    labelKode = "422.5 - Beasiswa / Pelajar Teladan";
    defaultPerihal = perihalInput || "Surat Keterangan Rekomendasi Siswa Penerima Beasiswa";
    defaultKepada = kepadaInput || "Pimpinan Lembaga / Instansi Penyelenggara Beasiswa";
    showCenterTitle = true;
    centerTitleText = "SURAT KETERANGAN REKOMENDASI";
    bodyHtml = `
      <p class="no-indent">Yang bertanda tangan di bawah ini Kepala SMAS YWKA Bandung dengan ini menerangkan bahwa:</p>
      <p style="margin-left: 20px;">
        <strong>Nama Siswa</strong> : [Nama Lengkap Siswa]<br>
        <strong>NIS / NISN</strong> : [Nomor Induk Siswa / NISN]<br>
        <strong>Kelas</strong> : [Kelas Siswa]<br>
        <strong>Tempat, Tgl Lahir</strong> : [Tempat, Tanggal Lahir]<br>
        <strong>Nama Orang Tua</strong> : [Nama Ayah / Ibu]
      </p>
      <p>
        Adalah benar siswa aktif yang sedang menempuh pendidikan di SMAS YWKA Bandung Tahun Pelajaran 2025/2026, berkelakuan baik, serta memiliki rekam jejak prestasi akademik yang memuaskan.
      </p>
      <p>
        Surat keterangan ini diterbitkan sebagai rekomendasi permohonan <strong>Bantuan Beasiswa Pendidikan</strong>. Demikian surat keterangan ini kami buat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.
      </p>
    `;
  } else if (kodeVal.startsWith("423.5")) {
    labelKode = "423.5 - Kegiatan Kurikulum";
    defaultPerihal = perihalInput || "Pemberitahuan Pelaksanaan Supervisi Akademik & Kurikulum Merdeka";
    defaultKepada = kepadaInput || "Bapak/Ibu Guru Mata Pelajaran SMAS YWKA Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Dalam rangka penjaminan mutu proses pembelajaran dan penguatan implementasi Kurikulum Merdeka di lingkungan SMAS YWKA Bandung, bersama ini disampaikan jadwal pelaksanaan kegiatan supervisi dan telaah modul ajar:
      </p>
      <p style="margin-left: 20px;">
        <strong>Waktu Pelaksanaan</strong> : [Rentang Tanggal Pelaksanaan]<br>
        <strong>Sasaran</strong> : Seluruh Guru Mata Pelajaran Kelas X, XI, dan XII<br>
        <strong>Dokumen Persiapan</strong> : Modul Ajar, Alur Tujuan Pembelajaran (ATP), dan Instrumen Asesmen
      </p>
      <p>
        Mohon Bapak/Ibu guru dapat mempersiapkan perangkat administrasi pembelajaran dengan sebaik-baiknya.
      </p>
      <p>
        Demikian surat ini kami sampaikan, atas kerja sama yang baik kami ucapkan terima kasih.
      </p>
    `;
  } else if (kodeVal.startsWith("423.7")) {
    labelKode = "423.7 - Ujian / Asesmen (PAT, PAS, UTS, PSAJ, ASTS)";
    defaultPerihal = perihalInput || "Surat Edaran Pelaksanaan Asesmen Sumatif Akhir Jenjang (PSAJ) / Ujian";
    defaultKepada = kepadaInput || "Orang Tua / Wali Siswa SMAS YWKA Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Berdasarkan program kerja Kurikulum SMAS YWKA Bandung Tahun Pelajaran 2025/2026, bersama ini kami memberitahukan kepada Bapak/Ibu Orang Tua/Wali Murid bahwa pelaksanaan <strong>Asesmen Sumatif / Ujian Sekolah</strong> akan diselenggarakan pada:
      </p>
      <p style="margin-left: 20px;">
        <strong>Hari / Tanggal</strong> : [Hari, Tanggal Dimulai] s/d [Hari, Tanggal Selesai]<br>
        <strong>Waktu</strong> : 07.30 WIB s/d Selesai<br>
        <strong>Metode Asesmen</strong> : Computer Based Test (CBT) & Paper Based<br>
        <strong>Syarat Peserta</strong> : Telah menyelesaikan administrasi kehadiran dan membawa kartu ujian.
      </p>
      <p>
        Kami mohon kerja sama Bapak/Ibu untuk senantiasa mendampingi putra-putrinya belajar di rumah agar dapat mengikuti ujian dengan lancar dan memperoleh hasil yang optimal.
      </p>
      <p>
        Demikian pemberitahuan ini kami sampaikan, atas perhatian dan kerja samanya kami ucapkan terima kasih.
      </p>
    `;
  } else if (kodeVal.startsWith("425.11") || kodeVal.startsWith("425.2") || kodeVal.startsWith("425.3")) {
    labelKode = `${kodeVal} - Sarana & Prasarana Sekolah`;
    defaultPerihal = perihalInput || "Permohonan Pengadaan / Pemeliharaan Sarana dan Prasarana Sekolah";
    defaultKepada = kepadaInput || "Pengurus Yayasan Wanita Kereta Api (YWKA) Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Sehubungan dengan program pemeliharaan berkala sarana dan prasarana penunjang kegiatan belajar mengajar di SMAS YWKA Bandung, bersama ini kami mengajukan permohonan pengadaan / pemeliharaan fasilitas sekolah sebagai berikut:
      </p>
      <table class="letter-table-formal">
        <thead>
          <tr>
            <th style="width: 35px; text-align: center;">No</th>
            <th>Uraian Sarana / Prasarana</th>
            <th style="width: 100px; text-align: center;">Volume / Unit</th>
            <th>Keperluan / Ruangan</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="text-align: center;">1</td>
            <td>[Uraian Sarana / Perlengkapan / Perbaikan 1]</td>
            <td style="text-align: center;">[... Unit / Pcs]</td>
            <td>[Ruang Kelas / Laboratorium / TU]</td>
          </tr>
          <tr>
            <td style="text-align: center;">2</td>
            <td>[Uraian Sarana / Perlengkapan / Perbaikan 2]</td>
            <td style="text-align: center;">[... Unit / Pcs]</td>
            <td>[Ruang Guru / Perpustakaan]</td>
          </tr>
        </tbody>
      </table>
      <p>
        Besar harapan kami kiranya permohonan ini dapat dipertimbangkan dan direalisasikan demi kenyamanan serta kelancaran operasional pendidikan di sekolah.
      </p>
      <p>
        Demikian permohonan ini kami sampaikan, atas perhatian dan dukungan dari Bapak/Ibu Pengurus Yayasan, kami ucapkan terima kasih.
      </p>
    `;
  } else {
    // 421.3 atau Kustom Umum
    labelKode = `${kodeVal} - Surat Dinas Umum`;
    defaultPerihal = perihalInput || "Undangan Rapat Dinas Koordinasi Pendidik & Tenaga Kependidikan";
    defaultKepada = kepadaInput || "Bapak/Ibu Pendidik dan Tenaga Kependidikan SMAS YWKA Bandung";
    bodyHtml = `
      <p class="no-indent">Dengan hormat,</p>
      <p>
        Sehubungan dengan koordinasi program kerja dan evaluasi pembelajaran di lingkungan SMAS YWKA Bandung, bersama ini Kepala Sekolah mengundang Bapak/Ibu untuk hadir pada rapat dinas yang akan dilaksanakan pada:
      </p>
      <p style="margin-left: 20px;">
        <strong>Hari / Tanggal</strong> : [Hari, Tanggal Pelaksanaan]<br>
        <strong>Waktu</strong> : 13.00 WIB s/d Selesai<br>
        <strong>Tempat</strong> : Ruang Rapat Guru SMAS YWKA Bandung<br>
        <strong>Agenda</strong> : Evaluasi Program Kerja & Koordinasi Layanan Akademik
      </p>
      <p>
        Mengingat pentingnya agenda musyawarah tersebut, kami mengharapkan kehadiran Bapak/Ibu tepat pada waktunya.
      </p>
      <p>
        Demikian undangan ini kami sampaikan, atas perhatian dan kerja sama yang baik kami ucapkan terima kasih.
      </p>
    `;
  }

  if (elBadge) elBadge.textContent = labelKode;
  if (elPerihal) elPerihal.textContent = defaultPerihal;
  if (elKepada) elKepada.textContent = defaultKepada;

  if (showCenterTitle && titleBox && titleCenter && titleNomor) {
    titleCenter.textContent = centerTitleText;
    titleNomor.textContent = `Nomor: ${fullNumber}`;
    titleBox.style.display = "block";
  } else if (titleBox) {
    titleBox.style.display = "none";
  }

  if (contentEl) {
    contentEl.innerHTML = bodyHtml;
  }

  modal.classList.add("show");
  showToast("📄 Format template dokumen kosong resmi berhasil disiapkan!", "info");
}

/**
 * Download Naskah Dinas sebagai File Microsoft Word (.doc)
 */
function downloadLetterAsWord(filename, elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const contentHtml = el.innerHTML;
  const fullHtml = `
    <!DOCTYPE html>
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset="utf-8">
      <title>${escapeHtml(filename)}</title>
      <style>
        @page { size: A4; margin: 2.5cm 2cm 2.5cm 2.5cm; }
        body { font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 1.4; color: #000; margin: 0; padding: 0; }
        .kop-surat-resmi { text-align: center; border-bottom: 3px double #000; padding-bottom: 8px; margin-bottom: 16px; }
        .kop-logo-img { display: none; }
        .kop-yayasan { font-size: 13pt; font-weight: bold; }
        .kop-sekolah { font-size: 17pt; font-weight: bold; }
        .kop-akreditasi { font-size: 11pt; font-weight: bold; }
        .kop-alamat, .kop-kontak { font-size: 9.5pt; }
        .kop-garis-ganda { border-top: 1px solid #000; border-bottom: 3px solid #000; height: 3px; margin: 6px 0 16px 0; }
        .letter-meta-row table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        .letter-meta-row td { padding: 2px 4px; vertical-align: top; font-size: 12pt; }
        .letter-recipient-block { margin-bottom: 16px; font-size: 12pt; }
        .letter-title-center { text-align: center; margin: 16px 0; }
        .letter-title-center h3 { font-size: 14pt; text-decoration: underline; margin: 0; }
        .letter-title-number { font-size: 11pt; margin-top: 3px; }
        .letter-table-formal { width: 100%; border-collapse: collapse; margin: 12px 0; }
        .letter-table-formal th, .letter-table-formal td { border: 1px solid #000; padding: 6px 8px; font-size: 11pt; }
        .letter-signature-block { margin-top: 25px; float: right; width: 280px; text-align: left; }
        .letter-sig-space { height: 60px; }
      </style>
    </head>
    <body>
      ${contentHtml}
    </body>
    </html>
  `;
  const blob = new Blob(['\uFEFF' + fullHtml], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.doc') ? filename : filename + '.doc';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast("⬇️ Berkas template dokumen Word (.doc) berhasil diunduh!", "success");
}

/**
 * Inisialisasi PWA Service Worker & Tombol Pasang di HP
 */
let deferredPwaPrompt = null;

function initPwaServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => {
          console.log("PWA Service Worker terdaftar dengan scope:", reg.scope);
        })
        .catch((err) => {
          console.warn("Registrasi Service Worker dilewati:", err);
        });
    });
  }

  // Handle beforeinstallprompt (Android Chrome / Edge)
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPwaPrompt = e;

    // Tampilkan tombol install di sidebar & banner
    const btnSidebarPwa = document.getElementById("btnSidebarInstallPwa");
    if (btnSidebarPwa) btnSidebarPwa.style.display = "flex";

    const banner = document.getElementById("pwaInstallBanner");
    if (banner && !sessionStorage.getItem("pwa_banner_dismissed")) {
      banner.style.display = "block";
    }
  });

  const btnSidebarPwa = document.getElementById("btnSidebarInstallPwa");
  if (btnSidebarPwa) {
    btnSidebarPwa.addEventListener("click", () => {
      triggerPwaInstall();
    });
  }

  const btnBannerInstall = document.getElementById("btnPwaBannerInstall");
  if (btnBannerInstall) {
    btnBannerInstall.addEventListener("click", () => {
      triggerPwaInstall();
    });
  }

  const btnBannerDismiss = document.getElementById("btnPwaBannerDismiss");
  if (btnBannerDismiss) {
    btnBannerDismiss.addEventListener("click", () => {
      const banner = document.getElementById("pwaInstallBanner");
      if (banner) banner.style.display = "none";
      sessionStorage.setItem("pwa_banner_dismissed", "true");
    });
  }

  window.addEventListener("appinstalled", () => {
    console.log("PWA SIAS YWKA berhasil di-install!");
    showToast("🎉 Aplikasi SIAS YWKA berhasil dipasang di perangkat Anda!", "success");
    deferredPwaPrompt = null;
    const banner = document.getElementById("pwaInstallBanner");
    if (banner) banner.style.display = "none";
  });
}

function applyTheme(theme) {
  const nextTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", nextTheme);
  try {
    localStorage.setItem("sias_theme", nextTheme);
  } catch (e) {}

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", nextTheme === "dark" ? "#0b1120" : "#002b80");
  }

  const isDark = nextTheme === "dark";
  const topBtn = document.getElementById("btnThemeToggle");
  const topIcon = document.getElementById("themeToggleIcon");
  const topLabel = document.getElementById("themeToggleLabel");
  if (topBtn) {
    topBtn.title = isDark ? "Ubah ke Light Mode (Terang)" : "Ubah ke Dark Mode (Gelap)";
  }
  if (topIcon) {
    topIcon.className = isDark ? "fa-solid fa-sun" : "fa-solid fa-moon";
  }
  if (topLabel) {
    topLabel.textContent = isDark ? "Light" : "Dark";
  }

  const loginBtn = document.getElementById("btnLoginThemeToggle");
  if (loginBtn) {
    const icon = loginBtn.querySelector("i");
    const span = loginBtn.querySelector("span");
    if (icon) icon.className = isDark ? "fa-solid fa-sun" : "fa-solid fa-moon";
    if (span) span.textContent = isDark ? "Light Mode" : "Dark Mode";
  }
}

function initThemeModule() {
  let savedTheme = "light";
  try {
    savedTheme = localStorage.getItem("sias_theme") || "light";
  } catch (e) {}
  applyTheme(savedTheme);

  const toggleHandler = () => {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
  };

  const topBtn = document.getElementById("btnThemeToggle");
  if (topBtn) topBtn.addEventListener("click", toggleHandler);

  const loginBtn = document.getElementById("btnLoginThemeToggle");
  if (loginBtn) loginBtn.addEventListener("click", toggleHandler);
}

function triggerPwaInstall() {
  if (deferredPwaPrompt) {
    deferredPwaPrompt.prompt();
    deferredPwaPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === "accepted") {
        showToast("Memasang aplikasi SIAS SMAS YWKA...", "info");
      }
      deferredPwaPrompt = null;
    });
  } else {
    // Petunjuk manual jika sudah terinstall atau browser belum fire event
    showToast("💡 Buka menu browser HP (titik tiga ⋮) lalu pilih 'Tambahkan ke Layar Utama' atau 'Install Aplikasi'.", "info");
  }
}
