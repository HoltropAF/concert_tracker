<p align="center">
  <img src="docs/headers/on-stage.svg" alt="settracker on a ticket with a show in it: spotlights, and a crowd holding up phones and lightsticks. Your concert log. Every. Show. Remembered." width="760">
</p>

<p align="center">
  <a href="https://settracker-theta.vercel.app/"><img src="https://img.shields.io/badge/try_the-live_demo-a78bfa?style=for-the-badge&labelColor=0c0c14" alt="Try the live demo"></a>
  <a href="https://buymeacoffee.com/annuhfloor"><img src="https://img.shields.io/badge/Buy_me_a_coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy me a coffee"></a>
  <a href="https://github.com/HoltropAF/concert_tracker/wiki"><img src="https://img.shields.io/badge/read_the-wiki-a78bfa?style=for-the-badge&labelColor=0c0c14" alt="Read the wiki"></a>
  <a href="https://github.com/HoltropAF/concert_tracker/actions/workflows/check.yml"><img src="https://img.shields.io/github/actions/workflow/status/HoltropAF/concert_tracker/check.yml?style=for-the-badge&label=tests&labelColor=0c0c14" alt="Test status"></a>
</p>

<p align="center">
  Track every concert and festival you've ever been to.<br>
  Rate the nights, log the setlists, see your stats, remember who you went with.
</p>

<p align="center">
  <img src="docs/readme/shows.jpg" alt="The Shows tab: your count and next show, type tabs, past shows by year with square pictures, the + button and the bottom bar with the compass Home" width="140">
  <img src="docs/readme/show-detail.jpg" alt="BTS, ARIRANG World Tour at Stade de France, 18 July 2026: the picture turned into the centre-stage drawing, with a map pin in the standing area" width="140">
  <img src="docs/readme/artist.jpg" alt="The Stray Kids artist page: times seen, your rating, country, debut year and fandom, what tickets and merch cost, a banner on top and a photo of the group" width="140">
  <img src="docs/readme/venues.jpg" alt="Library, Venues: the purple bar with Artists, Songs, Venues and Friends, above a map of everywhere you have been" width="140">
  <img src="docs/readme/badges.jpg" alt="Stats, Badges: your level on a record, what is nearly yours and the badges you are working on" width="140">
</p>

## What it does

- **Log every show**: concerts, festivals and livestreams, past or still to come
- **Keep the setlist**: import it and see which songs you've heard live the most
- **Relive the night**: the setlist as a timeline with your moments and a song of the night, a shareable setlist sheet, and a private Spotify playlist in the same order
- **From wish to memory**: Want to go, Tickets, Went: keep your ticket, its seat map, the times of your evening and what it all costs
- **Mark where you were**: a pin on a venue drawing or on your own seat map, with your block and row
- **Remember the night**: rating, photo, ticket and merch costs, notes
- **Know your people**: who you went with, and how your tastes overlap
- **See the patterns**: shows per year, genres, venues on a map, money spent
- **Show card icons**: see at a glance where you cried, stood at the barricade or heard a surprise song, in colour or in your theme
- **Import a list**: ask an AI to turn your concert list, or the tours you want to see, into our format, paste it, check the preview and save, or restore a backup, right from Add a show
- **Look back**: a Year in review story for any year, or all time, that you can share as a picture, with every number and line on the Year page opening the shows, artist, venue or friend behind it
- **Festival wristbands**: one band per festival under Shows > Fest, with a page per year for the line-up by stage, stats and a photo and sentence for each day, in three colour families
- **Collect badges**: 109 badges from your own shows, with levels, a showcase and a few secret ones
- **Enjoy the small things**: confetti for milestones, undo, seasonal touches and haptics, each with a switch, and all of it still when Reduce Motion is on
- **Take it with you**: installs on your phone like an app and works offline

## Start your log

There are three ways to use settracker, and all of them are free.

| | What you get | Where your shows are |
| --- | --- | --- |
| **Try the demo** | A log that is already filled, to look around in | Example shows, gone when you leave |
| **On this device** | An empty log of your own, right away. No email, no account | Only in that browser, on that one device |
| **Your own copy** | The same on all your devices, with your own web address | In your own [Supabase](https://supabase.com) database, which only you manage |

**The first two** are at **[settracker-theta.vercel.app](https://settracker-theta.vercel.app/)**: tap **Try the demo** or **Use it on this device**. Then tap the round **+** at the bottom right of Shows to add your first show. Photos and online lookups need your own copy.

**Your own copy** takes about twenty minutes and no coding: one button and a few things to copy. The [Setup guide](https://github.com/HoltropAF/concert_tracker/wiki/Setup-guide) walks you through it. Did you start on one device? A backup brings your shows along. My site takes no new accounts, so your shows are only ever with you.

To keep the app on your phone, choose **Add to Home screen** from your browser's menu.

## Copy or fork?

1. **Your own copy.** The easiest: one button. You keep your own database awake, and my later updates don't reach it.
2. **Your own fork.** The same, but linked to this repository: pull in updates with one click and change the code as you like.

The [Setup guide](https://github.com/HoltropAF/concert_tracker/wiki/Setup-guide) walks through both, and the [Developer guide](https://github.com/HoltropAF/concert_tracker/wiki/Developer-guide) takes it from there. settracker is open source under the [MIT licence](LICENSE).

## Learn more

The [wiki](https://github.com/HoltropAF/concert_tracker/wiki) has the rest: [getting started and backups](https://github.com/HoltropAF/concert_tracker/wiki/Using-the-app), everything the app can do in [Features](https://github.com/HoltropAF/concert_tracker/wiki/Features), and [troubleshooting](https://github.com/HoltropAF/concert_tracker/wiki/Troubleshooting).

Found a bug or have an idea? [Open an issue](https://github.com/HoltropAF/concert_tracker/issues).

---

<p align="center">
  Built by <a href="https://www.threads.com/@annuhfloor">@annuhfloor</a> with React, Vite, Supabase and Vercel.<br>
  Setlists from <a href="https://www.setlist.fm">setlist.fm</a>, maps from <a href="https://www.openstreetmap.org">OpenStreetMap</a>.
</p>
