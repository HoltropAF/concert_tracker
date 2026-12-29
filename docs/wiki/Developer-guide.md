# Developer guide

<p align="center"><img src="images/header-developer.png" width="100%" alt="Developer guide: behind the mixing desk"></p>

This page is for people who want to know how settracker works under the surface, or who want to change the code, whether to tweak their own copy or to help improve the app. If you only want the app running, the [Setup guide](Setup-guide.md) is all you need.

The first half explains where everything runs and where your data lives. The second half shows how to work on the code on your own computer.

## How settracker is built

![System map: the settracker app on your device, Supabase, Vercel, GitHub and the outside services each one calls](images/system-map.png)

The app itself runs on your phone or in your browser. It is a web app that installs like a normal app and keeps a copy of your shows on the device, which is why it opens and works without a connection. **Supabase** is the home of your account and your data: it handles sign-in by emailing you a link, stores your shows and settings in a database, and keeps your photos in private storage. **Vercel** serves the app to your device and runs a handful of small server functions. Those do the things a phone shouldn't do itself: they hold the keys for outside services, and they read websites such as setlist.fm, Ticketmaster and venue agendas on the app's behalf. A few services are simple enough that the app talks to them directly: Spotify, MusicBrainz and OpenStreetMap. The code lives on GitHub, where every push runs the tests and Vercel publishes the new version.

## Where your data lives

Each show is stored in Supabase as a single record holding everything about that night: the setlist, support acts, friends, costs and notes. Your settings are one more record. There are no separate lists of artists, venues, friends or songs anywhere. The app works those out from your shows every time it draws a screen, which is why fixing a misspelled artist in one show immediately fixes Library → Artists too.

Photos are shrunk before upload and stored in a private folder that only your account can open. Every read and write in Supabase is limited to the signed-in person's own data, so one user can never see another's log. Two things never leave your device at all. Ticket files, the PDFs and images you attach as tickets, are stored only where you added them. And if you use the demo without signing in, everything you do stays in that one browser.

When you edit a show, the app first writes the change to your device and updates the screen, so it feels instant and works offline. As soon as there is a connection it sends the change to Supabase. It sends only the fields you touched, and it checks that the show hasn't been changed from another device in the meantime; if it has, it fetches the latest version and applies your change on top. Changes made offline simply wait on the device until you're back online. For keeping your own copy of everything, see [Using the app](Using-the-app.md).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/how-sync-dark.svg">
    <img src="images/how-sync-light.svg" width="880" alt="Editing a show: the change is saved on your phone first and waits there while you are offline; once online only the changed fields are sent, and if the show changed on another device the app gets the latest version and applies your change again before it is stored in Supabase">
  </picture>
</p>

## Under the hood

`src/App.jsx` decides what you see: the sign-in screen, your account, the demo, or a log on this device. The last two are the same code (`useDeviceLog`, in localStorage): the demo is wiped when you leave, a log on this device never is.

Almost everything you see on screen is in one large file, `src/components/ConcertTracker.jsx`: the tabs, the show editor, the stats and the settings. Smaller pieces that were split off sit next to it in `src/components/`, such as the sign-in screen, the venue map and the Spotify matcher. `src/App.jsx` is the front door that decides whether to show sign-in, the demo or your log. All reading and writing of your data goes through `src/hooks/useSupabase.js`, with `useOfflineLibrary.js` looking after the copy on your device. The `src/lib/` folder holds logic that has no screen of its own, like setlist handling, backups and photos, and most of it comes with tests, kept beside the code as `*.test.js` files. Festival pages (Stats > Festivals) are built from `src/lib/festivals.js` (editions, buddies, stats) and drawn by `src/components/FestivalBands.jsx`. The little extra data they add (stage, time and note per act, a sentence per day, camped and muddy tags) lives in the `festivalExtras` setting keyed by show id, so it is part of the complete backup and of Delete all data, and it is read defensively: a missing or damaged value is just empty. Every pop-up uses the one centred-card style in `src/components/Dialog.jsx` (`DIALOG_SCRIM` and `DIALOG_CARD`); use it for any new dialog. The `tests/` folder holds the script that runs them all, `tests/run.mjs`, plus a few checks in `tests/audits/` that exercise the import, backup and share code inside the big component. `supabase-schema.sql` describes the database and is run once when you set up your own copy.

The server functions live in `api/`, one file each, with shared helpers in `server/`. Three of them need a key, which is set in Vercel and never in the app itself. Without a key, the feature that needs it stops working and the rest of the app carries on.

| Function | What it does | Key |
|---|---|---|
| `/api/setlist` | Searches setlist.fm and imports a setlist | `SETLISTFM_API_KEY` |
| `/api/festival` | Reads a festival's line-up from setlist.fm | none |
| `/api/upcoming` | Finds upcoming shows on Ticketmaster and Mojo | `TICKETMASTER_API_KEY`, optional |
| `/api/venues` | Looks up a venue by name and city | `TICKETMASTER_API_KEY` |
| `/api/show-times` | Finds door and stage times for a show | `TICKETMASTER_API_KEY`, optional |
| `/api/venue-updates` | Checks a venue's website for an artist you're waiting on | none |
| `/api/artist-images` | Searches for an artist photo | `SERPAPI_API_KEY` |

The two Supabase values the app needs, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, are a different kind of key. They are built into the app and visible to anyone, which is safe because Supabase only ever hands out a person's own data. Server keys must never get the `VITE_` prefix, since that would publish them the same way.

Because every lookup spends your own quotas, the functions only answer people who are signed in. The app sends the person's Supabase sign-in token along, and `server/auth.js` asks Supabase who it belongs to before doing any work; photo search also has a small per-person limit. Demo visitors are the one exception: `/api/setlist` and `/api/upcoming` let them in a few times a day, capped per address and in total, and the browser stops them after three tries (`src/lib/api.js`). Every other function simply replies "Sign in to use online lookups". If you add a new function, start it with `requireUser` from `server/auth.js` so it is protected the same way.

The site also sends strict security headers, set in `vercel.json`. The most important is a Content-Security-Policy that only allows scripts from the site itself, so even a malicious import can't run code in your app. That is why the small start-up script lives in `public/boot.js` rather than inside `index.html`: inline scripts are blocked. Keep new scripts in files too; loading a script from another site would need a change to the policy. Links to ticket shops and venue websites go through `safeExternalUrl`, so only ordinary web links (`http` or `https`) are ever opened, never a `javascript:` link hidden in an imported file.

## Getting set up

First you need the code in a GitHub repository of your own. If you followed the Setup guide, you already have one: Vercel created it in your account, usually named `settracker`. If you plan to send improvements back, or want to pull in later updates with one click, make a **fork** instead: open [github.com/HoltropAF/concert_tracker](https://github.com/HoltropAF/concert_tracker) and click **Fork**. A fork stays linked to the original, so GitHub can offer **Sync fork** when there is something new, and you can propose your changes with a pull request.

Then install two free programs, **Node.js** (the LTS version from nodejs.org) and **Git** (from git-scm.com), both with the default options. Open Terminal on a Mac or PowerShell on Windows, and download your repository:

```sh
git clone https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPOSITORY.git
cd YOUR_REPOSITORY
npm install
```

The app needs to know where your database is. In the project folder, copy the file `.env.example`, name the copy `.env`, and fill in the same two values you gave Vercel. This file stays on your computer and is never uploaded.

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...your key here...
```

## Making a change

Start a separate branch, so your work stays apart from the live version until it's ready, and start the app:

```sh
git checkout -b dev
npm run dev
```

It prints a local address, usually `http://localhost:5173/`. Open that in your browser. Now edit a file and save, and the page updates within a second. The first half of this page tells you what lives in which file. Save your progress as you go with `git add .` followed by `git commit -m "what you changed"`. If you want to try the change on your phone first, push the branch with `git push -u origin dev`; Vercel gives every branch its own preview address, separate from the live app.

When you're happy, merge the branch into `main` and push. This is the step that updates your live app. The project's tests run automatically before every deploy, so a failing test stops a broken version from going live; you can run them yourself with `npm test`.

```sh
git checkout main
git merge dev
git push
```

If your change would be useful to everyone, open a pull request from your fork on GitHub, or start with an [issue](https://github.com/HoltropAF/concert_tracker/issues) to talk it through. Bug fixes, clearer wording and support for more venue websites are always welcome; for a larger feature, an issue first saves you building something that doesn't fit. settracker is released under the MIT licence, so you are also free to take your copy in your own direction.

One thing to be careful with: the app on your computer talks to the same database as your live app, because it uses the same two values. That's fine for layout and design work, but anything that changes or deletes data does so for real. If you want a safe playground, create a second free Supabase project, run `supabase-schema.sql` in it, and put its values in your `.env` instead.

If a change breaks something, [Troubleshooting](Troubleshooting.md) covers a broken deploy, a crash on startup, and how to read error messages in the browser.

## Previewing seasonal touches

The seasonal touches (snow, fireworks, hearts, the Halloween bat and so on) only play in their own date window. To see one at any time, open the app with `?season=halloween` (or `snow`, `newyear`, `valentine`, `kingsday`, `easter`, `summer`, `sinterklaas` or `birthday`) added to the address; nothing is stored. Inside the app, **Settings → Look → Fun & motion → Seasons** has a Preview button for each one. Nothing plays while Reduce Motion is on.

## Branches and releases (for maintainers)

Work flows `feature/*` -> `dev` -> `main`, and Vercel only builds `main`.

- **Feature work**: branch off `dev` (for example `feature/year-story`) and open a pull request into `dev`. The GitHub check (tests and build, `.github/workflows/check.yml`) runs on every push and every pull request, whatever the branch, so it also runs for pull requests into `dev`. Vercel does not build these branches.
- **Releases**: collect several changes on `dev`, then bump the version (`package.json`, the lockfile and `APP_VERSION` in `ConcertTracker.jsx`) and add one entry per release to `public/changelog.md`. Open ONE pull request `dev` -> `main` and merge it with a **merge commit** (not a squash), so `dev` and `main` keep the same history and `dev` never needs resetting. Merging to `main` is the one thing that triggers a Vercel build and updates the live app.
- **Why**: Vercel's free plan limits deployments, and every branch push used to start a build. `vercel.json` has `"ignoreCommand": "[ \"$VERCEL_GIT_COMMIT_REF\" != \"main\" ]"`: Vercel runs it before each build and skips the build when it exits 0, which it does for every branch except `main`. Branch previews are therefore off; to look at a change before a release, run it locally.
- **Preview locally**: `npm ci`, then `npm run dev` (or `npm run build && npm run preview` for a production build); in guest mode no Supabase project is needed. Check a seasonal touch with `?season=halloween`.
- **Keeping `dev` level**: after a release `dev` and `main` hold the same content. If `dev` ever falls behind `main` (the very first release, v1.1.62, was merged straight into `main`, and a hotfix on `main` would do the same), bring it up with `git checkout dev && git merge --ff-only main` and push.

<details>
<summary><b>What to try before a release</b></summary>
<br>

The automatic tests use a stand-in for Supabase, so try the real thing now and then, with a spare account.

- **In the demo:** the tabs, adding a show, and reloading.
- **Signed in:** adding, changing and deleting a show, and doing the same offline and then reconnecting.
- **With only a keyboard:** in a pop-up, Tab stays inside it, and Escape brings you back to the button you came from.
- **A backup, between two spare Supabase projects:** restore a complete backup from one in the other, and compare the shows, the photos and the settings. Your Spotify login should not come along.

</details>

## The headers

Five headers were drawn for settracker, and all of them are in `docs/headers`. They are SVG files that move by themselves, with their fonts and the logo inside, and they stand still for people who have motion turned off.

| File | What it shows | Where it is used |
|---|---|---|
| `on-stage.svg` | A ticket with a foil edge and a show in it: spotlights and a crowd holding up phones and lightsticks | The README and the front page of this wiki |
| `stubs.svg` | A pile of ticket stubs | Not used at the moment, kept for later |
| `torn-ticket.svg` | A ticket torn at the door | The sign-in screen, and [Using the app](Using-the-app.md#getting-in) |
| `wristbands.svg` | Three festival wristbands | An empty Fest tab, and [Festivals](Features.md#festivals) |
| `setlist.svg` | A handwritten setlist | A night without a setlist, and [Setlists](Features.md#setlists) |

In the app they are smaller drawings, in `src/components/NightArt.jsx`. The wiki has versions with their own words, in `docs/wiki/images` (`scene-*.svg`).

## The wiki

The pages are written in `docs/wiki`, and the wiki on GitHub is a copy. When they change on `main`, `.github/workflows/wiki.yml` copies them over with `scripts/wiki.mjs`, so don't edit the wiki itself: the next copy overwrites it. Every picture is linked by the commit that last changed it, so that nobody keeps seeing an old one.

`scripts/wiki-pictures.mjs` takes all the screenshots, from the demo shows and at one size, with drawn photos so that nobody real is in them. Its first lines say how to run it.

---

Back to [Home](Home.md).
