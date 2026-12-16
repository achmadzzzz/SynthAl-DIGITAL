/**
 * SynthAI Digital — Modul Pre-Order Google AI Ultra + Auto Midtrans Snap (PreOrder.gs)
 * Dilengkapi template email HTML berlogo SynthAI Digital untuk semua notifikasi pembeli & halaman konfirmasi.
 */

const PO_SHEET = 'SynthAl_PreOrder';
const PO_HEADERS = [
  'Timestamp', 'PoID', 'Nama', 'Email', 'WhatsApp',
  'Paket', 'Durasi', 'EstimasiHarga', 'Catatan', 'Status', 'LinkBayar'
];
const PO_MAX_SLOTS = 5;
const PO_MIN_START = 4;

const PO_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbwyL-sJRiSlXeC6miG9fKTUbIkN8gZByfTbRMB8ayu00uUz5-NaLYUakWiPAJ0moJ_A_A/exec';
const PO_LOGO_URL = 'https://achmadzzzz.github.io/SynthAl-DIGITAL/assets/img/logo.webp';
const PO_WEB_URL = 'https://achmadzzzz.github.io/SynthAl-DIGITAL/';
const PO_WA_URL = 'https://wa.me/6285172050529';

function poJsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getPreOrderSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(PO_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(PO_SHEET);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(PO_HEADERS);
    sheet.getRange(1, 1, 1, PO_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getMidtransConfig() {
  const props = PropertiesService.getScriptProperties();
  const serverKey = (props.getProperty('MIDTRANS_SERVER_KEY') || '').trim();
  const env = (props.getProperty('MIDTRANS_ENV') || 'sandbox').trim().toLowerCase();
  return {
    serverKey: serverKey,
    env: env,
    snapUrl: env === 'production'
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions',
    apiBase: env === 'production'
      ? 'https://api.midtrans.com/v2/'
      : 'https://api.sandbox.midtrans.com/v2/'
  };
}

function sendPoEmail(to, subject, body, htmlBody, brandName, replyTo) {
  const name = brandName || 'SynthAI Digital';
  if (typeof sendEmailSafe === 'function') {
    sendEmailSafe(to, subject, body, htmlBody || '', name, replyTo || '');
  } else {
    const opts = { to: to, subject: subject, body: body, name: name };
    if (htmlBody) opts.htmlBody = htmlBody;
    if (replyTo) opts.replyTo = replyTo;
    MailApp.sendEmail(opts);
  }
}

function poEscHtml(str) {
  if (typeof escapeEmailHtml === 'function') return escapeEmailHtml(str);
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Template Email HTML Profesional dengan Logo SynthAI Digital
 */
function buildPoEmailHtml(opts) {
  if (typeof buildBrandEmailHtml === 'function') {
    return buildBrandEmailHtml(opts);
  }
  const badge = poEscHtml(opts.badge || 'PRE-ORDER');
  const badgeBg = opts.badgeBg || '#F59E0B';
  const title = poEscHtml(opts.title || 'SynthAI Digital');
  const greeting = opts.greetingHtml ? opts.greetingHtml : poEscHtml(opts.greeting || 'Halo,');
  const intro = opts.introHtml ? opts.introHtml : poEscHtml(opts.intro || '');
  const rows = opts.rows || [];
  const primaryBtn = opts.primaryBtn || null;
  const secondaryBtn = opts.secondaryBtn || null;
  const footerNote = opts.footerNote ? poEscHtml(opts.footerNote) : '';

  let rowsHtml = '';
  rows.forEach(function (r) {
    rowsHtml +=
      '<tr>' +
      '<td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#64748B;font-size:13px;width:42%;">' + poEscHtml(r.label) + '</td>' +
      '<td style="padding:9px 12px;border-bottom:1px solid #E2E8F0;color:#0F172A;font-size:13px;font-weight:700;text-align:right;">' + poEscHtml(r.value) + '</td>' +
      '</tr>';
  });

  let buttonsHtml = '';
  if (primaryBtn || secondaryBtn) {
    buttonsHtml += '<div style="margin:24px 0 8px;text-align:center;">';
    if (primaryBtn) {
      buttonsHtml +=
        '<a href="' + poEscHtml(primaryBtn.url) + '" style="display:inline-block;padding:13px 24px;background-color:' + (primaryBtn.bg || '#2563EB') + ';color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;margin:4px 6px;">' +
        poEscHtml(primaryBtn.text) + '</a>';
    }
    if (secondaryBtn) {
      buttonsHtml +=
        '<a href="' + poEscHtml(secondaryBtn.url) + '" style="display:inline-block;padding:13px 20px;background-color:' + (secondaryBtn.bg || '#EF4444') + ';color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:700;margin:4px 6px;">' +
        poEscHtml(secondaryBtn.text) + '</a>';
    }
    buttonsHtml += '</div>';
  }

  return (
    '<!DOCTYPE html><html><body style="margin:0;padding:24px 12px;background-color:#F1F5F9;font-family:Arial,Helvetica,sans-serif;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">' +
    // Header gelap + Logo (dengan solid fallback background-color)
    '<tr><td style="background-color:#0B1226;background:linear-gradient(135deg,#0B1226 0%,#1E1B4B 60%,#172554 100%);padding:24px 28px;text-align:center;">' +
    '<img src="' + PO_LOGO_URL + '" alt="SynthAI Digital" width="52" height="52" style="display:block;margin:0 auto 10px;border-radius:50%;border:2px solid #38BDF8;object-fit:cover;">' +
    '<div style="font-size:18px;font-weight:800;color:#FFFFFF;letter-spacing:0.3px;">SynthAI Digital</div>' +
    '<div style="margin-top:8px;"><span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:' + badgeBg + ';color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.5px;">' + badge + '</span></div>' +
    '</td></tr>' +
    // Body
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
    // Footer
    '<tr><td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:16px 28px;text-align:center;font-size:12px;color:#64748B;">' +
    'Butuh bantuan? <a href="' + PO_WA_URL + '" style="color:#2563EB;text-decoration:none;font-weight:700;">Chat WhatsApp Admin</a> &bull; ' +
    '<a href="' + PO_WEB_URL + '" style="color:#2563EB;text-decoration:none;">Website SynthAI Digital</a>' +
    '<div style="margin-top:6px;color:#94A3B8;">&copy; SynthAI Digital &bull; Layanan Google AI Resmi</div>' +
    '</td></tr>' +
    '</table></body></html>'
  );
}

function generatePoToken(poId, email) {
  const props = PropertiesService.getScriptProperties();
  const salt = (props.getProperty('MIDTRANS_SERVER_KEY') || 'SYNTHAI_PO_SALT').trim();
  const raw = String(poId).trim() + '|' + String(email).trim().toLowerCase() + '|' + salt;
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return digest.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('').substring(0, 16);
}

function countActivePreOrders(sheet) {
  const values = sheet.getDataRange().getValues();
  let antrianCount = 0;
  const listAntrean = [];

  for (let i = 1; i < values.length; i++) {
    const status = String(values[i][9] || '').trim().toUpperCase();
    if (status === 'ANTRIAN' || status === 'MENUNGGU_KONFIRMASI' || status === 'SIAP_AKTIF') {
      antrianCount++;
      listAntrean.push({
        poId: String(values[i][1] || '').trim(),
        nama: String(values[i][2] || '').trim(),
        email: String(values[i][3] || '').trim(),
        wa: String(values[i][4] || '').trim(),
        status: status
      });
    }
  }
  return { count: antrianCount, list: listAntrean };
}

function handleGetPreOrderStats() {
  try {
    const sheet = getPreOrderSheet();
    const stats = countActivePreOrders(sheet);
    return poJsonResponse({
      status: 'success',
      total_antrean: stats.count,
      max_slots: PO_MAX_SLOTS,
      min_start: PO_MIN_START
    });
  } catch (err) {
    return poJsonResponse({ status: 'error', message: err.toString() });
  }
}

function handleCreatePreOrder(body) {
  try {
    const nama = String(body.nama || '').trim().slice(0, 60);
    const email = String(body.email || '').trim().slice(0, 100);
    const whatsapp = String(body.whatsapp || '').trim().slice(0, 25);
    const paket = String(body.paket || 'Google AI Ultra (Maks. 5 User)').trim().slice(0, 80);
    const durasi = String(body.durasi || '1 Bulan').trim().slice(0, 30);
    const harga = Number(body.harga) || 449000;
    const catatan = String(body.catatan || '').trim().slice(0, 200);

    if (!nama || nama.length < 2) return poJsonResponse({ status: 'error', message: 'Nama lengkap wajib diisi.' });
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return poJsonResponse({ status: 'error', message: 'Alamat email Gmail tidak valid.' });
    if (!whatsapp || whatsapp.replace(/\D/g, '').length < 9) return poJsonResponse({ status: 'error', message: 'Nomor WhatsApp aktif tidak valid.' });

    const sheet = getPreOrderSheet();
    const poId = 'PO-' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyMMddHHmm') + '-' + Math.floor(10 + Math.random() * 90);
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');

    sheet.appendRow([nowStr, poId, nama, email, whatsapp, paket, durasi, harga, catatan, 'ANTRIAN', '']);
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) sheet.getRange(lastRow, 8).setNumberFormat('"Rp"#,##0');

    const stats = countActivePreOrders(sheet);
    const totalAntrean = stats.count;
    const cfg = (typeof readConfig === 'function') ? readConfig() : { brandName: 'SynthAI Digital' };
    const ownerEmail = Session.getEffectiveUser().getEmail();
    const totalFmt = 'Rp ' + Number(harga).toLocaleString('id-ID');

    // 1. Notifikasi ke Admin
    if (ownerEmail) {
      const readyTag = totalAntrean >= PO_MIN_START ? '[SIAP AKTIF!] ' : '';
      const adminSubject = readyTag + '[PO AI ULTRA] Total Antrean: ' + totalAntrean + '/' + PO_MAX_SLOTS + ' User (' + nama + ')';

      let daftarText = '';
      stats.list.forEach(function (item, idx) {
        daftarText += (idx + 1) + '. ' + item.nama + ' | ' + item.email + ' | WA: ' + item.wa + ' (' + item.poId + ')\n';
      });

      const statusKet = totalAntrean >= PO_MIN_START
        ? 'Kuota minimal terpenuhi (' + totalAntrean + '/' + PO_MAX_SLOTS + ' user)! Email konfirmasi 1-klik otomatis dikirim ke seluruh user ANTRIAN.'
        : 'Masih butuh ' + (PO_MIN_START - totalAntrean) + ' user lagi untuk mencapai batas aman (' + PO_MIN_START + ' slot).';

      const adminBody =
        'Pendaftaran Pre-Order baru!\nTotal Antrean: ' + totalAntrean + '/' + PO_MAX_SLOTS + '\n' + statusKet +
        '\n\nID PO: ' + poId + '\nNama: ' + nama + '\nGmail: ' + email + '\nWA: ' + whatsapp +
        '\n\nDaftar Antrean:\n' + daftarText;

      const adminHtml = buildPoEmailHtml({
        badge: totalAntrean >= PO_MIN_START ? 'KUOTA SIAP AKTIF!' : 'PENDAFTAR PO BARU',
        badgeBg: totalAntrean >= PO_MIN_START ? '#10B981' : '#3B82F6',
        title: 'Total Antrean PO: ' + totalAntrean + ' / ' + PO_MAX_SLOTS + ' User',
        greeting: 'Halo Admin,',
        intro: statusKet,
        rows: [
          { label: 'ID Pre-Order', value: poId },
          { label: 'Nama Pendaftar', value: nama },
          { label: 'Email Gmail', value: email },
          { label: 'WhatsApp', value: whatsapp },
          { label: 'Paket & Durasi', value: paket + ' (' + durasi + ')' },
          { label: 'Estimasi Harga', value: totalFmt }
        ],
        footerNote: 'Catatan pendaftar: ' + (catatan || '-')
      });

      sendPoEmail(ownerEmail, adminSubject, adminBody, adminHtml, cfg.brandName, email);
    }

    // 2. Email Konfirmasi Antrean ke Pembeli
    const buyerSubject = 'Pendaftaran Pre-Order Google AI Ultra (' + poId + ') - ' + cfg.brandName;
    const buyerBody =
      'Halo ' + nama + ',\n\n' +
      'Terima kasih telah mendaftar dalam antrean Pre-Order ' + paket + ' (' + durasi + ').\n' +
      'ID Pre-Order: ' + poId + '\n' +
      'Posisi Antrean: ' + totalAntrean + ' / ' + PO_MAX_SLOTS + ' slot\n\n' +
      'Saat ini Anda belum perlu melakukan pembayaran. Kami akan mengirimkan email konfirmasi serta tautan pembayaran resmi Midtrans setelah kuota minimum grup (' + PO_MIN_START + ' dari ' + PO_MAX_SLOTS + ' slot) terpenuhi.\n\n' +
      'Hormat kami,\n' + cfg.brandName;

    const buyerHtml = buildPoEmailHtml({
      badge: 'ANTREAN PRE-ORDER',
      badgeBg: '#F59E0B',
      title: 'Pendaftaran Pre-Order Berhasil Dicatat',
      greetingHtml: 'Halo <strong>' + poEscHtml(nama) + '</strong>,',
      introHtml: 'Terima kasih telah mendaftar dalam antrean Pre-Order <strong>' + poEscHtml(paket) + '</strong>. Saat ini Anda belum perlu melakukan pembayaran. Kami akan mengirimkan email konfirmasi serta tautan pembayaran resmi Midtrans setelah kuota minimum grup (<strong>' + PO_MIN_START + ' dari ' + PO_MAX_SLOTS + ' slot</strong>) terpenuhi.',
      rows: [
        { label: 'ID Pre-Order', value: poId },
        { label: 'Paket', value: paket },
        { label: 'Durasi', value: durasi },
        { label: 'Estimasi Harga', value: totalFmt },
        { label: 'Status Antrean', value: totalAntrean + ' / ' + PO_MAX_SLOTS + ' slot terisi' }
      ],
      footerNote: 'Mohon pastikan alamat Gmail Anda (' + email + ') tidak sedang tergabung dalam grup Google Family lain.'
    });

    sendPoEmail(email, buyerSubject, buyerBody, buyerHtml, cfg.brandName, ownerEmail);

    if (totalAntrean >= PO_MIN_START) {
      kirimKonfirmasiPO(true);
    }

    return poJsonResponse({
      status: 'success',
      po_id: poId,
      total_antrean: totalAntrean,
      max_slots: PO_MAX_SLOTS,
      min_start: PO_MIN_START
    });
  } catch (err) {
    console.error('Error handleCreatePreOrder:', err);
    return poJsonResponse({ status: 'error', message: 'Terjadi kesalahan saat menyimpan Pre-Order.' });
  }
}

/**
 * 1. Kirim Email Konfirmasi 1-Klik ke semua user berstatus ANTRIAN
 */
function kirimKonfirmasiPO(silent) {
  const sheet = getPreOrderSheet();
  const values = sheet.getDataRange().getValues();
  const cfg = (typeof readConfig === 'function') ? readConfig() : { brandName: 'SynthAI Digital' };
  const ownerEmail = Session.getEffectiveUser().getEmail();
  let sentCount = 0;

  for (let i = 1; i < values.length; i++) {
    const poId = String(values[i][1] || '').trim();
    const nama = String(values[i][2] || '').trim();
    const email = String(values[i][3] || '').trim();
    const paket = String(values[i][5] || 'Google AI Ultra (Maks. 5 User)').trim();
    const durasi = String(values[i][6] || '1 Bulan').trim();
    const harga = Number(values[i][7]) || 449000;
    const status = String(values[i][9] || '').trim().toUpperCase();

    if (status !== 'ANTRIAN' || !poId || !email) continue;

    const token = generatePoToken(poId, email);
    const yesUrl = PO_WEB_URL + 'confirm-po.html?po_id=' + encodeURIComponent(poId) + '&token=' + token + '&choice=yes';
    const noUrl = PO_WEB_URL + 'confirm-po.html?po_id=' + encodeURIComponent(poId) + '&token=' + token + '&choice=no';
    const totalFmt = 'Rp ' + harga.toLocaleString('id-ID');

    const subject = '[Konfirmasi Pre-Order] Kuota Google AI Ultra Telah Terpenuhi (' + poId + ')';
    const body =
      'Halo ' + nama + ',\n\n' +
      'Dengan senang hati kami informasikan bahwa kuota antrean grup ' + paket + ' (' + durasi + ' - ' + totalFmt + ') telah terpenuhi.\n' +
      'Mohon konfirmasi kesediaan Anda melalui salah satu tautan berikut:\n\n' +
      'YA, LANJUTKAN PRE-ORDER: ' + yesUrl + '\n' +
      'BATALKAN PRE-ORDER: ' + noUrl + '\n\n' +
      'Hormat kami,\n' + cfg.brandName;

    const htmlBody = buildPoEmailHtml({
      badge: 'KONFIRMASI ANTREAN',
      badgeBg: '#8B5CF6',
      title: 'Kuota Pre-Order Google AI Ultra Telah Terpenuhi',
      greetingHtml: 'Halo <strong>' + poEscHtml(nama) + '</strong>,',
      introHtml: 'Dengan senang hati kami informasikan bahwa kuota antrean grup <strong>' + poEscHtml(paket) + '</strong> telah terpenuhi. Sebelum kami mengirimkan tautan pembayaran resmi Midtrans, mohon konfirmasi kesediaan Anda untuk melanjutkan pemesanan melalui tombol di bawah ini:',
      rows: [
        { label: 'ID Pre-Order', value: poId },
        { label: 'Paket', value: paket + ' (' + durasi + ')' },
        { label: 'Total Tagihan', value: totalFmt }
      ],
      primaryBtn: { text: 'Ya, Lanjutkan Pre-Order', url: yesUrl, bg: '#10B981' },
      secondaryBtn: { text: 'Batalkan Pre-Order', url: noUrl, bg: '#EF4444' },
      footerNote: 'Apabila Anda memilih "Ya, Lanjutkan Pre-Order", status Anda akan otomatis diperbarui menjadi SIAP AKTIF dan tautan pembayaran Midtrans akan segera kami kirimkan.'
    });

    sendPoEmail(email, subject, body, htmlBody, cfg.brandName, ownerEmail);
    sheet.getRange(i + 1, 10).setValue('MENUNGGU_KONFIRMASI');
    sentCount++;
  }

  const msg = 'Email konfirmasi 1-klik terkirim ke ' + sentCount + ' user ANTRIAN.';
  Logger.log(msg);
  if (!silent) {
    try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
  }
}

/**
 * Logika inti konfirmasi 1-klik Pre-Order -> otomatis ubah status ke SIAP_AKTIF / BATAL
 */
function processConfirmPreOrder(rawPoId, rawToken, rawChoice) {
  const poId = String(rawPoId || '').trim();
  const token = String(rawToken || '').trim();
  const choice = String(rawChoice || '').trim().toLowerCase();

  if (!poId || !token || (choice !== 'yes' && choice !== 'no')) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      title: 'Tautan Tidak Valid',
      message: 'Parameter konfirmasi tidak lengkap atau tautan sudah rusak.',
      color: '#F87171',
      newStatus: ''
    };
  }

  const sheet = getPreOrderSheet();
  const values = sheet.getDataRange().getValues();
  const cfg = (typeof readConfig === 'function') ? readConfig() : { brandName: 'SynthAI Digital' };
  const ownerEmail = Session.getEffectiveUser().getEmail();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][1] || '').trim() !== poId) continue;

    const nama = String(values[i][2] || '').trim();
    const email = String(values[i][3] || '').trim();
    const currentStatus = String(values[i][9] || '').trim().toUpperCase();

    if (token !== generatePoToken(poId, email)) {
      return {
        ok: false,
        code: 'INVALID_TOKEN',
        title: 'Akses Ditolak',
        message: 'Token verifikasi tidak cocok.',
        color: '#F87171',
        newStatus: ''
      };
    }
    if (currentStatus !== 'ANTRIAN' && currentStatus !== 'MENUNGGU_KONFIRMASI') {
      return {
        ok: true,
        code: 'ALREADY_CONFIRMED',
        title: 'Status Sudah Tercatat',
        message: 'Halo ' + poEscHtml(nama) + ', status Pre-Order <strong>' + poEscHtml(poId) + '</strong> Anda saat ini telah tercatat sebagai <strong>' + poEscHtml(currentStatus) + '</strong>.',
        color: '#38BDF8',
        newStatus: currentStatus
      };
    }

    const newStatus = choice === 'yes' ? 'SIAP_AKTIF' : 'BATAL';
    sheet.getRange(i + 1, 10).setValue(newStatus);
    values[i][9] = newStatus;

    let totalSiap = 0;
    for (let k = 1; k < values.length; k++) {
      if (String(values[k][9] || '').trim().toUpperCase() === 'SIAP_AKTIF') totalSiap++;
    }

    if (ownerEmail) {
      const readyPrefix = (newStatus === 'SIAP_AKTIF' && totalSiap >= PO_MIN_START) ? '[SIAP KIRIM LINK BAYAR!] ' : '';
      const adminSubj = readyPrefix + '[KONFIRMASI PO: ' + newStatus + '] ' + nama + ' (' + totalSiap + '/' + PO_MAX_SLOTS + ' SIAP_AKTIF)';
      const adminBody = 'Peserta telah merespons konfirmasi PO:\nID: ' + poId + '\nNama: ' + nama + '\nStatus: ' + newStatus + '\nTotal SIAP_AKTIF: ' + totalSiap + '/' + PO_MAX_SLOTS;
      const adminHtml = buildPoEmailHtml({
        badge: newStatus === 'SIAP_AKTIF' ? 'KONFIRMASI LANJUT' : 'PRE-ORDER DIBATALKAN',
        badgeBg: newStatus === 'SIAP_AKTIF' ? '#10B981' : '#EF4444',
        title: 'Total SIAP_AKTIF: ' + totalSiap + ' / ' + PO_MAX_SLOTS + ' Slot',
        greeting: 'Halo Admin,',
        introHtml: totalSiap >= PO_MIN_START
          ? 'Kuota minimum telah terkonfirmasi. Silakan jalankan fungsi <strong>kirimLinkBayarPO()</strong> di Apps Script untuk mengirimkan tautan pembayaran Midtrans.'
          : 'Menunggu konfirmasi dari peserta antrean lainnya.',
        rows: [
          { label: 'ID Pre-Order', value: poId },
          { label: 'Nama', value: nama },
          { label: 'Email', value: email },
          { label: 'Status Baru', value: newStatus }
        ]
      });
      sendPoEmail(ownerEmail, adminSubj, adminBody, adminHtml, cfg.brandName, email);
    }

    if (newStatus === 'SIAP_AKTIF') {
      return {
        ok: true,
        code: 'CONFIRMED',
        title: 'Konfirmasi Berhasil',
        message: 'Terima kasih, <strong>' + poEscHtml(nama) + '</strong>. Status Pre-Order Anda (<strong>' + poEscHtml(poId) + '</strong>) telah diperbarui menjadi <strong>SIAP AKTIF</strong>.<br><br>Tautan pembayaran resmi Midtrans akan segera kami kirimkan ke alamat email Anda.',
        color: '#34D399',
        newStatus: newStatus
      };
    }
    return {
      ok: true,
      code: 'CANCELLED',
      title: 'Pre-Order Dibatalkan',
      message: 'Halo ' + poEscHtml(nama) + ', pendaftaran Pre-Order <strong>' + poEscHtml(poId) + '</strong> Anda telah dibatalkan. Terima kasih atas konfirmasi Anda.',
      color: '#FBBF24',
      newStatus: newStatus
    };
  }

  return {
    ok: false,
    code: 'NOT_FOUND',
    title: 'Data Tidak Ditemukan',
    message: 'ID Pre-Order tidak ditemukan di sistem kami.',
    color: '#F87171',
    newStatus: ''
  };
}

/**
 * Handler JSON (dipanggil dari confirm-po.html via POST)
 */
function handleConfirmPreOrderJson(body) {
  const res = processConfirmPreOrder(
    body && body.po_id,
    body && body.token,
    body && body.choice
  );
  return poJsonResponse({
    status: res.ok ? 'success' : 'error',
    code: res.code,
    title: res.title,
    message: res.message,
    color: res.color,
    new_status: res.newStatus
  });
}

/**
 * Handler HTML langsung (fallback untuk tautan lama GET ?action=confirm_po)
 */
function handleConfirmPreOrder(e) {
  const res = processConfirmPreOrder(
    e && e.parameter && e.parameter.po_id,
    e && e.parameter && e.parameter.token,
    e && e.parameter && e.parameter.choice
  );
  const html =
    '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + poEscHtml(res.title) + '</title></head>' +
    '<body style="margin:0;padding:32px 16px;background:#070B19;color:#F8FAFC;font-family:Arial,sans-serif;text-align:center;">' +
    '<div style="max-width:460px;margin:40px auto;background:#0F172E;border:1px solid rgba(148,163,184,0.25);border-radius:16px;padding:32px 24px;">' +
    '<img src="' + PO_LOGO_URL + '" alt="SynthAI Digital" width="56" height="56" style="border-radius:50%;border:2px solid rgba(56,189,248,0.6);margin-bottom:14px;">' +
    '<h2 style="margin:0 0 12px;color:' + res.color + ';">' + poEscHtml(res.title) + '</h2>' +
    '<p style="color:#CBD5E1;line-height:1.6;margin:0;">' + res.message + '</p>' +
    '<p style="margin-top:24px;font-size:12px;color:#64748B;">SynthAI Digital</p>' +
    '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(res.title);
}

/**
 * 2. Buat link bayar Midtrans Snap (berlaku 24 jam) untuk status SIAP_AKTIF & kirim email berlogo
 */
function kirimLinkBayarPO() {
  const mt = getMidtransConfig();
  if (!mt.serverKey) {
    try { SpreadsheetApp.getUi().alert('MIDTRANS_SERVER_KEY belum diset di Script Properties!'); } catch (e) {}
    return;
  }

  const sheet = getPreOrderSheet();
  const values = sheet.getDataRange().getValues();
  const cfg = (typeof readConfig === 'function') ? readConfig() : { brandName: 'SynthAI Digital' };
  const ownerEmail = Session.getEffectiveUser().getEmail();
  const authHeader = 'Basic ' + Utilities.base64Encode(mt.serverKey + ':');

  let sentCount = 0;
  let errorList = [];

  for (let i = 1; i < values.length; i++) {
    const poId = String(values[i][1] || '').trim();
    const nama = String(values[i][2] || '').trim();
    const email = String(values[i][3] || '').trim();
    const paket = String(values[i][5] || 'Google AI Ultra (Maks. 5 User)').trim();
    const durasi = String(values[i][6] || '1 Bulan').trim();
    const harga = Number(values[i][7]) || 449000;
    const status = String(values[i][9] || '').trim().toUpperCase();
    const existingLink = String(values[i][10] || '').trim();

    if (status !== 'SIAP_AKTIF' || existingLink) continue;

    let midtransOrderId = poId;
    const snapPayload = {
      transaction_details: { order_id: midtransOrderId, gross_amount: harga },
      item_details: [{ id: 'ai-ultra-po', price: harga, quantity: 1, name: (paket + ' (' + durasi + ')').substring(0, 50) }],
      customer_details: { first_name: nama.substring(0, 50), email: email },
      expiry: { unit: 'hours', duration: 24 }
    };

    try {
      let res = UrlFetchApp.fetch(mt.snapUrl, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: authHeader, Accept: 'application/json' },
        payload: JSON.stringify(snapPayload),
        muteHttpExceptions: true
      });
      let code = res.getResponseCode();
      let resText = res.getContentText() || '{}';

      // Jika order_id sudah pernah dipakai di Midtrans (pesan Inggris atau Indonesia), retry otomatis dengan akhiran -Rxx
      const resLower = resText.toLowerCase();
      if (code === 400 && (resLower.indexOf('already been taken') !== -1 || resLower.indexOf('sudah digunakan') !== -1)) {
        midtransOrderId = poId.replace(/-R\d+$/, '') + '-R' + Math.floor(10 + Math.random() * 90);
        snapPayload.transaction_details.order_id = midtransOrderId;
        res = UrlFetchApp.fetch(mt.snapUrl, {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: authHeader, Accept: 'application/json' },
          payload: JSON.stringify(snapPayload),
          muteHttpExceptions: true
        });
        code = res.getResponseCode();
        resText = res.getContentText() || '{}';
      }

      const json = JSON.parse(resText);

      if (code >= 200 && code < 300 && json.redirect_url) {
        if (midtransOrderId !== poId) {
          sheet.getRange(i + 1, 2).setValue(midtransOrderId);
        }
        sheet.getRange(i + 1, 11).setValue(json.redirect_url);
        sheet.getRange(i + 1, 10).setValue('MENUNGGU_BAYAR');

        const totalFmt = 'Rp ' + harga.toLocaleString('id-ID');
        const subject = '[Tagihan Pre-Order] Tautan Pembayaran Google AI Ultra (' + midtransOrderId + ') - ' + cfg.brandName;
        const body = 'Halo ' + nama + ',\n\nKuota grup Pre-Order ' + paket + ' (' + durasi + ') telah siap diaktifkan.\nSilakan selesaikan pembayaran sebesar ' + totalFmt + ' (batas waktu 24 jam) melalui tautan resmi Midtrans berikut:\n' + json.redirect_url + '\n\nHormat kami,\n' + cfg.brandName;

        const htmlBody = buildPoEmailHtml({
          badge: 'TAGIHAN PEMBAYARAN',
          badgeBg: '#2563EB',
          title: 'Tautan Pembayaran Pre-Order Anda Telah Siap',
          greetingHtml: 'Halo <strong>' + poEscHtml(nama) + '</strong>,',
          introHtml: 'Kuota grup Pre-Order <strong>' + poEscHtml(paket) + '</strong> telah siap untuk diaktifkan. Mohon selesaikan pembayaran melalui halaman resmi Midtrans (QRIS, BCA Virtual Account, DANA, atau ShopeePay) dalam batas waktu <strong>24 jam</strong>:',
          rows: [
            { label: 'ID Pre-Order', value: midtransOrderId },
            { label: 'Paket', value: paket + ' (' + durasi + ')' },
            { label: 'Email Aktivasi', value: email },
            { label: 'Total Tagihan', value: totalFmt },
            { label: 'Batas Pembayaran', value: '24 Jam' }
          ],
          primaryBtn: { text: 'Lanjutkan ke Pembayaran', url: json.redirect_url, bg: '#2563EB' },
          footerNote: 'Apabila tombol di atas tidak dapat diklik, silakan salin dan buka tautan berikut di peramban Anda: ' + json.redirect_url
        });

        sendPoEmail(email, subject, body, htmlBody, cfg.brandName, ownerEmail);
        sentCount++;
      } else {
        errorList.push(midtransOrderId + ': HTTP ' + code + ' ' + resText);
      }
    } catch (err) {
      errorList.push(poId + ': ' + err.toString());
    }
  }

  const summaryMsg = 'Link bayar terkirim ke ' + sentCount + ' user.' + (errorList.length ? ('\n\nError:\n' + errorList.join('\n')) : '');
  Logger.log(summaryMsg);
  try { SpreadsheetApp.getUi().alert(summaryMsg); } catch (e) {}
}

/**
 * 3. Cek status pembayaran Midtrans otomatis (tiap 5 menit) -> update ke PAID / EXPIRED / BATAL
 */
function cekStatusPembayaranPO() {
  const mt = getMidtransConfig();
  if (!mt.serverKey) return;

  const sheet = getPreOrderSheet();
  const values = sheet.getDataRange().getValues();
  const cfg = (typeof readConfig === 'function') ? readConfig() : { brandName: 'SynthAI Digital' };
  const ownerEmail = Session.getEffectiveUser().getEmail();
  const authHeader = 'Basic ' + Utilities.base64Encode(mt.serverKey + ':');

  for (let i = 1; i < values.length; i++) {
    const poId = String(values[i][1] || '').trim();
    const nama = String(values[i][2] || '').trim();
    const email = String(values[i][3] || '').trim();
    const wa = String(values[i][4] || '').trim();
    const paket = String(values[i][5] || '').trim();
    const durasi = String(values[i][6] || '').trim();
    const harga = Number(values[i][7]) || 449000;
    const status = String(values[i][9] || '').trim().toUpperCase();

    if (status !== 'MENUNGGU_BAYAR' || !poId) continue;

    try {
      const res = UrlFetchApp.fetch(mt.apiBase + encodeURIComponent(poId) + '/status', {
        method: 'get',
        headers: { Authorization: authHeader, Accept: 'application/json' },
        muteHttpExceptions: true
      });
      if (res.getResponseCode() !== 200) continue;

      const data = JSON.parse(res.getContentText() || '{}');
      const trxStatus = String(data.transaction_status || '').toLowerCase();
      const fraudStatus = String(data.fraud_status || '').toLowerCase();

      let newStatus = '';
      if (trxStatus === 'settlement' || (trxStatus === 'capture' && (fraudStatus === 'accept' || fraudStatus === ''))) {
        newStatus = 'PAID';
      } else if (trxStatus === 'expire') {
        newStatus = 'EXPIRED';
      } else if (trxStatus === 'cancel' || trxStatus === 'deny') {
        newStatus = 'BATAL';
      }

      if (newStatus) {
        sheet.getRange(i + 1, 10).setValue(newStatus);
        values[i][9] = newStatus;

        if (newStatus === 'PAID') {
          let totalPaidNow = 0;
          for (let k = 1; k < values.length; k++) {
            if (String(values[k][9] || '').trim().toUpperCase() === 'PAID') totalPaidNow++;
          }
          const totalFmt = 'Rp ' + harga.toLocaleString('id-ID');

          if (ownerEmail) {
            const adminSubject = '[PO LUNAS ' + totalPaidNow + '/' + PO_MAX_SLOTS + '] ' + poId + ' - ' + nama;
            const adminBody = 'Pembayaran PO diterima! Total PAID: ' + totalPaidNow + '/' + PO_MAX_SLOTS + '\nID: ' + poId + '\nNama: ' + nama + '\nEmail: ' + email;
            const adminHtml = buildPoEmailHtml({
              badge: 'PEMBAYARAN DITERIMA',
              badgeBg: '#10B981',
              title: 'Total PO Lunas: ' + totalPaidNow + ' / ' + PO_MAX_SLOTS + ' Slot',
              greeting: 'Halo Admin,',
              introHtml: totalPaidNow >= PO_MIN_START
                ? '<strong>Kuota pembayaran telah memenuhi syarat aktivasi grup.</strong> Silakan aktifkan paket Google AI Ultra dan kirimkan undangan Google Family kepada seluruh peserta berstatus PAID.'
                : 'Pembayaran telah diterima. Menunggu peserta lain menyelesaikan pembayaran.',
              rows: [
                { label: 'ID Pre-Order', value: poId },
                { label: 'Nama', value: nama },
                { label: 'Gmail', value: email },
                { label: 'WhatsApp', value: wa },
                { label: 'Nominal', value: totalFmt }
              ]
            });
            sendPoEmail(ownerEmail, adminSubject, adminBody, adminHtml, cfg.brandName, email);
          }

          if (email) {
            const buyerSubject = 'Pembayaran Pre-Order Diterima (' + poId + ') - ' + cfg.brandName;
            const buyerBody = 'Halo ' + nama + ',\n\nTerima kasih, pembayaran Pre-Order Anda sebesar ' + totalFmt + ' telah kami terima. Tim admin kami akan segera mengirimkan undangan Google Family ke alamat email ' + email + ' setelah seluruh slot grup siap diaktifkan.\n\nHormat kami,\n' + cfg.brandName;
            const buyerHtml = buildPoEmailHtml({
              badge: 'PEMBAYARAN LUNAS',
              badgeBg: '#10B981',
              title: 'Terima Kasih, Pembayaran Anda Telah Diterima',
              greetingHtml: 'Halo <strong>' + poEscHtml(nama) + '</strong>,',
              introHtml: 'Pembayaran Pre-Order Anda telah berhasil diverifikasi secara otomatis. Tim admin kami akan segera mengirimkan undangan resmi <strong>Google Family</strong> ke alamat email <strong>' + poEscHtml(email) + '</strong> setelah seluruh slot grup siap diaktifkan.',
              rows: [
                { label: 'ID Pre-Order', value: poId },
                { label: 'Paket', value: paket + ' (' + durasi + ')' },
                { label: 'Total Dibayar', value: totalFmt },
                { label: 'Status', value: 'PAID (Lunas)' }
              ]
            });
            sendPoEmail(email, buyerSubject, buyerBody, buyerHtml, cfg.brandName, ownerEmail);
          }
        }
      }
    } catch (err) {
      console.error('Gagal cek status PO ' + poId + ':', err);
    }
  }
}

function setupTriggerCekPO() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === 'cekStatusPembayaranPO') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('cekStatusPembayaranPO').timeBased().everyMinutes(5).create();
  const msg = 'Trigger cekStatusPembayaranPO (tiap 5 menit) aktif!';
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) {}
}