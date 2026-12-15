const SHEET_TESTIMONI = 'SynthAl_Testimoni';

// 1. Mengambil testimoni yang berstatus "Tampil"
function handleGetTestimoni() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_TESTIMONI);
  if (!sheet) {
    return jsonResponse({ status: 'error', message: 'Sheet tidak ditemukan', data: [] });
  }

  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) {
    return jsonResponse({ status: 'success', data: [] });
  }

  const headers = rows[0].map(h => String(h).trim());
  const data = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = row[idx];
    });

    if (String(obj.Status || '').trim().toLowerCase() === 'tampil') {
      data.push({
        id: obj.TestiID,
        tanggal: obj.Tanggal instanceof Date
          ? Utilities.formatDate(obj.Tanggal, 'Asia/Jakarta', 'yyyy-MM-dd')
          : String(obj.Tanggal || ''),
        nama: String(obj.Nama || '').trim(),
        profesi: String(obj.Profesi || '').trim(),
        paket: String(obj.Paket || '').trim(),
        rating: Math.min(5, Math.max(1, Number(obj.Rating) || 5)),
        isi: String(obj.IsiTestimoni || '').trim(),
        sumber: String(obj.Sumber || 'Web').trim()
      });
    }
  }

  data.reverse();
  return jsonResponse({ status: 'success', data: data });
}

// 2. Menerima input testimoni baru
function handlePostTestimoni(payload) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_TESTIMONI);
    if (!sheet) {
      return jsonResponse({ status: 'error', message: 'Sheet tidak ditemukan' });
    }

    const nama = String(payload.nama || '').trim().slice(0, 60);
    const profesi = String(payload.profesi || 'Pelanggan').trim().slice(0, 60);
    const paket = String(payload.paket || '').trim().slice(0, 80);
    const rating = Math.min(5, Math.max(1, parseInt(payload.rating, 10) || 5));
    const isi = String(payload.isi || '').trim().slice(0, 400);

    if (!nama || !isi || isi.length < 10) {
      return jsonResponse({ status: 'error', message: 'Nama dan ulasan (min. 10 karakter) wajib diisi.' });
    }

    const colA = sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), 1).getValues();
    let targetRow = -1;
    let maxNum = 0;

    for (let r = 1; r < colA.length; r++) {
      const cellVal = String(colA[r][0] || '').trim();
      if (!cellVal && targetRow === -1) {
        targetRow = r + 1;
      }
      const match = cellVal.match(/^TST-(\d+)$/i);
      if (match) {
        maxNum = Math.max(maxNum, parseInt(match[1], 10));
      }
    }

    if (targetRow === -1) {
      targetRow = sheet.getLastRow() + 1;
    }

    const testiId = 'TST-' + String(maxNum + 1).padStart(3, '0');
    const tanggal = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');

    sheet.getRange(targetRow, 1, 1, 9).setValues([[
      testiId,
      tanggal,
      nama,
      profesi,
      paket,
      rating,
      isi,
      'Pending',
      'Web'
    ]]);

    const statusRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Pending', 'Tampil'], true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(targetRow, 8).setDataValidation(statusRule);

    return jsonResponse({ status: 'success', id: testiId, message: 'Testimoni terkirim dan menunggu moderasi.' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.message });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}