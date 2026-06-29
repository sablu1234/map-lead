// FIX: Only run when explicitly triggered by the extension's background worker.
// Without this check, tryConnect() would fire on every LinkedIn profile
// the user opens manually — silently sending unwanted connection requests.
chrome.runtime.sendMessage({ action: "checkConnectMode" }, (response) => {
    if (response && response.proceed) {
        setTimeout(tryConnect, 4000);
    }
});

async function tryConnect() {
    // ---- Find Connect button using multiple strategies ----

    // Strategy 1: aria-label containing "Connect" (most reliable)
    let connectBtn = document.querySelector('button[aria-label*="Connect"]') ||
                     document.querySelector('button[aria-label*="connect"]') ||
                     document.querySelector('button[aria-label*="Invite"]');

    // Strategy 2: scan all buttons for "Connect" text
    // FIX: Removed "Follow" — Follow and Connect are different actions.
    // Clicking Follow when we want Connect silently fails to add the person.
    if (!connectBtn) {
        connectBtn = Array.from(document.querySelectorAll('button.artdeco-button')).find(btn => {
            return btn.innerText.trim() === 'Connect';
        });
    }

    // Strategy 3: Look inside .pvs-profile-actions
    if (!connectBtn) {
        const actionsArea = document.querySelector('.pvs-profile-actions, .ph5');
        if (actionsArea) {
            connectBtn = Array.from(actionsArea.querySelectorAll('button')).find(btn =>
                (btn.innerText || '').trim().toLowerCase() === 'connect'
            );
        }
    }

    // Strategy 4: Click "More" dropdown and look inside
    if (!connectBtn) {
        const moreBtn = Array.from(document.querySelectorAll('button')).find(btn => {
            const label = (btn.getAttribute('aria-label') || btn.innerText || '').trim().toLowerCase();
            return label === 'more' || label.includes('more actions');
        });

        if (moreBtn) {
            moreBtn.click();
            await new Promise(r => setTimeout(r, 1500));

            connectBtn = Array.from(
                document.querySelectorAll('[role="menuitem"], .pvs-overflow-actions-dropdown__option, li.artdeco-dropdown__content-item')
            ).find(item => (item.innerText || '').trim().toLowerCase() === 'connect');
        }
    }

    if (!connectBtn) {
        console.log('LinkedIn Lead Pro: ❌ No Connect button found.');
        chrome.runtime.sendMessage({
            action: "connectResult",
            status: "no_button",
            link: window.location.href.split('?')[0].replace(/\/$/, '')
        });
        return;
    }

    // ---- Click Connect ----
    connectBtn.click();
    await new Promise(r => setTimeout(r, 2000));

    // ---- Handle "How do you know X?" modal ----
    const sendWithoutNote = document.querySelector('button[aria-label="Send without a note"]') ||
        Array.from(document.querySelectorAll('button')).find(b =>
            (b.innerText || '').toLowerCase().includes('send without')
        );

    if (sendWithoutNote) {
        sendWithoutNote.click();
        await new Promise(r => setTimeout(r, 800));
        console.log('LinkedIn Lead Pro: ✅ Connect sent!');
        chrome.runtime.sendMessage({
            action: "connectResult",
            status: "sent",
            link: window.location.href.split('?')[0].replace(/\/$/, '')
        });
    } else {
        // Check if a "Pending" / "Message" state appeared (already connected)
        const pending = document.querySelector('button[aria-label*="Pending"]') ||
                        document.querySelector('button[aria-label*="Message"]');
        console.log('LinkedIn Lead Pro: 🔗 Already connected or pending.');
        chrome.runtime.sendMessage({
            action: "connectResult",
            status: pending ? "already" : "sent",
            link: window.location.href.split('?')[0].replace(/\/$/, '')
        });
    }
}
