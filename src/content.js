// Z.ai Usage Helper — augments the GLM Coding Plan usage page with data the
// frontend fetches but doesn't render (5h reset time, subscription summary).

const QUOTA_URL = 'https://api.z.ai/api/monitor/usage/quota/limit';
const SUBSCRIPTION_URL = 'https://api.z.ai/api/biz/subscription/list';

const RESET_TIME_REGEX = /Reset Time:\s*(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/;

const MARK_5H = 'zai-ext-5h-reset';
const MARK_SUB = 'zai-ext-subscription';
// Our own injected elements — used to filter self-mutations in the observer.
const OWN_SELECTOR = `[data-${MARK_5H}], [data-${MARK_SUB}]`;

let cachedQuota = null;
let cachedSubscription = null;

// Ticker/observer live on `window` so a re-injected content script (SPA reload,
// bfcache restore) clears the previous ones instead of stacking.
function setupTicker() {
  if (window.__zaiExtTickTimer) clearInterval(window.__zaiExtTickTimer);
  window.__zaiExtTickTimer = setInterval(() => run({ refetch: false }), 60_000);
}

let observer = null;
function setupObserver() {
  if (observer) observer.disconnect();
  observer = new MutationObserver(mutations => {
    // Skip mutations originating from our own elements — otherwise every
    // inject re-triggers run() in a tight loop.
    for (const m of mutations) {
      if (m.target.closest?.(OWN_SELECTOR)) continue;
      if (Array.from(m.addedNodes).some(n => n.nodeType === 1 && (n.matches?.(OWN_SELECTOR) || n.querySelector?.(OWN_SELECTOR)))) continue;
      run({ refetch: false });
      return;
    }
  });
  observer.observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
}

function getAuthHeaders() {
  const token = localStorage.getItem('z-ai-open-platform-token-production');
  if (!token) return null;
  const h = { Authorization: `Bearer ${token}` };
  const org = localStorage.getItem('Bigmodel-Organization');
  const project = localStorage.getItem('Bigmodel-Project');
  if (org) h['bigmodel-organization'] = org;
  if (project) h['bigmodel-project'] = project;
  return h;
}

async function fetchJson(url) {
  const headers = getAuthHeaders();
  if (!headers) return null;
  headers.accept = 'application/json, text/plain, */*';
  const res = await fetch(url, { headers, credentials: 'include' });
  if (!res.ok) return null;
  const data = await res.json();
  if (data && data.success === false) return null;
  return data?.data ?? null;
}

// Interprets the rendered "YYYY-MM-DD HH:MM" string as if it were UTC, so the
// diff against the API timestamp (true UTC) yields the page's tz offset.
function parseResetTime(el) {
  if (!el) return null;
  const m = el.innerText.match(RESET_TIME_REGEX);
  if (!m) return null;
  const [_, y, mo, d, h, mi] = m.map(Number);
  return Date.UTC(y, mo - 1, d, h, mi);
}

function detectTimezoneOffsetMs(weeklyTs, monthlyTs) {
  const cards = findQuotaCards();
  const samples = [];
  if (cards.weekly && weeklyTs) {
    const parsed = parseResetTime(cards.weekly);
    if (parsed !== null) samples.push(parsed - weeklyTs);
  }
  if (cards.monthly && monthlyTs) {
    const parsed = parseResetTime(cards.monthly);
    if (parsed !== null) samples.push(parsed - monthlyTs);
  }
  if (!samples.length) return null;
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
}

const pad = n => String(n).padStart(2, '0');

function formatResetTime(tsMs, offsetMs) {
  let d;
  if (offsetMs != null) {
    d = new Date(tsMs + offsetMs);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  }
  d = new Date(tsMs);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatCountdown(targetTsMs) {
  const delta = targetTsMs - Date.now();
  const totalMin = Math.floor(Math.abs(delta) / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  let text;
  if (h > 0) text = `${h}h ${m}m`;
  else if (m > 0) text = `${m}m`;
  else text = delta > 0 ? 'less than a minute' : 'just now';
  if (delta <= 0) text = `reset ${h > 0 ? h + 'h ' : ''}${m}m ago`;
  return text;
}

function findQuotaCards() {
  const result = { five: null, weekly: null, monthly: null };
  for (const li of document.querySelectorAll('li')) {
    const title = li.firstElementChild?.innerText?.trim();
    if (!title) continue;
    if (title === '5 Hours Quota') result.five = li;
    else if (title === 'Weekly Quota') result.weekly = li;
    else if (title.startsWith('Total Monthly Web Search')) result.monthly = li;
  }
  return result;
}

function setTextIfChanged(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

function inject5hReset(formattedTime, nextResetTs) {
  const li = findQuotaCards().five;
  if (!li) return false;

  let wrapper = li.querySelector(`[data-${MARK_5H}]`);
  let mainSpan, cdSpan;
  if (!wrapper) {
    wrapper = document.createElement('div');
    wrapper.className = 'mt-[14px] text-[#8D8E99] text-[14px] font-normal leading-[22px]';
    wrapper.setAttribute(`data-${MARK_5H}`, '1');
    mainSpan = document.createElement('span');
    cdSpan = document.createElement('span');
    cdSpan.className = 'zai-ext-countdown';
    wrapper.append(mainSpan, cdSpan);
    li.appendChild(wrapper);
  } else {
    mainSpan = wrapper.firstElementChild;
    cdSpan = mainSpan?.nextElementSibling;
  }
  setTextIfChanged(mainSpan, `Reset Time: ${formattedTime}`);
  const cdText = typeof nextResetTs === 'number' && !Number.isNaN(nextResetTs)
    ? ` (${formatCountdown(nextResetTs)})`
    : '';
  setTextIfChanged(cdSpan, cdText);
  return true;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

// Returns the same HTML for equal inputs → compare as string to skip writes.
function buildSubscriptionHtml(sub) {
  const priceStr = typeof sub.actualPrice === 'number' && !Number.isNaN(sub.actualPrice)
    ? `$${sub.actualPrice.toFixed(2)}${sub.billingCycle ? ' / ' + sub.billingCycle : ''}`
    : (sub.billingCycle || '—');
  const renewBadge = sub.autoRenew === 1
    ? '<span class="zai-ext-badge zai-ext-badge-auto">auto-renew</span>'
    : '<span class="zai-ext-badge zai-ext-badge-manual">manual</span>';
  return `
    <div class="zai-ext-sub-row"><span class="zai-ext-sub-label">Plan</span>
      <span class="zai-ext-sub-value">${escapeHtml(sub.productName || '—')}</span></div>
    <div class="zai-ext-sub-row"><span class="zai-ext-sub-label">Price</span>
      <span class="zai-ext-sub-value">${escapeHtml(priceStr)}</span></div>
    <div class="zai-ext-sub-row"><span class="zai-ext-sub-label">Renews</span>
      <span class="zai-ext-sub-value">${escapeHtml(sub.nextRenewTime || '—')} ${renewBadge}</span></div>
    <div class="zai-ext-sub-row"><span class="zai-ext-sub-label">Valid</span>
      <span class="zai-ext-sub-value">${escapeHtml(sub.valid || '—')}</span></div>
  `.trim();
}

function injectSubscription(sub) {
  if (!sub) return false;
  const fiveLi = findQuotaCards().five;
  const topSection = fiveLi?.parentElement?.parentElement;
  if (!topSection) return false;

  const html = buildSubscriptionHtml(sub);
  let block = topSection.querySelector(`[data-${MARK_SUB}]`);
  if (!block) {
    block = document.createElement('div');
    block.className = 'zai-ext-subscription';
    block.setAttribute(`data-${MARK_SUB}`, '1');
    block.innerHTML = html;
    topSection.appendChild(block);
  } else if (block.innerHTML !== html) {
    block.innerHTML = html;
  }
  return true;
}

let primaryInFlight = false;
async function run({ refetch = true } = {}) {
  if (!getAuthHeaders()) return false;

  if (refetch && !primaryInFlight) {
    primaryInFlight = true;
    try {
      const [quota, sub] = await Promise.all([
        fetchJson(QUOTA_URL),
        fetchJson(SUBSCRIPTION_URL),
      ]);
      if (quota) cachedQuota = quota;
      if (sub) {
        cachedSubscription = Array.isArray(sub)
          ? sub.find(s => s && s.status === 'VALID') || sub.find(Boolean) || null
          : sub;
      }
    } finally {
      primaryInFlight = false;
    }
  }

  if (cachedQuota?.limits?.length) {
    const five = cachedQuota.limits.find(l => l.unit === 3 && l.type === 'TOKENS_LIMIT') || cachedQuota.limits[0];
    const weekly = cachedQuota.limits.find(l => l.unit === 6) || cachedQuota.limits[1];
    const monthly = cachedQuota.limits.find(l => l.unit === 5) || cachedQuota.limits[2];
    if (five && typeof five.nextResetTime === 'number' && !Number.isNaN(five.nextResetTime)) {
      const offset = detectTimezoneOffsetMs(weekly?.nextResetTime, monthly?.nextResetTime);
      inject5hReset(formatResetTime(five.nextResetTime, offset), five.nextResetTime);
    }
  }
  if (cachedSubscription) injectSubscription(cachedSubscription);
  return true;
}

function start() {
  run({ refetch: true });
  setTimeout(() => run({ refetch: true }), 1500);
  setTimeout(() => run({ refetch: true }), 5000);
  setupTicker();
  setupObserver();
}

start();
