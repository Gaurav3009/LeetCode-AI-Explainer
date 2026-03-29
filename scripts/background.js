// background.js — Service Worker
// Opens the side panel when the extension icon is clicked
// Also detects LeetCode tab navigation and notifies the side panel

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// ── Detect navigation to a new LeetCode problem ──────────────────────────────
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Only fire when page is fully loaded and URL is a LeetCode problem
  if (
    changeInfo.status === 'complete' &&
    tab.url?.includes('leetcode.com/problems/')
  ) {
    // Notify the side panel to re-detect problem data
    chrome.runtime.sendMessage({
      type: 'LEETCODE_PAGE_CHANGED',
      tabId: tabId,
      url: tab.url
    }).catch(() => {
      // Side panel may not be open — ignore error
    });
  }
});
