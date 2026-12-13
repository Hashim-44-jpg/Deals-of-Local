# Deals of Local

Node.js 20+ marketplace app.

## Included
- `index.html`, `style.css`, `script.js`: customer and shop-owner application
- `server.js`: Express API, authentication, discount verification and Razorpay integration
- `admin.html`: admin console
- `assets/`: splash-screen images (both splash image paths are included)
- `.env.example`: environment-variable template
- `data/`: runtime JSON database directory (created automatically)

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in strong secrets and service credentials.
4. Run `npm start`.
5. Open `http://localhost:3000`.

## Discount rule
A customer can receive a Deals of Local discount only when the selected product price is at least **₹100**. The server enforces this rule both when the shop owner starts verification and again when the purchase is confirmed. The threshold is enforced by the server and cannot be configured below ₹100. Set `MINIMUM_DISCOUNT_PURCHASE` in `.env` only if you want to raise the minimum.

## Deploy / GitHub
Push the project files to a private or public GitHub repository. Do not commit `.env`, `node_modules`, or live customer data. Configure the same environment variables in your hosting provider's dashboard. Set the startup command to `npm start` (entry file: `server.js`) and use Node.js 20+.

**Important:** this app stores accounts, shops, redemptions and uploaded media in `data/citydeals.json`. Use hosting with persistent writable storage and back up that directory. Ephemeral server storage can erase customer data after redeploy/restart. Configure HTTPS, SMTP, Razorpay keys and long random session/admin secrets before production.

## Splash images
The HTML references `/assets/splash-hp-group.webp` and `/assets/splash-deals-of-local.webp`; both exact images supplied by the user are included as WEBP files. The HP Group logo appears first on a black background for 2 seconds, followed by the Deals of Local logo on a white background for 3 seconds. Keep these filenames and WEBP formats unchanged when replacing either image.
