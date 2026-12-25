# Deployment Visualizer

Interactive, animated visualizer of software **deployment strategies** — how new code
reaches production and what happens to the backing infrastructure during a release.

Live: <https://dykyi-roman.github.io/projects/deployment-visualizer/>

## What it shows

Six strategies, each with three scenarios (**Success**, **Migration failure**,
**Application failure**) — 18 animated flows in total:

| Strategy | Idea |
|----------|------|
| **Big Bang** | Stop everything, migrate, deploy, start. One downtime window. |
| **Rolling** | Replace instances batch by batch behind the load balancer. Zero downtime. |
| **Blue-Green** | Deploy and test a full second environment, then switch the router atomically. |
| **Canary** | Send a small slice of traffic to the new version first, then widen it. |
| **Feature Toggle** | Ship code dark behind an OFF flag; release by ramping the flag. |
| **Shadow** | Mirror real traffic to a non-serving copy of the new version. |

Every flow animates the **deploy pipeline**, **schema migrations** (the expand-contract
pattern), **app-instance** version transitions, **traffic routing**, and the live **I/O
state** of four backing services: PostgreSQL, Redis, Kafka, and Elasticsearch.

## Architecture

Follows the shared visualizer pattern used across this site.

```
deployment-visualizer/
  index.html            layout shell
  css/style.css         dark theme, --dv-* variables, accent per strategy
  js/engine.js          DV namespace: state, strategy registry, run/pause/step mode, stats, log
  js/particles.js       DV.particles — dots travelling along the connectors (SMIL)
  js/board.js           DV.board — the SVG diagram and its setters, knows nothing about steps
  js/big-bang.js        one strategy per file, data only
  js/rolling.js
  js/blue-green.js
  js/canary.js
  js/feature-toggle.js
  js/shadow.js
  js/app.js             navigation, controls, text panels, bootstrap, DV_refresh
  i18n/{en,ru,de,es,fr}.json
  verify.js             scenario checks in Node
  img.svg               preview thumbnail
```

- Global namespace **`DV`** on `window`; CSS variables prefixed **`--dv-*`**.
- Load order: `engine.js`, `particles.js`, `board.js`, the six strategy files, `app.js`.
- A strategy calls `DV.defineStrategy(id, { properties, board, scenarios })`: `board()` returns
  the starting picture, `scenarios` holds a function per scenario (`success`,
  `migration-fail`, `app-fail`) returning its steps.
- A **step** is a patch over the board: `stage`, `instances`, `traffic`, `flag`, `outage`,
  `services`, `fail`, `exit` (`rollback` — users were affected or the schema was touched;
  `discard` — v2 never served anyone and is thrown away), `downtime`, `errors`, and `log` (the
  type of the log line). What a step does not mention stays as it was.
- The text of a step is `dv.s.{strategy}.{scenario}.{index}` in the i18n files, so adding or
  removing a step means renumbering the texts after it in all five languages.
- Step mode goes back by replaying the steps from the start.
- Internationalization via the shared `window.I18N` library; `window.DV_refresh()` is
  registered for live language switching.

- Internationalization via the shared `window.I18N` library; `window.DV_refresh()` is
  registered for live language switching.

## Local development

No build step. Serve the repository root over HTTP and open the page:

```bash
python -m http.server 8000
# http://localhost:8000/projects/deployment-visualizer/
```

After editing a scenario or a text run the checks:

```bash
node verify.js
```

It plays all 18 scenarios and fails when the board contradicts itself (traffic to a version
nobody serves, consumers without instances, an alias on an unfinished index, a failure
without an exit) or when a text is missing in one of the languages.
