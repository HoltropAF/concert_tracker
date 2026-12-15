# Settracker maintainer quickstart

Use Node.js 22. In a clean clone, run `npm ci`, `npm test`, and `npm run build`. Use `npm run dev` for development or `npm run preview` to check a production build.

Copy `.env.example` to `.env.local` and set the public Supabase URL and anon key for a disposable project. Use the setup guide linked from the README and the checked-in schema when provisioning it. Keep service keys out of the browser. Common checks run in GitHub Actions on pushes and pull requests.

Setlist lookup requires the optional server-side SETLISTFM_API_KEY. Keep it out of VITE variables. Without the key, check that the app reports setlist lookup as unavailable. Ticket lookup uses the optional server-side TICKETMASTER_API_KEY.

`src/` contains the app, `api/` hosts server-side routes, `public/` holds static assets, and `tests/` contains automated checks and fixtures. Use sample data to test sign-in, save, reload, backup and restore on a preview deployment before releasing.

## Whole-app verification

To check a seasonal touch out of season, open the app with `?season=halloween` (or `newyear`, `valentine`, `kingsday`, `easter`, `summer`, `sinterklaas`, `birthday`); nothing is stored. The same previews are in You > Look > Fun & motion > Seasons.

Use separate browser profiles for guest and account coverage. In the demo, enter the app, switch destinations, add a synthetic show, and reload. With a disposable signed-in account, also check add, edit and delete, offline queuing and reconnect, and a sync error. Check that the receipt, Add a friend, and Add a venue dialogs move focus inside, keep Tab within the modal, and return focus to the trigger after Escape.

For a hosted restore, follow the setup guide on two disposable Supabase projects and configure a separate preview for each. Create a test show and an artist photo at the source. Export a complete backup, restore it at the destination, and reload. Compare show identity and metadata, image bytes, storage paths, and settings. Confirm that Spotify credentials are absent and that the destination still loads its photos if the source is unavailable.

The local regression pass uses synthetic browser sessions and stubbed Supabase responses. Hosted authentication, storage policy and cross-project restore require the disposable deployment checks above.
