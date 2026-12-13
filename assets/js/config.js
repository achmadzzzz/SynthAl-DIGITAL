/**
 * SynthAI Digital — Konfigurasi Produk, Harga, Kontak & Endpoint API
 * Ubah data di file ini jika ada perubahan harga, promo, nomor WA, atau URL API.
 */
window.SynthAI = window.SynthAI || {};

window.SynthAI.CONFIG = {
    // Google Apps Script Web App (Tab: SynthAl_Testimoni) — GET & POST
    TESTIMONIAL_API_URL: 'https://script.google.com/macros/s/AKfycbwyL-sJRiSlXeC6miG9fKTUbIkN8gZByfTbRMB8ayu00uUz5-NaLYUakWiPAJ0moJ_A_A/exec',

    // Endpoint Backend Payment Gateway Otomatis (Midtrans / Tripay / Duitku)
    // Harus mengembalikan { status: "success", payment_url, order_id }
    PAYMENT_GATEWAY_API_URL: 'https://script.google.com/macros/s/AKfycbwyL-sJRiSlXeC6miG9fKTUbIkN8gZByfTbRMB8ayu00uUz5-NaLYUakWiPAJ0moJ_A_A/exec',

    ADMIN_WA: '6285172050529',

    PAYMENT_METHOD_LABELS: {
        'QRIS': 'QRIS (Semua E-Wallet & Mobile Banking)',
        'BCA_VA': 'BCA Virtual Account',
        'DANA': 'DANA',
        'SHOPEEPAY': 'ShopeePay'
    },

    DURATION_LABELS: {
        '1': '1 Bulan',
        '3': '3 Bulan',
        '6': '6 Bulan',
        '12': '1 Tahun (12 Bulan)'
    },

    ACTIVE_PACKAGE_KEYS: ['plus-lega', 'pro-lega'],

    PACKAGES: {
        'plus-lega': {
            name: 'Google AI Plus — Paket Lega (Maks. 3 User)',
            onlyOneMonth: false,
            prices: { '1': 55000, '3': 155000, '6': 299000, '12': 575000 },
            savings: { '1': '', '3': 'Hemat Rp 10.000', '6': 'Hemat Rp 31.000', '12': 'Hemat Rp 85.000' }
        },
        'plus-mandiri': {
            name: 'Google AI Plus — Mandiri (1 User Family) [PROMO]',
            onlyOneMonth: true,
            prices: { '1': 50000 },
            savings: { '1': 'Promo Khusus 1 Bulan' }
        },
        'pro-lega': {
            name: 'Google AI Pro — Paket Lega (Maks. 3 User)',
            onlyOneMonth: false,
            prices: { '1': 135000, '3': 380000, '6': 749000, '12': 1459000 },
            savings: { '1': '', '3': 'Hemat Rp 25.000', '6': 'Hemat Rp 61.000', '12': 'Hemat Rp 161.000' }
        }
    }
};
