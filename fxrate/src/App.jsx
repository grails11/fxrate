import { useState } from "react";
import "./index.css";
import { CURRENCIES } from "./currencies.js";
import { fetchRate } from "./fetchRate.js";

const fmt = (n, decimals = 2) =>
  parseFloat(n).toLocaleString("en-AU", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export default function App() {
  const today = new Date().toISOString().split("T")[0];

  const [amount, setAmount]   = useState("");
  const [date, setDate]       = useState(today);
  const [from, setFrom]       = useState("USD");
  const [to, setTo]           = useState("AUD");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [result, setResult]   = useState(null);

  const clearResult = () => { setResult(null); setError(""); };

  const swap = () => {
    setFrom(to);
    setTo(from);
    clearResult();
  };

  const convert = async () => {
    setError("");
    setResult(null);

    const amt = parseFloat(amount);
    if (!amt || amt <= 0)  { setError("Please enter a valid amount greater than zero."); return; }
    if (!date)             { setError("Please select the date of the expense."); return; }
    if (from === to)       { setError("Please select two different currencies."); return; }

    setLoading(true);
    try {
      const data = await fetchRate(from, to, date);
      setResult({ ...data, from, to, amt, converted: amt * data.rate });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const isWeekendWarning = result && result.actualDate !== date;

  return (
    <div className="page-bg">
      <div className="wrap">

        {/* NAV */}
        <nav>
          <div className="logo">
            <div className="logo-icon">$</div>
            FXRate
          </div>
          <div className="nav-pill">For Accountants 🇦🇺</div>
        </nav>

        {/* HERO */}
        <div className="hero">
          <div className="hero-badge">● RBA &amp; ATO-approved rates</div>
          <h1>
            Foreign currency<br />
            to <span>AUD — at date.</span>
          </h1>
          <p className="hero-sub">
            Convert foreign expenses to AUD using the Reserve Bank of Australia's
            official daily rates — the ATO's approved source since January 2020.
            Every result includes a citation for your workpapers.
          </p>
        </div>

        {/* FORM CARD */}
        <div className="card">
          <div className="card-header">
            <div className="step-badge">1</div>
            <div className="card-title">Expense details</div>
          </div>
          <div className="card-body">
            <div className="row-2">
              <div className="field">
                <label htmlFor="amount">Amount Paid</label>
                <input
                  id="amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => { setAmount(e.target.value); clearResult(); }}
                  onKeyDown={(e) => e.key === "Enter" && convert()}
                />
              </div>
              <div className="field">
                <label htmlFor="date">Date of Expense</label>
                <input
                  id="date"
                  type="date"
                  value={date}
                  max={today}
                  onChange={(e) => { setDate(e.target.value); clearResult(); }}
                />
              </div>
            </div>

            <div className="fx-row">
              <div className="field">
                <label htmlFor="from">From Currency</label>
                <select
                  id="from"
                  value={from}
                  onChange={(e) => { setFrom(e.target.value); clearResult(); }}
                >
                  {CURRENCIES.map(({ code, name, flag }) => (
                    <option key={code} value={code}>
                      {flag} {code} — {name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                className="swap-btn"
                onClick={swap}
                title="Swap currencies"
                aria-label="Swap currencies"
              >
                ⇄
              </button>

              <div className="field">
                <label htmlFor="to">To Currency</label>
                <select
                  id="to"
                  value={to}
                  onChange={(e) => { setTo(e.target.value); clearResult(); }}
                >
                  {CURRENCIES.map(({ code, name, flag }) => (
                    <option key={code} value={code}>
                      {flag} {code} — {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* ACTION CARD */}
        <div className="card">
          <div className="card-body">
            <button
              className="btn-primary"
              onClick={convert}
              disabled={loading}
            >
              {loading ? "Fetching Rate…" : "Get Exchange Rate →"}
            </button>

            {loading && (
              <div className="loading-row">
                <div className="spinner" />
                <span>Fetching from Reserve Bank of Australia…</span>
              </div>
            )}

            {error && <div className="error-box">⚠ {error}</div>}
          </div>
        </div>

        {/* RESULT CARD */}
        {result && (
          <div className="card result-card">
            <div className="result-top">
              <div className="label-sm">Converted Amount</div>
              <div className="result-amount">
                {result.to} {fmt(result.converted)}
              </div>
              <div className="result-meta">
                <span className="rate-text">
                  1 {result.from} = {fmt(result.rate, 6)} {result.to} · {result.actualDate}
                </span>
                <span className={`pill ${result.source === "rba" ? "pill-green" : "pill-amber"}`}>
                  {result.source === "rba" ? "✓ RBA Official" : "~ ECB Fallback"}
                </span>
              </div>
            </div>

            <div className="source-section">
              <div className="label-sm" style={{ marginBottom: "10px" }}>
                📋 Source — for workpapers
              </div>
              <div className="source-inner">
                <div className="source-row">
                  <div className="source-icon">🏦</div>
                  <div>
                    <div className="source-name">{result.sourceName}</div>
                    <div className="source-desc">{result.sourceDescription}</div>
                  </div>
                </div>
                <div className="source-link-row">
                  <span className="source-link-label">Verify at</span>
                  <a
                    className="source-url"
                    href={result.verifyURL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {result.verifyURL.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}
                  </a>
                </div>
              </div>
            </div>

            {isWeekendWarning && (
              <div className="caveat-box">
                ⚠ {date} is a weekend or public holiday — exchange markets are
                closed. The rate for the nearest prior business day (
                {result.actualDate}) has been applied. This is standard practice
                for accounting purposes; document this in your workpapers.
              </div>
            )}
          </div>
        )}

        {/* STATS STRIP */}
        <div className="stats-strip">
          <div className="stat">
            <div className="stat-num">RBA</div>
            <div className="stat-label">ATO-approved</div>
          </div>
          <div className="stat">
            <div className="stat-num">1990s+</div>
            <div className="stat-label">Historical rates</div>
          </div>
          <div className="stat">
            <div className="stat-num">25+</div>
            <div className="stat-label">Currencies</div>
          </div>
          <div className="stat">
            <div className="stat-num">Cited</div>
            <div className="stat-label">Workpaper ready</div>
          </div>
        </div>

        <footer>
          FXRate — Built for Australian accounting workpaper substantiation<br />
          Primary data: <a href="https://www.rba.gov.au/statistics/frequency/exchange-rates.html" target="_blank" rel="noopener noreferrer">Reserve Bank of Australia</a>
          {" · "}
          Fallback: <a href="https://www.frankfurter.app" target="_blank" rel="noopener noreferrer">Frankfurter / ECB</a>
          {" · "}
          <a href="https://www.ato.gov.au/tax-rates-and-codes/foreign-exchange-rates-overview" target="_blank" rel="noopener noreferrer">ATO FX guidance</a>
        </footer>

      </div>
    </div>
  );
}
