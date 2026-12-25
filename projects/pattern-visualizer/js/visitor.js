/* ===== Visitor Pattern ===== */

PV.patterns['visitor'] = {};

PV.patterns['visitor'].modes = [
    { id: 'export', label: 'Shape Export', desc: 'An XMLExportVisitor and JSONExportVisitor traverse a collection of shapes (Circle, Rectangle) via double dispatch. Each shape\'s accept(visitor) method calls the appropriate visit method, allowing new export formats to be added without modifying shape classes.' }
];

PV.patterns['visitor'].depRules = [
    { name: 'Client', role: 'Creates visitors, iterates shapes, and calls accept(visitor) on each' },
    { name: 'ExportVisitor (interface)', role: 'Declares visit methods for each shape type' },
    { name: 'XMLExportVisitor', role: 'Exports shapes to XML format' },
    { name: 'JSONExportVisitor', role: 'Exports shapes to JSON format' },
    { name: 'Shape (interface)', role: 'Declares accept(visitor) for double dispatch' },
    { name: 'Circle', role: 'Concrete shape with radius' },
    { name: 'Rectangle', role: 'Concrete shape with width and height' }
];

PV.patterns['visitor'].details = {
    export: {
        principles: [
            'Double dispatch: accept() calls the visitor\'s type-specific method, enabling polymorphism on both sides',
            'Open/Closed Principle: new operations (visitors) can be added without modifying element classes',
            'Single Responsibility: each visitor encapsulates one operation across all element types',
            'Separation of concerns: algorithms are separated from the objects they operate on',
            'Accumulation: visitors can gather state as they traverse the object structure'
        ],
        concepts: [
            { term: 'Client / Object Structure', definition: 'The client creates a visitor, holds a collection of elements (shapes), and iterates them calling accept(visitor) on each — driving the double dispatch process.' },
            { term: 'Visitor', definition: 'An interface declaring visit methods for each element type (visitCircle, visitRectangle). Each concrete visitor implements a specific operation.' },
            { term: 'Element', definition: 'Shape interface with accept(visitor) method. Each concrete element calls the appropriate visit method on the visitor.' },
            { term: 'Double Dispatch', definition: 'Two polymorphic calls: first on the element (accept), then on the visitor (visitX). This selects the correct method based on both types.' }
        ],
        tradeoffs: {
            pros: [
                'Easy to add new operations — just create a new visitor class',
                'Related operations are grouped in one visitor, not scattered across element classes',
                'Visitors can accumulate state while traversing the object structure',
                'Follows Single Responsibility — each visitor handles one concern'
            ],
            cons: [
                'Adding new element types requires updating all visitors',
                'Visitors may break encapsulation if they need access to element internals',
                'Double dispatch can be confusing and hard to debug',
                'Not suitable when element classes change frequently'
            ],
            whenToUse: 'Use when you need to perform many unrelated operations on objects in a structure and want to avoid polluting their classes, when the object structure rarely changes but new operations are added frequently, or when you want to accumulate state across a complex object structure.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('visitor', 'export', {
    request: 'Export shapes via Visitor pattern',

    view: function(v) {
        var visit = ['visitCircle(circle)', 'visitRectangle(rect)'];
        var declare = visit.map(function(text) { return { text: text, abstract: true }; });
        return v.row([
            v.cls('vi-shape', 'Shape', { stereotype: 'interface', methods: [{ text: 'accept(visitor)', abstract: true }], tip: ['shape', 'Shape interface — declares accept(visitor) for double dispatch'] }),
            v.cls('vi-client', 'Client', { methods: ['export(shapes)'], tip: ['client', 'Client — creates visitors, iterates shapes, and calls accept(visitor) on each'] }),
            v.cls('vi-visitor', 'ExportVisitor', { stereotype: 'interface', methods: declare, tip: ['visitor', 'ExportVisitor interface — one visit method for every type of shape'] })
        ], { gap: 170, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('vi-circle', 'Circle', { fields: ['+radius: float'], methods: ['accept(visitor)'], tip: ['circle', 'Circle shape with radius, implements accept(visitor)'] }),
                v.obj('vi-obj-circle', ':Circle(5)', { visible: true, tip: ['obj-circle', 'Circle instance after export'] })
            ], { gap: 81 }),
            v.col([
                v.cls('vi-rect', 'Rectangle', { fields: ['+width: float', '+height: float'], methods: ['accept(visitor)'], tip: ['rect', 'Rectangle shape with width and height, implements accept(visitor)'] }),
                v.obj('vi-obj-rect', ':Rectangle(10, 5)', { visible: true, tip: ['obj-rect', 'Rectangle instance after export'] })
            ], { gap: 60 }),
            v.col([
                v.cls('vi-xml', 'XMLExportVisitor', { methods: visit, tip: ['xml', 'XMLExportVisitor exports shapes to XML format'] }),
                v.obj('vi-obj-xml', ':XMLExportVisitor', { tip: ['obj-xml', 'Runtime XMLExportVisitor instance processing shapes'] })
            ], { gap: 94 }),
            v.col([
                v.cls('vi-json', 'JSONExportVisitor', { methods: visit, tip: ['json', 'JSONExportVisitor exports shapes to JSON format'] }),
                v.obj('vi-obj-json', ':JSONExportVisitor', { tip: ['obj-json', 'Runtime JSONExportVisitor instance — same traversal, different output'] })
            ], { gap: 94 })
        ], { gap: 46, style: 'margin:40px 0 34px' });
    },
    relations: [
        ['vi-client', 'vi-shape', 'depend'],
        ['vi-client', 'vi-visitor', 'depend'],
        ['vi-circle', 'vi-shape', 'implement'],
        ['vi-rect', 'vi-shape', 'implement'],
        ['vi-xml', 'vi-visitor', 'implement'],
        ['vi-json', 'vi-visitor', 'implement']
    ],
    steps: [
        { elementId: 'vi-obj-xml', label: 'new XMLExportVisitor()',
              description: 'The operation "export to XML" is an object of its own', logType: 'CREATE', arrowFromId: 'vi-client', spawnId: 'vi-obj-xml' },
        { elementId: 'vi-obj-circle', label: 'circle.accept(xml)',
              description: 'First dispatch: the call depends on the type of the shape', logType: 'REQUEST', arrowFromId: 'vi-client' },
        { elementId: 'vi-obj-xml', label: 'xml.visitCircle(this)',
              description: 'Second dispatch: the circle picks visitCircle() and passes itself', logType: 'FLOW' },
        { elementId: 'vi-client', label: 'return <circle r="5"/>',
              description: 'The circle returns what the visitor produced', logType: 'RESPONSE' },
        { elementId: 'vi-obj-rect', label: 'rectangle.accept(xml)',
              description: 'The same accept() on another shape', logType: 'REQUEST', arrowFromId: 'vi-client' },
        { elementId: 'vi-obj-xml', label: 'xml.visitRectangle(this)',
              description: 'The rectangle picks its own method: no instanceof anywhere', logType: 'FLOW' },
        { elementId: 'vi-client', label: 'return <rect w="10" h="5"/>',
              description: 'The XML export is complete', logType: 'RESPONSE' },
        { elementId: 'vi-obj-json', label: 'new JSONExportVisitor()',
              description: 'A new format is a new visitor; the shapes stay as they are', logType: 'CREATE', arrowFromId: 'vi-client', spawnId: 'vi-obj-json' },
        { elementId: 'vi-obj-circle', label: 'circle.accept(json)',
              description: 'The circle is asked with the same method', logType: 'REQUEST', arrowFromId: 'vi-client' },
        { elementId: 'vi-obj-json', label: 'json.visitCircle(this)',
              description: 'But it now reaches the JSON visitor', logType: 'FLOW' },
        { elementId: 'vi-client', label: 'return {"type":"circle","radius":5}',
              description: 'The result is JSON; the rectangle is exported in the same way', logType: 'RESPONSE' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['visitor'].codeExamples = {
    export: {
        php: `<?php
declare(strict_types=1);

interface Shape
{
    public function accept(ExportVisitor $visitor): string;
}

readonly class Circle implements Shape
{
    public function __construct(
        public float $radius,
    ) {}

    public function accept(ExportVisitor $visitor): string
    {
        return $visitor->visitCircle($this);
    }
}

readonly class Rectangle implements Shape
{
    public function __construct(
        public float $width,
        public float $height,
    ) {}

    public function accept(ExportVisitor $visitor): string
    {
        return $visitor->visitRectangle($this);
    }
}

interface ExportVisitor
{
    public function visitCircle(Circle $circle): string;
    public function visitRectangle(Rectangle $rectangle): string;
}

readonly class XMLExportVisitor implements ExportVisitor
{
    public function visitCircle(Circle $circle): string
    {
        return "<circle r=\\"{$circle->radius}\\"/>";
    }

    public function visitRectangle(Rectangle $rectangle): string
    {
        return "<rect w=\\"{$rectangle->width}\\" h=\\"{$rectangle->height}\\"/>";
    }
}

readonly class JSONExportVisitor implements ExportVisitor
{
    public function visitCircle(Circle $circle): string
    {
        return json_encode(['type' => 'circle', 'radius' => $circle->radius]);
    }

    public function visitRectangle(Rectangle $rectangle): string
    {
        return json_encode(['type' => 'rectangle', 'width' => $rectangle->width, 'height' => $rectangle->height]);
    }
}

// Client
$shapes = [new Circle(5.0), new Rectangle(10.0, 5.0)];

$xml = new XMLExportVisitor();
foreach ($shapes as $shape) {
    echo $shape->accept($xml) . PHP_EOL;
}
// <circle r="5"/>
// <rect w="10" h="5"/>

$json = new JSONExportVisitor();
foreach ($shapes as $shape) {
    echo $shape->accept($json) . PHP_EOL;
}
// {"type":"circle","radius":5}
// {"type":"rectangle","width":10,"height":5}`,

        go: `package main

import (
	"encoding/json"
	"fmt"
)

type Shape interface {
	Accept(v ExportVisitor) string
}

type Circle struct {
	Radius float64
}

func (c Circle) Accept(v ExportVisitor) string {
	return v.VisitCircle(c)
}

type Rectangle struct {
	Width, Height float64
}

func (r Rectangle) Accept(v ExportVisitor) string {
	return v.VisitRectangle(r)
}

type ExportVisitor interface {
	VisitCircle(c Circle) string
	VisitRectangle(r Rectangle) string
}

type XMLExportVisitor struct{}

func (x XMLExportVisitor) VisitCircle(c Circle) string {
	return fmt.Sprintf("<circle r=\\"%.0f\\"/>", c.Radius)
}

func (x XMLExportVisitor) VisitRectangle(r Rectangle) string {
	return fmt.Sprintf("<rect w=\\"%.0f\\" h=\\"%.0f\\"/>", r.Width, r.Height)
}

type JSONExportVisitor struct{}

func (j JSONExportVisitor) VisitCircle(c Circle) string {
	data, _ := json.Marshal(map[string]any{
		"type": "circle", "radius": c.Radius,
	})
	return string(data)
}

func (j JSONExportVisitor) VisitRectangle(r Rectangle) string {
	data, _ := json.Marshal(map[string]any{
		"type": "rectangle", "width": r.Width, "height": r.Height,
	})
	return string(data)
}

func main() {
	shapes := []Shape{Circle{Radius: 5}, Rectangle{Width: 10, Height: 5}}

	xml := XMLExportVisitor{}
	for _, s := range shapes {
		fmt.Println(s.Accept(xml))
	}

	jsonV := JSONExportVisitor{}
	for _, s := range shapes {
		fmt.Println(s.Accept(jsonV))
	}
}`,

        python: `from abc import ABC, abstractmethod
from dataclasses import dataclass
import json
from typing import override


class ExportVisitor(ABC):
    @abstractmethod
    def visit_circle(self, circle: "Circle") -> str: ...

    @abstractmethod
    def visit_rectangle(self, rect: "Rectangle") -> str: ...


class Shape(ABC):
    @abstractmethod
    def accept(self, visitor: ExportVisitor) -> str: ...


@dataclass(frozen=True, slots=True)
class Circle(Shape):
    radius: float

    @override
    def accept(self, visitor: ExportVisitor) -> str:
        return visitor.visit_circle(self)


@dataclass(frozen=True, slots=True)
class Rectangle(Shape):
    width: float
    height: float

    @override
    def accept(self, visitor: ExportVisitor) -> str:
        return visitor.visit_rectangle(self)


class XMLExportVisitor(ExportVisitor):
    @override
    def visit_circle(self, circle: Circle) -> str:
        return f'<circle r="{circle.radius}"/>'

    @override
    def visit_rectangle(self, rect: Rectangle) -> str:
        return f'<rect w="{rect.width}" h="{rect.height}"/>'


class JSONExportVisitor(ExportVisitor):
    @override
    def visit_circle(self, circle: Circle) -> str:
        return json.dumps({"type": "circle", "radius": circle.radius})

    @override
    def visit_rectangle(self, rect: Rectangle) -> str:
        return json.dumps({"type": "rectangle", "width": rect.width, "height": rect.height})


# Client
shapes: list[Shape] = [Circle(5.0), Rectangle(10.0, 5.0)]

xml = XMLExportVisitor()
for s in shapes:
    print(s.accept(xml))

json_v = JSONExportVisitor()
for s in shapes:
    print(s.accept(json_v))`,

        rust: `trait Shape {
    fn accept(&self, visitor: &dyn ExportVisitor) -> String;
}

struct Circle {
    radius: f64,
}

impl Shape for Circle {
    fn accept(&self, visitor: &dyn ExportVisitor) -> String {
        visitor.visit_circle(self)
    }
}

struct Rectangle {
    width: f64,
    height: f64,
}

impl Shape for Rectangle {
    fn accept(&self, visitor: &dyn ExportVisitor) -> String {
        visitor.visit_rectangle(self)
    }
}

trait ExportVisitor {
    fn visit_circle(&self, circle: &Circle) -> String;
    fn visit_rectangle(&self, rect: &Rectangle) -> String;
}

struct XMLExportVisitor;

impl ExportVisitor for XMLExportVisitor {
    fn visit_circle(&self, circle: &Circle) -> String {
        format!(r#"<circle r="{}"/>"#, circle.radius)
    }

    fn visit_rectangle(&self, rect: &Rectangle) -> String {
        format!(r#"<rect w="{}" h="{}"/>"#, rect.width, rect.height)
    }
}

struct JSONExportVisitor;

impl ExportVisitor for JSONExportVisitor {
    fn visit_circle(&self, circle: &Circle) -> String {
        format!(
            r#"{{"type":"circle","radius":{}}}"#,
            circle.radius
        )
    }

    fn visit_rectangle(&self, rect: &Rectangle) -> String {
        format!(
            r#"{{"type":"rectangle","width":{},"height":{}}}"#,
            rect.width, rect.height
        )
    }
}

fn main() {
    let shapes: Vec<Box<dyn Shape>> = vec![
        Box::new(Circle { radius: 5.0 }),
        Box::new(Rectangle { width: 10.0, height: 5.0 }),
    ];

    let xml = XMLExportVisitor;
    for s in &shapes {
        println!("{}", s.accept(&xml));
    }

    let json = JSONExportVisitor;
    for s in &shapes {
        println!("{}", s.accept(&json));
    }
}`
    }
};
