/* ===== Static Factory Pattern ===== */

PV.patterns['static-factory'] = {};

PV.patterns['static-factory'].modes = [
    { id: 'number', label: 'Number', desc: 'Number.of(value) inspects the input and returns an Integer, Float, or BigDecimal. Small integers are cached internally, so repeated calls for the same value return the same instance — a flyweight-like optimization that avoids redundant allocations.' }
];

PV.patterns['static-factory'].depRules = [
    { name: 'Static Factory', role: 'Provides named static methods to create instances, improving readability over constructors' },
    { name: 'Product', role: 'Objects created and optionally cached by the static factory methods' },
    { name: 'Cache', role: 'Internal storage enabling instance reuse for equivalent inputs' }
];

PV.patterns['static-factory'].details = {
    number: {
        principles: [
            'Named constructors: Number.of(value) is more expressive than new Number(value) — the method name communicates intent',
            'Caching and flyweight: small integers are cached internally, so of(42) called twice returns the same instance',
            'Subtype selection: the factory inspects the input and returns Integer, Float, or BigDecimal without the caller knowing',
            'Encapsulation of creation logic: the decision of which subclass to instantiate is hidden behind the static method',
            'No public constructors: clients cannot bypass the factory, ensuring all instances go through the controlled creation path'
        ],
        concepts: [
            { term: 'Static Factory Method', definition: 'A static method on a class that returns an instance of that class (or a subclass). Unlike constructors, static factory methods have names, can return cached instances, and can return subtypes.' },
            { term: 'Flyweight Caching', definition: 'Small integer values are cached in an internal Map. When of(42) is called again, the cached Integer(42) is returned instead of creating a new object — similar to the Flyweight pattern.' },
            { term: 'Type Inference', definition: 'The factory inspects the runtime value to determine the concrete type: int values become Integer, floating-point become Float, and very large or precise values become BigDecimal.' },
            { term: 'valueOf() Convention', definition: 'A common naming convention (from Java) where valueOf() converts a primitive to its wrapper type. Number.of() delegates to valueOf() for integer inputs.' }
        ],
        tradeoffs: {
            pros: [
                'Descriptive naming: Number.of(42) and Number.zero() are self-documenting, unlike new Number(42)',
                'Instance caching: frequently used values are shared, reducing memory allocation and GC pressure',
                'Can return subtypes: of() returns Integer, Float, or BigDecimal — constructors cannot do this',
                'Encapsulates creation logic: adding a new numeric type requires no client-side changes'
            ],
            cons: [
                'Not discoverable via new keyword: developers must know the static method names exist',
                'Cannot subclass a class that only provides static factory methods (no public constructor to call via super)',
                'Cache management adds complexity: cache invalidation, memory leaks, and thread safety must be considered',
                'Harder to identify in documentation: static methods blend in with other utility methods'
            ],
            whenToUse: 'Ideal for value types where instance caching benefits performance (small integers, enum-like values), when the return type should vary based on input, or when named construction methods improve API readability.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('static-factory', 'number', {
    request: 'Create numbers via static methods with caching',

    view: function(v) {
        return v.row([
            v.cls('sfn-client', 'Client', { methods: ['calculate()'], tip: ['client', 'Gets numbers only from the static methods of Number and never calls a constructor'] }),
            v.cls('sfn-number', 'Number', {
                stereotype: 'abstract',
                fields: [{ text: '-cache: Map<int, Integer> =', isStatic: true, live: 'sfn-val-cache', value: '{ }' }],
                methods: [
                    { text: '+of(value): Number', isStatic: true },
                    { text: '+valueOf(int): Integer', isStatic: true },
                    { text: '+zero(): Number', isStatic: true }
                ],
                tip: ['number', 'Static factory class with named creation methods — inspects input type and delegates to the appropriate subclass constructor']
            })
        ], { gap: 200, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('sfn-integer', 'Integer', { fields: ['value: int'], methods: ['#Integer(value)', 'intValue(): int'], tip: ['integer', 'Concrete product for whole number values — instances may be cached for small values'] }),
                v.obj('sfn-obj-int', ':Integer(42)', { tip: ['obj-int1', 'The only Integer(42): the first call creates it, the second one takes it from the cache'] })
            ]),
            v.col([
                v.cls('sfn-float', 'Float', { fields: ['value: float'], methods: ['#Float(value)', 'floatValue(): float'], tip: ['float', 'Concrete product for floating-point values — never cached, always a new instance'] }),
                v.obj('sfn-obj-float', ':Float(3.14)', { tip: ['obj-float1', 'Float instance — created fresh, not cached'] })
            ]),
            v.cls('sfn-bigdecimal', 'BigDecimal', { fields: ['value: string', 'scale: int'], methods: ['#BigDecimal(value)', 'precision(): int'], tip: ['bigdecimal', 'Concrete product for arbitrary-precision decimal values'] })
        ], { gap: 70 });
    },
    legend: { flow: ['ui.legend.static_call', 'Static method call'] },
    relations: [
        ['sfn-integer', 'sfn-number', 'inherit'],
        ['sfn-float', 'sfn-number', 'inherit'],
        ['sfn-bigdecimal', 'sfn-number', 'inherit'],
        ['sfn-client', 'sfn-number', 'depend']
    ],
    steps: [
        { elementId: 'sfn-number', label: 'Number.of(42)',
              description: 'Client calls Number.of(42)', logType: 'REQUEST', arrowFromId: 'sfn-client' },
        { elementId: 'sfn-number', label: 'valueOf(42)',
              description: 'int detected — delegate to valueOf(42)', logType: 'FLOW' },
        { elementId: 'sfn-number', label: 'cache[42]',
              description: 'Cache miss for key 42', logType: 'CACHE' },
        { elementId: 'sfn-integer', label: 'new Integer(42)',
              description: 'new Integer(42) — instantiate concrete product', logType: 'CREATE', spawnId: 'sfn-obj-int' },
        { elementId: 'sfn-number', label: 'cache[42] = :Integer',
              description: 'Cached: 42 -> Integer(42)', logType: 'CACHE', noArrowFromPrev: true, values: { 'sfn-val-cache': '{ 42 \u2192 :Integer }' } },
        { elementId: 'sfn-client', label: 'return :Integer(42)',
              description: 'Return Integer(42) as Number to client', logType: 'RESPONSE', arrowFromId: 'sfn-number' },
        { elementId: 'sfn-number', label: 'Number.of(42)',
              description: 'Client calls Number.of(42) again', logType: 'REQUEST', arrowFromId: 'sfn-client' },
        { elementId: 'sfn-number', label: 'cache[42]',
              description: 'Cache HIT for key 42', logType: 'CACHE' },
        { elementId: 'sfn-client', label: 'return :Integer(42)',
              description: 'Return cached Integer(42) — same instance, no allocation', logType: 'RESPONSE', arrowFromId: 'sfn-number' },
        { elementId: 'sfn-number', label: 'Number.of(3.14)',
              description: 'Client calls Number.of(3.14)', logType: 'REQUEST', arrowFromId: 'sfn-client' },
        { elementId: 'sfn-float', label: 'new Float(3.14)',
              description: 'float detected — a new Float every time, floats are not cached', logType: 'CREATE', spawnId: 'sfn-obj-float' },
        { elementId: 'sfn-client', label: 'return :Float(3.14)',
              description: 'Return Float(3.14) as Number to client', logType: 'RESPONSE', arrowFromId: 'sfn-number' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['static-factory'].codeExamples = {
    number: {
        php: `<?php
declare(strict_types=1);

abstract class Number
{
    private static array $cache = [];

    public static function of(int|float|string $value): self
    {
        return match (true) {
            is_int($value)   => self::valueOf($value),
            is_float($value) => new FloatNumber($value),
            default          => new BigDecimal($value),
        };
    }

    public static function valueOf(int $value): Integer
    {
        return self::$cache[$value] ??= new Integer($value);
    }

    public static function zero(): self
    {
        return self::valueOf(0);
    }
}

final class Integer extends Number
{
    // Not public: only Number may create it
    protected function __construct(public readonly int $value) {}
    public function intValue(): int { return $this->value; }
}

// "Float" is a reserved class name in PHP
final class FloatNumber extends Number
{
    protected function __construct(public readonly float $value) {}
    public function floatValue(): float { return $this->value; }
}

final class BigDecimal extends Number
{
    protected function __construct(
        public readonly string $value,
        public readonly int $scale = 0,
    ) {}
    public function precision(): int { return strlen(str_replace(['-', '.'], '', $this->value)); }
}

// Client
$a = Number::of(42);        // Integer (created & cached)
$b = Number::of(42);        // Integer (same cached instance)
$c = Number::of(3.14);      // FloatNumber (new instance)
var_dump($a === $b);        // true`,

        go: `package main

import "fmt"

type Number interface {
	String() string
}

type Integer struct{ Value int }

func (i Integer) String() string { return fmt.Sprintf("Integer(%d)", i.Value) }

type Float struct{ Value float64 }

func (f Float) String() string { return fmt.Sprintf("Float(%g)", f.Value) }

type BigDecimal struct {
	Value string
	Scale int
}

func (b BigDecimal) String() string { return fmt.Sprintf("BigDecimal(%s)", b.Value) }

var cache = map[int]*Integer{}

func Of(value any) Number {
	switch v := value.(type) {
	case int:
		return ValueOf(v)
	case float64:
		return Float{Value: v}
	case string:
		return BigDecimal{Value: v}
	default:
		panic("unsupported type")
	}
}

func ValueOf(v int) *Integer {
	if cached, ok := cache[v]; ok {
		return cached
	}
	n := &Integer{Value: v}
	cache[v] = n
	return n
}

func Zero() Number { return ValueOf(0) }

func main() {
	a := Of(42)
	b := Of(42)
	c := Of(3.14)
	fmt.Println(a, b, c)
	fmt.Println(a == b) // true — same cached pointer
}`,

        python: `from abc import ABC
from dataclasses import dataclass
from typing import Self


class Number(ABC):
    _cache: dict[int, "Integer"] = {}

    @staticmethod
    def of(value: int | float | str) -> Self:
        if isinstance(value, int):
            return Number.value_of(value)
        if isinstance(value, float):
            return Float(value)
        return BigDecimal(str(value))

    @staticmethod
    def value_of(value: int) -> "Integer":
        if value not in Number._cache:
            Number._cache[value] = Integer(value)
        return Number._cache[value]

    @staticmethod
    def zero() -> Self:
        return Number.value_of(0)


@dataclass(slots=True, frozen=True)
class Integer(Number):
    value: int

    def int_value(self) -> int:
        return self.value


@dataclass(slots=True, frozen=True)
class Float(Number):
    value: float

    def float_value(self) -> float:
        return self.value


@dataclass(slots=True, frozen=True)
class BigDecimal(Number):
    value: str
    scale: int = 0

    def precision(self) -> int:
        return len(self.value)


# Client
a = Number.of(42)       # Integer (created & cached)
b = Number.of(42)       # Integer (same cached instance)
c = Number.of(3.14)     # Float (new instance)
print(a is b)           # True`,

        rust: `use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::fmt;

enum Number {
    Int(i64),
    Float(f64),
    Big(String),
}

impl fmt::Display for Number {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Int(v)   => write!(f, "Integer({v})"),
            Self::Float(v) => write!(f, "Float({v})"),
            Self::Big(v)   => write!(f, "BigDecimal({v})"),
        }
    }
}

static CACHE: LazyLock<Mutex<HashMap<i64, Number>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

impl Number {
    fn of_int(value: i64) -> &'static str {
        let mut cache = CACHE.lock().unwrap();
        if !cache.contains_key(&value) {
            cache.insert(value, Number::Int(value));
            "created"
        } else {
            "cached"
        }
    }

    fn of_float(value: f64) -> Self { Number::Float(value) }
    fn of_big(value: &str) -> Self { Number::Big(value.to_string()) }
    fn zero() -> &'static str { Self::of_int(0) }
}

fn main() {
    let status1 = Number::of_int(42);   // "created"
    let status2 = Number::of_int(42);   // "cached"
    let _float  = Number::of_float(3.14);
    println!("First call: {status1}, second call: {status2}");
}`
    }
}
