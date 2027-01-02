# KPSC futsal schedule data

`data.json` holds the games and scores of the nine Long Island Futsal League divisions that Kings Park SC teams play in. The club's [schedule page](https://kpsc-lifutsal.netlify.app) reads it.

A GitHub Action runs `update.mjs` every hour, and every half hour on weekend days. It opens the league's [public schedule page](https://events.htgsports.net/?eventid=14364) and saves team names, times, gyms and scores only.

It also saves the YESA teams' games under `yesa`. Only the trainer pages use those; the parents' page ignores them. If they can't be read, the last good copy is kept.

The page itself is `site/index.html`. Netlify publishes it when it changes. The hourly data commits carry `[skip netlify]`, so they don't use up Netlify deploys.

To hide the moving scores ticker, change `SHOW_TICKER=true` to `SHOW_TICKER=false` in `site/index.html`.

## Trainer assignments

`/assignments` is where the manager sets who takes each game. It opens with the manager password (`ROSTER_MANAGER_PASSWORD`, below). No page links to it.

- Each weekend from Jan 9, 2027 starts from the default trainers in `TEAMS`, in `site/trainers/logistics.js`. A change made on the page counts for that weekend only. YESA is always Danilo.
- YESA Training is added on the Saturdays in `TRAINING_DATES`, in the same file. That file also holds the gyms and drive times, so add a new gym there.
- Drafts and published weekends are in Netlify Blobs. Publishing needs no deploy: the trainer pages read `/trainer-schedule`, which anyone with the address can open, and show the weekend that is on now or next.
- Trainers can look back at past weekends. To hide those, change `SHOW_PAST=true` to `SHOW_PAST=false` in `site/trainers/trainer.js`.
- Jan 2-3 was set by hand and is typed in `site/trainers/trainer.js`.

## Team rosters

`/rosters` opens the team roster PDFs with a password. The trainer pages link to it; the parents' page doesn't. **Never put a roster, a player's name or a password in this repository, which is public.**

- The PDFs are in Netlify Blobs, the site's private storage. They are added on `/rosters` after signing in with the manager password.
- The passwords are two environment variables in Netlify: `ROSTER_PASSWORD` (trainers, 8 or more characters) and `ROSTER_MANAGER_PASSWORD` (adds and removes PDFs, 12 or more). A changed password takes effect after the next deploy and signs out everyone who used the old one.
- In Netlify, keep the untrusted deploys policy on "Require approval" and don't approve a deploy from someone you don't know: its code could read the rosters.
