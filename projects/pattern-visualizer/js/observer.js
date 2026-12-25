/* ===== Observer Pattern ===== */

PV.patterns['observer'] = {};

PV.patterns['observer'].modes = [
    { id: 'events', label: 'Events', desc: 'An EventManager (subject) maintains a list of observers and notifies them automatically when an event occurs. EmailListener, LoggingListener, and SlackListener all implement the Observer interface and react independently to the same event.' }
];

PV.patterns['observer'].depRules = [
    { name: 'EventManager (Subject)', role: 'Manages subscriber list and broadcasts events to all registered observers' },
    { name: 'Observer (interface)', role: 'Defines the update(event, data) contract for receiving notifications' },
    { name: 'EmailListener', role: 'Sends email notifications when events occur' },
    { name: 'LoggingListener', role: 'Logs event details to a file for auditing' },
    { name: 'SlackListener', role: 'Posts event notifications to a Slack channel' }
];

PV.patterns['observer'].details = {
    events: {
        principles: [
            'Loose coupling: the subject knows only that observers implement an interface, not their concrete types',
            'Open/Closed Principle: new observers can be added without modifying the subject',
            'One-to-many dependency: one event triggers updates in many observers simultaneously',
            'Event-driven design: components react to events rather than polling for changes',
            'Single Responsibility: each observer handles its own reaction logic independently'
        ],
        concepts: [
            { term: 'Subject', definition: 'The object being observed (EventManager). It maintains a subscriber list and provides subscribe/unsubscribe/notify methods.' },
            { term: 'Observer', definition: 'An interface declaring the update(event, data) method. All concrete observers implement this interface to receive notifications.' },
            { term: 'Event', definition: 'A named occurrence (e.g., \'order.placed\') that triggers notification. Observers subscribe to specific event types.' },
            { term: 'Push vs Pull', definition: 'In push model, the subject sends data with the notification. In pull model, observers query the subject for data after being notified.' }
        ],
        tradeoffs: {
            pros: [
                'Decouples event producers from consumers — they evolve independently',
                'Easy to add new observers without touching existing code',
                'Supports broadcast communication — one event reaches many listeners',
                'Enables reactive architectures and event-driven systems'
            ],
            cons: [
                'Observers are notified in undefined order — can cause subtle bugs',
                'Memory leaks if observers are not properly unsubscribed',
                'Cascade updates can lead to performance issues with many observers',
                'Debugging is harder — tracing event flow through multiple observers is complex'
            ],
            whenToUse: 'Use when changes to one object require updating others, and you don\'t know how many objects need to change. Common in event systems, UI frameworks, message brokers, and pub/sub architectures.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('observer', 'events', {
    request: 'Broadcast event via Observer pattern',

    view: function(v) {
        return v.row([
            v.cls('ob-client', 'Client', { methods: ['placeOrder()'], tip: ['client', 'Subscribes the listeners and reports events; it does not know how they react'] }),
            v.cls('ob-subject', 'EventManager', {
                fields: [{ text: 'subscribers: Map =', live: 'ob-val-subs', value: '{ }' }],
                methods: ['subscribe(event, observer)', 'unsubscribe(event, observer)', 'notify(event, data)'],
                tip: ['subject', 'EventManager maintains a map of event names to observer lists and broadcasts notifications']
            }),
            v.cls('ob-observer', 'Observer', { stereotype: 'interface', methods: [{ text: 'update(event, data)', abstract: true }], tip: ['observer', 'Observer interface — all concrete observers must implement update(event, data)'] })
        ], { gap: 110, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('ob-email', 'EmailListener', { fields: ['adminEmail: string'], methods: ['update(event, data)'], tip: ['email', 'EmailListener sends confirmation emails when events occur'] }),
                v.obj('ob-obj-email', ':EmailListener', { tip: ['obj-email', 'Runtime instance of EmailListener processing the event'] })
            ]),
            v.col([
                v.cls('ob-logging', 'LoggingListener', { fields: ['logFile: string'], methods: ['update(event, data)'], tip: ['logging', 'LoggingListener writes event details to a log file'] }),
                v.obj('ob-obj-logging', ':LoggingListener', { tip: ['obj-logging', 'Runtime instance of LoggingListener writing to log'] })
            ]),
            v.col([
                v.cls('ob-slack', 'SlackListener', { fields: ['channel: string'], methods: ['update(event, data)'], tip: ['slack', 'SlackListener posts event notifications to a Slack channel'] }),
                v.obj('ob-obj-slack', ':SlackListener', { tip: ['obj-slack', 'Runtime instance of SlackListener posting to Slack'] })
            ])
        ], { gap: 90, style: 'margin-top:60px' });
    },
    relations: [
        ['ob-client', 'ob-subject', 'depend'],
        ['ob-subject', 'ob-observer', 'aggregate'],
        ['ob-email', 'ob-observer', 'implement'],
        ['ob-logging', 'ob-observer', 'implement'],
        ['ob-slack', 'ob-observer', 'implement']
    ],
    steps: [
        { elementId: 'ob-subject', label: 'subscribe("order.placed", new EmailListener())',
              description: 'A listener is created and subscribed to one named event', logType: 'CREATE', arrowFromId: 'ob-client', spawnId: 'ob-obj-email', values: { 'ob-val-subs': '1' } },
        { elementId: 'ob-subject', label: 'subscribe("order.placed", new LoggingListener())',
              description: 'The second subscriber: EventManager sees only another Observer', logType: 'CREATE', arrowFromId: 'ob-client', spawnId: 'ob-obj-logging', values: { 'ob-val-subs': '2' } },
        { elementId: 'ob-subject', label: 'subscribe("order.placed", new SlackListener())',
              description: 'The third one; the list can change at any moment while the program runs', logType: 'CREATE', arrowFromId: 'ob-client', spawnId: 'ob-obj-slack', values: { 'ob-val-subs': '3' } },
        { elementId: 'ob-subject', label: 'notify("order.placed", data)',
              description: 'An order is placed, and the client reports it once', logType: 'REQUEST', arrowFromId: 'ob-client' },
        { elementId: 'ob-obj-email', label: 'update("order.placed", data)',
              description: 'EventManager walks the subscribers; the first one sends an email', logType: 'FLOW', arrowFromId: 'ob-subject' },
        { elementId: 'ob-obj-logging', label: 'update("order.placed", data)',
              description: 'The second one writes a line to the log', logType: 'FLOW', arrowFromId: 'ob-subject' },
        { elementId: 'ob-obj-slack', label: 'update("order.placed", data)',
              description: 'The third one posts to Slack: one event, three independent reactions', logType: 'FLOW', arrowFromId: 'ob-subject' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['observer'].codeExamples = {
    events: {
        php: `<?php
declare(strict_types=1);

interface Observer
{
    public function update(string $event, array $data): void;
}

final class EventManager
{
    /** @var array<string, Observer[]> */
    private array $subscribers = [];

    public function subscribe(string $event, Observer $observer): void
    {
        $this->subscribers[$event][] = $observer;
    }

    public function unsubscribe(string $event, Observer $observer): void
    {
        if (!isset($this->subscribers[$event])) {
            return;
        }

        $this->subscribers[$event] = array_filter(
            $this->subscribers[$event],
            static fn(Observer $o): bool => $o !== $observer,
        );
    }

    public function notify(string $event, array $data = []): void
    {
        foreach ($this->subscribers[$event] ?? [] as $observer) {
            $observer->update($event, $data);
        }
    }
}

readonly class EmailListener implements Observer
{
    public function __construct(
        private string $adminEmail,
    ) {}

    public function update(string $event, array $data): void
    {
        echo sprintf(
            "Email to %s: [%s] Order #%s\\n",
            $this->adminEmail,
            $event,
            $data['orderId'] ?? 'unknown',
        );
    }
}

readonly class LoggingListener implements Observer
{
    public function __construct(
        private string $logFile,
    ) {}

    public function update(string $event, array $data): void
    {
        $line = date('c') . " [{$event}] " . json_encode($data) . PHP_EOL;
        file_put_contents($this->logFile, $line, FILE_APPEND);
    }
}

readonly class SlackListener implements Observer
{
    public function __construct(
        private string $channel,
    ) {}

    public function update(string $event, array $data): void
    {
        echo sprintf(
            "Slack #%s: [%s] Order #%s placed\\n",
            $this->channel,
            $event,
            $data['orderId'] ?? 'unknown',
        );
    }
}

// Client
$manager = new EventManager();

$manager->subscribe('order.placed', new EmailListener('admin@shop.com'));
$manager->subscribe('order.placed', new LoggingListener('/var/log/orders.log'));
$manager->subscribe('order.placed', new SlackListener('orders'));

$manager->notify('order.placed', ['orderId' => 'ORD-1042', 'total' => 259.90]);`,

        go: `package main

import "fmt"

type Observer interface {
	Update(event string, data map[string]any)
}

type EventManager struct {
	subscribers map[string][]Observer
}

func NewEventManager() *EventManager {
	return &EventManager{subscribers: make(map[string][]Observer)}
}

func (em *EventManager) Subscribe(event string, o Observer) {
	em.subscribers[event] = append(em.subscribers[event], o)
}

func (em *EventManager) Unsubscribe(event string, o Observer) {
	subs := em.subscribers[event]
	for i, sub := range subs {
		if sub == o {
			em.subscribers[event] = append(subs[:i], subs[i+1:]...)
			return
		}
	}
}

func (em *EventManager) Notify(event string, data map[string]any) {
	for _, o := range em.subscribers[event] {
		o.Update(event, data)
	}
}

type EmailListener struct {
	AdminEmail string
}

func (e *EmailListener) Update(event string, data map[string]any) {
	fmt.Printf("Email to %s: [%s] Order #%v\\n", e.AdminEmail, event, data["orderId"])
}

type LoggingListener struct {
	LogFile string
}

func (l *LoggingListener) Update(event string, data map[string]any) {
	fmt.Printf("Log %s: [%s] %v\\n", l.LogFile, event, data)
}

type SlackListener struct {
	Channel string
}

func (s *SlackListener) Update(event string, data map[string]any) {
	fmt.Printf("Slack #%s: [%s] Order #%v placed\\n", s.Channel, event, data["orderId"])
}

func main() {
	manager := NewEventManager()

	manager.Subscribe("order.placed", &EmailListener{AdminEmail: "admin@shop.com"})
	manager.Subscribe("order.placed", &LoggingListener{LogFile: "/var/log/orders.log"})
	manager.Subscribe("order.placed", &SlackListener{Channel: "orders"})

	manager.Notify("order.placed", map[string]any{
		"orderId": "ORD-1042",
		"total":   259.90,
	})
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Observer(ABC):
    @abstractmethod
    def update(self, event: str, data: dict) -> None: ...


class EventManager:
    def __init__(self) -> None:
        self._subscribers: dict[str, list[Observer]] = {}

    def subscribe(self, event: str, observer: Observer) -> None:
        self._subscribers.setdefault(event, []).append(observer)

    def unsubscribe(self, event: str, observer: Observer) -> None:
        if event in self._subscribers:
            self._subscribers[event] = [
                o for o in self._subscribers[event] if o is not observer
            ]

    def notify(self, event: str, data: dict | None = None) -> None:
        for observer in self._subscribers.get(event, []):
            observer.update(event, data or {})


class EmailListener(Observer):
    def __init__(self, admin_email: str) -> None:
        self._admin_email = admin_email

    @override
    def update(self, event: str, data: dict) -> None:
        order_id = data.get("orderId", "unknown")
        print(f"Email to {self._admin_email}: [{event}] Order #{order_id}")


class LoggingListener(Observer):
    def __init__(self, log_file: str) -> None:
        self._log_file = log_file

    @override
    def update(self, event: str, data: dict) -> None:
        print(f"Log {self._log_file}: [{event}] {data}")


class SlackListener(Observer):
    def __init__(self, channel: str) -> None:
        self._channel = channel

    @override
    def update(self, event: str, data: dict) -> None:
        order_id = data.get("orderId", "unknown")
        print(f"Slack #{self._channel}: [{event}] Order #{order_id} placed")


# Client
manager = EventManager()

manager.subscribe("order.placed", EmailListener("admin@shop.com"))
manager.subscribe("order.placed", LoggingListener("/var/log/orders.log"))
manager.subscribe("order.placed", SlackListener("orders"))

manager.notify("order.placed", {"orderId": "ORD-1042", "total": 259.90})`,

        rust: `use std::collections::HashMap;

trait Observer {
    fn update(&self, event: &str, data: &HashMap<String, String>);
}

struct EventManager {
    subscribers: HashMap<String, Vec<Box<dyn Observer>>>,
}

impl EventManager {
    fn new() -> Self {
        Self {
            subscribers: HashMap::new(),
        }
    }

    fn subscribe(&mut self, event: &str, observer: Box<dyn Observer>) {
        self.subscribers
            .entry(event.to_string())
            .or_default()
            .push(observer);
    }

    fn notify(&self, event: &str, data: &HashMap<String, String>) {
        if let Some(observers) = self.subscribers.get(event) {
            for observer in observers {
                observer.update(event, data);
            }
        }
    }
}

struct EmailListener {
    admin_email: String,
}

impl EmailListener {
    fn new(admin_email: &str) -> Self {
        Self {
            admin_email: admin_email.to_string(),
        }
    }
}

impl Observer for EmailListener {
    fn update(&self, event: &str, data: &HashMap<String, String>) {
        let order_id = data.get("orderId").map_or("unknown", |v| v.as_str());
        println!(
            "Email to {}: [{}] Order #{}",
            self.admin_email, event, order_id
        );
    }
}

struct LoggingListener {
    log_file: String,
}

impl LoggingListener {
    fn new(log_file: &str) -> Self {
        Self {
            log_file: log_file.to_string(),
        }
    }
}

impl Observer for LoggingListener {
    fn update(&self, event: &str, data: &HashMap<String, String>) {
        println!("Log {}: [{}] {:?}", self.log_file, event, data);
    }
}

struct SlackListener {
    channel: String,
}

impl SlackListener {
    fn new(channel: &str) -> Self {
        Self {
            channel: channel.to_string(),
        }
    }
}

impl Observer for SlackListener {
    fn update(&self, event: &str, data: &HashMap<String, String>) {
        let order_id = data.get("orderId").map_or("unknown", |v| v.as_str());
        println!(
            "Slack #{}: [{}] Order #{} placed",
            self.channel, event, order_id
        );
    }
}

fn main() {
    let mut manager = EventManager::new();

    manager.subscribe("order.placed", Box::new(EmailListener::new("admin@shop.com")));
    manager.subscribe("order.placed", Box::new(LoggingListener::new("/var/log/orders.log")));
    manager.subscribe("order.placed", Box::new(SlackListener::new("orders")));

    let mut data = HashMap::new();
    data.insert("orderId".to_string(), "ORD-1042".to_string());
    data.insert("total".to_string(), "259.90".to_string());

    manager.notify("order.placed", &data);
}`
    }
};
