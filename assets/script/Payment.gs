/**
 * SynthAI Digital — Modul Payment Gateway (Midtrans Snap + Webhook) & Log Order Web
 * Dipanggil oleh doPost(e) di Code.gs
 */

const WEB_ORDERS_SHEET = 'SynthAl_WebOrders';
const WEB_ORDERS_HEADERS = [
  'Timestamp', 'OrderID', 'JenisPesanan', 'NamaPembeli', 'Email',
  'Paket', 'Durasi', 'Total', 'Metode', 'Catatan', 'Status'
];
const WEB_ORDER_STATUS_OPTIONS = ['PENDING', 'PAID', 'EXPIRED', 'CANCELLED', 'CHALLENGE'];

const PAYMENT_PACKAGES = {
  'plus-lega': {
    name: 'Google AI Plus - Paket Lega (Maks. 3 User)',
    prices: { '1': 55000, '3': 155000, '6': 299000, '12': 575000 }
  },
  'plus-lega-4': {
    name: 'Google AI Plus - Paket Lega (Maks. 4 User)',
    prices: { '1': 45000, '3': 125000, '6': 239000, '12': 459000 }
  },
  'plus-lega-2': {
    name: 'Google AI Plus - Paket Lega (Maks. 2 User)',
    prices: { '1': 69000, '3': 195000, '6': 379000, '12': 599000 }
  },
  'plus-mandiri': {
    name: 'Google AI Plus - Mandiri (1 User Family) [PROMO]',
    prices: { '1': 50000 }
  },
  'pro-lega': {
    name: 'Google AI Pro - Paket Lega (Maks. 3 User)',
    prices: { '1': 135000, '3': 380000, '6': 749000, '12': 1459000 }
  },
  'pro-lega-4': {
    name: 'Google AI Pro - Paket Lega (Maks. 4 User)',
    prices: { '1': 109000, '3': 309000, '6': 599000, '12': 1149000 }
  },
  'pro-lega-2': {
    name: 'Google AI Pro - Paket Lega (Maks. 2 User)',
    prices: { '1': 199000, '3': 575000, '6': 1129000, '12': 2199000 }
  }
};

const PAYMENT_DURATION_MAP = {
  '1 Bulan': '1',
  '3 Bulan': '3',
  '6 Bulan': '6',
  '1 Tahun (12 Bulan)': '12'
};

const PAYMENT_VOUCHERS = {
  'DESEMBER': { type: 'percent', value: 10, maxDiscount: 50000, validFrom: '2026-12-01', validUntil: '2026-12-31' },
  'DESEMBER10': { type: 'percent', value: 10, maxDiscount: 50000, validFrom: '2026-12-01', validUntil: '2026-12-31' }
};

function applyServerVoucher(rawCode, baseTotal) {
  const code = String(rawCode || '').trim().toUpperCase();
  const v = PAYMENT_VOUCHERS[code];
  if (!v) return { total: baseTotal, code: '' };

  const today = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  if ((v.validFrom && today < v.validFrom) || (v.validUntil && today > v.validUntil)) {
    return { total: baseTotal, code: '' };
  }

  let discount = Math.round(baseTotal * (v.value / 100));
  if (v.maxDiscount) discount = Math.min(discount, v.maxDiscount);
  return { total: Math.max(0, baseTotal - discount), code: code };
}

function getWebOrderStatusValidationRule() {
  return SpreadsheetApp.newDataValidation()
    .requireValueInList(WEB_ORDER_STATUS_OPTIONS, true)
    .setAllowInvalid(false)
    .build();
}

function mapEnabledPayments(method) {
  switch (method) {
    case 'QRIS':        return ['other_qris', 'gopay', 'shopeepay'];
    case 'GOPAY':       return ['gopay'];
    case 'DANA':        return ['dana'];
    case 'OVO':         return ['ovo'];
    case 'SHOPEEPAY':   return ['shopeepay'];
    case 'BCA_VA':      return ['bca_va'];
    case 'MANDIRI_VA':  return ['echannel'];
    case 'BNI_VA':      return ['bni_va'];
    case 'BRI_VA':      return ['bri_va'];
    case 'PERMATA_VA':  return ['permata_va'];
    case 'CIMB_VA':     return ['cimb_va'];
    case 'BSI_VA':      return ['bsi_va'];
    case 'SEABANK_VA':  return ['seabank_va'];
    case 'DANAMON_VA':  return ['danamon_online'];
    case 'CREDIT_CARD': return ['credit_card'];
    case 'GOOGLE_PAY':  return ['google_pay'];
    default:            return null;
  }
}

function paymentJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function saveWebOrder(order) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(WEB_ORDERS_SHEET);
    if (!sheet) {
      sheet = ss.insertSheet(WEB_ORDERS_SHEET);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(WEB_ORDERS_HEADERS);
      sheet.getRange(1, 1, 1, WEB_ORDERS_HEADERS.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    const nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
    sheet.appendRow([
      nowStr,
      order.orderId,
      order.jenisPesanan || 'Langganan Baru',
      order.nama,
      order.email,
      order.paket,
      order.durasi,
      order.total,
      order.metode,
      order.catatan || '',
      order.status || 'PENDING'
    ]);

    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      sheet.getRange(lastRow, 8).setNumberFormat('"Rp"#,##0');
      sheet.getRange(lastRow, 11).setDataValidation(getWebOrderStatusValidationRule());
    }
  } catch (logErr) {
    console.error('Gagal menyimpan SynthAl_WebOrders:', logErr);
  }
}

/**
 * Jalankan fungsi ini 1x dari editor Apps Script untuk mengisi & merapikan header + dropdown Status SynthAl_WebOrders
 */
function setupWebOrdersHeader() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(WEB_ORDERS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(WEB_ORDERS_SHEET);
  }
  const headerRange = sheet.getRange(1, 1, 1, WEB_ORDERS_HEADERS.length);
  headerRange.setValues([WEB_ORDERS_HEADERS]);
  headerRange.setFontWeight('bold');
  headerRange.setBackground('#e2e8f0');
  sheet.setFrozenRows(1);
  sheet.getRange('H2:H').setNumberFormat('"Rp"#,##0');
  sheet.getRange('K2:K').setDataValidation(getWebOrderStatusValidationRule());
  sheet.autoResizeColumns(1, WEB_ORDERS_HEADERS.length);
}

/**
 * Mengembalikan map { email_lowercase: namaPembeli } dari tab SynthAl_WebOrders
 * Dipakai oleh cekNotifikasiHarian() di Code.gs
 */
function getWebBuyerNameMap() {
  const map = {};
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(WEB_ORDERS_SHEET);
    if (!sheet) return map;

    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      const nama = String(values[i][3] || '').trim();
      const email = String(values[i][4] || '').trim().toLowerCase();
      if (email && nama) {
        map[email] = nama;
      }
    }
  } catch (err) {
    console.error('Gagal membaca SynthAl_WebOrders:', err);
  }
  return map;
}

function callMidtransSnap(snapUrl, serverKey, snapPayload) {
  const authHeader = 'Basic ' + Utilities.base64Encode(serverKey + ':');
  const res = UrlFetchApp.fetch(snapUrl, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: authHeader,
      Accept: 'application/json'
    },
    payload: JSON.stringify(snapPayload),
    muteHttpExceptions: true
  });
  return {
    code: res.getResponseCode(),
    text: res.getContentText() || '{}',
    json: JSON.parse(res.getContentText() || '{}')
  };
}

function handleCreatePayment(body) {
  try {
    const nama = String(body.nama || '').trim();
    const email = String(body.email || '').trim();
    const jenisPesanan = String(body.jenis_pesanan || 'Langganan Baru').trim();
    const paketKey = String(body.paket_key || '').trim();
    const durasiLabel = String(body.durasi || '').trim();
    const metode = String(body.metode_pembayaran || '').trim();
    const catatan = String(body.catatan || '').trim();

    if (!nama || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return paymentJsonResponse({ status: 'error', message: 'Nama dan email Gmail harus valid.' });
    }

    const pkg = PAYMENT_PACKAGES[paketKey];
    const durKey = PAYMENT_DURATION_MAP[durasiLabel];
    if (!pkg || !durKey || !pkg.prices[durKey]) {
      return paymentJsonResponse({ status: 'error', message: 'Paket atau durasi tidak valid.' });
    }

    //const verifiedTotal = pkg.prices[durKey];
    const baseTotal = pkg.prices[durKey];
    const voucherRes = applyServerVoucher(body.voucher_code, baseTotal);
    const verifiedTotal = voucherRes.total;
    const orderId = 'SYN-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900);

    const props = PropertiesService.getScriptProperties();
    const serverKey = (props.getProperty('MIDTRANS_SERVER_KEY') || '').trim();
    const env = (props.getProperty('MIDTRANS_ENV') || 'sandbox').trim().toLowerCase();

    if (!serverKey) {
      console.error('MIDTRANS_SERVER_KEY belum diset di Script Properties.');
      return paymentJsonResponse({ status: 'error', message: 'Konfigurasi gateway belum lengkap.' });
    }

    const snapUrl = env === 'production'
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

    const snapPayload = {
      transaction_details: {
        order_id: orderId,
        gross_amount: verifiedTotal
      },
      item_details: [
        {
          id: paketKey + '-' + durKey,
          price: verifiedTotal,
          quantity: 1,
          name: (pkg.name + ' (' + durasiLabel + ')').substring(0, 50)
        }
      ],
      customer_details: {
        first_name: nama.substring(0, 50),
        email: email
      },
      custom_field1: jenisPesanan.substring(0, 50)
    };

    if (catatan) {
      snapPayload.custom_field2 = catatan.substring(0, 200);
    }

    const enabledPayments = mapEnabledPayments(metode);
    if (enabledPayments) {
      snapPayload.enabled_payments = enabledPayments;
    }

    let result = callMidtransSnap(snapUrl, serverKey, snapPayload);

    if ((result.code < 200 || result.code >= 300) && snapPayload.enabled_payments) {
      delete snapPayload.enabled_payments;
      result = callMidtransSnap(snapUrl, serverKey, snapPayload);
    }

    if (result.code >= 200 && result.code < 300 && result.json.redirect_url) {
      const catatanFinal = voucherRes.code
        ? ('[Voucher: ' + voucherRes.code + ']' + (catatan ? ' ' + catatan : ''))
        : catatan;

      saveWebOrder({
        orderId: orderId,
        jenisPesanan: jenisPesanan,
        nama: nama,
        email: email,
        paket: pkg.name,
        durasi: durasiLabel,
        total: verifiedTotal,
        metode: metode,
        catatan: catatanFinal,
        status: 'PENDING'
      });

      return paymentJsonResponse({
        status: 'success',
        order_id: orderId,
        payment_url: result.json.redirect_url
      });
    }

    console.error('Midtrans error:', result.code, result.text);
    return paymentJsonResponse({
      status: 'error',
      message: 'Gagal membuat transaksi pembayaran. Silakan coba lagi atau gunakan WhatsApp.'
    });
  } catch (err) {
    console.error('Gateway exception:', err);
    return paymentJsonResponse({
      status: 'error',
      message: 'Terjadi kesalahan pada layanan pembayaran.'
    });
  }
}

/**
 * Verifikasi SHA-512 Signature Key dari Webhook Midtrans
 */
function verifyMidtransSignature(orderId, statusCode, grossAmount, serverKey, signatureKey) {
  if (!serverKey || !signatureKey) return false;
  const raw = String(orderId) + String(statusCode) + String(grossAmount) + String(serverKey);
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_512, raw, Utilities.Charset.UTF_8);
  const hex = digest.map(function(b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
  return hex.toLowerCase() === String(signatureKey).trim().toLowerCase();
}

/**
 * Menerima Webhook Notifikasi dari Midtrans & mengubah Status di SynthAl_WebOrders
 */
function handleMidtransWebhook(payload) {
  try {
    const orderId = String(payload.order_id || '').trim();
    const statusCode = String(payload.status_code || '').trim();
    const grossAmount = String(payload.gross_amount || '').trim();
    const signatureKey = String(payload.signature_key || '').trim();
    const trxStatus = String(payload.transaction_status || '').trim().toLowerCase();
    const fraudStatus = String(payload.fraud_status || '').trim().toLowerCase();
    const paymentType = String(payload.payment_type || '').trim();

    const props = PropertiesService.getScriptProperties();
    const serverKey = (props.getProperty('MIDTRANS_SERVER_KEY') || '').trim();

    if (!verifyMidtransSignature(orderId, statusCode, grossAmount, serverKey, signatureKey)) {
      console.warn('Invalid Midtrans signature untuk order:', orderId);
      return paymentJsonResponse({ status: 'error', message: 'Invalid signature' });
    }

    let newStatus = 'PENDING';
    if (trxStatus === 'capture') {
      newStatus = (fraudStatus === 'accept' || fraudStatus === '') ? 'PAID' : 'CHALLENGE';
    } else if (trxStatus === 'settlement') {
      newStatus = 'PAID';
    } else if (trxStatus === 'pending') {
      newStatus = 'PENDING';
    } else if (trxStatus === 'expire') {
      newStatus = 'EXPIRED';
    } else if (trxStatus === 'cancel' || trxStatus === 'deny') {
      newStatus = 'CANCELLED';
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(WEB_ORDERS_SHEET);
    if (!sheet) {
      return paymentJsonResponse({ status: 'ok', message: 'Sheet belum ada' });
    }

    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][1] || '').trim() === orderId) {
        const prevStatus = String(values[i][10] || '').trim().toUpperCase();
        sheet.getRange(i + 1, 11).setValue(newStatus);
        if (paymentType) {
          const currentMethod = String(values[i][8] || '').trim();
          if (currentMethod.indexOf('(') === -1) {
            sheet.getRange(i + 1, 9).setValue(currentMethod + ' (' + paymentType + ')');
          }
        }

        // Kirim notifikasi ke Admin & Pembeli saat pertama kali berubah menjadi PAID
        if (newStatus === 'PAID' && prevStatus !== 'PAID') {
          notifyPaidWebOrder({
            orderId: orderId,
            jenisPesanan: String(values[i][2] || 'Langganan Baru'),
            nama: String(values[i][3] || ''),
            email: String(values[i][4] || ''),
            paket: String(values[i][5] || ''),
            durasi: String(values[i][6] || ''),
            total: Number(values[i][7]) || 0,
            metode: paymentType || String(values[i][8] || '')
          });
        }
        break;
      }
    }

    return paymentJsonResponse({ status: 'ok', order_id: orderId, updated_status: newStatus });
  } catch (err) {
    console.error('Webhook error:', err);
    return paymentJsonResponse({ status: 'error', message: err.toString() });
  }
}

function notifyPaidWebOrder(order) {
  try {
    const cfg = (typeof readConfig === 'function') ? readConfig() : { brandName: 'SynthAI Digital', waAdmin: '6285172050529', fonnteToken: '' };
    const ownerEmail = Session.getEffectiveUser().getEmail();
    const totalFmt = 'Rp ' + Number(order.total || 0).toLocaleString('id-ID');
    const waClean = String(cfg.waAdmin || '6285172050529').replace(/\D/g, '');
    const waUrl = 'https://wa.me/' + waClean;
    const esc = (typeof escapeEmailHtml === 'function') ? escapeEmailHtml : function (s) { return String(s || ''); };

    // 1. Notifikasi Email ke Admin
    if (ownerEmail && typeof sendEmailSafe === 'function') {
      const adminSubject = '[ORDER WEB LUNAS] ' + order.orderId + ' - ' + order.nama;
      const adminBody = 'Pembayaran otomatis telah diterima (PAID):\n\n' +
        'No. Invoice: ' + order.orderId + '\n' +
        'Jenis: ' + order.jenisPesanan + '\n' +
        'Nama: ' + order.nama + '\n' +
        'Email Gmail: ' + order.email + '\n' +
        'Paket: ' + order.paket + ' (' + order.durasi + ')\n' +
        'Total: ' + totalFmt + '\n' +
        'Metode: ' + order.metode + '\n\n' +
        'Segera kirimkan undangan Google Family ke ' + order.email + '.';
      const adminHtml = (typeof buildBrandEmailHtml === 'function')
        ? buildBrandEmailHtml({
            brandName: cfg.brandName,
            waAdmin: cfg.waAdmin,
            badge: 'ORDER WEB LUNAS',
            badgeBg: '#10B981',
            title: 'Pembayaran Otomatis Diterima!',
            greeting: 'Halo Admin,',
            introHtml: 'Pesanan dari website telah terverifikasi <strong>PAID</strong>. Segera kirimkan undangan Google Family ke email pembeli.',
            rows: [
              { label: 'No. Invoice', value: order.orderId },
              { label: 'Jenis Pesanan', value: order.jenisPesanan },
              { label: 'Nama Pembeli', value: order.nama },
              { label: 'Email Gmail', value: order.email },
              { label: 'Paket & Durasi', value: order.paket + ' (' + order.durasi + ')' },
              { label: 'Total Dibayar', value: totalFmt },
              { label: 'Metode', value: order.metode }
            ]
          })
        : '';
      sendEmailSafe(ownerEmail, adminSubject, adminBody, adminHtml, cfg.brandName, order.email);
    }

    // 2. Notifikasi WhatsApp ke Admin (jika Fonnte aktif)
    if (cfg.waAdmin && cfg.fonnteToken) {
      const waMsg = '*[ORDER WEB LUNAS - ' + cfg.brandName + ']*\n' +
        'Invoice: ' + order.orderId + '\n' +
        'Jenis: ' + order.jenisPesanan + '\n' +
        'Nama: ' + order.nama + '\n' +
        'Gmail: ' + order.email + '\n' +
        'Paket: ' + order.paket + ' (' + order.durasi + ')\n' +
        'Total: ' + totalFmt + '\n' +
        'Status: *PAID* ✅';
      UrlFetchApp.fetch('https://api.fonnte.com/send', {
        method: 'post',
        headers: { Authorization: cfg.fonnteToken },
        payload: { target: cfg.waAdmin, message: waMsg },
        muteHttpExceptions: true
      });
    }

    // 3. Konfirmasi ke Pembeli
    if (order.email && typeof sendEmailSafe === 'function') {
      const buyerSubject = 'Pembayaran Diterima (' + order.orderId + ') - ' + cfg.brandName;
      const buyerBody = 'Halo ' + order.nama + ',\n\n' +
        'Terima kasih, pembayaran Anda sebesar ' + totalFmt + ' untuk paket ' + order.paket + ' (' + order.durasi + ') telah kami terima.\n' +
        'Tim admin kami sedang memproses pengiriman undangan resmi Google Family ke alamat email ' + order.email + ' (estimasi pengiriman 5–15 menit pada jam operasional 08.00 – 22.00 WIB).\n\n' +
        'Hormat kami,\n' + cfg.brandName;
      const buyerHtml = (typeof buildBrandEmailHtml === 'function')
        ? buildBrandEmailHtml({
            brandName: cfg.brandName,
            waAdmin: cfg.waAdmin,
            badge: 'PEMBAYARAN LUNAS',
            badgeBg: '#10B981',
            title: 'Terima Kasih, Pembayaran Anda Telah Diterima',
            greetingHtml: 'Halo <strong>' + esc(order.nama) + '</strong>,',
            introHtml: 'Pembayaran Anda untuk layanan <strong>' + esc(order.paket) + '</strong> telah berhasil diverifikasi secara otomatis. Tim admin kami sedang memproses pengiriman undangan resmi Google Family ke alamat email <strong>' + esc(order.email) + '</strong>.',
            rows: [
              { label: 'No. Invoice', value: order.orderId },
              { label: 'Jenis Pesanan', value: order.jenisPesanan },
              { label: 'Paket', value: order.paket },
              { label: 'Durasi', value: order.durasi },
              { label: 'Email Aktivasi', value: order.email },
              { label: 'Total Dibayar', value: totalFmt },
              { label: 'Status', value: 'PAID (Lunas)' }
            ],
            primaryBtn: { text: 'Hubungi WhatsApp Admin', url: waUrl, bg: '#10B981' },
            footerNote: 'Estimasi pengiriman undangan adalah 5–15 menit pada jam operasional (08.00 – 22.00 WIB).'
          })
        : '';
      sendEmailSafe(order.email, buyerSubject, buyerBody, buyerHtml, cfg.brandName, ownerEmail);
    }
  } catch (notifErr) {
    console.error('Gagal kirim notifikasi order lunas:', notifErr);
  }
}

/**
 * Cek otomatis semua order berstatus PENDING di SynthAl_WebOrders ke Midtrans Status API
 */
function syncPendingWebOrders() {
  const props = PropertiesService.getScriptProperties();
  const serverKey = (props.getProperty('MIDTRANS_SERVER_KEY') || '').trim();
  const env = (props.getProperty('MIDTRANS_ENV') || 'sandbox').trim().toLowerCase();
  if (!serverKey) return;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(WEB_ORDERS_SHEET);
  if (!sheet || sheet.getLastRow() <= 1) return;

  const baseUrl = env === 'production'
    ? 'https://api.midtrans.com/v2/'
    : 'https://api.sandbox.midtrans.com/v2/';
  const authHeader = 'Basic ' + Utilities.base64Encode(serverKey + ':');

  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) {
    const orderId = String(values[i][1] || '').trim();
    const currentStatus = String(values[i][10] || '').trim().toUpperCase();
    if (!orderId || currentStatus !== 'PENDING') continue;

    try {
      const res = UrlFetchApp.fetch(baseUrl + encodeURIComponent(orderId) + '/status', {
        method: 'get',
        headers: { Authorization: authHeader, Accept: 'application/json' },
        muteHttpExceptions: true
      });

      const httpCode = res.getResponseCode();
      if (httpCode === 404) {
        // Jika pembeli tutup tab sebelum pilih metode bayar & sudah lewat 1 jam (60 menit), tandai EXPIRED
        const createdAt = new Date(values[i][0]);
        const ageMinutes = (Date.now() - createdAt.getTime()) / (1000 * 60);
        if (!isNaN(ageMinutes) && ageMinutes >= 60) {
          sheet.getRange(i + 1, 11).setValue('EXPIRED');
        }
        continue;
      }
      if (httpCode !== 200) continue;

      const data = JSON.parse(res.getContentText() || '{}');
      const trxStatus = String(data.transaction_status || '').toLowerCase();
      const fraudStatus = String(data.fraud_status || '').toLowerCase();
      const paymentType = String(data.payment_type || '').trim();

      let newStatus = 'PENDING';
      if (trxStatus === 'settlement' || (trxStatus === 'capture' && (fraudStatus === 'accept' || fraudStatus === ''))) {
        newStatus = 'PAID';
      } else if (trxStatus === 'expire') {
        newStatus = 'EXPIRED';
      } else if (trxStatus === 'cancel' || trxStatus === 'deny') {
        newStatus = 'CANCELLED';
      } else if (trxStatus === 'capture' && fraudStatus === 'challenge') {
        newStatus = 'CHALLENGE';
      }

      if (newStatus !== 'PENDING') {
        sheet.getRange(i + 1, 11).setValue(newStatus);
        if (paymentType) {
          const currentMethod = String(values[i][8] || '').trim();
          if (currentMethod.indexOf('(') === -1) {
            sheet.getRange(i + 1, 9).setValue(currentMethod + ' (' + paymentType + ')');
          }
        }

        if (newStatus === 'PAID') {
          notifyPaidWebOrder({
            orderId: orderId,
            jenisPesanan: String(values[i][2] || 'Langganan Baru'),
            nama: String(values[i][3] || ''),
            email: String(values[i][4] || ''),
            paket: String(values[i][5] || ''),
            durasi: String(values[i][6] || ''),
            total: Number(values[i][7]) || 0,
            metode: paymentType || String(values[i][8] || '')
          });
        }
      }
    } catch (err) {
      console.error('Gagal sync order ' + orderId + ':', err);
    }
  }
}

/**
 * Jalankan fungsi ini 1x untuk mengaktifkan pengecekan otomatis setiap 1 menit
 */
function setupPaymentSyncTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'syncPendingWebOrders') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('syncPendingWebOrders')
    .timeBased()
    .everyMinutes(1)
    .create();
  Logger.log('Trigger syncPendingWebOrders (tiap 1 menit) aktif!');
}

/**
 * Membatalkan pesanan PENDING atas permintaan pembeli dari tombol "Batalkan Pesanan"
 */
function handleCancelPayment(body) {
  try {
    const orderId = String(body.order_id || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!orderId || !email) {
      return paymentJsonResponse({ status: 'error', message: 'Data pembatalan tidak lengkap.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(WEB_ORDERS_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) {
      return paymentJsonResponse({ status: 'ok', message: 'Order tidak ditemukan.' });
    }

    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      const rowOrderId = String(values[i][1] || '').trim();
      const rowEmail = String(values[i][4] || '').trim().toLowerCase();
      const rowStatus = String(values[i][10] || '').trim().toUpperCase();

      if (rowOrderId === orderId && rowEmail === email) {
        if (rowStatus !== 'PENDING') {
          return paymentJsonResponse({ status: 'ok', message: 'Status sudah ' + rowStatus });
        }

        // Opsional: batalkan juga di Midtrans jika transaksi sudah terbentuk
        const props = PropertiesService.getScriptProperties();
        const serverKey = (props.getProperty('MIDTRANS_SERVER_KEY') || '').trim();
        const env = (props.getProperty('MIDTRANS_ENV') || 'sandbox').trim().toLowerCase();
        if (serverKey) {
          const cancelUrl = (env === 'production'
            ? 'https://api.midtrans.com/v2/'
            : 'https://api.sandbox.midtrans.com/v2/') + encodeURIComponent(orderId) + '/cancel';
          UrlFetchApp.fetch(cancelUrl, {
            method: 'post',
            headers: {
              Authorization: 'Basic ' + Utilities.base64Encode(serverKey + ':'),
              Accept: 'application/json'
            },
            muteHttpExceptions: true
          });
        }

        sheet.getRange(i + 1, 11).setValue('CANCELLED');
        return paymentJsonResponse({ status: 'success', order_id: orderId, updated_status: 'CANCELLED' });
      }
    }

    return paymentJsonResponse({ status: 'error', message: 'Order tidak cocok atau tidak ditemukan.' });
  } catch (err) {
    console.error('Cancel payment error:', err);
    return paymentJsonResponse({ status: 'error', message: 'Gagal membatalkan pesanan.' });
  }
}

/**
 * Mengecek status 1 order langsung ke Midtrans API & sinkron ke Google Sheet
 * Dipanggil oleh polling frontend (action: 'check_payment_status')
 */
function handleCheckPaymentStatus(body) {
  try {
    const orderId = String(body.order_id || '').trim();
    if (!orderId) {
      return paymentJsonResponse({ status: 'error', message: 'Order ID kosong.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(WEB_ORDERS_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) {
      return paymentJsonResponse({ status: 'success', order_id: orderId, payment_status: 'PENDING' });
    }

    const values = sheet.getDataRange().getValues();
    let rowIdx = -1;
    let currentStatus = 'PENDING';
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][1] || '').trim() === orderId) {
        rowIdx = i;
        currentStatus = String(values[i][10] || 'PENDING').trim().toUpperCase();
        break;
      }
    }

    if (rowIdx === -1) {
      return paymentJsonResponse({ status: 'error', message: 'Order tidak ditemukan.' });
    }

    // Jika di Sheet sudah final, langsung kembalikan tanpa panggil API Midtrans lagi
    if (currentStatus === 'PAID' || currentStatus === 'EXPIRED' || currentStatus === 'CANCELLED') {
      return paymentJsonResponse({ status: 'success', order_id: orderId, payment_status: currentStatus });
    }

    const props = PropertiesService.getScriptProperties();
    const serverKey = (props.getProperty('MIDTRANS_SERVER_KEY') || '').trim();
    const env = (props.getProperty('MIDTRANS_ENV') || 'sandbox').trim().toLowerCase();
    if (!serverKey) {
      return paymentJsonResponse({ status: 'success', order_id: orderId, payment_status: currentStatus });
    }

    const statusUrl = (env === 'production'
      ? 'https://api.midtrans.com/v2/'
      : 'https://api.sandbox.midtrans.com/v2/') + encodeURIComponent(orderId) + '/status';

    const res = UrlFetchApp.fetch(statusUrl, {
      method: 'get',
      headers: {
        Authorization: 'Basic ' + Utilities.base64Encode(serverKey + ':'),
        Accept: 'application/json'
      },
      muteHttpExceptions: true
    });

    if (res.getResponseCode() !== 200) {
      return paymentJsonResponse({ status: 'success', order_id: orderId, payment_status: currentStatus });
    }

    const data = JSON.parse(res.getContentText() || '{}');
    const trxStatus = String(data.transaction_status || '').toLowerCase();
    const fraudStatus = String(data.fraud_status || '').toLowerCase();
    const paymentType = String(data.payment_type || '').trim();

    let newStatus = 'PENDING';
    if (trxStatus === 'settlement' || (trxStatus === 'capture' && (fraudStatus === 'accept' || fraudStatus === ''))) {
      newStatus = 'PAID';
    } else if (trxStatus === 'expire') {
      newStatus = 'EXPIRED';
    } else if (trxStatus === 'cancel' || trxStatus === 'deny') {
      newStatus = 'CANCELLED';
    } else if (trxStatus === 'capture' && fraudStatus === 'challenge') {
      newStatus = 'CHALLENGE';
    }

    if (newStatus !== 'PENDING' && newStatus !== currentStatus) {
      sheet.getRange(rowIdx + 1, 11).setValue(newStatus);
      if (paymentType) {
        const currentMethod = String(values[rowIdx][8] || '').trim();
        if (currentMethod.indexOf('(') === -1) {
          sheet.getRange(rowIdx + 1, 9).setValue(currentMethod + ' (' + paymentType + ')');
        }
      }

      if (newStatus === 'PAID') {
        notifyPaidWebOrder({
          orderId: orderId,
          jenisPesanan: String(values[rowIdx][2] || 'Langganan Baru'),
          nama: String(values[rowIdx][3] || ''),
          email: String(values[rowIdx][4] || ''),
          paket: String(values[rowIdx][5] || ''),
          durasi: String(values[rowIdx][6] || ''),
          total: Number(values[rowIdx][7]) || 0,
          metode: paymentType || String(values[rowIdx][8] || '')
        });
      }
    }

    return paymentJsonResponse({ status: 'success', order_id: orderId, payment_status: newStatus });
  } catch (err) {
    console.error('Check payment status error:', err);
    return paymentJsonResponse({ status: 'error', message: 'Gagal mengecek status pembayaran.' });
  }
}