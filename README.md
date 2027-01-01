# Huevos Express PR

Website for Huevos Express PR, a local egg delivery business in Toa Baja, Puerto Rico: [www.huevosexpresspr.com](https://www.huevosexpresspr.com). Customers can see prices, order for a home or a business, and pay with ATH Móvil or on delivery. The site, including the admin page, is in Spanish. Server messages are in English.

## Tech Stack

**Client** (`my-app/client`)
- **React 19** with Vite
- **Material UI (MUI)** for UI components
- **React Router v7** for client-side routing
- **@react-google-maps/api** for Google Maps
- **EmailJS** for order emails
- **Google Tag Manager** for analytics

**Server** (`my-app/server`)
- **Node.js** with Express 5
- **MySQL** for products, prices, payments and admin users
- **ATH Móvil** for payments and **Telegram** for order alerts
- **Google Places** for hours and reviews, and **Google Sheets** for events and announcements

## Running Locally

Install the packages in `my-app`, `my-app/client` and `my-app/server` with `npm install`, and create the environment files below.

| Command | Folder | What it does |
|---|---|---|
| `npm run dev` | `my-app` | Starts the client and the server |
| `npm start` | `my-app/client` | Starts the client at [http://localhost:3000](http://localhost:3000) |
| `npm run build` | `my-app/client` | Builds the client into `dist` |
| `npm run preview` | `my-app/client` | Previews the production build |
| `npm start` | `my-app/server` | Starts the server on port 5000 |

For a new database, run the files in `my-app/server/migrations` in order. Then create the first admin from `my-app/server`, which asks for the password:

```
node scripts/createAdmin.js <username>
```

Without `VITE_API_BASE_URL`, the client uses the **production** server, even in development.

## Environment Variables

Environment files are in `.gitignore`. In production, the variables are set in Vercel and Render.

**Client** (`my-app/client/.env`)

| Variable | Use |
|---|---|
| `VITE_API_BASE_URL` | Server address |
| `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAPS_ID` | Map |
| `VITE_PLACE_ID` | "Leave a review" link |

**Server** (`my-app/server/.env.development`)

| Variable | Use |
|---|---|
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL. The password is encrypted |
| `ENCRYPTION_KEY` | Decrypts `DB_PASSWORD` |
| `DB_SSL_CA` | Certificate (PEM) of the authority that signed the MySQL server's own. Without it, the server's identity is not verified |
| `JWT_SECRET` | Signs admin sessions |
| `GOOGLE_API_KEY`, `PLACE_ID` | Business hours, map location and reviews |
| `GOOGLE_CREDENTIALS_JSON` | Google Sheets |
| `ATHM_PUBLIC_TOKEN` | ATH Móvil. Without it, the form only offers pay on delivery |
| `EMAILJS_PRIVATE_KEY` | Emails the orders |
| `TELEGRAM_BOT_TOKEN` | Telegram bot that sends the alerts |
| `TELEGRAM_CHAT_IDS` | Who gets the order alerts, separated by commas. Each person opens the bot and presses Start; then `npm run telegram:chats` lists the IDs. Without it, no order alerts are sent |
| `TELEGRAM_ADMIN_CHAT_IDS` | Who gets the technical problems, at most once an hour for each kind |
| `PORT` | Optional. The default is 5000 |

## Project Structure

```text
.github/workflows/   # Tests for every pull request
ops/                 # Database server: firewall and daily backup
my-app/
├── client/
│   ├── e2e/         # Playwright browser tests
│   ├── public/      # Images, manifest, and the script that removes the old service worker
│   └── src/
│       ├── components/  # Reusable UI components
│       ├── context/     # Admin session and business information
│       ├── pages/       # One component per page
│       ├── utils/       # Event helpers
│       ├── config.js    # Server address and development flag
│       ├── App.jsx      # Routes
│       └── index.jsx    # Entry point and theme
└── server/
    ├── middleware/  # Admin authentication
    ├── migrations/  # SQL for every table
    ├── routes/      # API routes
    ├── scripts/     # Creates admin users
    ├── test/        # Server tests
    ├── utils/       # ATH Móvil, email, text messages and Google Sheets
    └── server.js    # Entry point
```

## Pages

| Address | Page |
|---|---|
| `/` | Prices and order button, followed by Mi Historia |
| `/product` | Products, order form, hours, map and reviews |
| `/history` | Mi Historia |
| `/heroes` | Mis Héroes |
| `/calendar` | Events. `/activities` redirects here |
| `/privacidad` | Privacy policy. Update it when the site collects something new or sends data to another service |
| `/admin/products` | Product administration, for admins only |

Any other address shows "Página no encontrada".

## Features

### Products
- Prices on the homepage and the product page come from the `products` table
- Admins can add, edit and delete products, including their tooltips
- The product page shows 1, 2 or 3 cards depending on the screen size

### Orders
- Plates (`Platos`) are sold from 3 to 11, and boxes (`Caja`) from 1 to 3. A plate is 30 eggs and a box is 12 plates
- The business name is optional. Order emails show "N/A" when it is blank
- Order emails include a Google Maps link made from the street, town and ZIP
- The EmailJS templates can use `{{total}}` ("$36.00") and `{{payment}}` ("al recibir" or "PAGADO con ATH Móvil. Ref. …"). The message field also has both
- Closing the form or changing pages keeps an unfinished order. "Cancelar", a completed order or a refresh clears it
- The server saves every order, and then emails it and alerts the business on Telegram. The ones paid on delivery are also in `ath_payments`, as `ON_DELIVERY`
- The browser gives each pay-on-delivery order an id, so trying again does not send it twice

### Payment (ATH Móvil)
- Order prices and the high-priority charge are in the `order_prices` table. They are separate from the `products` table, and the admin page does not edit them
- The customer confirms in the ATH Móvil app; the server then charges, and emails and alerts the business (`server/utils/athPayments.js`)
- There is no sandbox: with a real token, every payment is real
- Refunds are made in the ATH Business app
- The server records which orders it still has to report (`notify_after`). If it restarts halfway, or neither the email nor Telegram works, it tries again every 10 minutes
- After 90 days the server deletes the customer's name, business, address, phone, email, and message from `ath_payments`. What was ordered, the total, the reference, and the dates stay
- Setup: run `server/migrations/001_ath_movil.sql`, `002_order_notices.sql`, and `003_delivery_orders.sql`, then add `ATHM_PUBLIC_TOKEN` and `EMAILJS_PRIVATE_KEY` to the server environment

### Business Information
- Hours, map and reviews come from Google Places, which charges per call. `BusinessContext` asks for them once per visit, and only if the visitor opens the product page
- They are not saved on the server, because Google's policies do not allow it
- The name and address in the footer are in `client/src/config.js`
- Google Reviews with the overall rating, number of reviews and a link to leave one

### Events and Announcements
- Both are managed in Google Sheets, which the server reads once a minute at most. A change can take about two minutes to show
- Events can repeat (DAILY, WEEKLY, MONTHLY) and can be added to Google Calendar

### Slideshows
- Mi Historia and Mis Héroes have buttons to pause and change the photo. They also pause on hover, touch or keyboard focus, and resume with the time that was left

### Accessibility
- Every page has one main heading and its own title. Changing pages moves the focus to that heading
- Slideshows and announcements can be paused, and start paused for visitors who ask their device for less movement
- Text on the tan cards and dialogs uses the dark brown of the palette, because the main brown is hard to read there
- Each photo has a description (`alt`). Update it when changing a photo
- `client/e2e/screen-reader.spec.ts` checks all of this, and looks for problems with axe

### SEO
- Open Graph and Twitter meta tags
- The build generates the sitemap and `robots.txt`
- The not-found page is marked `noindex`

## Tests

GitHub Actions runs ESLint, the server tests, the client build and the browser tests on every pull request.

- **Code:** `npm run lint` in `my-app/client` and `my-app/server`, and `npm run typecheck` in `my-app/client` for the browser tests
- **Server:** `npm test` in `my-app/server`. Needs a local MySQL with TLS, and `TEST_DB_USER` and `TEST_DB_PASSWORD`
- **Browser:** `npx playwright test --grep-invert @submits` in `my-app/client`, with `VITE_API_BASE_URL=http://localhost:5000` so that nothing reaches production

Tests tagged `@submits` send **real orders and emails**. Leave them out unless that is the intention.

## Deployment

The footer shows the date of the last commit in the deployed build. Price changes in the database do not affect it.

- **Client:** Vercel (Framework: Vite, Root: `my-app/client`)
- **Monitoring:** UptimeRobot checks the site and `/api/health`, which fails if the server or the database does. Healthchecks.io expects the nightly backup
- **Server:** Render. Its start command is `node server.js`, not `npm start`, which does not let the server finish the orders in progress when it is told to stop
- **Database:** MySQL on Kamatera. Its firewall and daily backup are in [ops/README.md](ops/README.md)

## Security Notes

- Admin routes need a signed session, and passwords are hashed with bcrypt
- Logins, payments, product changes, order texts and Google Places calls have rate limits
- The server sends the standard security headers with `helmet`. The site's own are in `client/vercel.json`, and stop other sites from showing it inside a frame
- The database password is encrypted with AES-256-CBC
- No payment card data is stored or processed by this app: payments happen in the ATH Móvil app

## To-Do

- Upload product images from the admin page
- Edit order prices from the admin page
- Record orders as Google Ads conversions

## License

The code is public to view, but it is not open source. All rights reserved. This software is the proprietary property of Hector Fontanez and Huevos Express PR and may not be copied, modified, or distributed without written permission.
