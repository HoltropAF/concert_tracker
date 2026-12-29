# Troubleshooting

<p align="center"><img src="images/header-troubleshooting.png" width="100%" alt="Troubleshooting: when the sound cuts out"></p>

Something not doing what you expected? Tap the sentence that sounds like your problem.

## In the app

<details>
<summary><b>My log on this device is empty or gone</b></summary>
<br>

It lives in one browser, at one web address. Open the app in the same browser as before (a private window, or the app inside Instagram, counts as another one) and tap **Open my log on this device**. If the browser's data was cleared, your shows went with it, and a backup is the way to get them back: **Settings**, **Data**, restore.

</details>

<details>
<summary><b>The sign-in email never arrived</b></summary>
<br>

Check your spam folder first, and make sure the address was typed correctly. If you asked for several links in a row, wait a while before trying again; only a few emails can be sent per hour.

</details>

<details>
<summary><b>A show I added isn't in the list</b></summary>
<br>

It is most likely there, just not where you're looking. A show with a date in the future is behind the **Upcoming** button, apart from past shows. If it really is missing, the form was probably closed before tapping **Save**.

</details>

<details>
<summary><b>An artist shows up twice</b></summary>
<br>

The name was typed slightly differently in two shows, for example `nick cave` and `Nick Cave`. Open each of the two entries under Library → Artists to see which shows belong to it, then edit the shows with the wrong spelling. Once the names match, the entries merge by themselves.

</details>

<details>
<summary><b>A festival act isn't under Library → Artists</b></summary>
<br>

Only artists listed on a festival's **Lineup** tab are counted, so mentioning them in the notes isn't enough. Edit the festival and add them on its Lineup tab.

</details>

<details>
<summary><b>A ticket I added isn't on my other device</b></summary>
<br>

That is how ticket files work: they are stored only on the device you added them on. Add the file again on the other device.

</details>

<details>
<summary><b>Changes in Settings aren't saving</b></summary>
<br>

Tap **Save** in the bar that appears at the bottom of the screen; leaving Settings without it discards your changes. Light mode and the colour theme show straight away so you can compare them, but they are only kept once you save. A few actions don't wait for Save, such as switching between 5 and 10 stars.

</details>

## Running your own copy

<details>
<summary><b>The app says the database is napping</b></summary>
<br>

Your Supabase project was paused after a week without activity. Sign in at supabase.com, open the project, click **Restore project**, wait half a minute, and tap **try again** in the app. [Setup guide](Setup-guide.md) shows how to prevent it.

</details>

<details>
<summary><b>"Failed to fetch" when signing in</b></summary>
<br>

The app can't reach your database, which nearly always means one of the two Supabase values in Vercel is wrong. In Vercel, open **Settings → Environment Variables** and check that the address ends in `.supabase.co`, that you used the **anon public** key, and that neither value has a stray space. Then open **Deployments** and redeploy.

</details>

<details>
<summary><b>The sign-in link is invalid or leads nowhere</b></summary>
<br>

Supabase doesn't know your app's address. In Supabase, open **Authentication → URL Configuration**, set **Site URL** to your exact Vercel address, and add that address followed by `/**` under **Redirect URLs**.

</details>

<details>
<summary><b>Setlist import, venue lookup or photo search doesn't work</b></summary>
<br>

Each of these needs its own key in Vercel: `SETLISTFM_API_KEY`, `TICKETMASTER_API_KEY` or `SERPAPI_API_KEY`. Add the missing one under **Settings → Environment Variables**, without a `VITE_` prefix, and redeploy. [Developer guide](Developer-guide.md) lists which feature uses which key.

</details>

<details>
<summary><b>"Sign in to use online lookups" or "You have used your demo tries"</b></summary>
<br>

Online lookups use paid services, so they are for signed-in people. In the demo you can try setlist search and show discovery three times each (all demo visitors also share a daily limit); after that, or for anything else, you need [your own copy](Setup-guide.md), which is free. If you see this message while you *are* signed in, your sign-in has probably expired: sign out and in again.

</details>

<details>
<summary><b>I pushed a change and the app looks broken</b></summary>
<br>

Give Vercel a minute to finish. If it's still broken, open **Deployments** in Vercel, find the last version that worked, and choose **Promote to Production** from its menu. Your app is back while you look for the cause.

</details>

<details>
<summary><b>I edited the code and now it won't start</b></summary>
<br>

The browser can usually tell you what's wrong. Open the app on a computer, press **F12** (or Cmd + Option + I on a Mac) and click the **Console** tab. Errors are shown in red and usually name a file and a line number; a missing comma, bracket or quote mark is the usual culprit. If you can't find it, put the file back the way it was with `git restore` followed by the file's name, for example `git restore src/components/ConcertTracker.jsx`.

</details>

<details>
<summary><b>I lost my data</b></summary>
<br>

A paused project keeps everything, but a deleted one is gone for good. If you have a complete backup, put it back under Settings → Data → **Restore a backup**. This is the reason to make one now and then; see [Using the app](Using-the-app.md).

</details>

---

Still stuck? [Open an issue](https://github.com/HoltropAF/concert_tracker/issues) and say what you tapped and what you expected. A screenshot helps a lot.

Back to [Using the app](Using-the-app.md) or [Home](Home.md).
