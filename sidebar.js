// eShohoz — Sidebar injector
// Sidebar stays open until the user presses X.
// A MutationObserver re-injects it if Google Maps' SPA navigation removes it.

(function () {

    const SIDEBAR_ID = 'eshohoz-sidebar-wrap';
    const SIDEBAR_W  = 320; // px

    // Track whether the user intentionally closed the sidebar via X
    let userClosed = false;

    if (window.__eshohozInjected) {
        // Already injected — just show it again (user clicked icon again)
        userClosed = false;
        const existing = document.getElementById(SIDEBAR_ID);
        if (existing) {
            existing.style.display = 'block';
            shiftPage(true);
        } else {
            createSidebar();
        }
        return;
    }
    window.__eshohozInjected = true;

    // ── Message: toggle via extension icon ────────────────────
    chrome.runtime.onMessage.addListener((msg) => {
        if (msg.action === 'toggleSidebar') {
            userClosed = false;
            const wrap = document.getElementById(SIDEBAR_ID);
            if (!wrap) { createSidebar(); return; }
            const visible = wrap.style.display !== 'none';
            wrap.style.display = visible ? 'none' : 'block';
            shiftPage(!visible);
            if (visible) userClosed = true;
        }
    });

    // ── Message: X button inside iframe ───────────────────────
    window.addEventListener('message', (e) => {
        if (e.data && e.data.action === 'eshohozClose') {
            userClosed = true;   // user explicitly closed it
            const wrap = document.getElementById(SIDEBAR_ID);
            if (wrap) { wrap.style.display = 'none'; }
            shiftPage(false);
        }
    });

    createSidebar();
    watchSidebar();   // keep sidebar alive through Maps SPA navigations

    // ─────────────────────────────────────────────────────────────
    // Re-inject sidebar if Google Maps removes it from DOM
    // (Maps is a SPA and can replace body children during navigation)
    // ─────────────────────────────────────────────────────────────
    function watchSidebar() {
        const obs = new MutationObserver(() => {
            if (userClosed) return;           // user pressed X → respect that
            if (document.getElementById(SIDEBAR_ID)) return;   // still there

            // Sidebar disappeared — give Maps 400 ms to finish its render,
            // then re-inject
            setTimeout(() => {
                if (!document.getElementById(SIDEBAR_ID) && !userClosed) {
                    createSidebar();
                }
            }, 400);
        });

        // Watch direct children of <body> (where our sidebar lives)
        const attachObs = () => {
            if (document.body)            obs.observe(document.body,            { childList: true });
            if (document.documentElement) obs.observe(document.documentElement, { childList: true });
        };

        attachObs();

        // If body gets replaced entirely, re-attach observer
        const bodyObs = new MutationObserver(attachObs);
        bodyObs.observe(document.documentElement, { childList: true });
    }

    // ─────────────────────────────────────────────────────────────
    // THE KEY INSIGHT:
    // margin-left on <html> does NOT move position:fixed elements
    // (like Google Maps' containers) because fixed elements are
    // positioned relative to the VIEWPORT, not their ancestors.
    //
    // BUT — applying transform: translateX() on <html> DOES move
    // fixed descendants, because transform creates a new containing
    // block that fixed children are positioned relative to.
    //
    // So:
    //   html { transform: translateX(320px); width: calc(100vw-320px) }
    //   → shifts EVERYTHING (incl. Maps) 320px right ✓
    //   → html is narrowed so right edge stays within viewport ✓
    //
    //   sidebar { transform: translateX(-320px) }
    //   → counter-translates: sidebar stays at viewport x=0 ✓
    // ─────────────────────────────────────────────────────────────
    function shiftPage(open) {
        const wrap = document.getElementById(SIDEBAR_ID);
        const T    = SIDEBAR_W;
        const htmlEl = document.documentElement;

        if (open) {
            htmlEl.style.transition = 'transform 0.25s ease, width 0.25s ease';
            htmlEl.style.transform  = `translateX(${T}px)`;
            htmlEl.style.width      = `calc(100vw - ${T}px)`;
            if (wrap) {
                wrap.style.transition = 'transform 0.25s ease';
                wrap.style.transform  = `translateX(-${T}px)`;
            }
        } else {
            htmlEl.style.transition = 'transform 0.25s ease, width 0.25s ease';
            htmlEl.style.transform  = '';
            htmlEl.style.width      = '';
            if (wrap) {
                wrap.style.transition = 'transform 0.25s ease';
                wrap.style.transform  = '';
            }
        }
    }

    function createSidebar() {
        if (document.getElementById(SIDEBAR_ID)) return;

        const wrap = document.createElement('div');
        wrap.id = SIDEBAR_ID;
        Object.assign(wrap.style, {
            position  : 'fixed',
            left      : '0',
            top       : '0',
            width     : SIDEBAR_W + 'px',
            height    : '100vh',
            zIndex    : '2147483647',
            boxShadow : '4px 0 24px rgba(0,0,0,0.35)',
            background: 'transparent',
            border    : 'none',
            display   : 'block',
        });

        const iframe = document.createElement('iframe');
        iframe.src = chrome.runtime.getURL('popup.html');
        Object.assign(iframe.style, {
            width  : '100%',
            height : '100%',
            border : 'none',
            display: 'block',
        });

        wrap.appendChild(iframe);
        document.body.appendChild(wrap);
        shiftPage(true);
    }

})();
