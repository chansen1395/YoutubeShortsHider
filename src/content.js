/**
 * NoShorts — Content script entry point.
 *
 * Responsibilities:
 *   1. Detect the current YouTube surface (home, subscriptions, search, watch).
 *   2. Hide Shorts shelves, individual Shorts entries, and the sidebar link.
 *   3. Re-run on SPA navigations and dynamic DOM mutations.
 *   4. Respond to the global toggle (live enable/disable without reload).
 *   5. Surface lightweight diagnostics when filtering appears to be failing.
 */

(() => {
    'use strict';

    const LOG_PREFIX = '[NoShorts]';
    const HIDE_ATTR = 'data-noshorts-hidden';
    const SCAN_DEBOUNCE_MS = 200;
    const DIAG_INTERVAL_MS = 30_000; // check every 30 s

    let enabled = true;
    let observer = null;
    let scanTimeout = null;
    let hiddenCount = 0;
    let lastUrl = location.href;

    // ---- Route detection ------------------------------------------------------

    function currentSurface() {
        const path = location.pathname;
        if (path === '/' || path === '/feed') return 'home';
        if (path.startsWith('/feed/subscriptions')) return 'subscriptions';
        if (path.startsWith('/results')) return 'search';
        if (path.startsWith('/watch')) return 'watch';
        return 'other';
    }

    // ---- Hiding / unhiding ----------------------------------------------------

    function hideElement(el) {
        if (!el || el.getAttribute(HIDE_ATTR)) return;
        el.setAttribute(HIDE_ATTR, 'true');
        el.style.setProperty('display', 'none', 'important');
        hiddenCount++;
    }

    function unhideAll() {
        document.querySelectorAll(`[${HIDE_ATTR}]`).forEach((el) => {
            el.removeAttribute(HIDE_ATTR);
            el.style.removeProperty('display');
        });
        hiddenCount = 0;
    }

    // ---- Filtering logic per surface ------------------------------------------

    /** Hide the sidebar "Shorts" navigation link (applies on every surface). */
    function filterSidebar() {
        document.querySelectorAll(NoShortsSelectors.SIDEBAR_SHORTS_ENTRY).forEach((link) => {
            // Walk up to the entry-level container
            const entry = link.closest(
                'ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer'
            );
            hideElement(entry || link);
        });
    }

    /** Hide Shorts shelf/section containers on Home, Subscriptions, and Search. */
    function filterShelves() {
        const selector = NoShortsSelectors.SHELF_RENDERERS.join(', ');
        document.querySelectorAll(selector).forEach((shelf) => {
            if (NoShortsSelectors.isShortsShelf(shelf)) {
                hideElement(shelf);
            }
        });
    }

    /**
     * Hide individual video entries that are Shorts.
     * This covers inline Shorts that appear mixed in with regular videos
     * in search results and watch-page recommendations.
     */
    function filterIndividualShorts() {
        const surface = currentSurface();
        // On search and watch surfaces, also hide individual Shorts entries
        if (surface !== 'search' && surface !== 'watch') return;

        const selector = NoShortsSelectors.VIDEO_ENTRIES.join(', ');
        document.querySelectorAll(selector).forEach((entry) => {
            if (entry.getAttribute(HIDE_ATTR)) return; // already handled
            if (NoShortsSelectors.containsShortsLink(entry)) {
                hideElement(entry);
            }
        });
    }

    /** Main filter pass — runs all applicable rules. */
    function runFilters() {
        if (!enabled) return;
        filterSidebar();
        filterShelves();
        filterIndividualShorts();
    }

    // ---- SPA navigation & MutationObserver ------------------------------------

    function scheduleScan() {
        if (scanTimeout) clearTimeout(scanTimeout);
        scanTimeout = setTimeout(() => {
            runFilters();
            scanTimeout = null;
        }, SCAN_DEBOUNCE_MS);
    }

    function startObserver() {
        if (observer) return;
        observer = new MutationObserver((mutations) => {
            // Quick bail: ignore attribute-only mutations that we caused
            const dominated = mutations.every(
                (m) => m.type === 'attributes' && m.attributeName === HIDE_ATTR
            );
            if (dominated) return;
            scheduleScan();
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true,
        });
    }

    function stopObserver() {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        if (scanTimeout) {
            clearTimeout(scanTimeout);
            scanTimeout = null;
        }
    }

    /** Detect YouTube SPA navigations (URL changes without full page reload). */
    function watchForNavigation() {
        // YouTube fires yt-navigate-finish on SPA transitions
        document.addEventListener('yt-navigate-finish', () => {
            if (location.href !== lastUrl) {
                lastUrl = location.href;
                console.info(LOG_PREFIX, 'SPA navigation detected →', currentSurface());
                scheduleScan();
            }
        });

        // Fallback: poll for URL changes in case the custom event doesn't fire
        setInterval(() => {
            if (location.href !== lastUrl) {
                lastUrl = location.href;
                console.info(LOG_PREFIX, 'URL change detected →', currentSurface());
                scheduleScan();
            }
        }, 1000);
    }

    // ---- Diagnostics ----------------------------------------------------------

    function startDiagnostics() {
        setInterval(() => {
            if (!enabled) return;
            const surface = currentSurface();
            if (surface === 'other') return; // not a surface we care about

            if (hiddenCount === 0) {
                console.warn(
                    LOG_PREFIX,
                    `Enabled on "${surface}" but 0 Shorts hidden. ` +
                    'YouTube markup may have changed — check selectors.js.'
                );
                // Set badge to signal possible breakage
                try {
                    chrome.runtime.sendMessage({ type: 'diagnostics', hiddenCount: 0, surface });
                } catch (_) {
                    // No background listener — that's OK in content-script-only mode
                }
            } else {
                console.info(LOG_PREFIX, `${hiddenCount} Shorts hidden on "${surface}".`);
            }
        }, DIAG_INTERVAL_MS);
    }

    // ---- Lifecycle ------------------------------------------------------------

    async function init() {
        enabled = await NoShortsState.get();
        console.info(LOG_PREFIX, enabled ? 'Enabled' : 'Disabled', '— surface:', currentSurface());

        if (enabled) {
            runFilters();
            startObserver();
        }

        // React to toggle changes from the popup (live enable/disable)
        NoShortsState.onChange((newEnabled) => {
            enabled = newEnabled;
            console.info(LOG_PREFIX, enabled ? 'Enabled via toggle' : 'Disabled via toggle');
            if (enabled) {
                runFilters();
                startObserver();
            } else {
                stopObserver();
                unhideAll();
            }
        });

        watchForNavigation();
        startDiagnostics();
    }

    // Kick off
    if (document.body) {
        init();
    } else {
        document.addEventListener('DOMContentLoaded', init);
    }
})();
