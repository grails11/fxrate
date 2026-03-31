/**
 * fetchRate.js
 *
 * Rate fetching logic for FXRate.
 *
 * Source hierarchy (mirrors ATO guidelines):
 *   1. Reserve Bank of Australia (RBA) — primary, ATO-approved since Jan 2020
 *   2. Frankfurter / ECB — fallback for currencies not covered by RBA
 *
 * RBA publishes rates as: units of FOREIGN currency per 1 AUD
 * e.g. if USD/AUD = 0.65, the RBA publishes 0.65 (USD per 1 AUD)
 *
 * RBA CSV feed: https://www.rba.gov.au/statistics/frequency/exchange-rates.html
 * The public CSV endpoint returns all daily rates for the past ~3 months.
 * For older historical dates, we use the Frankfurter API as fallback.
 */

const RBA_CSV_URL =
  "https://www.rba.gov.au/statistics/tables/csv/f11-data.csv";

// Map our currency codes to the column headers in the RBA CSV
const RBA_COLUMN_MAP = {
  USD: "United States dollar",
  EUR: "Euro",
  GBP: "Pound sterling",
  JPY: "Japanese yen",
  CNY: "Chinese renminbi",
  HKD: "Hong Kong dollar",
  SGD: "Singapore dollar",
  NZD: "New Zealand dollar",
  CAD: "Canadian dollar",
  KRW: "South Korean won",
  THB: "Thai baht",
  MYR: "Malaysian ringgit",
  IDR: "Indonesian rupiah",
  PHP: "Philippine peso",
  VND: "Vietnamese dong",
  INR: "Indian rupee",
  SAR: "Saudi riyal",
  AED: "UAE dirham",
};

/**
 * Parse the RBA CSV into a usable map.
 * Returns: { "YYYY-MM-DD": { USD: 0.65, EUR: 0.60, ... }, ... }
 */
function parseRbaCsv(csvText) {
  const lines = csvText.split("\n").map((l) => l.trim()).filter(Boolean);

  // Find the header row (contains "Series ID" or date-like values)
  // RBA CSV structure:
  //   Row 0: Title row (currency names)
  //   Row 1: Series ID
  //   Row 2: Units
  //   Row 3: Frequency
  //   Row 4+: Data rows (date, values...)
  // We need to find the column for each currency from row 0

  const titleRow = lines[0].split(",").map((s) => s.replace(/"/g, "").trim());

  // Build column index map: currencyCode -> column index
  const colIndex = {};
  for (const [code, label] of Object.entries(RBA_COLUMN_MAP)) {
    const idx = titleRow.findIndex(
      (h) => h.toLowerCase().includes(label.toLowerCase())
    );
    if (idx !== -1) colIndex[code] = idx;
  }

  // Data rows start after the 4 header rows
  const ratesByDate = {};
  for (let i = 4; i < lines.length; i++) {
    const cols = lines[i].split(",").map((s) => s.replace(/"/g, "").trim());
    const dateRaw = cols[0];
    if (!dateRaw || !/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(dateRaw)) continue;

    // Convert "01-Jan-2024" to "2024-01-01"
    const d = new Date(dateRaw);
    if (isNaN(d)) continue;
    const iso = d.toISOString().split("T")[0];

    const rates = {};
    for (const [code, idx] of Object.entries(colIndex)) {
      const val = parseFloat(cols[idx]);
      if (!isNaN(val) && val > 0) rates[code] = val;
    }
    if (Object.keys(rates).length > 0) ratesByDate[iso] = rates;
  }

  return ratesByDate;
}

/**
 * Find the closest available business day at or before a given date
 * within the rate data map.
 */
function findClosestDate(ratesByDate, targetDate) {
  const dates = Object.keys(ratesByDate).sort();
  if (dates.length === 0) return null;

  // Find exact match first
  if (ratesByDate[targetDate]) return targetDate;

  // Find the closest prior date
  let closest = null;
  for (const d of dates) {
    if (d <= targetDate) closest = d;
    else break;
  }
  return closest;
}

/**
 * Fetch rate from RBA CSV feed.
 * RBA rates are: units of foreign currency per 1 AUD.
 * We convert to: units of AUD per 1 foreign currency (i.e. how much AUD = 1 FCY).
 */
async function fetchFromRba(fromCurrency, toCurrency, date) {
  // AUD is always the base in RBA data
  // Case 1: Converting FCY -> AUD (most common for accountants)
  //   RBA publishes: X FCY per 1 AUD
  //   So: 1 FCY = 1/X AUD
  // Case 2: Converting AUD -> FCY
  //   RBA publishes: X FCY per 1 AUD
  //   So: 1 AUD = X FCY
  // Case 3: FCY1 -> FCY2 (cross rate via AUD)
  //   1 FCY1 = (1/X1) AUD = (1/X1) * X2 FCY2

  const response = await fetch(RBA_CSV_URL);
  if (!response.ok) throw new Error("RBA data feed unavailable");
  const csv = await response.text();
  const ratesByDate = parseRbaCsv(csv);

  const actualDate = findClosestDate(ratesByDate, date);
  if (!actualDate) throw new Error("No RBA data available for this date range");

  const dayRates = ratesByDate[actualDate];

  let rate;

  if (fromCurrency === "AUD") {
    // AUD -> FCY: RBA directly gives this
    const rbaRate = dayRates[toCurrency];
    if (!rbaRate) throw new Error(`RBA does not publish ${toCurrency} rates`);
    rate = rbaRate; // X units of toCurrency per 1 AUD
  } else if (toCurrency === "AUD") {
    // FCY -> AUD: inverse of RBA rate
    const rbaRate = dayRates[fromCurrency];
    if (!rbaRate) throw new Error(`RBA does not publish ${fromCurrency} rates`);
    rate = 1 / rbaRate; // 1 unit of fromCurrency = (1/rbaRate) AUD
  } else {
    // Cross rate: FCY1 -> AUD -> FCY2
    const rbaFrom = dayRates[fromCurrency];
    const rbaTo = dayRates[toCurrency];
    if (!rbaFrom) throw new Error(`RBA does not publish ${fromCurrency} rates`);
    if (!rbaTo) throw new Error(`RBA does not publish ${toCurrency} rates`);
    rate = rbaTo / rbaFrom;
  }

  return {
    rate,
    actualDate,
    source: "rba",
    sourceName: "Reserve Bank of Australia (RBA)",
    sourceDescription:
      "Rate sourced from the Reserve Bank of Australia daily exchange rate series (Table F11). " +
      "The RBA is the ATO-approved primary source for foreign currency conversions in Australia since 1 January 2020. " +
      `RBA rate on ${actualDate}: 1 AUD = ${dayRates[fromCurrency !== "AUD" ? fromCurrency : toCurrency]?.toFixed(4)} ${fromCurrency !== "AUD" ? fromCurrency : toCurrency}.`,
    sourceURL:
      "https://www.rba.gov.au/statistics/frequency/exchange-rates.html",
    verifyURL: `https://www.rba.gov.au/statistics/frequency/exchange-rates.html`,
  };
}

/**
 * Fetch rate from Frankfurter API (ECB data) as fallback.
 */
async function fetchFromFrankfurter(fromCurrency, toCurrency, date) {
  const url = `https://api.frankfurter.app/${date}?from=${fromCurrency}&to=${toCurrency}`;
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err.message ||
        `Rate unavailable for ${fromCurrency}→${toCurrency} on ${date}. ` +
          "Try a weekday — exchange markets are closed on weekends."
    );
  }
  const data = await res.json();
  const rate = data.rates?.[toCurrency];
  if (!rate)
    throw new Error(`No Frankfurter rate for ${fromCurrency}→${toCurrency}`);

  return {
    rate,
    actualDate: data.date,
    source: "ecb",
    sourceName: "European Central Bank (via Frankfurter API)",
    sourceDescription:
      "Rate sourced from the Frankfurter API, which publishes official European Central Bank (ECB) reference rates. " +
      "ECB rates are used as a fallback where the RBA does not publish rates for a currency. " +
      "The ATO permits use of rates from reputable third-party sources where RBA rates are unavailable.",
    sourceURL: "https://www.frankfurter.app",
    verifyURL: `https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html`,
  };
}

/**
 * Main export: fetch the best available rate for a currency pair on a date.
 *
 * @param {string} fromCurrency - ISO 4217 code e.g. "USD"
 * @param {string} toCurrency   - ISO 4217 code e.g. "AUD"
 * @param {string} date         - ISO date string "YYYY-MM-DD"
 * @returns {Promise<{rate, actualDate, source, sourceName, sourceDescription, sourceURL, verifyURL}>}
 */
export async function fetchRate(fromCurrency, toCurrency, date) {
  // If either currency is AUD, or both are in the RBA set, try RBA first
  const RBA_CURRENCIES = new Set(Object.keys(RBA_COLUMN_MAP));
  const useRba =
    fromCurrency === "AUD" ||
    toCurrency === "AUD" ||
    (RBA_CURRENCIES.has(fromCurrency) && RBA_CURRENCIES.has(toCurrency));

  if (useRba) {
    try {
      return await fetchFromRba(fromCurrency, toCurrency, date);
    } catch (rbaErr) {
      console.warn("RBA fetch failed, falling back to Frankfurter:", rbaErr.message);
      // Fall through to Frankfurter
    }
  }

  // Fallback: Frankfurter / ECB
  return await fetchFromFrankfurter(fromCurrency, toCurrency, date);
}
