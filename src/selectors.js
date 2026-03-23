/**
 * NoShorts — Centralized selector definitions and Shorts detection heuristics.
 *
 * All YouTube-specific selectors live here so markup changes can be fixed in one place.
 * Detection favors semantic anchors (href containing "/shorts/", visible "Shorts" labels)
 * over deep class-chain selectors.
 */

const NoShortsSelectors = (() => {
    // ---- Sidebar / Navigation ------------------------------------------------

    /** Selector for the left-sidebar "Shorts" navigation entry. */
    const SIDEBAR_SHORTS_ENTRY =
        'ytd-guide-entry-renderer a[title="Shorts"], ' +
        'ytd-mini-guide-entry-renderer a[title="Shorts"]';

    // ---- Shelf / Section containers -------------------------------------------

    /**
     * Rich shelf renderer used on Home & Subscriptions to present Shorts rows.
     * We match the shelf container, then verify it actually holds Shorts content.
     */
    const SHELF_RENDERERS = [
        'ytd-rich-shelf-renderer',
        'ytd-reel-shelf-renderer',
    ];

    /** Inline Shorts shelves that sometimes appear in search and recommendations. */
    const REEL_SHELF = 'ytd-reel-shelf-renderer';

    // ---- Individual item containers -------------------------------------------

    /**
     * A single video entry that may be a Short. We determine "is Short" by
     * checking for an anchor whose href contains "/shorts/".
     */
    const VIDEO_ENTRIES = [
        'ytd-rich-item-renderer',
        'ytd-video-renderer',
        'ytd-compact-video-renderer',   // watch-page sidebar recommendations
        'ytd-grid-video-renderer',
    ];

    // ---- Helpers --------------------------------------------------------------

    /** The href substring that reliably identifies a Shorts link. */
    const SHORTS_PATH = '/shorts/';

    /**
     * Returns true if the given element (or one of its children) contains an
     * anchor linking to a /shorts/ URL.
     */
    function containsShortsLink(el) {
        if (!el) return false;
        // The element itself might be the link
        if (el.tagName === 'A' && el.href && el.href.includes(SHORTS_PATH)) return true;
        // Otherwise check descendants
        const link = el.querySelector('a[href*="/shorts/"]');
        return !!link;
    }

    /**
     * Returns true if a shelf/section element is a Shorts shelf based on its
     * title text or inner links.
     */
    function isShortsShelf(el) {
        if (!el) return false;
        // Check for a visible "Shorts" title/label inside the shelf
        const titleEl = el.querySelector(
            '#title, #title-text, .title, [class*="title"] span'
        );
        if (titleEl) {
            const text = (titleEl.textContent || '').trim().toLowerCase();
            if (text === 'shorts') return true;
        }
        // Fallback: does the shelf contain Shorts links?
        return containsShortsLink(el);
    }

    return {
        SIDEBAR_SHORTS_ENTRY,
        SHELF_RENDERERS,
        REEL_SHELF,
        VIDEO_ENTRIES,
        SHORTS_PATH,
        containsShortsLink,
        isShortsShelf,
    };
})();
