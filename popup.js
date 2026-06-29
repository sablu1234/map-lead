document.addEventListener('DOMContentLoaded', () => {

    // ════════════════════════════════════════════════════════════
    // CUSTOM COUNTRY DROPDOWN
    // ════════════════════════════════════════════════════════════
    const ALL_COUNTRIES = [
        'Afghanistan','Albania','Algeria','Argentina','Armenia','Australia','Austria',
        'Azerbaijan','Bahrain','Bangladesh','Belarus','Belgium','Bolivia','Bosnia',
        'Brazil','Bulgaria','Cambodia','Cameroon','Canada','Chile','China','Colombia',
        'Croatia','Cuba','Cyprus','Czech Republic','Denmark','Dominican Republic',
        'Ecuador','Egypt','Estonia','Ethiopia','Finland','France','Georgia','Germany',
        'Ghana','Greece','Guatemala','Honduras','Hong Kong','Hungary','India',
        'Indonesia','Iran','Iraq','Ireland','Israel','Italy','Jamaica','Japan',
        'Jordan','Kazakhstan','Kenya','Kuwait','Latvia','Lebanon','Libya','Lithuania',
        'Luxembourg','Malaysia','Maldives','Mexico','Morocco','Myanmar','Nepal',
        'Netherlands','New Zealand','Nigeria','Norway','Oman','Pakistan','Panama',
        'Paraguay','Peru','Philippines','Poland','Portugal','Qatar','Romania',
        'Russia','Rwanda','Saudi Arabia','Senegal','Serbia','Singapore','Slovakia',
        'Slovenia','Somalia','South Africa','South Korea','Spain','Sri Lanka',
        'Sudan','Sweden','Switzerland','Syria','Taiwan','Tanzania','Thailand',
        'Tunisia','Turkey','UAE','Uganda','Ukraine','United Kingdom','United States',
        'Uruguay','Uzbekistan','Venezuela','Vietnam','Yemen','Zambia','Zimbabwe'
    ];

    const countryTrigger = document.getElementById('countryTrigger');
    const countryPanel   = document.getElementById('countryPanel');
    const countrySearch  = document.getElementById('countrySearch');
    const countryList    = document.getElementById('countryList');
    const countryHidden  = document.getElementById('gmapsCountry');

    // "Any Country" = no country filter in the search query
    const COUNTRY_ANY   = 'Any Country';
    const ALL_COUNTRIES_FULL = [COUNTRY_ANY,
        'Afghanistan','Albania','Algeria','Argentina','Armenia','Australia','Austria',
        'Azerbaijan','Bahrain','Bangladesh','Belarus','Belgium','Bolivia','Bosnia',
        'Brazil','Bulgaria','Cambodia','Cameroon','Canada','Chile','China','Colombia',
        'Croatia','Cuba','Cyprus','Czech Republic','Denmark','Dominican Republic',
        'Ecuador','Egypt','Estonia','Ethiopia','Finland','France','Georgia','Germany',
        'Ghana','Greece','Guatemala','Honduras','Hong Kong','Hungary','India',
        'Indonesia','Iran','Iraq','Ireland','Israel','Italy','Jamaica','Japan',
        'Jordan','Kazakhstan','Kenya','Kuwait','Latvia','Lebanon','Libya','Lithuania',
        'Luxembourg','Malaysia','Maldives','Mexico','Morocco','Myanmar','Nepal',
        'Netherlands','New Zealand','Nigeria','Norway','Oman','Pakistan','Panama',
        'Paraguay','Peru','Philippines','Poland','Portugal','Qatar','Romania',
        'Russia','Rwanda','Saudi Arabia','Senegal','Serbia','Singapore','Slovakia',
        'Slovenia','Somalia','South Africa','South Korea','Spain','Sri Lanka',
        'Sudan','Sweden','Switzerland','Syria','Taiwan','Tanzania','Thailand',
        'Tunisia','Turkey','UAE','Uganda','Ukraine','United Kingdom','United States',
        'Uruguay','Uzbekistan','Venezuela','Vietnam','Yemen','Zambia','Zimbabwe'
    ];

    function buildCountryOptions(filter = '') {
        countryList.innerHTML = '';
        const q   = filter.toLowerCase();
        const cur = countryHidden.value || COUNTRY_ANY;

        ALL_COUNTRIES_FULL.forEach(c => {
            if (q && !c.toLowerCase().includes(q)) return;

            const div = document.createElement('div');
            div.className = 'cs-option' + (c === cur ? ' active' : '');

            // "Any Country" gets a special teal style
            if (c === COUNTRY_ANY) {
                div.style.cssText = 'color:#34d399;font-weight:700;border-bottom:1px solid rgba(255,255,255,0.07);';
            }
            div.textContent = c;

            div.addEventListener('mousedown', (e) => {
                e.preventDefault();
                // When "Any Country" selected, store empty string so no country appended to query
                countryHidden.value       = c === COUNTRY_ANY ? '' : c;
                countryTrigger.textContent = c;
                closeCountryPanel();
                countryList.querySelectorAll('.cs-option').forEach(o => o.classList.remove('active'));
                div.classList.add('active');
                saveGmapsSearch();
            });
            countryList.appendChild(div);
        });

        if (!countryList.children.length) {
            const div = document.createElement('div');
            div.className = 'cs-option';
            div.style.opacity = '0.4';
            div.textContent = 'No results';
            countryList.appendChild(div);
        }
    }

    function openCountryPanel() {
        const rect      = countryTrigger.getBoundingClientRect();
        const panelW    = Math.max(rect.width, 200);           // at least 200px wide
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        const panelMaxH  = 220;                                // search box ~40px + list ~180px

        // Decide: open downward or upward
        let topPos;
        if (spaceBelow >= panelMaxH || spaceBelow >= spaceAbove) {
            topPos = rect.bottom + 4;
        } else {
            // Not enough room below — open upward
            topPos = rect.top - panelMaxH - 4;
        }

        // Clamp so panel never goes off-screen
        topPos = Math.max(4, Math.min(topPos, window.innerHeight - panelMaxH - 4));

        // Align left with the trigger; if it would overflow right, shift left
        let leftPos = rect.left;
        if (leftPos + panelW > window.innerWidth - 4) {
            leftPos = window.innerWidth - panelW - 4;
        }

        countryPanel.style.top   = topPos  + 'px';
        countryPanel.style.left  = leftPos + 'px';
        countryPanel.style.width = panelW  + 'px';

        countryPanel.classList.add('open');
        countryTrigger.classList.add('open');
        countrySearch.value = '';
        buildCountryOptions();
        setTimeout(() => countrySearch.focus(), 10);

        // Scroll active option into view
        setTimeout(() => {
            const active = countryList.querySelector('.active');
            if (active) active.scrollIntoView({ block: 'nearest' });
        }, 40);
    }

    function closeCountryPanel() {
        countryPanel.classList.remove('open');
        countryTrigger.classList.remove('open');
    }

    countryTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        countryPanel.classList.contains('open') ? closeCountryPanel() : openCountryPanel();
    });

    countrySearch.addEventListener('input',  () => buildCountryOptions(countrySearch.value));
    countrySearch.addEventListener('click',  e  => e.stopPropagation());
    countrySearch.addEventListener('mousedown', e => e.stopPropagation());

    document.addEventListener('click', (e) => {
        // Close if click is outside both the trigger wrapper AND the panel
        const dropdown = document.getElementById('countryDropdown');
        const inTrigger = dropdown?.contains(e.target);
        const inPanel   = countryPanel?.contains(e.target);
        if (!inTrigger && !inPanel) closeCountryPanel();
    });

    // Init default display
    countryTrigger.textContent = 'Bangladesh';
    countryHidden.value = 'Bangladesh';

    // ── Element refs ──────────────────────────────────────────
    const startBtn       = document.getElementById('startBtn');
    const deepScanBtn    = document.getElementById('deepScanBtn');
    const stopScanBtn    = document.getElementById('stopScanBtn');       // Leads tab stop
    const scanConnectBtn = document.getElementById('scanConnectBtn');    // Scan button in Connect tab
    const connectBtn     = document.getElementById('connectBtn');
    const stopConnectBtn = document.getElementById('stopConnectBtn');    // Connect tab stop
    const exportBtn         = document.getElementById('exportBtn');
    const clearBtn          = document.getElementById('clearBtn');
    const exportConnectBtn  = document.getElementById('exportConnectBtn');
    const clearConnectBtn   = document.getElementById('clearConnectBtn');
    const exportScope       = document.getElementById('exportScope');
    const exportConnectScope= document.getElementById('exportConnectScope');
    const leadsFilter       = document.getElementById('leadsFilter');
    const connectFilter     = document.getElementById('connectFilter');
    const leadsCount     = document.getElementById('leadsCount');
    const pagesCountEl   = document.getElementById('pagesCount');
    const leadsList      = document.getElementById('leadsList');
    const connectList    = document.getElementById('connectList');
    const statusLeads    = document.getElementById('statusLeads');
    const statusConnect  = document.getElementById('statusConnect');
    const minDelayInput        = document.getElementById('minDelay');
    const maxDelayInput        = document.getElementById('maxDelay');
    const minDelayConnectInput = document.getElementById('minDelayConnect');
    const maxDelayConnectInput = document.getElementById('maxDelayConnect');
    const sentCount      = document.getElementById('sentCount');
    const alreadyCount   = document.getElementById('alreadyCount');
    const failedCount    = document.getElementById('failedCount');
    const selectedLeadKeys = new Set();
    let visibleLinkedInLeadKeys = [];
    let visibleConnectLeadKeys = [];
    let visibleGmapsLeadKeys = [];

    // ── Main Tab switching ────────────────────────────────────
    const mainTabLinkedIn  = document.getElementById('mainTabLinkedIn');
    const mainTabGoogle    = document.getElementById('mainTabGoogle');
    const sectionLinkedIn  = document.getElementById('sectionLinkedIn');
    const sectionGoogle    = document.getElementById('sectionGoogle');

    mainTabLinkedIn.addEventListener('click', () => {
        mainTabLinkedIn.classList.add('active');
        mainTabGoogle.classList.remove('active');
        sectionLinkedIn.classList.add('active');
        sectionGoogle.classList.remove('active');
        chrome.storage.local.set({ activeMainTab: 'linkedin' });
    });

    mainTabGoogle.addEventListener('click', () => {
        mainTabGoogle.classList.add('active');
        mainTabLinkedIn.classList.remove('active');
        sectionGoogle.classList.add('active');
        sectionLinkedIn.classList.remove('active');
        chrome.storage.local.set({ activeMainTab: 'google' });
    });

    // ── Sub Tab switching (inside LinkedIn) ───────────────────
    const subTabLeads   = document.getElementById('subTabLeads');
    const subTabConnect = document.getElementById('subTabConnect');
    const subLeads      = document.getElementById('subLeads');
    const subConnect    = document.getElementById('subConnect');

    subTabLeads.addEventListener('click', () => {
        subTabLeads.classList.add('active');
        subTabConnect.classList.remove('active');
        subLeads.classList.add('active');
        subConnect.classList.remove('active');
        updateLeadsUI();
    });

    subTabConnect.addEventListener('click', () => {
        subTabConnect.classList.add('active');
        subTabLeads.classList.remove('active');
        subConnect.classList.add('active');
        subLeads.classList.remove('active');
        updateConnectUI();
    });

    // ── Close sidebar button ──────────────────────────────────
    const closeSidebarBtn = document.getElementById('closeSidebar');
    if (closeSidebarBtn) {
        closeSidebarBtn.addEventListener('click', () => {
            // Send message to parent page to hide the sidebar
            window.parent.postMessage({ action: 'eshohozClose' }, '*');
        });
    }

    // ── Init ──────────────────────────────────────────────────
    if (leadsFilter) leadsFilter.addEventListener('input', updateLeadsUI);
    if (connectFilter) connectFilter.addEventListener('input', updateConnectUI);
    updateLeadsUI();
    updateConnectUI();

    // Restore running scan state across popup open/close
    chrome.storage.local.get(['scanActive', 'scanMode'], (result) => {
        if (!result.scanActive) return;
        if (result.scanMode === 'connect') {
            subTabConnect.classList.add('active');
            subTabLeads.classList.remove('active');
            subConnect.classList.add('active');
            subLeads.classList.remove('active');
            scanConnectBtn.style.display = 'none';
            connectBtn.style.display     = 'none';
            stopConnectBtn.style.display = 'block';
            setStatus(statusConnect, 'Auto Connect is running…', true);
        } else if (result.scanMode === 'gmapsCollect' || result.scanMode === 'gmapsDeep') {
            // Switch to Google > Maps tab
            mainTabGoogle.classList.add('active');
            mainTabLinkedIn.classList.remove('active');
            sectionGoogle.classList.add('active');
            sectionLinkedIn.classList.remove('active');
            if (gmapsOpenSearch)  gmapsOpenSearch.style.display  = 'none';
            if (gmapsCollectBtn)  gmapsCollectBtn.style.display  = 'none';
            if (gmapsStopBtn)     gmapsStopBtn.style.display     = 'block';
            setStatus(statusGmaps, 'Collection is running…', true);
            startGmapsLiveUpdate();
        } else {
            startBtn.style.display    = 'none';
            deepScanBtn.style.display = 'none';
            stopScanBtn.style.display = 'block';
            setStatus(statusLeads, 'Deep Scan is running…', true);
        }
    });

    // ── Scan Current Page ─────────────────────────────────────
    startBtn.addEventListener('click', async () => {
        startBtn.disabled   = true;
        startBtn.innerHTML  = 'Scanning…';
        setStatus(statusLeads, 'Injecting scanner…', true);

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            if (!tab?.url?.includes('linkedin.com')) {
                alert('Please open a LinkedIn search results page first.');
                startBtn.disabled  = false;
                startBtn.innerHTML = 'Scan Page';
                return;
            }

            // Daily limit: how many leads may we still keep today?
            const cap = await resolveCollectCap();
            if (cap === null) {                       // blocked (login / limit done)
                startBtn.disabled  = false;
                startBtn.innerHTML = 'Scan Page';
                setStatus(statusLeads, '', false);
                return;
            }

            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: scrapeLinkedInPage
            });

            const leads = results[0]?.result || [];
            saveLeads(leads, cap);
            setStatus(statusLeads, `Found ${leads.length} leads on this page!`, false);

        } catch (err) {
            console.error(err);
            setStatus(statusLeads, 'Error: ' + err.message, false);
        }

        startBtn.disabled  = false;
        startBtn.innerHTML = 'Scan Page';
    });

    // ── Deep Scan ─────────────────────────────────────────────
    deepScanBtn.addEventListener('click', () => {
        chrome.storage.local.get(['leads'], (result) => {
            const leads = result.leads || [];
            if (!leads.length) {
                alert('Please scan a search results page first to collect profile links.');
                return;
            }

            // FIX: only scan profiles not yet deep-scanned
            const links = leads.filter(l => !l.done).map(l => l.link);
            if (!links.length) {
                alert('All profiles have already been deep-scanned! ✅');
                return;
            }

            const minDelay = parseInt(minDelayInput.value) || 5;
            const maxDelay = parseInt(maxDelayInput.value) || 10;

            chrome.runtime.sendMessage({ action: "startDeepScan", links, minDelay, maxDelay }, () => {
                startBtn.style.display    = 'none';   // hide Scan Page too
                deepScanBtn.style.display = 'none';
                stopScanBtn.style.display = 'block';
                setStatus(statusLeads, `Scanning ${links.length} profiles (${minDelay}–${maxDelay}s delay)…`, true);
            });
        });
    });

    // ── Stop Deep Scan ────────────────────────────────────────
    stopScanBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: "stopDeepScan" }, () => {
            stopScanBtn.style.display = 'none';
            startBtn.style.display    = 'block';   // show Scan Page again
            deepScanBtn.style.display = 'block';
            setStatus(statusLeads, 'Scan stopped.', false);
        });
    });

    // ── Scan Current Page (Connect tab copy) ─────────────────
    scanConnectBtn.addEventListener('click', async () => {
        scanConnectBtn.disabled  = true;
        scanConnectBtn.innerHTML = 'Scanning…';
        setStatus(statusConnect, 'Scanning page for leads…', true);

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            if (!tab?.url?.includes('linkedin.com')) {
                alert('Please open a LinkedIn search results page first.');
                scanConnectBtn.disabled  = false;
                scanConnectBtn.innerHTML = 'Scan Page';
                setStatus(statusConnect, '', false);
                return;
            }

            // Daily limit: how many leads may we still keep today?
            const cap = await resolveCollectCap();
            if (cap === null) {                       // blocked (login / limit done)
                scanConnectBtn.disabled  = false;
                scanConnectBtn.innerHTML = 'Scan Page';
                setStatus(statusConnect, '', false);
                return;
            }

            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: scrapeLinkedInPage
            });

            const leads = results[0]?.result || [];
            saveLeads(leads, cap);
            setStatus(statusConnect, `Found ${leads.length} leads — now click Auto Connect!`, false);

        } catch (err) {
            console.error(err);
            setStatus(statusConnect, 'Error: ' + err.message, false);
        }

        scanConnectBtn.disabled  = false;
        scanConnectBtn.innerHTML = 'Scan Page';
    });

    // ── Auto Connect ──────────────────────────────────────────
    connectBtn.addEventListener('click', () => {
        chrome.storage.local.get(['leads'], (result) => {
            const leads = result.leads || [];
            if (!leads.length) {
                alert('Please scan a search results page first.');
                return;
            }

            // FIX: skip profiles already processed for connection
            const links = leads.filter(l => !l.connected).map(l => l.link);
            if (!links.length) {
                alert('All profiles have already been processed! ✅');
                return;
            }

            // Read from Connect tab's own delay inputs
            const minDelay = parseInt(minDelayConnectInput.value) || 5;
            const maxDelay = parseInt(maxDelayConnectInput.value) || 10;

            chrome.runtime.sendMessage({ action: "startAutoConnect", links, minDelay, maxDelay }, () => {
                scanConnectBtn.style.display = 'none';
                connectBtn.style.display     = 'none';
                stopConnectBtn.style.display = 'block';
                setStatus(statusConnect, `Connecting with ${links.length} profiles (${minDelay}–${maxDelay}s delay)…`, true);
            });
        });
    });

    // ── Stop Auto Connect ─────────────────────────────────────
    stopConnectBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: "stopDeepScan" }, () => {
            stopConnectBtn.style.display  = 'none';
            scanConnectBtn.style.display  = 'block';
            connectBtn.style.display      = 'block';
            setStatus(statusConnect, 'Auto Connect stopped.', false);
        });
    });

    // ── Export CSV ────────────────────────────────────────────
    exportBtn.addEventListener('click', () => {
        collectExportEntries(exportScope?.value || 'all', 'linkedin');
    });

    // ── Clear Data (Leads tab) ────────────────────────────────
    clearBtn.addEventListener('click', () => {
        if (!confirm('Clear all leads and data?')) return;
        chrome.storage.local.set({ leads: [], pagesCount: 0 }, () => {
            [...selectedLeadKeys].forEach(key => { if (key.startsWith('linkedin:')) selectedLeadKeys.delete(key); });
            updateLeadsUI();
            updateConnectUI();
            setStatus(statusLeads, 'All data cleared.', false);
        });
    });

    // ── Export CSV (Connect tab) ──────────────────────────────
    exportConnectBtn.addEventListener('click', () => {
        collectExportEntries(exportConnectScope?.value || 'all', 'connect');
    });

    // ── Clear Data (Connect tab) ──────────────────────────────
    clearConnectBtn.addEventListener('click', () => {
        if (!confirm('Clear all leads and data?')) return;
        chrome.storage.local.set({ leads: [], pagesCount: 0 }, () => {
            [...selectedLeadKeys].forEach(key => { if (key.startsWith('linkedin:')) selectedLeadKeys.delete(key); });
            updateLeadsUI();
            updateConnectUI();
            setStatus(statusConnect, 'All data cleared.', false);
        });
    });

    // ════════════════════════════════════════════════════════════
    // GOOGLE MAPS SECTION
    // ════════════════════════════════════════════════════════════

    const gmapsKeyword      = document.getElementById('gmapsKeyword');
    const gmapsCity         = document.getElementById('gmapsCity');
    const gmapsState        = document.getElementById('gmapsState');
    const gmapsMaxLeads     = document.getElementById('gmapsMaxLeads');
    const gmapsCountry      = document.getElementById('gmapsCountry');
    const gmapsOpenSearch   = document.getElementById('gmapsOpenSearch');
    const gmapsCollectBtn   = document.getElementById('gmapsCollectBtn');
    const gmapsResetBtn     = document.getElementById('gmapsResetBtn');
    const gmapsDeep         = document.getElementById('gmapsDeep');
    const gmapsRequireEmail = document.getElementById('gmapsRequireEmail');
    const gmapsStopBtn      = document.getElementById('gmapsStopBtn');
    const gmapsExportAllBtn      = document.getElementById('gmapsExportAllBtn');
    const gmapsExportSelectedBtn = document.getElementById('gmapsExportSelectedBtn');
    const gmapsExportFilteredBtn = document.getElementById('gmapsExportFilteredBtn');
    const gmapsClearBtn     = document.getElementById('gmapsClearBtn');
    const gmapsFilter       = document.getElementById('gmapsFilter');
    const gmapsFoundEl      = document.getElementById('gmapsFound');
    const gmapsWithPhoneEl  = document.getElementById('gmapsWithPhone');
    const gmapsWithEmailEl  = document.getElementById('gmapsWithEmail');
    const gmapsWithWebEl    = document.getElementById('gmapsWithWeb');
    const gmapsList         = document.getElementById('gmapsList');
    const gmapsProgressCollected  = document.getElementById('gmapsProgressCollected');
    const gmapsProgressRemaining  = document.getElementById('gmapsProgressRemaining');
    const gmapsProgressCurrent    = document.getElementById('gmapsProgressCurrent');
    const gmapsProgressDuplicates = document.getElementById('gmapsProgressDuplicates');
    const gmapsProgressElapsed    = document.getElementById('gmapsProgressElapsed');
    const gmapsProgressEta        = document.getElementById('gmapsProgressEta');
    const statusGmaps       = document.getElementById('statusGmaps');
    const subTabGmaps       = document.getElementById('subTabGmaps');
    const subTabGSearch     = document.getElementById('subTabGSearch');
    const subGmaps          = document.getElementById('subGmaps');
    const subGSearch        = document.getElementById('subGSearch');

    // ── Persist & restore search settings across tabs / reopens ──
    function saveGmapsSearch() {
        chrome.storage.local.set({
            gmapsSearch: {
                keyword:  gmapsKeyword.value  || '',
                city:     gmapsCity.value     || '',
                state:    gmapsState.value    || '',
                maxLeads: gmapsMaxLeads.value || '100',
                country:  countryHidden.value || '',
                deep:     !!(gmapsDeep && gmapsDeep.checked),
                requireEmail: !!(gmapsRequireEmail && gmapsRequireEmail.checked)
            }
        });
    }
    gmapsKeyword.addEventListener('input', saveGmapsSearch);
    gmapsCity.addEventListener('input', saveGmapsSearch);
    gmapsState.addEventListener('input', saveGmapsSearch);
    gmapsMaxLeads.addEventListener('input', saveGmapsSearch);
    if (gmapsDeep) gmapsDeep.addEventListener('change', saveGmapsSearch);
    if (gmapsRequireEmail) gmapsRequireEmail.addEventListener('change', saveGmapsSearch);

    chrome.storage.local.get(['gmapsSearch', 'activeMainTab'], (r) => {
        const s = r.gmapsSearch;
        if (s) {
            if (s.keyword)  gmapsKeyword.value  = s.keyword;
            if (s.city || s.location) gmapsCity.value = s.city || s.location;
            if (s.state) gmapsState.value = s.state;
            if (s.maxLeads) gmapsMaxLeads.value = s.maxLeads;
            if (typeof s.country === 'string') {
                countryHidden.value        = s.country;
                countryTrigger.textContent = s.country || COUNTRY_ANY;
            }
            if (gmapsDeep) gmapsDeep.checked = s.deep !== false;
            if (gmapsRequireEmail) gmapsRequireEmail.checked = !!s.requireEmail;
        } else if (gmapsDeep) {
            gmapsDeep.checked = true;
        }
        // Restore last active main tab (so new tab opens on Google Lead if that was used)
        if (r.activeMainTab === 'google') {
            mainTabGoogle.classList.add('active');
            mainTabLinkedIn.classList.remove('active');
            sectionGoogle.classList.add('active');
            sectionLinkedIn.classList.remove('active');
        }
    });

    // ── Google Sub-tabs ───────────────────────────────────────
    subTabGmaps.addEventListener('click', () => {
        subTabGmaps.classList.add('active');
        subTabGSearch.classList.remove('active');
        subGmaps.classList.add('active');
        subGSearch.classList.remove('active');
        updateGmapsUI();
    });
    subTabGSearch.addEventListener('click', () => {
        subTabGSearch.classList.add('active');
        subTabGmaps.classList.remove('active');
        subGSearch.classList.add('active');
        subGmaps.classList.remove('active');
    });

    // Refresh when Google tab is clicked
    mainTabGoogle.addEventListener('click', () => { updateGmapsUI(); });

    function requestedGmapsMax() {
        const n = parseInt(gmapsMaxLeads?.value, 10);
        if (!Number.isFinite(n) || n < 1) return 100;
        return Math.min(5000, n);
    }

    function buildGmapsQueryParts() {
        return [
            (gmapsKeyword.value || '').trim() || 'business',
            (gmapsCity.value || '').trim(),
            (gmapsState.value || '').trim(),
            (gmapsCountry.value || '').trim()
        ].filter(Boolean);
    }

    function clearGmapsRunState(done) {
        stopGmapsLiveUpdate();
        chrome.runtime.sendMessage({ action: 'resetGmapsScan' }, () => {});
        chrome.storage.local.set({
            scanActive: false,
            scanMode: null,
            gmapsLeads: [],
            gmapsPagesCount: 0,
            gmapsScrollCount: 0,
            gmapsTotalFound: 0,
            gmapsCap: 0,
            gmapsTarget: requestedGmapsMax(),
            gmapsDuplicateCount: 0,
            gmapsCurrentBusiness: '',
            gmapsStartedAt: Date.now(),
            gmapsLimitHit: false,
            gmapsNoMoreResults: false,
            gmapsAllDone: false,
            gmapsRequireEmail: !!(gmapsRequireEmail && gmapsRequireEmail.checked)
        }, () => {
            [...selectedLeadKeys].forEach(key => { if (key.startsWith('google_maps:')) selectedLeadKeys.delete(key); });
            if (done) done();
        });
    }

    // ── Open Maps Search ──────────────────────────────────────
    gmapsOpenSearch.addEventListener('click', () => {
        const query = buildGmapsQueryParts().join(' ');
        const url   = `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
        // background opens the tab AND auto-opens the sidebar on it
        chrome.runtime.sendMessage({ action: 'openMapsSearch', url });
        setStatus(statusGmaps, `Maps opened for "${query}"`, false);
    });

    // ── Lead Collect — one button does everything ─────────────
    // 1) Checks if currently on a Maps tab
    // 2) Opens Maps search if not
    // 3) Starts auto-scroll + batch collection + deep scan (phone/email/website)
    // 4) Runs until Stop is pressed
    gmapsCollectBtn.addEventListener('click', async () => {
        gmapsCollectBtn.disabled  = true;
        gmapsCollectBtn.innerHTML = 'Starting…';

        // ── Daily limit: how many leads may we collect right now? ──
        const requestedMax = requestedGmapsMax();
        const cap = await resolveCollectCap();
        if (cap === null) {                       // blocked (login / limit done)
            gmapsCollectBtn.disabled  = false;
            gmapsCollectBtn.innerHTML = 'Lead Collect';
            return;
        }
        const effectiveCap = cap > 0 ? Math.min(cap, requestedMax) : requestedMax;
        gmapsLimitSeen = false;
        gmapsFinishReason = null;
        await new Promise(res => chrome.storage.local.set({
            gmapsCap: effectiveCap,
            gmapsTarget: requestedMax,
            gmapsDuplicateCount: 0,
            gmapsCurrentBusiness: '',
            gmapsStartedAt: Date.now(),
            gmapsLimitHit: false,
            gmapsNoMoreResults: false,
            gmapsAllDone: false,
            gmapsRequireEmail: !!(gmapsRequireEmail && gmapsRequireEmail.checked)
        }, res));

        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            const isOnMaps = false;
            const tabId    = null;

            const kw    = (gmapsKeyword.value || '').trim();
            const city  = (gmapsCity.value || '').trim();
            const state = (gmapsState.value || '').trim();
            const cty   = (gmapsCountry.value || '').trim();

            chrome.runtime.sendMessage(
                { action: 'startGmapsCollect', tabId, keyword: kw, city, state, location: city, country: cty, maxLeads: requestedMax, deep: true, requireEmail: !!(gmapsRequireEmail && gmapsRequireEmail.checked) },
                () => {
                    gmapsCollectBtn.style.display = 'none';
                    gmapsOpenSearch.style.display = 'none';
                    gmapsStopBtn.style.display    = 'block';
                    const capNote = `Target ${requestedMax} leads · `;
                    const msg = isOnMaps
                        ? capNote + `Collected 0 / ${requestedMax}`
                        : capNote + `Opening Maps for "${buildGmapsQueryParts().join(' ')}"...`;
                    setStatus(statusGmaps, msg, true);
                    startGmapsLiveUpdate();
                }
            );
        } catch (err) {
            setStatus(statusGmaps, 'Error: ' + err.message, false);
        }

        gmapsCollectBtn.disabled  = false;
        gmapsCollectBtn.innerHTML = 'Lead Collect';
    });

    // ── Stop (soft) ───────────────────────────────────────────
    // Scrolling stops, but email extraction keeps running until everything is Done.
    gmapsStopBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'stopGmapsScan' }, () => {
            gmapsLimitSeen    = true;
            gmapsFinishReason = 'manual';
            if (!gmapsLiveTimer) startGmapsLiveUpdate();
            setStatus(statusGmaps, 'Scrolling stopped — extracting remaining emails…', true);
            updateGmapsUI();
        });
    });

    // ── Export CSV ────────────────────────────────────────────
    if (gmapsResetBtn) gmapsResetBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'resetGmapsScan' }, () => {});
        gmapsKeyword.value = '';
        gmapsCity.value = '';
        gmapsState.value = '';
        gmapsMaxLeads.value = '100';
        gmapsCountry.value = '';
        countryHidden.value = '';
        countryTrigger.textContent = COUNTRY_ANY;
        if (gmapsFilter) gmapsFilter.value = '';
        if (gmapsDeep) gmapsDeep.checked = true;
        if (gmapsRequireEmail) gmapsRequireEmail.checked = false;
        chrome.storage.local.remove(['gmapsSearch']);
        gmapsStopBtn.style.display = 'none';
        gmapsCollectBtn.style.display = 'block';
        gmapsOpenSearch.style.display = 'block';
        clearGmapsRunState(() => {
            updateGmapsUI();
            setStatus(statusGmaps, 'Search reset. Enter a new filter and collect again.', false);
        });
    });

    if (gmapsExportAllBtn) gmapsExportAllBtn.addEventListener('click', () => {
        collectExportEntries('all', 'gmaps');
    });
    if (gmapsExportSelectedBtn) gmapsExportSelectedBtn.addEventListener('click', () => {
        collectExportEntries('selected', 'gmaps');
    });
    if (gmapsExportFilteredBtn) gmapsExportFilteredBtn.addEventListener('click', () => {
        collectExportEntries('filtered', 'gmaps');
    });

    // ── Clear Data ────────────────────────────────────────────
    gmapsClearBtn.addEventListener('click', () => {
        if (!confirm('Clear all Google Maps leads?')) return;
        clearGmapsRunState(() => {
            updateGmapsUI();
            setStatus(statusGmaps, 'Data cleared.', false);
        });
    });

    // ── Helpers ───────────────────────────────────────────────

    /** Show a status message with optional pulsing dot. */
    function setStatus(el, msg, loading) {
        el.innerHTML = '';
        if (loading) {
            const dot = document.createElement('span');
            dot.className = 'pulse-dot';
            el.appendChild(dot);
        }
        el.appendChild(document.createTextNode(msg));
    }

    function leadKey(lead, source) {
        const raw = lead.link || lead.profile_url || lead.website || lead.email || lead.phone || lead.name || '';
        return `${source}:${String(raw).trim().toLowerCase()}`;
    }

    function leadMatchesFilter(lead, filter) {
        const q = (filter || '').trim().toLowerCase();
        if (!q) return true;
        return [
            lead.name, lead.title, lead.category, lead.location, lead.city, lead.country,
            lead.address, lead.phone, lead.email, lead.website, lead.link, lead.connected
        ].filter(Boolean).join(' ').toLowerCase().includes(q);
    }

    function addLeadCheckbox(item, lead, source) {
        const key = leadKey(lead, source);
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'lead-select';
        checkbox.checked = selectedLeadKeys.has(key);
        checkbox.title = 'Select lead';
        checkbox.addEventListener('click', (event) => event.stopPropagation());
        checkbox.addEventListener('change', () => {
            if (checkbox.checked) selectedLeadKeys.add(key);
            else selectedLeadKeys.delete(key);
        });
        item.appendChild(checkbox);
    }

    const CSV_HEADERS = [
        'Business Name', 'Category', 'Phone', 'Mobile', 'Email', 'Website',
        'Google Maps URL', 'Business Address', 'Street', 'City', 'State',
        'Postal Code', 'Country', 'Latitude', 'Longitude', 'Rating', 'Reviews',
        'Opening Hours', 'Facebook', 'Instagram', 'LinkedIn', 'Twitter/X',
        'YouTube', 'WhatsApp', 'Owner Name', 'Contact Page', 'Source'
    ];

    function cleanCsvValue(value) {
        if (value == null) return '';
        const text = Array.isArray(value) ? value.join('; ') : String(value);
        return /^(not found|n\/a|null|undefined)$/i.test(text.trim()) ? '' : text;
    }

    function csvEscape(value) {
        return `"${cleanCsvValue(value).replace(/"/g, '""')}"`;
    }

    function splitAddress(address) {
        const parts = String(address || '').split(',').map(p => p.trim()).filter(Boolean);
        return {
            street: parts[0] || '',
            city: parts.length > 2 ? parts[parts.length - 3] : '',
            state: parts.length > 1 ? parts[parts.length - 2] : '',
            country: parts.length ? parts[parts.length - 1] : ''
        };
    }

    function normalizeLeadForCsv(entry) {
        const l = entry.lead || {};
        const fromMaps = entry.source === 'google_maps';
        const address = l.address || l.businessAddress || l.location || '';
        const addressParts = splitAddress(address);
        const coords = parseMapCoordinates(l.link || l.mapsUrl || '');
        const postal = l.postalCode || l.zip || parsePostalCode(address);
        return {
            'Business Name': l.name || l.businessName || '',
            'Category': l.category || l.title || l.niche || '',
            'Phone': l.phone || '',
            'Mobile': l.mobile || l.whatsapp || '',
            'Email': l.email || '',
            'Website': l.website || '',
            'Google Maps URL': fromMaps ? (l.link || l.mapsUrl || '') : '',
            'Business Address': address,
            'Street': l.street || addressParts.street,
            'City': l.city || addressParts.city,
            'State': l.state || addressParts.state,
            'Postal Code': postal,
            'Country': l.country || addressParts.country,
            'Latitude': l.latitude || l.lat || coords.lat || '',
            'Longitude': l.longitude || l.lng || l.lon || coords.lng || '',
            'Rating': l.rating || '',
            'Reviews': l.reviews || '',
            'Opening Hours': l.openingHours || l.hours || '',
            'Facebook': l.facebook || '',
            'Instagram': l.instagram || '',
            'LinkedIn': l.linkedin || (!fromMaps ? (l.link || '') : ''),
            'Twitter/X': l.twitter || l.x || '',
            'YouTube': l.youtube || '',
            'WhatsApp': l.whatsapp || '',
            'Owner Name': l.ownerName || l.owner || '',
            'Contact Page': l.contactPage || '',
            'Source': fromMaps ? 'Google Maps' : 'LinkedIn'
        };
    }

    function parsePostalCode(address) {
        const text = String(address || '');
        const us = text.match(/\b\d{5}(?:-\d{4})?\b/);
        if (us) return us[0];
        const generic = text.match(/\b[A-Z]?\d[A-Z\d]?\s?\d[A-Z]{2}\b/i);
        return generic ? generic[0] : '';
    }

    function parseMapCoordinates(url) {
        const text = String(url || '');
        let m = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
        if (m) return { lat: m[1], lng: m[2] };
        m = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
        if (m) return { lat: m[1], lng: m[2] };
        return { lat: '', lng: '' };
    }

    function businessDedupeKey(entry) {
        const normalized = normalizeLeadForCsv(entry);
        const strong = normalized.Website || normalized.Email || normalized.Phone || normalized['Google Maps URL'] || normalized.LinkedIn;
        if (strong) return strong.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
        return [
            normalized['Business Name'],
            normalized['Business Address'],
            normalized.City,
            normalized.Country
        ].join('|').toLowerCase().replace(/\s+/g, ' ').trim();
    }

    function uniqueEntries(entries) {
        const seen = new Set();
        return entries.filter(entry => {
            const key = businessDedupeKey(entry);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    function buildCsv(entries) {
        const rows = uniqueEntries(entries).map(entry => {
            const normalized = normalizeLeadForCsv(entry);
            return CSV_HEADERS.map(header => csvEscape(normalized[header])).join(',');
        });
        return '\uFEFF' + [CSV_HEADERS.map(csvEscape).join(','), ...rows].join('\r\n');
    }

    function mapLeadFilename() {
        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        return `MapLead_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.csv`;
    }

    function downloadCsv(entries) {
        const csv = buildCsv(entries);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        chrome.downloads.download({
            url,
            filename: mapLeadFilename(),
            saveAs: false,
            conflictAction: 'uniquify'
        }, () => {
            if (chrome.runtime.lastError) {
                alert('CSV download failed: ' + chrome.runtime.lastError.message);
            }
            setTimeout(() => URL.revokeObjectURL(url), 30000);
        });
    }

    function collectExportEntries(scope, context) {
        chrome.storage.local.get(['leads', 'gmapsLeads'], (result) => {
            const linkedin = (result.leads || []).map(lead => ({ lead, source: 'linkedin', key: leadKey(lead, 'linkedin') }));
            const maps = (result.gmapsLeads || []).map(lead => ({ lead, source: 'google_maps', key: leadKey(lead, 'google_maps') }));
            let entries = context === 'gmaps' ? maps : linkedin;

            if (scope === 'selected') {
                entries = entries.filter(entry => selectedLeadKeys.has(entry.key));
            } else if (scope === 'filtered') {
                const keys = context === 'gmaps'
                    ? visibleGmapsLeadKeys
                    : context === 'connect'
                        ? visibleConnectLeadKeys
                        : visibleLinkedInLeadKeys;
                const visible = new Set(keys);
                entries = entries.filter(entry => visible.has(entry.key));
            }

            if (!entries.length) {
                alert(scope === 'selected' ? 'No selected leads to export!' : 'No leads to export!');
                return;
            }

            syncThenExport(entries, 'entries', () => downloadCsv(entries));
        });
    }

    /**
     * Merge new leads into storage, deduplicating by profile link.
     * cap (optional): max TOTAL leads allowed today across LinkedIn + Maps
     *                 (0 / undefined = no cap). Stops adding once reached.
     */
    function saveLeads(newLeads, cap) {
        chrome.storage.local.get(['leads', 'gmapsLeads'], (result) => {
            const existing = result.leads || [];
            const gmCount  = (result.gmapsLeads || []).length; // Maps leads share the daily quota
            const limit    = (cap && cap > 0) ? cap : Infinity;
            const merged   = [...existing];
            let blocked = false;

            for (const l of newLeads) {
                if (merged.length + gmCount >= limit) { blocked = true; break; }
                if (!merged.find(e => e.link === l.link)) merged.push(l);
            }

            chrome.storage.local.set({ leads: merged }, () => {
                updateLeadsUI();
                updateConnectUI();
                if (blocked) {
                    alert("❌ Today's limit reached! You can keep " + (merged.length + gmCount) +
                          ' leads total (LinkedIn + Maps). The rest were skipped.');
                }
            });
        });
    }

    /**
     * Pick a consistent avatar colour for a given name.
     * Same name always gets the same colour across renders.
     */
    function avatarColor(name) {
        const palette = [
            '#0a66c2', '#057642', '#d93025', '#e37400',
            '#7b2d8b', '#00796b', '#1565c0', '#ad1457'
        ];
        let h = 0;
        for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
        return palette[Math.abs(h) % palette.length];
    }

    // ── Leads Tab UI ──────────────────────────────────────────
    function updateLeadsUI() {
        try { chrome.storage.local.get(['leads', 'pagesCount'], (result) => {
            const leads = result.leads      || [];
            const pages = result.pagesCount || 0;

            if (leadsCount)   leadsCount.textContent   = leads.length;
            if (pagesCountEl) pagesCountEl.textContent = pages;

            leadsList.innerHTML = '';
            const filteredLeads = leads.filter(lead => leadMatchesFilter(lead, leadsFilter?.value));
            visibleLinkedInLeadKeys = filteredLeads.map(lead => leadKey(lead, 'linkedin'));

            if (!leads.length) {
                const empty = document.createElement('div');
                empty.className = 'empty-state';
                empty.innerHTML = '<div class="empty-text">Scan a LinkedIn search results page<br>to start collecting leads</div>';
                leadsList.appendChild(empty);
                return;
            }

            if (!filteredLeads.length) {
                const empty = document.createElement('div');
                empty.className = 'empty-state';
                empty.innerHTML = '<div class="empty-text">No leads match this filter</div>';
                leadsList.appendChild(empty);
                return;
            }

            filteredLeads.forEach(lead => {
                const item = document.createElement('div');
                item.className = 'lead-item';
                addLeadCheckbox(item, lead, 'linkedin');

                // Avatar
                const av = document.createElement('div');
                av.className = 'avatar';
                av.style.background = avatarColor(lead.name || '?');
                av.textContent = (lead.name || '?').charAt(0).toUpperCase();

                // Info block
                const info = document.createElement('div');
                info.className = 'lead-info';

                const name = document.createElement('div');
                name.className = 'lead-name';
                name.textContent = lead.name;

                const sub = document.createElement('div');
                sub.className = 'lead-sub';
                sub.textContent = lead.title || lead.location || '';

                const contact = document.createElement('div');
                contact.className = 'lead-contact';
                if (lead.email && lead.email !== 'Not Found') {
                    const s = document.createElement('span');
                    s.textContent = lead.email;
                    contact.appendChild(s);
                }
                if (lead.phone && lead.phone !== 'Not Found') {
                    if (contact.childNodes.length) contact.appendChild(document.createTextNode('  ·  '));
                    const s = document.createElement('span');
                    s.textContent = lead.phone;
                    contact.appendChild(s);
                }

                info.appendChild(name);
                info.appendChild(sub);
                info.appendChild(contact);

                // Status badge
                const badge = document.createElement('span');
                badge.className = lead.done ? 'badge badge-done' : 'badge badge-pending';
                badge.textContent = lead.done ? 'Done' : 'Pending';

                item.appendChild(av);
                item.appendChild(info);
                item.appendChild(badge);
                leadsList.appendChild(item);
            });
        }); } catch (_) {}
    }

    // ── Connect Tab UI ────────────────────────────────────────
    function updateConnectUI() {
        try { chrome.storage.local.get(['leads'], (result) => {
            const leads = result.leads || [];
            let sent = 0, already = 0, failed = 0;

            leads.forEach(l => {
                if      (l.connected === '✅ Sent')      sent++;
                else if (l.connected === '🔗 Already')   already++;
                else if (l.connected === '❌ No Button') failed++;
            });

            if (sentCount)    sentCount.textContent    = sent;
            if (alreadyCount) alreadyCount.textContent = already;
            if (failedCount)  failedCount.textContent  = failed;

            connectList.innerHTML = '';
            const filteredLeads = leads.filter(lead => leadMatchesFilter(lead, connectFilter?.value));
            visibleConnectLeadKeys = filteredLeads.map(lead => leadKey(lead, 'linkedin'));

            if (!leads.length) {
                const empty = document.createElement('div');
                empty.className = 'empty-state';
                empty.innerHTML = '<div class="empty-text">No profiles yet.<br>Scan leads first, then start Auto Connect</div>';
                connectList.appendChild(empty);
                return;
            }

            if (!filteredLeads.length) {
                const empty = document.createElement('div');
                empty.className = 'empty-state';
                empty.innerHTML = '<div class="empty-text">No connections match this filter</div>';
                connectList.appendChild(empty);
                return;
            }

            filteredLeads.forEach(lead => {
                const item = document.createElement('div');
                item.className = 'lead-item';
                addLeadCheckbox(item, lead, 'linkedin');

                // Avatar
                const av = document.createElement('div');
                av.className = 'avatar';
                av.style.background = avatarColor(lead.name || '?');
                av.textContent = (lead.name || '?').charAt(0).toUpperCase();

                // Info block
                const info = document.createElement('div');
                info.className = 'lead-info';

                const name = document.createElement('div');
                name.className = 'lead-name';
                name.textContent = lead.name;

                const sub = document.createElement('div');
                sub.className = 'lead-sub';
                sub.textContent = lead.title || lead.location || '';

                info.appendChild(name);
                info.appendChild(sub);

                // Status badge
                const badge = document.createElement('span');
                if      (lead.connected === '✅ Sent')      { badge.className = 'badge badge-sent';    badge.textContent = 'Sent'; }
                else if (lead.connected === '🔗 Already')   { badge.className = 'badge badge-already'; badge.textContent = 'Already'; }
                else if (lead.connected === '❌ No Button') { badge.className = 'badge badge-failed';  badge.textContent = 'Failed'; }
                else                                        { badge.className = 'badge badge-pending'; badge.textContent = 'Pending'; }

                item.appendChild(av);
                item.appendChild(info);
                item.appendChild(badge);
                connectList.appendChild(item);
            });
        }); } catch (_) {}
    }

    // ── Google Maps UI ────────────────────────────────────────
    function updateGmapsUI() {
        if (!ctxAlive()) return;
        try {
            chrome.storage.local.get(
                ['gmapsLeads', 'gmapsTarget', 'gmapsCap', 'gmapsDuplicateCount', 'gmapsCurrentBusiness', 'gmapsStartedAt'],
                handleGmapsUIResult
            );
        } catch (_) {}
    }
    function handleGmapsUIResult(result) {
            const leads = result.gmapsLeads || [];
            updateGmapsProgress(leads, result);
            let withPhone = 0, withEmail = 0, withWeb = 0;
            leads.forEach(l => {
                if (l.phone   && l.phone   !== '') withPhone++;
                if (l.email   && l.email   !== '') withEmail++;
                if (l.website && l.website !== '') withWeb++;
            });
            if (gmapsFoundEl)      gmapsFoundEl.textContent      = leads.length;
            if (gmapsWithPhoneEl)  gmapsWithPhoneEl.textContent  = withPhone;
            if (gmapsWithEmailEl)  gmapsWithEmailEl.textContent  = withEmail;
            if (gmapsWithWebEl)    gmapsWithWebEl.textContent    = withWeb;

            if (!gmapsList) return;
            gmapsList.innerHTML = '';
            const filteredLeads = leads.filter(lead => leadMatchesFilter(lead, gmapsFilter?.value));
            visibleGmapsLeadKeys = filteredLeads.map(lead => leadKey(lead, 'google_maps'));

            if (!leads.length) {
                const empty = document.createElement('div');
                empty.className = 'empty-state';
                empty.innerHTML = '<div class="empty-text">Click "Open Maps Search", then<br>"Scan Current Page" to extract businesses</div>';
                gmapsList.appendChild(empty);
                return;
            }

            if (!filteredLeads.length) {
                const empty = document.createElement('div');
                empty.className = 'empty-state';
                empty.innerHTML = '<div class="empty-text">No businesses match this filter</div>';
                gmapsList.appendChild(empty);
                return;
            }

            const table = document.createElement('div');
            table.className = 'preview-table';
            const head = document.createElement('div');
            head.className = 'preview-head';
            ['', 'Business Name', 'Category', 'Phone', 'Email', 'Website', 'Address', 'Rating']
                .forEach(label => {
                    const cell = document.createElement('div');
                    cell.textContent = label;
                    head.appendChild(cell);
                });
            table.appendChild(head);

            filteredLeads.forEach(lead => {
                const row = document.createElement('div');
                row.className = 'preview-row';
                addLeadCheckbox(row, lead, 'google_maps');
                [
                    lead.name || '',
                    lead.category || '',
                    lead.phone || '',
                    lead.email || '',
                    lead.website || '',
                    lead.address || '',
                    lead.rating || ''
                ].forEach(value => {
                    const cell = document.createElement('div');
                    cell.className = 'preview-cell';
                    cell.title = value;
                    cell.textContent = value;
                    row.appendChild(cell);
                });
                table.appendChild(row);
            });
            gmapsList.appendChild(table);
            return;

            filteredLeads.forEach(lead => {
                const item = document.createElement('div');
                item.className = 'lead-item';
                addLeadCheckbox(item, lead, 'google_maps');

                const av = document.createElement('div');
                av.className = 'avatar';
                av.style.background = avatarColor(lead.name || '?');
                av.textContent = (lead.name || '?').charAt(0).toUpperCase();

                const info = document.createElement('div');
                info.className = 'lead-info';

                const name = document.createElement('div');
                name.className = 'lead-name';
                name.textContent = lead.name;

                const sub = document.createElement('div');
                sub.className = 'lead-sub';
                const parts = [lead.category, lead.rating ? `★ ${lead.rating}` : ''].filter(Boolean);
                sub.textContent = parts.join('  ·  ') || lead.address || '';

                const contact = document.createElement('div');
                contact.className = 'lead-contact';

                if (lead.phone) {
                    const s = document.createElement('span');
                    s.textContent = lead.phone;
                    contact.appendChild(s);
                }
                if (lead.email) {
                    if (contact.childNodes.length) contact.appendChild(document.createTextNode('  ·  '));
                    const s = document.createElement('span');
                    s.style.color = '#f59e0b';
                    s.textContent = lead.email;
                    contact.appendChild(s);
                }
                if (lead.website) {
                    if (contact.childNodes.length) contact.appendChild(document.createTextNode('  ·  '));
                    const s = document.createElement('span');
                    s.style.color = '#60a5fa';
                    try {
                        s.textContent = new URL(lead.website).hostname.replace(/^www\./, '');
                    } catch (_) {
                        s.textContent = lead.website.substring(0, 30);
                    }
                    contact.appendChild(s);
                }
                if (!lead.phone && !lead.email && !lead.website && lead.address) {
                    const s = document.createElement('span');
                    s.textContent = lead.address.substring(0, 50);
                    contact.appendChild(s);
                }

                info.appendChild(name);
                info.appendChild(sub);
                info.appendChild(contact);

                const badge = document.createElement('span');
                badge.className  = lead.done ? 'badge badge-done' : 'badge badge-pending';
                badge.textContent = lead.done ? 'Done' : 'Pending';

                item.appendChild(av);
                item.appendChild(info);
                item.appendChild(badge);
                gmapsList.appendChild(item);
            });
    }

    function saveGmapsLeads(newLeads) {
        chrome.storage.local.get(['gmapsLeads'], (result) => {
            const existing = result.gmapsLeads || [];
            const merged   = [...existing];
            newLeads.forEach(l => {
                if (!merged.find(e => e.link === l.link)) merged.push(l);
            });
            chrome.storage.local.set({ gmapsLeads: merged }, () => updateGmapsUI());
        });
    }

    function exportGmapsToCSV(leads) {
        const headers = ['Name', 'Category', 'Address', 'Phone', 'Email', 'Website', 'Rating', 'Reviews', 'Maps Link'];
        const rows = leads.map(l => [
            `"${(l.name     || '').replace(/"/g, '""')}"`,
            `"${(l.category || '').replace(/"/g, '""')}"`,
            `"${(l.address  || '').replace(/"/g, '""')}"`,
            `"${l.phone   || ''}"`,
            `"${l.email   || ''}"`,
            `"${l.website || ''}"`,
            `"${l.rating  || ''}"`,
            `"${l.reviews || ''}"`,
            l.link
        ]);
        const csv  = [headers, ...rows].map(r => r.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = `google_maps_leads_${new Date().toISOString().split('T')[0]}.csv`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // Init Google Maps UI
    if (gmapsFilter) gmapsFilter.addEventListener('input', updateGmapsUI);
    updateGmapsUI();

    // ── Live status polling while collecting ──────────────────
    let gmapsLiveTimer = null;
    let gmapsLimitSeen = false;   // true while emails still finishing (after cap hit or Stop)
    let gmapsFinishReason = null; // 'limit' | 'manual' — why we're finishing

    // Guard: returns false (and stops the timer) if extension context is gone
    function ctxAlive() {
        try { return !!chrome.runtime.id; } catch (_) { stopGmapsLiveUpdate(); return false; }
    }

    function fmtDuration(ms) {
        if (!Number.isFinite(ms) || ms < 0) return '--:--';
        const total = Math.floor(ms / 1000);
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        const pad = n => String(n).padStart(2, '0');
        return h ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    }

    function updateGmapsProgress(leads, meta) {
        const target = meta.gmapsTarget || meta.gmapsCap || leads.length || 0;
        const total = leads.length;
        const remaining = Math.max(0, target - total);
        const startedAt = meta.gmapsStartedAt || Date.now();
        const elapsedMs = Math.max(0, Date.now() - startedAt);
        const rate = total > 0 ? elapsedMs / total : 0;
        const etaMs = rate && remaining ? rate * remaining : NaN;
        if (gmapsProgressCollected)  gmapsProgressCollected.textContent = `${total} / ${target}`;
        if (gmapsProgressRemaining)  gmapsProgressRemaining.textContent = String(remaining);
        if (gmapsProgressCurrent)    gmapsProgressCurrent.textContent = meta.gmapsCurrentBusiness || '-';
        if (gmapsProgressDuplicates) gmapsProgressDuplicates.textContent = String(meta.gmapsDuplicateCount || 0);
        if (gmapsProgressElapsed)    gmapsProgressElapsed.textContent = fmtDuration(elapsedMs);
        if (gmapsProgressEta)        gmapsProgressEta.textContent = fmtDuration(etaMs);
    }

    function startGmapsLiveUpdate() {
        if (gmapsLiveTimer) return;
        gmapsLiveTimer = setInterval(() => {
            if (!ctxAlive()) return;
            try {
                chrome.storage.local.get(
                    ['scanActive', 'scanMode', 'gmapsScrollCount', 'gmapsLeads', 'gmapsLimitHit', 'gmapsAllDone', 'gmapsNoMoreResults', 'gmapsTarget', 'gmapsCap', 'gmapsDuplicateCount', 'gmapsCurrentBusiness', 'gmapsStartedAt'],
                    (r) => {
                        if (chrome.runtime.lastError) { stopGmapsLiveUpdate(); return; }

                        const leads    = r.gmapsLeads || [];
                        const total    = leads.length;
                        const deepDone = leads.filter(l => l.done).length;
                        const scrolls  = r.gmapsScrollCount || 0;
                        updateGmapsProgress(leads, r);

                        // ── Cap just hit → keep extracting emails, only scroll stopped ──
                        if (r.gmapsLimitHit) {
                            chrome.storage.local.set({ gmapsLimitHit: false });
                            gmapsLimitSeen = true;
                            if (!gmapsFinishReason) gmapsFinishReason = 'limit';
                        }

                        // ── All pending emails finished → finalize ──
                        if (r.gmapsAllDone) {
                            chrome.storage.local.set({ gmapsAllDone: false });
                            const wasLimit = gmapsFinishReason === 'limit';
                            const noMore = !!r.gmapsNoMoreResults;
                            chrome.storage.local.set({ gmapsNoMoreResults: false });
                            gmapsLimitSeen = false;
                            gmapsFinishReason = null;
                            stopGmapsLiveUpdate();
                            gmapsStopBtn.style.display    = 'none';
                            gmapsCollectBtn.style.display = 'block';
                            gmapsOpenSearch.style.display = 'block';
                            setStatus(statusGmaps,
                                (noMore ? 'Done: no more businesses available. ' : (wasLimit ? 'Target reached. ' : 'Done. ')) +
                                `${total} leads done (all Done). You can Export now.`,
                                false
                            );
                            updateGmapsUI();
                            return;
                        }

                        const active = r.scanActive &&
                            (r.scanMode === 'gmapsCollect' || r.scanMode === 'gmapsDeep');
                        // While finishing emails, scanActive stays true; keep polling
                        if (!active && !gmapsLimitSeen) { stopGmapsLiveUpdate(); return; }

                        if (gmapsLimitSeen) {
                            const head = gmapsFinishReason === 'limit'
                                ? `✅ Limit reached (${total})`
                                : `⏸ Scrolling stopped (${total})`;
                            setStatus(statusGmaps,
                                `${head} — extracting emails · Done ${deepDone}/${total}`,
                                true
                            );
                        } else {
                            setStatus(statusGmaps,
                                `Collected ${total} / ${r.gmapsTarget || r.gmapsCap || total} · Scrolled ${scrolls}x · Extracted ${deepDone}`,
                                true
                            );
                        }
                        updateGmapsUI();
                    }
                );
            } catch (_) { stopGmapsLiveUpdate(); }
        }, 2000);
    }

    function stopGmapsLiveUpdate() {
        if (gmapsLiveTimer) { clearInterval(gmapsLiveTimer); gmapsLiveTimer = null; }
    }

    // ── Export CSV (LinkedIn) ─────────────────────────────────
    function exportToCSV(leads) {
        const headers = ['Name', 'Title', 'Location', 'Email', 'Phone', 'Website', 'Connected', 'Profile Link'];
        const rows    = leads.map(l => [
            `"${(l.name     || '').replace(/"/g, '""')}"`,
            `"${(l.title    || '').replace(/"/g, '""')}"`,
            `"${(l.location || '').replace(/"/g, '""')}"`,
            `"${l.email     || 'Not Found'}"`,
            `"${l.phone     || 'Not Found'}"`,
            `"${l.website   || 'Not Found'}"`,
            `"${l.connected || 'Not Sent'}"`,
            l.link
        ]);
        const csv  = [headers, ...rows].map(r => r.join(",")).join("\n");
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement('a');
        a.href     = url;
        a.download = `linkedin_leads_${new Date().toISOString().split('T')[0]}.csv`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    // ════════════════════════════════════════════════════════════
    // eShohoz ACCOUNT + BACKEND SYNC  (server-side lead limit)
    // ════════════════════════════════════════════════════════════
    const DEFAULT_API = 'http://127.0.0.1:8901';
    let eshAuth = { token: null, user: null, api: DEFAULT_API };

    const accLoggedOut = document.getElementById('accLoggedOut');
    const accLoggedIn  = document.getElementById('accLoggedIn');
    const accApi       = document.getElementById('accApi');
    const accEmail     = document.getElementById('accEmail');
    const accPass      = document.getElementById('accPass');
    const accLoginBtn  = document.getElementById('accLoginBtn');
    const accSignupBtn = document.getElementById('accSignupBtn');
    const accSignupName= document.getElementById('accSignupName');
    const accToLogin   = document.getElementById('accToLogin');
    const accToSignup  = document.getElementById('accToSignup');
    const accModeTitle = document.getElementById('accModeTitle');
    const accLogoutBtn = document.getElementById('accLogoutBtn');
    const accMsg       = document.getElementById('accMsg');
    const accVerify     = document.getElementById('accVerify');
    const accVerifyHint = document.getElementById('accVerifyHint');
    const accCode       = document.getElementById('accCode');
    const accVerifyBtn  = document.getElementById('accVerifyBtn');
    const accResend     = document.getElementById('accResend');
    const accVerifyBack = document.getElementById('accVerifyBack');
    const accVerifyMsg  = document.getElementById('accVerifyMsg');
    let   eshPendingEmail = null;
    const accName      = document.getElementById('accName');
    const accPlan      = document.getElementById('accPlan');
    const accUsed      = document.getElementById('accUsed');
    const accLimit     = document.getElementById('accLimit');
    const accRemain    = document.getElementById('accRemain');
    const accBar       = document.getElementById('accBar');

    function apiUrl(path) {
        return (eshAuth.api || DEFAULT_API).replace(/\/+$/, '') + '/api' + path;
    }

    function loadAuth(cb) {
        chrome.storage.local.get(['esh_token', 'esh_user', 'esh_api'], (r) => {
            eshAuth.token = r.esh_token || null;
            eshAuth.user  = r.esh_user  || null;
            eshAuth.api   = r.esh_api   || DEFAULT_API;
            if (cb) cb();
        });
    }
    function saveAuth() {
        chrome.storage.local.set({ esh_token: eshAuth.token, esh_user: eshAuth.user, esh_api: eshAuth.api });
    }

    function showVerifyView(email, msg) {
        eshPendingEmail = email;
        accLoggedOut.style.display = 'none';
        accLoggedIn.style.display  = 'none';
        accVerify.style.display    = 'block';
        accVerifyHint.textContent  = (email ? email + ' — ' : '') + 'Enter the 6-digit code sent to your Gmail.';
        accVerifyMsg.style.color = '#a7f3d0';
        accVerifyMsg.textContent = msg || '';
        accCode.value = '';
        accCode.focus();
    }

    function hideVerifyView() {
        eshPendingEmail = null;
        accVerify.style.display = 'none';
    }

    function renderAccount() {
        if (accApi) accApi.value = eshAuth.api || DEFAULT_API;
        if (accVerify) accVerify.style.display = 'none';
        if (eshAuth.token && eshAuth.user) {
            accLoggedOut.style.display = 'none';
            accLoggedIn.style.display  = 'block';
            const u = eshAuth.user;
            const unlimited = u.unlimited || u.plan === 'unlimited';
            const used  = u.usage_count || 0;
            accName.textContent  = u.name || u.email || 'User';
            accPlan.textContent  = u.plan || 'free';
            accUsed.textContent  = used;
            accLimit.textContent = unlimited ? '∞' : (u.lead_limit || 0);
            const remain = unlimited ? '∞'
                : (u.remaining != null ? u.remaining : Math.max(0, (u.lead_limit || 0) - used));
            accRemain.textContent = remain;
            const pct = unlimited ? 0 : ((u.lead_limit > 0) ? Math.min(100, Math.round(used / u.lead_limit * 100)) : 0);
            accBar.style.width = pct + '%';
            accBar.style.background = pct >= 90 ? '#dc2626' : '#7C3AED';
            accRemain.style.color = (!unlimited && remain <= 0) ? '#f87171' : '#34d399';
        } else {
            accLoggedOut.style.display = 'block';
            accLoggedIn.style.display  = 'none';
        }
    }

    async function eshLogin() {
        const email = (accEmail.value || '').trim();
        const pass  = accPass.value || '';
        eshAuth.api = (accApi.value || DEFAULT_API).trim();
        if (!email || !pass) { accMsg.style.color = '#f87171'; accMsg.textContent = 'Enter email and password.'; return; }
        accMsg.style.color = '#c4b5fd'; accMsg.textContent = 'Logging in...';
        try {
            const res = await fetch(apiUrl('/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ email, password: pass, device_name: 'extension' })
            });
            const data = await res.json().catch(() => ({}));
            // Unverified account → switch to code-entry view
            if (res.status === 403 && data.status === 'verification_required') {
                showVerifyView(data.email || email, data.message || 'Enter the code to activate your account.');
                return;
            }
            if (!res.ok) {
                accMsg.style.color = '#f87171';
                accMsg.textContent = data.message
                    || (data.errors && Object.values(data.errors)[0][0])
                    || 'Login failed.';
                return;
            }
            eshAuth.token = data.token;
            eshAuth.user  = data.user;
            saveAuth();
            accPass.value = '';
            accMsg.textContent = '';
            renderAccount();
        } catch (e) {
            accMsg.style.color = '#f87171';
            accMsg.textContent = 'Could not connect to server. Is the Server URL correct and Laravel running?';
        }
    }

    async function eshRegister() {
        const name  = (accSignupName.value || '').trim();
        const email = (accEmail.value || '').trim();
        const pass  = accPass.value || '';
        eshAuth.api = (accApi.value || DEFAULT_API).trim();
        if (!name || !email || !pass) { accMsg.style.color = '#f87171'; accMsg.textContent = 'Enter name, email and password.'; return; }
        if (pass.length < 6)          { accMsg.style.color = '#f87171'; accMsg.textContent = 'Password must be at least 6 characters.'; return; }
        accMsg.style.color = '#a7f3d0'; accMsg.textContent = 'Creating account...';
        try {
            const res = await fetch(apiUrl('/register'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ name, email, password: pass, device_name: 'extension' })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                accMsg.style.color = '#f87171';
                accMsg.textContent = data.message
                    || (data.errors && Object.values(data.errors)[0][0])
                    || 'Signup failed.';
                return;
            }
            // Signup ok → code sent to Gmail, show verify view
            accSignupName.value = '';
            accPass.value = '';
            accMsg.textContent = '';
            showVerifyView(data.email || email, data.message || 'Enter the code sent to your Gmail.');
        } catch (e) {
            accMsg.style.color = '#f87171';
            accMsg.textContent = 'Could not connect to server. Is the Server URL correct and Laravel running?';
        }
    }

    async function eshVerify() {
        const code = (accCode.value || '').trim();
        if (!eshPendingEmail) { hideVerifyView(); renderAccount(); return; }
        if (!code) { accVerifyMsg.style.color = '#f87171'; accVerifyMsg.textContent = 'Enter the code.'; return; }
        accVerifyMsg.style.color = '#a7f3d0'; accVerifyMsg.textContent = 'Verifying...';
        try {
            const res = await fetch(apiUrl('/verify'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ email: eshPendingEmail, code, device_name: 'extension' })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                accVerifyMsg.style.color = '#f87171';
                accVerifyMsg.textContent = (data.errors && Object.values(data.errors)[0][0]) || data.message || 'Incorrect code.';
                return;
            }
            eshAuth.token = data.token;
            eshAuth.user  = data.user;
            saveAuth();
            hideVerifyView();
            renderAccount();
        } catch (e) {
            accVerifyMsg.style.color = '#f87171';
            accVerifyMsg.textContent = 'Could not connect to server.';
        }
    }

    async function eshResend() {
        if (!eshPendingEmail) return;
        accVerifyMsg.style.color = '#a7f3d0'; accVerifyMsg.textContent = 'Sending a new code...';
        try {
            const res = await fetch(apiUrl('/resend'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ email: eshPendingEmail })
            });
            const data = await res.json().catch(() => ({}));
            accVerifyMsg.style.color = res.ok ? '#a7f3d0' : '#f87171';
            accVerifyMsg.textContent = data.message || (res.ok ? 'Code sent.' : 'Could not send.');
        } catch (e) {
            accVerifyMsg.style.color = '#f87171';
            accVerifyMsg.textContent = 'Could not connect to server.';
        }
    }

    // Toggle the logged-out form between Login and Signup
    function setAuthMode(mode) {
        const signup = (mode === 'signup');
        accSignupName.style.display = signup ? 'block' : 'none';
        accSignupBtn.style.display  = signup ? 'block' : 'none';
        accLoginBtn.style.display   = signup ? 'none'  : 'block';
        accModeTitle.textContent    = signup ? '📝 Create New Account' : '🔐 Account Login';
        accToLogin.style.color  = signup ? '#9ca3af' : '#c4b5fd';
        accToLogin.style.textDecoration  = signup ? 'none' : 'underline';
        accToSignup.style.color = signup ? '#c4b5fd' : '#9ca3af';
        accToSignup.style.textDecoration = signup ? 'underline' : 'none';
        accMsg.textContent = '';
    }

    function eshLogout() {
        if (eshAuth.token) {
            fetch(apiUrl('/logout'), {
                method: 'POST',
                headers: { 'Authorization': 'Bearer ' + eshAuth.token, 'Accept': 'application/json' }
            }).catch(() => {});
        }
        eshAuth.token = null; eshAuth.user = null;
        chrome.storage.local.remove(['esh_token', 'esh_user']);
        setAuthMode('login');
        renderAccount();
    }

    async function refreshQuota() {
        if (!eshAuth.token) return;
        try {
            const res = await fetch(apiUrl('/me'), {
                headers: { 'Authorization': 'Bearer ' + eshAuth.token, 'Accept': 'application/json' }
            });
            if (res.status === 401) { eshLogout(); return; }
            const data = await res.json();
            if (data.user) { eshAuth.user = data.user; saveAuth(); renderAccount(); }
        } catch (_) {}
    }

    // How many leads may this collect run gather (today's remaining quota).
    //  return  >0      → cap (collect at most this many in total)
    //  return  0       → unlimited (no cap)
    //  return  null    → blocked (not logged in / limit finished) — caller aborts
    async function resolveCollectCap() {
        return 0;
        if (!eshAuth.token) {
            alert('Please log in to your eShohoz account first (Account panel above).');
            return null;
        }
        await refreshQuota(); // pulls latest usage from backend
        const u = eshAuth.user || {};
        if (u.unlimited || u.plan === 'unlimited') return 0; // no cap
        const remaining = (u.remaining != null)
            ? u.remaining
            : Math.max(0, (u.lead_limit || 0) - (u.usage_count || 0));
        if (remaining <= 0) {
            alert("❌ Today's limit is reached! Try again tomorrow or upgrade your plan.");
            return null;
        }
        return remaining;
    }

    function cleanVal(v) { return (!v || v === 'Not Found') ? '' : String(v); }
    // Clean + truncate to the backend's max length so validation never rejects a batch
    function clip(v, n) { return cleanVal(v).slice(0, n); }

    function mapLinkedInLead(l) {
        return {
            source: 'linkedin',
            name: clip(l.name, 255),
            title: clip(l.title, 255),
            location: clip(l.location, 255),
            email: clip(l.email, 255),
            phone: clip(l.phone, 100),
            website: clip(l.website, 500),
            profile_url: (l.link || '').slice(0, 500),
            raw: { connected: l.connected || '' }
        };
    }
    function mapGmapsLead(l) {
        return {
            source: 'google_maps',
            country: clip(l.country, 255),
            city: clip(l.city, 255),
            niche: clip(l.niche, 255),
            name: clip(l.name, 255),
            title: clip(l.category, 255),
            company: clip(l.name, 255),
            location: clip(l.address, 255),
            email: clip(l.email, 255),
            phone: clip(l.phone, 100),
            website: clip(l.website, 500),
            profile_url: (l.link || '').slice(0, 500),
            raw: { rating: l.rating || '', reviews: l.reviews || '' }
        };
    }
    function mapExportEntry(entry) {
        return entry.source === 'google_maps'
            ? mapGmapsLead(entry.lead || {})
            : mapLinkedInLead(entry.lead || {});
    }

    // Sync leads to backend (stores in DB + enforces daily limit), then export CSV.
    // Sends in chunks so large collections (>500) still save; duplicates are
    // skipped server-side (same data is never stored twice).
    async function syncThenExport(rawLeads, source, onOk) {
        onOk();
        return;
        if (!eshAuth.token) {
            alert('Please log in to your eShohoz account first (Account panel above).');
            return;
        }
        const mapper = source === 'entries'
            ? mapExportEntry
            : (source === 'linkedin') ? mapLinkedInLead : mapGmapsLead;
        const mapped = rawLeads.map(mapper)
            .filter(l => l.name || l.email || l.phone || l.profile_url);
        if (!mapped.length) { onOk(); return; }

        const CHUNK = 200;
        let saved = 0, dups = 0, skipped = 0, lastQuota = null, errorMsg = null, networkFail = false;

        try {
            for (let i = 0; i < mapped.length; i += CHUNK) {
                const batch = mapped.slice(i, i + CHUNK);
                const res = await fetch(apiUrl('/leads/bulk'), {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'Authorization': 'Bearer ' + eshAuth.token
                    },
                    body: JSON.stringify({ leads: batch })
                });
                if (res.status === 401) { eshLogout(); alert('Session expired. Please log in again.'); return; }
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    errorMsg = data.message
                        || (data.errors && Object.values(data.errors)[0][0])
                        || ('Server error ' + res.status);
                    break;
                }
                saved   += data.saved || 0;
                dups    += data.duplicates || 0;
                skipped += data.skipped_no_quota || 0;
                if (data.quota) lastQuota = data.quota;
            }
        } catch (e) {
            networkFail = true;
        }

        // Update the quota meter from whatever the server last reported
        if (lastQuota) {
            eshAuth.user = Object.assign({}, eshAuth.user, {
                usage_count: lastQuota.usage_count,
                lead_limit:  lastQuota.lead_limit,
                plan:        lastQuota.plan,
                remaining:   lastQuota.remaining,
                unlimited:   lastQuota.unlimited
            });
            saveAuth();
            renderAccount();
        }

        if (networkFail) {
            if (confirm('⚠️ Could not connect to server — not saved to DB.\nIs the server running? Download CSV only?')) onOk();
            return;
        }
        if (errorMsg) {
            if (confirm('⚠️ Problem saving: ' + errorMsg + '\n(' + saved + ' saved) — download CSV anyway?')) onOk();
            return;
        }
        // Everything was over the daily limit
        if (saved === 0 && dups === 0 && skipped > 0) {
            alert("❌ Limit reached! Today's free lead limit is exceeded.\nTry again tomorrow or upgrade your plan.");
            return; // block export
        }

        // Success — tell the user exactly what was stored
        let msg = '✅ Saved to database: ' + saved + ' new';
        if (dups > 0)    msg += ' · ' + dups + ' already existed (skipped)';
        if (skipped > 0) msg += '\n⚠️ ' + skipped + ' skipped due to limit.';
        alert(msg);
        onOk(); // export CSV
    }

    if (accLoginBtn)  accLoginBtn.addEventListener('click', eshLogin);
    if (accSignupBtn) accSignupBtn.addEventListener('click', eshRegister);
    if (accVerifyBtn) accVerifyBtn.addEventListener('click', eshVerify);
    if (accResend)    accResend.addEventListener('click', (e) => { e.preventDefault(); eshResend(); });
    if (accVerifyBack)accVerifyBack.addEventListener('click', (e) => { e.preventDefault(); hideVerifyView(); renderAccount(); });
    if (accCode)      accCode.addEventListener('keydown', (e) => { if (e.key === 'Enter') eshVerify(); });
    if (accLogoutBtn) accLogoutBtn.addEventListener('click', eshLogout);
    if (accToLogin)   accToLogin.addEventListener('click',  (e) => { e.preventDefault(); setAuthMode('login'); });
    if (accToSignup)  accToSignup.addEventListener('click', (e) => { e.preventDefault(); setAuthMode('signup'); });
    if (accPass)      accPass.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { (accSignupBtn.style.display !== 'none' ? eshRegister : eshLogin)(); }
    });

    if (document.getElementById('accountPanel')) document.getElementById('accountPanel').style.display = 'none';

});

// ══════════════════════════════════════════════════════════════
// Injected into the LinkedIn page via chrome.scripting.executeScript
// ══════════════════════════════════════════════════════════════
function scrapeLinkedInPage() {
    const leads      = [];
    const seenLinks  = new Set();
    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+)/gi;
    const phoneRegex = /(\+?\d[\d\s\-\(\)]{6,}\d)/g;

    const allLinks = Array.from(document.querySelectorAll('a[href*="linkedin.com/in/"]')).filter(link => {
        const href = link.href || '';
        return href.includes('/in/') &&
               !href.includes('/overlay/') &&
               !href.includes('/search/') &&
               !href.includes('/messaging/') &&
               link.innerText.trim().length > 1;
    });

    allLinks.forEach(link => {
        const match = link.href.match(/(https?:\/\/[a-z.]*linkedin\.com\/in\/[^/?#]+)/);
        if (!match) return;

        const profileUrl = match[1];
        if (seenLinks.has(profileUrl)) return;
        seenLinks.add(profileUrl);

        const container = link.closest('li') ||
                          link.closest('[data-view-name]') ||
                          link.parentElement;

        const rawName = link.innerText.trim().split('\n')[0];
        if (!rawName || rawName.length < 2) return;

        let title = '', location = '';
        if (container) {
            const titleEl    = container.querySelector('.entity-result__primary-subtitle') ||
                               container.querySelector('.entity-result__badge-subtitle');
            const locationEl = container.querySelector('.entity-result__secondary-subtitle');

            const rawTitle = titleEl ? titleEl.innerText.trim() : '';
            if (rawTitle && !/notification|connection|follower|\d+ \w+/i.test(rawTitle)) title = rawTitle;
            if (locationEl) location = locationEl.innerText.trim();

            container.style.outline = '2px solid #0a66c2';
            setTimeout(() => { container.style.outline = 'none'; }, 1500);
        }

        const cleanName = rawName.replace(/[•·]\s*(1st|2nd|3rd|\d+th)/gi, '').trim();
        const text      = container ? container.innerText : '';

        leads.push({
            name:      cleanName,
            title,
            link:      profileUrl,
            location,
            email:     (text.match(emailRegex) || [])[0] || 'Not Found',
            phone:     (text.match(phoneRegex) || [])[0] || 'Not Found',
            timestamp: new Date().toISOString()
        });
    });

    return leads;
}
