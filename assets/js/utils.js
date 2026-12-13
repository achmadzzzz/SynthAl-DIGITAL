/**
 * SynthAI Digital — Helper & Utilitas Umum
 */
window.SynthAI = window.SynthAI || {};

(function (ns) {
    let toastTimer = null;

    function formatRupiah(num) {
        return 'Rp ' + Number(num).toLocaleString('id-ID');
    }

    function showToast(message, durationMs) {
        const toast = document.getElementById('toast');
        const toastText = document.getElementById('toastText');
        if (!toast || !toastText) return;

        toastText.textContent = message;
        toast.classList.add('show');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, durationMs || 3200);
    }

    // Proteksi XSS untuk seluruh konten dinamis dari API
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatTanggalID(dateStr) {
        if (!dateStr) return '';
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const parsed = new Date(dateStr);
        if (isNaN(parsed.getTime())) return dateStr;
        return parsed.getDate() + ' ' + months[parsed.getMonth()] + ' ' + parsed.getFullYear();
    }

    function getInitials(name) {
        const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0) return 'SD';
        if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    function renderStars(count) {
        let html = '';
        const total = Math.max(1, Math.min(5, Math.round(Number(count) || 5)));
        for (let i = 0; i < 5; i++) {
            const fillColor = i < total ? 'currentColor' : 'rgba(148, 163, 184, 0.28)';
            html += '<svg width="16" height="16" viewBox="0 0 24 24" fill="' + fillColor + '" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
        }
        return html;
    }

    async function copyToClipboard(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }

        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();

        try {
            const ok = document.execCommand('copy');
            if (!ok) throw new Error('execCommand copy failed');
        } finally {
            document.body.removeChild(ta);
        }
    }

    function openWhatsApp(phone, message) {
        const url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
        window.open(url, '_blank', 'noopener,noreferrer');
    }

    ns.utils = {
        formatRupiah,
        showToast,
        escapeHtml,
        formatTanggalID,
        getInitials,
        renderStars,
        copyToClipboard,
        openWhatsApp
    };
})(window.SynthAI);
