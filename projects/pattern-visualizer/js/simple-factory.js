/* ===== Simple Factory Pattern ===== */

PV.patterns['simple-factory'] = {};

PV.patterns['simple-factory'].modes = [
    { id: 'transport', label: 'Transport', desc: 'A TransportFactory creates delivery vehicles based on a type parameter. The client requests a Transport object without knowing whether it gets a Truck, Ship, or Plane. The factory encapsulates all instantiation logic behind a single create() method.' }
];

PV.patterns['simple-factory'].depRules = [
    { name: 'Factory', role: 'Creates objects without exposing creation logic to the client' },
    { name: 'Product (Interface)', role: 'Common interface for all objects the factory can create' },
    { name: 'Concrete Products', role: 'Specific implementations returned by the factory' },
    { name: 'Client', role: 'Uses the factory to get objects, unaware of concrete classes' }
];

PV.patterns['simple-factory'].details = {
    transport: {
        principles: [
            'Encapsulate object creation: the client never uses the new keyword for concrete products',
            'Program to an interface (Transport), not an implementation (Truck, Ship, Plane)',
            'Single Responsibility: factory owns all instantiation logic in one place',
            'Changes stay in one place: a new transport type is a new class plus one line in the factory',
            'Loose coupling: client depends on the abstraction, not on concrete classes'
        ],
        concepts: [
            { term: 'Simple Factory', definition: 'A class with a single creation method that returns different types of objects based on a parameter. Not a GoF pattern per se, but a widely used idiom that simplifies object creation.' },
            { term: 'Product Interface', definition: 'The common type (Transport) that all concrete products implement. The client codes against this interface, enabling polymorphism.' },
            { term: 'Parameterized Creation', definition: 'The factory method accepts a type string or enum and uses conditional logic (switch/if) to decide which concrete class to instantiate.' },
            { term: 'Concrete Product', definition: 'A specific implementation (Truck, Ship, Plane) of the product interface. The factory is the only place that references these classes directly.' }
        ],
        tradeoffs: {
            pros: [
                'Centralizes creation logic — one place to add or change product types',
                'Client code stays clean and decoupled from concrete classes',
                'Easy to understand — simpler than Factory Method or Abstract Factory',
                'Reduces duplication of instantiation code across the codebase'
            ],
            cons: [
                'Violates Open/Closed Principle — adding new types requires modifying the factory method',
                'Factory can grow into a large switch/if block as product types increase',
                'Single point of failure — all creation funnels through one class',
                'Not as flexible as Factory Method pattern for extensibility via inheritance'
            ],
            whenToUse: 'Best when you have a small, stable set of product types, the creation logic is straightforward, and you want to hide instantiation details from the client without the overhead of a full Factory Method or Abstract Factory hierarchy.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('simple-factory', 'transport', {
    request: 'Create transport via Simple Factory',

    view: function(v) {
        return v.row([
            v.col([
                v.cls('sf-client', 'Client', { methods: ['orderDelivery(type)'], tip: ['client', 'Asks the factory for a product and uses it only through the Transport interface'] }),
                v.obj('sf-obj-truck', '\uD83D\uDE9B :Truck', { tip: ['obj-truck', 'Runtime instance of Truck created by factory'] })
            ], { gap: 110 }),
            v.col([
                v.cls('sf-product', 'Transport', { stereotype: 'interface', methods: [{ text: 'deliver()', abstract: true }], tip: ['transport', 'Common interface for all transport types returned by the factory'] }),
                v.row([
                    v.cls('sf-truck', 'Truck', { methods: ['deliver()'], tip: ['truck', 'Concrete product: delivers cargo by road'] }),
                    v.cls('sf-ship', 'Ship', { methods: ['deliver()'], tip: ['ship', 'Concrete product: delivers cargo by sea'] }),
                    v.cls('sf-plane', 'Plane', { methods: ['deliver()'], tip: ['plane', 'Concrete product: delivers cargo by air'] })
                ]),
                v.cls('sf-factory', 'TransportFactory', { methods: [{ text: 'create(type): Transport', isStatic: true }], tip: ['factory', 'Factory class that encapsulates object creation logic based on a type parameter'] })
            ], { gap: 60 })
        ], { gap: 140 });
    },
    relations: [
        ['sf-truck', 'sf-product', 'implement'],
        ['sf-ship', 'sf-product', 'implement'],
        ['sf-plane', 'sf-product', 'implement'],
        ['sf-factory', 'sf-truck', 'depend'],
        ['sf-factory', 'sf-ship', 'depend'],
        ['sf-factory', 'sf-plane', 'depend'],
        ['sf-client', 'sf-product', 'depend']
    ],
    steps: [
        { elementId: 'sf-factory', label: 'create("truck")',
              description: 'Client asks the factory for a transport of type "truck"', logType: 'REQUEST', arrowFromId: 'sf-client' },
        { elementId: 'sf-factory', label: 'match (type)',
              description: 'The factory chooses the class by the type — this condition lives only here', logType: 'FLOW' },
        { elementId: 'sf-truck', label: 'new Truck()',
              description: 'The factory creates the concrete product', logType: 'CREATE', spawnId: 'sf-obj-truck' },
        { elementId: 'sf-client', label: 'return Transport',
              description: 'The client receives a Transport and does not know it is a Truck', logType: 'RESPONSE', arrowFromId: 'sf-factory' },
        { elementId: 'sf-obj-truck', label: 'deliver()',
              description: 'The client works with the product through the interface', logType: 'REQUEST', arrowFromId: 'sf-client' },
        { elementId: 'sf-client', label: '"Delivering by road in a truck"',
              description: 'The Truck does the work; for "ship" the client code would be the same', logType: 'RESPONSE', arrowFromId: 'sf-obj-truck' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['simple-factory'].codeExamples = {
    transport: {
        php: `<?php
declare(strict_types=1);

enum TransportType: string
{
    case Truck = 'truck';
    case Ship  = 'ship';
    case Plane = 'plane';
}

interface Transport
{
    public function deliver(): string;
}

readonly class Truck implements Transport
{
    public function deliver(): string
    {
        return 'Delivering by road in a truck';
    }
}

readonly class Ship implements Transport
{
    public function deliver(): string
    {
        return 'Delivering by sea in a ship';
    }
}

readonly class Plane implements Transport
{
    public function deliver(): string
    {
        return 'Delivering by air in a plane';
    }
}

class TransportFactory
{
    public static function create(TransportType $type): Transport
    {
        return match ($type) {
            TransportType::Truck => new Truck(),
            TransportType::Ship  => new Ship(),
            TransportType::Plane => new Plane(),
        };
    }
}

// Client
$transport = TransportFactory::create(TransportType::Truck);
echo $transport->deliver();`,

        go: `package main

import "fmt"

type Transport interface {
	Deliver() string
}

type Truck struct{}

func (t Truck) Deliver() string { return "Delivering by road in a truck" }

type Ship struct{}

func (s Ship) Deliver() string { return "Delivering by sea in a ship" }

type Plane struct{}

func (p Plane) Deliver() string { return "Delivering by air in a plane" }

func CreateTransport(typ string) (Transport, error) {
	switch typ {
	case "truck":
		return Truck{}, nil
	case "ship":
		return Ship{}, nil
	case "plane":
		return Plane{}, nil
	default:
		return nil, fmt.Errorf("unknown type: %s", typ)
	}
}

func main() {
	t, _ := CreateTransport("truck")
	fmt.Println(t.Deliver())
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Transport(ABC):
    @abstractmethod
    def deliver(self) -> str: ...


class Truck(Transport):
    @override
    def deliver(self) -> str:
        return "Delivering by road in a truck"


class Ship(Transport):
    @override
    def deliver(self) -> str:
        return "Delivering by sea in a ship"


class Plane(Transport):
    @override
    def deliver(self) -> str:
        return "Delivering by air in a plane"


type TransportClass = type[Truck] | type[Ship] | type[Plane]


class TransportFactory:
    _registry: dict[str, TransportClass] = {
        "truck": Truck,
        "ship": Ship,
        "plane": Plane,
    }

    @staticmethod
    def create(type_name: str) -> Transport:
        cls = TransportFactory._registry.get(type_name)
        if cls is None:
            raise ValueError(f"Unknown type: {type_name}")
        return cls()


# Client
transport = TransportFactory.create("truck")
print(transport.deliver())`,

        rust: `use std::fmt;

trait Transport: fmt::Display {
    fn deliver(&self) -> &str;
}

struct Truck;
impl Transport for Truck {
    fn deliver(&self) -> &str { "Delivering by road in a truck" }
}
impl fmt::Display for Truck {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.deliver())
    }
}

struct Ship;
impl Transport for Ship {
    fn deliver(&self) -> &str { "Delivering by sea in a ship" }
}
impl fmt::Display for Ship {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.deliver())
    }
}

struct Plane;
impl Transport for Plane {
    fn deliver(&self) -> &str { "Delivering by air in a plane" }
}
impl fmt::Display for Plane {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.deliver())
    }
}

struct TransportFactory;

impl TransportFactory {
    fn create(kind: &str) -> Box<dyn Transport> {
        match kind {
            "truck" => Box::new(Truck),
            "ship"  => Box::new(Ship),
            "plane" => Box::new(Plane),
            other   => panic!("Unknown type: {other}"),
        }
    }
}

fn main() {
    let transport = TransportFactory::create("truck");
    println!("{transport}");
}`
    }
}
