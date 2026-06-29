function waitForElement(selector, timeout = 8000) {
    return new Promise((resolve) => {
        const el = document.querySelector(selector);
        if (el) return resolve(el);

        const observer = new MutationObserver(() => {
            const found = document.querySelector(selector);
            if (found) {
                observer.disconnect();
                resolve(found);
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => { observer.disconnect(); resolve(null); }, timeout);
    });
}

async function extractContactInfo() {
    // Get clean profile URL
    const profileLink = window.location.href
        .split('/overlay/')[0]
        .split('?')[0]
        .replace(/\/$/, '');

    const data = {
        link: profileLink,
        email: 'Not Found',
        phone: 'Not Found',
        website: 'Not Found',
        title: '',
        location: ''
    };

    // Wait for the contact info section to appear in DOM
    await waitForElement('section.pv-contact-info', 10000) ||
    await new Promise(r => setTimeout(r, 5000));

    const pageText = document.body.innerText || '';

    // ---- EMAIL ----
    // Method 1: Find mailto links directly
    const mailtoLinks = document.querySelectorAll('a[href^="mailto:"]');
    if (mailtoLinks.length > 0) {
        data.email = mailtoLinks[0].href.replace('mailto:', '').trim();
    }

    // Method 2: Regex on page text
    if (data.email === 'Not Found') {
        const emailRegex = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
        const emails = pageText.match(emailRegex);
        if (emails) {
            const real = emails.find(e =>
                !e.includes('linkedin.com') &&
                !e.includes('sentry.io') &&
                !e.includes('@2x') &&
                !e.endsWith('.png') &&
                !e.endsWith('.jpg')
            );
            if (real) data.email = real;
        }
    }

    // ---- PHONE ----
    // Method 1: Look for phone number spans in contact info section
    const allSpans = document.querySelectorAll('span.t-14, span.t-black, .pv-contact-info__contact-type span');
    allSpans.forEach(span => {
        const txt = span.innerText.trim();
        if (data.phone === 'Not Found' && /^\+?[\d][\d\s\-\(\)\.]{5,}[\d]$/.test(txt)) {
            data.phone = txt;
        }
    });

    // Method 2: Regex on full page text
    if (data.phone === 'Not Found') {
        const phoneRegex = /(\+?880[\d\s\-]{8,}|\+?1[\s\-]?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{4}|\+[\d]{1,3}[\s\-][\d]{4,})/g;
        const phones = pageText.match(phoneRegex);
        if (phones) data.phone = phones[0].trim();
    }

    // ---- WEBSITE ----
    // Find all anchor tags that are not linkedin/mailto
    const allAnchors = document.querySelectorAll('a[href]');
    allAnchors.forEach(a => {
        if (data.website !== 'Not Found') return;
        const href = a.href || '';
        if (
            href.startsWith('http') &&
            !href.includes('linkedin.com') &&
            !href.includes('mailto:') &&
            !href.includes('javascript:') &&
            !href.includes('licdn.com') &&
            a.innerText.trim().length > 3
        ) {
            data.website = href.split('?')[0].replace(/\/$/, '');
        }
    });

    console.log('LinkedIn Lead Pro — scraped:', data);

    // Send to background
    chrome.runtime.sendMessage({ action: "profileDataFound", data }, (response) => {
        if (chrome.runtime.lastError) {
            console.warn('Send error:', chrome.runtime.lastError.message);
        }
    });
}

// Start after page load
if (document.readyState === 'complete') {
    extractContactInfo();
} else {
    window.addEventListener('load', extractContactInfo);
}
