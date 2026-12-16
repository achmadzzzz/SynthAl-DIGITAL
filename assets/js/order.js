/**
 * SynthAI Digital — Modul Katalog Paket, Modal Pemesanan, Payment Gateway & WhatsApp
 */
window.SynthAI = window.SynthAI || {};

(function (ns) {
    const { CONFIG, utils } = ns;
    const {
        ADMIN_WA,
        API_URL,
        ENABLED_PAYMENTS,
        PAYMENT_METHODS,
        DURATION_LABELS,
        PACKAGES,
        ACTIVE_PACKAGE_KEYS,
        ULTRA_PREORDER,
        VOUCHERS
    } = CONFIG;
    const { formatRupiah, showToast, openWhatsApp, renderStars, escapeHtml } = utils;

    let currentDuration = '1';
    let modalDuration = '1';
    let selectedPlusCatalogKey = 'plus-lega';
    let selectedProCatalogKey = 'pro-lega';
    let selectedOrderType = 'baru';
    let selectedPaymentMethod = 'QRIS';
    let lastGeneratedInvoiceId = '';
    let statusPollTimer = null;
    let isPollingStatus = false;
    let currentPaymentStatus = 'PENDING';
    let appliedVoucherCode = '';
    let pendingPromoVoucher = '';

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

                mandiriBadge.textContent = 'PROMO DESEMBER • KHUSUS 1 BULAN';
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
                let sourceKey = key;
                if (key === 'pro-lega') sourceKey = selectedProCatalogKey;
                else if (key === 'plus-lega') sourceKey = selectedPlusCatalogKey;

                const pkg = PACKAGES[sourceKey];
                if (!pkg) return;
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

        function renderPackageSocialProof(pkgKey, stat) {
            const container = document.getElementById('social-proof-' + pkgKey);
            if (!container) return;

            const soldCount = stat && Number(stat.sold) > 0 ? Number(stat.sold) : 0;
            const reviewCount = stat && Number(stat.reviewCount) > 0 ? Number(stat.reviewCount) : 0;
            const ratingVal = stat && Number(stat.rating) > 0 ? Number(stat.rating) : 0;

            const ratingHtml = reviewCount > 0
                ? '<span class="card-stars" aria-hidden="true">' + renderStars(ratingVal) + '</span>' +
                  '<span class="card-rating-num">' + ratingVal.toFixed(1) + '</span>' +
                  '<span>(' + reviewCount + ')</span>'
                : '<span class="card-rating-empty">Belum ada ulasan</span>';

            container.innerHTML =
                ratingHtml +
                '<span>&bull;</span>' +
                '<span class="card-sold-count">' + soldCount + ' terjual</span>';
        }

        async function loadPackageStatsFromAPI() {
            const keys = ['plus-lega', 'plus-mandiri', 'pro-lega'];
            const apiUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';

            if (!apiUrl) {
                keys.forEach((k) => renderPackageSocialProof(k, { sold: 0, rating: 0, reviewCount: 0 }));
                return;
            }

            try {
                const fetchUrl = apiUrl + (apiUrl.includes('?') ? '&' : '?') + 'action=stats';
                const response = await fetch(fetchUrl, { method: 'GET', cache: 'no-store' });
                if (!response.ok) throw new Error('HTTP ' + response.status);

                const result = await response.json();
                if (!result || result.status !== 'success' || !result.stats) {
                    throw new Error('Invalid stats response');
                }

                keys.forEach((k) => {
                    renderPackageSocialProof(k, result.stats[k] || { sold: 0, rating: 0, reviewCount: 0 });
                });
            } catch (err) {
                console.error('[SynthAI Stats]', err);
                keys.forEach((k) => renderPackageSocialProof(k, { sold: 0, rating: 0, reviewCount: 0 }));
            }
        }

        durationBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                setDuration(btn.getAttribute('data-duration'));
            });
        });

        const plusCapBtns = document.querySelectorAll('[data-plus-package]');
        const plusBadgeEl = document.getElementById('badge-plus-lega');
        const plusStorageText = document.getElementById('plus-storage-text');
        const plusOrderBtn = document.getElementById('btn-plus-lega');
        plusCapBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const pkgKey = btn.getAttribute('data-plus-package');
                if (!PACKAGES[pkgKey]) return;
                selectedPlusCatalogKey = pkgKey;
                const capInfo = pkgKey === 'plus-lega-4'
                    ? { tier: 'Hemat', num: '4' }
                    : (pkgKey === 'plus-lega-2' ? { tier: 'Privat', num: '2' } : { tier: 'Lega', num: '3' });

                plusCapBtns.forEach((b) => b.classList.toggle('active', b === btn));
                if (plusBadgeEl) {
                    plusBadgeEl.innerHTML = 'PROMO &bull; ' + capInfo.tier + ' (Grup ' + capInfo.num + ' Orang)';
                }
                if (plusStorageText) {
                    plusStorageText.innerHTML = 'Penyimpanan <strong>400 GB Cloud Bersama</strong> (grup ' + capInfo.num + ' orang)';
                }
                if (plusOrderBtn) {
                    plusOrderBtn.setAttribute('data-order-package', pkgKey);
                }
                setDuration(currentDuration);
            });
        });

        const proCapBtns = document.querySelectorAll('[data-pro-package]');
        const proBadgeEl = document.getElementById('badge-pro-lega');
        const proStorageText = document.getElementById('pro-storage-text');
        const proOrderBtn = document.getElementById('btn-pro-lega');
        proCapBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const pkgKey = btn.getAttribute('data-pro-package');
                if (!PACKAGES[pkgKey]) return;
                selectedProCatalogKey = pkgKey;
                const capInfo = pkgKey === 'pro-lega-4'
                    ? { tier: 'Hemat', num: '4' }
                    : (pkgKey === 'pro-lega-2' ? { tier: 'Privat', num: '2' } : { tier: 'Lega', num: '3' });

                proCapBtns.forEach((b) => b.classList.toggle('active', b === btn));
                if (proBadgeEl) {
                    proBadgeEl.innerHTML = '&#9733; TERLARIS &bull; ' + capInfo.tier + ' (Grup ' + capInfo.num + ' Orang)';
                }
                if (proStorageText) {
                    proStorageText.innerHTML = 'Penyimpanan <strong>5 TB Cloud Bersama</strong> (grup ' + capInfo.num + ' orang)';
                }
                if (proOrderBtn) {
                    proOrderBtn.setAttribute('data-order-package', pkgKey);
                }
                setDuration(currentDuration);
            });
        });

        setDuration('1');
        loadPackageStatsFromAPI();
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
        const packageCardBtns = document.querySelectorAll('.package-card-btn');
        const plusCapacityGroup = document.getElementById('plusCapacityGroup');
        const plusSubBtns = document.querySelectorAll('[data-plus-sub]');
        const proCapacityGroup = document.getElementById('proCapacityGroup');
        const proSubBtns = document.querySelectorAll('[data-pro-sub]');
        const orderTypeBtns = document.querySelectorAll('.order-type-btn');
        const renewalNote = document.getElementById('renewalNote');
        const emailReqCheckText = document.getElementById('emailReqCheckText');
        const paymentMethodGroup = document.getElementById('paymentMethodGroup');
        const mandiriDurationNote = document.getElementById('mandiriDurationNote');
        const formError = document.getElementById('formError');
        const payGatewayBtn = document.getElementById('payGatewayBtn');
        const paymentResultBox = document.getElementById('paymentResultBox');
        const openGatewayLinkBtn = document.getElementById('openGatewayLinkBtn');
        const voucherInput = document.getElementById('voucherInput');
        const applyVoucherBtn = document.getElementById('applyVoucherBtn');
        const voucherFeedback = document.getElementById('voucherFeedback');
        const usePromoVoucherBtn = document.getElementById('usePromoVoucherBtn');
        const summaryPkgTitle = document.getElementById('summaryPkgTitle');
        const summaryPkgMeta = document.getElementById('summaryPkgMeta');
        const summaryPkgPrice = document.getElementById('summaryPkgPrice');
        const togglePkgEditorBtn = document.getElementById('togglePkgEditorBtn');
        const packageEditorPanel = document.getElementById('packageEditorPanel');
        const toggleVoucherInputBtn = document.getElementById('toggleVoucherInputBtn');
        const voucherManualBox = document.getElementById('voucherManualBox');
        const toggleNoteInputBtn = document.getElementById('toggleNoteInputBtn');
        const buyerNoteBox = document.getElementById('buyerNoteBox');

        if (!orderModal || !orderFormEl || !modalPackage) return null;

        let activeVouchersMap = Object.assign({}, VOUCHERS || {});
        let activeEnabledPayments = Object.assign({}, ENABLED_PAYMENTS || {});

        function getEnabledPaymentMethods() {
            return (PAYMENT_METHODS || []).filter((m) => m && (activeEnabledPayments ? Boolean(activeEnabledPayments[m.id]) : m.enabled !== false));
        }

        function getPaymentMethodLabel(methodId) {
            const found = (PAYMENT_METHODS || []).find((m) => m && m.id === methodId);
            return found ? (found.fullName || found.name || methodId) : methodId;
        }

        function renderPaymentMethodsUI() {
            const enabled = getEnabledPaymentMethods();
            if (enabled.length > 0 && !enabled.some((m) => m.id === selectedPaymentMethod)) {
                selectedPaymentMethod = enabled[0].id;
            }

            if (paymentMethodGroup) {
                paymentMethodGroup.innerHTML = enabled.map((m) => {
                    const isActive = m.id === selectedPaymentMethod ? ' active' : '';
                    const logoHtml = m.icon
                        ? '<img class="payment-logo" src="' + escapeHtml(m.icon) + '" alt="' + escapeHtml(m.name) + '" loading="lazy">'
                        : '<span>' + escapeHtml(m.name) + '</span>';
                    const catText = m.category || m.name;
                    return (
                        '<button type="button" class="payment-method-btn' + isActive + '" data-payment="' + escapeHtml(m.id) + '" title="' + escapeHtml(m.fullName || m.name) + '">' +
                            '<span class="pay-btn-content">' +
                                logoHtml +
                                '<span class="pay-btn-cat">' + escapeHtml(catText) + '</span>' +
                            '</span>' +
                            '<span class="pay-btn-radio" aria-hidden="true"></span>' +
                        '</button>'
                    );
                }).join('');

                paymentMethodGroup.querySelectorAll('.payment-method-btn').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        selectedPaymentMethod = btn.getAttribute('data-payment') || (enabled[0] ? enabled[0].id : 'QRIS');
                        paymentMethodGroup.querySelectorAll('.payment-method-btn').forEach((b) => {
                            b.classList.toggle('active', b === btn);
                        });
                        updateModalSummary();
                    });
                });
            }

            const stripBadges = document.getElementById('paymentStripBadges');
            if (stripBadges) {
                stripBadges.innerHTML = enabled.map((m) => {
                    const contentHtml = m.icon
                        ? '<img class="payment-logo" src="' + escapeHtml(m.icon) + '" alt="' + escapeHtml(m.stripName || m.name) + '" loading="lazy">'
                        : '<span>' + escapeHtml(m.stripName || m.name) + '</span>';
                    return (
                        '<span class="payment-pill" title="' + escapeHtml(m.fullName || m.name) + '">' +
                            contentHtml +
                        '</span>'
                    );
                }).join('');
            }

            const footerMethods = document.getElementById('footerPaymentMethods');
            if (footerMethods) {
                footerMethods.textContent = enabled.map((m) => m.stripName || m.name).join(', ');
            }
        }

        function getTodayJakartaISO() {
            try {
                const parts = new Intl.DateTimeFormat('en-US', {
                    timeZone: 'Asia/Jakarta',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                }).formatToParts(new Date());
                const year = parts.find((p) => p.type === 'year').value;
                const month = parts.find((p) => p.type === 'month').value;
                const day = parts.find((p) => p.type === 'day').value;
                return year + '-' + month + '-' + day;
            } catch (err) {
                return new Date().toISOString().slice(0, 10);
            }
        }

        function evaluateVoucher(rawCode, baseTotal) {
            const code = String(rawCode || '').trim().toUpperCase();
            if (!code) {
                return { valid: false, code: '', discount: 0, finalTotal: baseTotal, message: '' };
            }

            const voucher = activeVouchersMap && activeVouchersMap[code];
            if (!voucher) {
                return { valid: false, code: '', discount: 0, finalTotal: baseTotal, message: 'Kode voucher tidak ditemukan.' };
            }
            if (voucher.enabled === false) {
                return { valid: false, code: '', discount: 0, finalTotal: baseTotal, message: 'Kode voucher sedang tidak aktif.' };
            }

            const today = getTodayJakartaISO();
            if ((voucher.validFrom && today < voucher.validFrom) || (voucher.validUntil && today > voucher.validUntil)) {
                return { valid: false, code: '', discount: 0, finalTotal: baseTotal, message: 'Kode voucher sudah tidak berlaku.' };
            }

            if (voucher.minOrder && baseTotal < Number(voucher.minOrder)) {
                return {
                    valid: false,
                    code: '',
                    discount: 0,
                    finalTotal: baseTotal,
                    message: 'Minimal transaksi ' + formatRupiah(voucher.minOrder) + ' untuk voucher ini.'
                };
            }

            let discount = 0;
            if (voucher.type === 'percent') {
                discount = Math.round(baseTotal * (voucher.value / 100));
                if (voucher.maxDiscount) {
                    discount = Math.min(discount, voucher.maxDiscount);
                }
            } else if (voucher.type === 'fixed') {
                discount = Math.min(baseTotal, voucher.value);
            }

            const finalTotal = Math.max(0, baseTotal - discount);
            return {
                valid: true,
                code,
                discount,
                finalTotal,
                message: voucher.label + ' aktif! Hemat ' + formatRupiah(discount) + '.'
            };
        }

        function setVoucherFeedback(text, state) {
            if (!voucherFeedback) return;
            voucherFeedback.textContent = text || '';
            voucherFeedback.className = 'voucher-feedback' + (state ? ' ' + state : '');
        }

        function syncVoucherUI() {
            if (applyVoucherBtn) {
                applyVoucherBtn.textContent = appliedVoucherCode ? 'Hapus' : 'Pakai';
            }
            document.querySelectorAll('.voucher-quick-btn').forEach((btn) => {
                const code = String(btn.getAttribute('data-quick-voucher') || '').toUpperCase();
                btn.classList.toggle('applied', Boolean(appliedVoucherCode && appliedVoucherCode === code));
            });
        }

        function applyVoucherCode(rawCode, silent) {
            const pkg = PACKAGES[modalPackage.value] || PACKAGES['plus-lega'];
            const effectiveDuration = pkg.onlyOneMonth ? '1' : modalDuration;
            const baseTotal = pkg.prices[effectiveDuration] || pkg.prices['1'];
            const code = String(rawCode || '').trim().toUpperCase();

            if (!code) {
                appliedVoucherCode = '';
                if (voucherInput) voucherInput.value = '';
                setVoucherFeedback('', '');
                syncVoucherUI();
                updateModalSummary();
                return;
            }

            const res = evaluateVoucher(code, baseTotal);
            if (res.valid) {
                appliedVoucherCode = res.code;
                if (voucherInput) voucherInput.value = res.code;
                setVoucherFeedback(res.message, 'valid');
                if (!silent) showToast('Voucher ' + res.code + ' berhasil dipasang!');
            } else {
                appliedVoucherCode = '';
                setVoucherFeedback(res.message, 'invalid');
            }
            syncVoucherUI();
            updateModalSummary();
        }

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
            const baseTotal = pkg.prices[effectiveDuration] || pkg.prices['1'];
            const voucherRes = evaluateVoucher(appliedVoucherCode, baseTotal);
            const priceText = formatRupiah(voucherRes.finalTotal);

            const name = nameVal || (isPreview ? '[Nama Anda]' : '');
            const email = emailVal || (isPreview ? '[emailanda@gmail.com]' : '');
            const orderTypeLabel = ORDER_TYPE_LABELS[selectedOrderType] || 'Langganan Baru';
            const payLabel = getPaymentMethodLabel(selectedPaymentMethod);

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
                '*Durasi:* ' + durText
            );
            if (voucherRes.valid) {
                lines.push('*Kode Voucher:* ' + voucherRes.code + ' (- ' + formatRupiah(voucherRes.discount) + ')');
            }
            lines.push(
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

        function syncPackageCardsUI() {
            const currentKey = modalPackage.value || 'plus-lega';
            const isPlusLega = currentKey === 'plus-lega' || currentKey === 'plus-lega-2' || currentKey === 'plus-lega-4';
            const isPro = currentKey === 'pro-lega' || currentKey === 'pro-lega-2' || currentKey === 'pro-lega-4';
            const activeChoice = isPro ? 'pro' : (isPlusLega ? 'plus' : currentKey);

            packageCardBtns.forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-pkg-choice') === activeChoice);
            });

            if (plusCapacityGroup) {
                plusCapacityGroup.classList.toggle('show', isPlusLega);
            }
            if (proCapacityGroup) {
                proCapacityGroup.classList.toggle('show', isPro);
            }

            plusSubBtns.forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-plus-sub') === currentKey);
            });
            proSubBtns.forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-pro-sub') === currentKey);
            });

            const dur = modalDuration || '1';
            const badgePlusLegaEl = document.getElementById('modal-badge-plus-lega');
            const pricePlusLegaEl = document.getElementById('modal-price-plus-lega');
            const pricePlus4El = document.getElementById('modal-price-plus-4');
            const pricePlus3El = document.getElementById('modal-price-plus-3');
            const pricePlus2El = document.getElementById('modal-price-plus-2');
            const pricePlusMandiriEl = document.getElementById('modal-price-plus-mandiri');
            const priceProEl = document.getElementById('modal-price-pro');
            const pricePro4El = document.getElementById('modal-price-pro-4');
            const pricePro3El = document.getElementById('modal-price-pro-3');
            const pricePro2El = document.getElementById('modal-price-pro-2');

            const activePlusKey = isPlusLega ? currentKey : selectedPlusCatalogKey;
            if (badgePlusLegaEl) {
                badgePlusLegaEl.textContent = activePlusKey === 'plus-lega-4'
                    ? 'Hemat (4 Org)'
                    : (activePlusKey === 'plus-lega-2' ? 'Privat (2 Org)' : 'Lega (3 Org)');
            }
            if (pricePlus4El) pricePlus4El.textContent = formatRupiah(PACKAGES['plus-lega-4'].prices[dur]);
            if (pricePlus3El) pricePlus3El.textContent = formatRupiah(PACKAGES['plus-lega'].prices[dur]);
            if (pricePlus2El) pricePlus2El.textContent = formatRupiah(PACKAGES['plus-lega-2'].prices[dur]);
            if (pricePlusLegaEl) pricePlusLegaEl.textContent = formatRupiah(PACKAGES[activePlusKey].prices[dur]);
            if (pricePlusMandiriEl) pricePlusMandiriEl.textContent = formatRupiah(PACKAGES['plus-mandiri'].prices['1']);
            if (pricePro4El) pricePro4El.textContent = formatRupiah(PACKAGES['pro-lega-4'].prices[dur]);
            if (pricePro3El) pricePro3El.textContent = formatRupiah(PACKAGES['pro-lega'].prices[dur]);
            if (pricePro2El) pricePro2El.textContent = formatRupiah(PACKAGES['pro-lega-2'].prices[dur]);
            if (priceProEl) {
                const activeProPkg = isPro ? PACKAGES[currentKey] : PACKAGES[selectedProCatalogKey];
                priceProEl.textContent = formatRupiah(activeProPkg.prices[dur]);
            }
        }

        function updateModalSummary() {
            syncModalDurationRules();
            syncPackageCardsUI();
            const pkg = PACKAGES[modalPackage.value];
            if (!pkg) return;

            const effectiveDuration = pkg.onlyOneMonth ? '1' : modalDuration;
            const baseTotal = pkg.prices[effectiveDuration];
            let voucherRes = evaluateVoucher(appliedVoucherCode, baseTotal);
            if (appliedVoucherCode && !voucherRes.valid) {
                appliedVoucherCode = '';
                setVoucherFeedback(voucherRes.message, 'invalid');
                syncVoucherUI();
                voucherRes = { valid: false, code: '', discount: 0, finalTotal: baseTotal, message: '' };
            }
            const finalTotal = voucherRes.finalTotal;
            const months = parseInt(effectiveDuration, 10);
            const perMonth = Math.round(finalTotal / months);

            if (summaryPkgTitle) summaryPkgTitle.textContent = pkg.name;
            if (summaryPkgMeta) {
                const isProPkg = modalPackage.value.indexOf('pro') === 0;
                const cloudInfo = isProPkg ? '5 TB Cloud' : '400 GB Cloud';
                summaryPkgMeta.textContent = 'Durasi: ' + (DURATION_LABELS[effectiveDuration] || '1 Bulan') + ' • ' + cloudInfo;
            }
            if (summaryPkgPrice) summaryPkgPrice.textContent = formatRupiah(baseTotal);

            const origPriceEl = document.getElementById('modalOriginalPrice');
            if (origPriceEl) {
                origPriceEl.textContent = voucherRes.valid ? formatRupiah(baseTotal) : '';
            }

            document.getElementById('modalTotalPrice').textContent = formatRupiah(finalTotal);
            document.getElementById('modalSavingBadge').textContent = voucherRes.valid
                ? ('Voucher ' + voucherRes.code + ' (- ' + formatRupiah(voucherRes.discount) + ')')
                : (pkg.savings[effectiveDuration] || 'Harga normal bulanan');
            document.getElementById('modalPerMonth').textContent =
                months > 1 ? '≈ ' + formatRupiah(perMonth) + ' / bulan' : '';
            if (voucherRes.valid) {
                setVoucherFeedback(voucherRes.message, 'valid');
            }
            renderModalBestVoucherChip(baseTotal);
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
            if (packageEditorPanel) packageEditorPanel.classList.remove('open');
            if (togglePkgEditorBtn) togglePkgEditorBtn.textContent = 'Ubah';
            if (voucherManualBox) voucherManualBox.classList.remove('open');
            if (buyerNoteBox) buyerNoteBox.classList.remove('open');
            resetOrderPaymentView();

            if (pendingPromoVoucher) {
                const promoCode = pendingPromoVoucher;
                pendingPromoVoucher = '';
                applyVoucherCode(promoCode, true);
            } else {
                appliedVoucherCode = '';
                if (voucherInput) voucherInput.value = '';
                setVoucherFeedback('', '');
                syncVoucherUI();
                updateModalSummary();
            }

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
            const gatewayUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';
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
            const gatewayUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';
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
                getPaymentMethodLabel(selectedPaymentMethod);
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

        function getActiveVouchers() {
            const today = getTodayJakartaISO();
            const list = [];
            Object.keys(activeVouchersMap || {}).forEach((rawCode) => {
                const v = activeVouchersMap[rawCode];
                if (!v || v.enabled === false) return;
                if ((v.validFrom && today < v.validFrom) || (v.validUntil && today > v.validUntil)) return;
                list.push({ code: String(rawCode).toUpperCase(), config: v });
            });
            return list;
        }

        function formatVoucherShortBenefit(v) {
            if (!v) return '';
            if (v.type === 'percent') return '-' + v.value + '%';
            if (v.type === 'fixed') return '-' + formatRupiah(v.value);
            return '';
        }

        function formatVoucherDateId(iso) {
            const p = String(iso || '').split('-');
            if (p.length !== 3) return iso || '';
            const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
            return Number(p[2]) + ' ' + (bln[Number(p[1]) - 1] || p[1]) + ' ' + p[0];
        }

        function isVoucherVisibleOnWeb(v) {
            return v && (v.showOnWeb !== undefined ? Boolean(v.showOnWeb) : Boolean(v.showBanner || v.showQuickChip));
        }

        function getSortedVisibleVouchers(baseTotal) {
            const candidates = getActiveVouchers()
                .filter((item) => isVoucherVisibleOnWeb(item.config))
                .map((item) => {
                    const res = evaluateVoucher(item.code, baseTotal);
                    return { item, res };
                })
                .filter((entry) => entry.res.valid && entry.res.discount > 0);

            candidates.sort((a, b) => b.res.discount - a.res.discount);
            return candidates;
        }

        function renderModalBestVoucherChip(baseTotal) {
            const quickContainer = document.getElementById('voucherQuickChips');
            if (!quickContainer) return;

            const candidates = getSortedVisibleVouchers(baseTotal);
            if (!candidates.length) {
                quickContainer.innerHTML = '';
                quickContainer.style.display = 'none';
                return;
            }

            quickContainer.style.display = 'flex';
            quickContainer.innerHTML = candidates.map((entry, idx) => {
                const code = entry.item.code;
                const savingText = formatRupiah(entry.res.discount);
                const isBest = idx === 0 && candidates.length > 1;
                const bestClass = isBest ? ' voucher-quick-best' : '';
                const bestBadge = isBest ? ' <span class="voucher-best-tag">&#9733; TERBAIK</span>' : '';
                return '<button type="button" class="voucher-quick-btn' + bestClass + '" data-quick-voucher="' + escapeHtml(code) + '">' +
                    '&#127915; Pakai <strong>' + escapeHtml(code) + '</strong> (Hemat ' + escapeHtml(savingText) + ')' + bestBadge +
                    '</button>';
            }).join('');

            quickContainer.querySelectorAll('.voucher-quick-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const code = String(btn.getAttribute('data-quick-voucher') || '').toUpperCase();
                    if (!code) return;
                    if (appliedVoucherCode === code) {
                        applyVoucherCode('', true);
                        showToast('Voucher dihapus.');
                    } else {
                        applyVoucherCode(code, false);
                    }
                });
            });
            syncVoucherUI();
        }

        function renderVouchersUI() {
            const activeList = getActiveVouchers();
            const bannerListEl = document.getElementById('voucherBannerList');

            const bannerItems = activeList.filter((item) => isVoucherVisibleOnWeb(item.config));
            if (bannerListEl) {
                if (!bannerItems.length) {
                    bannerListEl.innerHTML = '';
                    bannerListEl.style.display = 'none';
                } else {
                    bannerListEl.style.display = 'flex';
                    bannerListEl.innerHTML = bannerItems.map((item) => {
                        const v = item.config;
                        const shortTag = formatVoucherShortBenefit(v);
                        const condParts = [];
                        if (v.type === 'percent' && v.maxDiscount) {
                            condParts.push('Maks. ' + formatRupiah(v.maxDiscount));
                        }
                        if (v.minOrder) {
                            condParts.push('Min. ' + formatRupiah(v.minOrder));
                        }
                        if (v.validUntil) {
                            condParts.push('s.d. ' + formatVoucherDateId(v.validUntil));
                        }
                        const subText = condParts.join(' • ') || (v.label || 'Klik untuk pakai saat checkout');

                        return '<button type="button" class="voucher-ticket-pill" data-voucher-code="' + escapeHtml(item.code) + '" title="Klik untuk pakai kode ' + escapeHtml(item.code) + '">' +
                            '<span class="voucher-ticket-top">' +
                            '<span class="voucher-ticket-code">&#127915; ' + escapeHtml(item.code) + '</span>' +
                            (shortTag ? '<span class="voucher-ticket-badge">' + escapeHtml(shortTag) + '</span>' : '') +
                            '</span>' +
                            '<span class="voucher-ticket-sub">' + escapeHtml(subText) + '</span>' +
                            '</button>';
                    }).join('');

                    bannerListEl.querySelectorAll('.voucher-ticket-pill').forEach((btn) => {
                        btn.addEventListener('click', () => {
                            const code = String(btn.getAttribute('data-voucher-code') || '').trim().toUpperCase();
                            if (!code) return;
                            bannerListEl.querySelectorAll('.voucher-ticket-pill').forEach((b) => b.classList.toggle('active', b === btn));
                            pendingPromoVoucher = code;
                            showToast('Kode voucher ' + code + ' siap dipakai saat checkout!');
                        });
                    });
                }
            }

            const currentPkg = PACKAGES[modalPackage.value] || PACKAGES['plus-lega'];
            const currentDur = currentPkg.onlyOneMonth ? '1' : (modalDuration || '1');
            const currentBaseTotal = (currentPkg.prices && currentPkg.prices[currentDur]) || 0;
            renderModalBestVoucherChip(currentBaseTotal);

            if (toggleVoucherInputBtn) {
                toggleVoucherInputBtn.style.display = activeList.length ? '' : 'none';
            }
        }

        async function loadVouchersFromAPI() {
            const apiUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';
            if (!apiUrl) return;
            try {
                const fetchUrl = apiUrl + (apiUrl.includes('?') ? '&' : '?') + 'action=vouchers';
                const res = await fetch(fetchUrl, { method: 'GET', cache: 'no-store' });
                if (!res.ok) return;
                const json = await res.json();
                if (json && json.status === 'success' && json.vouchers && typeof json.vouchers === 'object') {
                    activeVouchersMap = json.vouchers;
                    if (json.enabledPayments && typeof json.enabledPayments === 'object') {
                        activeEnabledPayments = Object.assign({}, ENABLED_PAYMENTS || {}, json.enabledPayments);
                        renderPaymentMethodsUI();
                    }
                    renderVouchersUI();
                    updateModalSummary();
                }
            } catch (err) {
                console.error('[SynthAI Vouchers]', err);
            }
        }

        renderPaymentMethodsUI();
        renderVouchersUI();
        loadVouchersFromAPI();

        if (applyVoucherBtn && voucherInput) {
            applyVoucherBtn.addEventListener('click', () => {
                const typed = voucherInput.value.trim().toUpperCase();
                if (appliedVoucherCode && typed === appliedVoucherCode) {
                    applyVoucherCode('', true);
                    showToast('Voucher dihapus.');
                    return;
                }
                applyVoucherCode(voucherInput.value, false);
            });
            voucherInput.addEventListener('input', () => {
                const typed = voucherInput.value.trim().toUpperCase();
                if (!typed) {
                    appliedVoucherCode = '';
                    setVoucherFeedback('', '');
                    syncVoucherUI();
                    updateModalSummary();
                    return;
                }
                if (activeVouchersMap && activeVouchersMap[typed]) {
                    applyVoucherCode(typed, true);
                } else if (appliedVoucherCode && typed !== appliedVoucherCode) {
                    appliedVoucherCode = '';
                    setVoucherFeedback('', '');
                    syncVoucherUI();
                    updateModalSummary();
                }
            });
            voucherInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    applyVoucherCode(voucherInput.value, false);
                }
            });
        }

        if (togglePkgEditorBtn && packageEditorPanel) {
            togglePkgEditorBtn.addEventListener('click', () => {
                const isOpen = packageEditorPanel.classList.toggle('open');
                togglePkgEditorBtn.textContent = isOpen ? 'Selesai' : 'Ubah';
            });
        }
        if (toggleVoucherInputBtn && voucherManualBox) {
            toggleVoucherInputBtn.addEventListener('click', () => {
                voucherManualBox.classList.toggle('open');
                if (voucherManualBox.classList.contains('open') && voucherInput) {
                    voucherInput.focus();
                }
            });
        }
        if (toggleNoteInputBtn && buyerNoteBox) {
            toggleNoteInputBtn.addEventListener('click', () => {
                buyerNoteBox.classList.toggle('open');
            });
        }

        packageCardBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const choice = btn.getAttribute('data-pkg-choice');
                if (choice === 'plus') {
                    const isAlreadyPlus = modalPackage.value === 'plus-lega' || modalPackage.value === 'plus-lega-2' || modalPackage.value === 'plus-lega-4';
                    modalPackage.value = isAlreadyPlus ? modalPackage.value : selectedPlusCatalogKey;
                } else if (choice === 'pro') {
                    const isAlreadyPro = modalPackage.value === 'pro-lega' || modalPackage.value === 'pro-lega-2' || modalPackage.value === 'pro-lega-4';
                    modalPackage.value = isAlreadyPro ? modalPackage.value : selectedProCatalogKey;
                } else if (PACKAGES[choice]) {
                    modalPackage.value = choice;
                }
                updateModalSummary();
            });
        });

        plusSubBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const subKey = btn.getAttribute('data-plus-sub');
                if (PACKAGES[subKey]) {
                    modalPackage.value = subKey;
                    updateModalSummary();
                }
            });
        });

        proSubBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const subKey = btn.getAttribute('data-pro-sub');
                if (PACKAGES[subKey]) {
                    modalPackage.value = subKey;
                    updateModalSummary();
                }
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
            if (!appliedVoucherCode && voucherInput && voucherInput.value.trim()) {
                applyVoucherCode(voucherInput.value, true);
            }
            if (!validateForm()) return;

            const nameVal = document.getElementById('buyerName').value.trim();
            const emailVal = document.getElementById('buyerEmail').value.trim();
            const noteVal = document.getElementById('buyerNote').value.trim();
            const pkgKey = modalPackage.value;
            const pkg = PACKAGES[pkgKey] || PACKAGES['plus-lega'];
            const effectiveDuration = pkg.onlyOneMonth ? '1' : modalDuration;
            const durText = DURATION_LABELS[effectiveDuration] || '1 Bulan';
            const baseTotal = pkg.prices[effectiveDuration] || pkg.prices['1'];
            const voucherRes = evaluateVoucher(appliedVoucherCode, baseTotal);
            const totalNum = voucherRes.finalTotal;
            const localOrderId = 'SYN-' + Date.now().toString().slice(-6);
            const gatewayUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';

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
                        voucher_code: voucherRes.valid ? voucherRes.code : '',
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

        const consultWaBtn = document.getElementById('consultWaBtn');
        if (consultWaBtn) {
            consultWaBtn.addEventListener('click', () => {
                const pkg = PACKAGES[modalPackage.value] || PACKAGES['plus-lega'];
                const effectiveDuration = pkg.onlyOneMonth ? '1' : modalDuration;
                const durText = DURATION_LABELS[effectiveDuration] || '1 Bulan';
                const orderTypeLabel = ORDER_TYPE_LABELS[selectedOrderType] || 'Langganan Baru';
                const msg =
                    'Halo Admin SynthAI Digital, saya ingin konsultasi mengenai:\n\n' +
                    '*Jenis:* ' + orderTypeLabel + '\n' +
                    '*Paket:* ' + pkg.name + '\n' +
                    '*Durasi:* ' + durText + '\n\n' +
                    'Boleh dibantu infonya ya Admin. Terima kasih!';
                openWhatsApp(ADMIN_WA, msg);
            });
        }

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

                const gatewayUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';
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

    /**
     * Modul Pre-Order Google AI Ultra (Antrean Grup Maks. 5 User)
     */
    function initUltraPreorder() {
        const ultra = ULTRA_PREORDER || {
            name: 'Google AI Ultra (Maks. 5 User)',
            price: 449000,
            duration: '1 Bulan',
            maxUsers: 5,
            minSlotsToStart: 4
        };

        const ultraPriceEl = document.getElementById('price-ai-ultra');
        const ultraQueueStatusEl = document.getElementById('ultraQueueStatus');
        const ultraPreorderBtn = document.getElementById('btn-ultra-preorder');

        const preorderModal = document.getElementById('preorderModal');
        const closePoModalBtn = document.getElementById('closePoModalBtn');
        const poModalSubtitle = document.getElementById('poModalSubtitle');
        const poModalQueueInfo = document.getElementById('poModalQueueInfo');
        const preorderForm = document.getElementById('preorderForm');
        const poSuccessBox = document.getElementById('poSuccessBox');
        const poFormError = document.getElementById('poFormError');
        const submitPoBtn = document.getElementById('submitPoBtn');
        const poConsultWaBtn = document.getElementById('poConsultWaBtn');
        const poConfirmWaBtn = document.getElementById('poConfirmWaBtn');
        const closePoSuccessBtn = document.getElementById('closePoSuccessBtn');

        let lastPoData = null;

        if (ultraPriceEl) {
            ultraPriceEl.textContent = formatRupiah(ultra.price);
        }
        if (poModalSubtitle) {
            poModalSubtitle.textContent = formatRupiah(ultra.price) + ' / ' + ultra.duration + ' • Maks. ' + ultra.maxUsers + ' User / Grup';
        }

        function updateQueueUI(total, maxSlots, minStart) {
            const count = Math.max(0, Number(total) || 0);
            const max = Number(maxSlots) || ultra.maxUsers || 5;
            const min = Number(minStart) || ultra.minSlotsToStart || 4;

            let text = '';
            if (count === 0) {
                text = 'Antrean terbuka • Minimal ' + min + ' dari ' + max + ' slot untuk mulai';
            } else if (count < min) {
                text = 'Antrean saat ini: ' + count + ' / ' + max + ' slot terisi (butuh ' + (min - count) + ' lagi untuk aktif)';
            } else if (count < max) {
                text = 'Kuota hampir penuh: ' + count + ' / ' + max + ' slot terisi (siap diaktifkan!)';
            } else {
                text = 'Batch saat ini penuh (' + count + ' / ' + max + ' slot) • Masuk antrean batch berikutnya';
            }

            if (ultraQueueStatusEl) ultraQueueStatusEl.textContent = text;
            if (poModalQueueInfo) poModalQueueInfo.textContent = text;
        }

        async function loadPreorderStats() {
            const gatewayUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';
            if (!gatewayUrl) return;
            try {
                const res = await fetch(gatewayUrl + '?action=preorder_stats');
                const json = await res.json();
                if (json && json.status === 'success') {
                    updateQueueUI(json.total_antrean, json.max_slots, json.min_start);
                }
            } catch (err) {
                // Abaikan jika backend belum di-update
            }
        }

        function openPoModal() {
            if (!preorderModal) return;
            if (preorderForm) {
                preorderForm.reset();
                preorderForm.style.display = 'block';
            }
            if (poSuccessBox) poSuccessBox.style.display = 'none';
            if (poFormError) {
                poFormError.textContent = '';
                poFormError.classList.remove('show');
            }
            preorderModal.classList.add('open');
            document.body.style.overflow = 'hidden';
            loadPreorderStats();
        }

        function closePoModal() {
            if (!preorderModal) return;
            preorderModal.classList.remove('open');
            document.body.style.overflow = '';
        }

        if (ultraPreorderBtn) {
            ultraPreorderBtn.addEventListener('click', openPoModal);
        }
        if (closePoModalBtn) {
            closePoModalBtn.addEventListener('click', closePoModal);
        }
        if (closePoSuccessBtn) {
            closePoSuccessBtn.addEventListener('click', closePoModal);
        }
        if (preorderModal) {
            preorderModal.addEventListener('click', (e) => {
                if (e.target === preorderModal) closePoModal();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && preorderModal.classList.contains('open')) {
                    closePoModal();
                }
            });
        }

        if (poConsultWaBtn) {
            poConsultWaBtn.addEventListener('click', () => {
                const msg =
                    'Halo Admin SynthAI Digital, saya ingin bertanya mengenai *Pre-Order ' + ultra.name + '* (' +
                    formatRupiah(ultra.price) + ' / ' + ultra.duration + '). Boleh dibantu infonya?';
                openWhatsApp(ADMIN_WA, msg);
            });
        }

        if (poConfirmWaBtn) {
            poConfirmWaBtn.addEventListener('click', () => {
                const d = lastPoData || {};
                const msg =
                    'Halo Admin SynthAI Digital, saya sudah mendaftar *Pre-Order ' + ultra.name + '*:\n\n' +
                    '*ID PO:* ' + (d.poId || '-') + '\n' +
                    '*Nama:* ' + (d.nama || '-') + '\n' +
                    '*Email Gmail:* ' + (d.email || '-') + '\n' +
                    '*WhatsApp:* ' + (d.whatsapp || '-') + '\n\n' +
                    'Mohon infonya jika slot grup sudah siap aktif ya Admin. Terima kasih!';
                openWhatsApp(ADMIN_WA, msg);
            });
        }

        if (preorderForm) {
            preorderForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (poFormError) {
                    poFormError.textContent = '';
                    poFormError.classList.remove('show');
                }

                const nama = document.getElementById('poName').value.trim();
                const email = document.getElementById('poEmail').value.trim();
                const whatsapp = document.getElementById('poWhatsapp').value.trim();
                const catatan = document.getElementById('poNote').value.trim();

                if (!nama || nama.length < 2) {
                    if (poFormError) {
                        poFormError.textContent = 'Mohon isi nama lengkap Anda.';
                        poFormError.classList.add('show');
                    }
                    return;
                }
                if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    if (poFormError) {
                        poFormError.textContent = 'Mohon masukkan alamat email Gmail yang valid.';
                        poFormError.classList.add('show');
                    }
                    return;
                }
                if (!whatsapp || whatsapp.replace(/\D/g, '').length < 9) {
                    if (poFormError) {
                        poFormError.textContent = 'Mohon masukkan nomor WhatsApp aktif yang valid.';
                        poFormError.classList.add('show');
                    }
                    return;
                }

                const gatewayUrl = (typeof API_URL === 'string') ? API_URL.trim() : '';
                if (!gatewayUrl) {
                    if (poFormError) {
                        poFormError.textContent = 'Endpoint API belum dikonfigurasi.';
                        poFormError.classList.add('show');
                    }
                    return;
                }

                submitPoBtn.disabled = true;
                submitPoBtn.textContent = 'Mendaftarkan...';

                try {
                    const response = await fetch(gatewayUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify({
                            action: 'create_preorder',
                            nama,
                            email,
                            whatsapp,
                            paket: ultra.name,
                            durasi: ultra.duration,
                            harga: ultra.price,
                            catatan
                        })
                    });

                    const res = await response.json();
                    if (!res || res.status !== 'success') {
                        throw new Error((res && res.message) || 'Gagal menyimpan data Pre-Order.');
                    }

                    lastPoData = { poId: res.po_id, nama, email, whatsapp };
                    document.getElementById('poResultId').textContent = res.po_id || '-';
                    document.getElementById('poResultQueue').textContent = (res.total_antrean || 1) + ' / ' + ultra.maxUsers + ' slot';

                    updateQueueUI(res.total_antrean, ultra.maxUsers, ultra.minSlotsToStart);
                    preorderForm.style.display = 'none';
                    if (poSuccessBox) poSuccessBox.style.display = 'block';
                    showToast('Pre-Order berhasil dicatat!');
                } catch (err) {
                    if (poFormError) {
                        poFormError.textContent = err.message || 'Terjadi kesalahan. Silakan coba lagi atau daftar via WhatsApp.';
                        poFormError.classList.add('show');
                    }
                } finally {
                    submitPoBtn.disabled = false;
                    submitPoBtn.textContent = 'Daftar Antrean Pre-Order';
                }
            });
        }

        loadPreorderStats();
    }

    ns.order = {
        init: function () {
            initCatalogDuration();
            initUltraPreorder();
            return initOrderModal();
        }
    };
})(window.SynthAI);
