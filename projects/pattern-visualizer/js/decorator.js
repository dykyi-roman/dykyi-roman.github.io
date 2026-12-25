/* ===== Decorator Pattern ===== */

PV.patterns['decorator'] = {};

PV.patterns['decorator'].modes = [
    { id: 'coffee', label: 'Coffee Shop', desc: 'MilkDecorator and SugarDecorator wrap a SimpleCoffee to add behavior dynamically. Each decorator implements the Beverage interface and delegates to the wrapped object, adding its own cost and description. Decorators can be stacked in any order.' }
];

PV.patterns['decorator'].depRules = [
    { name: 'Component (Beverage)', role: 'Interface for objects that can have responsibilities added dynamically' },
    { name: 'ConcreteComponent (SimpleCoffee)', role: 'The base object that can be decorated' },
    { name: 'Decorator (BeverageDecorator)', role: 'Abstract class wrapping a Component, forwarding requests' },
    { name: 'ConcreteDecorators (Milk, Sugar)', role: 'Add specific responsibilities to the component' }
];

PV.patterns['decorator'].details = {
    coffee: {
        principles: [
            'Attach additional responsibilities to an object dynamically — a flexible alternative to subclassing',
            'Decorators implement the same interface as the component they wrap',
            'Each decorator adds one responsibility and delegates the rest to the wrapped object',
            'Open/Closed Principle: new behaviors added by creating new decorators, not modifying existing classes',
            'Composition over inheritance: behavior is composed at runtime by stacking decorators'
        ],
        concepts: [
            { term: 'Component', definition: 'Interface (Beverage) defining operations that can be dynamically extended. Both concrete components and decorators implement this.' },
            { term: 'Decorator', definition: 'Abstract class wrapping a Component reference. Forwards requests to the wrapped object and may add behavior before or after.' },
            { term: 'Wrapping', definition: 'Each decorator holds a reference to the next component in the chain. Calling cost() propagates through the chain, accumulating results.' },
            { term: 'Recursive Composition', definition: 'Decorators can wrap other decorators, forming a chain. The client interacts with the outermost decorator, unaware of the chain inside.' }
        ],
        tradeoffs: {
            pros: [
                'Add responsibilities dynamically without modifying existing code',
                'Multiple decorators can be combined in any order for flexible behavior',
                'Single Responsibility — each decorator handles one concern',
                'Better alternative to a class explosion from subclassing every combination'
            ],
            cons: [
                'Many small objects can make debugging harder',
                'Order of wrapping matters — can lead to subtle bugs',
                'Removing a specific decorator from the middle of a chain is complex',
                'Initial design requires careful interface planning'
            ],
            whenToUse: 'Use when you need to add responsibilities to objects dynamically and transparently, when extension by subclassing is impractical due to a large number of combinations, or when you want to add and remove behaviors at runtime.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('decorator', 'coffee', {
    request: 'Build decorated coffee with Decorator pattern',

    view: function(v) {
        var methods = ['cost(): float', 'description(): string'];
        var declare = methods.map(function(text) { return { text: text, abstract: true }; });
        return v.cls('dc-component', 'Beverage', { stereotype: 'interface', methods: declare, tip: ['component', 'Beverage interface — defines cost() and description() for all beverages'] }) +
        v.row([
            v.cls('dc-concrete', 'SimpleCoffee', { methods: methods, tip: ['concrete', 'SimpleCoffee — base beverage with $1.00 cost'] }),
            v.cls('dc-sugar', 'SugarDecorator', { methods: methods, tip: ['sugar', 'SugarDecorator — adds $0.25 to the cost'] }),
            v.cls('dc-decorator', 'BeverageDecorator', { stereotype: 'abstract', fields: ['#wrappee: Beverage'], methods: methods, tip: ['decorator', 'BeverageDecorator — abstract wrapper holding a Beverage reference'] }),
            v.cls('dc-milk', 'MilkDecorator', { methods: methods, tip: ['milk', 'MilkDecorator — adds $0.50 to the cost'] })
        ], { gap: 44, style: 'margin-top:20px' }) +
        v.row([
            v.cls('dc-client', 'Client', { methods: ['orderCoffee()'], tip: ['client', 'Stacks the decorators and then uses the result as a plain Beverage'] }),
            v.obj('dc-obj-milk', ':MilkDecorator', { live: 'dc-val-milk', value: '+0.50', tip: ['obj-milk', 'Runtime :MilkDecorator wrapping SugarDecorator'] }),
            v.obj('dc-obj-sugar', ':SugarDecorator', { live: 'dc-val-sugar', value: '+0.25', tip: ['obj-sugar', 'Runtime :SugarDecorator wrapping SimpleCoffee'] }),
            v.obj('dc-obj-coffee', ':SimpleCoffee', { live: 'dc-val-coffee', value: '1.00', tip: ['obj-coffee', 'Runtime :SimpleCoffee instance ($1.00)'] })
        ], { gap: 66, style: 'margin:30px 0 24px;align-items:center' });
    },
    relations: [
        ['dc-concrete', 'dc-component', 'implement'],
        ['dc-decorator', 'dc-component', 'implement', { shift: 12 }],
        ['dc-decorator', 'dc-component', 'aggregate', { shift: -12 }],
        ['dc-sugar', 'dc-decorator', 'inherit'],
        ['dc-milk', 'dc-decorator', 'inherit'],
        ['dc-obj-milk', 'dc-obj-sugar', 'link'],
        ['dc-obj-sugar', 'dc-obj-coffee', 'link']
    ],
    steps: [
        { elementId: 'dc-obj-coffee', label: 'new SimpleCoffee()',
              description: 'A plain coffee costs $1.00', logType: 'CREATE', arrowFromId: 'dc-client', spawnId: 'dc-obj-coffee' },
        { elementId: 'dc-obj-sugar', label: 'new SugarDecorator(coffee)',
              description: 'SugarDecorator wraps the coffee and is a Beverage itself', logType: 'CREATE', arrowFromId: 'dc-client', spawnId: 'dc-obj-sugar' },
        { elementId: 'dc-obj-milk', label: 'new MilkDecorator(coffee)',
              description: 'MilkDecorator wraps the sugared coffee: decorators can wrap decorators', logType: 'CREATE', arrowFromId: 'dc-client', spawnId: 'dc-obj-milk' },
        { elementId: 'dc-obj-milk', label: 'cost()',
              description: 'The client calls the outermost object', logType: 'REQUEST', arrowFromId: 'dc-client' },
        { elementId: 'dc-obj-sugar', label: 'wrappee.cost()',
              description: 'Milk first asks what it has wrapped', logType: 'FLOW' },
        { elementId: 'dc-obj-coffee', label: 'wrappee.cost()',
              description: 'Sugar does the same and reaches the coffee', logType: 'FLOW' },
        { elementId: 'dc-obj-sugar', label: 'return 1.00',
              description: 'Now the price travels back out', logType: 'RESPONSE' },
        { elementId: 'dc-obj-milk', label: 'return 1.00 + 0.25',
              description: 'Sugar adds its $0.25: $1.25', logType: 'RESPONSE', values: { 'dc-val-sugar': '1.25' } },
        { elementId: 'dc-client', label: 'return 1.25 + 0.50',
              description: 'Milk adds $0.50: the client pays $1.75 for a Beverage like any other', logType: 'RESPONSE', values: { 'dc-val-milk': '1.75' } }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['decorator'].codeExamples = {
    coffee: {
        php: `<?php
declare(strict_types=1);

interface Beverage
{
    public function cost(): float;
    public function description(): string;
}

readonly class SimpleCoffee implements Beverage
{
    public function cost(): float
    {
        return 1.00;
    }

    public function description(): string
    {
        return 'Simple coffee';
    }
}

abstract readonly class BeverageDecorator implements Beverage
{
    public function __construct(
        protected Beverage $wrappee,
    ) {}

    public function cost(): float
    {
        return $this->wrappee->cost();
    }

    public function description(): string
    {
        return $this->wrappee->description();
    }
}

readonly class MilkDecorator extends BeverageDecorator
{
    public function cost(): float
    {
        return $this->wrappee->cost() + 0.50;
    }

    public function description(): string
    {
        return $this->wrappee->description() . ', milk';
    }
}

readonly class SugarDecorator extends BeverageDecorator
{
    public function cost(): float
    {
        return $this->wrappee->cost() + 0.25;
    }

    public function description(): string
    {
        return $this->wrappee->description() . ', sugar';
    }
}

// Client
$coffee = new SimpleCoffee();
$coffee = new SugarDecorator($coffee);
$coffee = new MilkDecorator($coffee);
echo $coffee->description(), PHP_EOL; // Simple coffee, sugar, milk
echo '$' . number_format($coffee->cost(), 2); // $1.75`,

        go: `package main

import "fmt"

type Beverage interface {
	Cost() float64
	Description() string
}

type SimpleCoffee struct{}

func (c SimpleCoffee) Cost() float64        { return 1.00 }
func (c SimpleCoffee) Description() string  { return "Simple coffee" }

type MilkDecorator struct {
	wrappee Beverage
}

func NewMilkDecorator(b Beverage) *MilkDecorator {
	return &MilkDecorator{wrappee: b}
}

func (m MilkDecorator) Cost() float64        { return m.wrappee.Cost() + 0.50 }
func (m MilkDecorator) Description() string  { return m.wrappee.Description() + ", milk" }

type SugarDecorator struct {
	wrappee Beverage
}

func NewSugarDecorator(b Beverage) *SugarDecorator {
	return &SugarDecorator{wrappee: b}
}

func (s SugarDecorator) Cost() float64        { return s.wrappee.Cost() + 0.25 }
func (s SugarDecorator) Description() string  { return s.wrappee.Description() + ", sugar" }

func main() {
	var coffee Beverage = SimpleCoffee{}
	coffee = NewSugarDecorator(coffee)
	coffee = NewMilkDecorator(coffee)
	fmt.Println(coffee.Description()) // Simple coffee, sugar, milk
	fmt.Printf("$%.2f\\n", coffee.Cost()) // $1.75
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Beverage(ABC):
    @abstractmethod
    def cost(self) -> float: ...

    @abstractmethod
    def description(self) -> str: ...


class SimpleCoffee(Beverage):
    @override
    def cost(self) -> float:
        return 1.00

    @override
    def description(self) -> str:
        return "Simple coffee"


class BeverageDecorator(Beverage):
    def __init__(self, wrappee: Beverage) -> None:
        self._wrappee = wrappee

    @override
    def cost(self) -> float:
        return self._wrappee.cost()

    @override
    def description(self) -> str:
        return self._wrappee.description()


class MilkDecorator(BeverageDecorator):
    @override
    def cost(self) -> float:
        return self._wrappee.cost() + 0.50

    @override
    def description(self) -> str:
        return self._wrappee.description() + ", milk"


class SugarDecorator(BeverageDecorator):
    @override
    def cost(self) -> float:
        return self._wrappee.cost() + 0.25

    @override
    def description(self) -> str:
        return self._wrappee.description() + ", sugar"


# Client
coffee: Beverage = SimpleCoffee()
coffee = SugarDecorator(coffee)
coffee = MilkDecorator(coffee)
print(coffee.description())  # Simple coffee, sugar, milk
print("$%.2f" % coffee.cost())  # $1.75`,

        rust: `trait Beverage {
    fn cost(&self) -> f64;
    fn description(&self) -> String;
}

struct SimpleCoffee;

impl Beverage for SimpleCoffee {
    fn cost(&self) -> f64 { 1.00 }
    fn description(&self) -> String { "Simple coffee".into() }
}

struct MilkDecorator {
    wrappee: Box<dyn Beverage>,
}

impl MilkDecorator {
    fn new(wrappee: Box<dyn Beverage>) -> Self {
        Self { wrappee }
    }
}

impl Beverage for MilkDecorator {
    fn cost(&self) -> f64 {
        self.wrappee.cost() + 0.50
    }
    fn description(&self) -> String {
        format!("{}, milk", self.wrappee.description())
    }
}

struct SugarDecorator {
    wrappee: Box<dyn Beverage>,
}

impl SugarDecorator {
    fn new(wrappee: Box<dyn Beverage>) -> Self {
        Self { wrappee }
    }
}

impl Beverage for SugarDecorator {
    fn cost(&self) -> f64 {
        self.wrappee.cost() + 0.25
    }
    fn description(&self) -> String {
        format!("{}, sugar", self.wrappee.description())
    }
}

fn main() {
    let coffee: Box<dyn Beverage> = Box::new(SimpleCoffee);
    let coffee = Box::new(SugarDecorator::new(coffee));
    let coffee = Box::new(MilkDecorator::new(coffee));
    println!("{}", coffee.description()); // Simple coffee, sugar, milk
    println!("{:.2}", coffee.cost());    // 1.75
}`
    }
};
