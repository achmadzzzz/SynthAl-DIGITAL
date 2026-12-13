/**
 * SynthAI Digital — Bootstrap Aplikasi & Komponen Umum
 */
(function (ns) {
    /**
     * Mobile Navigation Toggle
     */
    function initMobileMenu() {
        const mobileMenuBtn = document.getElementById('mobileMenuBtn');
        const mobileMenu = document.getElementById('mobileMenu');
        if (!mobileMenuBtn || !mobileMenu) return;

        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('open');
        });

        document.querySelectorAll('.mobile-nav-link').forEach((link) => {
            link.addEventListener('click', () => {
                mobileMenu.classList.remove('open');
            });
        });
    }

    /**
     * Status Operasional Admin Real-Time (WIB: 08.00 - 22.00)
     */
    function updateAdminStatusWIB() {
        const pill = document.getElementById('adminStatusPill');
        const textEl = document.getElementById('adminStatusText');
        if (!pill || !textEl) return;

        let hourWIB = 12;
        try {
            const fmt = new Intl.DateTimeFormat('en-US', {
                timeZone: 'Asia/Jakarta',
                hour: 'numeric',
                hour12: false
            });
            hourWIB = parseInt(fmt.format(new Date()), 10);
        } catch (err) {
            hourWIB = (new Date().getUTCHours() + 7) % 24;
        }

        const isOnline = hourWIB >= 8 && hourWIB < 22;
        if (isOnline) {
            pill.classList.remove('offline');
            textEl.innerHTML = 'Admin Online &bull; Proses Cepat 5–15 Menit (08.00 – 22.00 WIB)';
        } else {
            pill.classList.add('offline');
            textEl.innerHTML = 'Di Luar Jam Operasional &bull; Diproses Mulai 08.00 WIB';
        }
    }

    /**
     * FAQ Accordion Interaktif
     */
    function initFaqAccordion() {
        document.querySelectorAll('.faq-question').forEach((btn) => {
            btn.addEventListener('click', () => {
                const currentItem = btn.parentElement;
                const isOpen = currentItem.classList.contains('open');

                document.querySelectorAll('.faq-item').forEach((item) => {
                    item.classList.remove('open');
                    const qBtn = item.querySelector('.faq-question');
                    if (qBtn) qBtn.setAttribute('aria-expanded', 'false');
                });

                if (!isOpen) {
                    currentItem.classList.add('open');
                    btn.setAttribute('aria-expanded', 'true');
                }
            });
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initMobileMenu();
        updateAdminStatusWIB();
        setInterval(updateAdminStatusWIB, 60000);
        initFaqAccordion();

        const orderCtrl = ns.order.init();
        const testiCtrl = ns.testimonials.init();

        // Tutup modal aktif saat menekan Escape
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            if (orderCtrl && orderCtrl.isOpen()) orderCtrl.closeModal();
            if (testiCtrl && testiCtrl.isOpen()) testiCtrl.closeModal();
        });
    });
})(window.SynthAI);
