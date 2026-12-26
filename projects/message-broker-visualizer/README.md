# Message Broker Visualizer

Interactive visualizer for three message brokers — **RabbitMQ**, **Apache Kafka**, and **Redis**. Built with pure HTML5, CSS3, and vanilla JavaScript — no frameworks, no dependencies.

![Preview](img.svg)

## Live Demo

[https://dykyi-roman.github.io/projects/message-broker-visualizer/](https://dykyi-roman.github.io/projects/message-broker-visualizer/)

## Features

### RabbitMQ (7 Tutorials)

| # | Mode | Pattern | Description |
|---|------|---------|-------------|
| 1 | **Direct Queue** | P → Queue → C | Producer writes to a named queue, Consumer reads from it. One to one |
| 2 | **Round-Robin** | Competing Consumers | Tasks go to the workers in turn with `prefetch_count=1`. A failed or disconnected worker's task returns to the queue and is redelivered |
| 3 | **Pub/Sub** | Fanout Exchange | Every bound queue gets a copy. A disconnected service finds its messages waiting in its queue |
| 4 | **Routing** | Direct Exchange | Only queues with an equal binding key get the message; a key nobody is bound for (`debug`) is dropped |
| 5 | **Topics** | Topic Exchange | Binding patterns: `*` (exactly one word), `#` (zero or more words). Bindings can be added and removed |
| 6 | **RPC** | Request/Reply | Request with `correlation_id` and `reply_to`, reply through the client's own queue, timeout when the server fails |
| 7 | **Confirms** | ACK/NACK | The broker acknowledges a message once it is stored, whether or not anyone has consumed it, or answers NACK if it could not store it |

### Apache Kafka (4 Modes)

| Mode | Description |
|------|-------------|
| **Partitions** | Round-Robin, Key-Based (`murmur2(key) % N`, the hash real producers use) or Manual. Leader and followers for a replication factor of 1–3 |
| **Consumer Groups** | One reader per partition in a group, a committed offset per group (the pointers under the partitions), lag, rebalance on demand and when a consumer joins or leaves |
| **Retention & Replay** | Reading deletes nothing, retention does. A group can seek back; offsets already deleted fall back to `auto.offset.reset=earliest` |
| **Exactly-Once** | One send in five meets a network fault: at-most-once loses the record, at-least-once stores it twice, the idempotent producer's retry is recognised by its sequence number |

### Redis (4 Modes)

| Mode | Description |
|------|-------------|
| **Pub/Sub** | Fire-and-forget: a message goes to whoever listens at that moment. `PUBLISH` returns the number of receivers |
| **Pattern Sub** | PSUBSCRIBE with glob patterns: `*`, `?`, `[abc]`, `[a-z]`, `[^a]`, `\` escape. Each subscriber switches between SUBSCRIBE and PSUBSCRIBE |
| **Streams** | Consumer groups with a pending entries list per consumer: an entry stays highlighted until every group has XACKed it. `XGROUP SETID 0` reads the stream again |
| **Event Sourcing** | Orders go created → paid → shipped / cancelled, and an impossible command never reaches the log. Rebuild replays the log and restores an event the processor failed on |

### Common Controls

- **Burst** — five messages from every producer, one after another
- **Simulate Error** — the next message fails, in the way the current mode teaches; press again to cancel
- **Pause / Resume** — consumers stop, producers keep publishing; messages wait in the queues
- **Reset** — start the current mode from scratch
- **Publisher Confirms toggle** — ACK/NACK feedback in any RabbitMQ mode (always on in tutorial 7)

### Visualization Engine

- Animated message dots flying along cubic Bezier curves between producers, broker, and consumers
- SVG pipe paths drawn along flight trajectories with flow animation
- Queue dot accumulation — messages visually stack inside queue nodes
- Inside-queue traversal animation showing message passing through the queue
- Labels of the dots in flight never cover one another: dots that fly together with the same text share one label with a count (`#7 ×3`), a label that meets another one moves out of its way, and one with no room left waits for it
- Real-time throughput chart (canvas-based, last 24 seconds)
- Color-coded event log with millisecond timestamps (SEND, ROUTE, QUEUE, RECV, ACK, REPLY, CONFIRM, DRAIN, SEEK, PMATCH, ERROR), last 300 entries
- Live stats bar: Sent, Delivered, In Queue (Lag for Kafka), msg/sec
- Broker-specific color themes (RabbitMQ orange, Kafka blue, Redis red)

## Project Structure

```
message-broker-visualizer/
├── index.html          # Main page with all UI markup
├── css/
│   └── style.css       # All visualizer styles, dark theme, broker accents, responsive
├── i18n/               # en, ru, fr, de, es — one set of keys
├── js/
│   ├── engine.js       # Session, pause, stats, event log, cards, animation, matching
│   ├── rabbitmq.js     # Queue and Consumer model, tutorials 1-7
│   ├── kafka.js        # Topic and ConsumerGroup model, four modes
│   ├── redis.js        # PubSub, Stream and StreamGroup models, four modes
│   └── app.js          # Broker and mode switching, global controls
├── verify.js           # node verify.js — translations, pattern matching, murmur2
├── img.svg             # Project preview image
└── tasks/
    └── message-broker-visualizer-full-tasks.md  # Full specification
```

## Tech Stack

- **HTML5** — semantic markup with ARIA attributes for accessibility
- **CSS3** — custom properties (`--mbv-*`), grid layout, flexbox, CSS animations
- **Vanilla JavaScript** — IIFE modules, global `MBV` namespace, `requestAnimationFrame` for animations, Canvas API for throughput chart, SVG for pipe paths
- **No dependencies** — zero npm packages, zero CDN libraries

## Architecture

Global namespace object `MBV` on `window`. Each broker file registers `MBV.{broker}.modes` (mode ids, also used in the address: `#kafka/retention`) and an `MBV.{broker}[mode]` object with `init()`, which builds the mode's state and layout from scratch. Names, descriptions and details come from `i18n/` by mode id.

The rules of a broker live in small model classes, the modes only wire them to cards. Everything asynchronous goes through the session-bound helpers of `engine.js` (`MBV.sleep`, `MBV.later`, `MBV.animateDot`, …): switching a mode or pressing Reset opens a new session, and a flow of the old one never resumes.

## Running Locally

```bash
# Any local HTTP server (required for fetch-based header loading)
python -m http.server 8000

# Then open
# http://localhost:8000/projects/message-broker-visualizer/
```

## Responsive Design

- **> 900px** — full 3-column grid (producers | broker | consumers)
- **< 900px** — single column, cards side by side, connection ports hidden
- **< 600px** — compact broker tabs, wrapped stats bar

## Author

**Dykyi Roman** — Software Engineer

- Website: [dykyi-roman.github.io](https://dykyi-roman.github.io/)
- GitHub: [dykyi-roman](https://github.com/dykyi-roman)
