/**
 * SynthAI Digital — Konfigurasi Produk, Harga, Kontak & Endpoint API
 * Ubah data di file ini jika ada perubahan harga, promo, nomor WA, atau URL API.
 */
window.SynthAI = window.SynthAI || {};

window.SynthAI.CONFIG = {
    // Endpoint tunggal Google Apps Script Web App (Testimoni, Statistik & Payment Gateway Midtrans)
    API_URL: 'https://script.google.com/macros/s/AKfycbwyL-sJRiSlXeC6miG9fKTUbIkN8gZByfTbRMB8ayu00uUz5-NaLYUakWiPAJ0moJ_A_A/exec',

    ADMIN_WA: '6285172050529',

    ENABLED_PAYMENTS: {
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
    },

    PAYMENT_METHODS: [
        // E-Money / QRIS
        { id: 'QRIS', name: 'QRIS', stripName: 'QRIS', category: 'Semua E-Wallet & Bank', fullName: 'QRIS (Semua E-Wallet & Mobile Banking)', icon: 'assets/img/payments/qris.svg' },
        { id: 'DANA', name: 'DANA', stripName: 'DANA', category: 'E-Wallet', fullName: 'DANA', icon: 'assets/img/payments/dana.svg' },
        { id: 'SHOPEEPAY', name: 'ShopeePay', stripName: 'ShopeePay', category: 'E-Wallet', fullName: 'ShopeePay', icon: 'assets/img/payments/shopeepay.svg' },
        { id: 'GOPAY', name: 'GoPay', stripName: 'GoPay', category: 'E-Wallet', fullName: 'GoPay', icon: 'assets/img/payments/gopay.svg' },
        { id: 'OVO', name: 'OVO', stripName: 'OVO', category: 'E-Wallet', fullName: 'OVO', icon: 'assets/img/payments/ovo.svg' },

        // Bank Transfer / Virtual Account
        { id: 'BCA_VA', name: 'BCA VA', stripName: 'BCA', category: 'Virtual Account', fullName: 'BCA Virtual Account', icon: 'assets/img/payments/bca.svg' },
        { id: 'MANDIRI_VA', name: 'Mandiri', stripName: 'Mandiri', category: 'Bill Payment', fullName: 'Mandiri Bill Payment', icon: 'assets/img/payments/mandiri.svg' },
        { id: 'BNI_VA', name: 'BNI VA', stripName: 'BNI', category: 'Virtual Account', fullName: 'BNI Virtual Account', icon: 'assets/img/payments/bni.svg' },
        { id: 'BRI_VA', name: 'BRI VA', stripName: 'BRI', category: 'Virtual Account', fullName: 'BRI Virtual Account', icon: 'assets/img/payments/bri.svg' },
        { id: 'PERMATA_VA', name: 'Permata VA', stripName: 'Permata', category: 'Virtual Account', fullName: 'Permata Virtual Account', icon: 'assets/img/payments/permata.svg' },
        { id: 'CIMB_VA', name: 'CIMB VA', stripName: 'CIMB', category: 'Virtual Account', fullName: 'CIMB Niaga Virtual Account', icon: 'assets/img/payments/cimb.svg' },
        { id: 'BSI_VA', name: 'BSI VA', stripName: 'BSI', category: 'Virtual Account', fullName: 'BSI Virtual Account', icon: 'assets/img/payments/bsi.svg' },
        { id: 'SEABANK_VA', name: 'SeaBank VA', stripName: 'SeaBank', category: 'Virtual Account', fullName: 'SeaBank Virtual Account', icon: 'assets/img/payments/seabank.svg' },
        { id: 'DANAMON_VA', name: 'Danamon VA', stripName: 'Danamon', category: 'Virtual Account', fullName: 'Danamon Virtual Account', icon: 'assets/img/payments/danamon.svg' },

        // Card Payment
        { id: 'CREDIT_CARD', name: 'Kartu Kredit', stripName: 'Kartu', category: 'Kartu Kredit / Debit', fullName: 'Kartu Kredit / Debit', icon: 'assets/img/payments/card.svg' },
        { id: 'GOOGLE_PAY', name: 'Google Pay', stripName: 'GPay', category: 'Digital Wallet', fullName: 'Google Pay', icon: 'assets/img/payments/gpay.svg' }
    ],

    DURATION_LABELS: {
        '1': '1 Bulan',
        '3': '3 Bulan',
        '6': '6 Bulan',
        '12': '1 Tahun (12 Bulan)'
    },

    ACTIVE_PACKAGE_KEYS: ['plus-lega', 'pro-lega'],

    ULTRA_PREORDER: {
        name: 'Google AI Ultra (Maks. 5 User)',
        price: 449000,
        duration: '1 Bulan',
        maxUsers: 5,
        minSlotsToStart: 4
    },

    PACKAGES: {
        'plus-lega': {
            name: 'Google AI Plus — Lega (Grup 3 Orang)',
            onlyOneMonth: false,
            prices: { '1': 55000, '3': 155000, '6': 299000, '12': 575000 },
            savings: { '1': '', '3': 'Hemat Rp 10.000', '6': 'Hemat Rp 31.000', '12': 'Hemat Rp 85.000' }
        },
        'plus-lega-4': {
            name: 'Google AI Plus — Hemat (Grup 4 Orang)',
            onlyOneMonth: false,
            prices: { '1': 45000, '3': 125000, '6': 239000, '12': 459000 },
            savings: { '1': '', '3': 'Hemat Rp 10.000', '6': 'Hemat Rp 31.000', '12': 'Hemat Rp 81.000' }
        },
        'plus-lega-2': {
            name: 'Google AI Plus — Privat (Grup 2 Orang)',
            onlyOneMonth: false,
            prices: { '1': 69000, '3': 195000, '6': 379000, '12': 599000 },
            savings: { '1': '', '3': 'Hemat Rp 12.000', '6': 'Hemat Rp 35.000', '12': 'Hemat Rp 229.000' }
        },
        'plus-mandiri': {
            name: 'Google AI Plus — Mandiri (1 User Family) [PROMO]',
            onlyOneMonth: true,
            prices: { '1': 50000 },
            savings: { '1': 'Promo Khusus 1 Bulan' }
        },
        'pro-lega': {
            name: 'Google AI Pro — Lega (Grup 3 Orang)',
            onlyOneMonth: false,
            prices: { '1': 135000, '3': 380000, '6': 749000, '12': 1459000 },
            savings: { '1': '', '3': 'Hemat Rp 25.000', '6': 'Hemat Rp 61.000', '12': 'Hemat Rp 161.000' }
        },
        'pro-lega-4': {
            name: 'Google AI Pro — Hemat (Grup 4 Orang)',
            onlyOneMonth: false,
            prices: { '1': 109000, '3': 309000, '6': 599000, '12': 1149000 },
            savings: { '1': '', '3': 'Hemat Rp 18.000', '6': 'Hemat Rp 55.000', '12': 'Hemat Rp 159.000' }
        },
        'pro-lega-2': {
            name: 'Google AI Pro — Privat (Grup 2 Orang)',
            onlyOneMonth: false,
            prices: { '1': 199000, '3': 575000, '6': 1129000, '12': 2199000 },
            savings: { '1': '', '3': 'Hemat Rp 22.000', '6': 'Hemat Rp 65.000', '12': 'Hemat Rp 189.000' }
        }
    },

    /**
     * Konfigurasi Voucher Diskon (Fallback jika API Sheet belum termuat)
     * - enabled: true / false (matikan sementara tanpa menghapus kode)
     * - showOnWeb: true -> tampil di banner promo & tombol cepat modal; false -> voucher rahasia (ketik manual)
     * - type: 'percent' (persen) atau 'fixed' (potongan nominal Rp)
     * - value: angka diskon (misal 10 untuk 10%, atau 15000 untuk Rp 15.000)
     * - maxDiscount: batas maksimal potongan Rp (khusus type 'percent', 0 jika tanpa batas)
     * - minOrder: minimal total belanja Rp (0 jika tanpa minimal)
     * - validFrom / validUntil: tanggal berlaku format 'YYYY-MM-DD'
     */
    VOUCHERS: {
        'DESEMBER': {
            enabled: true,
            showOnWeb: true,
            label: 'Promo Spesial Desember 2026',
            type: 'percent',
            value: 10,
            maxDiscount: 50000,
            minOrder: 0,
            validFrom: '2026-12-01',
            validUntil: '2026-12-31'
        },
        'DESEMBER10': {
            enabled: true,
            showOnWeb: false,
            label: 'Promo Spesial Desember 2026',
            type: 'percent',
            value: 10,
            maxDiscount: 50000,
            minOrder: 0,
            validFrom: '2026-12-01',
            validUntil: '2026-12-31'
        }
    }
};
