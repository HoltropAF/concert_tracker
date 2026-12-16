# Settracker maintainer quickstart

Use Node.js 22. In a clean clone, run `npm ci`, `npm test`, and `npm run build`. Use `npm run dev` for development or `npm run preview` to check a production build.

Copy `.env.example` to `.env.local` and set the public Supabase URL and anon key for a disposable project. Use the setup guide linked from the README and the checked-in schema when provisioning it. Keep service keys out of the browser. Common checks run in GitHub Actions on pushes and pull requests.

Setlist lookup requires the optional server-side SETLISTFM_API_KEY. Keep it out of VITE variables. Without the key, check that the app reports setlist lookup as unavailable. Ticket lookup uses the optional server-side TICKETMASTER_API_KEY.

`src/` contains the app, `api/` hosts server-side routes, `public/` holds static assets, and `tests/` contains automated checks and fixtures. Use sample data to test sign-in, save, reload, backup and restore on a preview deployment before releasing.

Festival pages (Stats > Festivals) come from `src/lib/festivals.js` and `src/components/FestivalBands.jsx`. Their small extra data lives in the `festivalExtras` setting keyed by show id, so the complete backup and Delete all data already cover it. To try them, add a festival with a few acts, then open Stats > Festivals. Every pop-up uses the shared card style in `src/components/Dialog.jsx`.

## Whole-app verification

To check a seasonal touch out of season, open the app with `?season=halloween` (or `newyear`, `valentine`, `kingsday`, `easter`, `summer`, `sinterklaas`, `birthday`); nothing is stored. The same previews are in You > Look > Fun & motion > Seasons.

Use separate browser profiles for guest and account coverage. In the demo, enter the app, switch destinations, add a synthetic show, and reload. With a disposable signed-in account, also check add, edit and delete, offline queuing and reconnect, and a sync error. Check that the receipt, Add a friend, and Add a venue dialogs move focus inside, keep Tab within the modal, and return focus to the trigger after Escape.

For a hosted restore, follow the setup guide on two disposable Supabase projects and configure a separate preview for each. Create a test show and an artist photo at the source. Export a complete backup, restore it at the destination, and reload. Compare show identity and metadata, image bytes, storage paths, and settings. Confirm that Spotify credentials are absent and that the destination still loads its photos if the source is unavailable.

The local regression pass uses synthetic browser sessions and stubbed Supabase responses. Hosted authentication, storage policy and cross-project restore require the disposable deployment checks above.

## Branches and releases

Work flows `feature/*` -> `dev` -> `main`, and Vercel only builds `main`.

- **Feature work**: branch off `dev` (for example `feature/year-story`) and open a pull request into `dev`. The GitHub check (tests and build, `.github/workflows/check.yml`) runs on every push and every pull request, whatever the branch, so it also runs for pull requests into `dev`. Vercel does not build these branches.
- **Releases**: collect several changes on `dev`, then bump the version (`package.json`, the lockfile and `APP_VERSION` in `ConcertTracker.jsx`) and add one entry per release to `public/changelog.md`. Open ONE pull request `dev` -> `main` and merge it with a **merge commit** (not a squash), so `dev` and `main` keep the same history and `dev` never needs resetting. Merging to `main` is the one thing that triggers a Vercel build and updates the live app.
- **Why**: Vercel's free plan limits deployments, and every branch push used to start a build. `vercel.json` has `"ignoreCommand": "[ \"$VERCEL_GIT_COMMIT_REF\" != \"main\" ]"`: Vercel runs it before each build and skips the build when it exits 0, which it does for every branch except `main`. Branch previews are therefore off; to look at a change before a release, run it locally.
- **Preview locally**: `npm ci`, then `npm run dev` (or `npm run build && npm run preview` for a production build); in guest mode no Supabase project is needed. Check a seasonal touch with `?season=halloween`.
- **Keeping `dev` level**: after a release `dev` and `main` hold the same content. If `dev` ever falls behind `main` (the very first release, v1.1.62, was merged straight into `main`, and a hotfix on `main` would do the same), bring it up with `git checkout dev && git merge --ff-only main` and push.
