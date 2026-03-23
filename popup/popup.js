(() => {
    'use strict';

    const STORAGE_KEY = 'noShortsEnabled';
    const DEFAULT_ENABLED = true;

    const toggle = document.getElementById('toggle');
    const status = document.getElementById('status');

    // Load initial state
    chrome.storage.sync.get({ [STORAGE_KEY]: DEFAULT_ENABLED }, (result) => {
        const enabled = !!result[STORAGE_KEY];
        toggle.checked = enabled;
        updateStatus(enabled);
    });

    // Handle toggle clicks
    toggle.addEventListener('change', () => {
        const enabled = toggle.checked;
        chrome.storage.sync.set({ [STORAGE_KEY]: enabled });
        updateStatus(enabled);
    });

    // Listen for external changes (e.g. from another popup instance)
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync') return;
        if (STORAGE_KEY in changes) {
            const enabled = !!changes[STORAGE_KEY].newValue;
            toggle.checked = enabled;
            updateStatus(enabled);
        }
    });

    function updateStatus(enabled) {
        if (enabled) {
            status.textContent = 'Shorts are being hidden.';
            status.classList.remove('warn');
        } else {
            status.textContent = 'Extension is paused.';
            status.classList.remove('warn');
        }
    }
})();
