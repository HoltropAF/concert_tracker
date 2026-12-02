# Settracker maintainer quickstart

Use Node.js 22. In a clean clone, run `npm ci`, `npm test`, and `npm run build`. Use `npm run dev` for development or `npm run preview` to check a production build.

Copy `.env.example` to `.env.local` and set the public Supabase URL and anon key for a disposable project. Use the setup guide linked from the README and the checked-in schema when provisioning it. Keep service keys out of the browser. Common checks run in GitHub Actions on pushes and pull requests.

Setlist lookup requires the optional server-side SETLISTFM_API_KEY. Keep it out of VITE variables. Without the key, check that the app reports setlist lookup as unavailable. Ticket lookup uses the optional server-side TICKETMASTER_API_KEY.

`src/` contains the app, `api/` hosts server-side routes, `public/` holds static assets, and `tests/` contains automated checks and fixtures. Use sample data to test sign-in, save, reload, backup and restore on a preview deployment before releasing.
