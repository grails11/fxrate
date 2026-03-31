# FXRate — AUD Currency Converter for Accountants

Convert foreign currency expenses to AUD using the **Reserve Bank of Australia's** official daily exchange rates — the ATO's approved source since January 2020. Every result includes a workpaper-ready citation.

## Rate Source Hierarchy

This app follows the ATO's approved hierarchy:

1. **Reserve Bank of Australia (RBA)** — primary source. Used for all currencies the RBA publishes (USD, EUR, GBP, JPY, CNY, and more). The ATO has used RBA rates since 1 January 2020.
2. **European Central Bank via Frankfurter API** — fallback for currencies not covered by the RBA. The ATO permits use of rates from reputable third-party sources in these cases.

> **No API key is required.** Both the RBA and Frankfurter APIs are free and publicly accessible.

---

## Deploying to Vercel (Recommended — Free)

### Prerequisites
- A [GitHub](https://github.com) account (free)
- A [Vercel](https://vercel.com) account (free) — sign up with your GitHub account

### Step 1: Put the project on GitHub

1. Go to [github.com/new](https://github.com/new)
2. Name your repo `fxrate` (or anything you like)
3. Set it to **Public** or **Private** (either works with Vercel free tier)
4. Click **Create repository**
5. Follow the instructions GitHub shows you to push this folder:

```bash
# In this project folder, run:
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/fxrate.git
git push -u origin main
```

> If you don't have Git installed, download it from [git-scm.com](https://git-scm.com)

### Step 2: Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub
2. Click **"Add New Project"**
3. Find and select your `fxrate` repo
4. Vercel will auto-detect it as a Vite/React project
5. Leave all settings as default
6. Click **Deploy**

That's it. In ~60 seconds you'll have a live URL like `https://fxrate.vercel.app`.

### Step 3: Custom domain (optional)

In Vercel → your project → Settings → Domains, you can add your own domain (e.g. `fxrate.com.au`). Vercel handles the SSL certificate automatically.

---

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

## Project Structure

```
fxrate/
├── index.html          # HTML entry point
├── vite.config.js      # Vite build config
├── package.json
└── src/
    ├── main.jsx        # React entry point
    ├── App.jsx         # Main application component
    ├── index.css       # All styles
    ├── currencies.js   # Currency list
    └── fetchRate.js    # Rate fetching logic (RBA + ECB fallback)
```

---

## Selling to Accounting Firms (SaaS Roadmap)

When you're ready to sell subscriptions, you'll want to add:

### Authentication & Billing
- [Clerk](https://clerk.com) — easiest auth (free tier available)
- [Stripe](https://stripe.com) — subscriptions and invoicing

### Backend (to protect any future paid API keys)
- Vercel Serverless Functions (already supported — just add an `/api` folder)
- Move `fetchRate.js` logic into `/api/rate.js` so clients call your endpoint, not the RBA directly

### Suggested pricing model
- **Free tier**: 10 conversions/month (for trialling)
- **Per firm**: $X/month per firm (flat rate, unlimited users within firm)
- **Enterprise**: Custom pricing for large firms with API access

---

## Data Sources & Legal

- **RBA Exchange Rates**: https://www.rba.gov.au/statistics/frequency/exchange-rates.html
- **ATO FX Guidance**: https://www.ato.gov.au/tax-rates-and-codes/foreign-exchange-rates-overview
- **Frankfurter API**: https://www.frankfurter.app (ECB data, open source)

This tool is intended as a productivity aid. Always retain rate screenshots/records per ATO requirements (5-year minimum retention). Consult your firm's policies for final rate selection.
