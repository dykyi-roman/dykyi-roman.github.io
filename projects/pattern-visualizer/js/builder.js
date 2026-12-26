/* ===== Builder Pattern ===== */

PV.patterns['builder'] = {};

PV.patterns['builder'].modes = [
    { id: 'house', label: 'House', desc: 'Step-by-step house construction: foundation, walls, roof, interior — Director orchestrates the sequence.' }
];

PV.patterns['builder'].depRules = [
    { name: 'Director', role: 'Constructs an object using the Builder interface in a specific order' },
    { name: 'Builder (Interface)', role: 'Declares step-by-step construction methods' },
    { name: 'Concrete Builder', role: 'Implements construction steps and tracks the product being built' },
    { name: 'Product', role: 'The complex object being constructed step by step' }
];

PV.patterns['builder'].details = {
    house: {
        principles: [
            'Separate the construction algorithm (Director) from the object representation (Builder)',
            'The Director defines the order of construction steps; the Builder knows how to perform each step',
            'Different builders produce different representations using the same construction process',
            'The Product is assembled incrementally — each step adds one component',
            'The client retrieves the finished product from the builder, not from the director'
        ],
        concepts: [
            { term: 'Director', definition: 'Orchestrates the construction sequence. Calls builder methods in a fixed order but is decoupled from concrete product details.' },
            { term: 'HouseBuilder', definition: 'Interface declaring construction steps: buildFoundation(), buildWalls(), buildRoof(), buildInterior(). Each concrete builder implements these.' },
            { term: 'WoodenHouseBuilder', definition: 'Concrete builder that constructs a wooden house with log foundation, timber walls, shingle roof, and rustic interior.' },
            { term: 'StoneHouseBuilder', definition: 'Concrete builder that constructs a stone house with concrete foundation, stone walls, tile roof, and modern interior.' },
            { term: 'House', definition: 'Product object whose properties are set one by one during construction. Retrieved via getResult() after all steps complete.' }
        ],
        tradeoffs: {
            pros: [
                'Same construction process creates different representations (wooden vs. stone house)',
                'Construction code is isolated from representation — easy to add new builder types',
                'Fine-grained control over the construction process step by step',
                'Product is always in a valid state once construction completes'
            ],
            cons: [
                'Overall complexity increases — requires Director, Builder interface, concrete builders, and Product',
                'Overkill for simple objects that can be constructed in a single step',
                'The number of classes grows with each new product variant',
                'Director adds unnecessary abstraction when the construction sequence is trivial or never varies'
            ],
            whenToUse: 'Use when construction involves multiple steps that must follow a specific order, when the same process should create different representations, or when you want to avoid a constructor with many parameters.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('builder', 'house', {
    request: 'Build a wooden house step by step',

    view: function(v) {
        var parts = ['buildFoundation()', 'buildWalls()', 'buildRoof()', 'buildInterior()'];
        var build = parts.concat('getResult(): House');
        var declare = build.map(function(text) { return { text: text, abstract: true }; });
        return v.row([
            v.cls('bd-client', 'Client', { methods: ['orderHouse()'], tip: ['client', 'Creates a builder, hands it to the Director and takes the result from the builder'] }),
            v.cls('bd-director', 'Director', { methods: ['constructHouse(builder)'], tip: ['director', 'Orchestrates the construction sequence by calling builder methods in order'] }),
            v.cls('bd-house-builder', 'HouseBuilder', { stereotype: 'interface', methods: declare, tip: ['house-builder', 'Abstract builder interface declaring all construction steps'] })
        ], { gap: 110, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('bd-house', 'House', {
                    fields: [
                        { text: 'foundation =', live: 'bd-val-foundation', value: 'null' },
                        { text: 'walls =', live: 'bd-val-walls', value: 'null' },
                        { text: 'roof =', live: 'bd-val-roof', value: 'null' },
                        { text: 'interior =', live: 'bd-val-interior', value: 'null' }
                    ],
                    tip: ['house', 'Product assembled step by step — each property is set during construction']
                }),
                v.obj('bd-obj-house', ':House', { tip: ['obj-house', 'The House under construction, kept inside the builder'] })
            ]),
            v.col([
                v.cls('bd-wooden-builder', 'WoodenHouseBuilder', { fields: ['house: House'], methods: build, tip: ['wooden-builder', 'Builds a wooden house with log foundation, timber walls, shingle roof'] }),
                v.obj('bd-obj-builder', ':WoodenHouseBuilder', { tip: ['obj-builder', 'Instance of WoodenHouseBuilder created by the client'] })
            ], { gap: 48 }),    /* room for the plate of a step: the numbers of the director's calls stand over the builder */
            v.cls('bd-stone-builder', 'StoneHouseBuilder', { fields: ['house: House'], methods: build, tip: ['stone-builder', 'Builds a stone house with concrete foundation, stone walls, tile roof'] })
        ], { gap: 90 });
    },
    relations: [
        ['bd-client', 'bd-director', 'depend'],
        ['bd-director', 'bd-house-builder', 'depend'],
        ['bd-wooden-builder', 'bd-house-builder', 'implement'],
        ['bd-stone-builder', 'bd-house-builder', 'implement'],
        ['bd-wooden-builder', 'bd-house', 'compose']
    ],
    steps: [
        { elementId: 'bd-wooden-builder', label: 'new WoodenHouseBuilder()',
              description: 'The client creates a builder; the builder starts with an empty House inside', logType: 'CREATE', arrowFromId: 'bd-client', spawnId: ['bd-obj-builder', 'bd-obj-house'] },
        { elementId: 'bd-director', label: 'constructHouse(builder)',
              description: 'The client hands the builder to the Director, which knows the order of the steps', logType: 'REQUEST', arrowFromId: 'bd-client' },
        { elementId: 'bd-wooden-builder', label: 'buildFoundation()',
              description: 'Builder lays the foundation — log pilings for wooden house', logType: 'FLOW' },
        { elementId: 'bd-house', label: 'foundation',
              description: 'Product property "foundation" is now initialized', logType: 'PROPERTY', values: { 'bd-val-foundation': 'log pilings' } },
        { elementId: 'bd-wooden-builder', label: 'buildWalls()',
              description: 'Builder erects walls — timber frame with insulation', logType: 'FLOW', arrowFromId: 'bd-director' },
        { elementId: 'bd-house', label: 'walls',
              description: 'Product property "walls" is now initialized', logType: 'PROPERTY', noArrowFromPrev: true, values: { 'bd-val-walls': 'timber frame' } },
        { elementId: 'bd-wooden-builder', label: 'buildRoof()',
              description: 'Builder installs roof — wooden shingles', logType: 'FLOW', arrowFromId: 'bd-director' },
        { elementId: 'bd-house', label: 'roof',
              description: 'Product property "roof" is now initialized', logType: 'PROPERTY', noArrowFromPrev: true, values: { 'bd-val-roof': 'wooden shingles' } },
        { elementId: 'bd-wooden-builder', label: 'buildInterior()',
              description: 'Builder finishes interior — rustic wood paneling', logType: 'FLOW', arrowFromId: 'bd-director' },
        { elementId: 'bd-house', label: 'interior',
              description: 'Product property "interior" is now initialized', logType: 'PROPERTY', noArrowFromPrev: true, values: { 'bd-val-interior': 'rustic wood' } },
        { elementId: 'bd-wooden-builder', label: 'getResult()',
              description: 'The client asks its builder for the result — the Director never touches the product', logType: 'REQUEST', arrowFromId: 'bd-client' },
        { elementId: 'bd-client', label: 'return House',
              description: 'The finished House goes to the client; StoneHouseBuilder would give another house by the same steps', logType: 'RESPONSE', arrowFromId: 'bd-wooden-builder' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['builder'].codeExamples = {
    house: {
        php: `<?php
declare(strict_types=1);

readonly class House
{
    public function __construct(
        public string $foundation = '',
        public string $walls = '',
        public string $roof = '',
        public string $interior = '',
    ) {}
}

interface HouseBuilder
{
    public function buildFoundation(): static;
    public function buildWalls(): static;
    public function buildRoof(): static;
    public function buildInterior(): static;
    public function getResult(): House;
}

class WoodenHouseBuilder implements HouseBuilder
{
    private House $house;

    public function __construct() { $this->house = new House(); }
    public function buildFoundation(): static { $this->house = new House(foundation: 'Log pilings', walls: $this->house->walls, roof: $this->house->roof, interior: $this->house->interior); return $this; }
    public function buildWalls(): static      { $this->house = new House(foundation: $this->house->foundation, walls: 'Timber frame', roof: $this->house->roof, interior: $this->house->interior); return $this; }
    public function buildRoof(): static       { $this->house = new House(foundation: $this->house->foundation, walls: $this->house->walls, roof: 'Wooden shingles', interior: $this->house->interior); return $this; }
    public function buildInterior(): static   { $this->house = new House(foundation: $this->house->foundation, walls: $this->house->walls, roof: $this->house->roof, interior: 'Rustic wood'); return $this; }
    public function getResult(): House        { return $this->house; }
}

class StoneHouseBuilder implements HouseBuilder
{
    private House $house;

    public function __construct() { $this->house = new House(); }
    public function buildFoundation(): static { $this->house = new House(foundation: 'Concrete slab', walls: $this->house->walls, roof: $this->house->roof, interior: $this->house->interior); return $this; }
    public function buildWalls(): static      { $this->house = new House(foundation: $this->house->foundation, walls: 'Stone masonry', roof: $this->house->roof, interior: $this->house->interior); return $this; }
    public function buildRoof(): static       { $this->house = new House(foundation: $this->house->foundation, walls: $this->house->walls, roof: 'Clay tiles', interior: $this->house->interior); return $this; }
    public function buildInterior(): static   { $this->house = new House(foundation: $this->house->foundation, walls: $this->house->walls, roof: $this->house->roof, interior: 'Modern finish'); return $this; }
    public function getResult(): House        { return $this->house; }
}

class Director
{
    public function constructHouse(HouseBuilder $builder): void
    {
        $builder->buildFoundation()
                ->buildWalls()
                ->buildRoof()
                ->buildInterior();
    }
}

// Client
$builder = new WoodenHouseBuilder();
(new Director())->constructHouse($builder);
print_r($builder->getResult());`,

        go: `package main

import "fmt"

type House struct {
	Foundation string
	Walls      string
	Roof       string
	Interior   string
}

type HouseBuilder interface {
	BuildFoundation() HouseBuilder
	BuildWalls() HouseBuilder
	BuildRoof() HouseBuilder
	BuildInterior() HouseBuilder
	GetResult() House
}

type WoodenHouseBuilder struct{ house House }

func (b *WoodenHouseBuilder) BuildFoundation() HouseBuilder { b.house.Foundation = "Log pilings"; return b }
func (b *WoodenHouseBuilder) BuildWalls() HouseBuilder      { b.house.Walls = "Timber frame"; return b }
func (b *WoodenHouseBuilder) BuildRoof() HouseBuilder       { b.house.Roof = "Wooden shingles"; return b }
func (b *WoodenHouseBuilder) BuildInterior() HouseBuilder   { b.house.Interior = "Rustic wood"; return b }
func (b *WoodenHouseBuilder) GetResult() House              { return b.house }

type StoneHouseBuilder struct{ house House }

func (b *StoneHouseBuilder) BuildFoundation() HouseBuilder { b.house.Foundation = "Concrete slab"; return b }
func (b *StoneHouseBuilder) BuildWalls() HouseBuilder      { b.house.Walls = "Stone masonry"; return b }
func (b *StoneHouseBuilder) BuildRoof() HouseBuilder       { b.house.Roof = "Clay tiles"; return b }
func (b *StoneHouseBuilder) BuildInterior() HouseBuilder   { b.house.Interior = "Modern finish"; return b }
func (b *StoneHouseBuilder) GetResult() House              { return b.house }

// Director: knows the order of the steps, not the product
func ConstructHouse(b HouseBuilder) {
	b.BuildFoundation().BuildWalls().BuildRoof().BuildInterior()
}

func main() {
	builder := &WoodenHouseBuilder{}
	ConstructHouse(builder)
	fmt.Printf("%+v\\n", builder.GetResult())
}`,

        python: `from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Self, override


@dataclass(slots=True)
class House:
    foundation: str = ""
    walls: str = ""
    roof: str = ""
    interior: str = ""


class HouseBuilder(ABC):
    @abstractmethod
    def build_foundation(self) -> Self: ...
    @abstractmethod
    def build_walls(self) -> Self: ...
    @abstractmethod
    def build_roof(self) -> Self: ...
    @abstractmethod
    def build_interior(self) -> Self: ...
    @abstractmethod
    def get_result(self) -> House: ...


class WoodenHouseBuilder(HouseBuilder):
    def __init__(self) -> None:
        self._house = House()

    @override
    def build_foundation(self) -> Self: self._house.foundation = "Log pilings"; return self
    @override
    def build_walls(self) -> Self:      self._house.walls = "Timber frame"; return self
    @override
    def build_roof(self) -> Self:       self._house.roof = "Wooden shingles"; return self
    @override
    def build_interior(self) -> Self:   self._house.interior = "Rustic wood"; return self
    @override
    def get_result(self) -> House:      return self._house


class StoneHouseBuilder(HouseBuilder):
    def __init__(self) -> None:
        self._house = House()

    @override
    def build_foundation(self) -> Self: self._house.foundation = "Concrete slab"; return self
    @override
    def build_walls(self) -> Self:      self._house.walls = "Stone masonry"; return self
    @override
    def build_roof(self) -> Self:       self._house.roof = "Clay tiles"; return self
    @override
    def build_interior(self) -> Self:   self._house.interior = "Modern finish"; return self
    @override
    def get_result(self) -> House:      return self._house


class Director:
    def construct_house(self, builder: HouseBuilder) -> None:
        builder.build_foundation().build_walls().build_roof().build_interior()


# Client
builder = WoodenHouseBuilder()
Director().construct_house(builder)
print(builder.get_result())`,

        rust: `use std::fmt;

struct House {
    foundation: String,
    walls: String,
    roof: String,
    interior: String,
}

impl fmt::Display for House {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}, {}, {}, {}", self.foundation, self.walls, self.roof, self.interior)
    }
}

trait HouseBuilder {
    fn build_foundation(&mut self) -> &mut Self;
    fn build_walls(&mut self) -> &mut Self;
    fn build_roof(&mut self) -> &mut Self;
    fn build_interior(&mut self) -> &mut Self;
    fn get_result(self) -> House;
}

struct WoodenHouseBuilder { house: House }

impl WoodenHouseBuilder {
    fn new() -> Self {
        Self { house: House {
            foundation: String::new(), walls: String::new(),
            roof: String::new(), interior: String::new(),
        }}
    }
}

impl HouseBuilder for WoodenHouseBuilder {
    fn build_foundation(&mut self) -> &mut Self { self.house.foundation = "Log pilings".into(); self }
    fn build_walls(&mut self) -> &mut Self      { self.house.walls = "Timber frame".into(); self }
    fn build_roof(&mut self) -> &mut Self       { self.house.roof = "Wooden shingles".into(); self }
    fn build_interior(&mut self) -> &mut Self   { self.house.interior = "Rustic wood".into(); self }
    fn get_result(self) -> House                { self.house }
}

// Director: knows the order of the steps, not the product
fn construct_house<B: HouseBuilder>(builder: &mut B) {
    builder.build_foundation().build_walls().build_roof().build_interior();
}

fn main() {
    let mut builder = WoodenHouseBuilder::new();
    construct_house(&mut builder);
    println!("{}", builder.get_result());
}`
    }
}
