// eShohoz — Google Maps Content Script
// Strategy: extract name + phone + website DIRECTLY from the feed card
// (no place-page navigation needed).  Email is fetched by background
// via a separate website tab.  Scroll never pauses.

(function () {
    if (window.__eshohozGmaps) return;
    window.__eshohozGmaps = true;

    let scanInterval = null;
    let scrollCount  = 0;
    let lastDomSize  = 0;
    let stuckCount   = 0;
    let deepRunning  = false;   // deep mode: click each place + scan detail panel
    const seen = new Set();   // deduplicate by place URL

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    // ── Safe message sender ────────────────────────────────────
    function safeSend(msg) {
        try {
            if (!chrome.runtime?.id) return;
            chrome.runtime.sendMessage(msg).catch(() => {});
        } catch (_) {}
    }

    // ── Message listener ───────────────────────────────────────
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (msg.action === 'startGmapsAutoScan') { startScan();     sendResponse({ ok: true }); }
        if (msg.action === 'startGmapsDeepScan') { startDeepScan(); sendResponse({ ok: true }); }
        if (msg.action === 'stopGmapsAutoScan')  { stopScan(); deepRunning = false; sendResponse({ ok: true }); }
        return true;
    });

    // ── Scroll container ───────────────────────────────────────
    // In Google Maps, div[role="feed"] IS the .m6QErb scroll container.
    // Do NOT walk up to parents — they have overflow:hidden or are the wrong element.
    function getScrollContainer() {
        return document.querySelector('div[role="feed"]')
            || document.querySelector('.m6QErb[aria-label]')
            || document.querySelector('.m6QErb')
            || null;
    }

    // ── Robust scroll ─────────────────────────────────────────
    // Tries 3 methods in order; stops as soon as one moves the container.
    function robustScroll(c, px) {
        if (!c) return;
        const prev = c.scrollTop;

        // Method 1: direct scrollTop (works when feed is the real scroll container)
        c.scrollTop += px;
        if (c.scrollTop !== prev) return;

        // Method 2: scrollBy (alternate API)
        c.scrollBy({ top: px, behavior: 'instant' });
        if (c.scrollTop !== prev) return;

        // Method 3: WheelEvent on the feed element — Maps listens here for lazy-load
        try {
            c.dispatchEvent(new WheelEvent('wheel', {
                deltaY: px, deltaMode: 0,
                bubbles: true, cancelable: true, composed: true
            }));
        } catch (_) {}
    }

    // ─────────────────────────────────────────────────────────
    // START / STOP
    // ─────────────────────────────────────────────────────────
    function startScan() {
        if (scanInterval) clearInterval(scanInterval);
        seen.clear();
        scrollCount = 0; lastDomSize = 0; stuckCount = 0;

        const c = getScrollContainer();
        if (c) c.scrollTop = 0;

        setTimeout(() => {
            scanInterval = setInterval(() => {
                const c = getScrollContainer();

                // ── Scroll 500 px every 2 s ────────────────────
                if (c) { robustScroll(c, 500); scrollCount++; }

                // ── Collect after DOM settles ─────────────────
                setTimeout(() => {
                    const before = seen.size;
                    collectAndReport();
                    const after  = seen.size;

                    // Stuck detection (end-of-list)
                    const domCount = document.querySelectorAll(
                        'div[role="feed"] a[href*="/maps/place/"]'
                    ).length;
                    if (domCount === lastDomSize) {
                        stuckCount++;
                        if (stuckCount === 4 && c) {
                            robustScroll(c, 4000);   // big jump to unstick
                        }
                        if (stuckCount >= 8) {
                            stopScan();
                            safeSend({ action: 'gmapsNoMoreResults' });
                            return;
                        }
                    } else { stuckCount = 0; }
                    lastDomSize = domCount;

                    safeSend({
                        action:       'gmapsScrollProgress',
                        scrollCount,
                        totalFound:   seen.size,
                        newThisCycle: after - before
                    });
                }, 2000);

            }, 2500); // scroll every 2.5 s
        }, 800);
    }

    function stopScan() {
        if (scanInterval) { clearInterval(scanInterval); scanInterval = null; }
    }

    // ─────────────────────────────────────────────────────────
    // COLLECT FROM FEED — extracts phone + website directly
    // from each visible card (no navigation required)
    // ─────────────────────────────────────────────────────────
    function collectAndReport() {
        const leads = parseFeed();
        const fresh = leads.filter(l => !seen.has(l.link));
        fresh.forEach(l => seen.add(l.link));
        if (fresh.length > 0) {
            safeSend({ action: 'gmapsCurrentBusiness', name: fresh[fresh.length - 1].name || '' });
            safeSend({ action: 'gmapsBatchLeads', leads: fresh });
        }
    }

    function parseFeed() {
        const results = [];
        const dedup   = new Set();
        const feed    = document.querySelector('div[role="feed"]');
        if (!feed) return results;

        // Each listing = div[role="article"] (class Nv2PK)
        feed.querySelectorAll('div[role="article"]').forEach(wrap => {

            // ── Place URL — overlay anchor a.hfpxzc ──────────
            const placeAnchor = wrap.querySelector('a.hfpxzc');
            const url = placeAnchor ? placeAnchor.href.split('?')[0] : '';
            if (!url || dedup.has(url)) return;
            dedup.add(url);

            // ── Name ─────────────────────────────────────────
            const name = wrap.querySelector('.qBF1Pd')?.textContent.trim() || '';
            if (!name || name.length < 2) return;

            // ── Phone — class .UsdlK is exclusive to phone numbers ──
            const phone = wrap.querySelector('.UsdlK')?.textContent.trim() || '';

            // ── Website — a.lcr4fd is the "Website" button link ─
            let website = '';
            const webEl = wrap.querySelector('a.lcr4fd');
            if (webEl) {
                website = webEl.href || '';
                if (website.startsWith('https://www.google.com/url?')) {
                    try { website = new URL(website).searchParams.get('q') || website; } catch (_) {}
                }
            }

            // ── Rating / Reviews ──────────────────────────────
            const rating  = wrap.querySelector('.MW4etd')?.textContent.trim() || '';
            const reviews = wrap.querySelector('.UY7F9')
                               ?.textContent.replace(/[()]/g, '').trim() || '';

            // ── Category & Address from leaf W4Efsd rows ─────
            let category = '', address = '';
            const leafRows = Array.from(wrap.querySelectorAll('.W4Efsd'))
                .filter(el => !el.querySelector('.W4Efsd') && !el.querySelector('.AJB7ye'));

            if (leafRows.length > 0) {
                const catParts = leafRows[0].textContent.trim().split('·');
                category = catParts[0].trim().substring(0, 60);
                if (catParts.length > 1) address = catParts.slice(1).join('·').trim().substring(0, 120);
            }
            if (!address && leafRows.length > 1) {
                address = leafRows[1].textContent.trim().split('·')
                    .map(s => s.trim()).filter(s => s && !/^\d/.test(s))[0] || '';
            }

            results.push({
                source: 'gmaps', name: name.trim(),
                category: category.trim(),
                address:  address.trim(),
                phone, website, email: '',
                rating, reviews,
                link: url, done: false,
                timestamp: new Date().toISOString()
            });
        });

        return results;
    }

    // ═════════════════════════════════════════════════════════
    // DEEP SCAN — click each place, scrape its detail panel
    // (recovers phone + website that the feed card never shows)
    // ═════════════════════════════════════════════════════════
    async function startDeepScan() {
        if (deepRunning) return;
        deepRunning = true;
        seen.clear();
        scrollCount = 0;

        const c = getScrollContainer();
        if (c) c.scrollTop = 0;
        await sleep(1200);

        let emptyRounds = 0;
        while (deepRunning) {
            // Make sure the results list is visible (single-panel layouts hide
            // it behind the detail view — step back to it).
            if (!document.querySelector('div[role="feed"]')) {
                clickBack();
                await sleep(1000);
            }

            const item = findNextUnvisitedCard();
            if (item) {
                emptyRounds = 0;
                try { await scrapeOnePlace(item); } catch (_) {}
                await sleep(700 + Math.random() * 600);   // gentle, human-like pace
                continue;
            }

            // Nothing new in view → scroll to load more
            const cont   = getScrollContainer();
            const before = feedCardCount();
            if (cont) robustScroll(cont, 1500);
            await sleep(1800);
            const after = feedCardCount();

            if (after === before) {
                emptyRounds++;
                if (cont && emptyRounds === 3) robustScroll(cont, 5000);  // unstick
                if (emptyRounds >= 5) break;                              // end of list
            } else {
                emptyRounds = 0;
            }
        }

        deepRunning = false;
        safeSend({ action: 'gmapsScrollProgress', scrollCount, totalFound: seen.size });
        // End of list → finalize the scan so collected leads finish to "Done"
        safeSend({ action: 'gmapsNoMoreResults' });
    }

    function feedCardCount() {
        return document.querySelectorAll('div[role="feed"] a.hfpxzc').length;
    }

    function findNextUnvisitedCard() {
        const feed = document.querySelector('div[role="feed"]');
        if (!feed) return null;
        for (const wrap of feed.querySelectorAll('div[role="article"]')) {
            const a   = wrap.querySelector('a.hfpxzc');
            const url = a ? a.href.split('?')[0] : '';
            if (!url || seen.has(url)) continue;
            const cardName = wrap.querySelector('.qBF1Pd')?.textContent.trim() || '';
            return { wrap, a, url, cardName };
        }
        return null;
    }

    async function scrapeOnePlace(item) {
        seen.add(item.url);                       // mark first to avoid re-click loops
        safeSend({ action: 'gmapsCurrentBusiness', name: item.cardName || '' });
        item.a.scrollIntoView({ block: 'center' });
        await sleep(300);
        item.a.click();

        await waitForDetail(placeSlug(item.url));
        await sleep(650);                         // let phone/website buttons render

        const lead = scrapeDetailPanel(item.url, item.cardName);
        if (lead && lead.name) safeSend({ action: 'gmapsBatchLeads', leads: [lead] });

        scrollCount++;
        safeSend({ action: 'gmapsScrollProgress', scrollCount, totalFound: seen.size });
    }

    function placeSlug(u) {
        const m = (u || '').match(/\/maps\/place\/([^/]+)/);
        return m ? decodeURIComponent(m[1]).toLowerCase() : '';
    }

    async function waitForDetail(slug, timeoutMs = 5000) {
        const start = Date.now();
        while (Date.now() - start < timeoutMs && deepRunning) {
            const h1  = document.querySelector('h1.DUwDvf, h1.fontHeadlineLarge');
            const cur = placeSlug(location.href);
            if (h1 && h1.textContent.trim() &&
                (!slug || !cur || cur === slug || cur.includes(slug) || slug.includes(cur))) {
                return true;
            }
            await sleep(250);
        }
        return false;
    }

    function clickBack() {
        const btn = document.querySelector('button[aria-label="Back"]')
                 || document.querySelector('button[jsaction*="back"]')
                 || document.querySelector('.hYBOP button');
        if (btn) btn.click();
        else { try { history.back(); } catch (_) {} }
    }

    // ── Scrape the open place DETAIL panel ───────────────────
    function scrapeDetailPanel(url, fallbackName) {
        const nameEl = document.querySelector('h1.DUwDvf')
                    || document.querySelector('h1.fontHeadlineLarge')
                    || document.querySelector('h1');
        const name = (nameEl?.textContent || fallbackName || '').trim();
        if (!name) return null;

        // Website — the "authority" action link holds the real URL
        let website = '';
        const webEl = document.querySelector('a[data-item-id="authority"]');
        if (webEl) website = (webEl.href || '').trim();

        // Phone — data-item-id="phone:tel:..."; aria-label has the formatted form
        let phone = '';
        const phEl = document.querySelector('button[data-item-id^="phone:tel:"]');
        if (phEl) {
            phone = (phEl.getAttribute('aria-label') || '').replace(/^Phone:\s*/i, '').trim();
            if (!phone) phone = (phEl.getAttribute('data-item-id') || '').replace('phone:tel:', '').trim();
        }

        // Address
        let address = '';
        const adEl = document.querySelector('button[data-item-id="address"]');
        if (adEl) {
            address = (adEl.getAttribute('aria-label') || '').replace(/^Address:\s*/i, '').trim()
                   || adEl.textContent.trim();
        }

        // Category
        const category = (document.querySelector('button[jsaction*="category"]')?.textContent || '').trim();

        // Rating + reviews
        let rating = '', reviews = '';
        const rblock = document.querySelector('div.F7nice');
        if (rblock) {
            rating = (rblock.querySelector('span[aria-hidden="true"]')?.textContent || '').trim();
            const al = rblock.textContent || '';
            const m  = al.match(/([\d,]+)\s*review/i) || al.match(/\(([\d,]+)\)/);
            if (m) reviews = m[1].replace(/,/g, '');
        }

        return {
            source: 'gmaps', name,
            category, address,
            phone, website, email: '',
            rating, reviews,
            link: url, done: false,
            timestamp: new Date().toISOString()
        };
    }

})();
