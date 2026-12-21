# Penny 1.1 • Streaming watchlists and portfolios

[Download the Windows x64 ZIP](https://github.com/HariharanP-Cit/Penny/releases/download/v1.1.0/Penny-Live-v1.1.0.zip) or clone this repository with Node.js 24 LTS. **The older v1.0.0 installer does not include streaming.** The ZIP launches the local web app and does not install a Windows task.

1. Close other Penny servers. Extract the entire ZIP. Open **Penny** in VS Code and run **npm start**, or double-click **Start Penny.cmd** on Windows x64. The release ZIP bundles Node. A Git clone or GitHub-generated source archive requires Node separately.
2. Visit http://127.0.0.1:3000/ and add a stock to your watchlist or portfolio. The ZIP saves accounts in data/penny.sqlite. To migrate an existing local database, stop both versions and back up both data folders first. Copy the old data folder into a fresh extraction before creating accounts. The desktop installer stores its database separately in %LOCALAPPDATA%\PennyData.
3. Penny automatically attempts the unofficial Yahoo Finance WebSocket for tracked symbols. This sends ticker symbols to Yahoo. The service may delay, restrict or block data. To turn off subscriptions use **Data & account → Streaming prices → Pause streaming**.
4. For direct feeds, open **Data & account → Streaming prices**. Enter either or both credentials and select **Connect**.
   - **US** — Create a [Finnhub account](https://finnhub.io/register) and copy your API key from the dashboard. The trade stream uses the key in the provider's WebSocket URL. Free coverage may be limited to certain venues. Other tabs using the same key can interfere with the connection.
   - **India** — Use an eligible [Upstox developer account](https://upstox.com/developer/api-documentation/) and generate an access token through your developer app. Paste the access token, never the app secret or password. Renew expired tokens. Penny uses the local backend to request a short-lived WebSocket URL and matches exact NSE/BSE symbols to exchange instrument keys.
   - Credentials are held in memory for this page session. Reloading clears them. **Clear keys** returns to Yahoo. Never paste keys into GitHub, chat or screenshots. Quotes depend on account eligibility, exchange hours, connectivity, entitlements and provider limits. Check current plan terms before use or redistribution.
5. Open **Watchlist** or **Portfolio**. A connected socket can be waiting for its first trade. Check each row's source, time and date. The selected detail, holdings and watchlist are prioritized in that order. Limits are 100 Yahoo, 50 Finnhub and 200 Upstox symbols per session. Unsupported or excess symbols retain dated data where available. Disconnects retry automatically. Mismatched or absent securities can remain unpriced.

Incoming trades update displayed holdings, unrealized gains and currency totals twice a second when the page is active. A trade older than 90 seconds is labeled “Last trade”. Cached trades expire after 24 hours. Without a trade the app shows the available dated price. Finnhub percentage changes use a previous dated price when available. LSTM inputs, screeners and historic ratios still use daily data. Closing the page stops streaming. The hosted site and optional Cloudflare deployment have separate backends and are outside this local update.

### Verification

Run **npm test** for the base suite. For the simulated browser test, install Playwright and its Chromium browser in a development environment and run **node independent/live-test.cjs** with a local Penny server running. Set TEST_URL for a different test port and CHROMIUM for a system browser. Synthetic ticks verify routing, timestamps, valuation and edit preservation. They do not verify a particular subscription or live exchange latency.

## Windows installer v1.0.0 (earlier release)

A desktop workspace for Indian and US stocks. Screen penny stocks and valuation ratios, track a portfolio and watchlist, compare stocks and explore experimental LSTM forecasts.

## Install

1. Download **Penny-Setup-x64.exe** from the release. Use a 64-bit Windows 10 or 11 PC with Microsoft Edge and Windows PowerShell 5.1. No separately installed Node.js, Python or development tools are needed.
2. Check the SHA-256 digest against the published checksum using PowerShell. The installer is unsigned. Windows may display an unknown publisher notice. Verify the source and hash before installing.
   
   ~~~powershell
   Get-FileHash .\Penny-Setup-x64.exe -Algorithm SHA256
   ~~~
3. Run setup as the Windows user who will use Penny. Close older copies first. Open **Penny** from Start or the desktop. The dedicated Edge app window uses a separate profile and a local server on 127.0.0.1 port 3000. Stop any previous local Penny server first.
4. Open **Data & account → Sign in locally**. Create a local username and password. Guest holdings stay in the Edge profile. Signing in starts a separate portfolio. No remote account or password recovery service is provided.

## Daily updates while closed

Setup registers a Windows Task Scheduler job named PennyDaily- followed by your Windows SID. At **07:30 local time** it runs Daily.exe without opening the workspace. Stay signed in to Windows and connected to the internet. The computer can be locked. Windows can catch up missed triggers when available. No updates can run while powered off. Launching Penny also checks feeds. Checks within 15 minutes can reuse cached results.

Open Task Scheduler → Task Scheduler Library, find PennyDaily-… and choose **Run** to test. Inspect %LOCALAPPDATA%\PennyData\last-update.json for results and exchange dates. A cached result means a recent attempt already ran. Reload the workspace after downloads. If task registration is blocked by policy, create a daily basic task for %LOCALAPPDATA%\Programs\Penny\Daily.exe under your Windows account. Use Task Scheduler to change timing or disable the task.

## API quotes

1. Get a personal key from [Twelve Data](https://twelvedata.com/). Confirm the provider covers your exchange and supplies the required real-time entitlements. Keep the key private.
2. Sign in locally and add a supported stock to your watchlist. Open **Data & account → Twelve Data quotes**, paste the key and choose **Save key and refresh**.
3. Check the reported quote source and date. A saved key is used for tracked symbols at launch and for manual refreshes. Use **Refresh every 5 minutes** to opt into polling while the app is visible for this session. Requests consume quota per tracked stock. Select **Stop automatic quotes** or **Remove key** to stop. Avoid polling large lists on limited plans.
4. Windows DPAPI protects the saved key under your Windows profile. Only the local server sends it to Twelve Data. No live credentials ship with the app. Daily background imports use the free bulk sources independently of this key.

Quotes may be delayed or unavailable. Bulk prices are daily closes. Coverage varies across listings, ratios and trading days. Forecasts require sufficient historical prices and are experimental. Penny does not trade. Review data licenses before redistribution.

## Maintenance

- Data resides in %LOCALAPPDATA%\PennyData. Stop Penny and the updater before backing up the folder. Portfolio records are stored in readable SQLite. Protect your Windows account and backups. DPAPI credentials may require re-entry after migration.
- To migrate the prior local edition, stop both editions, back up both folders and copy the old data\penny.sqlite to the new PennyData folder **before** creating new accounts. Existing destination records would be replaced.
- Windows Settings → Apps → Penny → Uninstall removes the programs and scheduled task. Personal files remain in PennyData for recovery.
- [Local development and optional cloud setup](LOCAL.md). For the Windows build use a clean Linux checkout with Node.js 24, curl, sha256sum and NSIS 3.11. Run **npm test** and **sh windows/build.sh**. The script verifies the pinned Windows runtime hash and packages the runtime license, local API and assets. Run the installer on a Windows test account to verify Edge launch, DPAPI, Task Scheduler and uninstall before broad distribution.

## Optional publication by the repository owner

The source ZIP contains Penny.bundle, a Git snapshot. Put Penny-Setup-x64.exe beside it. With Git and GitHub CLI installed and authenticated as HariharanP-Cit, run windows\Publish.cmd to publish this fixed snapshot and the verified installer to the public HariharanP-Cit/Penny repository. This step is unrelated to installing Penny.
