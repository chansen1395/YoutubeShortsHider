/**
 * NoShorts — Global enabled-state management backed by chrome.storage.sync.
 *
 * Exposes a simple API that both the content script and popup can use:
 *   NoShortsState.get()            → Promise<boolean>
 *   NoShortsState.set(enabled)     → Promise<void>
 *   NoShortsState.onChange(cb)     → removes listener when called
 */

const NoShortsState = (() => {
    const STORAGE_KEY = 'noShortsEnabled';
    const DEFAULT_ENABLED = true;

    /** Read the current enabled state. */
    async function get() {
        try {
            const result = await chrome.storage.sync.get({ [STORAGE_KEY]: DEFAULT_ENABLED });
            return !!result[STORAGE_KEY];
        } catch (e) {
            console.warn('[NoShorts] storage.get failed, defaulting to enabled', e);
            return DEFAULT_ENABLED;
        }
    }

    /** Persist a new enabled state. */
    async function set(enabled) {
        try {
            await chrome.storage.sync.set({ [STORAGE_KEY]: !!enabled });
        } catch (e) {
            console.error('[NoShorts] storage.set failed', e);
        }
    }

    /**
     * Register a callback that fires whenever the enabled state changes.
     * Returns a function that removes the listener.
     */
    function onChange(callback) {
        function listener(changes, area) {
            if (area !== 'sync') return;
            if (STORAGE_KEY in changes) {
                callback(!!changes[STORAGE_KEY].newValue);
            }
        }
        chrome.storage.onChanged.addListener(listener);
        return () => chrome.storage.onChanged.removeListener(listener);
    }

    return { get, set, onChange };
})();
