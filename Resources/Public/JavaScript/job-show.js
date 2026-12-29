/*
 * Copyright (c) 2025-2026 Lufox Digital GmbH
 * SPDX-License-Identifier: GPL-2.0-or-later
 */

/**
 * The result view of a job that is still running:
 *
 * - Fetches the same page every five seconds and copies the status and the progress
 *   text into the open one. Nothing else changes, so the focus, the scroll position
 *   and opened blocks stay.
 * - Stops when the job has ended and says so in the notice; the reload button next to
 *   it shows the result.
 *
 * Loaded by JobController::showAction() as an ES module, not inline: the
 * backend Content Security Policy blocks inline scripts without a nonce.
 */

const INTERVAL = 5000;

const STATUS_ID = 'nrrepurpose-job-status';
const PROGRESS_ID = 'nrrepurpose-job-progress';
const NOTICE_ID = 'nrrepurpose-job-notice';

/** Resolves after the interval; in a hidden page not before the page is shown again. */
async function nextRound() {
    await new Promise((resolve) => {
        setTimeout(resolve, INTERVAL);
    });
    if (document.hidden) {
        await new Promise((resolve) => {
            document.addEventListener('visibilitychange', resolve, { once: true });
        });
    }
}

async function fetchPage() {
    const response = await fetch(window.location.href);
    return new DOMParser().parseFromString(await response.text(), 'text/html');
}

/** Copies the state of the fetched page; false when that page shows an ended job. */
function update(page, status, progress) {
    const newStatus = page.getElementById(STATUS_ID);
    if (!newStatus) {
        // Not the result view, for example an error page or the login form.
        return true;
    }
    // The badge is a live region: written only when the status differs, or a
    // screen reader could announce the same status every round.
    if (status.textContent !== newStatus.textContent) {
        status.className = newStatus.className;
        status.textContent = newStatus.textContent;
    }
    // Only a running job has progress.
    const newProgress = page.getElementById(PROGRESS_ID);
    progress.textContent = newProgress?.textContent ?? '';
    return newProgress !== null;
}

async function init() {
    const status = document.getElementById(STATUS_ID);
    const progress = document.getElementById(PROGRESS_ID);
    const notice = document.getElementById(NOTICE_ID);
    if (!status || !progress || !notice) {
        return;
    }
    let running = true;
    while (running) {
        await nextRound();
        try {
            running = update(await fetchPage(), status, progress);
        } catch {
            // The request failed: the page stays as it is, the next round asks again.
        }
    }
    notice.textContent = notice.dataset.endedMessage;
}

// The module may be evaluated before the page is parsed.
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
