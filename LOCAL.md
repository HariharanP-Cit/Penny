# Penny | Local investment workspace

Run Penny on one computer with a browser and Node.js. The local server provides the interface, account API, SQLite database and daily market updates. No cloud account, API key, Python, Docker or npm install is required for local use.

## 1. Run on your computer

1. Install **Node.js 24 LTS** (latest 24.x, minimum 24.5) from https://nodejs.org/ and optionally [VS Code](https://code.visualstudio.com/). Restart VS Code after installing Node.
2. Extract the entire ZIP into a writable personal folder. Keep the files together. On Windows, use **Extract All** before launching.
3. In VS Code choose **File → Open Folder** and select the inner **Penny** folder containing this README, local.mjs and package.json.
4. Choose **Terminal → New Terminal**. Run these two commands one at a time.

   ~~~sh
   node --version
   node --use-env-proxy local.mjs
   ~~~

   The first command should print v24.5.0 or later in the 24.x series. You can also use **npm start** in place of the second command. For later launches on Windows, double-click **Start Penny.cmd**. On macOS or Linux, run **sh "Start Penny.command"** from this folder.
5. When the terminal prints “Open”, visit **[http://127.0.0.1:3000/](http://127.0.0.1:3000/)** on that computer. Use this exact address. Keep the terminal open. Opening dist/index.html directly skips the API.
6. To save holdings, open [local sign-in](http://127.0.0.1:3000/signin-locally). Enter a username (3–32 English letters, digits or underscores) and a unique password (10–128 characters). Click **Create account** the first time. Use **Sign in** on subsequent visits. Guest data stays in that browser and does not automatically move into your account.
7. Add a holding with quantity and cost. Reload to verify it was saved. Press **Ctrl+C** in the terminal to stop Penny. Repeat step 4 to restart. Sign in again after the seven-day session expires.

### Storage and safety

The first launch builds .local-build/ and applies the SQL migrations automatically. Local usernames are case-insensitive. Passwords use salted scrypt hashes. There is no password reset service. Keep credentials in a password manager. The SQLite file contains readable portfolio data and session records. Anyone with file access can read or change it. Use a private OS account and disk encryption. Keep the loopback binding and avoid forwarding port 3000.

**Backup** — Stop Penny and copy the entire data/ folder to secure storage. To restore, stop Penny, preserve the current data/ separately and put the backup beside local.mjs as data/. For upgrades, extract the new release separately and copy the stopped database folder into it. Guest browser storage requires a separate backup. Never publish data/ or include it in a shared ZIP.

### Daily prices

Penny checks at startup and at **04:00 UTC (09:30 India time) daily** while running and awake. Startup after downtime triggers another check. Checks within 15 minutes may reuse the previous result. To retry manually, wait 15 minutes, stop and restart. Refresh the browser after the terminal prints **Market check**. Check the per-market day and count there or inspect [the closes API](http://127.0.0.1:3000/closes). An empty array before the first successful download is expected.

The bundled snapshot lets you start without a successful import. To skip scheduled and startup downloads, set PENNY_OFFLINE=1 before launching (PowerShell **$env:PENNY_OFFLINE='1'**, macOS/Linux **export PENNY_OFFLINE=1**). Restart in a fresh terminal to resume. Individual online charts and history requests may still use the internet.

Daily closes can lag by exchange, holiday or provider. Sources in bulk.mjs include Nasdaq, NSE archives and community mirrors of exchange data. Providers may change, block downloads or have redistribution restrictions. Check usage rights before public distribution. Listing coverage, ratios and history vary. Screeners need the relevant inputs and LSTM forecasts require sufficient history. A listed symbol may have no current price or prediction. Forecasts are experimental. Penny does not execute trades.

### Checks and troubleshooting

- **Node missing or unknown flag** — Install the latest Node 24 LTS, reopen the terminal and check node --version. If PowerShell blocks npm.ps1, use the direct node command above.
- **Port in use** — Stop the other server using port 3000 before starting or testing. If the browser reports Forbidden, use 127.0.0.1 instead of localhost.
- **Missing files or read-only database** — Open the extracted folder containing local.mjs and use a writable location. Keep data/ when moving.
- **Stale quotes** — Look for provider errors in the terminal, check connectivity and compare the exchange dates. The proxy flag respects system environment variables HTTP_PROXY, HTTPS_PROXY and NO_PROXY.
- With Penny stopped, run **node independent/local-test.mjs** to test account creation, isolation, restart persistence and logout using a temporary database. **npm test** checks simulated GitHub authentication, the interface, listings and model.

### Code map

- dist/ contains the HTML, CSS, JavaScript, icons, fonts, TensorFlow.js model runtime and snapshots. Edit the top-level dist files for UI changes. Restart to rebuild.
- local.mjs runs Node HTTP, node:sqlite, authentication and the timer. worker.mjs and bulk.mjs contain API and data logic. drizzle/ contains SQL migrations.
- independent/build.mjs adapts the original hosting code and copies browser assets. Generated .local-build/ is disposable. Legacy build.py and dist/server/ are unnecessary for these instructions.

## 2. Optional independent hosting

Skip this section for local use. This alternative uses Cloudflare Workers with static assets, D1, GitHub OAuth and GitHub Actions. The remote DB starts empty and uses separate GitHub identities. Local accounts and holdings stay on your computer. Free plans have quotas for CPU, requests, storage and CI minutes. Review [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) and [Actions billing](https://docs.github.com/en/billing) before enabling. Free operation depends on usage and provider terms.

1. Create Cloudflare and GitHub accounts. Open the Penny folder in VS Code. Install the pinned deployment tools, authorize the CLI and create the database.

   ~~~sh
   npm ci
   npx wrangler login
   npx wrangler d1 create penny-db
   ~~~

2. In wrangler.jsonc replace the all-zero database_id with the returned UUID. Keep the DB binding and migrations_dir. Choose a unique Worker name if needed. Confirm the target account and database before applying migrations.

   ~~~sh
   npm run db:remote
   npm run dry-run
   npm run deploy
   ~~~

3. Copy the printed HTTPS workers.dev origin. Under GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**, use Penny as the name and that origin as the homepage. Set the callback to **https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/oauth/callback** using the actual host. Generate a client secret. Store the client ID and secret at the corresponding prompts.

   ~~~sh
   npx wrangler secret put GITHUB_CLIENT_ID
   npx wrangler secret put GITHUB_CLIENT_SECRET
   ~~~

4. Generate an update token locally. Save the result privately and paste it into the Worker secret prompt.

   ~~~sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   npx wrangler secret put UPDATE_TOKEN
   ~~~

5. Create an empty private GitHub repository. In VS Code Source Control initialize a repository in the extracted Penny folder. Check .gitignore and the staged files before committing. Copy independent/cloud-daily.yml to .github/workflows/daily.yml for cloud deployments. Include this file, package files, dist assets, drizzle and independent scripts. Exclude data, secrets, .wrangler, .local-build and node_modules. Commit and publish to the private repo's default branch.
6. In the repository open **Settings → Secrets and variables → Actions**. Add a repository **variable** named PENNY_URL containing the HTTPS Worker origin and a **secret** named UPDATE_TOKEN containing the same random value as step 4. Anyone controlling the workflow or token can write market data. Restrict repository write access.
7. Under **Actions → Refresh Penny → Run workflow**, run the default branch and inspect the logs. Verify the three markets at your Worker URL followed by /closes. Sign in with GitHub, save a holding and reload. The job runs daily at 04:00 UTC and may be delayed. GitHub Actions downloads feeds and sends updates to /ingest. If updates fail, check token agreement, quotas and provider availability. Code changes require another **npm run deploy**. Apply new migrations first.
8. To test the Worker locally after npm ci, copy .dev.vars.example to .dev.vars. Use a separate GitHub OAuth app with callback http://127.0.0.1:8787/oauth/callback and a separate random UPDATE_TOKEN. Run **npm run db:local**, then **npm run dev**. Open http://127.0.0.1:8787/ and run **npm run refresh** in another terminal. This uses Wrangler's isolated local D1 storage. Keep PENNY_URL unset for this test.

Never commit .dev.vars or put tokens in browser code. The optional Twelve Data integration requires a separate TWELVE_DATA_KEY Worker secret. Daily bulk updates work independently of that integration.
