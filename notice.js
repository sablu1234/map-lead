// eShohoz — top-center notice popup
// Re-centers the window horizontally at the top of the screen, then
// auto-closes. (background.js opens it; we fine-tune position here once
// the real screen width is known.)

(function () {
    function centerTop() {
        try {
            const w = window.outerWidth  || 460;
            const x = Math.max(0, Math.round((screen.availWidth - w) / 2));
            window.moveTo(x, 16);
        } catch (_) { /* moveTo blocked — leave as-is */ }
    }

    centerTop();
    window.addEventListener('resize', centerTop, { once: true });

    document.getElementById('closeNotice').addEventListener('click', () => window.close());

    // Auto-dismiss after 6 seconds
    setTimeout(() => window.close(), 6000);
})();
