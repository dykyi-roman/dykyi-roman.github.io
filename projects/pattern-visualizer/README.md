# Design Pattern Visualizer

Interactive visualizer of 25 design patterns: UML class diagrams, the objects a program creates at run time, and the calls between them, played as an animation or step by step. Built with pure HTML5, CSS3, and vanilla JavaScript — no frameworks, no dependencies.

![Preview](img.svg)

## Live Demo

[https://dykyi-roman.github.io/projects/pattern-visualizer/](https://dykyi-roman.github.io/projects/pattern-visualizer/)

## Patterns

| Category | Patterns |
|----------|----------|
| **Creational** | Simple Factory, Static Factory, Factory Method, Abstract Factory, Builder, Prototype (two modes: Shapes and Registry), Singleton, Object Pool |
| **Structural** | Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy |
| **Behavioral** | Observer, Strategy, Command, State, Chain of Responsibility, Iterator, Mediator, Memento, Template Method, Visitor |

Each mode has a diagram with its flow, the principles and key concepts, pros and cons, the list of participants and a code example in PHP, Go, Python and Rust. The examples are complete programs that run as they are.

## Controls

| Control | Description |
|---------|-------------|
| **Run** | Start the pattern animation |
| **Pause / Resume** | Freeze or resume mid-animation |
| **Reset** | Clear state, log, and re-initialize current mode |
| **Step Mode** | Toggle step-by-step execution with Back / Next navigation: Back takes the step off the diagram and its line out of the log. Can also be entered from a paused animation |
| **Speed** | Pause between two steps, from 1200 ms (Slow) to 100 ms (Ultra). Persisted in `localStorage` |

The URL hash holds the active pattern and mode (`#builder/house`), so a link opens the same diagram. An unknown mode opens the first one of the pattern.

## How a Diagram Works

A mode is data. The engine draws it, plays it and steps back through it; a pattern file holds no drawing or animation code.

```js
PV.registerMode('adapter', 'payment', {
    view: function(v) { return v.row([v.cls(...), v.obj(...)]); },
    relations: [['ad-client', 'ad-target', 'depend'], ...],
    steps: [{ elementId: 'ad-adapter', label: 'pay(100)', description: '...', logType: 'REQUEST' }, ...],
    request: 'Pay with Stripe'
});
```

### `view(v)`

| Helper | Draws |
|--------|-------|
| `v.cls(id, name, { stereotype, fields, methods, tip })` | A class. A member is a string (`'+of(value): Number'`, `'-cache: Map'`) or `{ text, abstract, isStatic, live, value }` |
| `v.obj(id, label, { visible, live, value, tip })` | An object. Without `visible` it waits for a step to create it |
| `v.row(children, { gap, cls, style })`, `v.col(...)` | Flex containers |
| `v.label(key, fallback)` | A caption of a group |

`live` is the id of a value inside a box which the steps change. `tip` is `[key, fallback]` of a tooltip.

### `relations`

`[fromId, toId, type, { shift }]`; `shift` moves the line sideways when it would lie on another one.

| Type | Line |
|------|------|
| `inherit` | Solid, hollow triangle: a subclass of a class |
| `implement` | Dashed, hollow triangle: a class of an interface |
| `compose` / `aggregate` | Filled / hollow diamond at the owner |
| `depend` | Dotted, open arrow |
| `link` | Plain line between two objects, drawn once both of them exist |

### `steps`

| Field | Meaning |
|-------|---------|
| `elementId` | The box the step happens in; the arrow comes from the box of the previous step |
| `label` | The call, shown over the box. A code identifier, so it is not translated |
| `description` | The sentence in the log, translated by `{pattern}.step.{mode}.{index}` |
| `logType` | `REQUEST`, `FLOW`, `CREATE`, `CLONE`, `RESPONSE`, `POOL`, `CACHE` or `PROPERTY`; it also picks the colour of the arrow |
| `spawnId` | Object(s) created by the step; they are counted in the Objects counter |
| `showId` / `hideId` | Object(s) that move rather than appear, such as a connection between the halves of a pool |
| `values` | `{ liveId: 'text' }` |
| `arrowFromId` | Another source of the arrow |
| `noArrowFromPrev` | No arrow: the step stays inside its box |

Everything on the canvas follows from `PV.scene.index`, the number of steps played. Run, step mode, stepping back and a resize use the same three functions, `_applyStep()`, `_rewindTo()` and `_paint()`, so they cannot show different pictures. The arrows choose their own route: a bend between the two boxes, or, when every bend would hide behind a box in the way, a detour round it (`PV._route`, `PV._detour`). The plate of the current step is placed after the lines of the step, above or below its box, moved sideways or folded in two, where it covers no step number and no neighbouring box (`PV._placePlate`). The legend is worked out from what the diagram holds, and on a narrow screen the area scrolls to the box of the current step and its plate (`PV._follow`).

A pattern lives in `PV.patterns['{pattern}']`, apart from the engine: the pattern `state` would otherwise overwrite `PV.state`. It holds `modes`, `depRules` (the participants), `details` (principles, concepts and trade-offs per mode) and `codeExamples`. The accent colours of all patterns are in one table, `PV.themes` in `engine.js`.

## Internationalization

Languages: **en, ru, fr, de, es**. The texts come from two files, loaded by `window.I18N`:

- `resources/i18n/ui.{lang}.json`: buttons, log types and legend, shared by all visualizers
- `i18n/{lang}.json`: everything about the patterns

`en.json` is the source of truth. The code repeats the English text as a fallback, and `verify.js` fails when the two differ.

## Project Structure

```
pattern-visualizer/
├── index.html      # Layout shell, loads all scripts
├── css/style.css   # Dark theme with --pv-* variables
├── js/
│   ├── engine.js   # State, log, markup, arrows, animation and step mode
│   ├── {pattern}.js   # 25 files, one per pattern, data only
│   └── app.js      # Tabs, panels, controls, URL hash; loaded last
├── i18n/           # en, ru, fr, de, es
├── verify.js       # Checks without a browser
└── img.svg         # Preview image
```

## CSS Custom Properties

The project uses its own `--pv-*` namespace (independent of the site's `--color-*` variables):

| Variable | Default | Purpose |
|----------|---------|---------|
| `--pv-bg` | `#141922` | Page background |
| `--pv-card-bg` | `#1a2030` | Panel / card background |
| `--pv-border` | `#2a3444` | Borders |
| `--pv-text` | `#e0e4ea` | Primary text |
| `--pv-text-light` | `#8892a4` | Muted text |
| `--pv-accent` | Dynamic | Set per pattern via `setAccentColors()` |
| `--pv-accent-bg` | Dynamic | Dark tinted background matching accent |
| `--pv-accent-light` | Dynamic | Light border matching accent |
| `--pv-on-accent` | Dynamic | Text on the accent colour, dark or white by contrast |
| `--pv-create` | Dynamic | Arrows that create an object: green, or amber when the pattern itself is green |

## Checking

```bash
node verify.js
```

It builds every diagram with the real engine and walks through its flow: every id must exist, no step may touch an object that has not been created, the five languages must hold the same keys, the fallbacks must equal `en.json`, and every mode needs code in four languages. Run it after any edit.

## Adding a New Pattern

1. Create `js/{pattern}.js` with `PV.patterns['{pattern}']` and a `PV.registerMode()` call for each mode
2. Add its texts to `i18n/en.json` and to the other four languages
3. Add the script to `index.html` before `app.js`
4. Add the pattern to `categories` in `app.js` and its colours to `PV.themes` in `engine.js`
5. Run `node verify.js`

## Running Locally

```bash
# HTTP server required for fetch-based header and i18n loading
python -m http.server 8000
# Open http://localhost:8000/projects/pattern-visualizer/
```

## Author

**Dykyi Roman** — Software Engineer

- Website: [dykyi-roman.github.io](https://dykyi-roman.github.io/)
- GitHub: [dykyi-roman](https://github.com/dykyi-roman)