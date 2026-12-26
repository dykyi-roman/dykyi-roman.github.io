# GitFlow Visualizer

Interactive visualizer for 11 Git branching strategies with animated SVG git graphs, step-by-step animation, and educational content (principles, concepts, trade-offs).

## Branching Strategies

| Strategy | Accent | Modes |
|----------|--------|-------|
| Classic GitFlow | `#89b4fa` | Feature, Release, Hotfix |
| GitHub Flow | `#a6e3a1` | Feature+PR, Deploy, Quick Fix |
| GitLab Flow | `#fab387` | Feature, Staging, Production |
| Trunk-Based | `#cba6f7` | Direct, Short-lived, Feature Flags |
| OneFlow | `#f9e2af` | Release Branch, Hotfix from Tag, Feature Rebase |
| Environment | `#94e2d5` | Full Promotion, Hotfix, Rollback |
| Release | `#f38ba8` | Create, Patch, Parallel |
| Forking | `#89dceb` | Fork+PR, Sync, Maintainer Review |
| Ship/Show/Ask | `#eba0ac` | Ship, Show, Ask |
| Scaled GitFlow | `#74c7ec` | Team, Program, Release |
| Cherry-pick | `#f5c2e7` | Backport, Forward Port, Multi-version |

## Architecture

```
projects/gitflow-visualizer/
├── index.html           # Layout shell
├── img.svg              # Preview for projects.html card
├── css/
│   └── style.css        # --gfv-* variables, git graph styles
├── js/
│   ├── engine.js        # GFV namespace, SVG renderer, playback, defineFlow()
│   ├── classic.js       # Classic GitFlow (Driessen)
│   ├── github.js        # GitHub Flow
│   ├── gitlab.js        # GitLab Flow
│   ├── trunk.js         # Trunk-Based Development
│   ├── oneflow.js       # OneFlow
│   ├── environment.js   # Environment Branching
│   ├── release.js       # Release Branching
│   ├── forking.js       # Forking Workflow
│   ├── ship-show-ask.js # Ship/Show/Ask
│   ├── scaled.js        # Scaled GitFlow / SAFe
│   ├── cherrypick.js    # Cherry-pick Flow
│   └── app.js           # Tabs, text panels, controls, bootstrap, GFV_refresh
├── verify.js            # Checks scenarios and translations: node verify.js
└── i18n/
    ├── en.json          # Page title only — the English texts live in the flow files
    ├── ru.json          # Russian
    ├── de.json          # German
    ├── es.json          # Spanish
    └── fr.json          # French
```

### Pattern

- **Namespace**: `GFV` on `window`
- **CSS prefix**: `--gfv-*`
- **Two-level tabs**: Level 1 = flow strategy, Level 2 = mode (scenario)
- **engine.js**: namespace, state, SVG git graph, playback (run, pause, step mode), logging
- **Flow files**: data only. `GFV.defineFlow(id, { modes, branchRules, details, scenarios })` turns every scenario into a mode object with `init()`, `draw()`, `steps()`, `stepOptions()`, `run()`
- **app.js**: `switchFlow()`, `switchMode()`, `setupControls()`, hash routing. A new flow needs its file, a `<script>` and a `.flow-tab` in `index.html`

### Scenarios

```js
feature: {
    request: 'Feature Flow: {branch}',                               // first line of the log
    vars: function() { return { branch: 'feature/' + GFV.jira() }; }, // {name} works in every string
    lanes: ['main', 'develop', '{branch}'],                          // from top to bottom
    steps: [
        { op: 'branch', fromBranch: 'develop', branch: '{branch}', key: 'branch', description: '…' }
    ]
}
```

A lane that no step creates has a history before step 1 and starts with a small dot. `key` completes the translation key `gfv.{flow}.{mode}.{key}`; never reuse one for another meaning.

| `op` | Fields | What it draws |
|------|--------|---------------|
| `commit` | `branch`, `label` | Circle on the lane |
| `branch` | `fromBranch`, `branch`, `fromTag?` | Curve from the head, or from an earlier tag |
| `merge` | `fromBranch`, `toBranch`, `label` | Merge commit |
| `ff` | `fromBranch`, `toBranch`, `label` | Ring: the branch pointer moved, no new commit |
| `rebase` | `branch`, `onto`, `count` | Old commits fade, their copies (`′`) appear on top of `onto` |
| `cherry-pick` | `fromBranch`, `commit`, `toBranch`, `label` | Dashed line from the source commit to its copy |
| `tag` | `branch`, `tagName` | Label on the head commit |
| `deploy` | `branch`, `envName` | Rocket; the history does not change |
| `pr` | `fromBranch`, `toBranch`, `label`, `update?` | Dashed line with a badge |
| `fork`, `push` | `fromBranch` / `branch`, `toBranch`, `label` | Copy of a branch in another repository |
| `delete-branch` | `branch` | Cross; the lane ends |
| `badge` | `branch`, `label`, `color` | Event that is not a git object: a review, a flag change |

Where a curve leaves a lane and where a label stands is worked out by the engine, not written into the scenario. A curve that goes up starts where what stands over the lane ends — the label of the head, a tag, a deployment, the badge of an open pull request; a label under a curve that comes down on its commit begins past the curve; a cherry-pick from above puts the label, and a tag added later, to the left of its path. So a longer label or one more tag moves the columns apart instead of running into a curve.

`node verify.js` replays every scenario on a small model of a git repository (is the fast-forward possible, is there anything to merge, does the tag exist) and compares the translations with the flow files. It does not look at the picture: a change to the drawing is checked in a browser.

## Controls

| Control | Description |
|---------|-------------|
| **Run** | Start the selected flow animation |
| **Pause / Resume** | Freeze or resume mid-animation |
| **Reset** | Clear state and log, start the current mode again |
| **Step Mode** | Toggle step-by-step execution with Back / Next navigation. Pressed during an animation, it continues from the current step |
| **Speed** | Adjustable: Slow (100–300ms), Normal (300–700ms), Fast (700–1000ms), Ultra (>1000ms). Persisted in `localStorage` |

URL hash encodes the active flow and mode (e.g., `#classic/feature`, `#github/deploy`, `#trunk/flags`), so a link opens the same scenario. Switching tabs replaces the address and adds no browser history.

## Internationalization

Translations are loaded via `window.I18N` from two JSON tiers:

- `resources/i18n/ui.{lang}.json` — shared UI strings (buttons, labels, legend)
- `projects/gitflow-visualizer/i18n/{lang}.json` — mode descriptions, principles, concepts, trade-offs, notes to branch rules, step texts

Supported languages: **en, ru, fr, de, es**. Language is detected from `?lang=` URL param → `localStorage['i18n-lang']` → `navigator.language`.

Step texts are translated into Russian only; the other languages show the English ones.

All translatable strings in JS use `GFV._t(key, params, fallback)`, which fills `{name}` in the fallback too. DOM elements use `data-i18n`, `data-i18n-title`, `data-i18n-placeholder` attributes. After a language switch, `window.GFV_refresh()` re-translates tabs and re-initializes the current flow/mode.

## Development

```bash
python -m http.server 8000
# Navigate to http://localhost:8000/projects/gitflow-visualizer/
```

## Author

**Dykyi Roman** — Software Engineer

- Website: [dykyi-roman.github.io](https://dykyi-roman.github.io/)
- GitHub: [dykyi-roman](https://github.com/dykyi-roman)
