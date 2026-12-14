/**
 * SynthAI Digital — Modul Katalog Paket, Modal Pemesanan, Payment Gateway & WhatsApp
 */
window.SynthAI = window.SynthAI || {};

(function (ns) {
    const { CONFIG, utils } = ns;
    const {
        ADMIN_WA,
        PAYMENT_GATEWAY_API_URL,
        PAYMENT_METHOD_LABELS,
        DURATION_LABELS,
        PACKAGES,
        ACTIVE_PACKAGE_KEYS
    } = CONFIG;
    const { formatRupiah, showToast, openWhatsApp } = utils;

    let currentDuration = '1';
    let modalDuration = '1';
    let selectedOrderType = 'baru';
    let selectedPaymentMethod = 'QRIS';
    let lastGeneratedInvoiceId = '';
    let statusPollTimer = null;
    let isPollingStatus = false;
    let currentPaymentStatus = 'PENDING';

    const ORDER_TYPE_LABELS = {
        baru: 'Langganan Baru',
        perpanjangan: 'Perpanjangan Akun'
    };

    /**
     * Katalog Duration Tabs & Aturan Khusus Kartu Mandiri (hanya 1 Bulan)
     */
    function initCatalogDuration() {
        const durationBtns = document.querySelectorAll('.duration-btn');
        const mandiriCard = document.getElementById('card-plus-mandiri');
        const mandiriBadge = document.getElementById('badge-plus-mandiri');
        const mandiriMeta = document.getElementById('meta-plus-mandiri');
        const mandiriBtn = document.getElementById('btn-plus-mandiri');

        function updateMandiriCardState(duration) {
            if (!mandiriCard || !mandiriBadge || !mandiriMeta || !mandiriBtn) return;

            if (duration === '1') {
                mandiriCard.classList.remove('card-dimmed');
                mandiriCard.removeAttribute('aria-disabled');

                mandiriBadge.textContent = 'PROMO • KHUSUS 1 BULAN';
                mandiriBadge.className = 'card-badge badge-promo';

                mandiriMeta.textContent = 'Harga promo khusus 1 Bulan';
                mandiriMeta.className = 'saving-badge';

                mandiriBtn.disabled = false;
                mandiriBtn.textContent = 'Pesan Sekarang';
                mandiriBtn.className = 'btn btn-primary card-btn order-trigger-btn';
            } else {
                mandiriCard.classList.add('card-dimmed');
                mandiriCard.setAttribute('aria-disabled', 'true');

                mandiriBadge.textContent = 'PROMO • HANYA 1 BULAN';
                mandiriBadge.className = 'card-badge badge-dimmed';

                mandiriMeta.textContent = 'Promo Mandiri hanya tersedia untuk durasi 1 Bulan';
                mandiriMeta.className = 'notice-warn';

                mandiriBtn.disabled = true;
                mandiriBtn.textContent = 'Hanya Tersedia 1 Bulan';
                mandiriBtn.className = 'btn btn-disabled card-btn';
            }
        }

        function setDuration(duration) {
            if (!DURATION_LABELS[duration]) return;
            currentDuration = duration;

            durationBtns.forEach((btn) => {
                const isActive = btn.getAttribute('data-duration') === duration;
                btn.classList.toggle('active', isActive);
                btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
            });

            const months = parseInt(duration, 10);
            ACTIVE_PACKAGE_KEYS.forEach((key) => {
                const pkg = PACKAGES[key];
                const total = pkg.prices[duration];
                const perMonth = Math.round(total / months);

                const priceEl = document.getElementById('price-' + key);
                const savingEl = document.getElementById('saving-' + key);
                const perMonthEl = document.getElementById('permonth-' + key);

                if (priceEl) priceEl.textContent = formatRupiah(total);
                if (savingEl) savingEl.textContent = pkg.savings[duration] || '';
                if (perMonthEl) {
                    perMonthEl.textContent = months > 1
                        ? '≈ ' + formatRupiah(perMonth) + ' / bulan'
                        : 'Tagihan per bulan';
                }
            });

            document.querySelectorAll('.duration-label').forEach((el) => {
                el.textContent = '/ ' + DURATION_LABELS[duration];
            });

            updateMandiriCardState(duration);
        }

        durationBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                setDuration(btn.getAttribute('data-duration'));
            });
        });

        setDuration('1');
    }

    /**
     * Modal Pemesanan, Invoice & Integrasi Payment Gateway / WhatsApp
     */
    function initOrderModal() {
        const orderModal = document.getElementById('orderModal');
        const orderFormEl = document.getElementById('orderForm');
        const closeModalBtn = document.getElementById('closeModalBtn');
        const modalPackage = document.getElementById('modalPackage');
        const modalDurationBtns = document.querySelectorAll('.modal-duration-btn');
        const orderTypeBtns = document.querySelectorAll('.order-type-btn');
        const renewalNote = document.getElementById('renewalNote');
        const emailReqCheckText = document.getElementById('emailReqCheckText');
        const paymentMethodBtns = document.querySelectorAll('.payment-method-btn');
        const mandiriDurationNote = document.getElementById('mandiriDurationNote');
        const formError = document.getElementById('formError');
        const payGatewayBtn = document.getElementById('payGatewayBtn');
        const paymentResultBox = document.getElementById('paymentResultBox');
        const openGatewayLinkBtn = document.getElementById('openGatewayLinkBtn');

        if (!orderModal || !orderFormEl || !modalPackage) return null;

        function setOrderType(type) {
            selectedOrderType = type === 'perpanjangan' ? 'perpanjangan' : 'baru';
            const isRenewal = selectedOrderType === 'perpanjangan';

            orderTypeBtns.forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-order-type-choice') === selectedOrderType);
            });

            if (renewalNote) renewalNote.classList.toggle('show', isRenewal);

            if (emailReqCheckText) {
                emailReqCheckText.innerHTML = isRenewal
                    ? 'Saya pastikan alamat <strong>Gmail pribadi</strong> di atas adalah akun yang sedang aktif berlangganan di SynthAI Digital dan siap diperpanjang.'
                    : 'Saya pastikan menggunakan <strong>Gmail pribadi wilayah Indonesia</strong>, tidak sedang tergabung di family lain, dan belum pernah pindah family dalam 12 bulan terakhir.';
            }
        }

        function syncModalDurationRules() {
            const pkg = PACKAGES[modalPackage.value];
            const isMandiri = pkg && pkg.onlyOneMonth;

            if (isMandiri) {
                modalDuration = '1';
                if (mandiriDurationNote) mandiriDurationNote.classList.add('show');
            } else if (mandiriDurationNote) {
                mandiriDurationNote.classList.remove('show');
            }

            modalDurationBtns.forEach((btn) => {
                const d = btn.getAttribute('data-modal-duration');
                btn.disabled = isMandiri && d !== '1';
                btn.classList.toggle('active', d === modalDuration);
            });
        }

        function composeMessage(isPreview) {
            const nameVal = document.getElementById('buyerName').value.trim();
            const emailVal = document.getElementById('buyerEmail').value.trim();
            const noteVal = document.getElementById('buyerNote').value.trim();
            const pkg = PACKAGES[modalPackage.value] || PACKAGES['plus-lega'];
            const effectiveDuration = pkg.onlyOneMonth ? '1' : modalDuration;
            const durText = DURATION_LABELS[effectiveDuration] || '1 Bulan';
            const priceText = formatRupiah(pkg.prices[effectiveDuration] || pkg.prices['1']);

            const name = nameVal || (isPreview ? '[Nama Anda]' : '');
            const email = emailVal || (isPreview ? '[emailanda@gmail.com]' : '');
            const orderTypeLabel = ORDER_TYPE_LABELS[selectedOrderType] || 'Langganan Baru';
            const payLabel = PAYMENT_METHOD_LABELS[selectedPaymentMethod] || selectedPaymentMethod;

            const isRenewal = selectedOrderType === 'perpanjangan';
            const isPaid = !isPreview && currentPaymentStatus === 'PAID';

            let greeting;
            if (isPaid && isRenewal) {
                greeting = 'Halo Admin SynthAI Digital, saya sudah menyelesaikan pembayaran untuk perpanjangan akun:';
            } else if (isPaid) {
                greeting = 'Halo Admin SynthAI Digital, saya sudah menyelesaikan pembayaran untuk langganan baru:';
            } else if (isRenewal) {
                greeting = 'Halo Admin SynthAI Digital, saya ingin memperpanjang langganan akun:';
            } else {
                greeting = 'Halo Admin SynthAI Digital, saya ingin memesan langganan baru:';
            }

            const lines = [greeting, ''];
            if (lastGeneratedInvoiceId && !isPreview) {
                lines.push('*No. Invoice:* ' + lastGeneratedInvoiceId);
            }
            if (isPaid) {
                lines.push('*Status Pembayaran:* LUNAS (PAID)');
            }
            lines.push(
                '*Jenis Pesanan:* ' + orderTypeLabel,
                '*Nama:* ' + name,
                '*Paket:* ' + pkg.name,
                '*Durasi:* ' + durText,
                '*Total Harga:* ' + priceText,
                '*Metode Pembayaran:* ' + payLabel,
                '*Email Gmail:* ' + email
            );
            if (noteVal) {
                lines.push('*Catatan:* ' + noteVal);
            }

            let closing;
            if (isPaid && isRenewal) {
                closing = 'Mohon segera perpanjang masa aktif akun Gmail di atas ya Admin. Terima kasih!';
            } else if (isPaid) {
                closing = 'Mohon segera kirimkan undangan Google Family ke Gmail di atas ya Admin. Terima kasih!';
            } else if (isRenewal) {
                closing = 'Mohon bantu proses perpanjangan masa aktif akun Gmail di atas ya Admin. Terima kasih!';
            } else {
                closing = 'Mohon diproses ya Admin. Terima kasih!';
            }

            lines.push('', closing);
            return lines.join('\n');
        }

        function stopPaymentStatusPolling() {
            if (statusPollTimer) {
                clearInterval(statusPollTimer);
                statusPollTimer = null;
            }
            isPollingStatus = false;
        }

        function resetOrderPaymentView() {
            stopPaymentStatusPolling();
            currentPaymentStatus = 'PENDING';
            orderFormEl.style.display = 'block';
            if (paymentResultBox) paymentResultBox.classList.remove('show');
            if (payGatewayBtn) {
                payGatewayBtn.disabled = false;
                payGatewayBtn.textContent = 'Bayar Sekarang';
            }
            lastGeneratedInvoiceId = '';
        }

        function updateModalSummary() {
            syncModalDurationRules();
            const pkg = PACKAGES[modalPackage.value];
            if (!pkg) return;

            const effectiveDuration = pkg.onlyOneMonth ? '1' : modalDuration;
            const total = pkg.prices[effectiveDuration];
            const months = parseInt(effectiveDuration, 10);
            const perMonth = Math.round(total / months);

            document.getElementById('modalTotalPrice').textContent = formatRupiah(total);
            document.getElementById('modalSavingBadge').textContent =
                pkg.savings[effectiveDuration] || 'Harga normal bulanan';
            document.getElementById('modalPerMonth').textContent =
                months > 1 ? '≈ ' + formatRupiah(perMonth) + ' / bulan' : '';
            const previewEl = document.getElementById('messagePreview');
            if (previewEl) previewEl.textContent = composeMessage(true);
        }

        function openModal(packageKey, orderType) {
            const pkg = PACKAGES[packageKey];
            if (!pkg) return;
            if (pkg.onlyOneMonth && currentDuration !== '1') return;

            modalPackage.value = packageKey;
            modalDuration = pkg.onlyOneMonth ? '1' : currentDuration;
            setOrderType(orderType || 'baru');
            const emailCheckEl = document.getElementById('emailReqCheck');
            if (emailCheckEl) emailCheckEl.checked = false;
            formError.classList.remove('show');
            resetOrderPaymentView();
            updateModalSummary();

            orderModal.classList.add('open');
            document.body.style.overflow = 'hidden';
        }

        function closeModal() {
            stopPaymentStatusPolling();
            orderModal.classList.remove('open');
            document.body.style.overflow = '';
        }

        function validateForm() {
            const nameVal = document.getElementById('buyerName').value.trim();
            const emailVal = document.getElementById('buyerEmail').value.trim();
            const emailCheckEl = document.getElementById('emailReqCheck');

            if (!nameVal) {
                formError.textContent = 'Mohon isi Nama Pembeli terlebih dahulu.';
                formError.classList.add('show');
                return null;
            }
            if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
                formError.textContent = 'Mohon masukkan alamat email Gmail yang valid.';
                formError.classList.add('show');
                return null;
            }
            if (emailCheckEl && !emailCheckEl.checked) {
                formError.textContent = 'Mohon centang konfirmasi syarat email Gmail pribadi terlebih dahulu.';
                formError.classList.add('show');
                return null;
            }

            formError.classList.remove('show');
            return composeMessage(false);
        }

        function applyPaymentStatusUI(status) {
            const normalized = String(status || 'PENDING').toUpperCase();
            currentPaymentStatus = normalized;

            const badge = document.getElementById('invStatusBadge');
            const titleEl = document.getElementById('paymentResultTitle');
            const descEl = document.getElementById('paymentResultDesc');
            const iconEl = document.getElementById('paymentResultIcon');
            const backBtn = document.getElementById('backToOrderFormBtn');

            if (normalized === 'PAID') {
                if (badge) {
                    badge.textContent = 'Lunas (PAID)';
                    badge.className = 'inv-status-badge status-paid';
                }
                if (titleEl) titleEl.textContent = 'Pembayaran Berhasil!';
                if (descEl) {
                    descEl.textContent = selectedOrderType === 'perpanjangan'
                        ? 'Pembayaran Anda telah terverifikasi otomatis. Admin sedang memproses perpanjangan masa aktif akun Gmail Anda tanpa perlu pindah grup.'
                        : 'Pembayaran Anda telah terverifikasi otomatis. Admin sedang memproses pengiriman undangan ke email Gmail Anda.';
                }
                if (iconEl) iconEl.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
                if (openGatewayLinkBtn) openGatewayLinkBtn.style.display = 'none';
                if (backBtn) backBtn.style.display = 'none';
            } else if (normalized === 'EXPIRED' || normalized === 'CANCELLED') {
                if (badge) {
                    badge.textContent = normalized === 'EXPIRED' ? 'Kedaluwarsa' : 'Dibatalkan';
                    badge.className = 'inv-status-badge status-' + normalized.toLowerCase();
                }
                if (titleEl) titleEl.textContent = normalized === 'EXPIRED' ? 'Pembayaran Kedaluwarsa' : 'Pesanan Dibatalkan';
                if (descEl) descEl.textContent = 'Batas waktu pembayaran telah berakhir atau transaksi dibatalkan. Silakan buat pesanan baru.';
                if (iconEl) iconEl.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>';
                if (openGatewayLinkBtn) openGatewayLinkBtn.style.display = 'none';
                if (backBtn) {
                    backBtn.style.display = 'inline-flex';
                    backBtn.textContent = 'Buat Pesanan Baru';
                }
            } else {
                if (badge) {
                    badge.textContent = normalized === 'CHALLENGE' ? 'Dalam Verifikasi' : 'Menunggu Pembayaran';
                    badge.className = 'inv-status-badge status-pending';
                }
                if (iconEl) iconEl.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>';
                if (backBtn) {
                    backBtn.style.display = 'inline-flex';
                    backBtn.textContent = 'Batalkan Pesanan';
                }
            }
        }

        async function checkPaymentStatusOnce(orderId) {
            const gatewayUrl = (typeof PAYMENT_GATEWAY_API_URL === 'string') ? PAYMENT_GATEWAY_API_URL.trim() : '';
            if (!orderId || !gatewayUrl || isPollingStatus) return;

            isPollingStatus = true;
            try {
                const response = await fetch(gatewayUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({
                        action: 'check_payment_status',
                        order_id: orderId
                    })
                });
                if (!response.ok) return;
                const result = await response.json();
                if (result && result.status === 'success' && result.payment_status) {
                    const nextStatus = String(result.payment_status).toUpperCase();
                    if (nextStatus !== currentPaymentStatus) {
                        applyPaymentStatusUI(nextStatus);
                        if (nextStatus === 'PAID') {
                            stopPaymentStatusPolling();
                            showToast('Pembayaran berhasil terverifikasi!');
                        } else if (nextStatus === 'EXPIRED' || nextStatus === 'CANCELLED') {
                            stopPaymentStatusPolling();
                        }
                    }
                }
            } catch (err) {
                console.error('[SynthAI Poll Status]', err);
            } finally {
                isPollingStatus = false;
            }
        }

        function startPaymentStatusPolling(orderId) {
            stopPaymentStatusPolling();
            const gatewayUrl = (typeof PAYMENT_GATEWAY_API_URL === 'string') ? PAYMENT_GATEWAY_API_URL.trim() : '';
            if (!orderId || !gatewayUrl) return;
            statusPollTimer = setInterval(() => {
                checkPaymentStatusOnce(orderId);
            }, 5000);
        }

        function showPaymentResult(orderId, pkgName, durText, emailVal, totalNum, paymentUrl) {
            lastGeneratedInvoiceId = orderId;
            document.getElementById('invOrderId').textContent = orderId;
            document.getElementById('invPackage').textContent = pkgName + ' (' + durText + ')';
            document.getElementById('invEmail').textContent = emailVal;
            document.getElementById('invMethod').textContent =
                PAYMENT_METHOD_LABELS[selectedPaymentMethod] || selectedPaymentMethod;
            document.getElementById('invTotal').textContent = formatRupiah(totalNum);

            applyPaymentStatusUI('PENDING');

            if (paymentUrl) {
                document.getElementById('paymentResultTitle').textContent = 'Invoice Siap Dibayar';
                document.getElementById('paymentResultDesc').textContent =
                    'Silakan klik tombol "Buka Halaman Pembayaran" di bawah untuk menyelesaikan transaksi. Pesanan akan terverifikasi otomatis setelah bayar.';
                openGatewayLinkBtn.href = paymentUrl;
                openGatewayLinkBtn.style.display = 'inline-flex';
                startPaymentStatusPolling(orderId);
            } else {
                document.getElementById('paymentResultTitle').textContent = 'Invoice Pesanan Dibuat';
                document.getElementById('paymentResultDesc').textContent =
                    'Pembayaran otomatis sedang dalam pemeliharaan. Silakan lanjutkan konfirmasi dan pembayaran langsung melalui WhatsApp Admin.';
                openGatewayLinkBtn.style.display = 'none';
            }

            orderFormEl.style.display = 'none';
            paymentResultBox.classList.add('show');
        }

        document.querySelectorAll('[data-order-package]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.disabled) return;
                openModal(
                    btn.getAttribute('data-order-package'),
                    btn.getAttribute('data-order-type')
                );
            });
        });

        orderTypeBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                setOrderType(btn.getAttribute('data-order-type-choice'));
                updateModalSummary();
            });
        });

        modalDurationBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                if (btn.disabled) return;
                modalDuration = btn.getAttribute('data-modal-duration');
                updateModalSummary();
            });
        });

        paymentMethodBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                selectedPaymentMethod = btn.getAttribute('data-payment') || 'QRIS';
                paymentMethodBtns.forEach((b) => b.classList.toggle('active', b === btn));
                updateModalSummary();
            });
        });

        modalPackage.addEventListener('change', updateModalSummary);
        ['buyerName', 'buyerEmail', 'buyerNote'].forEach((fieldId) => {
            const el = document.getElementById(fieldId);
            if (el) el.addEventListener('input', updateModalSummary);
        });

        if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
        orderModal.addEventListener('click', (e) => {
            if (e.target === orderModal) closeModal();
        });

        orderFormEl.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!validateForm()) return;

            const nameVal = document.getElementById('buyerName').value.trim();
            const emailVal = document.getElementById('buyerEmail').value.trim();
            const noteVal = document.getElementById('buyerNote').value.trim();
            const pkgKey = modalPackage.value;
            const pkg = PACKAGES[pkgKey] || PACKAGES['plus-lega'];
            const effectiveDuration = pkg.onlyOneMonth ? '1' : modalDuration;
            const durText = DURATION_LABELS[effectiveDuration] || '1 Bulan';
            const totalNum = pkg.prices[effectiveDuration] || pkg.prices['1'];
            const localOrderId = 'SYN-' + Date.now().toString().slice(-6);
            const gatewayUrl = (typeof PAYMENT_GATEWAY_API_URL === 'string') ? PAYMENT_GATEWAY_API_URL.trim() : '';

            // Jika URL Backend Payment Gateway belum diisi, tampilkan invoice + fallback WhatsApp
            if (!gatewayUrl) {
                showPaymentResult(localOrderId, pkg.name, durText, emailVal, totalNum, '');
                showToast('Invoice dibuat! Silakan lanjutkan pembayaran via WhatsApp Admin.');
                return;
            }

            payGatewayBtn.disabled = true;
            payGatewayBtn.textContent = 'Membuat Link Pembayaran...';

            try {
                const response = await fetch(gatewayUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({
                        action: 'create_payment',
                        order_id: localOrderId,
                        jenis_pesanan: ORDER_TYPE_LABELS[selectedOrderType] || 'Langganan Baru',
                        nama: nameVal,
                        email: emailVal,
                        paket_key: pkgKey,
                        paket: pkg.name,
                        durasi: durText,
                        total: totalNum,
                        metode_pembayaran: selectedPaymentMethod,
                        catatan: noteVal
                    })
                });

                if (!response.ok) throw new Error('HTTP ' + response.status);
                const result = await response.json();

                if (result && result.status === 'success' && result.payment_url) {
                    const finalId = result.order_id || localOrderId;
                    showPaymentResult(finalId, pkg.name, durText, emailVal, totalNum, result.payment_url);
                    showToast('Link pembayaran berhasil dibuat! Klik Buka Halaman Pembayaran.');
                    const popup = window.open(result.payment_url, '_blank', 'noopener,noreferrer');
                    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
                        openGatewayLinkBtn.focus();
                    }
                } else {
                    throw new Error((result && result.message) || 'Gagal membuat transaksi pembayaran.');
                }
            } catch (err) {
                console.error('[SynthAI Order]', err);
                formError.textContent = 'Pembayaran otomatis sedang mengalami gangguan. Silakan coba lagi atau pesan langsung via WhatsApp Admin.';
                formError.classList.add('show');
                payGatewayBtn.disabled = false;
                payGatewayBtn.textContent = 'Bayar Sekarang';
            }
        });

        document.getElementById('orderWaBtn').addEventListener('click', () => {
            const msg = validateForm();
            if (msg) openWhatsApp(ADMIN_WA, msg);
        });

        document.getElementById('confirmPaidWaBtn').addEventListener('click', () => {
            openWhatsApp(ADMIN_WA, composeMessage(false));
        });

        const backToOrderFormBtn = document.getElementById('backToOrderFormBtn');
        if (backToOrderFormBtn) {
            backToOrderFormBtn.addEventListener('click', async () => {
                if (currentPaymentStatus !== 'PENDING') {
                    resetOrderPaymentView();
                    return;
                }

                const gatewayUrl = (typeof PAYMENT_GATEWAY_API_URL === 'string') ? PAYMENT_GATEWAY_API_URL.trim() : '';
                const emailVal = document.getElementById('buyerEmail').value.trim();

                if (lastGeneratedInvoiceId && gatewayUrl) {
                    backToOrderFormBtn.disabled = true;
                    backToOrderFormBtn.textContent = 'Membatalkan Pesanan...';
                    try {
                        await fetch(gatewayUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                            body: JSON.stringify({
                                action: 'cancel_payment',
                                order_id: lastGeneratedInvoiceId,
                                email: emailVal
                            })
                        });
                    } catch (err) {
                        console.error('[SynthAI Cancel Order]', err);
                    } finally {
                        backToOrderFormBtn.disabled = false;
                        backToOrderFormBtn.textContent = 'Batalkan Pesanan';
                    }
                    resetOrderPaymentView();
                    showToast('Pesanan dibatalkan.');
                    return;
                }

                resetOrderPaymentView();
            });
        }

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && orderModal.classList.contains('open') && lastGeneratedInvoiceId && currentPaymentStatus === 'PENDING') {
                checkPaymentStatusOnce(lastGeneratedInvoiceId);
            }
        });

        return { closeModal, isOpen: () => orderModal.classList.contains('open') };
    }

    ns.order = {
        init: function () {
            initCatalogDuration();
            return initOrderModal();
        }
    };
})(window.SynthAI);
