/* ===== Factory Method Pattern ===== */

PV.patterns['factory-method'] = {};

PV.patterns['factory-method'].modes = [
    { id: 'logistics', label: 'Logistics', desc: 'Logistics app where each transport type has its own creator subclass implementing createTransport(). The parent Logistics class defines planDelivery() which calls the abstract createTransport() — each subclass decides which Transport to instantiate.' }
];

PV.patterns['factory-method'].depRules = [
    { name: 'Creator (Abstract)', role: 'Declares the factory method returning a Product; may provide default implementation' },
    { name: 'Concrete Creator', role: 'Overrides factory method to return specific Product type' },
    { name: 'Product (Interface)', role: 'Common interface for all objects the factory method creates' },
    { name: 'Concrete Product', role: 'Implements the Product interface' }
];

PV.patterns['factory-method'].details = {
    logistics: {
        principles: [
            'The Creator class declares a factory method that subclasses override to produce different Products',
            'Client code works with the abstract Creator and Product types — never depends on concrete classes',
            'Open/Closed Principle: new transport types are added by creating new creator subclasses without modifying existing code',
            'Single Responsibility: each Concrete Creator is responsible for exactly one product type',
            'planDelivery() in the Creator relies on the factory method — the Template Method pattern cooperates with Factory Method'
        ],
        concepts: [
            { term: 'Factory Method', definition: 'An abstract method declared in the Creator that returns a Product. Each Concrete Creator provides its own implementation.' },
            { term: 'Creator', definition: 'Abstract class containing the factory method and business logic (planDelivery) that depends on the product returned by the factory method.' },
            { term: 'Concrete Creator', definition: 'Subclass of Creator that overrides the factory method to return a specific Concrete Product (e.g., RoadLogistics returns Truck).' },
            { term: 'Product', definition: 'Interface or abstract class that declares the operations all concrete products must implement (e.g., deliver()).' }
        ],
        tradeoffs: {
            pros: [
                'Eliminates tight coupling between Creator and Concrete Products',
                'Open/Closed Principle — extend without modifying existing code',
                'Single Responsibility — each creator handles one product type',
                'Supports the Dependency Inversion Principle — high-level code depends on abstractions'
            ],
            cons: [
                'Requires a parallel class hierarchy (creator per product), increasing class count',
                'More indirection than direct construction — harder to trace which object is created',
                'Overkill if the product family is small and unlikely to grow',
                'Subclassing solely for object creation can feel heavyweight'
            ],
            whenToUse: 'Use when the exact type of object to create is determined by subclasses, when you want to provide a hook for extensions, or when a class delegates instantiation responsibility to one of several helper subclasses.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('factory-method', 'logistics', {
    request: 'Plan delivery — subclass selects transport',

    view: function(v) {
        return v.cls('fm-client', 'Client', { methods: ['ship(logistics)'], tip: ['client', 'Calls planDelivery() and depends only on the abstract Logistics class'] }) +
        v.row([
            v.col([
                v.cls('fm-logistics', 'Logistics', {
                    stereotype: 'abstract',
                    methods: [{ text: '#createTransport(): Transport', abstract: true }, 'planDelivery()'],
                    tip: ['logistics', 'Abstract creator that declares the factory method createTransport() and uses it inside planDelivery()']
                }),
                v.row([
                    v.cls('fm-road-logistics', 'RoadLogistics', { methods: ['#createTransport(): Transport'], tip: ['road-logistics', 'Concrete creator that overrides createTransport() to return a Truck instance'] }),
                    v.cls('fm-sea-logistics', 'SeaLogistics', { methods: ['#createTransport(): Transport'], tip: ['sea-logistics', 'Concrete creator that overrides createTransport() to return a Ship instance'] })
                ], { gap: 24 })
            ], { gap: 90 }),
            v.col([
                v.cls('fm-transport', 'Transport', { stereotype: 'interface', methods: [{ text: 'deliver()', abstract: true }], tip: ['transport', 'Product interface defining the contract all concrete transports must implement'] }),
                v.row([
                    v.col([v.cls('fm-truck', 'Truck', { methods: ['deliver()'], tip: ['truck', 'Concrete product implementing Transport — delivers goods by road'] }), v.obj('fm-obj-truck', ':Truck', { tip: ['obj-truck', 'Runtime Truck instance created by RoadLogistics'] })]),
                    v.col([v.cls('fm-ship', 'Ship', { methods: ['deliver()'], tip: ['ship', 'Concrete product implementing Transport — delivers goods by sea'] }), v.obj('fm-obj-ship', ':Ship', { tip: ['obj-ship', 'Runtime Ship instance created by SeaLogistics'] })])
                ], { gap: 30 })
            ], { gap: 100 })
        ], { gap: 60 });
    },
    relations: [
        ['fm-road-logistics', 'fm-logistics', 'inherit'],
        ['fm-sea-logistics', 'fm-logistics', 'inherit'],
        ['fm-truck', 'fm-transport', 'implement'],
        ['fm-ship', 'fm-transport', 'implement'],
        ['fm-logistics', 'fm-transport', 'depend'],
        ['fm-client', 'fm-logistics', 'depend']
    ],
    steps: [
        { elementId: 'fm-logistics', label: 'planDelivery()',
              description: 'The client holds a RoadLogistics object but knows it only as Logistics', logType: 'REQUEST', arrowFromId: 'fm-client' },
        { elementId: 'fm-road-logistics', label: 'createTransport()',
              description: 'planDelivery() calls the factory method, and the override in RoadLogistics runs', logType: 'FLOW' },
        { elementId: 'fm-truck', label: 'new Truck()',
              description: 'The subclass, not the base class, decides that the product is a Truck', logType: 'CREATE', spawnId: 'fm-obj-truck' },
        { elementId: 'fm-logistics', label: 'return Transport',
              description: 'The Truck comes back to planDelivery() as a Transport', logType: 'RESPONSE', arrowFromId: 'fm-road-logistics' },
        { elementId: 'fm-obj-truck', label: 'deliver()',
              description: 'planDelivery() calls deliver() on the returned Transport reference', logType: 'FLOW', arrowFromId: 'fm-logistics' },
        { elementId: 'fm-client', label: '"by road"',
              description: 'planDelivery() finishes — goods delivered by Truck', logType: 'RESPONSE', arrowFromId: 'fm-logistics' },
        { elementId: 'fm-logistics', label: 'planDelivery()',
              description: 'The same call on a SeaLogistics object — planDelivery() itself has not changed', logType: 'REQUEST', arrowFromId: 'fm-client' },
        { elementId: 'fm-sea-logistics', label: 'createTransport()',
              description: 'Now the override in SeaLogistics runs', logType: 'FLOW' },
        { elementId: 'fm-ship', label: 'new Ship()',
              description: 'SeaLogistics creates a Ship', logType: 'CREATE', spawnId: 'fm-obj-ship' },
        { elementId: 'fm-client', label: '"by sea"',
              description: 'Goods delivered by Ship: a new transport needs a new subclass, not a change in Logistics', logType: 'RESPONSE', arrowFromId: 'fm-logistics' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['factory-method'].codeExamples = {
    logistics: {
        php: `<?php
declare(strict_types=1);

interface Transport
{
    public function deliver(): string;
}

readonly class Truck implements Transport
{
    public function deliver(): string
    {
        return 'Delivering by road';
    }
}

readonly class Ship implements Transport
{
    public function deliver(): string
    {
        return 'Delivering by sea';
    }
}

abstract class Logistics
{
    abstract protected function createTransport(): Transport;

    public function planDelivery(): string
    {
        $transport = $this->createTransport();
        return $transport->deliver();
    }
}

class RoadLogistics extends Logistics
{
    protected function createTransport(): Transport
    {
        return new Truck();
    }
}

class SeaLogistics extends Logistics
{
    protected function createTransport(): Transport
    {
        return new Ship();
    }
}

// Client
$logistics = new RoadLogistics();
echo $logistics->planDelivery();`,

        go: `package main

import "fmt"

type Transport interface {
	Deliver() string
}

type Truck struct{}

func (t Truck) Deliver() string { return "Delivering by road" }

type Ship struct{}

func (s Ship) Deliver() string { return "Delivering by sea" }

type Logistics interface {
	CreateTransport() Transport
}

func PlanDelivery(l Logistics) string {
	transport := l.CreateTransport()
	return transport.Deliver()
}

type RoadLogistics struct{}

func (r RoadLogistics) CreateTransport() Transport { return Truck{} }

type SeaLogistics struct{}

func (s SeaLogistics) CreateTransport() Transport { return Ship{} }

func main() {
	var logistics Logistics = RoadLogistics{}
	fmt.Println(PlanDelivery(logistics))
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Transport(ABC):
    @abstractmethod
    def deliver(self) -> str: ...


class Truck(Transport):
    @override
    def deliver(self) -> str:
        return "Delivering by road"


class Ship(Transport):
    @override
    def deliver(self) -> str:
        return "Delivering by sea"


class Logistics(ABC):
    @abstractmethod
    def create_transport(self) -> Transport: ...

    def plan_delivery(self) -> str:
        transport = self.create_transport()
        return transport.deliver()


class RoadLogistics(Logistics):
    @override
    def create_transport(self) -> Transport:
        return Truck()


class SeaLogistics(Logistics):
    @override
    def create_transport(self) -> Transport:
        return Ship()


# Client
logistics: Logistics = RoadLogistics()
print(logistics.plan_delivery())`,

        rust: `use std::fmt;

trait Transport: fmt::Display {
    fn deliver(&self) -> &str;
}

struct Truck;
impl Transport for Truck {
    fn deliver(&self) -> &str { "Delivering by road" }
}
impl fmt::Display for Truck {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.deliver())
    }
}

struct Ship;
impl Transport for Ship {
    fn deliver(&self) -> &str { "Delivering by sea" }
}
impl fmt::Display for Ship {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.deliver())
    }
}

trait Logistics {
    fn create_transport(&self) -> Box<dyn Transport>;

    fn plan_delivery(&self) -> String {
        let transport = self.create_transport();
        transport.deliver().to_string()
    }
}

struct RoadLogistics;
impl Logistics for RoadLogistics {
    fn create_transport(&self) -> Box<dyn Transport> {
        Box::new(Truck)
    }
}

struct SeaLogistics;
impl Logistics for SeaLogistics {
    fn create_transport(&self) -> Box<dyn Transport> {
        Box::new(Ship)
    }
}

fn main() {
    let logistics: Box<dyn Logistics> = Box::new(RoadLogistics);
    println!("{}", logistics.plan_delivery());
}`
    }
}
