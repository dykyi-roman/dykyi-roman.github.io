# Architecture Visualizer

Interactive visualizer for software architecture patterns — **MVC/MVP/MVVM**, **Layered**, **Clean**, **Hexagonal**, **CQRS**, **Event Sourcing**, **EDA**, **Microservices**, and **DDD**. Built with pure HTML5, CSS3, and vanilla JavaScript — no frameworks, no dependencies.

![Preview](img.svg)

## Live Demo

[https://dykyi-roman.github.io/projects/architecture-visualizer/](https://dykyi-roman.github.io/projects/architecture-visualizer/)

## Features

### MVC / MVP / MVVM (3 Modes)

| Mode | Description |
|------|-------------|
| **MVC** | Controller receives user input, updates the Model. View observes Model changes and pulls data. Controller does NOT update the View directly |
| **MVP** | Presenter acts as mediator. View delegates all input to Presenter. Presenter updates Model and explicitly updates the passive View |
| **MVVM** | ViewModel exposes data via data binding. View binds to ViewModel properties and updates automatically. Two-way binding keeps them in sync |

### Layered Architecture (3 Modes)

| Mode | Description |
|------|-------------|
| **HTTP Request** | HTTP request enters through Controller in the Presentation layer. Controller maps it to a Request DTO and calls AppService, which builds a Command and runs the UseCase. UseCase works with domain objects, saves them through the Repository interface and dispatches domain events through the EventDispatcher interface. Both interfaces belong to the Domain and are implemented in Infrastructure |
| **Console Command** | Console command enters through a CLI handler and goes through AppService and UseCase just like an HTTP request: only the Presentation layer differs. Infrastructure handles persistence and cache. Dependencies always point towards the Domain |
| **Message Consumer** | Async message enters through a message consumer and takes the same path: AppService, UseCase, Domain. The message is acknowledged only after the change is saved, so a failed attempt is delivered again |

### Clean Architecture (3 Modes)

| Mode | Description |
|------|-------------|
| **HTTP Request** | Request flows inward through concentric rings: Frameworks & Drivers → Interface Adapters → Use Cases → Entities. The call to the database and the response go outward, but only through interfaces that the Use Cases ring declares itself. Dependencies always point inward — the Dependency Rule is the overriding principle |
| **Console Command** | Console command enters through the outermost ring (Frameworks) and flows inward through adapters, InputBoundary, and use cases to entities. The same Dependency Rule applies — inner layers never reference outer layers |
| **Message Consumer** | Async message arrives at the Frameworks ring, flows through Interface Adapters and InputBoundary to Use Cases and Entities. The result returns via OutputBoundary to the Presenter, which turns it into an acknowledgment for the broker |

### Hexagonal / Ports & Adapters (3 Modes)

| Mode | Description |
|------|-------------|
| **HTTP Request** | HTTP adapter (driving) receives the request and calls the input port, which the UseCase implements. The domain applies its rules, then the UseCase calls the output port, which a driven adapter (database) implements. Ports belong to the core, adapters stay outside |
| **Console Command** | CLI adapter (driving) triggers the same input port. The core is completely agnostic to whether it was triggered by HTTP, CLI, or message |
| **Message Consumer** | Message adapter (driving) consumes from queue. The hexagonal core processes identically - only the driving adapter differs |

### CQRS (3 Modes)

| Mode | Description |
|------|-------------|
| **HTTP Request** | HTTP write request enters the Command Side: Command → CommandBus → CommandHandler → Aggregate → Write DB. The client gets its answer right away, the event reaches the Read Model later. Event Sourcing is often paired with CQRS, but it is a separate decision |
| **Console Command** | Console query goes through the Query Side: Query → QueryBus → QueryHandler → ReadModel → Read DB, and the data comes back the same way. Read models are optimized for specific query patterns |
| **Message Consumer** | An event from another service is translated into a command for the write side. The event that the write side publishes in turn updates the read side. Shows how CQRS handles eventual consistency |

### Event Sourcing (3 Modes)

| Mode | Description |
|------|-------------|
| **HTTP Request** | Command arrives via HTTP. The aggregate is rebuilt from its past events, checks the command and, instead of updating a row, emits a new event. The event is appended to the Event Store, the single source of truth, and read models catch up later |
| **Console Command** | Demonstrates state reconstruction: all events from the Event Store are replayed in order to rebuild the current aggregate state. This is the core advantage of Event Sourcing |
| **Message Consumer** | Events from the Event Store are projected into read-optimized views (projections). Each projection can build a different representation of the same event stream |

### Event-Driven Architecture (3 Modes)

| Mode | Description |
|------|-------------|
| **HTTP (Publish)** | HTTP request triggers an action that publishes a domain event to the Event Bus. Multiple consumers react independently, each to the events it has subscribed to. No direct coupling between producer and consumers |
| **Choreography** | Services react to events independently without central coordination. Each service listens for events it cares about and publishes new events. The flow emerges from individual service reactions |
| **Orchestration (Saga)** | A Saga orchestrator coordinates the distributed transaction. It sends commands to services and reacts to their responses, managing the overall workflow and compensation on failure |

### Microservices Architecture (4 Modes)

| Mode | Description |
|------|-------------|
| **Sync (REST/gRPC)** | Synchronous request enters through the API Gateway, which authenticates it and routes it to a service. Services call each other over REST or gRPC inside the Service Mesh: the gateway serves external clients only. The client waits until the whole chain has answered |
| **Async (Events)** | Event-driven communication between services via a Message Queue. Services publish domain events after state changes. Other services consume relevant events and react independently. No direct service-to-service calls |
| **Saga (Success)** | Successful distributed transaction coordinated by a Saga Orchestrator. Each step is a local transaction committed sequentially. All steps complete successfully and the order is fulfilled |
| **Saga (Failure)** | Failed saga with compensating transactions executed in reverse order. Payment fails after inventory is reserved, triggering compensations to restore consistency |

### Domain-Driven Design (8 Modes)

| Mode | Description |
|------|-------------|
| **HTTP Request** | HTTP request enters the Bounded Context through the Presentation layer (Controller). UseCase orchestrates domain logic and persists the Aggregate via Repository. Domain Events propagate between contexts through the EventBus |
| **Console Command** | Console command triggers a use case within a Bounded Context. Domain logic stays isolated inside the context boundary, communicating with other contexts via Domain Events |
| **Message (Cross-Context)** | Domain Event from another Bounded Context arrives through the Anti-Corruption Layer, gets translated, and processed within the local context. This demonstrates context mapping |
| **Context Map** | Bird's-eye view of all Bounded Contexts and their strategic relationships: ACL, Shared Kernel, Customer-Supplier, Conformist. Before writing code, define how contexts relate to each other |
| **Open Host Service** | A context publishes a formal API (Open Host Service) with Published Language (OpenAPI/Protobuf). Multiple downstream contexts consume the same standardized contract instead of point-to-point translations |
| **Saga (Success)** | Saga/Process Manager coordinates a business process spanning multiple Bounded Contexts. Each context owns its local transaction; the Saga orchestrates the overall workflow. All steps succeed: Order → Payment → Shipment → COMPLETED |
| **Saga (Failure)** | Payment fails after the Order is created. Saga Orchestrator triggers compensating transactions in reverse order: CancelOrder undoes the committed step. State machine reaches COMPENSATED instead of COMPLETED |
| **Domain Events** | A Domain Event propagates through the Event Bus to multiple contexts. Each consumer translates the event through its own ACL/Translator into its local Ubiquitous Language, demonstrating eventual consistency |

### Global Controls

| Control | Description |
|---------|-------------|
| **Send Request** | Execute a request flow through the selected architecture pattern |
| **Pause / Resume** | Freeze or resume the animation |
| **Reset** | Stop the flow, clear the counters and the log, and start the current mode afresh |
| **Step Mode** | Toggle step-by-step execution with Back/Next navigation. Can be entered from a paused animation to continue step-by-step |
| **Speed** | Adjustable animation speed: Slow, Normal, Fast, Ultra |

### Visualization Engine

- **Animated request flow** — step-by-step traversal through architecture layers with numbered steps
- **SVG arrow connectors** — curved Bezier paths drawn between components with directional arrowheads
- **Parallel steps** — what happens at the same moment lights up together and is numbered 3a, 3b, 3c
- **Layer highlighting** — active layer glows during traversal, visited components retain visual state
- **Step indicators** — numbered badges on arrows and components showing execution order
- **Pattern description** — contextual description for the active mode
- **Dependency rules panel** — allowed (green) and forbidden (red) dependency directions per pattern, or per mode where the modes differ (MVC / MVP / MVVM, microservices, DDD)
- **Collapsible Principles & Key Concepts** — pattern-specific principles and terminology
- **Collapsible Trade-offs panel** — Pros, Cons & When to Use for each pattern/mode
- **Color-coded event log** — timestamped entries, one colour per type (REQUEST, FLOW, COMMAND, EVENT, ASYNC, ERROR, COMPENSATE, RESPONSE, …). Supports Copy and Clear
- **Live stats bar** — steps taken and zones reached in the current run; a zone is a layer, a ring or a service, and a mode without zones shows no counter
- **Deep links** — `#ddd/saga-fail` opens an architecture and a mode
- **Five languages** — en, ru, de, fr, es
- **Architecture-specific color themes** — each pattern has its own accent color and dark background

### Architecture Color Themes

| Pattern | Accent | Background | Light |
|---------|--------|------------|-------|
| MVC | `#EF4444` | `#1f0d0d` | `#301515` |
| Layered | `#6366F1` | `#161830` | `#1e2248` |
| Clean | `#8B5CF6` | `#1a1630` | `#241e48` |
| Hexagonal | `#3B82F6` | `#0d1630` | `#152048` |
| CQRS | `#10B981` | `#0d1f18` | `#153024` |
| Event Sourcing | `#EC4899` | `#1f0d1a` | `#301524` |
| EDA | `#F97316` | `#1f150d` | `#302015` |
| Microservices | `#84CC16` | `#1a1f0d` | `#283015` |
| DDD | `#F59E0B` | `#1f1a0d` | `#302615` |

## Architecture

### Global Namespace Pattern

All modules register on a shared `ARCHV` object (`window.ARCHV`). Each architecture file is an IIFE that fills `ARCHV.{arch}`:

- `modes` — `[{ id, label, desc }]`
- `depRules` — one list of `{ from, to, allowed }`, or an object of lists keyed by mode
- `details` — principles, concepts and trade-offs per mode
- `zoneStat` — optional, how the zones are called in the stats bar

and registers every mode with `ARCHV.defineMode(archId, modeId, spec)`:

| Field | Description |
|-------|-------------|
| `render()` | Returns the HTML of the diagram, built from the `ARCHV.render*` helpers |
| `steps` | The scenario, see below |
| `requestLabel` | The line that opens the log |
| `legend` | Optional labels for the arrow kinds; `false` for no legend. The kinds themselves are taken from the steps |

`defineMode` turns the spec into the `init()`, `steps()`, `stepOptions()` and `run()` the app calls.

### Steps

A step is data: `{ elementId, label, description, logType, layerId }` plus what it needs of the following.

| Field | Description |
|-------|-------------|
| `parallel` | Happens together with the step before it: same frame, numbered 3a, 3b, 3c |
| `alsoIds` | Elements lit along with `elementId` |
| `texts` | `{ elementId: text }` — texts the step changes on the diagram (the state of a saga) |
| `arrowFromId`, `arrowToId` | Ends of the arrow. By default it runs from the previous step to this one |
| `noArrowFromPrev` | No arrow at all |
| `arrowKind` | Colour and line of the arrow, by default derived from `logType` |
| `arrowBoth` | An arrowhead at both ends |
| `arrowBow`, `arrowAlignId`, `arrowFromOffset`, `arrowToOffset` | The author's own route for the arrow: how far it bows and the spots it joins. An arrow that carries one of them is drawn as written and is not routed by the engine |
| `badgePosition` | `'top'` or `'right'`: the side of the component where the number stands when the step has no arrow to carry it (by default on the left) |

### Application Lifecycle

```
DOMContentLoaded
  -> I18N.load()                  # shared and project translations
  -> readHash() or MVC            # restore from URL hash
    -> switchArch(archId, modeId) # accent colour, mode tabs
    -> switchMode(modeId)         # stop the run, mode.init(), rules, details, stats
```

### How a Run Works

The steps are grouped into frames. Painting frame `n` is one function, and Run, Step Mode and Back all use it, so they cannot draw different pictures. Everything on the canvas is derived from the frames painted so far: Back repaints the flow up to the previous frame, a resize redraws the arrows.

Whatever changes the canvas — a mode switch, Reset, a second Run — bumps `ARCHV.state.runToken`; a loop that wakes up with an older token retires.

### Where the Marks Go

A step does not say where its arrow, its number and its label are drawn — the engine works that out, so a translation with longer words or a narrower screen gets a layout of its own.

- **Arrows and numbers** are laid out for the whole flow at once, before the first of them is drawn (`ARCHV._layout`). An arrow tries the spots it may aim at, where it bows most and how far, in that order, and takes the first way that crosses nothing — or the one that crosses the least: a component weighs more than a caption, a number or lying along another arrow (`ARCHV._route`, `ARCHV._curveCost`). A number then takes a spot on its arrow that no arrow of the flow runs over, those of later steps included (`ARCHV._freeSpot`), so nothing has to move when the next step is painted.
- **The label of the current step** hangs over its component or under it, slid along it or lifted a line or two off it — wherever it covers the least (`ARCHV._placeIndicator`, `ARCHV._plateCost`).
- **A layer name and the name of the service mesh** are plates above the arrows: an arrow that has to come down through one passes behind the words.
- **An element that takes a step of its own** has to be positioned, or its label is laid out against a far ancestor and leaves the diagram. `[data-tooltip]` is positioned; the database of a service, which has no tooltip, is made so in `style.css`.

`verify.js` does not paint, so a change to this part is checked in a browser: in the five languages, on a desktop, a tablet and a phone width.

### Key Engine Components

| Component | Description |
|-----------|-------------|
| `ARCHV.state` | Architecture, mode, running / paused, step delay and the flow on the canvas |
| `ARCHV.defineMode()` | Registers a mode |
| `ARCHV.text()` | Translation with the English text as a fallback |
| `ARCHV.animateFlow()` | Plays the frames one after another |
| `ARCHV.startStepMode()`, `stepForward()`, `stepBack()`, `exitStepMode()` | Step mode |
| `ARCHV.switchToStepMode()` | Goes on by steps from where the paused run stands |
| `ARCHV.pause()`, `ARCHV.resume()`, `ARCHV.sleep()` | Pause support |
| `ARCHV.renderComponent()`, `renderComponents()`, `renderCard()`, `renderLayer()`, `renderContext()`, `renderBar()`, `renderArrowConnector()`, `renderLegend()` | HTML of the diagram |
| `ARCHV.redrawMarks()` | Lays the arrows, the numbers and the step labels out again, after a resize as well |
| `ARCHV.updateStats()` | Counts zones and steps from the painted frames |
| `ARCHV.syncControls()` | Draws the buttons from the state |
| `ARCHV.showDetails()`, `showDependencyRules()` | Text panels |
| `ARCHV.log()`, `clearLog()`, `copyLog()` | Event log |

### Translations

Texts live in `i18n/{lang}.json`, shared buttons and labels in `resources/i18n/ui.{lang}.json`. The English texts are also in the code, as fallbacks. Step descriptions are keyed by a hash of their English text (`arch.logtext.*`) and are translated into Russian only; German, French and Spanish show the English ones.

### Checks

```bash
node verify.js
```

Walks the app through all the modes on a stand-in for the page and checks that every element a step points at is on the diagram and that each language has exactly the texts the app asks for. Run it after editing a scenario or a text.

## Project Structure

```
architecture-visualizer/
├── index.html              # Layout shell: arch tabs, controls, stats, viz area, dep rules, log
├── css/
│   └── style.css           # Dark theme, architecture-specific colors, responsive (900px/600px)
├── js/
│   ├── engine.js           # ARCHV namespace, state, renderers, animations, SVG arrows, helpers
│   ├── mvc.js              # 3 modes: MVC, MVP, MVVM — triad component layout
│   ├── layered.js          # 3 modes: HTTP, Console, Message — vertical layer layout
│   ├── clean.js            # 3 modes: HTTP, Console, Message — concentric ring layout
│   ├── hexagonal.js        # 3 modes: HTTP, Console, Message — ports & adapters layout
│   ├── cqrs.js             # 3 modes: HTTP, Console, Message — separated read/write paths
│   ├── eventsourcing.js    # 3 modes: HTTP, Console, Message — event store & projections
│   ├── eda.js              # 3 modes: HTTP, Choreography, Orchestration — event mesh layout
│   ├── microservices.js    # 4 modes: Sync, Async, Saga Success, Saga Failure — gateway + services
│   ├── ddd.js              # 8 modes: HTTP, Console, Message, Context Map, OHS, Saga Success, Saga Failure, Domain Events
│   └── app.js              # Architecture and mode switching, URL hash, control bindings, bootstrap
├── i18n/                   # en, ru, de, fr, es
├── verify.js               # Checks the scenarios and the translations: node verify.js
├── img.svg                 # Project preview image
└── README.md
```

### Script Load Order

`engine.js` comes first (it defines `ARCHV`), `app.js` last (it starts everything). The architecture files between them do not depend on each other.

## Styling

### CSS Custom Properties

The project uses its own `--archv-*` CSS variable namespace (separate from the site's `--color-*` variables):

| Variable | Value | Purpose |
|----------|-------|---------|
| `--archv-bg` | `#141922` | Main background |
| `--archv-card-bg` | `#1a2030` | Card/panel background |
| `--archv-border` | `#2a3444` | Borders and dividers |
| `--archv-text` | `#e0e4ea` | Primary text |
| `--archv-text-light` | `#8892a4` | Secondary/muted text |
| `--archv-accent` | Dynamic | Set per architecture via `setAccentColors()` |
| `--archv-accent-bg` | Dynamic | Dark tinted background matching accent |
| `--archv-accent-light` | Dynamic | Light border matching accent |
| `--archv-radius` | `8px` | Border radius |
| `--archv-transition` | `0.25s ease` | Default transition |

### Responsive Breakpoints

- **≥ 1024px** — full layout, the diagram takes the width of its column
- **< 1024px** — the diagram keeps a width of 900px, scrolls sideways and follows the active step together with its label
- **< 900px** — architecture tabs in three columns, controls wrap
- **< 600px** — smaller title, trade-offs in one column, log entries on two lines

## Tech Stack

- **HTML5** — semantic markup with ARIA attributes (`role="tablist"`, `aria-selected`, `aria-expanded`, `aria-label`)
- **CSS3** — custom properties, grid layout, flexbox, CSS animations, dark theme
- **Vanilla JavaScript** — an IIFE per file, scenarios as data, async/await animations, SVG for arrow paths
- **No dependencies** — zero npm packages, zero CDN libraries

## Running Locally

```bash
# Any local HTTP server (required for fetch-based header loading)
python3 -m http.server 8000

# Then open
# http://localhost:8000/projects/architecture-visualizer/
```

## Author

**Dykyi Roman** — Software Engineer

- Website: [dykyi-roman.github.io](https://dykyi-roman.github.io/)
- GitHub: [dykyi-roman](https://github.com/dykyi-roman)
