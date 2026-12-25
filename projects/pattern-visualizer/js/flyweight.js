/* ===== Flyweight Pattern ===== */

PV.patterns['flyweight'] = {};

PV.patterns['flyweight'].modes = [
    { id: 'forest', label: 'Forest Rendering', desc: 'TreeFactory shares TreeType objects (intrinsic state: name, color, texture) across many Tree instances (extrinsic state: x, y coordinates). When the factory receives a request for an existing type, it returns the cached object instead of creating a new one — drastically reducing memory usage.' }
];

PV.patterns['flyweight'].depRules = [
    { name: 'Flyweight (TreeType)', role: 'Stores intrinsic (shared) state that can be reused across contexts' },
    { name: 'FlyweightFactory (TreeFactory)', role: 'Creates and manages flyweight objects, ensuring sharing' },
    { name: 'Context (Tree)', role: 'Stores extrinsic (unique) state and references a flyweight' },
    { name: 'Client', role: 'Maintains references to flyweights and computes/stores extrinsic state' }
];

PV.patterns['flyweight'].details = {
    forest: {
        principles: [
            'Share common state (intrinsic) across multiple objects to reduce memory consumption',
            'Separate intrinsic state (shared, immutable) from extrinsic state (unique, context-dependent)',
            'Use a factory to manage flyweight instances and ensure sharing',
            'Flyweight objects must be immutable — their intrinsic state never changes after creation',
            'Trade computation for memory: extrinsic state is recalculated or passed in rather than stored'
        ],
        concepts: [
            { term: 'Intrinsic State', definition: 'Shared data stored inside the flyweight (TreeType: name, color, texture). Immutable and context-independent — the same across all trees of this type.' },
            { term: 'Extrinsic State', definition: 'Context-specific data stored outside the flyweight (Tree: x, y coordinates). Unique to each usage context and passed to the flyweight when needed.' },
            { term: 'Flyweight Factory', definition: 'Creates and caches flyweight objects (TreeFactory). Returns existing instances for repeated requests, ensuring maximum sharing.' },
            { term: 'Immutability', definition: 'Flyweight objects must be immutable to be safely shared. Any mutable state must be extrinsic and managed by the client or context.' }
        ],
        tradeoffs: {
            pros: [
                'Dramatically reduces memory usage when many objects share common state',
                'Flyweight factory ensures deduplication of shared state',
                'Immutable shared objects are inherently thread-safe',
                'Separating intrinsic/extrinsic state clarifies the data model'
            ],
            cons: [
                'Increased code complexity from splitting state into intrinsic and extrinsic',
                'CPU overhead from recalculating or passing extrinsic state on each use',
                'Debugging is harder when many objects reference the same flyweight',
                'Not beneficial when objects have little shared state'
            ],
            whenToUse: 'Use when an application creates a huge number of similar objects consuming significant memory, when most of the object state can be made extrinsic, and when the application does not depend on object identity.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('flyweight', 'forest', {
    request: 'Render forest with shared Flyweight objects',

    view: function(v) {
        return v.row([
            v.row([
                v.cls('fw-tree', 'Tree', { fields: ['x: int', 'y: int', 'type: TreeType'], methods: ['render(): string'], tip: ['context', 'Context: the unique part of a tree — its coordinates — plus a reference to the shared type'] }),
                v.cls('fw-client', 'Client', { methods: ['plantForest()'], tip: ['client', 'Client that plants trees using the factory'] })
            ], { gap: 30, style: 'align-items:center' }),
            v.row([
                v.cls('fw-factory', 'TreeFactory', {
                    fields: [{ text: 'cache: Map =', live: 'fw-val-cache', value: '{ }' }],
                    methods: ['getTreeType(...): TreeType'],
                    tip: ['factory', 'TreeFactory — caches and reuses TreeType flyweight objects']
                }),
                v.cls('fw-flyweight', 'TreeType', { fields: ['name: string', 'color: string', 'texture: string'], methods: ['render(x, y): string'], tip: ['flyweight', 'TreeType — shared intrinsic state (name, color, texture)'] })
            ], { gap: 30, style: 'align-items:center' })
        ], { gap: 100, style: 'align-items:center' }) +
        v.row([
            v.obj('fw-obj-tree1', ':Tree(10, 20)', { tip: ['obj-tree1', 'Tree at (10,20) referencing Oak TreeType'] }),
            v.obj('fw-obj-tree2', ':Tree(50, 70)', { tip: ['obj-tree2', 'Tree at (50,70) reusing same Oak TreeType'] }),
            v.obj('fw-obj-tree3', ':Tree(30, 40)', { tip: ['obj-tree3', 'Tree at (30,40) referencing Pine TreeType'] })
        ], { gap: 90, style: 'margin-top:70px' }) +
        v.row([
            v.obj('fw-obj-oak', ':TreeType("Oak")', { tip: ['obj-oak-type', 'Cached Oak TreeType flyweight instance'] }),
            v.obj('fw-obj-pine', ':TreeType("Pine")', { tip: ['obj-pine-type', 'Cached Pine TreeType flyweight instance'] })
        ], { gap: 130, style: 'margin-top:40px' });
    },
    relations: [
        ['fw-client', 'fw-tree', 'depend'],
        ['fw-client', 'fw-factory', 'depend'],
        ['fw-factory', 'fw-flyweight', 'aggregate'],
        ['fw-obj-tree1', 'fw-obj-oak', 'link'],
        ['fw-obj-tree2', 'fw-obj-oak', 'link'],
        ['fw-obj-tree3', 'fw-obj-pine', 'link']
    ],
    steps: [
        { elementId: 'fw-factory', label: 'getTreeType("Oak", ...)',
              description: 'The client is going to plant an oak at (10, 20) and asks the factory for its type', logType: 'REQUEST', arrowFromId: 'fw-client' },
        { elementId: 'fw-obj-oak', label: 'new TreeType("Oak", ...)',
              description: 'Not in the cache yet: the factory creates the flyweight and keeps it', logType: 'CREATE', spawnId: 'fw-obj-oak', values: { 'fw-val-cache': '{ Oak }' } },
        { elementId: 'fw-obj-tree1', label: 'new Tree(10, 20, oakType)',
              description: 'The Tree stores only its coordinates and a reference to the type', logType: 'CREATE', arrowFromId: 'fw-client', spawnId: 'fw-obj-tree1' },
        { elementId: 'fw-factory', label: 'getTreeType("Oak", ...)',
              description: 'Another oak, now at (50, 70)', logType: 'REQUEST', arrowFromId: 'fw-client' },
        { elementId: 'fw-factory', label: 'cache["Oak"]',
              description: 'Found: the factory returns the same TreeType, nothing is created', logType: 'CACHE' },
        { elementId: 'fw-obj-tree2', label: 'new Tree(50, 70, oakType)',
              description: 'The second tree points to the object the first one already uses', logType: 'CREATE', arrowFromId: 'fw-client', spawnId: 'fw-obj-tree2' },
        { elementId: 'fw-factory', label: 'getTreeType("Pine", ...)',
              description: 'A pine at (30, 40): a different name, color and texture', logType: 'REQUEST', arrowFromId: 'fw-client' },
        { elementId: 'fw-obj-pine', label: 'new TreeType("Pine", ...)',
              description: 'A new combination, so the factory creates a second flyweight', logType: 'CREATE', spawnId: 'fw-obj-pine', values: { 'fw-val-cache': '{ Oak, Pine }' } },
        { elementId: 'fw-obj-tree3', label: 'new Tree(30, 40, pineType)',
              description: 'Three trees share two types; with a million trees there would still be two', logType: 'CREATE', arrowFromId: 'fw-client', spawnId: 'fw-obj-tree3' },
        { elementId: 'fw-obj-oak', label: 'type.render(50, 70)',
              description: 'To draw itself, a Tree passes its own coordinates to the shared type', logType: 'FLOW', arrowFromId: 'fw-obj-tree2' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['flyweight'].codeExamples = {
    forest: {
        php: `<?php
declare(strict_types=1);

readonly class TreeType
{
    public function __construct(
        public string $name,
        public string $color,
        public string $texture,
    ) {}

    public function render(int $x, int $y): string
    {
        return "{$this->name} at ({$x},{$y}) [{$this->color}, {$this->texture}]";
    }
}

class TreeFactory
{
    /** @var array<string, TreeType> */
    private array $cache = [];

    public function getTreeType(string $name, string $color, string $texture): TreeType
    {
        $key = "{$name}_{$color}_{$texture}";

        return $this->cache[$key] ??= new TreeType($name, $color, $texture);
    }
}

class Tree
{
    public function __construct(
        private readonly int $x,
        private readonly int $y,
        private readonly TreeType $type,
    ) {}

    public function render(): string
    {
        return $this->type->render($this->x, $this->y);
    }
}

// Client
$factory = new TreeFactory();
$oakType = $factory->getTreeType('Oak', 'green', 'oak.png');

$tree1 = new Tree(10, 20, $oakType);
$tree2 = new Tree(50, 70, $factory->getTreeType('Oak', 'green', 'oak.png'));
$tree3 = new Tree(30, 40, $factory->getTreeType('Pine', 'dark-green', 'pine.png'));

echo $tree1->render(), PHP_EOL; // Oak at (10,20) [green, oak.png]
echo $tree2->render(), PHP_EOL; // Oak at (50,70) [green, oak.png]
echo $tree3->render(), PHP_EOL; // Pine at (30,40) [dark-green, pine.png]
var_dump($oakType === $factory->getTreeType('Oak', 'green', 'oak.png')); // true: same object from the cache`,

        go: `package main

import "fmt"

// TreeType — Flyweight (intrinsic state)
type TreeType struct {
	Name    string
	Color   string
	Texture string
}

func (t *TreeType) Render(x, y int) string {
	return fmt.Sprintf("%s at (%d,%d) [%s, %s]", t.Name, x, y, t.Color, t.Texture)
}

// TreeFactory — FlyweightFactory
type TreeFactory struct {
	cache map[string]*TreeType
}

func NewTreeFactory() *TreeFactory {
	return &TreeFactory{cache: make(map[string]*TreeType)}
}

func (f *TreeFactory) GetTreeType(name, color, texture string) *TreeType {
	key := name + "_" + color + "_" + texture
	if tt, ok := f.cache[key]; ok {
		return tt
	}
	tt := &TreeType{Name: name, Color: color, Texture: texture}
	f.cache[key] = tt
	return tt
}

// Tree — Context (extrinsic state)
type Tree struct {
	X, Y     int
	TreeType *TreeType
}

func (t *Tree) Render() string {
	return t.TreeType.Render(t.X, t.Y)
}

func main() {
	factory := NewTreeFactory()
	oakType := factory.GetTreeType("Oak", "green", "oak.png")

	tree1 := &Tree{X: 10, Y: 20, TreeType: oakType}
	tree2 := &Tree{X: 50, Y: 70, TreeType: factory.GetTreeType("Oak", "green", "oak.png")}
	tree3 := &Tree{X: 30, Y: 40, TreeType: factory.GetTreeType("Pine", "dark-green", "pine.png")}

	fmt.Println(tree1.Render()) // Oak at (10,20) [green, oak.png]
	fmt.Println(tree2.Render()) // Oak at (50,70) [green, oak.png]
	fmt.Println(tree3.Render()) // Pine at (30,40) [dark-green, pine.png]
	fmt.Println(oakType == tree2.TreeType) // true — same pointer
}`,

        python: `from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class TreeType:
    """Flyweight — stores intrinsic (shared) state."""
    name: str
    color: str
    texture: str

    def render(self, x: int, y: int) -> str:
        return f"{self.name} at ({x},{y}) [{self.color}, {self.texture}]"


class TreeFactory:
    """FlyweightFactory — caches and reuses TreeType objects."""

    def __init__(self) -> None:
        self._cache: dict[str, TreeType] = {}

    def get_tree_type(self, name: str, color: str, texture: str) -> TreeType:
        key = f"{name}_{color}_{texture}"
        if key not in self._cache:
            self._cache[key] = TreeType(name, color, texture)
        return self._cache[key]


@dataclass(slots=True)
class Tree:
    """Context — stores extrinsic (unique) state."""
    x: int
    y: int
    tree_type: TreeType

    def render(self) -> str:
        return self.tree_type.render(self.x, self.y)


# Client
factory = TreeFactory()
oak_type = factory.get_tree_type("Oak", "green", "oak.png")

tree1 = Tree(10, 20, oak_type)
tree2 = Tree(50, 70, factory.get_tree_type("Oak", "green", "oak.png"))
tree3 = Tree(30, 40, factory.get_tree_type("Pine", "dark-green", "pine.png"))

print(tree1.render())  # Oak at (10,20) [green, oak.png]
print(tree2.render())  # Oak at (50,70) [green, oak.png]
print(oak_type is tree2.tree_type)  # True — same object`,

        rust: `use std::collections::HashMap;
use std::fmt;
use std::rc::Rc;

/// Flyweight — stores intrinsic (shared) state.
#[derive(Debug, PartialEq, Eq, Hash)]
struct TreeType {
    name: String,
    color: String,
    texture: String,
}

impl TreeType {
    fn render(&self, x: i32, y: i32) -> String {
        format!("{} at ({},{}) [{}, {}]", self.name, x, y, self.color, self.texture)
    }
}

impl fmt::Display for TreeType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "TreeType({}, {}, {})", self.name, self.color, self.texture)
    }
}

/// FlyweightFactory — caches and reuses TreeType objects.
struct TreeFactory {
    cache: HashMap<String, Rc<TreeType>>,
}

impl TreeFactory {
    fn new() -> Self {
        Self { cache: HashMap::new() }
    }

    fn get_tree_type(&mut self, name: &str, color: &str, texture: &str) -> Rc<TreeType> {
        let key = format!("{name}_{color}_{texture}");
        self.cache
            .entry(key)
            .or_insert_with(|| {
                Rc::new(TreeType {
                    name: name.to_string(),
                    color: color.to_string(),
                    texture: texture.to_string(),
                })
            })
            .clone()
    }
}

/// Context — stores extrinsic (unique) state.
struct Tree {
    x: i32,
    y: i32,
    tree_type: Rc<TreeType>,
}

impl Tree {
    fn render(&self) -> String {
        self.tree_type.render(self.x, self.y)
    }
}

fn main() {
    let mut factory = TreeFactory::new();
    let oak_type = factory.get_tree_type("Oak", "green", "oak.png");

    let tree1 = Tree { x: 10, y: 20, tree_type: oak_type.clone() };
    let tree2 = Tree { x: 50, y: 70, tree_type: factory.get_tree_type("Oak", "green", "oak.png") };
    let tree3 = Tree { x: 30, y: 40, tree_type: factory.get_tree_type("Pine", "dark-green", "pine.png") };

    println!("{}", tree1.render()); // Oak at (10,20) [green, oak.png]
    println!("{}", tree2.render()); // Oak at (50,70) [green, oak.png]
    println!("{}", tree3.render()); // Pine at (30,40) [dark-green, pine.png]
    println!("{}", Rc::ptr_eq(&oak_type, &tree2.tree_type)); // true — same Rc
}`
    }
};
