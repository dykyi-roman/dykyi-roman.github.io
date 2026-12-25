/* ===== Abstract Factory Pattern ===== */

PV.patterns['abstract-factory'] = {};

PV.patterns['abstract-factory'].modes = [
    { id: 'furniture', label: 'Furniture', desc: 'Furniture store: each style (Modern, Victorian) creates matching Chair, Table, and Sofa.' }
];

PV.patterns['abstract-factory'].depRules = [
    { name: 'Abstract Factory', role: 'Declares creation methods for each product in the family' },
    { name: 'Concrete Factory', role: 'Implements creation methods for a specific product family/variant' },
    { name: 'Abstract Product', role: 'Interface for a type of product' },
    { name: 'Concrete Product', role: 'Implements abstract product for a specific variant' },
    { name: 'Client', role: 'Uses factories and products through abstract interfaces only' }
];

PV.patterns['abstract-factory'].details = {
    furniture: {
        principles: [
            'Program to interfaces: client code depends only on FurnitureFactory, Chair, Table, and Sofa abstractions',
            'Product families guarantee consistency: ModernFurnitureFactory always produces matching modern products',
            'Open/Closed Principle: new furniture styles (e.g., ArtDeco) can be added without modifying existing code',
            'Single Responsibility: each concrete factory encapsulates creation logic for one product family',
            'Dependency Inversion: high-level client depends on abstractions, not concrete product classes'
        ],
        concepts: [
            { term: 'Product Family', definition: 'A set of related products (Chair + Table + Sofa) designed to work together in a specific style.' },
            { term: 'Abstract Factory', definition: 'Interface declaring creation methods for each product type, ensuring every family produces a full set.' },
            { term: 'Concrete Factory', definition: 'Implements creation methods to produce products of a specific variant (Modern, Victorian).' },
            { term: 'Variant Consistency', definition: 'Each factory guarantees all produced objects belong to the same family, preventing mismatched combinations.' },
            { term: 'Client Isolation', definition: 'Client receives a factory via constructor/config and never references concrete product classes directly.' }
        ],
        tradeoffs: {
            pros: [
                'Guarantees product family consistency — all objects from one factory match in style',
                'Isolates client from concrete classes — easy to swap entire families',
                'Follows Open/Closed Principle — adding new families requires no changes to existing code',
                'Centralizes creation logic — each factory is a single source of truth for its variant'
            ],
            cons: [
                'Adding a new product type (e.g., Lamp) requires changing all factory interfaces and implementations',
                'Increases number of classes significantly — each family multiplies the class count',
                'Can be over-engineered for simple scenarios with few product types',
                'Factory interfaces become rigid — hard to evolve without breaking existing families'
            ],
            whenToUse: 'When your system must create families of related objects that must be used together, and you want to enforce consistency across product variants without coupling client code to concrete classes.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('abstract-factory', 'furniture', {
    request: 'Client furnishes a room with two factories',

    view: function(v) {
        var create = ['createChair(): Chair', 'createTable(): Table', 'createSofa(): Sofa'];
        var declare = create.map(function(text) { return { text: text, abstract: true }; });
        return v.row([
            v.cls('af-modern-factory', 'ModernFurnitureFactory', { methods: create, tip: ['modern-factory', 'Concrete Factory: creates modern-style furniture'] }),
            v.col([
                v.cls('af-client', 'Client', { methods: ['furnish(factory)'], tip: ['client', 'Works with FurnitureFactory and the product interfaces, never with a concrete style'] }),
                v.cls('af-factory', 'FurnitureFactory', { stereotype: 'interface', methods: declare, tip: ['factory', 'Abstract Factory: declares creation methods for each product in the family'] })
            ], { gap: 50 }),
            v.cls('af-victorian-factory', 'VictorianFurnitureFactory', { methods: create, tip: ['victorian-factory', 'Concrete Factory: creates Victorian-style furniture'] })
        ], { gap: 80, style: 'align-items:flex-end' }) +
        v.row([
            v.col([
                v.cls('af-chair', 'Chair', { stereotype: 'interface', methods: [{ text: 'sitOn()', abstract: true }], tip: ['chair', 'Abstract Product: interface for chair objects'] }),
                v.row([
                    v.col([v.cls('af-modern-chair', 'ModernChair', { methods: ['sitOn()'], tip: ['modern-chair', 'Concrete Product: modern-style chair'] }), v.obj('af-obj-mchair', ':ModernChair', { tip: ['obj-mchair', 'Instance of ModernChair'] })]),
                    v.col([v.cls('af-victorian-chair', 'VictorianChair', { methods: ['sitOn()'], tip: ['victorian-chair', 'Concrete Product: Victorian-style chair'] }), v.obj('af-obj-vchair', ':VictorianChair', { tip: ['obj-vchair', 'Instance of VictorianChair'] })])
                ], { gap: 16 })
            ], { gap: 50 }),
            v.col([
                v.cls('af-table', 'Table', { stereotype: 'interface', methods: [{ text: 'putOn()', abstract: true }], tip: ['table', 'Abstract Product: interface for table objects'] }),
                v.row([
                    v.col([v.cls('af-modern-table', 'ModernTable', { methods: ['putOn()'], tip: ['modern-table', 'Concrete Product: modern-style table'] }), v.obj('af-obj-mtable', ':ModernTable', { tip: ['obj-mtable', 'Instance of ModernTable'] })]),
                    v.col([v.cls('af-victorian-table', 'VictorianTable', { methods: ['putOn()'], tip: ['victorian-table', 'Concrete Product: Victorian-style table'] }), v.obj('af-obj-vtable', ':VictorianTable', { tip: ['obj-vtable', 'Instance of VictorianTable'] })])
                ], { gap: 16 })
            ], { gap: 50 }),
            v.col([
                v.cls('af-sofa', 'Sofa', { stereotype: 'interface', methods: [{ text: 'lieOn()', abstract: true }], tip: ['sofa', 'Abstract Product: interface for sofa objects'] }),
                v.row([
                    v.col([v.cls('af-modern-sofa', 'ModernSofa', { methods: ['lieOn()'], tip: ['modern-sofa', 'Concrete Product: modern-style sofa'] }), v.obj('af-obj-msofa', ':ModernSofa', { tip: ['obj-msofa', 'Instance of ModernSofa'] })]),
                    v.col([v.cls('af-victorian-sofa', 'VictorianSofa', { methods: ['lieOn()'], tip: ['victorian-sofa', 'Concrete Product: Victorian-style sofa'] }), v.obj('af-obj-vsofa', ':VictorianSofa', { tip: ['obj-vsofa', 'Instance of VictorianSofa'] })])
                ], { gap: 16 })
            ], { gap: 50 })
        ], { gap: 24, cls: 'is-compact', style: 'margin-top:20px' });
    },
    relations: [
        ['af-modern-factory', 'af-factory', 'implement'],
        ['af-victorian-factory', 'af-factory', 'implement'],
        ['af-client', 'af-factory', 'depend'],
        ['af-modern-chair', 'af-chair', 'implement'],
        ['af-victorian-chair', 'af-chair', 'implement'],
        ['af-modern-table', 'af-table', 'implement'],
        ['af-victorian-table', 'af-table', 'implement'],
        ['af-modern-sofa', 'af-sofa', 'implement'],
        ['af-victorian-sofa', 'af-sofa', 'implement']
    ],
    steps: [
        { elementId: 'af-modern-factory', label: 'createChair()',
              description: 'The client was given ModernFurnitureFactory but knows it only as FurnitureFactory', logType: 'REQUEST', arrowFromId: 'af-client' },
        { elementId: 'af-modern-chair', label: 'new ModernChair()',
              description: 'ModernChair instance created', logType: 'CREATE', spawnId: 'af-obj-mchair' },
        { elementId: 'af-modern-table', label: 'new ModernTable()',
              description: 'createTable() on the same factory gives a table of the same style', logType: 'CREATE', spawnId: 'af-obj-mtable', arrowFromId: 'af-modern-factory' },
        { elementId: 'af-modern-sofa', label: 'new ModernSofa()',
              description: 'createSofa() completes the family', logType: 'CREATE', spawnId: 'af-obj-msofa', arrowFromId: 'af-modern-factory' },
        { elementId: 'af-client', label: 'return Chair, Table, Sofa',
              description: 'The client gets a matching set: one concrete factory cannot mix styles', logType: 'RESPONSE', arrowFromId: 'af-modern-factory' },
        { elementId: 'af-victorian-factory', label: 'createChair()',
              description: 'Now the client is given VictorianFurnitureFactory — its own code stays the same', logType: 'REQUEST', arrowFromId: 'af-client' },
        { elementId: 'af-victorian-chair', label: 'new VictorianChair()',
              description: 'VictorianChair instance created', logType: 'CREATE', spawnId: 'af-obj-vchair' },
        { elementId: 'af-victorian-table', label: 'new VictorianTable()',
              description: 'VictorianTable instance created', logType: 'CREATE', spawnId: 'af-obj-vtable', arrowFromId: 'af-victorian-factory' },
        { elementId: 'af-victorian-sofa', label: 'new VictorianSofa()',
              description: 'VictorianSofa instance created', logType: 'CREATE', spawnId: 'af-obj-vsofa', arrowFromId: 'af-victorian-factory' },
        { elementId: 'af-client', label: 'return Chair, Table, Sofa',
              description: 'The whole family changed together, by swapping one object', logType: 'RESPONSE', arrowFromId: 'af-victorian-factory' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['abstract-factory'].codeExamples = {
    furniture: {
        php: `<?php
declare(strict_types=1);

interface Chair  { public function sitOn(): string; }
interface Table  { public function putOn(): string; }
interface Sofa   { public function lieOn(): string; }

readonly class ModernChair implements Chair {
    public function sitOn(): string { return 'Sitting on modern chair'; }
}
readonly class ModernTable implements Table {
    public function putOn(): string { return 'Putting on modern table'; }
}
readonly class ModernSofa implements Sofa {
    public function lieOn(): string { return 'Lying on modern sofa'; }
}

readonly class VictorianChair implements Chair {
    public function sitOn(): string { return 'Sitting on Victorian chair'; }
}
readonly class VictorianTable implements Table {
    public function putOn(): string { return 'Putting on Victorian table'; }
}
readonly class VictorianSofa implements Sofa {
    public function lieOn(): string { return 'Lying on Victorian sofa'; }
}

interface FurnitureFactory
{
    public function createChair(): Chair;
    public function createTable(): Table;
    public function createSofa(): Sofa;
}

readonly class ModernFurnitureFactory implements FurnitureFactory
{
    public function createChair(): Chair { return new ModernChair(); }
    public function createTable(): Table { return new ModernTable(); }
    public function createSofa(): Sofa  { return new ModernSofa(); }
}

readonly class VictorianFurnitureFactory implements FurnitureFactory
{
    public function createChair(): Chair { return new VictorianChair(); }
    public function createTable(): Table { return new VictorianTable(); }
    public function createSofa(): Sofa  { return new VictorianSofa(); }
}

// Client
$factory = new ModernFurnitureFactory();
echo $factory->createChair()->sitOn();
echo $factory->createTable()->putOn();
echo $factory->createSofa()->lieOn();`,

        go: `package main

import "fmt"

type Chair interface{ SitOn() string }
type Table interface{ PutOn() string }
type Sofa interface{ LieOn() string }

type ModernChair struct{}
func (c ModernChair) SitOn() string { return "Sitting on modern chair" }

type ModernTable struct{}
func (t ModernTable) PutOn() string { return "Putting on modern table" }

type ModernSofa struct{}
func (s ModernSofa) LieOn() string { return "Lying on modern sofa" }

type VictorianChair struct{}
func (c VictorianChair) SitOn() string { return "Sitting on Victorian chair" }

type VictorianTable struct{}
func (t VictorianTable) PutOn() string { return "Putting on Victorian table" }

type VictorianSofa struct{}
func (s VictorianSofa) LieOn() string { return "Lying on Victorian sofa" }

type FurnitureFactory interface {
	CreateChair() Chair
	CreateTable() Table
	CreateSofa() Sofa
}

type ModernFurnitureFactory struct{}

func (f ModernFurnitureFactory) CreateChair() Chair { return ModernChair{} }
func (f ModernFurnitureFactory) CreateTable() Table { return ModernTable{} }
func (f ModernFurnitureFactory) CreateSofa() Sofa   { return ModernSofa{} }

type VictorianFurnitureFactory struct{}

func (f VictorianFurnitureFactory) CreateChair() Chair { return VictorianChair{} }
func (f VictorianFurnitureFactory) CreateTable() Table { return VictorianTable{} }
func (f VictorianFurnitureFactory) CreateSofa() Sofa   { return VictorianSofa{} }

func main() {
	var factory FurnitureFactory = ModernFurnitureFactory{}
	fmt.Println(factory.CreateChair().SitOn())
	fmt.Println(factory.CreateTable().PutOn())
	fmt.Println(factory.CreateSofa().LieOn())
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Chair(ABC):
    @abstractmethod
    def sit_on(self) -> str: ...

class Table(ABC):
    @abstractmethod
    def put_on(self) -> str: ...

class Sofa(ABC):
    @abstractmethod
    def lie_on(self) -> str: ...


class ModernChair(Chair):
    @override
    def sit_on(self) -> str: return "Sitting on modern chair"

class ModernTable(Table):
    @override
    def put_on(self) -> str: return "Putting on modern table"

class ModernSofa(Sofa):
    @override
    def lie_on(self) -> str: return "Lying on modern sofa"


class VictorianChair(Chair):
    @override
    def sit_on(self) -> str: return "Sitting on Victorian chair"

class VictorianTable(Table):
    @override
    def put_on(self) -> str: return "Putting on Victorian table"

class VictorianSofa(Sofa):
    @override
    def lie_on(self) -> str: return "Lying on Victorian sofa"


class FurnitureFactory(ABC):
    @abstractmethod
    def create_chair(self) -> Chair: ...
    @abstractmethod
    def create_table(self) -> Table: ...
    @abstractmethod
    def create_sofa(self) -> Sofa: ...


class ModernFurnitureFactory(FurnitureFactory):
    @override
    def create_chair(self) -> Chair: return ModernChair()
    @override
    def create_table(self) -> Table: return ModernTable()
    @override
    def create_sofa(self) -> Sofa:  return ModernSofa()


class VictorianFurnitureFactory(FurnitureFactory):
    @override
    def create_chair(self) -> Chair: return VictorianChair()
    @override
    def create_table(self) -> Table: return VictorianTable()
    @override
    def create_sofa(self) -> Sofa:  return VictorianSofa()


# Client
factory: FurnitureFactory = ModernFurnitureFactory()
print(factory.create_chair().sit_on())
print(factory.create_table().put_on())
print(factory.create_sofa().lie_on())`,

        rust: `trait Chair { fn sit_on(&self) -> &str; }
trait Table { fn put_on(&self) -> &str; }
trait Sofa  { fn lie_on(&self) -> &str; }

struct ModernChair;
impl Chair for ModernChair { fn sit_on(&self) -> &str { "Sitting on modern chair" } }
struct ModernTable;
impl Table for ModernTable { fn put_on(&self) -> &str { "Putting on modern table" } }
struct ModernSofa;
impl Sofa for ModernSofa { fn lie_on(&self) -> &str { "Lying on modern sofa" } }

struct VictorianChair;
impl Chair for VictorianChair { fn sit_on(&self) -> &str { "Sitting on Victorian chair" } }
struct VictorianTable;
impl Table for VictorianTable { fn put_on(&self) -> &str { "Putting on Victorian table" } }
struct VictorianSofa;
impl Sofa for VictorianSofa { fn lie_on(&self) -> &str { "Lying on Victorian sofa" } }

trait FurnitureFactory {
    fn create_chair(&self) -> Box<dyn Chair>;
    fn create_table(&self) -> Box<dyn Table>;
    fn create_sofa(&self) -> Box<dyn Sofa>;
}

struct ModernFurnitureFactory;
impl FurnitureFactory for ModernFurnitureFactory {
    fn create_chair(&self) -> Box<dyn Chair> { Box::new(ModernChair) }
    fn create_table(&self) -> Box<dyn Table> { Box::new(ModernTable) }
    fn create_sofa(&self) -> Box<dyn Sofa>   { Box::new(ModernSofa) }
}

struct VictorianFurnitureFactory;
impl FurnitureFactory for VictorianFurnitureFactory {
    fn create_chair(&self) -> Box<dyn Chair> { Box::new(VictorianChair) }
    fn create_table(&self) -> Box<dyn Table> { Box::new(VictorianTable) }
    fn create_sofa(&self) -> Box<dyn Sofa>   { Box::new(VictorianSofa) }
}

fn main() {
    let factory: Box<dyn FurnitureFactory> = Box::new(ModernFurnitureFactory);
    println!("{}", factory.create_chair().sit_on());
    println!("{}", factory.create_table().put_on());
    println!("{}", factory.create_sofa().lie_on());
}`
    }
}
