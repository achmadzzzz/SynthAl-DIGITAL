/**
 * SynthAI Digital — Modul Testimoni Pelanggan (GET & POST Google Apps Script)
 */
window.SynthAI = window.SynthAI || {};

(function (ns) {
    const { CONFIG, utils } = ns;
    const { TESTIMONIAL_API_URL, ADMIN_WA } = CONFIG;
    const { showToast, escapeHtml, formatTanggalID, getInitials, renderStars } = utils;

    let selectedRating = 5;

    function getTestimonialWaUrl() {
        const waReviewText = encodeURIComponent(
            'Halo Admin SynthAI Digital, saya ingin memberikan testimoni setelah menggunakan layanan Google AI:\n\n' +
            '*Nama:* \n' +
            '*Profesi:* \n' +
            '*Paket yang dibeli:* \n' +
            '*Rating (1-5):* 5\n' +
            '*Ulasan:* '
        );
        return 'https://wa.me/' + ADMIN_WA + '?text=' + waReviewText;
    }

    function renderLoading(container) {
        let skeletons = '<div class="testimonials-grid" aria-busy="true" aria-label="Memuat testimoni">';
        for (let i = 0; i < 3; i++) {
            skeletons +=
                '<div class="skeleton-card">' +
                    '<div class="skeleton-line" style="width:95px;"></div>' +
                    '<div class="skeleton-line" style="width:100%;"></div>' +
                    '<div class="skeleton-line" style="width:88%;"></div>' +
                    '<div class="skeleton-line" style="width:65%;"></div>' +
                    '<div style="display:flex; align-items:center; gap:12px; margin-top:8px;">' +
                        '<div class="skeleton-avatar"></div>' +
                        '<div style="flex:1; display:flex; flex-direction:column; gap:8px;">' +
                            '<div class="skeleton-line" style="width:55%;"></div>' +
                            '<div class="skeleton-line" style="width:38%; height:10px;"></div>' +
                        '</div>' +
                    '</div>' +
                '</div>';
        }
        skeletons += '</div>';
        container.innerHTML = skeletons;
    }

    function renderEmpty(container) {
        container.innerHTML =
            '<div class="testimonial-empty">' +
                '<div class="stars-row" aria-label="5 Bintang">' + renderStars(5) + '</div>' +
                '<h3>Belum Ada Testimoni yang Ditampilkan</h3>' +
                '<p>Belum ada testimoni yang ditampilkan saat ini. Jadilah pelanggan pertama yang membagikan pengalaman menggunakan layanan Google AI di SynthAI Digital!</p>' +
                '<div class="empty-actions">' +
                    '<button type="button" class="btn btn-cyan trigger-open-testi-modal">Tulis Testimoni Pertama</button>' +
                    '<a href="' + getTestimonialWaUrl() + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline">' +
                        'Kirim via WhatsApp' +
                    '</a>' +
                '</div>' +
            '</div>';
    }

    function renderList(container, items) {
        const totalCount = items.length;
        const avgRating = (items.reduce((sum, item) => sum + item.rating, 0) / totalCount).toFixed(1);

        let html =
            '<div class="testimonial-summary">' +
                '<div class="summary-score">' +
                    '<span class="summary-score-num">' + escapeHtml(avgRating) + '</span>' +
                    '<span class="summary-score-max">/ 5.0</span>' +
                '</div>' +
                '<div class="summary-meta">' +
                    '<div class="stars-row" style="margin-bottom:0;" aria-label="Rating rata-rata ' + escapeHtml(avgRating) + ' dari 5">' + renderStars(avgRating) + '</div>' +
                    '<span class="summary-count">Berdasarkan ' + totalCount + ' ulasan pelanggan terverifikasi</span>' +
                '</div>' +
            '</div>';

        html += '<div class="testimonials-grid">';
        items.forEach((item) => {
            const safeName = escapeHtml(item.nama);
            const safeRole = escapeHtml(item.profesi || 'Pelanggan SynthAI Digital');
            const safePkg = escapeHtml(item.paket);
            const safeSource = escapeHtml(item.sumber);
            const safeComment = escapeHtml(item.isi);
            const safeDate = escapeHtml(formatTanggalID(item.tanggal));
            const safeInitials = escapeHtml(getInitials(item.nama));

            html +=
                '<article class="testimonial-card">' +
                    '<div class="testimonial-top">' +
                        '<div class="stars-row" style="margin-bottom:0;" aria-label="' + item.rating + ' Bintang">' + renderStars(item.rating) + '</div>' +
                        (safeDate ? '<span class="testimonial-date">' + safeDate + '</span>' : '') +
                    '</div>' +
                    '<p class="testimonial-comment">&ldquo;' + safeComment + '&rdquo;</p>' +
                    '<div class="testimonial-badges">' +
                        (safePkg ? '<span class="badge-pkg">' + safePkg + '</span>' : '') +
                        (safeSource ? '<span class="badge-source">via ' + safeSource + '</span>' : '') +
                    '</div>' +
                    '<div class="testimonial-footer">' +
                        '<div class="testimonial-avatar" aria-hidden="true">' + safeInitials + '</div>' +
                        '<div class="testimonial-user">' +
                            '<div class="testimonial-author">' + safeName + '</div>' +
                            '<div class="testimonial-role">' + safeRole + '</div>' +
                        '</div>' +
                    '</div>' +
                '</article>';
        });
        html += '</div>';

        html +=
            '<div class="testimonial-cta-wrap">' +
                '<button type="button" class="btn btn-cyan trigger-open-testi-modal">&#9997; Tulis Testimoni Anda</button>' +
                '<a href="' + getTestimonialWaUrl() + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline">' +
                    'Kirim via WhatsApp' +
                '</a>' +
            '</div>';

        container.innerHTML = html;
    }

    async function loadFromAPI() {
        const container = document.getElementById('testimonialsContainer');
        if (!container) return;

        const apiUrl = (typeof TESTIMONIAL_API_URL === 'string') ? TESTIMONIAL_API_URL.trim() : '';
        if (!apiUrl) {
            renderEmpty(container);
            return;
        }

        renderLoading(container);

        try {
            const fetchUrl = apiUrl + (apiUrl.includes('?') ? '&' : '?') + 'action=testimoni';
            const response = await fetch(fetchUrl, { method: 'GET', cache: 'no-store' });
            if (!response.ok) throw new Error('HTTP ' + response.status);

            const result = await response.json();
            if (!result || result.status !== 'success' || !Array.isArray(result.data)) {
                renderEmpty(container);
                return;
            }

            const validItems = result.data
                .filter((item) => item && String(item.nama || '').trim() && String(item.isi || '').trim())
                .map((item) => {
                    const ratingNum = parseFloat(item.rating);
                    return {
                        id: String(item.id || ''),
                        tanggal: String(item.tanggal || ''),
                        nama: String(item.nama || '').trim(),
                        profesi: String(item.profesi || '').trim(),
                        paket: String(item.paket || '').trim(),
                        rating: (!isNaN(ratingNum) && ratingNum >= 1 && ratingNum <= 5) ? ratingNum : 5,
                        isi: String(item.isi || '').trim(),
                        sumber: String(item.sumber || 'Web').trim()
                    };
                });

            if (validItems.length === 0) {
                renderEmpty(container);
                return;
            }

            renderList(container, validItems);
        } catch (err) {
            renderEmpty(container);
        }
    }

    function initModal() {
        const testimonialModal = document.getElementById('testimonialModal');
        const openTestimonialModalBtn = document.getElementById('openTestimonialModalBtn');
        const closeTestimonialModalBtn = document.getElementById('closeTestimonialModalBtn');
        const testimonialForm = document.getElementById('testimonialForm');
        const testiNameInput = document.getElementById('testiName');
        const testiRoleInput = document.getElementById('testiRole');
        const testiPackageSelect = document.getElementById('testiPackage');
        const testiMessageInput = document.getElementById('testiMessage');
        const testiCharCount = document.getElementById('testiCharCount');
        const testiFormError = document.getElementById('testiFormError');
        const submitTestiBtn = document.getElementById('submitTestiBtn');
        const testiSuccessBox = document.getElementById('testiSuccessBox');
        const closeSuccessTestiBtn = document.getElementById('closeSuccessTestiBtn');
        const writeAnotherTestiBtn = document.getElementById('writeAnotherTestiBtn');
        const starPickBtns = document.querySelectorAll('.star-pick-btn');
        const ratingLabelText = document.getElementById('ratingLabelText');
        const starPicker = document.getElementById('starPicker');
        const testimonialsContainerEl = document.getElementById('testimonialsContainer');

        function updateStarPickerUI(hoverVal) {
            const activeVal = hoverVal || selectedRating;
            starPickBtns.forEach((btn) => {
                const val = parseInt(btn.getAttribute('data-star'), 10);
                btn.classList.toggle('active', val <= selectedRating);
                btn.classList.toggle('hovered', hoverVal ? val <= hoverVal : false);
            });
            if (ratingLabelText) {
                ratingLabelText.textContent = activeVal + ' / 5';
            }
        }

        function resetForm() {
            if (testimonialForm) {
                testimonialForm.reset();
                testimonialForm.style.display = 'block';
            }
            if (testiSuccessBox) testiSuccessBox.classList.remove('show');
            if (testiFormError) testiFormError.classList.remove('show');
            selectedRating = 5;
            updateStarPickerUI(0);
            if (testiCharCount) {
                testiCharCount.textContent = '0 / 400';
                testiCharCount.classList.remove('char-warn');
            }
            if (submitTestiBtn) {
                submitTestiBtn.disabled = false;
                submitTestiBtn.textContent = 'Kirim Testimoni';
            }
        }

        function openModal() {
            if (!testimonialModal) return;
            resetForm();
            testimonialModal.classList.add('open');
            document.body.style.overflow = 'hidden';
        }

        function closeModal() {
            if (!testimonialModal) return;
            testimonialModal.classList.remove('open');
            document.body.style.overflow = '';
        }

        if (openTestimonialModalBtn) {
            openTestimonialModalBtn.addEventListener('click', openModal);
        }

        // Event delegation untuk tombol dinamis di dalam #testimonialsContainer
        if (testimonialsContainerEl) {
            testimonialsContainerEl.addEventListener('click', (e) => {
                if (e.target.closest('.trigger-open-testi-modal')) {
                    openModal();
                }
            });
        }

        if (closeTestimonialModalBtn) closeTestimonialModalBtn.addEventListener('click', closeModal);
        if (closeSuccessTestiBtn) closeSuccessTestiBtn.addEventListener('click', closeModal);
        if (writeAnotherTestiBtn) writeAnotherTestiBtn.addEventListener('click', resetForm);
        if (testimonialModal) {
            testimonialModal.addEventListener('click', (e) => {
                if (e.target === testimonialModal) closeModal();
            });
        }

        starPickBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                selectedRating = parseInt(btn.getAttribute('data-star'), 10) || 5;
                updateStarPickerUI(0);
            });
            btn.addEventListener('mouseenter', () => {
                const hoverVal = parseInt(btn.getAttribute('data-star'), 10) || 5;
                updateStarPickerUI(hoverVal);
            });
        });

        if (starPicker) {
            starPicker.addEventListener('mouseleave', () => updateStarPickerUI(0));
        }

        if (testiMessageInput && testiCharCount) {
            testiMessageInput.addEventListener('input', () => {
                const len = testiMessageInput.value.length;
                testiCharCount.textContent = len + ' / 400';
                testiCharCount.classList.toggle('char-warn', len >= 360);
            });
        }

        if (testimonialForm) {
            testimonialForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const nama = testiNameInput ? testiNameInput.value.trim() : '';
                const profesi = testiRoleInput ? testiRoleInput.value.trim() : '';
                const paket = testiPackageSelect ? testiPackageSelect.value : '';
                const isi = testiMessageInput ? testiMessageInput.value.trim() : '';

                if (!nama) {
                    testiFormError.textContent = 'Mohon isi Nama Lengkap Anda terlebih dahulu.';
                    testiFormError.classList.add('show');
                    return;
                }
                if (!isi || isi.length < 10) {
                    testiFormError.textContent = 'Mohon tulis ulasan minimal 10 karakter.';
                    testiFormError.classList.add('show');
                    return;
                }

                testiFormError.classList.remove('show');
                submitTestiBtn.disabled = true;
                submitTestiBtn.textContent = 'Mengirim Testimoni...';

                const payload = {
                    nama,
                    profesi: profesi || 'Pelanggan',
                    paket,
                    rating: selectedRating,
                    isi
                };

                try {
                    // Menggunakan text/plain agar bebas dari CORS OPTIONS preflight di Google Apps Script
                    const response = await fetch(TESTIMONIAL_API_URL, {
                        method: 'POST',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify(payload)
                    });

                    if (!response.ok) throw new Error('Gagal terhubung ke server');
                    const result = await response.json();

                    if (result && result.status === 'success') {
                        testimonialForm.style.display = 'none';
                        testiSuccessBox.classList.add('show');
                        showToast('Testimoni terkirim! Menunggu verifikasi admin.');
                    } else {
                        throw new Error((result && result.message) || 'Terjadi kesalahan saat mengirim testimoni.');
                    }
                } catch (err) {
                    testiFormError.textContent = 'Gagal mengirim testimoni saat ini. Silakan coba lagi beberapa saat lagi atau kirim via WhatsApp.';
                    testiFormError.classList.add('show');
                    submitTestiBtn.disabled = false;
                    submitTestiBtn.textContent = 'Kirim Testimoni';
                }
            });
        }

        return { closeModal, isOpen: () => testimonialModal && testimonialModal.classList.contains('open') };
    }

    ns.testimonials = {
        init: function () {
            loadFromAPI();
            return initModal();
        }
    };
})(window.SynthAI);
