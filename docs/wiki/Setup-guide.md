# Setup guide

<p align="center"><img src="images/header-setup.png" width="100%" alt="Setup guide: a stage of your own"></p>

With your own copy of settracker, your shows are in a database that only you manage, and on all your devices. It takes about twenty minutes, it's free, and you only click, copy and paste. Only want to look around? [Try the demo](https://settracker-theta.vercel.app/) first; that needs no account.

Is one device enough? Then you don't need this page: tap **Use it on this device** on the sign-in screen and start. You can still make your own copy later and bring your log along with a backup.

There are two ways to have your own.

| | What you do | Updates |
|---|---|---|
| **Your own copy** | Set it up once, keep your database awake | None by themselves |
| **Your own fork** | The same, starting from a fork on GitHub | You pull them in when you want them |

**Your own copy.** Steps 1 to 3 below give you your own version, on your own free Supabase and Vercel accounts. None of the maintainer's accounts are involved, so nobody else can get to your shows. In return, keeping your free database awake is up to you; [Keeping your database awake](#keeping-your-database-awake) explains how. The Deploy button makes a plain copy, not a fork, so later improvements to settracker don't reach it.

**Your own fork.** This is the same as your own copy, except that your code stays linked to the original. You can pull in updates with one click and change the code yourself. [Your own fork](#your-own-fork) at the end of this page shows the few steps that differ.

Setting up your own copy or fork takes about twenty minutes, costs nothing, and involves no coding: you click through three websites and copy two values from one to the other.

The one thing to arrange first is a free **GitHub** account. GitHub is where your copy of the app is kept, and Vercel needs it to put that copy online. If you don't have one, go to [github.com/signup](https://github.com/signup), enter your email, choose a password and a username, and confirm with the code GitHub emails you. That's all; you never have to do anything on GitHub itself. For Supabase and Vercel you can then simply choose **Continue with GitHub**, so there are no extra passwords to remember. Supabase also lets you sign up with just an email address if you prefer.

## 1. Create your database

1. Go to **supabase.com**, sign in, and click **New project**. Give it a name such as `settracker`, choose any password, and create it. It takes a couple of minutes to get ready.
2. Open [this file](https://github.com/HoltropAF/concert_tracker/blob/main/supabase-schema.sql) and copy everything in it, using the copy button at the top right of the text.
3. In Supabase, open **SQL Editor** in the left sidebar, paste, and click **Run**. You should see "Success. No rows returned".
4. Open **Project Settings → API** and leave that page open. You need two values from it in a moment: the **Project URL** and the **anon public** key.

## 2. Put your app online

Click this button:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FHoltropAF%2Fconcert_tracker&env=VITE_SUPABASE_URL,VITE_SUPABASE_ANON_KEY&envDescription=The%20Project%20URL%20and%20anon%20public%20key%20from%20your%20Supabase%20project&envLink=https%3A%2F%2Fgithub.com%2FHoltropAF%2Fconcert_tracker%2Fwiki%2FSetup-guide&project-name=settracker&repository-name=settracker)

Vercel asks you to sign in with GitHub and then makes your own copy of the app. When it asks for `VITE_SUPABASE_URL`, paste your Project URL, and for `VITE_SUPABASE_ANON_KEY`, paste your anon public key. Click **Deploy**. After about a minute you get an address like `settracker-xyz.vercel.app`. That is your app.

## 3. Connect sign-in

Sign-in works by emailing you a link, and Supabase needs to know where that link should lead. In Supabase, open **Authentication → URL Configuration**. Set **Site URL** to your new address, for example `https://settracker-xyz.vercel.app`, add the same address followed by `/**` under **Redirect URLs**, and save.

That's it. Open your address, enter the email address of your Supabase account (its built-in mail only writes to that one), and tap the link you receive; it comes from Supabase and sometimes lands in spam. After that you can choose a password in **Settings**. To put the app on your phone, open the address there and choose **Add to Home screen** from the Chrome menu on Android, or from the Share menu in Safari on iPhone.

Do you have shows in another settracker already? You can take them with you. There, go to Settings → Data → **Download a backup**. Then sign in to your own copy, open **Restore a backup** in the same list and choose that file. Your shows, settings and photos come across; ticket files don't, since they only ever lived on your device.

**Close the door behind you.** Your copy lets anyone who finds it make an account. Is it only for you? In Supabase, open **Authentication → Sign In / Providers** and switch off **Allow new users to sign up**, after you have signed in once yourself.

Two more things are worth doing afterwards, and both are described below: keeping your free database awake, and putting your own name on your copy. Setlist import, venue lookup and artist photo search need extra keys, which are optional and explained next. The [Developer guide](Developer-guide.md) is where to go if you want to change the code or help improve settracker.

## Optional extra keys

Three features call outside services that want a key of their own: setlist import uses setlist.fm (`SETLISTFM_API_KEY`), venue lookup and upcoming shows use Ticketmaster (`TICKETMASTER_API_KEY`), and searching online for an artist photo uses SerpApi (`SERPAPI_API_KEY`). All three have a free plan. Create an account with the service, copy your key, and in your Vercel project open Settings → Environment Variables and add it under exactly that name, without a `VITE_` prefix, so it stays on the server. Then redeploy from the Deployments tab so the app picks it up. SerpApi's free plan gives 250 photo searches a month, and a search only runs when you submit one. Without a key, the feature that needs it simply doesn't work and the rest of the app carries on; uploading your own artist photos never needs one.

## Keeping your database awake

A free Supabase project goes to sleep after seven days without activity. Nothing is deleted. But Supabase is the one place your shows, settings and photos are kept, so while it sleeps the app can only show the copy that is already on your device, along with a "database is napping" screen.

To wake it up, sign in at **supabase.com**, open your project and click **Restore project**. After about thirty seconds, go back to the app and tap **try again**.

To stop it from happening, a small automatic visit every few days is enough. [cron-job.org](https://cron-job.org) does this for free: create an account, add a new cronjob, give it your Supabase project address (the one ending in `.supabase.co`) and set it to run every five days. If you'd rather not think about it at all, Supabase's paid plan never pauses, but for a personal concert log that is more than you need.

## Making it yours

When you have your own copy, two things still carry the original creator's details: the social links and the demo concerts. You can change both on the GitHub website, without installing anything.

Your copy of the code is in your GitHub account, in the repository Vercel created during setup. To edit a file there, open it, click the pencil icon at the top right, make your change, and click **Commit changes**. Vercel notices and updates your live app within about a minute.

The row of social icons appears twice, at the bottom of the sign-in screen and at the bottom of Settings, and each place has its own list. For the sign-in screen, open `src/components/AuthScreen.jsx` and search for the comment `Social links`. You'll find entries like this one:

```js
{ href: 'https://www.threads.com/@annuhfloor', label: 'Threads', icon: ... },
```

Replace each `href` with your own profile, and remove the entries you don't want. Then do the same in `src/components/ConcertTracker.jsx`, where the list is called `socialLinks`.

The demo concerts are what someone sees after tapping **Try the demo**. They live in `src/lib/data.js`, in the list called `SAMPLE_CONCERTS`, and each one looks like this:

```js
{
  id: 'demo-1',           // any unique text
  artist: 'Taylor Swift',
  date: '2023-07-04',     // year-month-day
  venue: 'Johan Cruyff Arena',
  city: 'Amsterdam',
  country: 'Netherlands',
  type: 'concert',        // 'concert' or 'festival'
  friends: ['Sarah'],
  rating: 5,
  tickets: [{ name: 'Ticket', price: 149 }],
  merch: [{ item: 'T-shirt', price: '45' }],
  genre: 'Pop',
}
```

If you'd like to go further than this, or see your changes before they go live, the [Developer guide](Developer-guide.md) shows how.

## Your own fork

A fork is your own copy of the code that remembers where it came from. Instead of the Deploy button in step 2, you make the fork first and then put it online:

1. Sign in to GitHub, open [the settracker repository](https://github.com/HoltropAF/concert_tracker) and click **Fork**, then **Create fork**.
2. Create your database as in step 1 above.
3. In Vercel, choose **Add New → Project** and import `concert_tracker` from your own GitHub account. Open **Environment Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the two values from Supabase, and click **Deploy**.
4. Connect sign-in as in step 3 above.

The app's [setup wizard](https://settracker-theta.vercel.app/setup.html) walks you through this same route one screen at a time, in English and Dutch.

To update later, open your fork on GitHub and click **Sync fork**, then **Update branch**. Vercel notices and updates your live app within about a minute. Then open Supabase's **SQL Editor** once more and run the [setup script](https://github.com/HoltropAF/concert_tracker/blob/main/supabase-schema.sql) again, just as in step 1. It only adds what an update needs and leaves your shows, settings and photos alone, so running it after every sync is harmless. If you have changed files yourself and GitHub can't combine them with the update, it tells you so instead of updating; the [Developer guide](Developer-guide.md) helps from there.

---

**Next:** [Using the app](Using-the-app.md), to fill it with shows. Did something go wrong? See [Troubleshooting](Troubleshooting.md). Want to change how it works? Read the [Developer guide](Developer-guide.md).
