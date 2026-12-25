/* ===== Prototype Pattern ===== */

PV.patterns['prototype'] = {};

PV.patterns['prototype'].modes = [
    { id: 'shapes', label: 'Shapes', desc: 'Clone geometric shapes (Circle, Rectangle, Triangle) without depending on their concrete classes. The client calls clone() on an existing shape object, and a deep copy spawns alongside the original — fully independent and ready to mutate.' },
    { id: 'registry', label: 'Registry', desc: 'Prototype Registry stores pre-configured shape prototypes. The client requests a shape by key, the registry returns a clone — no direct class references needed.' }
];

PV.patterns['prototype'].depRules = [
    { name: 'Prototype (Interface)', role: 'Declares the clone() method' },
    { name: 'Concrete Prototype', role: 'Implements clone() creating a copy of itself' },
    { name: 'Client', role: 'Creates new objects by asking prototypes to clone themselves' }
];

PV.patterns['prototype'].details = {
    shapes: {
        principles: [
            'Clone objects without coupling to their concrete classes — the client only knows the Prototype interface',
            'Avoid costly initialization: cloning bypasses complex constructor logic and expensive resource setup',
            'Program to an interface (Shape.clone()), not an implementation (new Circle(...))',
            'Each prototype is self-contained: it knows how to copy itself, preserving encapsulation',
            'Open/Closed Principle: add new shape types without modifying client cloning code'
        ],
        concepts: [
            { term: 'Prototype Interface', definition: 'Declares clone() method that all concrete prototypes must implement. The client calls clone() without knowing the concrete type.' },
            { term: 'Deep Copy', definition: 'clone() produces a fully independent object — changing the clone does not affect the original, and vice versa.' },
            { term: 'Concrete Prototype', definition: 'A class (Circle, Rectangle, Triangle) that implements clone() by copying all its internal state into a new instance.' },
            { term: 'Prototype Registry', definition: 'An optional catalog of pre-built prototypes that clients can look up by key and clone on demand, avoiding direct class references.' }
        ],
        tradeoffs: {
            pros: [
                'Eliminates the need for complex class hierarchies of factories',
                'Cloning complex objects is faster than creating them from scratch',
                'Client code is decoupled from concrete classes entirely',
                'Adding new prototypes requires no changes to existing code'
            ],
            cons: [
                'Deep copying complex objects with circular references can be tricky',
                'Each concrete prototype must implement its own clone() correctly',
                'Cloned objects share no identity — may need careful tracking',
                'Some languages make deep copy harder than others (e.g., shallow copy pitfalls)'
            ],
            whenToUse: 'Best when creating objects is expensive (complex initialization, database reads, network calls) and you have a set of pre-configured objects that can serve as templates for new instances.'
        }
    },
    registry: {
        principles: [
            'The registry acts as a catalog: clients refer to prototypes by key, not by class',
            'Each get() call returns a fresh clone, never the stored original',
            'A new prototype only has to be registered; the client code does not change',
            'Registry and Prototype together decouple object creation from the class hierarchy and from construction details'
        ],
        concepts: [
            { term: 'ShapeRegistry', definition: 'Stores ready Shape prototypes by name. get(key) clones the stored prototype and returns the copy.' },
            { term: 'Registration', definition: 'Prototypes are registered once at startup. The registry holds the master copies, which never leave the catalog.' },
            { term: 'Keyed Access', definition: 'The client asks for "circle" or "rectangle" and does not import the Circle or Rectangle classes.' }
        ],
        tradeoffs: {
            pros: [
                'Client is fully decoupled from concrete prototype classes',
                'Prototypes are easy to add, remove or replace at runtime',
                'All available prototypes are configured in one place'
            ],
            cons: [
                'The registry is one more component to maintain',
                'Prototypes must be registered before they are used',
                'A lookup by key loses compile-time type safety'
            ],
            whenToUse: 'Use when you have many pre-configured prototypes and clients should not know or depend on concrete classes — common in plugin systems, game engines, and document editors.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('prototype', 'shapes', {
    request: 'Clone shapes via Prototype interface',

    view: function(v) {
        return v.row([
            v.cls('ps-client', 'Client', { methods: ['duplicate(shape)'], tip: ['client', 'Clones shapes through the Shape interface without knowing their classes'] }),
            v.cls('ps-shape', 'Shape', { stereotype: 'interface', methods: [{ text: 'clone(): Shape', abstract: true }, { text: 'draw()', abstract: true }], tip: ['shape', 'Prototype interface declaring clone() — all concrete shapes implement this to produce copies of themselves'] })
        ], { gap: 160, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('ps-circle', 'Circle', { fields: ['radius', 'color'], methods: ['clone(): Shape', 'draw()'], tip: ['circle', 'Concrete prototype that can clone itself, producing a deep copy with the same radius and color'] }),
                v.row([
                    v.obj('ps-obj-circle', ':Circle', { visible: true, live: 'ps-val-circle', value: 'red', tip: ['obj-circle-orig', 'Original Circle prototype instance — the source for cloning'] }),
                    v.obj('ps-obj-circle-clone', ':Circle', { live: 'ps-val-circle-clone', value: 'red', tip: ['obj-circle-clone', 'Deep copy of Circle — independent from the original'] })
                ], { gap: 60 })
            ], { gap: 60 }),
            v.col([
                v.cls('ps-rect', 'Rectangle', { fields: ['width', 'height', 'color'], methods: ['clone(): Shape', 'draw()'], tip: ['rectangle', 'Concrete prototype that clones itself with all dimension and color data'] }),
                v.row([
                    v.obj('ps-obj-rect', ':Rectangle', { visible: true, live: 'ps-val-rect', value: 'green', tip: ['obj-rect-orig', 'Original Rectangle prototype instance'] }),
                    v.obj('ps-obj-rect-clone', ':Rectangle', { live: 'ps-val-rect-clone', value: 'green', tip: ['obj-rect-clone', 'Deep copy of Rectangle — independent from the original'] })
                ], { gap: 60 })
            ], { gap: 40 })
        ], { gap: 90 });
    },
    relations: [
        ['ps-client', 'ps-shape', 'depend'],
        ['ps-circle', 'ps-shape', 'implement'],
        ['ps-rect', 'ps-shape', 'implement']
    ],
    steps: [
        { elementId: 'ps-obj-circle', label: 'shape.clone()',
              description: 'Client calls clone() through the Prototype interface', logType: 'REQUEST', arrowFromId: 'ps-client' },
        { elementId: 'ps-obj-circle-clone', label: 'new Circle(radius, color)',
              description: 'Circle implements clone() — copies radius and color into new instance', logType: 'CLONE', spawnId: 'ps-obj-circle-clone' },
        { elementId: 'ps-client', label: 'return Shape',
              description: 'The client gets a copy as a Shape and never names the class Circle', logType: 'RESPONSE' },
        { elementId: 'ps-obj-circle-clone', label: 'clone.color = "blue"',
              description: 'The clone turns blue, the original stays red: the two objects are independent', logType: 'PROPERTY', values: { 'ps-val-circle-clone': 'blue' } },
        { elementId: 'ps-obj-rect', label: 'shape.clone()',
              description: 'The same call on another shape — the client code does not change', logType: 'REQUEST', arrowFromId: 'ps-client' },
        { elementId: 'ps-obj-rect-clone', label: 'new Rectangle(width, height, color)',
              description: 'Rectangle copies width, height, and color into new instance', logType: 'CLONE', spawnId: 'ps-obj-rect-clone' },
        { elementId: 'ps-client', label: 'return Shape',
              description: 'Each shape copied itself; the client depended only on clone()', logType: 'RESPONSE' }
    ]
});

PV.registerMode('prototype', 'registry', {
    request: 'Get shapes by key from a prototype registry',

    view: function(v) {
        return v.row([
            v.cls('pr-client', 'Client', { methods: ['orderShape(key)'], tip: ['registry-client', 'Asks the registry for shapes by key — no references to concrete classes'] }),
            v.cls('pr-registry', 'ShapeRegistry', { fields: ['prototypes: Map<string, Shape>'], methods: ['register(key, shape)', 'get(key): Shape'], tip: ['registry', 'Keeps ready prototypes by name; get() returns a clone, never the original'] }),
            v.cls('pr-shape', 'Shape', { stereotype: 'interface', methods: [{ text: 'clone(): Shape', abstract: true }, { text: 'draw()', abstract: true }], tip: ['shape', 'Prototype interface declaring clone() — all concrete shapes implement this to produce copies of themselves'] })
        ], { gap: 110, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.label('ui.label.clones', 'Clones'),
                v.obj('pr-obj-circle-clone', ':Circle', { tip: ['obj-circle-clone', 'Deep copy of Circle — independent from the original'] }),
                v.obj('pr-obj-rect-clone', ':Rectangle', { tip: ['obj-rect-clone', 'Deep copy of Rectangle — independent from the original'] })
            ], { gap: 34 }),
            v.col([
                v.label('ui.label.originals', 'Originals'),
                v.obj('pr-obj-circle', '"circle" \u2192 :Circle', { visible: true, tip: ['obj-circle-orig', 'Original Circle prototype instance — the source for cloning'] }),
                v.obj('pr-obj-rect', '"rectangle" \u2192 :Rectangle', { visible: true, tip: ['obj-rect-orig', 'Original Rectangle prototype instance'] })
            ], { gap: 34 }),
            v.cls('pr-circle', 'Circle', { fields: ['radius', 'color'], methods: ['clone(): Shape', 'draw()'], tip: ['circle', 'Concrete prototype that can clone itself, producing a deep copy with the same radius and color'] }),
            v.cls('pr-rect', 'Rectangle', { fields: ['width', 'height', 'color'], methods: ['clone(): Shape', 'draw()'], tip: ['rectangle', 'Concrete prototype that clones itself with all dimension and color data'] })
        ], { gap: 56, style: 'margin-top:20px' });
    },
    relations: [
        ['pr-client', 'pr-registry', 'depend'],
        ['pr-registry', 'pr-shape', 'aggregate'],
        ['pr-circle', 'pr-shape', 'implement'],
        ['pr-rect', 'pr-shape', 'implement']
    ],
    steps: [
        { elementId: 'pr-registry', label: 'get("circle")',
              description: 'The client asks for a shape by key, without importing the class Circle', logType: 'REQUEST', arrowFromId: 'pr-client' },
        { elementId: 'pr-obj-circle', label: 'clone()',
              description: 'The registry finds the stored prototype and calls clone() on it', logType: 'FLOW' },
        { elementId: 'pr-obj-circle-clone', label: 'new Circle(radius, color)',
              description: 'The prototype copies itself; the original stays in the registry', logType: 'CLONE', spawnId: 'pr-obj-circle-clone' },
        { elementId: 'pr-client', label: 'return Shape',
              description: 'The client receives a fresh copy, never the stored prototype', logType: 'RESPONSE', arrowFromId: 'pr-registry' },
        { elementId: 'pr-registry', label: 'get("rectangle")',
              description: 'Another key, the same code in the client', logType: 'REQUEST', arrowFromId: 'pr-client' },
        { elementId: 'pr-obj-rect', label: 'clone()',
              description: 'The registry calls clone() without knowing it is a Rectangle', logType: 'FLOW' },
        { elementId: 'pr-obj-rect-clone', label: 'new Rectangle(width, height, color)',
              description: 'Rectangle copies width, height and color into a new object', logType: 'CLONE', spawnId: 'pr-obj-rect-clone' },
        { elementId: 'pr-client', label: 'return Shape',
              description: 'Two independent copies; a new shape would only need register()', logType: 'RESPONSE', arrowFromId: 'pr-registry' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['prototype'].codeExamples = {
    registry: {
        php: `<?php
declare(strict_types=1);

interface Shape
{
    public function draw(): string;
}

class Circle implements Shape
{
    public function __construct(
        public readonly float $radius,
        public string $color,
    ) {}

    public function __clone(): void {}

    public function draw(): string
    {
        return "Circle(r={$this->radius}, {$this->color})";
    }
}

class Rectangle implements Shape
{
    public function __construct(
        public readonly float $width,
        public readonly float $height,
        public string $color,
    ) {}

    public function __clone(): void {}

    public function draw(): string
    {
        return "Rect({$this->width}x{$this->height}, {$this->color})";
    }
}

class ShapeRegistry
{
    /** @var array<string, Shape> */
    private array $prototypes = [];

    public function register(string $key, Shape $shape): void
    {
        $this->prototypes[$key] = $shape;
    }

    public function get(string $key): Shape
    {
        if (!isset($this->prototypes[$key])) {
            throw new \\InvalidArgumentException("No prototype: {$key}");
        }
        return clone $this->prototypes[$key];
    }
}

// Client — uses registry, never references concrete classes
$registry = new ShapeRegistry();
$registry->register('circle', new Circle(10.0, 'red'));
$registry->register('rectangle', new Rectangle(5.0, 8.0, 'blue'));

$c = $registry->get('circle');
$r = $registry->get('rectangle');
echo $c->draw(); // Circle(r=10, red)
echo $r->draw(); // Rect(5x8, blue)`,

        go: `package main

import "fmt"

type Shape interface {
	Clone() Shape
	Draw() string
}

type Circle struct {
	Radius float64
	Color  string
}

func (c Circle) Clone() Shape { return Circle{Radius: c.Radius, Color: c.Color} }
func (c Circle) Draw() string { return fmt.Sprintf("Circle(r=%.0f, %s)", c.Radius, c.Color) }

type Rectangle struct {
	Width, Height float64
	Color         string
}

func (r Rectangle) Clone() Shape {
	return Rectangle{Width: r.Width, Height: r.Height, Color: r.Color}
}
func (r Rectangle) Draw() string {
	return fmt.Sprintf("Rect(%.0fx%.0f, %s)", r.Width, r.Height, r.Color)
}

type ShapeRegistry struct {
	prototypes map[string]Shape
}

func NewRegistry() *ShapeRegistry {
	return &ShapeRegistry{prototypes: make(map[string]Shape)}
}

func (sr *ShapeRegistry) Register(key string, s Shape) {
	sr.prototypes[key] = s
}

func (sr *ShapeRegistry) Get(key string) Shape {
	p, ok := sr.prototypes[key]
	if !ok {
		panic("no prototype: " + key)
	}
	return p.Clone()
}

func main() {
	reg := NewRegistry()
	reg.Register("circle", Circle{Radius: 10, Color: "red"})
	reg.Register("rectangle", Rectangle{Width: 5, Height: 8, Color: "blue"})

	c := reg.Get("circle")
	r := reg.Get("rectangle")
	fmt.Println(c.Draw()) // Circle(r=10, red)
	fmt.Println(r.Draw()) // Rect(5x8, blue)
}`,

        python: `from abc import ABC, abstractmethod
from copy import deepcopy
from dataclasses import dataclass
from typing import Self, override


class Shape(ABC):
    @abstractmethod
    def clone(self) -> Self: ...

    @abstractmethod
    def draw(self) -> str: ...


@dataclass(slots=True)
class Circle(Shape):
    radius: float
    color: str

    @override
    def clone(self) -> Self:
        return deepcopy(self)

    @override
    def draw(self) -> str:
        return f"Circle(r={self.radius}, {self.color})"


@dataclass(slots=True)
class Rectangle(Shape):
    width: float
    height: float
    color: str

    @override
    def clone(self) -> Self:
        return deepcopy(self)

    @override
    def draw(self) -> str:
        return f"Rect({self.width}x{self.height}, {self.color})"


class ShapeRegistry:
    def __init__(self) -> None:
        self._prototypes: dict[str, Shape] = {}

    def register(self, key: str, shape: Shape) -> None:
        self._prototypes[key] = shape

    def get(self, key: str) -> Shape:
        if key not in self._prototypes:
            raise KeyError(f"No prototype: {key}")
        return self._prototypes[key].clone()


# Client — uses registry, never references concrete classes
registry = ShapeRegistry()
registry.register("circle", Circle(10.0, "red"))
registry.register("rectangle", Rectangle(5.0, 8.0, "blue"))

c = registry.get("circle")
r = registry.get("rectangle")
print(c.draw())  # Circle(r=10.0, red)
print(r.draw())  # Rect(5.0x8.0, blue)`,

        rust: `use std::collections::HashMap;
use std::fmt;

trait Shape: ShapeClone + fmt::Display {
    fn draw(&self) -> String;
}

trait ShapeClone {
    fn clone_shape(&self) -> Box<dyn Shape>;
}

impl<T: 'static + Shape + Clone> ShapeClone for T {
    fn clone_shape(&self) -> Box<dyn Shape> { Box::new(self.clone()) }
}

#[derive(Clone)]
struct Circle { radius: f64, color: String }

impl fmt::Display for Circle {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Circle(r={}, {})", self.radius, self.color)
    }
}
impl Shape for Circle { fn draw(&self) -> String { format!("{self}") } }

#[derive(Clone)]
struct Rectangle { width: f64, height: f64, color: String }

impl fmt::Display for Rectangle {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Rect({}x{}, {})", self.width, self.height, self.color)
    }
}
impl Shape for Rectangle { fn draw(&self) -> String { format!("{self}") } }

struct ShapeRegistry {
    prototypes: HashMap<String, Box<dyn Shape>>,
}

impl ShapeRegistry {
    fn new() -> Self { Self { prototypes: HashMap::new() } }

    fn register(&mut self, key: &str, shape: Box<dyn Shape>) {
        self.prototypes.insert(key.to_string(), shape);
    }

    fn get(&self, key: &str) -> Box<dyn Shape> {
        self.prototypes.get(key)
            .unwrap_or_else(|| panic!("no prototype: {key}"))
            .clone_shape()
    }
}

fn main() {
    let mut reg = ShapeRegistry::new();
    reg.register("circle", Box::new(Circle { radius: 10.0, color: "red".into() }));
    reg.register("rectangle", Box::new(Rectangle { width: 5.0, height: 8.0, color: "blue".into() }));

    let c = reg.get("circle");
    let r = reg.get("rectangle");
    println!("{}", c.draw()); // Circle(r=10, red)
    println!("{}", r.draw()); // Rect(5x8, blue)
}`
    },
    shapes: {
        php: `<?php
declare(strict_types=1);

interface Shape
{
    public function draw(): string;
}

class Circle implements Shape
{
    public function __construct(
        public readonly float $radius,
        public string $color,
    ) {}

    public function __clone(): void
    {
        // Deep copy — all properties are scalars here
    }

    public function draw(): string
    {
        return "Circle(r={$this->radius}, {$this->color})";
    }
}

class Rectangle implements Shape
{
    public function __construct(
        public readonly float $width,
        public readonly float $height,
        public string $color,
    ) {}

    public function __clone(): void {}

    public function draw(): string
    {
        return "Rect({$this->width}x{$this->height}, {$this->color})";
    }
}

class Triangle implements Shape
{
    public function __construct(
        public readonly float $base,
        public readonly float $height,
        public string $color,
    ) {}

    public function __clone(): void {}

    public function draw(): string
    {
        return "Triangle(b={$this->base}, h={$this->height}, {$this->color})";
    }
}

// Client — uses PHP's native clone keyword
$original = new Circle(10.0, 'red');
$clone = clone $original;
$clone->color = 'blue';
echo $original->draw(); // Circle(r=10, red)
echo $clone->draw();    // Circle(r=10, blue)`,

        go: `package main

import "fmt"

type Shape interface {
	Clone() Shape
	Draw() string
}

type Circle struct {
	Radius float64
	Color  string
}

func (c Circle) Clone() Shape { return Circle{Radius: c.Radius, Color: c.Color} }
func (c Circle) Draw() string { return fmt.Sprintf("Circle(r=%.0f, %s)", c.Radius, c.Color) }

type Rectangle struct {
	Width, Height float64
	Color         string
}

func (r Rectangle) Clone() Shape {
	return Rectangle{Width: r.Width, Height: r.Height, Color: r.Color}
}
func (r Rectangle) Draw() string {
	return fmt.Sprintf("Rect(%.0fx%.0f, %s)", r.Width, r.Height, r.Color)
}

type Triangle struct {
	Base, Height float64
	Color        string
}

func (t Triangle) Clone() Shape {
	return Triangle{Base: t.Base, Height: t.Height, Color: t.Color}
}
func (t Triangle) Draw() string {
	return fmt.Sprintf("Triangle(b=%.0f, h=%.0f, %s)", t.Base, t.Height, t.Color)
}

func main() {
	original := Circle{Radius: 10, Color: "red"}
	clone := original.Clone().(Circle)
	clone.Color = "blue"
	fmt.Println(original.Draw()) // Circle(r=10, red)
	fmt.Println(clone.Draw())    // Circle(r=10, blue)
}`,

        python: `from abc import ABC, abstractmethod
from copy import deepcopy
from dataclasses import dataclass
from typing import Self, override


class Shape(ABC):
    @abstractmethod
    def clone(self) -> Self: ...

    @abstractmethod
    def draw(self) -> str: ...


@dataclass(slots=True)
class Circle(Shape):
    radius: float
    color: str

    @override
    def clone(self) -> Self:
        return deepcopy(self)

    @override
    def draw(self) -> str:
        return f"Circle(r={self.radius}, {self.color})"


@dataclass(slots=True)
class Rectangle(Shape):
    width: float
    height: float
    color: str

    @override
    def clone(self) -> Self:
        return deepcopy(self)

    @override
    def draw(self) -> str:
        return f"Rect({self.width}x{self.height}, {self.color})"


@dataclass(slots=True)
class Triangle(Shape):
    base: float
    height: float
    color: str

    @override
    def clone(self) -> Self:
        return deepcopy(self)

    @override
    def draw(self) -> str:
        return f"Triangle(b={self.base}, h={self.height}, {self.color})"


# Client
original = Circle(10.0, "red")
clone = original.clone()
clone.color = "blue"
print(original.draw())  # Circle(r=10.0, red)
print(clone.draw())     # Circle(r=10.0, blue)`,

        rust: `use std::fmt;

#[derive(Clone)]
struct Circle { radius: f64, color: String }

impl fmt::Display for Circle {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Circle(r={}, {})", self.radius, self.color)
    }
}

#[derive(Clone)]
struct Rectangle { width: f64, height: f64, color: String }

impl fmt::Display for Rectangle {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Rect({}x{}, {})", self.width, self.height, self.color)
    }
}

#[derive(Clone)]
struct Triangle { base: f64, height: f64, color: String }

impl fmt::Display for Triangle {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Triangle(b={}, h={}, {})", self.base, self.height, self.color)
    }
}

trait Shape: ShapeClone + fmt::Display {
    fn draw(&self) -> String;
}

trait ShapeClone {
    fn clone_shape(&self) -> Box<dyn Shape>;
}

impl<T: 'static + Shape + Clone> ShapeClone for T {
    fn clone_shape(&self) -> Box<dyn Shape> { Box::new(self.clone()) }
}

impl Shape for Circle    { fn draw(&self) -> String { format!("{self}") } }
impl Shape for Rectangle { fn draw(&self) -> String { format!("{self}") } }
impl Shape for Triangle  { fn draw(&self) -> String { format!("{self}") } }

fn main() {
    let original = Circle { radius: 10.0, color: "red".into() };
    let mut clone = original.clone();
    clone.color = "blue".into();
    println!("{original}"); // Circle(r=10, red)
    println!("{clone}");    // Circle(r=10, blue)

    // The concrete types are unknown here: every shape copies itself
    let shapes: Vec<Box<dyn Shape>> = vec![
        Box::new(original),
        Box::new(Rectangle { width: 20.0, height: 10.0, color: "green".into() }),
        Box::new(Triangle { base: 6.0, height: 4.0, color: "yellow".into() }),
    ];
    let copies: Vec<Box<dyn Shape>> = shapes.iter().map(|shape| shape.clone_shape()).collect();
    for copy in &copies {
        println!("{}", copy.draw());
    }
}`
    }
}
