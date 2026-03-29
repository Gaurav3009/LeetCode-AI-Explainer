// content.js — Injected into leetcode.com/problems/* pages
// Scrapes problem name, selected language, and code from the editor

function getLeetCodeData() {
  // ── Problem name from URL and page title ──────────────────────────────
  const urlSlug = window.location.pathname.split('/problems/')[1]?.replace(/\/$/, '') || '';
  const problemName = urlSlug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  // ── Problem description ───────────────────────────────────────────────
  const descEl = document.querySelector('[data-track-load="description_content"]');
  const problem = descEl ? descEl.innerText.trim().slice(0, 800) : 'See LeetCode problem page.';

  // ── Language from the language selector button ────────────────────────
  const langSelectors = [
    'button[id*="headlessui-listbox-button"]',
    '.ant-select-selection-item',
    '[data-cy="lang-select"]',
    'button.rounded.text-label-2'
  ];
  let language = 'Unknown';
  for (const sel of langSelectors) {
    const el = document.querySelector(sel);
    if (el && el.innerText.trim()) {
      language = el.innerText.trim();
      break;
    }
  }

  // ── Code from Monaco editor ───────────────────────────────────────────
  let code = '';
  // Try Monaco model first (most reliable)
  try {
    const monacoModels = window.monaco?.editor?.getModels?.();
    if (monacoModels && monacoModels.length > 0) {
      code = monacoModels[0].getValue();
    }
  } catch (_) {}

  // Fallback: read visible lines from DOM
  if (!code) {
    const lines = document.querySelectorAll('.view-line');
    if (lines.length > 0) {
      code = Array.from(lines).map(l => l.innerText).join('\n');
    }
  }

  return { problemName, problem, language, code };
}

// Listen for messages from the side panel
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'GET_LEETCODE_DATA') {
    sendResponse(getLeetCodeData());
  }
  return true;
});
