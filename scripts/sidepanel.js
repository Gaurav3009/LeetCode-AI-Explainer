// sidepanel.js — Side Panel Logic
// Handles: login, GitHub PAT storage, LeetCode data detection, API calls

const API_BASE = 'http://localhost:8081';

// ── DOM refs ────────────────────────────────────────────────────────────────
const loginScreen       = document.getElementById('loginScreen');
const mainScreen        = document.getElementById('mainScreen');
const patInput          = document.getElementById('patInput');
const loginBtn          = document.getElementById('loginBtn');
const loginError        = document.getElementById('loginError');
const userBadge         = document.getElementById('userBadge');
const githubUser        = document.getElementById('githubUser');
const logoutBtn         = document.getElementById('logoutBtn');
const notLeetcode       = document.getElementById('notLeetcode');
const problemSection    = document.getElementById('problemSection');
const problemNameDisplay= document.getElementById('problemNameDisplay');
const languageDisplay   = document.getElementById('languageDisplay');
const codeStatusDot     = document.getElementById('codeStatusDot');
const codeStatusText    = document.getElementById('codeStatusText');
const explainBtn        = document.getElementById('explainBtn');
const explainBtnText    = document.getElementById('explainBtnText');
const resultSection     = document.getElementById('resultSection');
const successBanner     = document.getElementById('successBanner');
const repoLink          = document.getElementById('repoLink');
const resultBox         = document.getElementById('resultBox');
const resetBtn          = document.getElementById('resetBtn');

// ── State ────────────────────────────────────────────────────────────────────
let currentData = null;

// ── Init ─────────────────────────────────────────────────────────────────────
(async () => {
  const { githubToken, githubUsername } = await chrome.storage.local.get(['githubToken', 'githubUsername']);
  if (githubToken && githubUsername) {
    showMainScreen(githubUsername);
    detectLeetCodeData();
  } else {
    showLoginScreen();
  }
})();

// ── Auto-refresh when user navigates to a new LeetCode problem ───────────────
chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'LEETCODE_PAGE_CHANGED') {
    // Immediately show loading feedback
    codeStatusDot.className    = 'status-dot orange';
    codeStatusText.textContent = 'New problem detected, loading...';
    problemNameDisplay.textContent = '—';
    languageDisplay.textContent    = '—';
    explainBtn.disabled = true;
    resultSection.style.display  = 'none';
    successBanner.style.display  = 'none';
    currentData = null;

    // Wait for Monaco editor to fully render before scraping
    setTimeout(() => {
      detectLeetCodeData();
    }, 2000);
  }
});

// ── LOGIN ─────────────────────────────────────────────────────────────────────
loginBtn.addEventListener('click', async () => {
  const token = patInput.value.trim();
  if (!token) return;

  setLoginLoading(true);
  loginError.style.display = 'none';

  try {
    const res = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json'
      }
    });

    if (!res.ok) throw new Error('Invalid token');

    const user = await res.json();
    await chrome.storage.local.set({ githubToken: token, githubUsername: user.login });
    showMainScreen(user.login);
    detectLeetCodeData();
  } catch (e) {
    loginError.style.display = 'block';
  } finally {
    setLoginLoading(false);
  }
});

// ── LOGOUT ────────────────────────────────────────────────────────────────────
logoutBtn.addEventListener('click', async () => {
  await chrome.storage.local.remove(['githubToken', 'githubUsername']);
  patInput.value = '';
  showLoginScreen();
});

// ── DETECT LEETCODE DATA ──────────────────────────────────────────────────────
async function detectLeetCodeData() {
  // Reset UI
  resultSection.style.display  = 'none';
  successBanner.style.display  = 'none';
  currentData = null;
  explainBtn.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isLeetCode = tab?.url?.includes('leetcode.com/problems/');

    if (!isLeetCode) {
      notLeetcode.style.display    = 'block';
      problemSection.style.display = 'none';
      return;
    }

    notLeetcode.style.display    = 'none';
    problemSection.style.display = 'block';

    // Ask content script for data
    const data = await chrome.tabs.sendMessage(tab.id, { type: 'GET_LEETCODE_DATA' });
    currentData = { ...data, tabId: tab.id };

    // Update UI
    problemNameDisplay.textContent = data.problemName || 'Unknown';
    languageDisplay.textContent    = data.language    || 'Unknown';

    if (data.code && data.code.trim().length > 10) {
      codeStatusDot.className    = 'status-dot green';
      codeStatusText.textContent = `Code detected (${data.code.split('\n').length} lines)`;
      explainBtn.disabled = false;
    } else {
      codeStatusDot.className    = 'status-dot red';
      codeStatusText.textContent = 'No code found — write your solution first';
      explainBtn.disabled = true;
    }
  } catch (e) {
    codeStatusDot.className    = 'status-dot red';
    codeStatusText.textContent = 'Could not read page — try refreshing';
  }
}

// ── EXPLAIN ───────────────────────────────────────────────────────────────────
explainBtn.addEventListener('click', async () => {
  if (!currentData) return;

  const { githubToken, githubUsername } = await chrome.storage.local.get(['githubToken', 'githubUsername']);

  setExplainLoading(true);
  resultSection.style.display = 'none';
  successBanner.style.display = 'none';

  try {
    const res = await fetch(`${API_BASE}/chatAsk/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language:    currentData.language,
        code:        currentData.code,
        problem:     currentData.problem,
        problemName: currentData.problemName,
        githubToken: githubToken
      })
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(err || 'Server error');
    }

    const explanation = await res.text();

    // Show result
    resultBox.textContent       = explanation;
    resultSection.style.display = 'block';

    // Show success banner with repo link
    repoLink.href               = `https://github.com/${githubUsername}/leetcode-solution-explanations`;
    successBanner.style.display = 'flex';

    // Scroll to result
    resultSection.scrollIntoView({ behavior: 'smooth' });

  } catch (e) {
    codeStatusDot.className    = 'status-dot red';
    codeStatusText.textContent = `Error: ${e.message}`;
  } finally {
    setExplainLoading(false);
  }
});

// ── RESET ─────────────────────────────────────────────────────────────────────
resetBtn.addEventListener('click', () => {
  resultSection.style.display = 'none';
  successBanner.style.display = 'none';
  detectLeetCodeData();
});

// ── HELPERS ───────────────────────────────────────────────────────────────────
function showLoginScreen() {
  loginScreen.classList.add('active');
  mainScreen.classList.remove('active');
  userBadge.textContent = '';
}

function showMainScreen(username) {
  loginScreen.classList.remove('active');
  mainScreen.classList.add('active');
  userBadge.textContent  = `@${username}`;
  githubUser.textContent = `github.com/${username}`;
}

function setLoginLoading(loading) {
  loginBtn.disabled   = loading;
  loginBtn.innerHTML  = loading
    ? '<div class="spinner"></div><span>Connecting...</span>'
    : '<span>Connect GitHub</span>';
}

function setExplainLoading(loading) {
  explainBtn.disabled = loading;
  if (loading) {
    explainBtn.innerHTML = '<div class="spinner"></div><span>Generating explanation...</span>';
  } else {
    explainBtn.innerHTML = '<span id="explainBtnText">✦ Generate Explanation</span>';
  }
}
