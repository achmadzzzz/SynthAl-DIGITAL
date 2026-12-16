// ==========================================================================
// SynthAl Digital — Google Apps Script Backend (Code.gs)
// Database Sheets (24 Kolom A:X) + Riwayat Transaksi + Email Anti-Spam + WA
// Jadwal: Cek tiap 15 menit, kirim otomatis jika >= 09:00 WIB & belum terkirim
// ==========================================================================
const DATA_SHEET = 'SynthAl_Data';
const TRX_SHEET = 'SynthAl_Transaksi';
const CONFIG_SHEET = 'SynthAl_Config';
const LOG_SHEET = 'SynthAl_NotifLog';
const TIMEZONE = 'Asia/Jakarta';

const DEFAULT_CONFIG = {
  waAdmin: '6285172050529',
  reminderDays: 7,
  fonnteToken: '',
  brandName: 'SynthAI Digital',
  defaultShopeeFeePercent: 0.5,
  defaultShopeeFixedFee: 0,
  enabledPayments: 'QRIS,DANA,SHOPEEPAY,BCA_VA',
  enabledPaymentsMap: {
    QRIS: true,
    DANA: true,
    SHOPEEPAY: true,
    GOPAY: false,
    OVO: false,
    BCA_VA: true,
    MANDIRI_VA: false,
    BNI_VA: false,
    BRI_VA: false,
    PERMATA_VA: false,
    CIMB_VA: false,
    BSI_VA: false,
    SEABANK_VA: false,
    DANAMON_VA: false,
    CREDIT_CARD: false,
    GOOGLE_PAY: false
  }
};

const DATA_HEADERS = [
  'GroupID', 'NamaPaket', 'EmailAdmin', 'TglAktifGrup',
  'ModalDasar', 'PPNPercent', 'NominalPPN', 'TotalModalPlusPPN',
  'SlotKe', 'EmailPembeli', 'DurasiBulan', 'TglAktifUser',
  'TglBerakhirUser', 'NominalBayar', 'UpdatedAt',
  'UsernamePembeli', 'NoPesanan', 'PotonganAdminPercent',
  'BiayaTetapAdminRp', 'TotalPotonganRp', 'DanaBersih',
  'StatusGaransi', 'CatatanSlot', 'JumlahPerpanjang', 'Sumber'
];

const TRX_HEADERS = [
  'TrxID', 'Tanggal', 'Tipe', 'GroupID', 'NamaPaket',
  'SlotKe', 'EmailPembeli', 'UsernamePembeli', 'NoPesanan',
  'DurasiBulan', 'TglMulai', 'TglBerakhir',
  'OmzetKotor', 'TotalPotonganRp', 'DanaBersih', 'Catatan'
];

function getOrCreateSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  }
  return sheet;
}

function parseConfigBool(val) {
  if (val === true) return true;
  if (val === false) return false;
  const s = String(val || '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'ya' || s === 'yes' || s === 'aktif';
}

function readConfig() {
  const sheet = getOrCreateSheet(CONFIG_SHEET, ['Key', 'Value']);
  const values = sheet.getDataRange().getValues();
  const payMap = Object.assign({}, DEFAULT_CONFIG.enabledPaymentsMap);
  const cfg = {
    waAdmin: DEFAULT_CONFIG.waAdmin,
    reminderDays: DEFAULT_CONFIG.reminderDays,
    fonnteToken: DEFAULT_CONFIG.fonnteToken,
    brandName: DEFAULT_CONFIG.brandName,
    defaultShopeeFeePercent: DEFAULT_CONFIG.defaultShopeeFeePercent,
    defaultShopeeFixedFee: DEFAULT_CONFIG.defaultShopeeFixedFee,
    enabledPayments: DEFAULT_CONFIG.enabledPayments,
    enabledPaymentsMap: payMap
  };
  let hasPayRows = false;
  for (let i = 1; i < values.length; i++) {
    const k = String(values[i][0] || '').trim();
    const v = values[i][1];
    if (k === 'waAdmin' && v !== '') cfg.waAdmin = String(v).trim();
    if (k === 'reminderDays' && v !== '') cfg.reminderDays = Number(v) || 7;
    if (k === 'fonnteToken') cfg.fonnteToken = String(v || '').trim();
    if (k === 'brandName' && v !== '') cfg.brandName = String(v).trim();
    if (k === 'defaultShopeeFeePercent' && v !== '') cfg.defaultShopeeFeePercent = Number(v);
    if (k === 'defaultShopeeFixedFee' && v !== '') cfg.defaultShopeeFixedFee = Number(v);
    if (k === 'enabledPayments' && v !== '') cfg.enabledPayments = String(v).trim();
    if (k.indexOf('pay_') === 0 && v !== '') {
      const pid = k.substring(4).trim().toUpperCase();
      if (pid) {
        payMap[pid] = parseConfigBool(v);
        hasPayRows = true;
      }
    }
  }
  if (!hasPayRows && cfg.enabledPayments) {
    const activeSet = {};
    cfg.enabledPayments.split(/[,;\s]+/).forEach(function (item) {
      const key = String(item || '').replace(/['"]/g, '').trim().toUpperCase();
      if (key) activeSet[key] = true;
    });
    Object.keys(payMap).forEach(function (pid) {
      payMap[pid] = Boolean(activeSet[pid]);
    });
  }
  cfg.enabledPayments = Object.keys(payMap).filter(function (pid) { return payMap[pid]; }).join(',');
  if (isNaN(cfg.defaultShopeeFeePercent)) cfg.defaultShopeeFeePercent = 0.5;
  if (isNaN(cfg.defaultShopeeFixedFee)) cfg.defaultShopeeFixedFee = 0;
  return cfg;
}

function writeConfig(cfg) {
  const existing = readConfig();
  const sheet = getOrCreateSheet(CONFIG_SHEET, ['Key', 'Value']);
  sheet.clearContents();
  const feePct = cfg.defaultShopeeFeePercent !== undefined ? Number(cfg.defaultShopeeFeePercent) : (cfg.defaultShopeeFee !== undefined ? Number(cfg.defaultShopeeFee) : 0.5);
  const feeFix = cfg.defaultShopeeFixedFee !== undefined ? Number(cfg.defaultShopeeFixedFee) : (cfg.defaultShopeeFixed !== undefined ? Number(cfg.defaultShopeeFixed) : 0);
  const payMap = Object.assign({}, existing.enabledPaymentsMap || DEFAULT_CONFIG.enabledPaymentsMap);
  if (cfg.enabledPaymentsMap && typeof cfg.enabledPaymentsMap === 'object') {
    Object.keys(cfg.enabledPaymentsMap).forEach(function (pid) {
      payMap[String(pid).toUpperCase()] = Boolean(cfg.enabledPaymentsMap[pid]);
    });
  } else if (cfg.enabledPayments !== undefined && String(cfg.enabledPayments).trim() !== '') {
    const activeSet = {};
    String(cfg.enabledPayments).split(/[,;\s]+/).forEach(function (item) {
      const key = String(item || '').replace(/['"]/g, '').trim().toUpperCase();
      if (key) activeSet[key] = true;
    });
    Object.keys(payMap).forEach(function (pid) {
      payMap[pid] = Boolean(activeSet[pid]);
    });
  }
  const rows = [
    ['Key', 'Value'],
    ['waAdmin', String(cfg.waAdmin || '').trim()],
    ['reminderDays', Number(cfg.reminderDays) || 7],
    ['fonnteToken', String(cfg.fonnteToken || '').trim()],
    ['brandName', String(cfg.brandName || 'SynthAI Digital').trim()],
    ['defaultShopeeFeePercent', isNaN(feePct) ? 0.5 : feePct],
    ['defaultShopeeFixedFee', isNaN(feeFix) ? 0 : feeFix]
  ];
  Object.keys(payMap).forEach(function (pid) {
    rows.push(['pay_' + pid, Boolean(payMap[pid])]);
  });
  sheet.getRange(1, 1, rows.length, 2).setValues(rows);
  sheet.getRange(1, 1, 1, 2).setFontWeight('bold');
}

function doGet(e) {
  try {
    if (e && e.parameter && e.parameter.action === 'testimoni') {
      return handleGetTestimoni();
    }
    if (e && e.parameter && e.parameter.action === 'stats') {
      return handleGetPackageStats();
    }
    if (e && e.parameter && e.parameter.action === 'vouchers') {
      return handleGetVouchers();
    }
    if (e && e.parameter && e.parameter.action === 'config') {
      return handleGetWebConfig();
    }
    if (e && e.parameter && e.parameter.action === 'runNotifCheck') {
      const summary = cekNotifikasiHarian(true);
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'ok', summary: summary }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (e && e.parameter && e.parameter.action === 'preorder_stats') {
      return handleGetPreOrderStats();
    }
    if (e && e.parameter && e.parameter.action === 'confirm_po') {
      return handleConfirmPreOrder(e);
    }
    const sheet = getOrCreateSheet(DATA_SHEET, DATA_HEADERS);
    const values = sheet.getDataRange().getValues();
    const cfg = readConfig();
    const groupsMap = {};
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const groupId = String(row[0] || '').trim();
      if (!groupId) continue;
      if (!groupsMap[groupId]) {
        groupsMap[groupId] = {
          id: groupId,
          packageName: String(row[1] || '').trim(),
          adminEmail: String(row[2] || '').trim(),
          tglAktif: formatDateCell(row[3]),
          basePrice: Number(row[4]) || 0,
          ppnPercent: row[5] === '' || row[5] === null || row[5] === undefined ? 11 : Number(row[5]),
          expanded: true,
          users: [null, null, null, null, null]
        };
      }
      const slotNum = parseInt(row[8], 10);
      const userEmail = String(row[9] || '').trim();
      if (slotNum >= 1 && slotNum <= 5 && userEmail) {
        const durasi = parseInt(row[10], 10);
        const feePct = (row.length > 17 && row[17] !== '' && row[17] !== null && row[17] !== undefined) ? Number(row[17]) : cfg.defaultShopeeFeePercent;
        const feeFix = (row.length > 18 && row[18] !== '' && row[18] !== null && row[18] !== undefined) ? Number(row[18]) : cfg.defaultShopeeFixedFee;
        groupsMap[groupId].users[slotNum - 1] = {
          email: userEmail,
          durasiBulan: durasi >= 1 ? durasi : 1,
          tglAktif: formatDateCell(row[11]),
          amountPaid: Number(row[13]) || 0,
          shopeeUsername: row.length > 15 ? String(row[15] || '').trim() : '',
          shopeeOrderNo: row.length > 16 ? String(row[16] || '').trim() : '',
          shopeeFeePercent: isNaN(feePct) ? 0.5 : feePct,
          shopeeFixedFee: isNaN(feeFix) ? 0 : feeFix,
          claimStatus: row.length > 21 ? String(row[21] || '').trim() : '',
          notes: row.length > 22 ? String(row[22] || '').trim() : '',
          renewalCount: row.length > 23 ? (parseInt(row[23], 10) || 0) : 0,
          source: row.length > 24 ? String(row[24] || '').trim() : ''
        };
      }
    }
    const groups = Object.keys(groupsMap).map(function(k) { return groupsMap[k]; });
    const trxSheet = getOrCreateSheet(TRX_SHEET, TRX_HEADERS);
    const trxValues = trxSheet.getDataRange().getValues();
    const transactions = [];
    for (let j = 1; j < trxValues.length; j++) {
      const tr = trxValues[j];
      const trxId = String(tr[0] || '').trim();
      if (!trxId) continue;
      transactions.push({
        id: trxId,
        tanggal: formatDateCell(tr[1]),
        tipe: String(tr[2] || 'baru').trim(),
        groupId: String(tr[3] || '').trim(),
        packageName: String(tr[4] || '').trim(),
        slotKe: parseInt(tr[5], 10) || 1,
        email: String(tr[6] || '').trim(),
        shopeeUsername: String(tr[7] || '').trim(),
        shopeeOrderNo: String(tr[8] || '').trim(),
        durasiBulan: parseInt(tr[9], 10) || 1,
        tglMulai: formatDateCell(tr[10]),
        tglBerakhir: formatDateCell(tr[11]),
        gross: Number(tr[12]) || 0,
        feeAmount: Number(tr[13]) || 0,
        net: Number(tr[14]) || 0,
        catatan: tr.length > 15 ? String(tr[15] || '').trim() : ''
      });
    }
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', groups: groups, transactions: transactions, config: cfg }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    if (payload.action === 'create_payment') {
      return handleCreatePayment(payload);
    }
    if (payload.action === 'create_preorder') {
      return handleCreatePreOrder(payload);
    }
    if (payload.action === 'confirm_po') {
      return handleConfirmPreOrderJson(payload);
    }
    if (payload.action === 'cancel_payment') {
      return handleCancelPayment(payload);
    }
    if (payload.action === 'check_payment_status') {
      return handleCheckPaymentStatus(payload);
    }
    if (payload.signature_key && payload.transaction_status && payload.order_id) {
      return handleMidtransWebhook(payload);
    }
    if (payload.nama && payload.isi && !payload.groups && !payload.transactions && !payload.config) {
      return handlePostTestimoni(payload);
    }
    if (payload.config && typeof payload.config === "object") {
      writeConfig(payload.config);
    }
    const groups = Array.isArray(payload.groups) ? payload.groups : null;
    if (groups) {
      const sheet = getOrCreateSheet(DATA_SHEET, DATA_HEADERS);
      const nowIso = new Date().toISOString();
      sheet.clearContents();
      const rows = [DATA_HEADERS];
      groups.forEach(function(g) {
        const basePrice = Number(g.basePrice !== undefined ? g.basePrice : g.packagePrice) || 0;
        const ppnPercent = g.ppnPercent !== undefined ? Number(g.ppnPercent) : 11;
        const ppnAmount = Math.round(basePrice * (ppnPercent / 100));
        const totalModal = basePrice + ppnAmount;
        const users = Array.isArray(g.users) ? g.users : [];
        for (let i = 0; i < 5; i++) {
          const u = users[i];
          const hasUser = Boolean(u && u.email);
          const dur = hasUser && u.durasiBulan ? Number(u.durasiBulan) : 1;
          const tglEnd = hasUser && u.tglAktif ? calcExpiry(u.tglAktif, dur) : "";
          const gross = hasUser && u.amountPaid ? Number(u.amountPaid) : 0;
          const feePct = hasUser && u.shopeeFeePercent !== undefined ? Number(u.shopeeFeePercent) : 0.5;
          const feeFix = hasUser && u.shopeeFixedFee !== undefined ? Math.max(0, Number(u.shopeeFixedFee) || 0) : 0;
          const totalFeeRp = hasUser ? (Math.round(gross * (feePct / 100)) + feeFix) : 0;
          const netRp = hasUser ? Math.max(0, gross - totalFeeRp) : 0;
          const inferredSource = !hasUser
            ? ''
            : (u.source ? String(u.source).trim() : ((String(u.shopeeOrderNo || '').indexOf('SYN-') === 0 || (!u.shopeeUsername && !u.shopeeOrderNo)) ? 'Web' : 'Shopee'));
          rows.push([
            g.id || '', g.packageName || '', g.adminEmail || '', g.tglAktif || '',
            basePrice, ppnPercent, ppnAmount, totalModal,
            i + 1, hasUser ? u.email : '', hasUser ? dur : '',
            hasUser && u.tglAktif ? u.tglAktif : '', hasUser ? tglEnd : '',
            gross, nowIso,
            hasUser && u.shopeeUsername ? u.shopeeUsername : '',
            hasUser && u.shopeeOrderNo ? u.shopeeOrderNo : '',
            hasUser ? feePct : '', hasUser ? feeFix : 0, totalFeeRp, netRp,
            hasUser && u.claimStatus ? u.claimStatus : '',
            hasUser && u.notes ? u.notes : '',
            hasUser && u.renewalCount ? Number(u.renewalCount) : 0,
            inferredSource
          ]);
        }
      });
      sheet.getRange(1, 1, rows.length, DATA_HEADERS.length).setValues(rows);
      sheet.getRange(1, 1, 1, DATA_HEADERS.length).setFontWeight('bold');
      if (rows.length > 1) {
        const n = rows.length - 1;
        sheet.getRange(2, 5, n, 1).setNumberFormat('"Rp"#,##0');
        sheet.getRange(2, 6, n, 1).setNumberFormat('0"%"');
        sheet.getRange(2, 7, n, 2).setNumberFormat('"Rp"#,##0');
        sheet.getRange(2, 11, n, 1).setNumberFormat('0" Bulan"');
        sheet.getRange(2, 12, n, 2).setNumberFormat('yyyy-mm-dd');
        sheet.getRange(2, 14, n, 1).setNumberFormat('"Rp"#,##0');
        sheet.getRange(2, 18, n, 1).setNumberFormat('0.0"%"');
        sheet.getRange(2, 19, n, 3).setNumberFormat('"Rp"#,##0');
      }
    }
    if (Array.isArray(payload.transactions)) {
      const trxSheet = getOrCreateSheet(TRX_SHEET, TRX_HEADERS);
      trxSheet.clearContents();
      const trxRows = [TRX_HEADERS];
      payload.transactions.forEach(function(t) {
        trxRows.push([
          t.id || '', t.tanggal || '', t.tipe || 'baru', t.groupId || '', t.packageName || '',
          Number(t.slotKe) || 1, t.email || '', t.shopeeUsername || '', t.shopeeOrderNo || '',
          Number(t.durasiBulan) || 1, t.tglMulai || '', t.tglBerakhir || '',
          Number(t.gross) || 0, Number(t.feeAmount) || 0, Number(t.net) || 0, t.catatan || ''
        ]);
      });
      trxSheet.getRange(1, 1, trxRows.length, TRX_HEADERS.length).setValues(trxRows);
      trxSheet.getRange(1, 1, 1, TRX_HEADERS.length).setFontWeight('bold');
      if (trxRows.length > 1) {
        trxSheet.getRange(2, 13, trxRows.length - 1, 3).setNumberFormat('"Rp"#,##0');
      }
    }
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', savedGroups: groups ? groups.length : 0 }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function setupTriggerJam() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (t.getHandlerFunction() === 'cekNotifikasiHarian') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('cekNotifikasiHarian')
    .timeBased()
    .everyMinutes(15)
    .create();
  Logger.log('Trigger cekNotifikasiHarian (tiap 15 menit, kirim jika >= 09:00 WIB) aktif!');
}

function formatTanggalId(dateStr) {
  const p = String(dateStr || '').split('-');
  if (p.length !== 3) return dateStr;
  const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return Number(p[2]) + " " + (bln[Number(p[1]) - 1] || p[1]) + " " + p[0];
}

const EMAIL_LOGO_URL = 'https://achmadzzzz.github.io/SynthAl-DIGITAL/assets/img/logo.webp';
const EMAIL_WEB_URL = 'https://achmadzzzz.github.io/SynthAl-DIGITAL/';

function escapeEmailHtml(str) {
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildBrandEmailHtml(opts) {
  const o = opts || {};
  const brand = escapeEmailHtml(o.brandName || 'SynthAI Digital');
  const badge = escapeEmailHtml(o.badge || 'INFO');
  const badgeBg = o.badgeBg || '#2563EB';
  const title = escapeEmailHtml(o.title || brand);
  const greeting = o.greetingHtml ? o.greetingHtml : escapeEmailHtml(o.greeting || 'Halo,');
  const intro = o.introHtml ? o.introHtml : escapeEmailHtml(o.intro || '');
  const rows = Array.isArray(o.rows) ? o.rows : [];
  const primaryBtn = o.primaryBtn || null;
  const secondaryBtn = o.secondaryBtn || null;
  const footerNote = o.footerNote ? escapeEmailHtml(o.footerNote) : '';
  const waNum = String(o.waAdmin || DEFAULT_CONFIG.waAdmin || '6285172050529').replace(/\D/g, '');
  const waUrl = 'https://wa.me/' + waNum;

  let rowsHtml = '';
  rows.forEach(function (r) {
    const labelHtml = escapeEmailHtml(r.label || '');
    const valueHtml = r.rawValue ? String(r.value || '') : escapeEmailHtml(r.value || '');
    rowsHtml +=
      '<tr>' +
      '<td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;font-size:13px;width:42%;">' + labelHtml + '</td>' +
      '<td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;font-weight:700;text-align:right;">' + valueHtml + '</td>' +
      '</tr>';
  });

  let buttonsHtml = '';
  if (primaryBtn || secondaryBtn) {
    buttonsHtml += '<div style="margin:24px 0 8px;text-align:center;">';
    if (primaryBtn) {
      buttonsHtml +=
        '<a href="' + escapeEmailHtml(primaryBtn.url) + '" target="_blank" style="display:inline-block;padding:13px 24px;background-color:' + (primaryBtn.bg || '#2563EB') + ';color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;margin:4px 6px;">' +
        escapeEmailHtml(primaryBtn.text) + '</a>';
    }
    if (secondaryBtn) {
      buttonsHtml +=
        '<a href="' + escapeEmailHtml(secondaryBtn.url) + '" target="_blank" style="display:inline-block;padding:13px 20px;background-color:' + (secondaryBtn.bg || '#0F172A') + ';color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;margin:4px 6px;">' +
        escapeEmailHtml(secondaryBtn.text) + '</a>';
    }
    buttonsHtml += '</div>';
  }

  return (
    '<!DOCTYPE html><html><body style="margin:0;padding:24px 12px;background-color:#F1F5F9;font-family:Arial,Helvetica,sans-serif;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">' +
    '<tr><td style="background-color:#0B1226;background:linear-gradient(135deg,#0B1226 0%,#1E1B4B 60%,#172554 100%);padding:24px 28px;text-align:center;">' +
    '<img src="' + EMAIL_LOGO_URL + '" alt="' + brand + '" width="52" height="52" style="display:block;margin:0 auto 10px;border-radius:50%;border:2px solid #38BDF8;object-fit:cover;">' +
    '<div style="font-size:18px;font-weight:800;color:#FFFFFF;letter-spacing:0.3px;">' + brand + '</div>' +
    '<div style="margin-top:8px;"><span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:' + badgeBg + ';color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.5px;">' + badge + '</span></div>' +
    '</td></tr>' +
    '<tr><td style="padding:28px 28px 20px;color:#1E293B;font-size:14px;line-height:1.65;">' +
    '<h2 style="margin:0 0 14px;font-size:19px;color:#0F172A;">' + title + '</h2>' +
    '<p style="margin:0 0 12px;">' + greeting + '</p>' +
    '<p style="margin:0 0 18px;color:#334155;">' + intro + '</p>' +
    (rowsHtml
      ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;overflow:hidden;margin-bottom:16px;">' + rowsHtml + '</table>'
      : '') +
    buttonsHtml +
    (footerNote ? '<p style="margin:16px 0 0;font-size:12.5px;color:#64748B;">' + footerNote + '</p>' : '') +
    '</td></tr>' +
    '<tr><td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:16px 28px;text-align:center;font-size:12px;color:#64748B;">' +
    'Butuh bantuan? <a href="' + waUrl + '" target="_blank" style="color:#2563EB;text-decoration:none;font-weight:700;">Chat WhatsApp Admin</a> &bull; ' +
    '<a href="' + EMAIL_WEB_URL + '" target="_blank" style="color:#2563EB;text-decoration:none;">Website ' + brand + '</a>' +
    '<div style="margin-top:6px;color:#94A3B8;">&copy; ' + brand + ' &bull; Layanan Google AI Resmi</div>' +
    '</td></tr>' +
    '</table></body></html>'
  );
}

function sendEmailSafe(to, subject, body, htmlBody, brandName, replyTo) {
  const opts = { name: brandName || "SynthAI Digital" };
  if (htmlBody) opts.htmlBody = htmlBody;
  if (replyTo) opts.replyTo = replyTo;
  try {
    GmailApp.sendEmail(to, subject, body, opts);
  } catch (gmailErr) {
    MailApp.sendEmail({ to: to, subject: subject, body: body, htmlBody: htmlBody, name: opts.name, replyTo: replyTo });
  }
}

function cekNotifikasiHarian(ignoreTimeCheck) {
  const now = new Date();
  const currentHour = Number(Utilities.formatDate(now, TIMEZONE, 'H'));
  if (ignoreTimeCheck !== true && currentHour < 9) {
    return { date: Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd'), skipped: true, emailsSent: 0, expiredCount: 0, waMessage: 'Belum jam 09:00 WIB.' };
  }
  const cfg = readConfig();
  const webBuyerNames = (typeof getWebBuyerNameMap === 'function') ? getWebBuyerNameMap() : {};
  const ownerEmail = Session.getEffectiveUser().getEmail();
  const dataSheet = getOrCreateSheet(DATA_SHEET, DATA_HEADERS);
  const logSheet = getOrCreateSheet(LOG_SHEET, ['Timestamp', 'Tanggal Log', 'Tipe Notifikasi', 'Nama Paket / Grup', 'Target (Email / WA)', 'Detail Pesan', 'Status']);
  const nowTimestamp = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  const todayStr = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd');
  const todayParts = todayStr.split('-');
  const todayDate = new Date(Number(todayParts[0]), Number(todayParts[1]) - 1, Number(todayParts[2]));

  const logValues = logSheet.getDataRange().getValues();
  const sentToday = {};
  for (let i = 1; i < logValues.length; i++) {
    const logDate = formatDateCell(logValues[i][1]);
    const logType = String(logValues[i][2] || '').trim();
    const logGroup = String(logValues[i][3] || '').trim();
    const logTarget = String(logValues[i][4] || '').trim();
    const logStatus = String(logValues[i][6] || '').trim().toUpperCase();
    if (logDate === todayStr && (logStatus === 'SENT' || logStatus === 'DELIVERED')) {
      if (logType === 'EMAIL') sentToday['EMAIL|' + logGroup + '|' + logTarget] = true;
      if (logType === 'WA_ADMIN' || logType === 'EMAIL_ADMIN') sentToday['WA_ADMIN_EXPIRED'] = true;
    }
  }

  const values = dataSheet.getDataRange().getValues();
  const expiredList = [];
  let emailsSent = 0;
  let waMessage = '';

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const groupId = String(row[0] || '').trim();
    const packageName = String(row[1] || 'Paket').trim();
    const adminEmail = String(row[2] || '').trim();
    const slotKe = row[8];
    const userEmail = String(row[9] || '').trim();
    const durasi = Number(row[10]) || 1;
    const tglEndStr = formatDateCell(row[12]);
    const shopeeUser = row.length > 15 ? String(row[15] || '').trim() : '';
    const orderNo = row.length > 16 ? String(row[16] || '').trim() : '';
    if (!userEmail || !tglEndStr) continue;
    const ep = tglEndStr.split('-');
    if (ep.length !== 3) continue;
    const expDate = new Date(Number(ep[0]), Number(ep[1]) - 1, Number(ep[2]));
    const sisaHari = Math.round((expDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));

    if (sisaHari >= 0 && sisaHari <= cfg.reminderDays) {
      const groupLabel = packageName + ' (' + groupId + ' - Slot #' + slotKe + ')';
      const emailKey = 'EMAIL|' + groupLabel + '|' + userEmail;
      if (!sentToday[emailKey]) {
        const cleanShopeeUser = (shopeeUser && shopeeUser !== '-') ? shopeeUser : '';
        const webBuyerName = webBuyerNames[userEmail.toLowerCase()] || '';
        const cleanOrderNo = (orderNo && orderNo !== '-') ? orderNo : '';
        const isShopeeOrder = Boolean(cleanShopeeUser || cleanOrderNo);

        const namaSapaan = cleanShopeeUser || webBuyerName;
        const sapaan = namaSapaan ? namaSapaan : 'Pelanggan Setia';
        const tglIndo = formatTanggalId(tglEndStr);
        const infoSisa = sisaHari === 0 ? 'hari ini' : (sisaHari + ' hari lagi');
        const orderSuffix = cleanOrderNo ? (' - Pesanan ' + cleanOrderNo) : '';
        const subject = 'Informasi Masa Aktif ' + packageName + ' Berakhir ' + tglIndo + orderSuffix;

        const ctaText = isShopeeOrder
          ? ('Apabila Anda ingin memperpanjang atau memerlukan bantuan, silakan membalas email ini atau menghubungi kami melalui chat Shopee ' + cfg.brandName + '.')
          : ('Apabila Anda ingin memperpanjang atau memerlukan bantuan, silakan membalas email ini, melakukan perpanjangan melalui website https://achmadzzzz.github.io/SynthAl-DIGITAL/ atau menghubungi WhatsApp Admin (' + cfg.waAdmin + ').');

        const body = 'Halo ' + sapaan + ',\n\n' +
          'Kami ingin menginformasikan bahwa masa aktif layanan ' + packageName + ' (' + durasi + ' Bulan) untuk akun ' + userEmail + ' akan berakhir pada ' + tglIndo + ' (' + infoSisa + ').' +
          (cleanOrderNo ? ('\nNomor Pesanan: ' + cleanOrderNo) : '') +
          '\n\n' + ctaText + '\n\nHormat kami,\n' + cfg.brandName;

        const reminderRows = [
          { label: 'Paket Layanan', value: packageName + ' (' + durasi + ' Bulan)' },
          { label: 'Akun Gmail', value: userEmail },
          { label: 'Berakhir Pada', value: tglIndo + ' (' + infoSisa + ')' }
        ];
        if (cleanOrderNo) {
          reminderRows.push({ label: 'No. Pesanan', value: cleanOrderNo });
        }

        const htmlBody = buildBrandEmailHtml({
          brandName: cfg.brandName,
          waAdmin: cfg.waAdmin,
          badge: sisaHari === 0 ? 'BERAKHIR HARI INI' : 'PENGINGAT MASA AKTIF',
          badgeBg: sisaHari === 0 ? '#EF4444' : '#F59E0B',
          title: 'Masa Aktif Layanan Segera Berakhir',
          greetingHtml: 'Halo <strong>' + escapeEmailHtml(sapaan) + '</strong>,',
          introHtml: isShopeeOrder
            ? 'Kami ingin menginformasikan bahwa masa aktif layanan Anda akan berakhir pada <strong>' + escapeEmailHtml(tglIndo) + ' (' + escapeEmailHtml(infoSisa) + ')</strong>. Apabila ingin memperpanjang, silakan membalas email ini atau menghubungi kami melalui chat Shopee ' + escapeEmailHtml(cfg.brandName) + '.'
            : 'Kami ingin menginformasikan bahwa masa aktif layanan Anda akan berakhir pada <strong>' + escapeEmailHtml(tglIndo) + ' (' + escapeEmailHtml(infoSisa) + ')</strong>. Anda dapat melakukan perpanjangan dengan mudah melalui website atau WhatsApp Admin kami:',
          rows: reminderRows,
          primaryBtn: isShopeeOrder ? null : { text: 'Perpanjang Sekarang', url: EMAIL_WEB_URL, bg: '#2563EB' },
          secondaryBtn: isShopeeOrder ? null : { text: 'Chat WhatsApp Admin', url: 'https://wa.me/' + String(cfg.waAdmin || '').replace(/\D/g, ''), bg: '#0F172A' },
          footerNote: 'Terima kasih telah menggunakan layanan ' + cfg.brandName + '.'
        });

        try {
          sendEmailSafe(userEmail, subject, body, htmlBody, cfg.brandName, ownerEmail);
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL', groupLabel, userEmail, 'Reminder H-' + sisaHari + ' (' + tglIndo + ')', 'SENT']);
          sentToday[emailKey] = true;
          emailsSent++;
          Utilities.sleep(1500);
        } catch (mailErr) {
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL', groupLabel, userEmail, 'Gagal: ' + mailErr.toString(), 'FAILED']);
        }
      }
    }

    if (sisaHari <= 0) {
      expiredList.push({
        packageName: packageName, adminEmail: adminEmail, slotKe: slotKe,
        userEmail: userEmail, tglEndStr: tglEndStr, lewatHari: Math.abs(sisaHari)
      });
    }
  }

  if (expiredList.length > 0) {
    const waKey = 'WA_ADMIN_EXPIRED';
    if (sentToday[waKey]) {
      waMessage = 'Alert expired hari ini sudah dikirim.';
    } else {
      let msg = '*[ALERT EXPIRED - ' + cfg.brandName + ']*\nTanggal: ' + todayStr + '\nTotal: ' + expiredList.length + ' akun\n\n';
      expiredList.forEach(function(item, idx) {
        msg += (idx + 1) + '. *' + item.packageName + '* (Slot #' + item.slotKe + ')\n   User: ' + item.userEmail + '\n   Expired: ' + item.tglEndStr + ' (Lewat ' + item.lewatHari + ' hari)\n\n';
      });
      const groupSummary = 'Semua Grup (' + expiredList.length + ' akun)';
      if (cfg.waAdmin && cfg.fonnteToken) {
        try {
          const resp = UrlFetchApp.fetch('https://api.fonnte.com/send', {
            method: 'post', headers: { 'Authorization': cfg.fonnteToken },
            payload: { target: cfg.waAdmin, message: msg }, muteHttpExceptions: true
          });
          const code = resp.getResponseCode();
          let ok = code === 200;
          try { const p = JSON.parse(resp.getContentText()); if (p && p.status === false) ok = false; } catch (e) {}
          waMessage = (ok ? 'WA terkirim ke ' : 'Gagal kirim WA ke ') + cfg.waAdmin + ' (HTTP ' + code + ')';
          logSheet.appendRow([nowTimestamp, todayStr, 'WA_ADMIN', groupSummary, cfg.waAdmin, ok ? ('Rekap ' + expiredList.length + ' expired') : resp.getContentText(), ok ? 'DELIVERED' : 'FAILED']);
        } catch (waErr) {
          waMessage = 'Error WA: ' + waErr.toString();
          logSheet.appendRow([nowTimestamp, todayStr, 'WA_ADMIN', groupSummary, cfg.waAdmin, waErr.toString(), 'FAILED']);
        }
      } else if (ownerEmail) {
        try {
          const expiredRows = expiredList.map(function (item) {
            return {
              label: item.packageName + ' (Slot #' + item.slotKe + ')',
              value: item.userEmail + ' • Lewat ' + item.lewatHari + ' hari'
            };
          });
          const adminExpiredHtml = buildBrandEmailHtml({
            brandName: cfg.brandName,
            waAdmin: cfg.waAdmin,
            badge: 'ALERT EXPIRED',
            badgeBg: '#EF4444',
            title: 'Rekap ' + expiredList.length + ' Akun Expired (' + todayStr + ')',
            greeting: 'Halo Admin,',
            intro: 'Berikut daftar akun pelanggan yang masa aktifnya berakhir hari ini atau sudah lewat masa aktif:',
            rows: expiredRows,
            footerNote: 'Segera tindak lanjuti perpanjangan atau keluarkan slot yang tidak diperpanjang.'
          });
          sendEmailSafe(ownerEmail, 'Rekap ' + expiredList.length + ' Akun Expired - ' + cfg.brandName, msg, adminExpiredHtml, cfg.brandName, ownerEmail);
          waMessage = 'Fallback email rekap dikirim ke ' + ownerEmail;
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL_ADMIN', groupSummary, ownerEmail, 'Fallback rekap ' + expiredList.length + ' expired', 'SENT']);
        } catch (adminErr) {
          waMessage = 'Gagal fallback email: ' + adminErr.toString();
          logSheet.appendRow([nowTimestamp, todayStr, 'EMAIL_ADMIN', groupSummary, ownerEmail, adminErr.toString(), 'FAILED']);
        }
      }
    }
  } else {
    waMessage = 'Tidak ada user expired hari ini.';
  }
  return { date: todayStr, emailsSent: emailsSent, expiredCount: expiredList.length, waMessage: waMessage };
}

function formatDateCell(val) {
  if (!val) return '';
  if (val instanceof Date) return Utilities.formatDate(val, TIMEZONE, 'yyyy-MM-dd');
  return String(val).trim().split('T')[0];
}

function calcExpiry(dateStr, months) {
  const p = String(dateStr || '').split('-');
  if (p.length !== 3) return '';
  const d = new Date(Number(p[0]), Number(p[1]) - 1 + Number(months || 1), Number(p[2]));
  return Utilities.formatDate(d, TIMEZONE, 'yyyy-MM-dd');
}

function mapPackageNameToKey(pkgName) {
  const s = String(pkgName || '').toLowerCase();
  if (s.indexOf('mandiri') !== -1) return 'plus-mandiri';
  if (s.indexOf('pro') !== -1) return 'pro-lega';
  if (s.indexOf('plus') !== -1) return 'plus-lega';
  return '';
}

function handleGetPackageStats() {
  const stats = {
    'plus-lega': { sold: 0, ratingSum: 0, reviewCount: 0 },
    'plus-mandiri': { sold: 0, ratingSum: 0, reviewCount: 0 },
    'pro-lega': { sold: 0, ratingSum: 0, reviewCount: 0 }
  };

  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // // 1. Hitung jumlah terjual dari SynthAl_Transaksi (Shopee / manual)
  // const trxSheet = ss.getSheetByName(TRX_SHEET);
  // if (trxSheet && trxSheet.getLastRow() > 1) {
  //   const trxRows = trxSheet.getDataRange().getValues();
  //   for (let i = 1; i < trxRows.length; i++) {
  //     if (!String(trxRows[i][0] || '').trim()) continue;
  //     const key = mapPackageNameToKey(trxRows[i][4]); // Kolom E: NamaPaket
  //     if (key && stats[key]) stats[key].sold += 1;
  //   }
  // }

  // 1. Tambahkan jumlah terjual yang sudah PAID dari SynthAl_WebOrders
  const webSheet = ss.getSheetByName('SynthAl_WebOrders');
  if (webSheet && webSheet.getLastRow() > 1) {
    const webRows = webSheet.getDataRange().getValues();
    for (let j = 1; j < webRows.length; j++) {
      const status = String(webRows[j][10] || '').trim().toUpperCase(); // Kolom K: Status
      if (status !== 'PAID') continue;
      const key = mapPackageNameToKey(webRows[j][5]); // Kolom F: Paket
      if (key && stats[key]) stats[key].sold += 1;
    }
  }

  // 2. Hitung rata-rata rating dari SynthAl_Testimoni (hanya yang berstatus "Tampil")
  const testiSheet = ss.getSheetByName('SynthAl_Testimoni');
  if (testiSheet && testiSheet.getLastRow() > 1) {
    const tRows = testiSheet.getDataRange().getValues();
    for (let k = 1; k < tRows.length; k++) {
      const status = String(tRows[k][7] || '').trim().toLowerCase(); // Kolom H: Status
      if (status !== 'tampil') continue;
      const key = mapPackageNameToKey(tRows[k][4]); // Kolom E: Paket
      const rating = Math.min(5, Math.max(1, Number(tRows[k][5]) || 5)); // Kolom F: Rating
      if (key && stats[key]) {
        stats[key].ratingSum += rating;
        stats[key].reviewCount += 1;
      }
    }
  }

  const result = {};
  Object.keys(stats).forEach(function(k) {
    const s = stats[k];
    result[k] = {
      sold: s.sold,
      reviewCount: s.reviewCount,
      rating: s.reviewCount > 0 ? Number((s.ratingSum / s.reviewCount).toFixed(1)) : 0
    };
  });

  return ContentService
    .createTextOutput(JSON.stringify({ status: 'success', stats: result }))
    .setMimeType(ContentService.MimeType.JSON);
}

// ==========================================================================
// Menu Google Sheets ("SynthAI Admin") & Fungsi Kosongkan Data Sheet Aman
// ==========================================================================
const PROTECTED_SHEETS = ['SynthAl_Config', 'Ringkasan'];

function onOpen() {
  const ui = SpreadsheetApp.getUi();

  const poMenu = ui.createMenu('Pre-Order (PO)')
    .addItem('1. Kirim Email Konfirmasi 1-Klik (ANTRIAN)', 'kirimKonfirmasiPO')
    .addItem('2. Kirim Link Bayar Midtrans (SIAP_AKTIF)', 'kirimLinkBayarPO')
    .addItem('3. Cek Status Pembayaran PO Sekarang', 'cekStatusPembayaranPO')
    .addSeparator()
    .addItem('Aktifkan Cek Otomatis PO Tiap 5 Menit', 'setupTriggerCekPO');

  const clearMenu = ui.createMenu('Kosongkan Data Sheet')
    .addItem('Kosongkan SynthAl_PreOrder', 'clearSheetPreOrder')
    .addItem('Kosongkan SynthAl_WebOrders', 'clearSheetWebOrders')
    .addItem('Kosongkan SynthAl_Testimoni', 'clearSheetTestimoni')
    .addItem('Kosongkan SynthAl_NotifLog', 'clearSheetNotifLog')
    .addItem('Kosongkan SynthAl_Data', 'clearSheetData')
    .addItem('Kosongkan SynthAl_Transaksi', 'clearSheetTransaksi')
    .addSeparator()
    .addItem('Kosongkan Sheet yang Sedang Dibuka', 'clearActiveSheetSafe');

  ui.createMenu('SynthAI Admin')
    .addItem('Sinkronkan WebOrders (PAID) ke SynthAl_Data', 'syncPaidWebOrdersToDataManual')
    .addSeparator()
    .addSubMenu(poMenu)
    .addSubMenu(clearMenu)
    .addToUi();
}

function reapplySheetValidation(sheet, sheetName) {
  if (sheetName === 'SynthAl_PreOrder') {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['ANTRIAN', 'MENUNGGU_KONFIRMASI', 'SIAP_AKTIF', 'MENUNGGU_BAYAR', 'PAID', 'AKTIF', 'EXPIRED', 'BATAL'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('J2:J1000').setDataValidation(rule);
  } else if (sheetName === 'SynthAl_WebOrders') {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['PENDING', 'PAID', 'EXPIRED', 'CANCELLED', 'CHALLENGE'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('K2:K1000').setDataValidation(rule);
  } else if (sheetName === 'SynthAl_Testimoni') {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Pending', 'Tampil'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange('H2:H1000').setDataValidation(rule);
  }
}

function clearSheetDataSafe(sheetName) {
  if (PROTECTED_SHEETS.indexOf(sheetName) !== -1) {
    try {
      SpreadsheetApp.getUi().alert('Sheet "' + sheetName + '" dilindungi dan tidak boleh dikosongkan.');
    } catch (e) {}
    return;
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    try { SpreadsheetApp.getUi().alert('Sheet "' + sheetName + '" tidak ditemukan.'); } catch (e) {}
    return;
  }

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    try { SpreadsheetApp.getUi().alert('Data di sheet "' + sheetName + '" sudah kosong (hanya ada header).'); } catch (e) {}
    return;
  }

  try {
    const ui = SpreadsheetApp.getUi();
    const resp = ui.alert(
      'Konfirmasi Kosongkan Data',
      'Apakah Anda yakin ingin menghapus semua data (' + (lastRow - 1) + ' baris) di sheet "' + sheetName + '"?\n\nHeader (baris 1) dan dropdown tetap aman.',
      ui.ButtonSet.YES_NO
    );
    if (resp !== ui.Button.YES) return;
  } catch (e) {}

  if (sheet.getMaxRows() <= lastRow) {
    sheet.insertRowAfter(lastRow);
  }
  sheet.deleteRows(2, lastRow - 1);
  reapplySheetValidation(sheet, sheetName);

  try {
    SpreadsheetApp.getUi().alert('Berhasil! ' + (lastRow - 1) + ' baris data di "' + sheetName + '" telah dikosongkan.');
  } catch (e) {}
}

function clearSheetPreOrder() { clearSheetDataSafe('SynthAl_PreOrder'); }
function clearSheetWebOrders() { clearSheetDataSafe('SynthAl_WebOrders'); }
function clearSheetTestimoni() { clearSheetDataSafe('SynthAl_Testimoni'); }
function clearSheetNotifLog() { clearSheetDataSafe('SynthAl_NotifLog'); }
function clearSheetData() { clearSheetDataSafe('SynthAl_Data'); }
function clearSheetTransaksi() { clearSheetDataSafe('SynthAl_Transaksi'); }
function clearActiveSheetSafe() {
  const active = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  clearSheetDataSafe(active.getName());
}