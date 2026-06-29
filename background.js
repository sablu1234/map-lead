let queue = [];
let minDelaySec = 5;
let maxDelaySec = 10;
let currentTabId = null;
let currentUrl   = null;
let scanTimer    = null;

// ── Google Maps collection state ─────────────────────────────
let gmapsFeedTabId      = null;   // The Maps search-results tab being scrolled
let gmapsDeepQueue      = [];     // { mapsLink, website, name } items waiting for email extraction
let gmapsDeepRunning    = false;  // True while a website email tab is open
let gmapsWebsitePending = null;   // { mapsLink, leadName } when a website tab is open
let gmapsLimitReached   = false;  // True after daily cap hit: finalize once email queue drains
let gmapsMeta = { keyword: '', city: '', state: '', country: '' }; // current search context
let gmapsDeepMode = false;   // true = click each place + scan its detail panel
let gmapsHardReset = false;
let gmapsRequireEmail = false;

function normalizeLeadText(value) {
    return String(value || '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function keywordTerms(keyword) {
    const text = normalizeLeadText(keyword);
    if (!text || ['business', 'businesses', 'lead', 'leads'].includes(text)) return [];

    const aliases = {
        restaurant: ['restaurant', 'restaurants', 'resturent', 'restaurent', 'restraunt', 'food', 'diner', 'bistro', 'cafe', 'cafeteria', 'eatery', 'grill', 'pizzeria'],
        gym: ['gym', 'fitness', 'health club', 'workout', 'training center'],
        hotel: ['hotel', 'motel', 'inn', 'resort', 'lodging'],
        lawyer: ['lawyer', 'attorney', 'law firm', 'legal services'],
        dentist: ['dentist', 'dental', 'orthodontist'],
        doctor: ['doctor', 'clinic', 'medical', 'physician'],
        plumber: ['plumber', 'plumbing'],
        electrician: ['electrician', 'electrical'],
        salon: ['salon', 'beauty salon', 'hair salon', 'barber'],
        pharmacy: ['pharmacy', 'drugstore', 'chemist']
    };

    for (const [canonical, words] of Object.entries(aliases)) {
        if (words.some(word => text.includes(word))) return words;
        if (text.includes(canonical)) return words;
    }

    return text.split(' ').filter(token => token.length > 2);
}

function matchesRequestedCategory(lead) {
    const terms = keywordTerms(gmapsMeta.keyword);
    if (!terms.length) return true;
    const haystack = normalizeLeadText([
        lead.category,
        lead.name,
        lead.address
    ].filter(Boolean).join(' '));
    return terms.some(term => haystack.includes(normalizeLeadText(term)));
}

// ── Sidebar toggle on extension icon click ────────────────────
// Chrome blocks script injection on its own pages (New Tab, chrome://,
// the Web Store, etc.). On those the sidebar can never open, so instead
// of failing silently we guide the user to a normal site.
const RESTRICTED_URL_RX = /^(chrome|edge|brave|opera|vivaldi|about|chrome-extension|chrome-search|chrome-untrusted|devtools|view-source|data):/i;

function isRestrictedUrl(url) {
    if (!url) return true;                                  // New Tab often reports empty URL
    if (RESTRICTED_URL_RX.test(url)) return true;
    return url.startsWith('https://chrome.google.com/webstore') ||
           url.startsWith('https://chromewebstore.google.com');
}

// Flash a red badge + show a top-of-screen popup telling the user to open a
// website first. The popup is our own extension window, so we control its
// position (top-center) and it works even on chrome:// / New Tab pages.
let noticeWindowId = null;

chrome.windows.onRemoved.addListener((winId) => {
    if (winId === noticeWindowId) noticeWindowId = null;
});

function notifyRestricted() {
    chrome.action.setBadgeText({ text: '!' });
    chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
    setTimeout(() => chrome.action.setBadgeText({ text: '' }), 4000);

    // Already showing → just focus it instead of stacking windows
    if (noticeWindowId !== null) {
        chrome.windows.update(noticeWindowId, { focused: true }, () => {
            if (chrome.runtime.lastError) { noticeWindowId = null; openNoticeWindow(); }
        });
        return;
    }
    openNoticeWindow();
}

function openNoticeWindow() {
    const W = 460, H = 96;
    chrome.windows.create({
        url: chrome.runtime.getURL('notice.html'),
        type: 'popup',
        focused: true,
        width: W,
        height: H,
        top: 16,
        left: 400   // notice.js re-centers horizontally once it knows screen width
    }, (win) => {
        if (!chrome.runtime.lastError && win) noticeWindowId = win.id;
    });
}

chrome.action.onClicked.addListener((tab) => {
    if (isRestrictedUrl(tab.url)) { notifyRestricted(); return; }

    chrome.tabs.sendMessage(tab.id, { action: 'toggleSidebar' }, () => {
        if (chrome.runtime.lastError) {
            chrome.scripting.executeScript(
                { target: { tabId: tab.id }, files: ['sidebar.js'] },
                () => {
                    if (chrome.runtime.lastError) {
                        console.warn('eShohoz: sidebar inject failed', chrome.runtime.lastError.message);
                        notifyRestricted();   // injection blocked → tell the user why
                    }
                }
            );
        }
    });
});

// ── Safety timers (one Map, no stacking listeners) ────────────
const safetyTimers = new Map();

chrome.tabs.onRemoved.addListener((tabId) => {
    if (safetyTimers.has(tabId)) {
        clearTimeout(safetyTimers.get(tabId));
        safetyTimers.delete(tabId);
    }
    // If the Maps feed tab was closed, stop collection
    if (tabId === gmapsFeedTabId) {
        gmapsFeedTabId = null;
        chrome.storage.local.set({ scanActive: false, scanMode: null });
    }
});

// ── Single onMessage listener ────────────────────────────────
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {

    // ── LinkedIn Deep Scan ─────────────────────────────────────
    if (request.action === "startDeepScan") {
        queue = [...request.links];
        minDelaySec = request.minDelay || 5;
        maxDelaySec = request.maxDelay || 10;
        chrome.storage.local.set({ scanActive: true, scanMode: 'deep', pagesCount: 0 }, () => {
            processNext();
        });
        sendResponse({ status: "started" });

    // ── LinkedIn Auto Connect ──────────────────────────────────
    } else if (request.action === "startAutoConnect") {
        queue = [...request.links];
        minDelaySec = request.minDelay || 5;
        maxDelaySec = request.maxDelay || 10;
        chrome.storage.local.set({ scanActive: true, scanMode: 'connect', pagesCount: 0 }, () => {
            processNext();
        });
        sendResponse({ status: "started" });

    // ── Stop LinkedIn scan / connect ───────────────────────────
    } else if (request.action === "stopDeepScan") {
        queue = [];
        if (scanTimer) { clearTimeout(scanTimer); scanTimer = null; }
        if (currentTabId) { chrome.tabs.remove(currentTabId).catch(() => {}); currentTabId = null; }
        currentUrl = null;
        chrome.storage.local.set({ scanActive: false }, () => {
            sendResponse({ status: "stopped" });
        });

    // ── Google Maps: Start Lead Collect ────────────────────────
    // Popup passes tabId if currently on Maps, otherwise null
    } else if (request.action === "startGmapsCollect") {
        gmapsHardReset = false;
        gmapsDeepQueue   = [];
        gmapsDeepRunning = false;
        const keyword  = request.keyword  || 'business';
        const city     = request.city || request.location || '';
        const state    = request.state || '';
        const country  = request.country  || '';
        gmapsDeepMode  = !!request.deep;
        gmapsRequireEmail = !!request.requireEmail;
        // Remember the search context so each collected lead can be stamped with it
        gmapsMeta = { keyword, city, state, country };

        chrome.storage.local.set({
            scanActive: true,
            scanMode: 'gmapsCollect',
            gmapsPagesCount: 0,
            gmapsCurrentBusiness: '',
            gmapsStartedAt: Date.now(),
            gmapsRequireEmail
        });

        if (request.tabId) {
            // Already on Maps — just start auto-scan
            gmapsFeedTabId = request.tabId;
            beginFeedScan(request.tabId);
        } else {
            // Open Maps with the search query
            const q   = [keyword, city, state, country].filter(Boolean).join(' ');
            const url = `https://www.google.com/maps/search/${encodeURIComponent(q)}`;
            chrome.tabs.create({ url, active: true }, (tab) => {
                gmapsFeedTabId = tab.id;
                const onUpdated = (tId, info) => {
                    if (tId !== tab.id || info.status !== 'complete') return;
                    chrome.tabs.onUpdated.removeListener(onUpdated);
                    openSidebarOnTab(tab.id);                 // keep sidebar open on the new tab
                    setTimeout(() => beginFeedScan(tab.id), 2500);
                };
                chrome.tabs.onUpdated.addListener(onUpdated);
            });
        }
        sendResponse({ status: "started" });

    // ── Open Maps search in a new tab + auto-open the sidebar ──
    } else if (request.action === "openMapsSearch") {
        chrome.tabs.create({ url: request.url, active: true }, (tab) => {
            const onUpdated = (tId, info) => {
                if (tId !== tab.id || info.status !== 'complete') return;
                chrome.tabs.onUpdated.removeListener(onUpdated);
                setTimeout(() => openSidebarOnTab(tab.id), 800);
            };
            chrome.tabs.onUpdated.addListener(onUpdated);
        });
        sendResponse({ status: "opened" });

    // ── Google Maps: Stop (SOFT) ───────────────────────────────
    // Stop ONLY the scrolling. Keep extracting emails for the already
    // collected leads; finalize automatically once the queue drains.
    } else if (request.action === "stopGmapsScan") {
        if (gmapsFeedTabId) {
            chrome.tabs.sendMessage(gmapsFeedTabId, { action: 'stopGmapsAutoScan' }).catch(() => {});
        }
        gmapsLimitReached = true;           // finalize when the email queue drains
        if (!gmapsDeepRunning) processGmapsEmail();
        sendResponse({ status: "stopping" });

    } else if (request.action === "resetGmapsScan") {
        gmapsHardReset = true;
        gmapsDeepQueue = [];
        gmapsDeepRunning = false;
        gmapsWebsitePending = null;
        gmapsLimitReached = false;
        gmapsRequireEmail = false;
        if (gmapsFeedTabId) {
            chrome.tabs.sendMessage(gmapsFeedTabId, { action: 'stopGmapsAutoScan' }).catch(() => {});
            gmapsFeedTabId = null;
        }
        if (currentTabId) {
            chrome.tabs.remove(currentTabId).catch(() => {});
            currentTabId = null;
        }
        safetyTimers.forEach(timer => clearTimeout(timer));
        safetyTimers.clear();
        chrome.storage.local.set({
            scanActive: false,
            scanMode: null,
            gmapsLimitHit: false,
            gmapsAllDone: false,
            gmapsNoMoreResults: false
        });
        sendResponse({ status: "reset" });

    } else if (request.action === "gmapsNoMoreResults") {
        if (gmapsFeedTabId) {
            chrome.tabs.sendMessage(gmapsFeedTabId, { action: 'stopGmapsAutoScan' }).catch(() => {});
        }
        gmapsLimitReached = true;
        chrome.storage.local.set({ gmapsNoMoreResults: true });
        if (!gmapsDeepRunning) processGmapsEmail();
        sendResponse({ status: "finished" });

    // ── Check if Connect tab should fire ──────────────────────
    } else if (request.action === "checkConnectMode") {
        chrome.storage.local.get(['scanActive', 'scanMode'], (result) => {
            const proceed = !!(
                result.scanActive &&
                result.scanMode === 'connect' &&
                sender.tab &&
                sender.tab.id === currentTabId
            );
            sendResponse({ proceed });
        });

    // ── Check if this is a gmaps deep-scan tab ─────────────────
    // Tab-ID check removed: content script now self-detects place pages
    // via isPlacePage() so any place tab opened during an active scan is valid
    } else if (request.action === "checkGmapsMode") {
        chrome.storage.local.get(['scanActive', 'scanMode'], (result) => {
            const isGmaps = result.scanMode === 'gmapsCollect' || result.scanMode === 'gmapsDeep';
            const proceed = !!(result.scanActive && isGmaps);
            sendResponse({ proceed });
        });

    // ── Google Maps: Scroll progress update from feed tab ─────
    } else if (request.action === "gmapsScrollProgress") {
        chrome.storage.local.set({
            gmapsScrollCount: request.scrollCount || 0,
            gmapsTotalFound:  request.totalFound  || 0
        });
        sendResponse({ ok: true });

    // ── Google Maps: Receive batch of leads scraped from feed cards
    // Phone + website already extracted by content script.
    // • Leads WITH a website  → queue for email extraction (background tab)
    // • Leads WITHOUT website → mark done immediately (we have all we'll get)
    } else if (request.action === "gmapsCurrentBusiness") {
        chrome.storage.local.set({ gmapsCurrentBusiness: request.name || '' });
        sendResponse({ ok: true });

    } else if (request.action === "gmapsBatchLeads") {
        const incoming = request.leads || [];
        chrome.storage.local.get(['gmapsLeads', 'gmapsCap', 'gmapsDuplicateCount'], (result) => {
            const existing = result.gmapsLeads || [];
            let duplicateCount = result.gmapsDuplicateCount || 0;
            // gmapsCap: positive number = max total leads allowed; 0/undefined = no cap
            const cap = (result.gmapsCap && result.gmapsCap > 0) ? result.gmapsCap : Infinity;
            let hitLimit = false;

            for (const l of incoming) {
                chrome.storage.local.set({ gmapsCurrentBusiness: l.name || '' });
                if (existing.length >= cap) { hitLimit = true; break; }
                if (existing.find(e => e.link === l.link)) { duplicateCount++; continue; }
                if (!matchesRequestedCategory(l)) continue;
                if (gmapsRequireEmail && !l.email) {
                    if (l.website) gmapsDeepQueue.push({ mapsLink: l.link, website: l.website, name: l.name, lead: l });
                    continue;
                }
                if (!l.website) l.done = true;  // no website → nothing more to fetch
                // Stamp the search context (hidden in the extension UI, shown in admin)
                l.niche   = gmapsMeta.keyword;
                l.city    = gmapsMeta.city || gmapsMeta.location || '';
                l.state   = gmapsMeta.state || '';
                l.country = gmapsMeta.country;
                existing.push(l);
                // Queue website email extraction if website present
                if (l.website) {
                    gmapsDeepQueue.push({ mapsLink: l.link, website: l.website, name: l.name });
                }
                if (existing.length >= cap) { hitLimit = true; break; }
            }

            chrome.storage.local.set({ gmapsLeads: existing, gmapsDuplicateCount: duplicateCount });

            if (hitLimit) {
                // Daily quota reached → stop ONLY the feed scrolling.
                // Keep the email-extraction pipeline alive so the already
                // collected "Pending" leads finish to "Done".
                if (gmapsFeedTabId) {
                    chrome.tabs.sendMessage(gmapsFeedTabId, { action: 'stopGmapsAutoScan' }).catch(() => {});
                }
                gmapsLimitReached = true;   // finalize once the email queue drains
                chrome.storage.local.set({ gmapsLimitHit: true });
            }

            // Keep extracting emails for collected leads (normal AND limit cases)
            if (!gmapsDeepRunning) processGmapsEmail();
        });
        sendResponse({ status: "received" });

    // ── LinkedIn: Profile data received ───────────────────────
    } else if (request.action === "profileDataFound") {
        const incoming = request.data;
        chrome.storage.local.get(['leads', 'pagesCount'], (result) => {
            const leads      = result.leads || [];
            const pagesCount = (result.pagesCount || 0) + 1;
            const index = leads.findIndex(l => {
                const a = (l.link || '').replace(/\/$/, '').toLowerCase();
                const b = (incoming.link || '').replace(/\/$/, '').toLowerCase();
                return a === b || b.startsWith(a) || a.startsWith(b);
            });
            if (index !== -1) {
                if (incoming.email    && incoming.email    !== 'Not Found') leads[index].email    = incoming.email;
                if (incoming.phone    && incoming.phone    !== 'Not Found') leads[index].phone    = incoming.phone;
                if (incoming.website  && incoming.website  !== 'Not Found') leads[index].website  = incoming.website;
                if (incoming.title    && incoming.title    !== 'Not Found') leads[index].title    = incoming.title;
                if (incoming.location && incoming.location !== 'Not Found') leads[index].location = incoming.location;
                leads[index].done = true;
                chrome.storage.local.set({ leads, pagesCount });
            }
        });
        if (sender.tab?.id) {
            const tabId = sender.tab.id;
            setTimeout(() => {
                chrome.tabs.remove(tabId).catch(() => {});
                if (currentTabId === tabId) currentTabId = null;
                processNext();
            }, 500);
        }
        sendResponse({ status: "received" });

    // ── Google Maps: Detail data received (from feed tab in-place scan) ─
    } else if (request.action === "gmapsDetailFound") {
        const incoming    = request.data;
        const matchUrl    = currentUrl;
        currentUrl        = null;
        const senderTabId = sender.tab?.id || null;

        // Clear the in-place safety timer
        if (safetyTimers.has('inPlace')) {
            clearTimeout(safetyTimers.get('inPlace'));
            safetyTimers.delete('inPlace');
        }
        // Also clear any legacy tab-based timer (website tabs still use tab IDs)
        if (senderTabId && safetyTimers.has(senderTabId)) {
            clearTimeout(safetyTimers.get(senderTabId));
            safetyTimers.delete(senderTabId);
        }

        chrome.storage.local.get(['gmapsLeads', 'gmapsPagesCount'], (result) => {
            const leads      = result.gmapsLeads      || [];
            const pagesCount = (result.gmapsPagesCount || 0) + 1;

            let index = matchUrl ? leads.findIndex(l => l.link === matchUrl) : -1;
            if (index === -1 && incoming.name) {
                const norm = s => (s || '').toLowerCase().trim();
                index = leads.findIndex(l => norm(l.name) === norm(incoming.name));
            }

            const needWebsiteEmail = !incoming.email && !!incoming.website;

            if (index !== -1) {
                if (incoming.phone)   leads[index].phone   = incoming.phone   || leads[index].phone;
                if (incoming.website) leads[index].website = incoming.website || leads[index].website;
                if (incoming.address  && !leads[index].address)  leads[index].address  = incoming.address;
                if (incoming.category && !leads[index].category) leads[index].category = incoming.category;
                if (!needWebsiteEmail) {
                    if (incoming.email) leads[index].email = incoming.email;
                    leads[index].done = true;
                }
                chrome.storage.local.set({ gmapsLeads: leads, gmapsPagesCount: pagesCount });
            }

            // ── Is the sender the feed tab (in-place) or a separate tab?
            const isFeedTab   = senderTabId === gmapsFeedTabId;
            const shouldClose = senderTabId && !isFeedTab;   // only close non-feed tabs

            function continueQueue() {
                if (needWebsiteEmail && incoming.website) {
                    gmapsWebsitePending = {
                        mapsLink : matchUrl  || '',
                        leadName : incoming.name || ''
                    };
                    openWebsiteForEmail(incoming.website);
                } else {
                    gmapsDeepRunning = false;
                    processGmapsEmail();
                }
            }

            if (shouldClose) {
                setTimeout(() => {
                    chrome.tabs.remove(senderTabId).catch(() => {});
                    if (currentTabId === senderTabId) currentTabId = null;
                    continueQueue();
                }, 400);
            } else {
                // In-place scan — feed tab stays open, just continue
                continueQueue();
            }
        });

        sendResponse({ status: "received" });

    // ── Google Maps: Skip a place (anchor not in current DOM) ────
    } else if (request.action === "gmapsDeepSkip") {
        if (safetyTimers.has('inPlace')) {
            clearTimeout(safetyTimers.get('inPlace'));
            safetyTimers.delete('inPlace');
        }
        currentUrl       = null;
        gmapsDeepRunning = false;
        processGmapsEmail();
        sendResponse({ ok: true });

    // ── LinkedIn: Connect result ───────────────────────────────
    } else if (request.action === "connectResult") {
        const incoming = request;
        chrome.storage.local.get(['leads', 'pagesCount'], (result) => {
            const leads      = result.leads || [];
            const pagesCount = (result.pagesCount || 0) + 1;
            const index = leads.findIndex(l => {
                const a = (l.link || '').replace(/\/$/, '').toLowerCase();
                const b = (incoming.link || '').replace(/\/$/, '').toLowerCase();
                return a === b || b.startsWith(a) || a.startsWith(b);
            });
            if (index !== -1) {
                leads[index].connected = incoming.status === 'sent'    ? '✅ Sent'    :
                                         incoming.status === 'already'  ? '🔗 Already' : '❌ No Button';
                chrome.storage.local.set({ leads, pagesCount });
            }
        });
        if (sender.tab?.id) {
            const tabId = sender.tab.id;
            setTimeout(() => {
                chrome.tabs.remove(tabId).catch(() => {});
                if (currentTabId === tabId) currentTabId = null;
                processNext();
            }, 1500);
        }
        sendResponse({ status: "received" });
    }

    return true;
});

// ─────────────────────────────────────────────────────────────
// Inject the eShohoz sidebar into a tab (keeps it open on new tabs)
// ─────────────────────────────────────────────────────────────
function openSidebarOnTab(tabId) {
    chrome.scripting.executeScript(
        { target: { tabId }, files: ['sidebar.js'] },
        () => { if (chrome.runtime.lastError) { /* tab not injectable */ } }
    );
}

// ─────────────────────────────────────────────────────────────
// Tell a Maps tab's content script to start auto-scrolling
// ─────────────────────────────────────────────────────────────
function beginFeedScan(tabId) {
    const startAction = gmapsDeepMode ? 'startGmapsDeepScan' : 'startGmapsAutoScan';
    chrome.tabs.sendMessage(tabId, { action: startAction }, (resp) => {
        if (chrome.runtime.lastError) {
            // Content script not loaded yet — inject it first
            chrome.scripting.executeScript(
                { target: { tabId }, files: ['googleMapsContent.js'] },
                () => {
                    if (chrome.runtime.lastError) return;
                    setTimeout(() => {
                        chrome.tabs.sendMessage(tabId, { action: startAction }).catch(() => {});
                    }, 600);
                }
            );
        }
    });
}

// ─────────────────────────────────────────────────────────────
// processGmapsEmail — opens ONE business website at a time in a
// background tab to extract the email address.
// Content script now supplies phone+website directly from the feed,
// so no Maps place-page navigation is needed any more.
// ─────────────────────────────────────────────────────────────
function processGmapsEmail() {
    if (gmapsHardReset) return;
    if (gmapsDeepRunning) return;

    if (gmapsDeepQueue.length === 0) {
        // Queue drained. If we stopped because the daily limit was hit,
        // every collected lead is now extracted → finalize the scan.
        if (gmapsLimitReached) {
            gmapsLimitReached = false;
            gmapsFeedTabId    = null;
            chrome.storage.local.set({ scanActive: false, scanMode: null, gmapsAllDone: true });
        }
        return;
    }

    chrome.storage.local.get(['scanActive', 'scanMode'], (r) => {
        const isGmaps = r.scanMode === 'gmapsCollect' || r.scanMode === 'gmapsDeep';
        if (gmapsHardReset || !r.scanActive || !isGmaps) { gmapsDeepRunning = false; return; }

        gmapsDeepRunning = true;
        const { mapsLink, website, name, lead } = gmapsDeepQueue.shift();

        gmapsWebsitePending = { mapsLink, leadName: name, lead };
        openWebsiteForEmail(website);
    });
}

// ─────────────────────────────────────────────────────────────
// Step 2: Open the business WEBSITE to recover EMAIL + PHONE that
// the Maps card didn't expose. Flow (one background tab, reused):
//   1. Open homepage → extract email + phone
//   2. If email still missing AND a contact/about link exists →
//      navigate the SAME tab to it and extract again
//   3. Save whatever we found, close tab, continue the queue
// ─────────────────────────────────────────────────────────────
function openWebsiteForEmail(websiteUrl) {
    crawlSiteForContact(websiteUrl, gmapsWebsitePending, true);
}

function crawlSiteForContact(websiteUrl, ref, allowFollow) {
    const best = { email: '', phone: '' };
    let tabId    = null;
    let finished = false;

    // Validate URL up front
    try {
        const u = new URL(websiteUrl);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('bad proto');
    } catch (_) {
        if (!gmapsHardReset) finishLead(ref, best);
        gmapsWebsitePending = null;
        gmapsDeepRunning    = false;
        if (!gmapsHardReset) processGmapsEmail();
        return;
    }

    function done() {
        if (finished) return;
        finished = true;
        if (tabId != null) {
            if (safetyTimers.has(tabId)) { clearTimeout(safetyTimers.get(tabId)); safetyTimers.delete(tabId); }
            chrome.tabs.remove(tabId).catch(() => {});
            if (currentTabId === tabId) currentTabId = null;
        }
        if (gmapsHardReset) {
            gmapsWebsitePending = null;
            gmapsDeepRunning = false;
            return;
        }
        finishLead(ref, best);
        gmapsWebsitePending = null;
        gmapsDeepRunning    = false;
        processGmapsEmail();
    }

    // Inject the extractor after giving JS-rendered sites 2 s to render
    function extractFrom(cb) {
        setTimeout(() => {
            if (finished) return;
            chrome.scripting.executeScript(
                { target: { tabId }, func: extractContactFromWebsite },
                (results) => {
                    const r = (chrome.runtime.lastError || !results) ? {} : (results[0]?.result || {});
                    if (r.email && !best.email) best.email = r.email;
                    if (r.phone && !best.phone) best.phone = r.phone;
                    cb(r);
                }
            );
        }, 2000);
    }

    // Wait for one full page load on `tabId`, then fire cb once
    function waitLoad(cb) {
        const onU = (tId, info) => {
            if (tId !== tabId || info.status !== 'complete') return;
            chrome.tabs.onUpdated.removeListener(onU);
            cb();
        };
        chrome.tabs.onUpdated.addListener(onU);
    }

    chrome.tabs.create({ url: websiteUrl, active: false }, (tab) => {
        tabId        = tab.id;
        currentTabId = tabId;

        // Safety: total budget for this site (homepage + contact page)
        const safetyId = setTimeout(done, 30000);
        safetyTimers.set(tabId, safetyId);

        const norm = (s) => (s || '').split('#')[0].replace(/\/+$/, '');

        waitLoad(() => {
            extractFrom((r) => {
                // Finish if we have the email, can't follow, no contact link,
                // or the contact link is just the homepage again.
                if (best.email || !allowFollow || !r.contactUrl ||
                    norm(r.contactUrl) === norm(websiteUrl)) { done(); return; }
                // Otherwise follow the contact/about page in the same tab
                waitLoad(() => extractFrom(() => done()));
                chrome.tabs.update(tabId, { url: r.contactUrl }).catch(done);
            });
        });
    });
}

// Save recovered email/phone onto the lead (never overwrite existing values)
function finishLead(ref, best) {
    chrome.storage.local.get(['gmapsLeads'], (r) => {
        const leads = r.gmapsLeads || [];
        let idx = findLeadByRef(leads, ref);
        if (idx === -1) {
            if (!gmapsRequireEmail || !best.email || !ref?.lead) return;
            const lead = Object.assign({}, ref.lead, {
                email: best.email,
                phone: best.phone || ref.lead.phone || '',
                done: true,
                niche: gmapsMeta.keyword,
                city: gmapsMeta.city || '',
                state: gmapsMeta.state || '',
                country: gmapsMeta.country || ''
            });
            leads.push(lead);
            chrome.storage.local.set({ gmapsLeads: leads });
            return;
        }
        if (gmapsRequireEmail && !best.email && !leads[idx].email) {
            leads.splice(idx, 1);
            chrome.storage.local.set({ gmapsLeads: leads });
            return;
        }
        if (best.email && !leads[idx].email) leads[idx].email = best.email;
        if (best.phone && !leads[idx].phone) leads[idx].phone = best.phone;
        leads[idx].done = true;
        chrome.storage.local.set({ gmapsLeads: leads });
        console.log(`✅ Website → ${leads[idx].name} | email:${best.email || '—'} phone:${best.phone || '—'}`);
    });
}

// Find lead index by mapsLink URL first, then by name
function findLeadByRef(leads, ref) {
    if (!ref) return -1;
    if (ref.mapsLink) {
        const i = leads.findIndex(l => l.link === ref.mapsLink);
        if (i !== -1) return i;
    }
    if (ref.leadName) {
        const norm = s => (s || '').toLowerCase().trim();
        return leads.findIndex(l => norm(l.name) === norm(ref.leadName));
    }
    return -1;
}

// ─── Injected into the business website tab ──────────────────────
// Returns { email, phone, contactUrl }. Must be a standalone function
// (no closures from outer scope — it runs in the page).
function extractContactFromWebsite() {
    const BAD = ['noreply','no-reply','example','sentry','schema.org',
                 'wixpress','cloudflare','google.com','googleapis',
                 'jpg','jpeg','png','gif','svg','webp','@2x','amazonaws'];

    const cleanEmail = (raw) => {
        const e = (raw || '').trim().toLowerCase();
        if (!e.includes('@') || e.startsWith('test@')) return '';
        if (BAD.some(b => e.includes(b))) return '';
        return e;
    };

    // ── EMAIL ────────────────────────────────────────────────
    let email = '';
    // 1. mailto: links (most reliable)
    for (const a of document.querySelectorAll('a[href^="mailto:"]')) {
        const e = cleanEmail(a.href.replace(/^mailto:/i, '').split('?')[0]);
        if (e) { email = e; break; }
    }
    // 2. <meta> email tags
    if (!email) {
        const m = document.querySelector('meta[name="email"], meta[property="email"]');
        if (m) email = cleanEmail(m.getAttribute('content'));
    }
    // 3. regex over visible text
    if (!email) {
        const rx   = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
        const hits = (document.body?.innerText || '').match(rx) || [];
        for (const h of hits) { const e = cleanEmail(h); if (e) { email = e; break; } }
    }

    // ── PHONE ────────────────────────────────────────────────
    let phone = '';
    // 1. tel: links (most reliable)
    for (const a of document.querySelectorAll('a[href^="tel:"]')) {
        const raw    = decodeURIComponent(a.href.replace(/^tel:/i, '')).trim();
        const digits = raw.replace(/[^\d]/g, '');
        if (digits.length >= 7 && digits.length <= 15) { phone = raw; break; }
    }
    // 2. regex fallback over visible text
    if (!phone) {
        const rx   = /(\+?\d[\d\s().\-]{7,}\d)/g;
        const hits = (document.body?.innerText || '').match(rx) || [];
        for (const h of hits) {
            const digits = h.replace(/[^\d]/g, '');
            if (digits.length >= 9 && digits.length <= 15) { phone = h.trim(); break; }
        }
    }

    // ── CONTACT / ABOUT PAGE (same-origin) for a follow-up pass ──
    let contactUrl = '';
    const wordRx = /(contact|get-in-touch|get_in_touch|reach-us|reach_us|about)/i;
    for (const a of document.querySelectorAll('a[href]')) {
        const href = a.href || '';
        if (!href || /^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
        const txt = (a.textContent || '').toLowerCase();
        if (wordRx.test(href) || /contact|get in touch|reach us/.test(txt)) {
            try {
                if (new URL(href).origin === location.origin) { contactUrl = href.split('#')[0]; break; }
            } catch (_) {}
        }
    }

    return { email, phone, contactUrl };
}

// ─────────────────────────────────────────────────────────────
// LinkedIn scan queue processor (unchanged logic)
// ─────────────────────────────────────────────────────────────
function processNext() {
    chrome.storage.local.get(['scanActive', 'scanMode'], (result) => {
        if (!result.scanActive || queue.length === 0) {
            chrome.storage.local.set({ scanActive: false, scanMode: null });
            return;
        }

        const mode   = result.scanMode || 'deep';
        const nextUrl = queue.shift();
        const minMs  = minDelaySec * 1000;
        const maxMs  = maxDelaySec * 1000;
        const delay  = Math.floor(Math.random() * (maxMs - minMs + 1) + minMs);

        scanTimer = setTimeout(() => {
            scanTimer = null;
            chrome.storage.local.get(['scanActive'], (r) => {
                if (!r.scanActive) return;

                const tabUrl = mode === 'connect'
                    ? nextUrl
                    : nextUrl + '/overlay/contact-info/';

                chrome.tabs.create({ url: tabUrl, active: false }, (tab) => {
                    currentTabId = tab.id;

                    const safetyId = setTimeout(() => {
                        safetyTimers.delete(tab.id);
                        if (currentTabId === tab.id) {
                            chrome.tabs.remove(tab.id).catch(() => {});
                            currentTabId = null;
                            processNext();
                        }
                    }, 25000);

                    safetyTimers.set(tab.id, safetyId);
                });
            });
        }, delay);
    });
}
