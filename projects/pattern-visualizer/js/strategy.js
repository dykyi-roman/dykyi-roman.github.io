/* ===== Strategy Pattern ===== */

PV.patterns['strategy'] = {};

PV.patterns['strategy'].modes = [
    { id: 'navigation', label: 'Navigation', desc: 'A Navigator (context) holds a reference to a RouteStrategy and delegates route calculation to it. The client can swap strategies at runtime — DrivingStrategy, WalkingStrategy, or TransitStrategy — without changing the Navigator code.' }
];

PV.patterns['strategy'].depRules = [
    { name: 'Navigator (Context)', role: 'Maintains reference to current strategy and delegates route building' },
    { name: 'RouteStrategy (interface)', role: 'Declares buildRoute(origin, destination) contract' },
    { name: 'DrivingStrategy', role: 'Calculates the fastest driving route' },
    { name: 'WalkingStrategy', role: 'Calculates pedestrian walking route' },
    { name: 'TransitStrategy', role: 'Calculates public transit route with transfers' },
    { name: 'Client', role: 'Configures Navigator with a chosen strategy' }
];

PV.patterns['strategy'].details = {
    navigation: {
        principles: [
            'Encapsulate algorithms: each strategy encapsulates a specific route calculation algorithm',
            'Open/Closed Principle: new strategies can be added without modifying the context',
            'Composition over inheritance: the context delegates to a strategy object rather than using subclasses',
            'Context delegation: the Navigator delegates route building to the current strategy',
            'Runtime flexibility: strategies can be swapped at runtime to change behavior dynamically'
        ],
        concepts: [
            { term: 'Context', definition: 'The Navigator class that maintains a reference to a strategy and delegates algorithm execution to it.' },
            { term: 'Strategy', definition: 'The RouteStrategy interface declaring the buildRoute() method. All concrete strategies implement this interface.' },
            { term: 'Concrete Strategy', definition: 'A specific algorithm implementation (DrivingStrategy, WalkingStrategy, TransitStrategy) that can be swapped at runtime.' },
            { term: 'Client', definition: 'Configures the context with a specific strategy and can change it at any time.' }
        ],
        tradeoffs: {
            pros: [
                'Eliminates conditional statements for algorithm selection',
                'Algorithms can be swapped at runtime without modifying context code',
                'Each strategy is independently testable and maintainable',
                'New strategies can be added without touching existing code'
            ],
            cons: [
                'Clients must be aware of different strategies to select the appropriate one',
                'Increases the number of classes in the system',
                'Communication overhead between context and strategy for shared data',
                'Overkill for a small, fixed set of algorithms that rarely change'
            ],
            whenToUse: 'Use when you have multiple algorithms for a specific task and want to switch between them at runtime, when you have conditional logic selecting different behaviors, or when you want to isolate algorithm implementation details from the code that uses them.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('strategy', 'navigation', {
    request: 'Navigate route via Strategy pattern',

    view: function(v) {
        var build = ['buildRoute(from, to): Route'];
        return v.row([
            v.cls('sy-client', 'Client', { methods: ['planTrip()'], tip: ['client', 'Client configures the Navigator with a chosen strategy'] }),
            v.cls('sy-context', 'Navigator', {
                fields: [{ text: 'strategy =', live: 'sy-val-strategy', value: 'null' }],
                methods: ['setStrategy(strategy)', 'buildRoute(from, to): Route'],
                tip: ['context', 'Navigator holds a strategy reference and delegates route building to it']
            }),
            v.cls('sy-strategy', 'RouteStrategy', { stereotype: 'interface', methods: [{ text: build[0], abstract: true }], tip: ['strategy', 'RouteStrategy interface — all concrete strategies must implement buildRoute()'] })
        ], { gap: 100, style: 'align-items:center;margin-top:20px' }) +
        v.row([
            v.col([
                v.cls('sy-driving', 'DrivingStrategy', { methods: build, tip: ['driving', 'DrivingStrategy calculates the fastest driving route'] }),
                v.obj('sy-obj-driving', ':DrivingStrategy', { tip: ['obj-driving', 'Runtime instance of DrivingStrategy with computed route'] })
            ]),
            v.col([
                v.cls('sy-walking', 'WalkingStrategy', { methods: build, tip: ['walking', 'WalkingStrategy calculates pedestrian-friendly walking route'] }),
                v.obj('sy-obj-walking', ':WalkingStrategy', { tip: ['obj-walking', 'Runtime instance of WalkingStrategy with computed route'] })
            ]),
            v.cls('sy-transit', 'TransitStrategy', { methods: build, tip: ['transit', 'TransitStrategy calculates public transit route with transfers'] })
        ], { gap: 44, style: 'margin-top:70px' });
    },
    relations: [
        ['sy-client', 'sy-context', 'depend'],
        ['sy-context', 'sy-strategy', 'aggregate'],
        ['sy-driving', 'sy-strategy', 'implement'],
        ['sy-walking', 'sy-strategy', 'implement'],
        ['sy-transit', 'sy-strategy', 'implement']
    ],
    steps: [
        { elementId: 'sy-context', label: 'setStrategy(new DrivingStrategy())',
              description: 'The client chooses the algorithm and hands it to the context', logType: 'CREATE', arrowFromId: 'sy-client', spawnId: 'sy-obj-driving', values: { 'sy-val-strategy': ':DrivingStrategy' } },
        { elementId: 'sy-context', label: 'buildRoute("Home", "Office")',
              description: 'The client asks Navigator, not the strategy', logType: 'REQUEST', arrowFromId: 'sy-client' },
        { elementId: 'sy-obj-driving', label: 'strategy.buildRoute("Home", "Office")',
              description: 'Navigator does not calculate anything itself: it delegates', logType: 'FLOW' },
        { elementId: 'sy-context', label: 'return 15 km, 20 min',
              description: 'The strategy returns the fastest route by car', logType: 'RESPONSE' },
        { elementId: 'sy-client', label: 'return 15 km, 20 min',
              description: 'Navigator passes the route on to the client', logType: 'RESPONSE' },
        { elementId: 'sy-context', label: 'setStrategy(new WalkingStrategy())',
              description: 'The algorithm is swapped at runtime; Navigator stays the same object', logType: 'CREATE', arrowFromId: 'sy-client', spawnId: 'sy-obj-walking', values: { 'sy-val-strategy': ':WalkingStrategy' } },
        { elementId: 'sy-context', label: 'buildRoute("Home", "Office")',
              description: 'Exactly the same call as before', logType: 'REQUEST', arrowFromId: 'sy-client' },
        { elementId: 'sy-obj-walking', label: 'strategy.buildRoute("Home", "Office")',
              description: 'Now it reaches the other object', logType: 'FLOW' },
        { elementId: 'sy-context', label: 'return 12 km, 150 min',
              description: 'The path is shorter and far slower: another algorithm, another answer', logType: 'RESPONSE' },
        { elementId: 'sy-client', label: 'return 12 km, 150 min',
              description: 'TransitStrategy could be plugged in the same way, with no change to Navigator', logType: 'RESPONSE' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['strategy'].codeExamples = {
    navigation: {
        php: `<?php
declare(strict_types=1);

interface RouteStrategy
{
    public function buildRoute(string $origin, string $destination): array;
}

readonly class DrivingStrategy implements RouteStrategy
{
    public function buildRoute(string $origin, string $destination): array
    {
        // Calculate fastest driving route
        return [
            'mode'     => 'driving',
            'origin'   => $origin,
            'dest'     => $destination,
            'distance' => '15km',
            'eta'      => '20min',
        ];
    }
}

readonly class WalkingStrategy implements RouteStrategy
{
    public function buildRoute(string $origin, string $destination): array
    {
        // Calculate walking route
        return [
            'mode'     => 'walking',
            'origin'   => $origin,
            'dest'     => $destination,
            'distance' => '12km',
            'eta'      => '150min',
        ];
    }
}

readonly class TransitStrategy implements RouteStrategy
{
    public function buildRoute(string $origin, string $destination): array
    {
        // Calculate public transit route
        return [
            'mode'     => 'transit',
            'origin'   => $origin,
            'dest'     => $destination,
            'distance' => '14km',
            'eta'      => '35min',
        ];
    }
}

class Navigator
{
    private RouteStrategy $strategy;

    public function setStrategy(RouteStrategy $strategy): void
    {
        $this->strategy = $strategy;
    }

    public function buildRoute(string $origin, string $destination): array
    {
        return $this->strategy->buildRoute($origin, $destination);
    }
}

// Client
$navigator = new Navigator();

$navigator->setStrategy(new DrivingStrategy());
$route = $navigator->buildRoute('Home', 'Office');
echo $route['mode'] . ': ' . $route['distance'] . ', ' . $route['eta'] . PHP_EOL;

$navigator->setStrategy(new WalkingStrategy());
$route = $navigator->buildRoute('Home', 'Office');
echo $route['mode'] . ': ' . $route['distance'] . ', ' . $route['eta'] . PHP_EOL;`,

        go: `package main

import "fmt"

type Route struct {
	Mode     string
	Origin   string
	Dest     string
	Distance string
	ETA      string
}

type RouteStrategy interface {
	BuildRoute(origin, destination string) Route
}

type DrivingStrategy struct{}

func (d *DrivingStrategy) BuildRoute(origin, destination string) Route {
	return Route{
		Mode:     "driving",
		Origin:   origin,
		Dest:     destination,
		Distance: "15km",
		ETA:      "20min",
	}
}

type WalkingStrategy struct{}

func (w *WalkingStrategy) BuildRoute(origin, destination string) Route {
	return Route{
		Mode:     "walking",
		Origin:   origin,
		Dest:     destination,
		Distance: "12km",
		ETA:      "150min",
	}
}

type TransitStrategy struct{}

func (t *TransitStrategy) BuildRoute(origin, destination string) Route {
	return Route{
		Mode:     "transit",
		Origin:   origin,
		Dest:     destination,
		Distance: "14km",
		ETA:      "35min",
	}
}

type Navigator struct {
	strategy RouteStrategy
}

func (n *Navigator) SetStrategy(s RouteStrategy) {
	n.strategy = s
}

func (n *Navigator) BuildRoute(origin, destination string) Route {
	return n.strategy.BuildRoute(origin, destination)
}

func main() {
	nav := &Navigator{}

	nav.SetStrategy(&DrivingStrategy{})
	route := nav.BuildRoute("Home", "Office")
	fmt.Printf("%s: %s, %s\\n", route.Mode, route.Distance, route.ETA)

	nav.SetStrategy(&WalkingStrategy{})
	route = nav.BuildRoute("Home", "Office")
	fmt.Printf("%s: %s, %s\\n", route.Mode, route.Distance, route.ETA)
}`,

        python: `from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import override


@dataclass(frozen=True)
class Route:
    mode: str
    origin: str
    dest: str
    distance: str
    eta: str


class RouteStrategy(ABC):
    @abstractmethod
    def build_route(self, origin: str, destination: str) -> Route: ...


class DrivingStrategy(RouteStrategy):
    @override
    def build_route(self, origin: str, destination: str) -> Route:
        return Route(
            mode="driving",
            origin=origin,
            dest=destination,
            distance="15km",
            eta="20min",
        )


class WalkingStrategy(RouteStrategy):
    @override
    def build_route(self, origin: str, destination: str) -> Route:
        return Route(
            mode="walking",
            origin=origin,
            dest=destination,
            distance="12km",
            eta="150min",
        )


class TransitStrategy(RouteStrategy):
    @override
    def build_route(self, origin: str, destination: str) -> Route:
        return Route(
            mode="transit",
            origin=origin,
            dest=destination,
            distance="14km",
            eta="35min",
        )


class Navigator:
    def __init__(self) -> None:
        self._strategy: RouteStrategy | None = None

    def set_strategy(self, strategy: RouteStrategy) -> None:
        self._strategy = strategy

    def build_route(self, origin: str, destination: str) -> Route:
        if self._strategy is None:
            raise RuntimeError("Strategy not set")
        return self._strategy.build_route(origin, destination)


# Client
navigator = Navigator()

navigator.set_strategy(DrivingStrategy())
route = navigator.build_route("Home", "Office")
print(f"{route.mode}: {route.distance}, {route.eta}")

navigator.set_strategy(WalkingStrategy())
route = navigator.build_route("Home", "Office")
print(f"{route.mode}: {route.distance}, {route.eta}")`,

        rust: `trait RouteStrategy {
    fn build_route(&self, origin: &str, destination: &str) -> Route;
}

struct Route {
    mode: String,
    origin: String,
    dest: String,
    distance: String,
    eta: String,
}

struct DrivingStrategy;

impl RouteStrategy for DrivingStrategy {
    fn build_route(&self, origin: &str, destination: &str) -> Route {
        Route {
            mode: "driving".into(),
            origin: origin.into(),
            dest: destination.into(),
            distance: "15km".into(),
            eta: "20min".into(),
        }
    }
}

struct WalkingStrategy;

impl RouteStrategy for WalkingStrategy {
    fn build_route(&self, origin: &str, destination: &str) -> Route {
        Route {
            mode: "walking".into(),
            origin: origin.into(),
            dest: destination.into(),
            distance: "12km".into(),
            eta: "150min".into(),
        }
    }
}

struct TransitStrategy;

impl RouteStrategy for TransitStrategy {
    fn build_route(&self, origin: &str, destination: &str) -> Route {
        Route {
            mode: "transit".into(),
            origin: origin.into(),
            dest: destination.into(),
            distance: "14km".into(),
            eta: "35min".into(),
        }
    }
}

struct Navigator {
    strategy: Option<Box<dyn RouteStrategy>>,
}

impl Navigator {
    fn new() -> Self {
        Self { strategy: None }
    }

    fn set_strategy(&mut self, strategy: Box<dyn RouteStrategy>) {
        self.strategy = Some(strategy);
    }

    fn build_route(&self, origin: &str, destination: &str) -> Route {
        self.strategy
            .as_ref()
            .expect("Strategy not set")
            .build_route(origin, destination)
    }
}

fn main() {
    let mut nav = Navigator::new();

    nav.set_strategy(Box::new(DrivingStrategy));
    let route = nav.build_route("Home", "Office");
    println!("{}: {}, {}", route.mode, route.distance, route.eta);

    nav.set_strategy(Box::new(WalkingStrategy));
    let route = nav.build_route("Home", "Office");
    println!("{}: {}, {}", route.mode, route.distance, route.eta);
}`
    }
};
