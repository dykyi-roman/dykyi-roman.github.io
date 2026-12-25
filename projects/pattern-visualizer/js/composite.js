/* ===== Composite Pattern ===== */

PV.patterns['composite'] = {};

PV.patterns['composite'].modes = [
    { id: 'filesystem', label: 'File System', desc: 'Directory and File both implement FileSystemItem. Directories can contain Files and sub-directories, forming a tree. getSize() is called recursively — leaves return their size, composites sum their children. The client treats individual files and directories uniformly.' }
];

PV.patterns['composite'].depRules = [
    { name: 'Component (FileSystemItem)', role: 'Common interface for both leaves and composites' },
    { name: 'Leaf (File)', role: 'Has no children; implements operations directly' },
    { name: 'Composite (Directory)', role: 'Stores child components and delegates operations to them' },
    { name: 'Client', role: 'Works with all elements through the Component interface' }
];

PV.patterns['composite'].details = {
    filesystem: {
        principles: [
            'Compose objects into tree structures to represent part-whole hierarchies',
            'Let clients treat individual objects and compositions uniformly',
            'Recursive composition: composites contain components, which can themselves be composites',
            'Single interface for both leaf and composite operations',
            'Open/Closed Principle: new component types can be added without changing existing code'
        ],
        concepts: [
            { term: 'Component', definition: 'Interface (FileSystemItem) declaring operations common to both leaf and composite objects. Enables uniform treatment.' },
            { term: 'Leaf', definition: 'A File object with no children. Implements operations directly (returns its own size).' },
            { term: 'Composite', definition: 'A Directory that stores child components. Delegates operations to children and aggregates results (sums sizes).' },
            { term: 'Uniform Interface', definition: 'Client calls getSize() on any FileSystemItem without knowing if it is a File or Directory. The composite pattern makes tree traversal transparent.' }
        ],
        tradeoffs: {
            pros: [
                'Uniform treatment of individual objects and compositions',
                'Easy to add new component types — just implement the Component interface',
                'Simplifies client code that works with complex tree structures',
                'Recursive operations are natural and clean'
            ],
            cons: [
                'Can make the design overly general — hard to restrict which components can be children',
                'Type safety is reduced — client may try to add children to a leaf',
                'Traversal of large trees can be expensive without optimization',
                'Uniform interface may force leaf classes to implement irrelevant methods'
            ],
            whenToUse: 'Use when you want to represent part-whole hierarchies of objects, when you want clients to treat individual objects and compositions uniformly, or when the structure can be represented as a tree.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('composite', 'filesystem', {
    request: 'Calculate file system size via Composite',

    view: function(v) {
        return v.row([
            v.col([
                v.cls('cp-component', 'FileSystemItem', { stereotype: 'interface', methods: [{ text: 'getSize(): int', abstract: true }, { text: 'getName(): string', abstract: true }], tip: ['component', 'FileSystemItem interface — getSize() and getName() for files and directories'] }),
                v.row([
                    v.cls('cp-leaf', 'File', { fields: ['name: string', 'size: int'], methods: ['getSize(): int', 'getName(): string'], tip: ['leaf', 'File — leaf node with name and size, no children'] }),
                    v.cls('cp-composite', 'Directory', { fields: ['name: string', 'children: FileSystemItem[]'], methods: ['getSize(): int', 'getName(): string', 'add(item)', 'remove(item)'], tip: ['composite', 'Directory — composite node containing children, delegates getSize()'] })
                ], { gap: 30 })
            ], { gap: 90 }),
            v.col([
                v.cls('cp-client', 'Client', { methods: ['printSize(item)'], tip: ['client', 'Calls getSize() on any item in the same way'] }),
                v.obj('cp-obj-root', '/root :Directory', { visible: true, live: 'cp-val-root', value: '?', tip: ['obj-root', '/root directory — top-level composite'] }),
                v.row([
                    v.col([
                        v.obj('cp-obj-docs', '/root/docs :Directory', { visible: true, live: 'cp-val-docs', value: '?', tip: ['obj-docs', '/root/docs sub-directory'] }),
                        v.row([
                            v.obj('cp-obj-readme', 'readme.txt 1024', { visible: true, tip: ['obj-readme', 'readme.txt — 1024 bytes'] }),
                            v.obj('cp-obj-notes', 'notes.txt 512', { visible: true, tip: ['obj-notes', 'notes.txt — 512 bytes'] })
                        ], { gap: 28 })
                    ], { gap: 76 }),
                    v.obj('cp-obj-photo', 'photo.jpg 2048', { visible: true, tip: ['obj-photo', 'photo.jpg — 2048 bytes'] })
                ], { gap: 34 })
            ], { gap: 76 })
        ], { gap: 50 });
    },
    relations: [
        ['cp-leaf', 'cp-component', 'implement'],
        ['cp-composite', 'cp-component', 'implement', { shift: 14 }],
        ['cp-composite', 'cp-component', 'aggregate', { shift: -14 }],
        ['cp-client', 'cp-component', 'depend'],
        ['cp-obj-root', 'cp-obj-docs', 'link'],
        ['cp-obj-root', 'cp-obj-photo', 'link'],
        ['cp-obj-docs', 'cp-obj-readme', 'link'],
        ['cp-obj-docs', 'cp-obj-notes', 'link']
    ],
    steps: [
        { elementId: 'cp-obj-root', label: 'getSize()',
              description: 'The client asks one item for its size and does not care whether it is a file or a directory', logType: 'REQUEST', arrowFromId: 'cp-client' },
        { elementId: 'cp-obj-docs', label: 'getSize()',
              description: 'A directory has no size of its own, so it asks its children; the first one is a directory too', logType: 'FLOW' },
        { elementId: 'cp-obj-readme', label: 'getSize(): 1024',
              description: 'A leaf answers at once: File returns its size', logType: 'FLOW' },
        { elementId: 'cp-obj-notes', label: 'getSize(): 512',
              description: 'The second leaf answers the same call', logType: 'FLOW', arrowFromId: 'cp-obj-docs' },
        { elementId: 'cp-obj-root', label: 'return 1536',
              description: '/root/docs adds up its children: 1024 + 512', logType: 'RESPONSE', arrowFromId: 'cp-obj-docs', values: { 'cp-val-docs': '1536' } },
        { elementId: 'cp-obj-photo', label: 'getSize(): 2048',
              description: 'The next child of /root is a file', logType: 'FLOW' },
        { elementId: 'cp-client', label: 'return 3584',
              description: '/root returns 1536 + 2048: one call has walked the whole tree', logType: 'RESPONSE', arrowFromId: 'cp-obj-root', values: { 'cp-val-root': '3584' } }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['composite'].codeExamples = {
    filesystem: {
        php: `<?php
declare(strict_types=1);

namespace App; // PHP already has a global class Directory

interface FileSystemItem
{
    public function getSize(): int;
    public function getName(): string;
}

readonly class File implements FileSystemItem
{
    public function __construct(
        private string $name,
        private int $size,
    ) {}

    public function getSize(): int
    {
        return $this->size;
    }

    public function getName(): string
    {
        return $this->name;
    }
}

class Directory implements FileSystemItem
{
    /** @var FileSystemItem[] */
    private array $children = [];

    public function __construct(
        private readonly string $name,
    ) {}

    public function add(FileSystemItem $item): void
    {
        $this->children[] = $item;
    }

    public function remove(FileSystemItem $item): void
    {
        $this->children = array_values(
            array_filter($this->children, fn($c) => $c !== $item)
        );
    }

    public function getSize(): int
    {
        return array_sum(
            array_map(fn(FileSystemItem $c) => $c->getSize(), $this->children)
        );
    }

    public function getName(): string
    {
        return $this->name;
    }
}

// Client
$root = new Directory('/root');
$docs = new Directory('/root/docs');
$docs->add(new File('readme.txt', 1024));
$docs->add(new File('notes.txt', 512));
$root->add($docs);
$root->add(new File('photo.jpg', 2048));

echo $root->getSize(); // 3584`,

        go: `package main

import "fmt"

type FileSystemItem interface {
	GetSize() int
	GetName() string
}

type File struct {
	Name string
	Size int
}

func (f *File) GetSize() int    { return f.Size }
func (f *File) GetName() string { return f.Name }

type Directory struct {
	Name     string
	children []FileSystemItem
}

func (d *Directory) Add(item FileSystemItem)    { d.children = append(d.children, item) }

func (d *Directory) Remove(item FileSystemItem) {
	for i, c := range d.children {
		if c == item {
			d.children = append(d.children[:i], d.children[i+1:]...)
			return
		}
	}
}

func (d *Directory) GetSize() int {
	total := 0
	for _, c := range d.children {
		total += c.GetSize()
	}
	return total
}

func (d *Directory) GetName() string { return d.Name }

func main() {
	root := &Directory{Name: "/root"}
	docs := &Directory{Name: "/root/docs"}
	docs.Add(&File{Name: "readme.txt", Size: 1024})
	docs.Add(&File{Name: "notes.txt", Size: 512})
	root.Add(docs)
	root.Add(&File{Name: "photo.jpg", Size: 2048})

	fmt.Println(root.GetSize()) // 3584
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class FileSystemItem(ABC):
    @abstractmethod
    def get_size(self) -> int: ...

    @abstractmethod
    def get_name(self) -> str: ...


class File(FileSystemItem):
    def __init__(self, name: str, size: int) -> None:
        self._name = name
        self._size = size

    @override
    def get_size(self) -> int:
        return self._size

    @override
    def get_name(self) -> str:
        return self._name


class Directory(FileSystemItem):
    def __init__(self, name: str) -> None:
        self._name = name
        self._children: list[FileSystemItem] = []

    def add(self, item: FileSystemItem) -> None:
        self._children.append(item)

    def remove(self, item: FileSystemItem) -> None:
        self._children.remove(item)

    @override
    def get_size(self) -> int:
        return sum(c.get_size() for c in self._children)

    @override
    def get_name(self) -> str:
        return self._name


# Client
root = Directory("/root")
docs = Directory("/root/docs")
docs.add(File("readme.txt", 1024))
docs.add(File("notes.txt", 512))
root.add(docs)
root.add(File("photo.jpg", 2048))

print(root.get_size())  # 3584`,

        rust: `trait FileSystemItem {
    fn get_size(&self) -> usize;
    fn get_name(&self) -> &str;
}

struct File {
    name: String,
    size: usize,
}

impl File {
    fn new(name: &str, size: usize) -> Self {
        Self { name: name.to_string(), size }
    }
}

impl FileSystemItem for File {
    fn get_size(&self) -> usize { self.size }
    fn get_name(&self) -> &str  { &self.name }
}

struct Directory {
    name: String,
    children: Vec<Box<dyn FileSystemItem>>,
}

impl Directory {
    fn new(name: &str) -> Self {
        Self { name: name.to_string(), children: Vec::new() }
    }

    fn add(&mut self, item: Box<dyn FileSystemItem>) {
        self.children.push(item);
    }
}

impl FileSystemItem for Directory {
    fn get_size(&self) -> usize {
        self.children.iter().map(|c| c.get_size()).sum()
    }

    fn get_name(&self) -> &str { &self.name }
}

fn main() {
    let mut docs = Directory::new("/root/docs");
    docs.add(Box::new(File::new("readme.txt", 1024)));
    docs.add(Box::new(File::new("notes.txt", 512)));

    let mut root = Directory::new("/root");
    root.add(Box::new(docs));
    root.add(Box::new(File::new("photo.jpg", 2048)));

    println!("{}", root.get_size()); // 3584
}`
    }
};
