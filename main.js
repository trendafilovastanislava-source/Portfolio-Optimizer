import Chart from 'chart.js/auto';

// Comprehensive Stock Meta Database
const STOCK_METADATA = {
  AAPL: 'Apple Inc.',
  MSFT: 'Microsoft Corp.',
  NVDA: 'NVIDIA Corp.',
  GOOGL: 'Alphabet Inc.',
  AMZN: 'Amazon.com Inc.',
  META: 'Meta Platforms Inc.',
  TSLA: 'Tesla Inc.',
  AMD: 'Advanced Micro Devices',
  ARM: 'Arm Holdings plc',
  SMCI: 'Super Micro Computer',
  AVGO: 'Broadcom Inc.',
  NFLX: 'Netflix Inc.',
  V: 'Visa Inc.',
  CAT: 'Caterpillar Inc.',
  UNH: 'UnitedHealth Group Inc.',
  JPM: 'JPMorgan Chase & Co.',
  BAC: 'Bank of America',
  GS: 'Goldman Sachs Group',
  MS: 'Morgan Stanley',
  C: 'Citigroup Inc.',
  WFC: 'Wells Fargo & Co.',
  BLK: 'BlackRock Inc.',
  JNJ: 'Johnson & Johnson',
  PG: 'Procter & Gamble Co.',
  KO: 'The Coca-Cola Company',
  PEP: 'PepsiCo Inc.',
  WMT: 'Walmart Inc.',
  COST: 'Costco Wholesale Corp.',
  MCD: "McDonald's Corp.",
  ABT: 'Abbott Laboratories',
  XOM: 'Exxon Mobil Corp.',
  CVX: 'Chevron Corp.',
  COP: 'ConocoPhillips',
  SLB: 'Schlumberger N.V.',
  EOG: 'EOG Resources Inc.',
  MPC: 'Marathon Petroleum',
  VLO: 'Valero Energy Corp.',
  PLTR: 'Palantir Technologies',
  COIN: 'Coinbase Global Inc.',
  SPY: 'SPDR S&P 500 ETF Trust (Benchmark)'
};

// Expanded high-contrast color palette for dynamic asset counts
const ASSET_COLORS = [
  '#2563eb', // Blue
  '#059669', // Emerald
  '#d97706', // Amber
  '#7c3aed', // Purple
  '#e11d48', // Rose
  '#0891b2', // Cyan
  '#4f46e5', // Indigo
  '#ca8a04', // Yellow-gold
  '#be185d', // Pink
  '#0d9488', // Teal
  '#65a30d', // Lime
  '#9333ea', // Violet
  '#ea580c', // Orange
  '#0284c7'  // Sky
];

function getAssetColor(index) {
  return ASSET_COLORS[index % ASSET_COLORS.length];
}

// App State
let currentPipelineData = null;
let activeMatrixMode = 'corr'; // 'corr' or 'cov'
let allocationChartInstance = null;
let volatilityChartInstance = null;
let performanceChartInstance = null;
let rollingCorrChartInstance = null;
let rollingSharpeChartInstance = null;
let rollingBetaChartInstance = null;
let currentLookback = '6month';

const LOOKBACK_LABELS = {
  '1month': '1M',
  '3month': '3M',
  '6month': '6M',
  '1year': '1Y',
  '2year': '2Y'
};

// DOM Elements
const form = document.getElementById('portfolio-form');
const candidateTickersInput = document.getElementById('candidate-tickers');
const candidateChipsPreview = document.getElementById('candidate-chips-preview');
const tickerCountBadge = document.getElementById('ticker-count-badge');
const loadingSpinner = document.getElementById('loading-spinner');
const loadingStatusText = document.getElementById('loading-status-text');
const dataModeBadge = document.getElementById('data-mode-badge');
const toggleConfigBtn = document.getElementById('toggle-config-btn');
const apiConfigPanel = document.getElementById('api-config-panel');
const quickPresetBtn = document.getElementById('quick-preset-btn');
const presetsDrawer = document.getElementById('presets-drawer');
const lookbackControl = document.getElementById('lookback-control');

// Threshold Inputs
const rsiMaxInput = document.getElementById('rsi-max-threshold');
const macdHistMinInput = document.getElementById('macd-hist-threshold');
const rsiPeriodInput = document.getElementById('rsi-period');
const macdParamsInput = document.getElementById('macd-params');

// Matrix Toggle Buttons
const showCorrBtn = document.getElementById('show-corr-btn');
const showCovBtn = document.getElementById('show-cov-btn');
const reGenerateAiBtn = document.getElementById('re-generate-ai-btn');

// Initialize event listeners on page load
document.addEventListener('DOMContentLoaded', () => {
  loadSavedApiKeys();
  setupUIHandlers();
  updateCandidateChips();
  // Run initial quantitative screening & optimization pipeline
  runQuantitativeScreeningPipeline();
});

function loadSavedApiKeys() {
  const savedTwelveDataKey = localStorage.getItem('twelvedata_key') || '';
  const savedOpenRouterKey = localStorage.getItem('openrouter_key') || '';

  const twelveDataInput = document.getElementById('twelvedata-key');
  const openRouterInput = document.getElementById('openrouter-key');

  if (twelveDataInput && savedTwelveDataKey) {
    twelveDataInput.value = savedTwelveDataKey;
  }
  if (openRouterInput && savedOpenRouterKey) {
    openRouterInput.value = savedOpenRouterKey;
  }
  updateKeySavedStatusBadge();
}

function saveApiKeys(tdKey, orKey) {
  if (tdKey) {
    localStorage.setItem('twelvedata_key', tdKey);
  } else {
    localStorage.removeItem('twelvedata_key');
  }

  if (orKey) {
    localStorage.setItem('openrouter_key', orKey);
  } else {
    localStorage.removeItem('openrouter_key');
  }
  updateKeySavedStatusBadge();
}

function updateKeySavedStatusBadge() {
  const tdKey = localStorage.getItem('twelvedata_key');
  const orKey = localStorage.getItem('openrouter_key');
  const statusEl = document.getElementById('key-saved-status');

  if (!statusEl) return;

  if (tdKey || orKey) {
    const savedList = [];
    if (tdKey) savedList.push('Twelve Data');
    if (orKey) savedList.push('OpenRouter/Gemini');
    statusEl.innerHTML = `🔒 Saved in browser storage: <strong>${savedList.join(', ')}</strong>`;
    statusEl.style.color = 'var(--emerald-600)';
  } else {
    statusEl.innerHTML = `🔒 No keys saved yet. Enter keys above to auto-remember them.`;
    statusEl.style.color = 'var(--slate-500)';
  }
}

// Parse comma/whitespace separated candidate tickers
function parseCandidateTickers(rawString) {
  if (!rawString) return [];
  const parts = rawString.split(/[\s,]+/);
  const cleaned = [];
  const seen = new Set();

  for (const p of parts) {
    const t = p.trim().toUpperCase().replace(/[^A-Z0-9.\-]/g, '');
    if (t && !seen.has(t)) {
      seen.add(t);
      cleaned.push(t);
    }
  }
  return cleaned;
}

function updateCandidateChips() {
  const tickers = parseCandidateTickers(candidateTickersInput.value);
  const count = tickers.length;

  if (tickerCountBadge) {
    if (count >= 6 && count <= 8) {
      tickerCountBadge.textContent = `${count} Candidates (6–8 Target)`;
      tickerCountBadge.style.color = 'var(--primary)';
      tickerCountBadge.style.background = 'var(--primary-light)';
    } else if (count > 0 && (count < 6 || count > 8)) {
      tickerCountBadge.textContent = `${count} Candidates (Recommend 6–8)`;
      tickerCountBadge.style.color = 'var(--amber-600)';
      tickerCountBadge.style.background = 'var(--amber-100)';
    } else {
      tickerCountBadge.textContent = `0 Candidates`;
      tickerCountBadge.style.color = 'var(--slate-500)';
      tickerCountBadge.style.background = 'var(--slate-100)';
    }
  }

  const funnelCandCount = document.getElementById('funnel-candidates-count');
  if (funnelCandCount) {
    funnelCandCount.textContent = `${count} Stock${count === 1 ? '' : 's'}`;
  }

  if (!candidateChipsPreview) return;

  if (count === 0) {
    candidateChipsPreview.innerHTML = '<span class="field-hint">Enter 6–8 ticker symbols separated by commas (e.g. AAPL, MSFT, JPM, JNJ, XOM, PG, NVDA, KO)</span>';
    return;
  }

  let html = '';
  tickers.forEach(ticker => {
    const name = STOCK_METADATA[ticker] || 'Equity';
    html += `
      <span class="candidate-chip-tag">
        <strong>${ticker}</strong>
        <span class="company-name">${name}</span>
      </span>
    `;
  });

  candidateChipsPreview.innerHTML = html;
}

function parseMACDParams(paramStr) {
  const defaultParams = { fast: 12, slow: 26, signal: 9 };
  if (!paramStr) return defaultParams;
  const parts = paramStr.split(/[\s,]+/).map(Number).filter(n => !isNaN(n) && n > 0);
  return {
    fast: parts[0] || defaultParams.fast,
    slow: parts[1] || defaultParams.slow,
    signal: parts[2] || defaultParams.signal
  };
}

function setupUIHandlers() {
  // Clear Keys Button
  const clearKeysBtn = document.getElementById('clear-keys-btn');
  if (clearKeysBtn) {
    clearKeysBtn.addEventListener('click', () => {
      localStorage.removeItem('twelvedata_key');
      localStorage.removeItem('openrouter_key');
      document.getElementById('twelvedata-key').value = '';
      document.getElementById('openrouter-key').value = '';
      updateKeySavedStatusBadge();
      alert('Saved API keys have been cleared from your browser.');
    });
  }

  // Auto-save keys on input changes
  document.getElementById('twelvedata-key')?.addEventListener('input', (e) => {
    saveApiKeys(e.target.value.trim(), document.getElementById('openrouter-key').value.trim());
  });

  document.getElementById('openrouter-key')?.addEventListener('input', (e) => {
    saveApiKeys(document.getElementById('twelvedata-key').value.trim(), e.target.value.trim());
  });

  // Candidate tickers live chips update
  candidateTickersInput?.addEventListener('input', () => {
    updateCandidateChips();
  });

  // Lookback Period Buttons
  lookbackControl?.addEventListener('click', (e) => {
    if (e.target.tagName === 'BUTTON') {
      const selectedValue = e.target.getAttribute('data-value');
      if (selectedValue && selectedValue !== currentLookback) {
        lookbackControl.querySelectorAll('.segment').forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        currentLookback = selectedValue;
        runQuantitativeScreeningPipeline();
      }
    }
  });

  // Test Universes (Day 2 Validation Suite)
  const universeABtn = document.getElementById('btn-universe-a');
  const universeBBtn = document.getElementById('btn-universe-b');
  const universeCBtn = document.getElementById('btn-universe-c');
  const runAllAuditBtn = document.getElementById('btn-run-all-audit');
  const closeAuditBtn = document.getElementById('close-audit-btn');

  function setActiveTestUniverseBtn(btn) {
    document.querySelectorAll('.test-universe-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
  }

  universeABtn?.addEventListener('click', () => {
    setActiveTestUniverseBtn(universeABtn);
    candidateTickersInput.value = 'AAPL, NVDA, AMZN, META, JPM, JNJ, KO, XOM';
    updateCandidateChips();
    runQuantitativeScreeningPipeline();
  });

  universeBBtn?.addEventListener('click', () => {
    setActiveTestUniverseBtn(universeBBtn);
    candidateTickersInput.value = 'MSFT, GOOGL, AVGO, COST, V, PG, CAT, CVX';
    updateCandidateChips();
    runQuantitativeScreeningPipeline();
  });

  universeCBtn?.addEventListener('click', () => {
    setActiveTestUniverseBtn(universeCBtn);
    candidateTickersInput.value = 'AMZN, NFLX, AMD, JPM, GS, UNH, WMT, XOM';
    updateCandidateChips();
    runQuantitativeScreeningPipeline();
  });

  runAllAuditBtn?.addEventListener('click', () => {
    runMultiUniverseAudit();
  });

  closeAuditBtn?.addEventListener('click', () => {
    document.getElementById('multi-universe-audit-section')?.classList.add('hidden');
  });

  // Toggle API config drawer
  toggleConfigBtn?.addEventListener('click', () => {
    apiConfigPanel?.classList.toggle('hidden');
  });

  // Quick Preset Drawer Toggle
  quickPresetBtn?.addEventListener('click', () => {
    presetsDrawer?.classList.toggle('hidden');
  });

  // Preset Buttons Click Handler
  presetsDrawer?.addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (chip) {
      const tickers = chip.getAttribute('data-tickers');
      if (tickers && candidateTickersInput) {
        candidateTickersInput.value = tickers;
        updateCandidateChips();
        presetsDrawer.classList.add('hidden');
        runQuantitativeScreeningPipeline();
      }
    }
  });

  // Form Submission
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    runQuantitativeScreeningPipeline();
  });

  // Matrix Mode Toggles
  showCorrBtn?.addEventListener('click', () => {
    if (activeMatrixMode !== 'corr') {
      activeMatrixMode = 'corr';
      showCorrBtn.classList.add('active');
      showCovBtn.classList.remove('active');
      if (currentPipelineData?.portfolioData) {
        renderMatrixTable(currentPipelineData.portfolioData);
      }
    }
  });

  showCovBtn?.addEventListener('click', () => {
    if (activeMatrixMode !== 'cov') {
      activeMatrixMode = 'cov';
      showCovBtn.classList.add('active');
      showCorrBtn.classList.remove('active');
      if (currentPipelineData?.portfolioData) {
        renderMatrixTable(currentPipelineData.portfolioData);
      }
    }
  });

  // AI Regenerate Button
  reGenerateAiBtn?.addEventListener('click', () => {
    if (currentPipelineData) {
      const openRouterKey = document.getElementById('openrouter-key').value.trim();
      generateAIBrief(currentPipelineData, openRouterKey);
    }
  });
}

// =========================================================
// QUANTITATIVE INDICATOR CALCULATIONS IN JAVASCRIPT
// =========================================================

/**
 * Calculates standard Wilder-style Relative Strength Index (RSI).
 * @param {Array<number>} prices - Array of chronological close prices.
 * @param {number} period - RSI smoothing lookback (default 14).
 * @returns {number|null} Latest RSI value [0 - 100].
 */
function calculateRSI(prices, period = 14) {
  if (!prices || prices.length <= period) return null;

  const changes = [];
  for (let i = 1; i < prices.length; i++) {
    changes.push(prices[i] - prices[i - 1]);
  }

  if (changes.length < period) return null;

  // First average gain and loss (SMA over initial period)
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 0; i < period; i++) {
    const chg = changes[i];
    if (chg > 0) gainSum += chg;
    else lossSum += Math.abs(chg);
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  // Subsequent smoothed values (Wilder's Smoothing)
  for (let i = period; i < changes.length; i++) {
    const chg = changes[i];
    const gain = chg > 0 ? chg : 0;
    const loss = chg < 0 ? Math.abs(chg) : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  const rsi = 100 - (100 / (1 + rs));
  return Number(rsi.toFixed(2));
}

/**
 * Calculates Exponential Moving Average (EMA).
 * @param {Array<number>} values - Array of values.
 * @param {number} period - EMA period.
 * @returns {Array<number|null>} Array of EMA values matching input length.
 */
function calculateEMA(values, period) {
  if (!values || values.length < period) return [];
  const k = 2 / (period + 1);
  const emaArr = new Array(values.length).fill(null);

  // Initial SMA for first `period` elements
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += values[i];
  }
  let prevEma = sum / period;
  emaArr[period - 1] = prevEma;

  for (let i = period; i < values.length; i++) {
    const currEma = (values[i] - prevEma) * k + prevEma;
    emaArr[i] = currEma;
    prevEma = currEma;
  }
  return emaArr;
}

/**
 * Calculates MACD Line, Signal Line, and MACD Histogram.
 * MACD Line = Fast EMA - Slow EMA
 * Signal Line = Signal EMA of MACD Line
 * MACD Histogram = MACD Line - Signal Line
 * @param {Array<number>} prices - Chronological close prices.
 * @param {number} fastPeriod - Fast EMA period (default 12).
 * @param {number} slowPeriod - Slow EMA period (default 26).
 * @param {number} signalPeriod - Signal EMA period (default 9).
 * @returns {Object} Latest macd, signal, and macdHistogram.
 */
function calculateMACD(prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
  if (!prices || prices.length < slowPeriod + signalPeriod) {
    return { macd: null, signal: null, macdHistogram: null };
  }

  const fastEMA = calculateEMA(prices, fastPeriod);
  const slowEMA = calculateEMA(prices, slowPeriod);

  // Form MACD Line series where both EMAs exist
  const macdSeries = [];
  for (let i = 0; i < prices.length; i++) {
    if (fastEMA[i] !== null && slowEMA[i] !== null) {
      macdSeries.push(fastEMA[i] - slowEMA[i]);
    }
  }

  if (macdSeries.length < signalPeriod) {
    return { macd: null, signal: null, macdHistogram: null };
  }

  // Signal Line is EMA of the MACD series
  const signalSeries = calculateEMA(macdSeries, signalPeriod);

  const latestMacd = macdSeries[macdSeries.length - 1];
  const latestSignal = signalSeries[signalSeries.length - 1];

  if (latestMacd === null || latestSignal === null || latestSignal === undefined) {
    return { macd: latestMacd, signal: null, macdHistogram: null };
  }

  const latestHistogram = latestMacd - latestSignal;

  return {
    macd: Number(latestMacd.toFixed(4)),
    signal: Number(latestSignal.toFixed(4)),
    macdHistogram: Number(latestHistogram.toFixed(4))
  };
}

// Compute pairwise daily return correlation lookup between any two candidate symbols
function computePairwiseCorrelations(candidates, priceDataMap) {
  const returnsMap = {};
  const meanMap = {};
  const volMap = {};

  for (const ticker of candidates) {
    const prices = priceDataMap[ticker] || [];
    const retArr = [];
    for (let t = 1; t < prices.length; t++) {
      retArr.push((prices[t].close - prices[t - 1].close) / (prices[t - 1].close || 1));
    }
    returnsMap[ticker] = retArr;
    const mean = retArr.length > 0 ? retArr.reduce((a, b) => a + b, 0) / retArr.length : 0;
    meanMap[ticker] = mean;

    let sumSq = 0;
    for (let t = 0; t < retArr.length; t++) {
      sumSq += Math.pow(retArr[t] - mean, 2);
    }
    const sampleVar = retArr.length > 1 ? sumSq / (retArr.length - 1) : 0;
    volMap[ticker] = Math.sqrt(sampleVar);
  }

  const corrMap = {};
  for (const t1 of candidates) {
    corrMap[t1] = {};
    for (const t2 of candidates) {
      if (t1 === t2) {
        corrMap[t1][t2] = 1.0;
        continue;
      }
      const r1 = returnsMap[t1];
      const r2 = returnsMap[t2];
      const n = Math.min(r1.length, r2.length);
      if (n < 2) {
        corrMap[t1][t2] = 0;
        continue;
      }
      let covSum = 0;
      for (let t = 0; t < n; t++) {
        covSum += (r1[t] - meanMap[t1]) * (r2[t] - meanMap[t2]);
      }
      const cov = covSum / (n - 1);
      const denom = (volMap[t1] || 0.0001) * (volMap[t2] || 0.0001);
      corrMap[t1][t2] = denom > 0 ? Math.max(-1, Math.min(1, cov / denom)) : 0;
    }
  }

  return corrMap;
}

// =========================================================
// RETURN-ORIENTED MULTI-FACTOR PORTFOLIO OPTIMIZER (JAVASCRIPT)
// =========================================================

/**
 * Generates all combinations of size k from an array
 */
function getCombinations(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const head = arr[0];
  const tail = arr.slice(1);
  const withHead = getCombinations(tail, k - 1).map(c => [head, ...c]);
  const withoutHead = getCombinations(tail, k);
  return [...withHead, ...withoutHead];
}

/**
 * Applies a maximum position constraint (e.g. 40%) to raw weights and iteratively
 * redistributes the excess weight proportionally to uncapped assets until sum = 1.0.
 */
function applyCappedWeights(rawWeights, maxCap = 0.40) {
  const n = rawWeights.length;
  if (n === 0) return [];
  // If equal weight would exceed or equal maxCap (e.g. n <= 2), distribute equally
  if (1 / n >= maxCap) {
    return new Array(n).fill(1 / n);
  }

  let weights = [...rawWeights];
  const capped = new Array(n).fill(false);
  let hasCapped = true;
  let iterations = 0;

  while (hasCapped && iterations < 20) {
    hasCapped = false;
    iterations++;
    let excessWeight = 0;
    let uncappedWeightSum = 0;

    for (let i = 0; i < n; i++) {
      if (!capped[i] && weights[i] > maxCap) {
        excessWeight += weights[i] - maxCap;
        weights[i] = maxCap;
        capped[i] = true;
        hasCapped = true;
      }
    }

    for (let i = 0; i < n; i++) {
      if (!capped[i]) {
        uncappedWeightSum += weights[i];
      }
    }

    if (excessWeight > 0 && uncappedWeightSum > 0) {
      for (let i = 0; i < n; i++) {
        if (!capped[i]) {
          weights[i] += excessWeight * (weights[i] / uncappedWeightSum);
        }
      }
    }
  }

  // Renormalize to ensure exact 1.0 sum
  const sumW = weights.reduce((a, b) => a + b, 0);
  return sumW > 0 ? weights.map(w => w / sumW) : new Array(n).fill(1 / n);
}

/**
 * Computes Return-Aware Risk-Adjusted Portfolio Weights for a set of assets.
 * 
 * METHODOLOGY:
 * 1. Primary Driver: Historical Annualized Return (CAGR) and Sharpe Ratio quality.
 * 2. Secondary Risk Adjustment: Volatility damping (sub-linear, sigma^-0.30) to prevent excessive risk
 *    without penalizing superior high-growth assets.
 * 3. Handles all return regimes gracefully (positive returns improve weight, negative returns reduce weight,
 *    while ensuring all selected assets receive a valid positive weight).
 * 4. Strictly enforces a maximum individual position weight of 40% (maxCap = 0.40) and sums to 100.0%.
 */
function computeReturnAwareWeights(tickers, assetMetrics, maxCap = 0.40) {
  const n = tickers.length;
  if (n === 0) return { rawWeights: [], cappedWeights: [] };
  if (n === 1) return { rawWeights: [1.0], cappedWeights: [1.0] };

  // Calculate raw scores based primarily on return (CAGR) and Sharpe quality
  const rawScores = tickers.map(ticker => {
    const m = assetMetrics[ticker] || {};
    const cagr = m.cagr ?? 0;
    const sharpe = m.sharpe ?? 0;
    const vol = Math.max(0.05, m.volatility || m.vol || 0.20);

    // Monotonic exponential return & Sharpe factor ensuring strictly positive score for all assets
    // Positive returns improve score; negative returns reduce score
    const returnSharpeFactor = Math.exp(3.0 * cagr + 0.5 * Math.max(-1.5, Math.min(3.0, sharpe)));
    
    // Sub-linear risk adjustment (volatility damping)
    const riskDamping = Math.pow(0.20 / vol, 0.30);

    return returnSharpeFactor * riskDamping;
  });

  const sumScore = rawScores.reduce((a, b) => a + b, 0) || 1;
  const rawWeights = rawScores.map(s => s / sumScore);
  const cappedWeights = applyCappedWeights(rawWeights, maxCap);

  return { rawWeights, cappedWeights };
}

/**
 * Optimizes portfolio selection from technically eligible survivors (3–5 stocks).
 * 
 * RETURN-ORIENTED PORTFOLIO SELECTION OBJECTIVES:
 * 1. Historical Annualized Return (CAGR): PRIMARY (55% selection weight)
 * 2. Sharpe Ratio / Risk-Adjusted Quality: SECONDARY (25% selection weight)
 * 3. Cross-Asset Correlation / Diversification: TERTIARY (20% selection weight)
 * 4. Volatility: RISK CONSTRAINT ONLY (mild runaway risk penalty, not a primary objective)
 * 
 * NEGATIVE RETURN HANDLING:
 * - Does NOT automatically exclude a technically eligible stock simply because its historical return is negative.
 * - Positive returns improve portfolio score; negative returns reduce portfolio score.
 * - If at least 3 technically eligible stocks exist, a valid 3–5 stock portfolio is ALWAYS formed.
 * - Expected Annual Return is calculated directly as SUM(w_i * r_i) without artificial multipliers or constants.
 */
function performDiversificationAwareSelection(eligibleCandidates, corrMap, priceDataMap, targetMin = 3, targetMax = 5) {
  const eligibleCount = eligibleCandidates.length;

  if (eligibleCount < targetMin) {
    return {
      selectedStocks: [],
      excludedEligibleStocks: eligibleCandidates.map(c => ({
        ...c,
        selectionStatus: 'ELIGIBLE_INSUFFICIENT',
        selectionReason: `Eligible candidate (requires at least ${targetMin} candidate assets to construct a portfolio)`
      })),
      optimalPortfolioMetrics: null,
      evaluatedPortfoliosCount: 0
    };
  }

  // Extract dates and timeline from candidate price data
  const sampleTicker = eligibleCandidates[0].ticker;
  const samplePrices = priceDataMap[sampleTicker] || [];
  const dates = samplePrices.map(b => b.date);
  const numDays = dates.length;
  const numReturns = numDays - 1;

  const startDate = dates[0];
  const endDate = dates[dates.length - 1];
  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();
  const calendarDays = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
  const years = calendarDays / 365.25;

  // 1. Precompute individual asset historical annualized returns, sample volatilities, Sharpe ratios, and pool correlations
  const assetMetrics = {};
  for (const cand of eligibleCandidates) {
    const ticker = cand.ticker;
    const bars = priceDataMap[ticker] || [];
    const closePrices = bars.map(b => b.close);
    const retArr = [];
    for (let t = 1; t < closePrices.length; t++) {
      retArr.push((closePrices[t] - closePrices[t - 1]) / (closePrices[t - 1] || 1));
    }
    const meanRet = retArr.reduce((a, b) => a + b, 0) / (retArr.length || 1);
    let sumSq = 0;
    for (let t = 0; t < retArr.length; t++) {
      sumSq += Math.pow(retArr[t] - meanRet, 2);
    }
    const sampleVar = retArr.length > 1 ? sumSq / (retArr.length - 1) : 0;
    const annVol = Math.sqrt(sampleVar) * Math.sqrt(252);
    
    const startP = closePrices[0] || 1;
    const endP = closePrices[closePrices.length - 1] || 1;
    const cagr = (endP > 0 && years > 0) ? Math.pow(endP / startP, 1 / years) - 1 : (meanRet * 252);
    const sharpe = annVol > 0 ? cagr / annVol : 0;

    // Average correlation with other eligible candidates
    let cSum = 0;
    const others = eligibleCandidates.filter(o => o.ticker !== ticker);
    others.forEach(o => {
      cSum += corrMap[ticker]?.[o.ticker] ?? 0;
    });
    const avgCorrWithPool = others.length > 0 ? cSum / others.length : 0;

    assetMetrics[ticker] = {
      returns: retArr,
      volatility: annVol,
      cagr,
      sharpe,
      meanRet,
      avgCorrWithPool,
      startPrice: startP,
      endPrice: endP
    };
  }

  // 2. Calculate transparent Return & Momentum Candidate Selection Scores (0–100) for all eligible stocks
  const allCagrs = eligibleCandidates.map(c => assetMetrics[c.ticker].cagr);
  const allSharpes = eligibleCandidates.map(c => assetMetrics[c.ticker].sharpe);
  const allCorrs = eligibleCandidates.map(c => assetMetrics[c.ticker].avgCorrWithPool);

  const minCagr = Math.min(...allCagrs), maxCagr = Math.max(...allCagrs);
  const minSharpe = Math.min(...allSharpes), maxSharpe = Math.max(...allSharpes);
  const minCorr = Math.min(...allCorrs), maxCorr = Math.max(...allCorrs);

  const candidateScores = {};
  eligibleCandidates.forEach(c => {
    const m = assetMetrics[c.ticker];
    const normC = maxCagr > minCagr ? (m.cagr - minCagr) / (maxCagr - minCagr) : 0.5;
    const normS = maxSharpe > minSharpe ? (m.sharpe - minSharpe) / (maxSharpe - minSharpe) : 0.5;
    const normCr = maxCorr > minCorr ? (maxCorr - m.avgCorrWithPool) / (maxCorr - minCorr) : 0.5;

    // 55% Historical Return, 25% Sharpe Ratio, 20% Diversification Potential
    let score = 100 * (0.55 * normC + 0.25 * normS + 0.20 * normCr);
    
    // Negative return drag penalty (reduces score proportionally, but does not hard-exclude)
    if (m.cagr < 0) {
      score -= 25 * (1 + Math.abs(m.cagr));
    }
    candidateScores[c.ticker] = Math.max(0, Math.min(100, Math.round(score)));
  });

  // 3. Generate ALL candidate portfolio combinations of sizes 3..5 from ALL TECHNICALLY ELIGIBLE STOCKS
  const maxK = Math.min(targetMax, eligibleCandidates.length);
  const allSubsets = [];
  for (let k = targetMin; k <= maxK; k++) {
    const combinations = getCombinations(eligibleCandidates, k);
    allSubsets.push(...combinations);
  }

  // 4. Evaluate every candidate portfolio combination using Return-Oriented Multi-Factor Scoring
  const evaluatedPortfolios = allSubsets.map((subset) => {
    const K = subset.length;
    const subsetTickers = subset.map(c => c.ticker);

    // Compute Return-Aware Risk-Adjusted Weights (40% max cap, sum = 1.0)
    const { rawWeights, cappedWeights: weights } = computeReturnAwareWeights(subsetTickers, assetMetrics, 0.40);

    // Daily Portfolio Return Series
    const portDailyReturns = [];
    for (let t = 0; t < numReturns; t++) {
      let dailyRet = 0;
      for (let i = 0; i < K; i++) {
        const tkr = subsetTickers[i];
        dailyRet += weights[i] * assetMetrics[tkr].returns[t];
      }
      portDailyReturns.push(dailyRet);
    }

    // Portfolio Expected Annual Return directly: SUM(weight_i * CAGR_i)
    const portExpectedRet = subsetTickers.reduce((sum, t, i) => sum + weights[i] * assetMetrics[t].cagr, 0);

    // Annualized Portfolio Volatility from daily return variance
    const meanPortRet = portDailyReturns.reduce((a, b) => a + b, 0) / (numReturns || 1);
    let sumSqPort = 0;
    for (let t = 0; t < numReturns; t++) {
      sumSqPort += Math.pow(portDailyReturns[t] - meanPortRet, 2);
    }
    const portDailyVar = numReturns > 1 ? sumSqPort / (numReturns - 1) : 0;
    const portVol = Math.sqrt(portDailyVar) * Math.sqrt(252);

    // Portfolio Sharpe Ratio (Rf = 0%)
    const portSharpe = portVol > 0 ? portExpectedRet / portVol : 0;

    // Cross-Asset Pairwise Correlation Statistics
    let corrSum = 0;
    let pairCount = 0;
    let maxPairCorr = -1.0;
    for (let i = 0; i < K; i++) {
      for (let j = i + 1; j < K; j++) {
        const r = corrMap[subsetTickers[i]]?.[subsetTickers[j]] ?? 0;
        corrSum += r;
        pairCount++;
        if (r > maxPairCorr) maxPairCorr = r;
      }
    }
    const avgCorr = pairCount > 0 ? corrSum / pairCount : 0;

    // Diversification Benefit (Risk Reduction % relative to weighted standalone risk)
    const weightedStandaloneVol = subsetTickers.reduce((sum, t, i) => sum + weights[i] * assetMetrics[t].volatility, 0);
    const divBenefit = weightedStandaloneVol > 0 ? (weightedStandaloneVol - portVol) / weightedStandaloneVol : 0;

    return {
      subset,
      subsetTickers,
      K,
      rawWeights,
      weights,
      portExpectedRet,
      portCAGR: portExpectedRet,
      portVol,
      portSharpe,
      avgCorr,
      maxPairCorr,
      divBenefit,
      weightedStandaloneVol
    };
  });

  // Normalize metrics across all evaluated combinations for Multi-Factor Objective Function
  const portCagrs = evaluatedPortfolios.map(p => p.portExpectedRet);
  const portSharpes = evaluatedPortfolios.map(p => p.portSharpe);
  const portDivQualities = evaluatedPortfolios.map(p => (1 - p.avgCorr) * 0.6 + p.divBenefit * 0.4);

  const minPortCagr = Math.min(...portCagrs), maxPortCagr = Math.max(...portCagrs);
  const minPortSharpe = Math.min(...portSharpes), maxPortSharpe = Math.max(...portSharpes);
  const minPortDivQ = Math.min(...portDivQualities), maxPortDivQ = Math.max(...portDivQualities);

  // Compute Multi-Factor Portfolio Selection Score:
  // 55% Expected Return (PRIMARY), 25% Sharpe Ratio (SECONDARY), 20% Diversification (TERTIARY)
  // Volatility is a risk constraint only
  evaluatedPortfolios.forEach(p => {
    const normCagr = maxPortCagr > minPortCagr ? (p.portExpectedRet - minPortCagr) / (maxPortCagr - minPortCagr) : 0.5;
    const normSharpe = maxPortSharpe > minPortSharpe ? (p.portSharpe - minPortSharpe) / (maxPortSharpe - minPortSharpe) : 0.5;
    const divQuality = (1 - p.avgCorr) * 0.6 + p.divBenefit * 0.4;
    const normDiv = maxPortDivQ > minPortDivQ ? (divQuality - minPortDivQ) / (maxPortDivQ - minPortDivQ) : 0.5;

    let score = 0.55 * normCagr + 0.25 * normSharpe + 0.20 * normDiv;

    // Negative return drag penalty
    if (p.portExpectedRet < 0) {
      score -= 2.0 * (1 + Math.abs(p.portExpectedRet));
    }

    // Diversification Safeguard: Penalize highly correlated pairs (max r > 0.85)
    if (p.maxPairCorr > 0.85) {
      score -= 0.25 * (p.maxPairCorr - 0.85);
    }
    if (p.avgCorr > 0.75) {
      score -= 0.30 * (p.avgCorr - 0.75);
    }

    // Runaway Volatility Safeguard (> 45% annualized risk) - Risk constraint only
    if (p.portVol > 0.45) {
      score -= 0.40 * (p.portVol - 0.45);
    }

    // Subtle bonus for broader 4–5 stock allocations when returns and quality are competitive
    score += 0.02 * (p.K - 3);

    p.score = score;
    p.normCagr = normCagr;
    p.normSharpe = normSharpe;
    p.normDiv = normDiv;
  });

  // Sort portfolios by optimization score descending
  evaluatedPortfolios.sort((a, b) => b.score - a.score);
  const bestPortfolio = evaluatedPortfolios[0];

  const selectedTickers = bestPortfolio.subsetTickers;
  const bestWeights = bestPortfolio.weights;
  const bestRawWeights = bestPortfolio.rawWeights;

  // Identify individual asset roles within the winning portfolio
  const assetVolsInBest = selectedTickers.map(t => assetMetrics[t].volatility);
  const assetCagrsInBest = selectedTickers.map(t => assetMetrics[t].cagr);
  const assetSharpesInBest = selectedTickers.map(t => assetMetrics[t].sharpe);

  const minVolInBest = Math.min(...assetVolsInBest);
  const maxCagrInBest = Math.max(...assetCagrsInBest);
  const maxSharpeInBest = Math.max(...assetSharpesInBest);

  // Mark selected stocks with quantitative roles, transparent scores, and reasons
  const selectedStocks = bestPortfolio.subset.map((cand, idx) => {
    const tkr = cand.ticker;
    const weight = bestWeights[idx];
    const rawWeight = bestRawWeights[idx];
    const vol = assetMetrics[tkr].volatility;
    const cagr = assetMetrics[tkr].cagr;
    const sharpe = assetMetrics[tkr].sharpe;
    const stockScore = candidateScores[tkr] || 50;

    // Calculate average absolute correlation with other selected stocks
    const otherSelected = selectedTickers.filter(t => t !== tkr);
    let sumCorr = 0;
    otherSelected.forEach(ot => {
      sumCorr += Math.abs(corrMap[tkr]?.[ot] ?? 0);
    });
    const avgCorrWithSelected = otherSelected.length > 0 ? sumCorr / otherSelected.length : 0;

    let role = 'Core Growth Asset';
    if (cagr === maxCagrInBest && cagr > 0) {
      role = 'Primary Return Driver';
    } else if (sharpe === maxSharpeInBest && sharpe > 0) {
      role = 'Risk-Adjusted Efficiency Leader';
    } else if (cand.momentumScore >= 80) {
      role = 'Momentum Leader';
    } else if (avgCorrWithSelected < 0.45) {
      role = 'Covariance Diversifier';
    } else if (vol === minVolInBest) {
      role = 'Stability Anchor';
    }

    const returnContribution = weight * cagr;
    const returnSign = cagr >= 0 ? '+' : '';
    const contribSign = returnContribution >= 0 ? '+' : '';
    const reason = `Selected in Return-Oriented Portfolio: ${(weight * 100).toFixed(1)}% Weight | ${returnSign}${(cagr * 100).toFixed(1)}% Return (Contrib: ${contribSign}${(returnContribution * 100).toFixed(2)}%) | Sharpe: ${sharpe.toFixed(2)}`;

    return {
      ...cand,
      selectionStatus: 'SELECTED',
      selectionRound: idx + 1,
      selectionScore: stockScore,
      selectionRole: role,
      selectionReason: reason,
      avgAbsCorrWithSelected: Number(avgCorrWithSelected.toFixed(2)),
      rawWeight,
      portfolioWeight: weight,
      returnContribution,
      assetCAGR: cagr,
      assetSharpe: sharpe,
      volatility: vol
    };
  });

  // Mark excluded eligible stocks with transparent scores and reasons for exclusion
  const excludedEligibleStocks = eligibleCandidates
    .filter(c => !selectedTickers.includes(c.ticker))
    .map(c => {
      const tkr = c.ticker;
      const vol = assetMetrics[tkr].volatility;
      const cagr = assetMetrics[tkr].cagr;
      const sharpe = assetMetrics[tkr].sharpe;
      const stockScore = candidateScores[tkr] || 0;

      let sumCorr = 0;
      selectedTickers.forEach(st => {
        sumCorr += Math.abs(corrMap[tkr]?.[st] ?? 0);
      });
      const avgCorrWithSelected = selectedTickers.length > 0 ? sumCorr / selectedTickers.length : 0;

      let reason = `Eligible candidate: Excluded in favor of higher return and risk-adjusted efficiency portfolio combinations (Top ${bestPortfolio.K} chosen)`;
      if (cagr < 0) {
        reason = `Eligible candidate: Negative historical return (${(cagr * 100).toFixed(1)}%) lowered return score relative to higher-growth peers`;
      } else if (avgCorrWithSelected > 0.85) {
        reason = `Omitted from portfolio: High correlation redundancy (avg |r|=${avgCorrWithSelected.toFixed(2)}) with selected peers`;
      } else if (cagr < bestPortfolio.portCAGR * 0.6) {
        reason = `Omitted from portfolio: Lower annualized return (${(cagr * 100).toFixed(1)}%) than winning growth leaders`;
      }

      return {
        ...c,
        selectionStatus: 'ELIGIBLE_NOT_SELECTED',
        selectionScore: stockScore,
        selectionRole: 'Excluded Candidate',
        selectionReason: reason,
        avgAbsCorrWithSelected: Number(avgCorrWithSelected.toFixed(2)),
        assetCAGR: cagr,
        assetSharpe: sharpe,
        volatility: vol
      };
    });

  console.group('📊 [Return-Oriented Portfolio Optimization Summary]');
  console.log(`Evaluated ${evaluatedPortfolios.length} candidate combinations of sizes 3..${maxK} from ${eligibleCandidates.length} technically eligible candidates.`);
  console.log('Winning Portfolio:', selectedTickers.join(', '), `(Size: ${bestPortfolio.K}, Score: ${bestPortfolio.score.toFixed(3)})`);
  console.log(`Expected Annual Return: ${(bestPortfolio.portCAGR * 100).toFixed(2)}% | Volatility: ${(bestPortfolio.portVol * 100).toFixed(2)}% | Sharpe: ${bestPortfolio.portSharpe.toFixed(2)}`);
  console.log(`Diversification Risk Reduction: ${(bestPortfolio.divBenefit * 100).toFixed(1)}% | Avg Correlation: ${bestPortfolio.avgCorr.toFixed(2)}`);
  console.groupEnd();

  return {
    selectedStocks,
    excludedEligibleStocks,
    optimalPortfolioMetrics: bestPortfolio,
    evaluatedPortfoliosCount: evaluatedPortfolios.length,
    allEvaluatedPortfolios: evaluatedPortfolios
  };
}

// =========================================================
// MAIN PIPELINE EXECUTION (DAY 2 CORE WORKFLOW)
// =========================================================
async function runQuantitativeScreeningPipeline() {
  const rawTickers = candidateTickersInput.value;
  const candidates = parseCandidateTickers(rawTickers);

  if (candidates.length < 2) {
    alert('Please enter at least 2 valid candidate ticker symbols separated by commas (6–8 recommended).');
    return;
  }

  // Read User-Controlled Thresholds (Default: RSI < 75, MACD Hist > 0)
  const rsiMax = parseFloat(rsiMaxInput.value) || 75;
  const macdHistMin = parseFloat(macdHistMinInput.value) || 0.0;
  const rsiPeriod = parseInt(rsiPeriodInput.value, 10) || 14;
  const macdParams = parseMACDParams(macdParamsInput.value);

  // Update UI Labels
  document.getElementById('label-rsi-max').textContent = rsiMax.toString();
  document.getElementById('label-macd-min').textContent = macdHistMin.toFixed(2);

  const twelveDataKey = document.getElementById('twelvedata-key').value.trim();
  const openRouterKey = document.getElementById('openrouter-key').value.trim();

  // Auto-save keys to localStorage
  saveApiKeys(twelveDataKey, openRouterKey);

  // Show loading state
  loadingSpinner.classList.remove('hidden');
  loadingStatusText.textContent = `Fetching historical prices for ${candidates.length} candidate stocks (${currentLookback})...`;

  try {
    let priceDataMap = {};
    let isLiveFeed = false;

    if (twelveDataKey) {
      try {
        priceDataMap = await fetchAllLivePrices(candidates, currentLookback, twelveDataKey);
        isLiveFeed = true;
      } catch (err) {
        console.warn('Live API fetch failed or rate limited, falling back to realistic simulation:', err.message);
        priceDataMap = generateSyntheticPriceSeries(candidates, currentLookback);
      }
    } else {
      // Use realistic synthesized price series
      priceDataMap = generateSyntheticPriceSeries(candidates, currentLookback);
    }

    // Update Data Feed Mode Badge
    dataModeBadge.innerHTML = isLiveFeed
      ? `<span class="pulse-dot"></span> Live Twelve Data Feed`
      : `<span class="pulse-dot"></span> Synthetic Market Engine`;

    loadingStatusText.textContent = 'Calculating RSI, MACD & momentum scores and applying tiered technical screening...';

    // Step 1: Technical Indicator Calculations & Historical Returns in JS
    const sampleTicker = candidates[0];
    const samplePrices = priceDataMap[sampleTicker] || [];
    const dates = samplePrices.map(b => b.date);
    const startDate = dates[0];
    const endDate = dates[dates.length - 1];
    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    const calendarDays = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
    const years = calendarDays / 365.25;

    const candidateResults = [];

    for (const ticker of candidates) {
      const bars = priceDataMap[ticker] || [];
      if (!bars.length) continue;

      const closePrices = bars.map(b => b.close);
      const latestPrice = closePrices[closePrices.length - 1];

      // Calculate RSI in JS
      const rsi = calculateRSI(closePrices, rsiPeriod);

      // Calculate MACD in JS
      const macdRes = calculateMACD(closePrices, macdParams.fast, macdParams.slow, macdParams.signal);

      // Compute Individual Asset Historical Returns & Annualized Volatility
      const returns = [];
      for (let t = 1; t < closePrices.length; t++) {
        returns.push((closePrices[t] - closePrices[t - 1]) / (closePrices[t - 1] || 1));
      }
      const meanRet = returns.reduce((a, b) => a + b, 0) / (returns.length || 1);
      let sumSq = 0;
      for (let t = 0; t < returns.length; t++) {
        sumSq += Math.pow(returns[t] - meanRet, 2);
      }
      const sampleVar = returns.length > 1 ? sumSq / (returns.length - 1) : 0;
      const annVol = Math.sqrt(sampleVar) * Math.sqrt(252);

      const startP = closePrices[0] || 1;
      const endP = closePrices[closePrices.length - 1] || 1;
      const cagr = (endP > 0 && years > 0) ? Math.pow(endP / startP, 1 / years) - 1 : (meanRet * 252);
      const sharpe = annVol > 0 ? cagr / annVol : 0;

      // Tier 1: Preferred Signal -> RSI < rsiMax (e.g. 75) AND MACD Histogram > macdHistMin (e.g. 0.00)
      const passesRsi = (rsi !== null && rsi < rsiMax);
      const passesMacdHist = (macdRes.macdHistogram !== null && macdRes.macdHistogram > macdHistMin);
      const passesTier1 = passesRsi && passesMacdHist;

      // Tier 2: Fallback Signal -> RSI < rsiMax AND (MACD Histogram >= 0 OR MACD line > Signal line)
      const passesMacdFallback = (macdRes.macdHistogram !== null && macdRes.macdHistogram >= 0) ||
                                 (macdRes.macd !== null && macdRes.signal !== null && macdRes.macd > macdRes.signal);
      const passesTier2 = passesRsi && passesMacdFallback;

      let failReason = null;
      if (!passesTier1 && !passesTier2) {
        if (!passesRsi) {
          failReason = `RSI above threshold: ${rsi ?? 'N/A'} ≥ ${rsiMax}`;
        } else {
          failReason = `Negative momentum: MACD Hist ≤ 0 and MACD Line ≤ Signal`;
        }
      }

      candidateResults.push({
        ticker,
        price: latestPrice,
        rsi,
        macd: macdRes.macd,
        signal: macdRes.signal,
        macdHistogram: macdRes.macdHistogram,
        volatility: annVol,
        assetCAGR: cagr,
        assetSharpe: sharpe,
        passesRsi,
        passesMacd: passesMacdHist,
        passesTier1,
        passesTier2,
        failReason
      });
    }

    // Step 2: Compute Pairwise Correlations for candidate universe
    const allCorrMap = computePairwiseCorrelations(candidates, priceDataMap);

    // Step 3: Compute Momentum/Return Score and Candidate Selection Score (0-100) for transparency
    const allCagrs = candidateResults.map(c => c.assetCAGR);
    const allMacdHists = candidateResults.map(c => c.macdHistogram ?? 0);
    const minCagr = Math.min(...allCagrs), maxCagr = Math.max(...allCagrs);
    const minMacd = Math.min(...allMacdHists), maxMacd = Math.max(...allMacdHists);

    candidateResults.forEach(c => {
      const normC = maxCagr > minCagr ? (c.assetCAGR - minCagr) / (maxCagr - minCagr) : 0.5;
      const normM = maxMacd > minMacd ? ((c.macdHistogram ?? 0) - minMacd) / (maxMacd - minMacd) : 0.5;
      const normR = (c.rsi !== null && c.rsi >= 45 && c.rsi <= rsiMax) ? 0.7 + 0.3 * ((c.rsi - 45) / Math.max(1, rsiMax - 45)) : (c.rsi !== null ? Math.min(0.7, c.rsi / 45 * 0.7) : 0.5);

      // Momentum / Return Score (60% Return, 25% MACD, 15% RSI)
      let mScore = 100 * (0.60 * normC + 0.25 * normM + 0.15 * normR);
      if (c.assetCAGR < 0) {
        mScore -= 30 * (1 + Math.abs(c.assetCAGR));
      }
      c.momentumScore = Math.max(0, Math.min(100, Math.round(mScore)));

      // Compute average correlation with all candidates
      let cSum = 0;
      const others = candidateResults.filter(o => o.ticker !== c.ticker);
      others.forEach(o => {
        cSum += allCorrMap[c.ticker]?.[o.ticker] ?? 0;
      });
      c.avgCorrWithUniverse = others.length > 0 ? cSum / others.length : 0;
    });

    // Step 4: Determine Eligible Pool using Tiered Momentum Logic
    // Target: ALWAYS try to construct a final 3–5 stock portfolio when candidate universe >= 3
    const tier1Count = candidateResults.filter(c => c.passesTier1).length;
    const tier2Count = candidateResults.filter(c => c.passesTier2).length;

    let eligibleSurvivors = [];
    let screeningTierUsed = 1;

    if (tier1Count >= 3) {
      screeningTierUsed = 1;
      eligibleSurvivors = candidateResults.filter(c => c.passesTier1);
      candidateResults.forEach(c => {
        if (c.passesTier1) {
          c.screeningTier = 1;
          c.tierLabel = 'Tier 1: Preferred Momentum (RSI < 75 & MACD Hist > 0)';
          c.passesScreen = true;
        } else {
          c.screeningTier = 0;
          c.tierLabel = 'Ineligible (Below Preferred Thresholds)';
          c.passesScreen = false;
        }
      });
    } else if (tier2Count >= 3) {
      // Fallback Tier 2: RSI < 75 and (MACD Hist >= 0 OR MACD line > Signal line)
      screeningTierUsed = 2;
      eligibleSurvivors = candidateResults.filter(c => c.passesTier2);
      candidateResults.forEach(c => {
        if (c.passesTier1) {
          c.screeningTier = 1;
          c.tierLabel = 'Tier 1: Preferred Momentum (RSI < 75 & MACD Hist > 0)';
          c.passesScreen = true;
        } else if (c.passesTier2) {
          c.screeningTier = 2;
          c.tierLabel = 'Tier 2: Fallback Momentum (MACD Line > Signal)';
          c.passesScreen = true;
        } else {
          c.screeningTier = 0;
          c.tierLabel = 'Ineligible (Failed Tier 2 Screen)';
          c.passesScreen = false;
        }
      });
    } else if (candidateResults.length >= 3) {
      // Fallback Tier 3: Broad Pool (Rank all by Momentum & Return Score to form 3–5 portfolio)
      screeningTierUsed = 3;
      // Sort candidates by momentumScore descending
      const sortedByScore = [...candidateResults].sort((a, b) => b.momentumScore - a.momentumScore);
      // Select top candidates (at least 5 or all)
      const topCount = Math.min(candidateResults.length, Math.max(5, tier2Count));
      const topCandidates = sortedByScore.slice(0, topCount);
      const topTickers = topCandidates.map(c => c.ticker);

      eligibleSurvivors = candidateResults.filter(c => topTickers.includes(c.ticker));
      candidateResults.forEach(c => {
        if (c.passesTier1) {
          c.screeningTier = 1;
          c.tierLabel = 'Tier 1: Preferred Momentum';
          c.passesScreen = true;
        } else if (c.passesTier2) {
          c.screeningTier = 2;
          c.tierLabel = 'Tier 2: Fallback Momentum';
          c.passesScreen = true;
        } else if (topTickers.includes(c.ticker)) {
          c.screeningTier = 3;
          c.tierLabel = 'Tier 3: Momentum / Return Pool';
          c.passesScreen = true;
        } else {
          c.screeningTier = 0;
          c.tierLabel = 'Ineligible (Lower Momentum Rank)';
          c.passesScreen = false;
        }
      });
    } else {
      // Universe has fewer than 3 stocks
      eligibleSurvivors = candidateResults.filter(c => c.passesTier2 || c.passesTier1);
      candidateResults.forEach(c => {
        c.passesScreen = c.passesTier1 || c.passesTier2;
        c.screeningTier = c.passesTier1 ? 1 : (c.passesTier2 ? 2 : 0);
        c.tierLabel = c.passesTier1 ? 'Tier 1' : (c.passesTier2 ? 'Tier 2' : 'Ineligible');
      });
    }

    const eligibleCount = eligibleSurvivors.length;

    // Step 5: Execute Return & Momentum Portfolio Selection (3–5 stocks)
    let selectedPortfolioStocks = [];
    let excludedEligibleStocks = [];
    let isPortfolioFormed = false;

    if (eligibleCount >= 3) {
      const selectionResult = performDiversificationAwareSelection(eligibleSurvivors, allCorrMap, priceDataMap, 3, 5);
      selectedPortfolioStocks = selectionResult.selectedStocks;
      excludedEligibleStocks = selectionResult.excludedEligibleStocks;
      isPortfolioFormed = selectedPortfolioStocks.length >= 3;
    } else {
      isPortfolioFormed = false;
      eligibleSurvivors.forEach(s => {
        s.selectionStatus = 'ELIGIBLE_INSUFFICIENT';
        s.selectionReason = 'Eligible candidate (portfolio construction requires at least 3 candidate assets in universe)';
      });
    }

    // Combine candidate status list with selection decisions
    const finalCandidateResults = candidateResults.map(cand => {
      const inSelected = selectedPortfolioStocks.find(s => s.ticker === cand.ticker);
      if (inSelected) return inSelected;

      const inExcluded = excludedEligibleStocks.find(e => e.ticker === cand.ticker);
      if (inExcluded) return inExcluded;

      if (!cand.passesScreen) {
        return {
          ...cand,
          selectionStatus: 'INELIGIBLE',
          selectionReason: cand.failReason || 'Failed technical momentum screen'
        };
      }

      return cand;
    });

    // Update Funnel Status & Screening Results View
    renderWorkflowFunnel(candidates.length, eligibleCount, selectedPortfolioStocks.length, isPortfolioFormed);
    renderScreeningResultsView(finalCandidateResults, eligibleCount, selectedPortfolioStocks.length, rsiMax, macdHistMin, screeningTierUsed);

    // Step 6: Handle Edge Cases & Portfolio Construction
    const zeroSurvivorsPanel = document.getElementById('zero-survivors-panel');
    const insufficientSurvivorsPanel = document.getElementById('insufficient-survivors-panel');
    const portfolioAnalyticsWrapper = document.getElementById('portfolio-analytics-wrapper');

    let portfolioData = null;

    if (candidates.length < 3) {
      // Universe is too small (< 3 candidates entered)
      zeroSurvivorsPanel.classList.add('hidden');
      insufficientSurvivorsPanel.classList.remove('hidden');
      portfolioAnalyticsWrapper.classList.add('hidden');

      document.getElementById('insufficient-count-text').textContent = candidates.length.toString();
      document.getElementById('insufficient-survivors-desc').innerHTML = `
        Only <strong>${candidates.length}</strong> candidate stock(s) entered. 
        A diversified portfolio requires at least <strong>3 to 5</strong> candidate stocks. 
        Please enter 6–8 candidate ticker symbols to perform momentum screening and portfolio selection.
      `;
    } else if (eligibleCount === 0) {
      zeroSurvivorsPanel.classList.remove('hidden');
      insufficientSurvivorsPanel.classList.add('hidden');
      portfolioAnalyticsWrapper.classList.add('hidden');
    } else if (eligibleCount < 3) {
      zeroSurvivorsPanel.classList.add('hidden');
      insufficientSurvivorsPanel.classList.remove('hidden');
      portfolioAnalyticsWrapper.classList.add('hidden');

      document.getElementById('insufficient-count-text').textContent = eligibleCount.toString();
      document.getElementById('insufficient-survivors-desc').innerHTML = `
        Only <strong>${eligibleCount}</strong> eligible stock(s) passed technical momentum screening (RSI &lt; ${rsiMax}, MACD Hist &gt; ${macdHistMin}). 
        Portfolio construction requires at least <strong>3 technically eligible stocks</strong>. 
        Adjust technical screening thresholds or expand the candidate universe.
      `;
    } else {
      // STANDARD CASE: 3–5 Selected Portfolio Stocks -> Run Return-Aware Portfolio Optimization
      zeroSurvivorsPanel.classList.add('hidden');
      insufficientSurvivorsPanel.classList.add('hidden');
      portfolioAnalyticsWrapper.classList.remove('hidden');

      loadingStatusText.textContent = `Allocating return-aware weights for ${selectedPortfolioStocks.length} selected portfolio assets...`;

      const selectedTickers = selectedPortfolioStocks.map(s => s.ticker);
      portfolioData = computeSelectedPortfolioQuantData(selectedTickers, priceDataMap, currentLookback);

      // Render All Portfolio Analytics Views
      renderMetricsSummary(portfolioData);
      renderMatrixTable(portfolioData);
      renderMatrixInsights(portfolioData);
      renderWeightsTableAndDonut(portfolioData);
      renderVolatilitySpectrumChart(portfolioData);
      renderPerformanceChart(portfolioData);
      renderRollingDiagnostics(portfolioData);
    }

    // Store state for AI briefing / toggle interactions
    currentPipelineData = {
      candidates: finalCandidateResults,
      eligibleSurvivors,
      selectedPortfolioStocks,
      excludedEligibleStocks,
      portfolioData,
      rsiMax,
      macdHistMin,
      rsiPeriod,
      macdParams,
      screeningTierUsed
    };

    // Step 7: Render Stage 0 Validation & Audit Summary
    renderValidationSummary(currentPipelineData);

    // Step 8: Generate AI Executive Briefing (interpreting calculated results ONLY)
    generateAIBrief(currentPipelineData, openRouterKey);

  } catch (err) {
    alert(`Quantitative Screening & Portfolio Selection error: ${err.message}`);
  } finally {
    loadingSpinner.classList.add('hidden');
  }
}

// Update Workflow Funnel Progress Bar
function renderWorkflowFunnel(candidateCount, eligibleCount, selectedCount, isPortfolioFormed) {
  const candEl = document.getElementById('funnel-candidates-count');
  const survEl = document.getElementById('funnel-survivors-count');
  const selEl = document.getElementById('funnel-portfolio-count');
  const allocEl = document.getElementById('funnel-weights-metric');

  if (candEl) candEl.textContent = `${candidateCount} Stock${candidateCount === 1 ? '' : 's'}`;
  if (survEl) survEl.textContent = `${eligibleCount} Eligible`;

  if (selEl) {
    selEl.textContent = isPortfolioFormed ? `${selectedCount} Selected` : `Insufficient (<3)`;
    selEl.style.color = isPortfolioFormed ? '#1d4ed8' : '#e11d48';
  }

  if (allocEl) {
    allocEl.textContent = isPortfolioFormed ? `100% (Return-Aware)` : `Paused`;
  }
}

// Render Technical Screening & Portfolio Selection Result Cards
function renderScreeningResultsView(candidateResults, eligibleCount, selectedCount, rsiMax, macdHistMin, screeningTierUsed = 1) {
  const container = document.getElementById('screening-cards-grid');
  const badge = document.getElementById('survivors-badge');
  const selBadge = document.getElementById('portfolio-selection-badge');

  const total = candidateResults.length;
  badge.textContent = `${eligibleCount} of ${total} Eligible Candidates`;

  if (eligibleCount === total) {
    badge.className = 'survivor-count-badge all-pass';
  } else if (eligibleCount === 0) {
    badge.className = 'survivor-count-badge zero-pass';
  } else {
    badge.className = 'survivor-count-badge';
  }

  if (selBadge) {
    if (selectedCount >= 3) {
      selBadge.textContent = `✓ ${selectedCount} in Final Portfolio`;
      selBadge.style.display = 'inline-flex';
    } else {
      selBadge.textContent = `Portfolio: Insufficient Candidates (<3)`;
      selBadge.style.display = 'inline-flex';
    }
  }

  let html = '';

  candidateResults.forEach((c) => {
    const isPass = c.passesScreen;
    const isSelected = c.selectionStatus === 'SELECTED';
    const isExcluded = c.selectionStatus === 'ELIGIBLE_NOT_SELECTED';
    const isInsufficient = c.selectionStatus === 'ELIGIBLE_INSUFFICIENT';

    let cardClass = 'screening-card';
    let statusBadgeHtml = '';

    if (isSelected) {
      cardClass += ' status-selected';
      statusBadgeHtml = `<span class="status-badge selected">✓ SELECTED (#${c.selectionRound || 1})</span>`;
    } else if (isExcluded) {
      cardClass += ' status-eligible-excluded';
      statusBadgeHtml = `<span class="status-badge eligible-excluded">ELIGIBLE</span>`;
    } else if (isInsufficient) {
      cardClass += ' status-pass';
      statusBadgeHtml = `<span class="status-badge pass">ELIGIBLE</span>`;
    } else {
      cardClass += ' status-fail';
      statusBadgeHtml = `<span class="status-badge fail">INELIGIBLE</span>`;
    }

    const companyName = STOCK_METADATA[c.ticker] || 'Candidate Equity';

    const rsiValStr = c.rsi !== null ? c.rsi.toFixed(1) : 'N/A';
    const macdHistStr = c.macdHistogram !== null ? (c.macdHistogram > 0 ? `+${c.macdHistogram.toFixed(3)}` : c.macdHistogram.toFixed(3)) : 'N/A';
    const macdLineStr = c.macd !== null ? c.macd.toFixed(3) : 'N/A';
    const signalLineStr = c.signal !== null ? c.signal.toFixed(3) : 'N/A';
    const annVolStr = c.volatility !== undefined ? (c.volatility * 100).toFixed(1) : 'N/A';
    const cagrVal = c.assetCAGR !== undefined ? c.assetCAGR : 0;
    const cagrStr = `${(cagrVal * 100).toFixed(1)}%`;
    const mScoreStr = c.momentumScore !== undefined ? `${c.momentumScore}/100` : '--';
    const selScoreStr = c.selectionScore !== undefined ? `${c.selectionScore}/100` : (c.momentumScore !== undefined ? `${c.momentumScore}/100` : '--');

    const rsiIcon = c.passesRsi
      ? `<span class="cond-icon pass" title="Passed: RSI < ${rsiMax}">✓</span>`
      : `<span class="cond-icon fail" title="Failed: RSI ≥ ${rsiMax}">✕</span>`;

    const macdIcon = (c.passesTier1 || c.passesMacd)
      ? `<span class="cond-icon pass" title="Passed: MACD Hist > ${macdHistMin}">✓</span>`
      : (c.passesTier2 ? `<span class="cond-icon pass" title="Tier 2 Pass: MACD Line > Signal">✓</span>` : `<span class="cond-icon fail" title="Failed: Non-positive momentum">✕</span>`);

    // Tier Pill Badge
    let tierPillHtml = '';
    if (c.screeningTier === 1) {
      tierPillHtml = `<span class="screening-tier-pill tier-1">Tier 1: Preferred Momentum</span>`;
    } else if (c.screeningTier === 2) {
      tierPillHtml = `<span class="screening-tier-pill tier-2">Tier 2: Fallback (MACD &gt; Sig)</span>`;
    } else if (c.screeningTier === 3) {
      tierPillHtml = `<span class="screening-tier-pill tier-3">Tier 3: Momentum Pool</span>`;
    } else {
      tierPillHtml = `<span class="screening-tier-pill tier-ineligible">Ineligible</span>`;
    }

    let bottomNoticeHtml = '';

    if (isSelected) {
      bottomNoticeHtml = `
        <div class="selected-portfolio-badge">
          <span>✓ Selected (${c.selectionRole || `Round ${c.selectionRound || 1}`})</span>
          <span>Final Score: <strong>${selScoreStr}</strong></span>
        </div>
      `;
    } else if (isExcluded) {
      bottomNoticeHtml = `
        <div class="eligible-excluded-badge">
          <span style="font-weight:700; margin-right: 6px;">Score: ${selScoreStr}</span>
          <span>${c.selectionReason || 'Eligible candidate (portfolio capacity reached)'}</span>
        </div>
      `;
    } else if (isInsufficient) {
      bottomNoticeHtml = `
        <div class="survivor-active-badge">
          ✓ Passed Technical Screen (Portfolio requires ≥ 3 candidates)
        </div>
      `;
    } else {
      bottomNoticeHtml = `
        <div class="fail-reason-bar">
          ✕ ${c.failReason || 'Failed technical criteria'}
        </div>
      `;
    }

    html += `
      <div class="${cardClass}">
        <div class="screening-card-header">
          <div class="screening-ticker-box">
            <span class="screening-ticker-title">
              ${c.ticker}
            </span>
            <span class="screening-company-name">${companyName}</span>
            <span class="screening-price-tag">$${c.price.toFixed(2)}</span>
            ${tierPillHtml}
          </div>
          ${statusBadgeHtml}
        </div>

        <table class="screening-data-table">
          <tbody>
            <tr>
              <td class="label-col">RSI (14):</td>
              <td class="val-col">${rsiValStr}</td>
              <td class="check-col">${rsiIcon}</td>
            </tr>
            <tr>
              <td class="label-col">MACD Hist:</td>
              <td class="val-col">${macdHistStr}</td>
              <td class="check-col">${macdIcon}</td>
            </tr>
            <tr>
              <td class="label-col">MACD / Signal:</td>
              <td class="val-col">${macdLineStr} / ${signalLineStr}</td>
              <td class="check-col"></td>
            </tr>
            <tr>
              <td class="label-col">Ann. Historical Return:</td>
              <td class="val-col ${cagrVal < 0 ? 'text-danger' : 'text-success'}">${cagrStr}</td>
              <td class="check-col"></td>
            </tr>
            <tr>
              <td class="label-col">Ann. Volatility:</td>
              <td class="val-col">${annVolStr}%</td>
              <td class="check-col"></td>
            </tr>
            <tr>
              <td class="label-col">Momentum / Return Score:</td>
              <td class="val-col"><span class="score-badge">${mScoreStr}</span></td>
              <td class="check-col"></td>
            </tr>
            <tr>
              <td class="label-col">Final Selection Score:</td>
              <td class="val-col"><span class="score-badge ${isSelected ? 'high' : ''}">${selScoreStr}</span></td>
              <td class="check-col"></td>
            </tr>
          </tbody>
        </table>

        ${bottomNoticeHtml}
      </div>
    `;
  });

  container.innerHTML = html;
}

// Fetch Live Prices for Tickers using Twelve Data
async function fetchAllLivePrices(tickers, lookback, apiKey) {
  const barsCount = {
    '1month': 22,
    '3month': 65,
    '6month': 126,
    '1year': 252,
    '2year': 500
  }[lookback] || 126;

  const resultMap = {};
  const allSymbolsToFetch = Array.from(new Set([...tickers, 'SPY']));

  for (const ticker of allSymbolsToFetch) {
    try {
      const url = `https://api.twelvedata.com/time_series?symbol=${ticker}&interval=1day&outputsize=${barsCount}&apikey=${apiKey}`;
      const res = await fetch(url);
      const body = await res.text();
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        if (ticker === 'SPY') continue; // Non-fatal for benchmark
        throw new Error(`Failed to parse Twelve Data response for ${ticker}`);
      }

      if (data.status === 'error') {
        if (ticker === 'SPY') continue; // Non-fatal for benchmark
        throw new Error(data.message || `API Error for ${ticker}`);
      }

      const values = data.values || [];
      if (!values.length) {
        if (ticker === 'SPY') continue;
        throw new Error(`No data returned for ${ticker}`);
      }

      const sortedBars = values
        .map(b => ({ date: b.datetime, close: Number(b.close) }))
        .sort((a, b) => (a.date < b.date ? -1 : 1));

      resultMap[ticker] = sortedBars;
    } catch (err) {
      if (ticker === 'SPY') {
        console.warn('SPY live fetch skipped/failed, fallback benchmark will be synthesized.', err);
      } else {
        throw err;
      }
    }
  }

  // If SPY was not retrieved via live API, synthesize realistic SPY aligned with primary stock dates
  const sampleTicker = tickers[0];
  if (!resultMap['SPY'] && resultMap[sampleTicker]) {
    const dates = resultMap[sampleTicker].map(b => b.date);
    const spyRand = createSeededRandom(stringToSeed('SPY_' + lookback));
    let price = 520.0;
    resultMap['SPY'] = dates.map((d, idx) => {
      if (idx > 0) {
        const ret = (0.12 / 252) + (spyRand() - 0.48) * 0.012;
        price = price * (1 + ret);
      }
      return { date: d, close: Number(price.toFixed(2)) };
    });
  }

  return resultMap;
}

// Deterministic Seeded PRNG for reproducible synthetic price series
function stringToSeed(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function createSeededRandom(seed) {
  let s = Math.abs(seed) % 2147483647;
  if (s === 0) s = 123456789;
  return function() {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Generate Realistic Market Historical Data for Instant Demo / Fallback
function generateSyntheticPriceSeries(tickers, lookback) {
  const daysCount = {
    '1month': 22,
    '3month': 65,
    '6month': 126,
    '1year': 252,
    '2year': 500
  }[lookback] || 126;

  const baseProfiles = {
    AAPL: { startPrice: 180, vol: 0.22, drift: 0.14, momentum: 0.02, beta: 1.05 },
    MSFT: { startPrice: 410, vol: 0.20, drift: 0.16, momentum: 0.03, beta: 1.10 },
    NVDA: { startPrice: 120, vol: 0.42, drift: 0.35, momentum: 0.07, beta: 1.65 },
    GOOGL: { startPrice: 175, vol: 0.24, drift: 0.12, momentum: -0.01, beta: 1.15 },
    AMZN: { startPrice: 185, vol: 0.28, drift: 0.20, momentum: 0.03, beta: 1.20 },
    META: { startPrice: 490, vol: 0.32, drift: 0.26, momentum: 0.04, beta: 1.30 },
    TSLA: { startPrice: 220, vol: 0.52, drift: 0.08, momentum: -0.04, beta: 1.80 },
    AMD: { startPrice: 150, vol: 0.38, drift: 0.22, momentum: 0.01, beta: 1.55 },
    AVGO: { startPrice: 160, vol: 0.30, drift: 0.26, momentum: 0.05, beta: 1.35 },
    NFLX: { startPrice: 650, vol: 0.34, drift: 0.30, momentum: 0.06, beta: 1.25 },
    V: { startPrice: 275, vol: 0.17, drift: 0.12, momentum: 0.02, beta: 0.95 },
    CAT: { startPrice: 340, vol: 0.23, drift: 0.15, momentum: 0.03, beta: 1.15 },
    UNH: { startPrice: 560, vol: 0.16, drift: 0.08, momentum: -0.01, beta: 0.65 },
    JPM: { startPrice: 200, vol: 0.18, drift: 0.14, momentum: 0.02, beta: 0.90 },
    BAC: { startPrice: 38, vol: 0.22, drift: 0.09, momentum: 0.01, beta: 1.05 },
    GS: { startPrice: 470, vol: 0.21, drift: 0.15, momentum: 0.03, beta: 1.10 },
    MS: { startPrice: 95, vol: 0.23, drift: 0.10, momentum: 0.02, beta: 1.10 },
    JNJ: { startPrice: 155, vol: 0.13, drift: 0.05, momentum: -0.01, beta: 0.55 },
    PG: { startPrice: 165, vol: 0.14, drift: 0.06, momentum: 0.01, beta: 0.55 },
    KO: { startPrice: 62, vol: 0.12, drift: 0.04, momentum: 0.01, beta: 0.50 },
    PEP: { startPrice: 170, vol: 0.13, drift: 0.05, momentum: -0.01, beta: 0.50 },
    WMT: { startPrice: 68, vol: 0.15, drift: 0.11, momentum: 0.02, beta: 0.60 },
    COST: { startPrice: 850, vol: 0.18, drift: 0.16, momentum: 0.03, beta: 0.85 },
    MCD: { startPrice: 290, vol: 0.16, drift: 0.07, momentum: 0.01, beta: 0.65 },
    ABT: { startPrice: 110, vol: 0.17, drift: 0.08, momentum: 0.01, beta: 0.70 },
    XOM: { startPrice: 115, vol: 0.21, drift: 0.09, momentum: 0.01, beta: 0.85 },
    CVX: { startPrice: 150, vol: 0.20, drift: 0.07, momentum: -0.01, beta: 0.85 },
    COP: { startPrice: 110, vol: 0.26, drift: 0.10, momentum: 0.01, beta: 1.00 },
    SLB: { startPrice: 48, vol: 0.30, drift: 0.06, momentum: -0.01, beta: 1.20 },
    PLTR: { startPrice: 28, vol: 0.48, drift: 0.30, momentum: 0.06, beta: 1.70 },
    COIN: { startPrice: 210, vol: 0.65, drift: 0.20, momentum: -0.05, beta: 2.10 },
    ARM: { startPrice: 130, vol: 0.45, drift: 0.25, momentum: 0.04, beta: 1.60 },
    SMCI: { startPrice: 50, vol: 0.70, drift: 0.15, momentum: -0.06, beta: 2.20 },
    SPY: { startPrice: 520, vol: 0.16, drift: 0.12, momentum: 0.02, beta: 1.00 }
  };

  const endDate = new Date();
  const dates = [];
  let curr = new Date(endDate);
  curr.setDate(curr.getDate() - Math.floor(daysCount * 1.4));

  while (dates.length < daysCount) {
    if (curr.getDay() !== 0 && curr.getDay() !== 6) {
      dates.push(curr.toISOString().split('T')[0]);
    }
    curr.setDate(curr.getDate() + 1);
  }

  const result = {};
  const marketRand = createSeededRandom(stringToSeed('MARKET_' + lookback));
  const marketFactor = [];
  for (let d = 0; d < daysCount; d++) {
    marketFactor.push((marketRand() - 0.48) * 0.014);
  }

  const allTickersToGenerate = Array.from(new Set([...tickers, 'SPY']));

  allTickersToGenerate.forEach((ticker, idx) => {
    const tickerRand = createSeededRandom(stringToSeed(ticker + '_' + lookback));
    const pseudoRand = tickerRand();

    const profile = baseProfiles[ticker] || {
      startPrice: 80 + pseudoRand * 150,
      vol: 0.18 + pseudoRand * 0.25,
      drift: 0.06 + pseudoRand * 0.14,
      momentum: (pseudoRand - 0.5) * 0.04
    };

    const dailyDrift = profile.drift / 252;
    const dailyVol = profile.vol / Math.sqrt(252);

    let price = profile.startPrice;
    const series = [{ date: dates[0], close: Number(price.toFixed(2)) }];

    for (let d = 1; d < daysCount; d++) {
      const trend = Math.sin((d + idx * 15) / 18) * (profile.momentum || 0.015);
      const specNoise = (tickerRand() + tickerRand() + tickerRand() - 1.5) * 1.15;
      const ret = dailyDrift + trend + marketFactor[d] * (profile.beta || 1.0) + specNoise * dailyVol;
      price = price * (1 + ret);
      if (price < 1) price = 1;
      series.push({ date: dates[d], close: Number(price.toFixed(2)) });
    }

    result[ticker] = series;
  });

  return result;
}

// Compute Returns, Volatilities, Covariance Matrix, Return-Aware Weights, and Portfolio Performance
// APPLIED TO SELECTED PORTFOLIO STOCKS ONLY (3–5 STOCKS)!
function computeSelectedPortfolioQuantData(selectedTickers, priceDataMap, lookback = currentLookback) {
  const N = selectedTickers.length;
  const dates = priceDataMap[selectedTickers[0]].map(b => b.date);
  const numDays = dates.length;
  const numReturns = numDays - 1;

  const startDate = dates[0];
  const endDate = dates[dates.length - 1];

  // Calendar Duration in Years: Calendar Days / 365.25
  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();
  const calendarDays = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)));
  const years = calendarDays / 365.25;

  const DEFAULT_RISK_FREE_RATE = 0.00;

  // 1. Asset Daily Returns Matrix & Annualized Historical Stock Returns
  // dailyReturn[t] = close[t] / close[t-1] - 1
  const returns = [];
  const meanDailyReturns = [];
  const annReturns = [];
  const assetVols = [];
  const assetSharpes = [];
  const assetMetrics = {};

  for (let i = 0; i < N; i++) {
    const symbol = selectedTickers[i];
    const prices = priceDataMap[symbol];
    const retArr = [];

    for (let t = 1; t < numDays; t++) {
      const pPrev = prices[t - 1].close || 1;
      const pCurr = prices[t].close;
      const r = (pCurr - pPrev) / pPrev;
      retArr.push(r);
    }
    returns.push(retArr);

    const meanRet = retArr.reduce((sum, val) => sum + val, 0) / numReturns;
    meanDailyReturns.push(meanRet);

    // Calculate each selected stock's annualized historical return (CAGR)
    const startPrice = prices[0].close || 1;
    const endPrice = prices[numDays - 1].close || 1;
    const stockAnnualizedRet = (startPrice > 0 && endPrice > 0 && years > 0)
      ? Math.pow(endPrice / startPrice, 1 / years) - 1
      : (meanRet * 252);
    annReturns.push(stockAnnualizedRet);

    // Calculate Asset Variance & Volatility
    let sumSqErr = 0;
    for (let t = 0; t < numReturns; t++) {
      sumSqErr += Math.pow(retArr[t] - meanRet, 2);
    }
    const sampleVar = numReturns > 1 ? sumSqErr / (numReturns - 1) : 0;
    const dailyVol = Math.sqrt(sampleVar);
    const annVol = dailyVol * Math.sqrt(252);
    assetVols.push(annVol);

    const sharpe = annVol > 0 ? (stockAnnualizedRet - DEFAULT_RISK_FREE_RATE) / annVol : 0;
    assetSharpes.push(sharpe);

    assetMetrics[symbol] = {
      cagr: stockAnnualizedRet,
      vol: annVol,
      sharpe,
      meanDaily: meanRet,
      prices
    };
  }

  // 2. Compute Return-Aware Risk-Adjusted Allocation Weights & Apply 40% Cap
  const { rawWeights, cappedWeights: weights } = computeReturnAwareWeights(selectedTickers, assetMetrics, 0.40);
  const equalWeightVal = 1 / N;
  const equalWeights = new Array(N).fill(equalWeightVal);

  // 3. Calculate Portfolio Expected Annual Return and Return Contributions
  // portfolioExpectedReturn = sum(weight[i] * annualizedReturn[i])
  const invVolExpectedRet = weights.reduce((sum, w, i) => sum + w * annReturns[i], 0);
  const eqExpectedRet = equalWeights.reduce((sum, w, i) => sum + w * annReturns[i], 0);
  const returnContributions = weights.map((w, i) => w * annReturns[i]);

  // Find Primary Return Driver
  let maxCagrIdx = 0;
  for (let i = 1; i < N; i++) {
    if (annReturns[i] > annReturns[maxCagrIdx]) {
      maxCagrIdx = i;
    }
  }
  const primaryReturnDriver = selectedTickers[maxCagrIdx];
  const primaryReturnDriverCagr = annReturns[maxCagrIdx];

  // 4. Construct Explicit Daily Return Series of the Selected Portfolio
  // R_{p, t} = \sum_{i=1}^N w_i * R_{i, t}
  const portfolioDailyReturns = [];
  const equalWeightDailyReturns = [];

  for (let t = 0; t < numReturns; t++) {
    let pRet = 0;
    let eqRet = 0;
    for (let i = 0; i < N; i++) {
      pRet += weights[i] * returns[i][t];
      eqRet += equalWeights[i] * returns[i][t];
    }
    portfolioDailyReturns.push(pRet);
    equalWeightDailyReturns.push(eqRet);
  }

  const meanDailyPortfolioReturn = portfolioDailyReturns.reduce((sum, val) => sum + val, 0) / numReturns;
  const meanDailyEqReturn = equalWeightDailyReturns.reduce((sum, val) => sum + val, 0) / numReturns;

  // 5. Cumulative Backtest Series ($100 Base) - Compounding daily portfolio returns
  const backtestDates = dates;
  const assetCumulativeSeries = {};
  const invVolPortfolioSeries = [100.0];
  const eqPortfolioSeries = [100.0];

  for (let i = 0; i < N; i++) {
    const ticker = selectedTickers[i];
    const initialPrice = priceDataMap[ticker][0].close;
    assetCumulativeSeries[ticker] = priceDataMap[ticker].map(b => (b.close / initialPrice) * 100);
  }

  let currInvVolVal = 100.0;
  let currEqVal = 100.0;
  for (let t = 0; t < numReturns; t++) {
    currInvVolVal = currInvVolVal * (1 + portfolioDailyReturns[t]);
    currEqVal = currEqVal * (1 + equalWeightDailyReturns[t]);
    invVolPortfolioSeries.push(currInvVolVal);
    eqPortfolioSeries.push(currEqVal);
  }

  const startPortfolioValue = invVolPortfolioSeries[0]; // 100.0
  const endPortfolioValue = invVolPortfolioSeries[invVolPortfolioSeries.length - 1];

  const eqStartPortfolioValue = eqPortfolioSeries[0]; // 100.0
  const eqEndPortfolioValue = eqPortfolioSeries[eqPortfolioSeries.length - 1];

  // 6. Annualized NxN Covariance Matrix & Correlation Matrix for SELECTED PORTFOLIO ONLY
  const covMatrix = Array.from({ length: N }, () => Array(N).fill(0));
  const corrMatrix = Array.from({ length: N }, () => Array(N).fill(0));

  for (let i = 0; i < N; i++) {
    const meanI = meanDailyReturns[i];
    for (let j = 0; j < N; j++) {
      const meanJ = meanDailyReturns[j];
      let sumProdErr = 0;
      for (let t = 0; t < numReturns; t++) {
        sumProdErr += (returns[i][t] - meanI) * (returns[j][t] - meanJ);
      }
      const dailyCov = numReturns > 1 ? sumProdErr / (numReturns - 1) : 0;
      const annCov = dailyCov * 252;

      covMatrix[i][j] = annCov;
      const denom = assetVols[i] * assetVols[j];
      corrMatrix[i][j] = denom > 0 ? Math.max(-1, Math.min(1, annCov / denom)) : (i === j ? 1 : 0);
    }
  }

  // 7. Portfolio Volatility derived directly from Portfolio Daily Return Series
  // s_p^2 = (1 / (T-1)) * \sum_{t=1}^T (R_{p, t} - \bar{R}_p)^2
  // \sigma_p = \sqrt{s_p^2} * \sqrt{252}
  let sumSqErrPort = 0;
  for (let t = 0; t < numReturns; t++) {
    sumSqErrPort += Math.pow(portfolioDailyReturns[t] - meanDailyPortfolioReturn, 2);
  }
  const portDailyVar = numReturns > 1 ? sumSqErrPort / (numReturns - 1) : 0;
  const invVolPortVol = Math.sqrt(portDailyVar) * Math.sqrt(252);

  let sumSqErrEq = 0;
  for (let t = 0; t < numReturns; t++) {
    sumSqErrEq += Math.pow(equalWeightDailyReturns[t] - meanDailyEqReturn, 2);
  }
  const eqDailyVar = numReturns > 1 ? sumSqErrEq / (numReturns - 1) : 0;
  const eqPortVol = Math.sqrt(eqDailyVar) * Math.sqrt(252);

  // Covariance matrix formulation check: w^T * Sigma * w
  let covMatrixPortVar = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      covMatrixPortVar += weights[i] * weights[j] * covMatrix[i][j];
    }
  }
  const covMatrixPortVol = Math.sqrt(Math.max(0, covMatrixPortVar));

  // 8. Sharpe Ratio Calculation: (Expected Return - Rf) / Portfolio Volatility
  const invVolSharpe = invVolPortVol > 0 ? (invVolExpectedRet - DEFAULT_RISK_FREE_RATE) / invVolPortVol : 0;
  const eqSharpe = eqPortVol > 0 ? (eqExpectedRet - DEFAULT_RISK_FREE_RATE) / eqPortVol : 0;

  // 9. Weighted average individual stock volatility & Diversification Risk Reduction %
  const weightedAvgStockVol = weights.reduce((sum, w, i) => sum + w * assetVols[i], 0);
  const riskReductionPct = weightedAvgStockVol > 0
    ? ((weightedAvgStockVol - invVolPortVol) / weightedAvgStockVol) * 100
    : 0;

  // 10. Pairwise Correlation Statistics (Average, Min, Max pairs)
  let corrSum = 0;
  let pairCount = 0;
  let minCorr = 1.0, maxCorr = -1.0;
  let minPair = '', maxPair = '';

  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const c = corrMatrix[i][j];
      corrSum += c;
      pairCount++;
      if (c < minCorr) { minCorr = c; minPair = `${selectedTickers[i]} / ${selectedTickers[j]}`; }
      if (c > maxCorr) { maxCorr = c; maxPair = `${selectedTickers[i]} / ${selectedTickers[j]}`; }
    }
  }

  const avgCorr = pairCount > 0 ? corrSum / pairCount : 0;

  // 11. INTERNAL VALIDATION & MATHEMATICAL AUDIT CHECKS
  const sumWeights = weights.reduce((s, w) => s + w, 0);
  const weightsCheck = Math.abs(sumWeights - 1.0) < 1e-6;
  const volConsistencyCheck = Math.abs(invVolPortVol - covMatrixPortVol) < 1e-5;

  // 12. ROLLING RISK DIAGNOSTICS CALCULATIONS (Day 2 Handout Modules)
  // Benchmark SPY daily returns
  let spySeries = priceDataMap['SPY'];
  if (!spySeries || spySeries.length < numDays) {
    const spyRand = createSeededRandom(stringToSeed('SPY_' + lookback));
    let p = 520.0;
    spySeries = [{ date: dates[0], close: p }];
    for (let d = 1; d < numDays; d++) {
      const r = (0.12 / 252) + ((spyRand() - 0.48) * 0.012);
      p = p * (1 + r);
      spySeries.push({ date: dates[d], close: Number(p.toFixed(2)) });
    }
  }

  const spyReturns = [];
  for (let t = 1; t < numDays; t++) {
    const pPrev = spySeries[t - 1].close || 1;
    const pCurr = spySeries[t].close || 1;
    spyReturns.push((pCurr - pPrev) / pPrev);
  }

  // A. Rolling Correlation (30-day and 90-day windows)
  const W_30 = 30;
  const W_90 = 90;

  const rollingCorr30D = {
    dates: [],
    avgCorr: [],
    minPairCorr: [],
    maxPairCorr: [],
    currentAvg: null
  };

  const rollingCorr90D = {
    dates: [],
    avgCorr: [],
    currentAvg: null
  };

  // Compute 30D Rolling Correlation
  if (numReturns >= W_30) {
    for (let t = W_30 - 1; t < numReturns; t++) {
      const rollDate = dates[t + 1];
      let sumPairCorr = 0;
      let pCount = 0;
      let minC = 1.0, maxC = -1.0;

      for (let i = 0; i < N; i++) {
        const sliceI = returns[i].slice(t - W_30 + 1, t + 1);
        const meanI = sliceI.reduce((s, v) => s + v, 0) / W_30;
        let varI = 0;
        for (let k = 0; k < W_30; k++) varI += Math.pow(sliceI[k] - meanI, 2);

        for (let j = i + 1; j < N; j++) {
          const sliceJ = returns[j].slice(t - W_30 + 1, t + 1);
          const meanJ = sliceJ.reduce((s, v) => s + v, 0) / W_30;
          let varJ = 0;
          let covIJ = 0;
          for (let k = 0; k < W_30; k++) {
            varJ += Math.pow(sliceJ[k] - meanJ, 2);
            covIJ += (sliceI[k] - meanI) * (sliceJ[k] - meanJ);
          }
          const denom = Math.sqrt(varI * varJ);
          const rIJ = denom > 0 ? Math.max(-1, Math.min(1, covIJ / denom)) : 0;
          sumPairCorr += rIJ;
          pCount++;
          if (rIJ < minC) minC = rIJ;
          if (rIJ > maxC) maxC = rIJ;
        }
      }

      const avgC = pCount > 0 ? sumPairCorr / pCount : 0;
      rollingCorr30D.dates.push(rollDate);
      rollingCorr30D.avgCorr.push(Number(avgC.toFixed(3)));
      rollingCorr30D.minPairCorr.push(Number(minC.toFixed(3)));
      rollingCorr30D.maxPairCorr.push(Number(maxC.toFixed(3)));
    }
    rollingCorr30D.currentAvg = rollingCorr30D.avgCorr[rollingCorr30D.avgCorr.length - 1];
  }

  // Compute 90D Rolling Correlation
  if (numReturns >= W_90) {
    for (let t = W_90 - 1; t < numReturns; t++) {
      const rollDate = dates[t + 1];
      let sumPairCorr = 0;
      let pCount = 0;

      for (let i = 0; i < N; i++) {
        const sliceI = returns[i].slice(t - W_90 + 1, t + 1);
        const meanI = sliceI.reduce((s, v) => s + v, 0) / W_90;
        let varI = 0;
        for (let k = 0; k < W_90; k++) varI += Math.pow(sliceI[k] - meanI, 2);

        for (let j = i + 1; j < N; j++) {
          const sliceJ = returns[j].slice(t - W_90 + 1, t + 1);
          const meanJ = sliceJ.reduce((s, v) => s + v, 0) / W_90;
          let varJ = 0;
          let covIJ = 0;
          for (let k = 0; k < W_90; k++) {
            varJ += Math.pow(sliceJ[k] - meanJ, 2);
            covIJ += (sliceI[k] - meanI) * (sliceJ[k] - meanJ);
          }
          const denom = Math.sqrt(varI * varJ);
          const rIJ = denom > 0 ? Math.max(-1, Math.min(1, covIJ / denom)) : 0;
          sumPairCorr += rIJ;
          pCount++;
        }
      }

      const avgC = pCount > 0 ? sumPairCorr / pCount : 0;
      rollingCorr90D.dates.push(rollDate);
      rollingCorr90D.avgCorr.push(Number(avgC.toFixed(3)));
    }
    rollingCorr90D.currentAvg = rollingCorr90D.avgCorr[rollingCorr90D.avgCorr.length - 1];
  }

  // B. Rolling 30D Sharpe Ratio (Portfolio vs Equal-Weight)
  const rollingSharpe30D = {
    dates: [],
    portSharpe: [],
    eqSharpe: [],
    currentPortSharpe: null,
    minSharpe: null,
    maxSharpe: null
  };

  if (numReturns >= W_30) {
    let minSh = 999, maxSh = -999;
    for (let t = W_30 - 1; t < numReturns; t++) {
      const rollDate = dates[t + 1];
      const pSlice = portfolioDailyReturns.slice(t - W_30 + 1, t + 1);
      const eqSlice = equalWeightDailyReturns.slice(t - W_30 + 1, t + 1);

      const pMean = pSlice.reduce((s, v) => s + v, 0) / W_30;
      const eqMean = eqSlice.reduce((s, v) => s + v, 0) / W_30;

      let pVar = 0;
      let eqVar = 0;
      for (let k = 0; k < W_30; k++) {
        pVar += Math.pow(pSlice[k] - pMean, 2);
        eqVar += Math.pow(eqSlice[k] - eqMean, 2);
      }
      pVar = pVar / (W_30 - 1);
      eqVar = eqVar / (W_30 - 1);

      const pVol = Math.sqrt(pVar) * Math.sqrt(252);
      const eqVol = Math.sqrt(eqVar) * Math.sqrt(252);

      const pSh = pVol > 0 ? (pMean * 252 - DEFAULT_RISK_FREE_RATE) / pVol : 0;
      const eqSh = eqVol > 0 ? (eqMean * 252 - DEFAULT_RISK_FREE_RATE) / eqVol : 0;

      rollingSharpe30D.dates.push(rollDate);
      rollingSharpe30D.portSharpe.push(Number(pSh.toFixed(2)));
      rollingSharpe30D.eqSharpe.push(Number(eqSh.toFixed(2)));

      if (pSh < minSh) minSh = pSh;
      if (pSh > maxSh) maxSh = pSh;
    }
    rollingSharpe30D.currentPortSharpe = rollingSharpe30D.portSharpe[rollingSharpe30D.portSharpe.length - 1];
    rollingSharpe30D.minSharpe = Number(minSh.toFixed(2));
    rollingSharpe30D.maxSharpe = Number(maxSh.toFixed(2));
  }

  // C. Rolling 30D Beta vs SPY
  const rollingBeta30D = {
    dates: [],
    beta: [],
    currentBeta: null,
    minBeta: null,
    maxBeta: null
  };

  if (numReturns >= W_30 && spyReturns.length >= numReturns) {
    let minB = 999, maxB = -999;
    for (let t = W_30 - 1; t < numReturns; t++) {
      const rollDate = dates[t + 1];
      const pSlice = portfolioDailyReturns.slice(t - W_30 + 1, t + 1);
      const spySlice = spyReturns.slice(t - W_30 + 1, t + 1);

      const pMean = pSlice.reduce((s, v) => s + v, 0) / W_30;
      const spyMean = spySlice.reduce((s, v) => s + v, 0) / W_30;

      let covP_Spy = 0;
      let varSpy = 0;
      for (let k = 0; k < W_30; k++) {
        covP_Spy += (pSlice[k] - pMean) * (spySlice[k] - spyMean);
        varSpy += Math.pow(spySlice[k] - spyMean, 2);
      }
      covP_Spy = covP_Spy / (W_30 - 1);
      varSpy = varSpy / (W_30 - 1);

      const betaVal = varSpy > 0 ? covP_Spy / varSpy : 1.0;
      rollingBeta30D.dates.push(rollDate);
      rollingBeta30D.beta.push(Number(betaVal.toFixed(3)));

      if (betaVal < minB) minB = betaVal;
      if (betaVal > maxB) maxB = betaVal;
    }
    rollingBeta30D.currentBeta = rollingBeta30D.beta[rollingBeta30D.beta.length - 1];
    rollingBeta30D.minBeta = Number(minB.toFixed(3));
    rollingBeta30D.maxBeta = Number(maxB.toFixed(3));
  }

  console.group('🔍 [QuantStudio Portfolio Mathematical Audit - Return-Oriented Optimization]');
  console.log('Selected Assets (K):', selectedTickers);
  console.log('Backtest Date Range:', `${startDate} to ${endDate} (${calendarDays} calendar days = ${years.toFixed(4)} years, ${numReturns} trading returns)`);
  console.log('Individual Stock Annualized Returns:', annReturns.map((r, i) => `${selectedTickers[i]}: ${(r * 100).toFixed(2)}%`).join(' | '));
  console.log('Return-Aware Weights (sum=1.0):', weights.map((w, i) => `${selectedTickers[i]}: ${(w * 100).toFixed(2)}%`).join(', '), `[Sum: ${(sumWeights * 100).toFixed(4)}% | Valid: ${weightsCheck}]`);
  console.log('Portfolio Expected Annual Return:', `${(invVolExpectedRet * 100).toFixed(2)}%`, `[Formula: sum(w_i * r_i) = ${weights.map((w, i) => `${(w * 100).toFixed(1)}%*${(annReturns[i] * 100).toFixed(1)}%`).join(' + ')}]`);
  console.log('Annualized Portfolio Volatility:', `${(invVolPortVol * 100).toFixed(2)}%`, `[From Daily Returns: ${(invVolPortVol * 100).toFixed(2)}% vs Matrix: ${(covMatrixPortVol * 100).toFixed(2)}% | Valid: ${volConsistencyCheck}]`);
  console.log(`Sharpe Ratio (Rf=${(DEFAULT_RISK_FREE_RATE * 100).toFixed(1)}%):`, invVolSharpe.toFixed(4), `[Formula: (${(invVolExpectedRet * 100).toFixed(2)}% - ${(DEFAULT_RISK_FREE_RATE * 100).toFixed(1)}%) / ${(invVolPortVol * 100).toFixed(2)}%]`);
  console.log('Equal Weight Benchmark: Return =', `${(eqExpectedRet * 100).toFixed(2)}%`, ', Vol =', `${(eqPortVol * 100).toFixed(2)}%`, ', Sharpe =', eqSharpe.toFixed(4));
  console.log('Rolling 30D Avg Correlation:', rollingCorr30D.currentAvg !== null ? rollingCorr30D.currentAvg : 'N/A (<30d)');
  console.log('Rolling 30D Sharpe:', rollingSharpe30D.currentPortSharpe !== null ? rollingSharpe30D.currentPortSharpe : 'N/A (<30d)');
  console.log('Rolling 30D Beta vs SPY:', rollingBeta30D.currentBeta !== null ? rollingBeta30D.currentBeta : 'N/A (<30d)');
  console.groupEnd();

  return {
    tickers: selectedTickers,
    dates: backtestDates,
    startDate,
    endDate,
    calendarDays,
    years,
    lookback,
    lookbackLabel: LOOKBACK_LABELS[lookback] || '6M',
    riskFreeRate: DEFAULT_RISK_FREE_RATE,
    startPortfolioValue,
    endPortfolioValue,
    eqStartPortfolioValue,
    eqEndPortfolioValue,
    annReturns,
    assetVols,
    assetSharpes,
    rawWeights,
    weights,
    returnContributions,
    primaryReturnDriver,
    primaryReturnDriverCagr,
    equalWeights,
    equalWeightVal,
    covMatrix,
    corrMatrix,
    invVolPortVol,
    eqPortVol,
    invVolExpectedRet,
    eqExpectedRet,
    invVolSharpe,
    eqSharpe,
    riskReductionPct,
    avgCorr,
    minCorr,
    maxCorr,
    minPair,
    maxPair,
    assetCumulativeSeries,
    invVolPortfolioSeries,
    eqPortfolioSeries,
    rollingCorr30D,
    rollingCorr90D,
    rollingSharpe30D,
    rollingBeta30D
  };
}

// Render Header Metrics Summary
function renderMetricsSummary(data) {
  document.getElementById('inv-vol-p-vol').textContent = `${(data.invVolPortVol * 100).toFixed(2)}%`;
  document.getElementById('inv-vol-vs-eq').textContent = `vs ${(data.eqPortVol * 100).toFixed(2)}% Equal Weight`;

  document.getElementById('risk-reduction').textContent = `-${data.riskReductionPct.toFixed(1)}%`;

  document.getElementById('portfolio-return').textContent = `${(data.invVolExpectedRet * 100).toFixed(2)}%`;
  const rfText = (data.riskFreeRate * 100).toFixed(1);
  document.getElementById('portfolio-sharpe').textContent = `Sharpe Ratio: ${data.invVolSharpe.toFixed(2)} (Rf = ${rfText}%)`;

  const lookbackLabelEl = document.getElementById('methodology-lookback-label');
  if (lookbackLabelEl) {
    lookbackLabelEl.textContent = `${data.lookbackLabel || '6M'} lookback, ${data.calendarDays}d`;
  }

  // Primary Return Driver
  const driverEl = document.getElementById('highest-vol-asset');
  const driverValEl = document.getElementById('highest-vol-val');
  if (driverEl && data.primaryReturnDriver) {
    driverEl.textContent = data.primaryReturnDriver;
  }
  if (driverValEl && data.primaryReturnDriverCagr !== undefined) {
    driverValEl.textContent = `${(data.primaryReturnDriverCagr * 100).toFixed(1)}% Ann. Return`;
  }
}

// Render Covariance or Correlation Heatmap Matrix Table
function renderMatrixTable(data) {
  const headRow = document.getElementById('matrix-head-row');
  const body = document.getElementById('matrix-body');

  headRow.innerHTML = `<th>Asset</th>` + data.tickers.map(t => `<th>${t}</th>`).join('');

  const matrix = activeMatrixMode === 'corr' ? data.corrMatrix : data.covMatrix;

  let bodyHtml = '';
  for (let i = 0; i < data.tickers.length; i++) {
    let rowHtml = `<tr><td class="header-col">${data.tickers[i]}</td>`;
    for (let j = 0; j < data.tickers.length; j++) {
      const val = matrix[i][j];
      const isDiagonal = (i === j);

      let cellBg = '#f8fafc';
      let textColor = '#0f172a';
      let displayVal = '';

      if (activeMatrixMode === 'corr') {
        displayVal = val.toFixed(2);
        if (isDiagonal) {
          cellBg = '#e2e8f0';
          textColor = '#0f172a';
        } else if (val > 0.6) {
          cellBg = `rgba(5, 150, 105, ${Math.min(val * 0.4, 0.45)})`;
          textColor = '#065f46';
        } else if (val < 0.2) {
          cellBg = `rgba(225, 29, 72, ${Math.min(Math.abs(val) * 0.35 + 0.1, 0.35)})`;
          textColor = '#9f1239';
        } else {
          cellBg = `rgba(37, 99, 235, ${val * 0.25})`;
          textColor = '#1e3a8a';
        }
      } else {
        displayVal = (val * 10000).toFixed(1);
        cellBg = isDiagonal ? '#e2e8f0' : '#f1f5f9';
        textColor = '#0f172a';
      }

      rowHtml += `<td style="background-color: ${cellBg}; color: ${textColor};" title="${data.tickers[i]} vs ${data.tickers[j]}: ${val.toFixed(4)}">${displayVal}</td>`;
    }
    rowHtml += `</tr>`;
    bodyHtml += rowHtml;
  }

  body.innerHTML = bodyHtml;
}

// Render Correlation & Hedging Insights Card
function renderMatrixInsights(data) {
  const avgCorrEl = document.getElementById('avg-corr-val');
  const maxPairEl = document.getElementById('max-corr-pair');
  const minPairEl = document.getElementById('min-corr-pair');
  const regimeEl = document.getElementById('diversification-regime');

  if (avgCorrEl) avgCorrEl.textContent = `${data.avgCorr.toFixed(2)}`;
  if (maxPairEl) maxPairEl.textContent = `${data.maxPair} (${data.maxCorr.toFixed(2)})`;
  if (minPairEl) minPairEl.textContent = `${data.minPair} (${data.minCorr.toFixed(2)})`;

  if (regimeEl) {
    if (data.avgCorr < 0.35) {
      regimeEl.textContent = `High Hedging / Low Co-movement (${(data.avgCorr * 100).toFixed(0)}%)`;
      regimeEl.style.color = 'var(--emerald-600)';
    } else if (data.avgCorr <= 0.60) {
      regimeEl.textContent = `Moderate Diversification (${(data.avgCorr * 100).toFixed(0)}%)`;
      regimeEl.style.color = 'var(--primary)';
    } else {
      regimeEl.textContent = `High Systemic Co-movement (${(data.avgCorr * 100).toFixed(0)}%)`;
      regimeEl.style.color = 'var(--amber-600)';
    }
  }
}

// Render Weights Breakdown Table & Allocation Donut Chart
function renderWeightsTableAndDonut(data) {
  const tbody = document.getElementById('weights-table-body');
  const eqWeightPct = (data.equalWeightVal * 100).toFixed(1);

  let html = '';
  for (let i = 0; i < data.tickers.length; i++) {
    const t = data.tickers[i];
    const annRet = (data.annReturns[i] * 100).toFixed(1);
    const annVol = (data.assetVols[i] * 100).toFixed(1);
    const sharpeVal = (data.assetSharpes && data.assetSharpes[i] !== undefined) ? data.assetSharpes[i].toFixed(2) : '--';
    const optWeightPct = (data.weights[i] * 100).toFixed(1);
    const retContribPct = ((data.returnContributions ? data.returnContributions[i] : data.weights[i] * data.annReturns[i]) * 100).toFixed(2);
    const weightDiff = (data.weights[i] * 100 - Number(eqWeightPct)).toFixed(1);

    let badgeClass = 'neutral';
    let diffText = `${weightDiff > 0 ? '+' : ''}${weightDiff}%`;
    if (weightDiff > 1) badgeClass = 'overweight';
    else if (weightDiff < -1) badgeClass = 'underweight';

    const retClass = data.annReturns[i] < 0 ? 'text-danger' : 'text-success';
    const contribClass = Number(retContribPct) < 0 ? 'text-danger' : 'text-success';

    html += `
      <tr>
        <td>
          <span class="ticker-pill">
            <span class="color-dot" style="background: ${getAssetColor(i)};"></span>
            ${t}
          </span>
        </td>
        <td class="${retClass}">+${annRet}%</td>
        <td>${annVol}%</td>
        <td><strong>${sharpeVal}</strong></td>
        <td><strong>${optWeightPct}%</strong></td>
        <td class="${contribClass}">+${retContribPct}%</td>
        <td><span class="utility-badge ${badgeClass}">${diffText}</span></td>
      </tr>
    `;
  }

  tbody.innerHTML = html;

  // Chart.js Donut Allocation
  const ctx = document.getElementById('allocationChart').getContext('2d');
  if (allocationChartInstance) allocationChartInstance.destroy();

  const colors = data.tickers.map((_, i) => getAssetColor(i));

  allocationChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: data.tickers,
      datasets: [{
        data: data.weights.map(w => Number((w * 100).toFixed(1))),
        backgroundColor: colors,
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#334155',
            font: { family: 'Plus Jakarta Sans', size: 12, weight: '600' },
            padding: 12
          }
        },
        tooltip: {
          callbacks: {
            label: (item) => ` ${item.label}: ${item.raw}% (Return-Aware Weight)`
          }
        }
      },
      cutout: '65%'
    }
  });
}

// Render Volatility Spectrum Bar Chart
function renderVolatilitySpectrumChart(data) {
  const ctx = document.getElementById('volatilitySpectrumChart').getContext('2d');
  if (volatilityChartInstance) volatilityChartInstance.destroy();

  const labels = [...data.tickers, 'Equal-Weight Port.', 'Optimized Portfolio'];
  const volValues = [
    ...data.assetVols.map(v => Number((v * 100).toFixed(1))),
    Number((data.eqPortVol * 100).toFixed(1)),
    Number((data.invVolPortVol * 100).toFixed(1))
  ];

  const barColors = [
    ...data.tickers.map((_, i) => getAssetColor(i)),
    '#64748b', // Slate for equal weight
    '#2563eb'  // Primary Blue for return-optimized portfolio
  ];

  volatilityChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Annualized Volatility (%)',
        data: volValues,
        backgroundColor: barColors,
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (item) => ` ${item.raw}% Annualized Risk`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          title: { display: true, text: 'Annualized Volatility (%)', color: '#475569', font: { size: 12, weight: '600' } },
          ticks: { color: '#475569' },
          grid: { color: '#f1f5f9' }
        },
        x: {
          ticks: { color: '#1e293b' },
          grid: { display: false }
        }
      }
    }
  });
}

// Render Normalized Cumulative Price Performance Backtest Line Chart
function renderPerformanceChart(data) {
  const ctx = document.getElementById('performanceChart').getContext('2d');
  if (performanceChartInstance) performanceChartInstance.destroy();

  const datasets = [
    {
      label: 'Return-Oriented Optimized Portfolio',
      data: data.invVolPortfolioSeries.map(v => Number(v.toFixed(2))),
      borderColor: '#2563eb',
      borderWidth: 3,
      pointRadius: 0,
      fill: false
    },
    {
      label: 'Equal Weight Portfolio',
      data: data.eqPortfolioSeries.map(v => Number(v.toFixed(2))),
      borderColor: '#64748b',
      borderWidth: 2,
      borderDash: [4, 4],
      pointRadius: 0,
      fill: false
    }
  ];

  data.tickers.forEach((t, i) => {
    datasets.push({
      label: t,
      data: data.assetCumulativeSeries[t].map(v => Number(v.toFixed(2))),
      borderColor: getAssetColor(i),
      borderWidth: 1.5,
      pointRadius: 0,
      hidden: i > 2
    });
  });

  performanceChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.dates,
      datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          position: 'top',
          labels: { color: '#1e293b', font: { family: 'Plus Jakarta Sans', size: 11 } }
        },
        tooltip: {
          callbacks: {
            label: (item) => ` ${item.dataset.label}: $${item.raw.toFixed(2)}`
          }
        }
      },
      scales: {
        y: {
          title: { display: true, text: 'Growth of $100 Base', color: '#475569', font: { size: 12, weight: '600' } },
          ticks: { color: '#475569' },
          grid: { color: '#f1f5f9' }
        },
        x: {
          ticks: { color: '#475569', maxTicksLimit: 8 },
          grid: { display: false }
        }
      }
    }
  });
}

// Render Compact Rolling Risk Diagnostics Dashboard (Day 2 Handout Modules)
function renderRollingDiagnostics(data) {
  if (rollingCorrChartInstance) {
    rollingCorrChartInstance.destroy();
    rollingCorrChartInstance = null;
  }
  if (rollingSharpeChartInstance) {
    rollingSharpeChartInstance.destroy();
    rollingSharpeChartInstance = null;
  }
  if (rollingBetaChartInstance) {
    rollingBetaChartInstance.destroy();
    rollingBetaChartInstance = null;
  }

  const summaryEl = document.getElementById('rolling-stats-summary');
  const pillCorr = document.getElementById('pill-rolling-corr');
  const pillSharpe = document.getElementById('pill-rolling-sharpe');
  const pillBeta = document.getElementById('pill-rolling-beta');

  const containerCorr = document.getElementById('container-rolling-corr');
  const containerSharpe = document.getElementById('container-rolling-sharpe');
  const containerBeta = document.getElementById('container-rolling-beta');

  const noticeCorr = document.getElementById('notice-rolling-corr');
  const noticeSharpe = document.getElementById('notice-rolling-sharpe');
  const noticeBeta = document.getElementById('notice-rolling-beta');

  const has30D = data && data.rollingCorr30D && data.rollingCorr30D.dates && data.rollingCorr30D.dates.length > 0;

  if (!has30D) {
    // Insufficient trading days for rolling 30D window (< 30 days, e.g. 1M lookback)
    if (summaryEl) summaryEl.innerHTML = '<span class="badge badge-warning">Insufficient History for 30D Windows (&lt; 30d)</span>';
    if (pillCorr) pillCorr.textContent = '30D: N/A (<30d)';
    if (pillSharpe) pillSharpe.textContent = 'Current: N/A (<30d)';
    if (pillBeta) pillBeta.textContent = 'Current β: N/A (<30d)';

    const msg = `
      <div style="padding: 1rem; color: var(--slate-600);">
        <strong>⚠️ Insufficient Lookback for 30-Day Rolling Diagnostics</strong>
        <p style="font-size: 0.75rem; margin-top: 0.35rem; color: var(--slate-500);">
          Currently <strong>${data.dates.length}</strong> trading days available in <strong>${data.lookbackLabel}</strong> lookback.
          Please select <strong>3M, 6M, 1Y, or 2Y</strong> lookback to generate dynamic rolling correlation, rolling Sharpe, and rolling beta diagnostics.
        </p>
      </div>
    `;

    if (containerCorr) containerCorr.classList.add('hidden');
    if (containerSharpe) containerSharpe.classList.add('hidden');
    if (containerBeta) containerBeta.classList.add('hidden');

    if (noticeCorr) { noticeCorr.classList.remove('hidden'); noticeCorr.innerHTML = msg; }
    if (noticeSharpe) { noticeSharpe.classList.remove('hidden'); noticeSharpe.innerHTML = msg; }
    if (noticeBeta) { noticeBeta.classList.remove('hidden'); noticeBeta.innerHTML = msg; }
    return;
  }

  // Display Containers and Hide Notices
  if (containerCorr) containerCorr.classList.remove('hidden');
  if (containerSharpe) containerSharpe.classList.remove('hidden');
  if (containerBeta) containerBeta.classList.remove('hidden');

  if (noticeCorr) noticeCorr.classList.add('hidden');
  if (noticeSharpe) noticeSharpe.classList.add('hidden');
  if (noticeBeta) noticeBeta.classList.add('hidden');

  const corr30 = data.rollingCorr30D;
  const corr90 = data.rollingCorr90D;
  const sharpe30 = data.rollingSharpe30D;
  const beta30 = data.rollingBeta30D;

  // Update Summary Badges
  if (summaryEl) {
    const avg30Str = corr30.currentAvg !== null ? corr30.currentAvg.toFixed(2) : '--';
    const sh30Str = sharpe30.currentPortSharpe !== null ? sharpe30.currentPortSharpe.toFixed(2) : '--';
    const b30Str = beta30.currentBeta !== null ? beta30.currentBeta.toFixed(2) : '--';

    summaryEl.innerHTML = `
      <span class="funnel-pill highlight">30D Avg Corr: <strong>${avg30Str}</strong></span>
      <span class="funnel-pill highlight">30D Sharpe: <strong>${sh30Str}</strong></span>
      <span class="funnel-pill highlight">30D Beta: <strong>${b30Str}</strong></span>
    `;
  }

  // Update Individual Card Header Pills
  if (pillCorr) {
    const c30Val = corr30.currentAvg !== null ? corr30.currentAvg.toFixed(2) : '--';
    const c90Val = corr90.currentAvg !== null ? corr90.currentAvg.toFixed(2) : 'N/A (<90d)';
    pillCorr.textContent = `30D: ${c30Val} | 90D: ${c90Val}`;
  }

  if (pillSharpe) {
    const curSh = sharpe30.currentPortSharpe !== null ? sharpe30.currentPortSharpe.toFixed(2) : '--';
    const minSh = sharpe30.minSharpe !== null ? sharpe30.minSharpe.toFixed(2) : '--';
    const maxSh = sharpe30.maxSharpe !== null ? sharpe30.maxSharpe.toFixed(2) : '--';
    pillSharpe.textContent = `Current: ${curSh} (Range: ${minSh} to ${maxSh})`;
  }

  if (pillBeta) {
    const curB = beta30.currentBeta !== null ? beta30.currentBeta.toFixed(2) : '--';
    let bTag = 'Moderate';
    if (beta30.currentBeta !== null) {
      if (beta30.currentBeta > 1.25) bTag = 'High Sensitivity';
      else if (beta30.currentBeta < 0.85) bTag = 'Defensive';
    }
    pillBeta.textContent = `Current β: ${curB} (${bTag})`;
  }

  // 1. Chart: Rolling Correlation (30D & 90D)
  const ctxCorr = document.getElementById('rollingCorrChart')?.getContext('2d');
  if (ctxCorr) {
    const corrDatasets = [
      {
        label: '30D Avg Pairwise Correlation',
        data: corr30.avgCorr,
        borderColor: '#2563eb',
        borderWidth: 2.5,
        pointRadius: 0,
        fill: false,
        tension: 0.2
      }
    ];

    // If 90D rolling correlation exists, align it with the 30D dates timeline
    if (corr90 && corr90.dates && corr90.dates.length > 0) {
      // Map 90D values to match the 30D dates array
      const map90 = {};
      corr90.dates.forEach((d, i) => { map90[d] = corr90.avgCorr[i]; });
      const aligned90Data = corr30.dates.map(d => (map90[d] !== undefined ? map90[d] : null));

      corrDatasets.push({
        label: '90D Avg Pairwise Correlation',
        data: aligned90Data,
        borderColor: '#059669',
        borderWidth: 2.5,
        pointRadius: 0,
        fill: false,
        tension: 0.2
      });
    }

    // Add min/max pair range indicators
    corrDatasets.push(
      {
        label: '30D Max Pair Correlation',
        data: corr30.maxPairCorr,
        borderColor: 'rgba(225, 29, 72, 0.45)',
        borderWidth: 1.5,
        borderDash: [3, 3],
        pointRadius: 0,
        fill: false,
        tension: 0.2
      },
      {
        label: '30D Min Pair Correlation',
        data: corr30.minPairCorr,
        borderColor: 'rgba(8, 145, 178, 0.45)',
        borderWidth: 1.5,
        borderDash: [3, 3],
        pointRadius: 0,
        fill: false,
        tension: 0.2
      }
    );

    rollingCorrChartInstance = new Chart(ctxCorr, {
      type: 'line',
      data: {
        labels: corr30.dates,
        datasets: corrDatasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { color: '#334155', font: { family: 'Plus Jakarta Sans', size: 10, weight: '600' }, boxWidth: 12, padding: 8 }
          },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.dataset.label}: ${item.raw !== null ? item.raw : 'N/A'}`
            }
          }
        },
        scales: {
          y: {
            title: { display: true, text: 'Pairwise Correlation [r]', color: '#475569', font: { size: 10, weight: '600' } },
            ticks: { color: '#475569' },
            grid: { color: '#f1f5f9' },
            suggestedMin: -0.2,
            suggestedMax: 1.0
          },
          x: {
            ticks: { color: '#475569', maxTicksLimit: 6 },
            grid: { display: false }
          }
        }
      }
    });
  }

  // 2. Chart: Rolling Sharpe Ratio (Portfolio vs Equal-Weight)
  const ctxSharpe = document.getElementById('rollingSharpeChart')?.getContext('2d');
  if (ctxSharpe) {
    const zeroLineData = sharpe30.dates.map(() => 0.0);

    rollingSharpeChartInstance = new Chart(ctxSharpe, {
      type: 'line',
      data: {
        labels: sharpe30.dates,
        datasets: [
          {
            label: 'Optimized Portfolio 30D Sharpe',
            data: sharpe30.portSharpe,
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            borderWidth: 2.5,
            pointRadius: 0,
            fill: true,
            tension: 0.2
          },
          {
            label: 'Equal-Weight 30D Sharpe',
            data: sharpe30.eqSharpe,
            borderColor: '#64748b',
            borderWidth: 2,
            borderDash: [4, 4],
            pointRadius: 0,
            fill: false,
            tension: 0.2
          },
          {
            label: 'Zero Baseline (No Compensation)',
            data: zeroLineData,
            borderColor: 'rgba(225, 29, 72, 0.5)',
            borderWidth: 1.5,
            borderDash: [2, 2],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { color: '#334155', font: { family: 'Plus Jakarta Sans', size: 10, weight: '600' }, boxWidth: 12, padding: 8 }
          },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.dataset.label}: ${item.raw}`
            }
          }
        },
        scales: {
          y: {
            title: { display: true, text: 'Annualized Sharpe Ratio (Rf=0%)', color: '#475569', font: { size: 10, weight: '600' } },
            ticks: { color: '#475569' },
            grid: { color: '#f1f5f9' }
          },
          x: {
            ticks: { color: '#475569', maxTicksLimit: 6 },
            grid: { display: false }
          }
        }
      }
    });
  }

  // 3. Chart: Rolling Beta vs SPY
  const ctxBeta = document.getElementById('rollingBetaChart')?.getContext('2d');
  if (ctxBeta) {
    const marketLineData = beta30.dates.map(() => 1.0);

    rollingBetaChartInstance = new Chart(ctxBeta, {
      type: 'line',
      data: {
        labels: beta30.dates,
        datasets: [
          {
            label: 'Portfolio 30D Beta vs SPY',
            data: beta30.beta,
            borderColor: '#7c3aed',
            backgroundColor: 'rgba(124, 58, 237, 0.08)',
            borderWidth: 2.5,
            pointRadius: 0,
            fill: true,
            tension: 0.2
          },
          {
            label: 'Market Baseline (β = 1.0)',
            data: marketLineData,
            borderColor: '#94a3b8',
            borderWidth: 2,
            borderDash: [4, 4],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            labels: { color: '#334155', font: { family: 'Plus Jakarta Sans', size: 10, weight: '600' }, boxWidth: 12, padding: 8 }
          },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.dataset.label}: ${item.raw}`
            }
          }
        },
        scales: {
          y: {
            title: { display: true, text: 'Rolling Systematic Beta (β)', color: '#475569', font: { size: 10, weight: '600' } },
            ticks: { color: '#475569' },
            grid: { color: '#f1f5f9' },
            suggestedMin: 0.5,
            suggestedMax: 1.8
          },
          x: {
            ticks: { color: '#475569', maxTicksLimit: 6 },
            grid: { display: false }
          }
        }
      }
    });
  }
}

// =========================================================
// AI / OPENROUTER INTERPRETATION BOUNDARY
// JavaScript computes all numbers first. AI ONLY interprets.
// =========================================================
async function generateAIBrief(pipelineData, openRouterKey = '') {
  const briefContentEl = document.getElementById('ai-brief-content');
  briefContentEl.innerHTML = '<p class="loading-desc">Generating AI quantitative interpretation of screening survivors, diversification selection, and risk covariance...</p>';

  const { candidates, eligibleSurvivors, selectedPortfolioStocks, excludedEligibleStocks, portfolioData, rsiMax, macdHistMin } = pipelineData;

  const passedList = eligibleSurvivors.map(c => `${c.ticker} (RSI: ${c.rsi}, MACD Hist: ${c.macdHistogram})`);
  const failedList = candidates.filter(c => !c.passesScreen).map(c => `${c.ticker} [${c.failReason}]`);
  const selectedList = selectedPortfolioStocks.map(s => `${s.ticker} (${s.selectionReason})`);
  const excludedList = excludedEligibleStocks.map(e => `${e.ticker} (${e.selectionReason})`);

  let quantSummaryText = `
    Candidate Universe (${candidates.length}): ${candidates.map(c => c.ticker).join(', ')}
    Screening Rules: RSI < ${rsiMax} AND MACD Histogram > ${macdHistMin}
    Eligible Technical Survivors (${eligibleSurvivors.length}): ${passedList.join(', ') || 'None'}
    Screening Failures (${failedList.length}): ${failedList.join('; ') || 'None'}
    Selected Portfolio Stocks (${selectedPortfolioStocks.length}): ${selectedList.join('; ') || 'None'}
    Eligible but Excluded (${excludedEligibleStocks.length}): ${excludedList.join('; ') || 'None'}
  `;

  if (portfolioData) {
    const volsStr = portfolioData.tickers.map((t, i) => `${t}: ${(portfolioData.assetVols[i] * 100).toFixed(1)}%`).join(' | ');
    const retStr = portfolioData.tickers.map((t, i) => `${t}: ${(portfolioData.annReturns[i] * 100).toFixed(1)}%`).join(' | ');
    const sharpeStr = portfolioData.tickers.map((t, i) => `${t}: ${(portfolioData.assetSharpes[i] !== undefined ? portfolioData.assetSharpes[i].toFixed(2) : '--')}`).join(' | ');
    const weightsStr = portfolioData.tickers.map((t, i) => `${t}: ${(portfolioData.weights[i] * 100).toFixed(1)}%`).join(' | ');

    quantSummaryText += `
      Final Selected Portfolio (${portfolioData.tickers.length} stocks): ${portfolioData.tickers.join(', ')}
      Individual Asset Annualized Returns: ${retStr}
      Individual Asset Volatilities: ${volsStr}
      Individual Asset Sharpe Ratios: ${sharpeStr}
      Return-Aware Risk-Adjusted Weights: ${weightsStr}
      Expected Annual Portfolio Return: ${(portfolioData.invVolExpectedRet * 100).toFixed(2)}% (Equal Weight: ${(portfolioData.eqExpectedRet * 100).toFixed(2)}%)
      Annualized Portfolio Volatility: ${(portfolioData.invVolPortVol * 100).toFixed(2)}% (Equal Weight: ${(portfolioData.eqPortVol * 100).toFixed(2)}%)
      Sharpe Ratio (Rf = 0%): ${portfolioData.invVolSharpe.toFixed(2)} (Equal Weight: ${portfolioData.eqSharpe.toFixed(2)})
      Diversification Risk Reduction: ${portfolioData.riskReductionPct.toFixed(1)}% below average standalone asset risk
      Primary Return Driver: ${portfolioData.primaryReturnDriver} (${(portfolioData.primaryReturnDriverCagr * 100).toFixed(1)}% CAGR)
      Average Pairwise Correlation: ${portfolioData.avgCorr.toFixed(2)}
      Highest Pairwise Correlation: ${portfolioData.maxPair} (${portfolioData.maxCorr.toFixed(2)})
      Lowest Pairwise Correlation: ${portfolioData.minPair} (${portfolioData.minCorr.toFixed(2)})
    `;
  }

  if (openRouterKey) {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'anthropic/claude-sonnet-5',
          max_tokens: 1500,
          reasoning: { enabled: false },
          messages: [
            {
              role: 'system',
              content: 'You are an institutional quantitative research analyst. Interpret the pre-calculated deterministic screening, return-oriented diversification selection, and return-aware risk-adjusted portfolio optimization results. Do NOT invent or recalculate numbers. Discuss screening eligibility, why specific stocks were selected vs excluded, return-aware weights, Sharpe ratios, and covariance hedging dynamics.'
            },
            {
              role: 'user',
              content: `Analyze this quantitative screening and portfolio selection output for institutional investors:\n${quantSummaryText}\nProvide 3 structured, insightful bullet points.`
            }
          ]
        })
      });

      if (response.ok) {
        const json = await response.json();
        const aiNote = json.choices?.[0]?.message?.content;
        if (aiNote) {
          briefContentEl.innerHTML = formatMarkdownToHTML(aiNote);
          return;
        }
      }
    } catch (err) {
      console.warn('OpenRouter AI call failed, using built-in analytical generator:', err.message);
    }
  }

  // Built-in Rule-based Analytical Briefing Generator
  let analyticalBrief = `
    <p><strong>Quantitative Screening &amp; Portfolio Selection Assessment:</strong></p>
    <ul>
      <li><strong>Tiered Technical Momentum Screening:</strong> Screened <em>${candidates.length} candidate stocks</em> against momentum criteria (Preferred: RSI &lt; ${rsiMax} and MACD Hist &gt; ${macdHistMin}; Fallback: MACD Line &gt; Signal Line). <strong>${eligibleSurvivors.length} stock${eligibleSurvivors.length === 1 ? '' : 's'} qualified</strong> (${eligibleSurvivors.map(s => s.ticker).join(', ') || 'None'}), ensuring adequate depth for return-oriented portfolio construction.</li>
  `;

  if (portfolioData) {
    const selectedReasons = selectedPortfolioStocks.map(s => `<strong>${s.ticker}</strong> (${s.selectionRole || 'Core Asset'})`).join(', ');

    analyticalBrief += `
      <li><strong>Return &amp; Momentum-Driven Portfolio Selection:</strong> Evaluated all 3–5 stock combinations prioritizing historical annualized return (55%) and momentum/Sharpe quality (25%) while maintaining correlation and diversification controls (20%). Low volatility is treated as a risk constraint rather than an optimization objective, ensuring high-growth momentum leaders are preserved. Selected optimal <strong>${portfolioData.tickers.length}-stock portfolio</strong> (${selectedReasons}). Capital allocation is allocated via <strong>return-aware risk-adjusted weighting</strong> ($w_i \\propto r_i \\cdot Sharpe_i / \\sqrt{\\sigma_i}$, 40% cap).</li>
      <li><strong>Risk-Adjusted Return &amp; Covariance Dynamics:</strong> The selected portfolio achieves an Expected Annual Return of <strong>${(portfolioData.invVolExpectedRet * 100).toFixed(2)}%</strong> with an Annualized Volatility of <strong>${(portfolioData.invVolPortVol * 100).toFixed(2)}%</strong> (Sharpe Ratio: <strong>${portfolioData.invVolSharpe.toFixed(2)}</strong>). Return-aware weighting delivers a <strong>${portfolioData.riskReductionPct.toFixed(1)}% diversification risk reduction</strong> below the standalone weighted asset risk. Average pairwise correlation is <strong>${portfolioData.avgCorr.toFixed(2)}</strong>, with <strong>${portfolioData.minPair}</strong> (<em>r = ${portfolioData.minCorr.toFixed(2)}</em>) serving as the strongest covariance hedge.</li>
    `;
  } else if (eligibleSurvivors.length > 0 && eligibleSurvivors.length < 3) {
    analyticalBrief += `
      <li><strong>Insufficient Universe Advisory:</strong> With only ${eligibleSurvivors.length} candidate(s) in the universe, a 3–5 stock portfolio cannot be constructed. Please enter 6–8 candidate ticker symbols.</li>
    `;
  } else {
    analyticalBrief += `
      <li><strong>Zero Candidates Action:</strong> All candidates failed the screening constraints. Relax the RSI maximum threshold or adjust the MACD minimum to expand the pool.</li>
    `;
  }

  analyticalBrief += `</ul>`;
  briefContentEl.innerHTML = analyticalBrief;
}

function formatMarkdownToHTML(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .split('\n\n')
    .map(paragraph => `<p>${paragraph.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

// Stage 0 Validation Summary Card & Asset Breakdown Renderer
function renderValidationSummary(pipelineData) {
  const { candidates, eligibleSurvivors, selectedPortfolioStocks, portfolioData, rsiMax, macdHistMin } = pipelineData;

  const universeEl = document.getElementById('val-universe-tested');
  const countEl = document.getElementById('val-universe-count');
  const eligibleEl = document.getElementById('val-eligible-count');
  const ruleEl = document.getElementById('val-eligible-rule');
  const selectedEl = document.getElementById('val-selected-stocks');
  const modeEl = document.getElementById('val-selection-mode');
  const weightsEl = document.getElementById('val-weights-summary');
  const returnEl = document.getElementById('val-expected-return');
  const retNoteEl = document.getElementById('val-return-note');
  const volEl = document.getElementById('val-port-vol');
  const sharpeEl = document.getElementById('val-sharpe-ratio');
  const divEl = document.getElementById('val-div-benefit');
  const breakdownTbody = document.getElementById('val-breakdown-tbody');

  if (universeEl) universeEl.textContent = candidates.map(c => c.ticker).join(', ');
  if (countEl) countEl.textContent = `${candidates.length} Candidate Assets`;

  if (eligibleEl) eligibleEl.textContent = `${eligibleSurvivors.length} of ${candidates.length} Stocks Passed`;
  if (ruleEl) ruleEl.textContent = `RSI < ${rsiMax} & MACD Hist > ${macdHistMin}`;

  if (portfolioData && selectedPortfolioStocks.length >= 3) {
    const selTickers = selectedPortfolioStocks.map(s => s.ticker);
    if (selectedEl) selectedEl.textContent = selTickers.join(', ');
    if (modeEl) modeEl.textContent = `Optimal ${selTickers.length}-Stock Return-Oriented Allocation`;

    const weightsText = selTickers.map((t, i) => `${t}: ${(portfolioData.weights[i] * 100).toFixed(1)}%`).join(' | ');
    if (weightsEl) weightsEl.textContent = weightsText;

    const retSign = portfolioData.invVolExpectedRet >= 0 ? '+' : '';
    if (returnEl) {
      returnEl.textContent = `${retSign}${(portfolioData.invVolExpectedRet * 100).toFixed(2)}%`;
      returnEl.className = `val-content ${portfolioData.invVolExpectedRet < 0 ? 'text-danger' : 'text-success'}`;
    }
    if (retNoteEl) retNoteEl.textContent = `Weighted Historical CAGR (Equal Weight: ${(portfolioData.eqExpectedRet * 100).toFixed(2)}%)`;

    if (volEl) volEl.textContent = `${(portfolioData.invVolPortVol * 100).toFixed(2)}%`;
    if (sharpeEl) sharpeEl.textContent = `${portfolioData.invVolSharpe.toFixed(2)}`;
    if (divEl) {
      divEl.textContent = `${portfolioData.riskReductionPct.toFixed(1)}% Risk Reduction`;
      divEl.className = 'val-content text-success';
    }

    // Populate Individual Selected Asset Breakdown Table
    if (breakdownTbody) {
      let bHtml = '';
      portfolioData.tickers.forEach((ticker, idx) => {
        const cagr = portfolioData.annReturns[idx];
        const sharpe = portfolioData.assetSharpes[idx];
        const vol = portfolioData.assetVols[idx];
        const weight = portfolioData.weights[idx];
        const contrib = weight * cagr;

        const cagrSign = cagr >= 0 ? '+' : '';
        const contribSign = contrib >= 0 ? '+' : '';
        const companyName = STOCK_METADATA[ticker] || 'Selected Asset';

        bHtml += `
          <tr>
            <td><strong>${ticker}</strong></td>
            <td>${companyName}</td>
            <td class="${cagr < 0 ? 'text-danger' : 'text-success'}"><strong>${cagrSign}${(cagr * 100).toFixed(2)}%</strong></td>
            <td><strong>${sharpe.toFixed(2)}</strong></td>
            <td>${(vol * 100).toFixed(2)}%</td>
            <td><strong style="color: var(--primary);">${(weight * 100).toFixed(2)}%</strong></td>
            <td class="${contrib < 0 ? 'text-danger' : 'text-success'}">${contribSign}${(contrib * 100).toFixed(2)}%</td>
          </tr>
        `;
      });

      // Total Portfolio Summary Row
      const totalRetSign = portfolioData.invVolExpectedRet >= 0 ? '+' : '';
      bHtml += `
        <tr style="background: var(--slate-100); font-weight: 700; border-top: 2px solid var(--border);">
          <td colspan="2">Total Portfolio ($R_p$)</td>
          <td class="${portfolioData.invVolExpectedRet < 0 ? 'text-danger' : 'text-success'}">${totalRetSign}${(portfolioData.invVolExpectedRet * 100).toFixed(2)}%</td>
          <td>${portfolioData.invVolSharpe.toFixed(2)} (Sharpe)</td>
          <td>${(portfolioData.invVolPortVol * 100).toFixed(2)}% ($\sigma_p$)</td>
          <td style="color: var(--primary);">100.00%</td>
          <td class="${portfolioData.invVolExpectedRet < 0 ? 'text-danger' : 'text-success'}">${totalRetSign}${(portfolioData.invVolExpectedRet * 100).toFixed(2)}%</td>
        </tr>
      `;

      breakdownTbody.innerHTML = bHtml;
    }
  } else {
    if (selectedEl) selectedEl.textContent = 'Insufficient Eligible Stocks (< 3)';
    if (modeEl) modeEl.textContent = 'Portfolio Construction Paused';
    if (weightsEl) weightsEl.textContent = 'N/A';
    if (returnEl) {
      returnEl.textContent = '--%';
      returnEl.className = 'val-content';
    }
    if (volEl) volEl.textContent = '--%';
    if (sharpeEl) sharpeEl.textContent = '--';
    if (divEl) divEl.textContent = '--%';

    if (breakdownTbody) {
      breakdownTbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--slate-500); padding: 1.5rem;">
            Portfolio construction paused: fewer than 3 stocks passed the technical screening.
          </td>
        </tr>
      `;
    }
  }
}

// Multi-Universe Quantitative Audit Engine (Universes A, B, and C)
function runMultiUniverseAudit() {
  const auditSection = document.getElementById('multi-universe-audit-section');
  const tbody = document.getElementById('multi-universe-audit-tbody');
  if (!auditSection || !tbody) return;

  auditSection.classList.remove('hidden');
  tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:1.5rem;">⚡ Executing multi-universe quantitative audit across Universes A, B, and C...</td></tr>';

  const testUniverses = [
    {
      name: 'Universe A',
      desc: 'Tech, Growth, Staples, Energy',
      tickers: ['AAPL', 'NVDA', 'AMZN', 'META', 'JPM', 'JNJ', 'KO', 'XOM']
    },
    {
      name: 'Universe B',
      desc: 'Mega-Cap Tech, Retail, Industrials',
      tickers: ['MSFT', 'GOOGL', 'AVGO', 'COST', 'V', 'PG', 'CAT', 'CVX']
    },
    {
      name: 'Universe C',
      desc: 'Growth, Financials, Healthcare, Consumer',
      tickers: ['AMZN', 'NFLX', 'AMD', 'JPM', 'GS', 'UNH', 'WMT', 'XOM']
    }
  ];

  const rsiMax = Number(rsiMaxInput?.value) || 75;
  const macdHistMin = Number(macdHistMinInput?.value) || 0;
  const rsiPeriod = Number(rsiPeriodInput?.value) || 14;
  const macdParams = parseMACDParams(macdParamsInput?.value);

  const results = [];

  testUniverses.forEach((univ) => {
    // 1. Generate deterministic price series
    const priceMap = generateSyntheticPriceSeries(univ.tickers, currentLookback);

    // 2. Compute technical indicators
    const candidateResults = [];
    univ.tickers.forEach(ticker => {
      const series = priceMap[ticker];
      const closePrices = series.map(b => b.close);
      const rsiVal = calculateRSI(closePrices, rsiPeriod);
      const macdObj = calculateMACD(closePrices, macdParams.fast, macdParams.slow, macdParams.signal);
      
      const numDays = closePrices.length;
      const startP = closePrices[0] || 1;
      const endP = closePrices[numDays - 1] || 1;
      const years = (numDays - 1) / 252;
      const cagr = (startP > 0 && endP > 0 && years > 0) ? Math.pow(endP / startP, 1 / years) - 1 : 0;

      // Volatility
      const dailyRets = [];
      for (let t = 1; t < numDays; t++) {
        dailyRets.push((closePrices[t] - closePrices[t - 1]) / closePrices[t - 1]);
      }
      const meanRet = dailyRets.reduce((a, b) => a + b, 0) / (dailyRets.length || 1);
      let sumSq = 0;
      for (let t = 0; t < dailyRets.length; t++) sumSq += Math.pow(dailyRets[t] - meanRet, 2);
      const vol = Math.sqrt(sumSq / (dailyRets.length - 1)) * Math.sqrt(252);
      const sharpe = vol > 0 ? cagr / vol : 0;

      const passesTier1 = (rsiVal !== null && rsiVal < rsiMax) && (macdObj.macdHistogram !== null && macdObj.macdHistogram > macdHistMin);
      const passesTier2 = (rsiVal !== null && rsiVal < rsiMax) && (
        (macdObj.macdHistogram !== null && macdObj.macdHistogram >= 0) ||
        (macdObj.macd !== null && macdObj.signal !== null && macdObj.macd > macdObj.signal)
      );

      candidateResults.push({
        ticker,
        price: endP,
        rsi: rsiVal,
        macd: macdObj.macd,
        signal: macdObj.signal,
        macdHistogram: macdObj.macdHistogram,
        assetCAGR: cagr,
        volatility: vol,
        sharpe,
        passesTier1,
        passesTier2,
        momentumScore: Math.round(50 + (macdObj.macdHistogram || 0) * 20 + (cagr * 100) * 0.5)
      });
    });

    const tier1Count = candidateResults.filter(c => c.passesTier1).length;
    const tier2Count = candidateResults.filter(c => c.passesTier2).length;
    let eligibleSurvivors = [];
    if (tier1Count >= 3) {
      eligibleSurvivors = candidateResults.filter(c => c.passesTier1);
    } else if (tier2Count >= 3) {
      eligibleSurvivors = candidateResults.filter(c => c.passesTier2);
    } else {
      eligibleSurvivors = [...candidateResults].sort((a, b) => b.momentumScore - a.momentumScore).slice(0, 5);
    }

    const corrMap = computePairwiseCorrelations(univ.tickers, priceMap);
    const selection = performDiversificationAwareSelection(eligibleSurvivors, corrMap, priceMap, 3, 5);
    const selectedTickers = selection.selectedStocks.map(s => s.ticker);

    let quantData = null;
    if (selectedTickers.length >= 3) {
      quantData = computeSelectedPortfolioQuantData(selectedTickers, priceMap, currentLookback);
    }

    results.push({
      univ,
      candidateResults,
      eligibleSurvivors,
      selection,
      quantData
    });
  });

  let rowsHtml = '';
  results.forEach(res => {
    const u = res.univ;
    const eligCount = res.eligibleSurvivors.length;
    const q = res.quantData;

    let selectedHtml = '--';
    let weightsHtml = '--';
    let returnHtml = '--';
    let volHtml = '--';
    let sharpeHtml = '--';
    let divHtml = '--';

    if (q) {
      selectedHtml = q.tickers.map(t => `<strong>${t}</strong>`).join(', ');
      weightsHtml = q.tickers.map((t, i) => `${t}: <strong>${(q.weights[i] * 100).toFixed(1)}%</strong>`).join(' | ');
      const retSign = q.invVolExpectedRet >= 0 ? '+' : '';
      returnHtml = `<span class="${q.invVolExpectedRet < 0 ? 'text-danger' : 'text-success'}"><strong>${retSign}${(q.invVolExpectedRet * 100).toFixed(2)}%</strong></span>`;
      volHtml = `<strong>${(q.invVolPortVol * 100).toFixed(2)}%</strong>`;
      sharpeHtml = `<strong>${q.invVolSharpe.toFixed(2)}</strong>`;
      divHtml = `<span class="text-success"><strong>-${q.riskReductionPct.toFixed(1)}%</strong></span>`;
    } else {
      selectedHtml = '<span class="text-danger">Insufficient (<3)</span>';
      weightsHtml = 'Paused';
    }

    rowsHtml += `
      <tr>
        <td>
          <span class="audit-u-tag">${u.name}</span>
          <small class="text-muted">${u.desc}</small>
        </td>
        <td><code>${u.tickers.join(', ')}</code></td>
        <td><span class="badge ${eligCount >= 3 ? 'badge-success' : 'badge-danger'}">${eligCount} of 8</span></td>
        <td>${selectedHtml}</td>
        <td><small>${weightsHtml}</small></td>
        <td>${returnHtml}</td>
        <td>${volHtml}</td>
        <td>${sharpeHtml}</td>
        <td>${divHtml}</td>
        <td>
          <button type="button" class="btn-load-u" data-tickers="${u.tickers.join(', ')}">Load Universe</button>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = rowsHtml;

  // Add click handlers to "Load Universe" buttons inside the audit table
  tbody.querySelectorAll('.btn-load-u').forEach(btn => {
    btn.addEventListener('click', () => {
      const tickers = btn.getAttribute('data-tickers');
      if (tickers && candidateTickersInput) {
        candidateTickersInput.value = tickers;
        updateCandidateChips();
        runQuantitativeScreeningPipeline();
        document.getElementById('validation-summary-panel')?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  auditSection.scrollIntoView({ behavior: 'smooth' });
}
