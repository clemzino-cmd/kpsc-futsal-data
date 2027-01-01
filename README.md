# KPSC futsal schedule data

`data.json` holds the games and scores of the nine Long Island Futsal League divisions that Kings Park SC teams play in. The club's [schedule page](https://kpsc-lifutsal.netlify.app) reads it.

A GitHub Action runs `update.mjs` every hour, and every half hour on weekend days. It opens the league's [public schedule page](https://events.htgsports.net/?eventid=14364) and saves team names, times, gyms and scores only.

It also saves the YESA teams' games under `yesa`. Only the trainer page uses those; the parents' page ignores them. If they can't be read, the last good copy is kept.

The page itself is `site/index.html`. Netlify publishes it when it changes. The hourly data commits carry `[skip netlify]`, so they don't use up Netlify deploys.

To hide the moving scores ticker, change `SHOW_TICKER=true` to `SHOW_TICKER=false` in `site/index.html`.
