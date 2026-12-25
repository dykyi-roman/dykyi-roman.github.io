/* ===== Memento Pattern ===== */

PV.patterns['memento'] = {};

PV.patterns['memento'].modes = [
    { id: 'editor', label: 'Text Editor', desc: 'An Editor (originator) creates EditorState snapshots (mementos) that are stored in a History (caretaker). The editor can type text, save snapshots, and restore previous states for undo functionality.' }
];

PV.patterns['memento'].depRules = [
    { name: 'Editor (Originator)', role: 'Creates and restores from state snapshots' },
    { name: 'EditorState (Memento)', role: 'Immutable snapshot of editor content' },
    { name: 'History (Caretaker)', role: 'Stores and manages the memento stack' }
];

PV.patterns['memento'].details = {
    editor: {
        principles: [
            'Encapsulation preserved: the memento stores state without exposing the originator\'s internals',
            'Single Responsibility: the originator manages state, the caretaker manages history',
            'Immutable snapshots: memento objects are immutable once created, ensuring integrity',
            'Separation of concerns: undo logic is in the caretaker, not the originator',
            'State externalization: the originator\'s state is externalized without violating encapsulation'
        ],
        concepts: [
            { term: 'Originator', definition: 'The Editor that creates mementos containing snapshots of its current state and can restore from them.' },
            { term: 'Memento', definition: 'EditorState — an immutable snapshot of the editor\'s content at a specific point in time.' },
            { term: 'Caretaker', definition: 'History — stores and manages a stack of mementos without examining or modifying their contents.' },
            { term: 'Snapshot', definition: 'A frozen copy of the originator\'s state that can be used to restore the originator later.' }
        ],
        tradeoffs: {
            pros: [
                'Provides undo/redo without exposing implementation details',
                'Preserves encapsulation — only the originator accesses its own state',
                'Simplifies the originator by offloading history management to the caretaker',
                'Snapshots can be serialized for persistence or network transfer'
            ],
            cons: [
                'Can consume significant memory if mementos are large or created frequently',
                'Caretaker must manage memento lifecycle to avoid memory leaks',
                'In some languages, ensuring memento immutability requires extra effort',
                'Frequent snapshots of complex objects can impact performance'
            ],
            whenToUse: 'Use when you need to provide undo/redo functionality, when you need to save and restore object state without violating encapsulation, or when direct access to an object\'s state would expose implementation details.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('memento', 'editor', {
    request: 'Save and restore via Memento pattern',

    view: function(v) {
        return v.row([
            v.cls('me-history', 'History', {
                fields: [{ text: 'states =', live: 'me-val-states', value: '[ ]' }],
                methods: ['push(state)', 'pop(): EditorState'],
                tip: ['history', 'History (caretaker) maintains a stack of saved states']
            }),
            v.cls('me-client', 'Client', { methods: ['main()'], tip: ['client', 'Decides when to save and when to undo'] }),
            v.cls('me-editor', 'Editor', {
                fields: [{ text: 'content =', live: 'me-val-content', value: '""' }],
                methods: ['type(text)', 'save(): EditorState', 'restore(state)'],
                tip: ['editor', 'Editor (originator) creates and restores from state snapshots']
            })
        ], { gap: 160, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('me-memento', 'EditorState', { fields: ['content: string', 'timestamp: DateTime'], methods: ['getContent(): string', 'getTimestamp(): DateTime'], tip: ['memento', 'EditorState stores an immutable snapshot of editor content'] }),
                v.obj('me-obj-state', ':EditorState("Hello")', { tip: ['obj-state1', 'Snapshot of editor content: "Hello"'] })
            ])
        ], { style: 'margin-top:80px' });
    },
    relations: [
        ['me-client', 'me-history', 'depend'],
        ['me-client', 'me-editor', 'depend'],
        ['me-history', 'me-memento', 'aggregate'],
        ['me-editor', 'me-memento', 'depend']
    ],
    steps: [
        { elementId: 'me-editor', label: 'type("Hello")',
              description: 'The first text is typed', logType: 'REQUEST', arrowFromId: 'me-client', values: { 'me-val-content': '"Hello"' } },
        { elementId: 'me-editor', label: 'save()',
              description: 'Before the next change the client asks for a snapshot', logType: 'REQUEST', arrowFromId: 'me-client' },
        { elementId: 'me-obj-state', label: 'new EditorState("Hello")',
              description: 'Only the editor knows its private state, so it builds the memento itself', logType: 'CREATE', spawnId: 'me-obj-state' },
        { elementId: 'me-history', label: 'push(state)',
              description: 'History keeps the snapshot and never looks inside', logType: 'REQUEST', arrowFromId: 'me-client', values: { 'me-val-states': '[ "Hello" ]' } },
        { elementId: 'me-editor', label: 'type(" World")',
              description: 'The content changes, the snapshot does not', logType: 'REQUEST', arrowFromId: 'me-client', values: { 'me-val-content': '"Hello World"' } },
        { elementId: 'me-history', label: 'pop()',
              description: 'Undo: the client asks for the last snapshot', logType: 'REQUEST', arrowFromId: 'me-client' },
        { elementId: 'me-client', label: 'return state',
              description: 'It is taken off the stack', logType: 'RESPONSE', values: { 'me-val-states': '[ ]' } },
        { elementId: 'me-editor', label: 'restore(state)',
              description: 'The client hands it back to the editor', logType: 'REQUEST', arrowFromId: 'me-client' },
        { elementId: 'me-obj-state', label: 'state.getContent()',
              description: 'The editor reads the snapshot: the content is "Hello" again', logType: 'FLOW', values: { 'me-val-content': '"Hello"' } }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['memento'].codeExamples = {
    editor: {
        php: `<?php
declare(strict_types=1);

readonly class EditorState
{
    public function __construct(
        private string $content,
        private \\DateTimeImmutable $timestamp,
    ) {}

    public function getContent(): string
    {
        return $this->content;
    }

    public function getTimestamp(): \\DateTimeImmutable
    {
        return $this->timestamp;
    }
}

class Editor
{
    private string $content = '';

    public function type(string $text): void
    {
        $this->content .= $text;
    }

    public function getContent(): string
    {
        return $this->content;
    }

    public function save(): EditorState
    {
        return new EditorState($this->content, new \\DateTimeImmutable());
    }

    public function restore(EditorState $state): void
    {
        $this->content = $state->getContent();
    }
}

class History
{
    /** @var list<EditorState> */
    private array $states = [];

    public function push(EditorState $state): void
    {
        $this->states[] = $state;
    }

    public function pop(): EditorState
    {
        if (empty($this->states)) {
            throw new \\RuntimeException('History is empty');
        }

        return array_pop($this->states);
    }
}

// Client
$editor = new Editor();
$history = new History();

$editor->type('Hello');
$history->push($editor->save()); // a snapshot before the next change
echo $editor->getContent(), PHP_EOL; // "Hello"

$editor->type(' World');
echo $editor->getContent(), PHP_EOL; // "Hello World"

// Undo
$editor->restore($history->pop());
echo $editor->getContent(), PHP_EOL; // "Hello"`,

        go: `package main

import (
	"fmt"
	"time"
)

type EditorState struct {
	content   string
	timestamp time.Time
}

func NewEditorState(content string) EditorState {
	return EditorState{content: content, timestamp: time.Now()}
}

func (s EditorState) GetContent() string { return s.content }

type Editor struct {
	content string
}

func (e *Editor) Type(text string) {
	e.content += text
}

func (e *Editor) GetContent() string {
	return e.content
}

func (e *Editor) Save() EditorState {
	return NewEditorState(e.content)
}

func (e *Editor) Restore(state EditorState) {
	e.content = state.GetContent()
}

type History struct {
	states []EditorState
}

func (h *History) Push(state EditorState) {
	h.states = append(h.states, state)
}

func (h *History) Pop() (EditorState, error) {
	if len(h.states) == 0 {
		return EditorState{}, fmt.Errorf("history is empty")
	}
	last := h.states[len(h.states)-1]
	h.states = h.states[:len(h.states)-1]
	return last, nil
}

func main() {
	editor := &Editor{}
	history := &History{}

	editor.Type("Hello")
	history.Push(editor.Save()) // a snapshot before the next change
	fmt.Println(editor.GetContent()) // "Hello"

	editor.Type(" World")
	fmt.Println(editor.GetContent()) // "Hello World"

	// Undo
	state, err := history.Pop()
	if err != nil {
		fmt.Println(err)
		return
	}
	editor.Restore(state)
	fmt.Println(editor.GetContent()) // "Hello"
}`,

        python: `from dataclasses import dataclass, field
from datetime import datetime


@dataclass(frozen=True, slots=True)
class EditorState:
    content: str
    timestamp: datetime = field(default_factory=datetime.now)

    def get_content(self) -> str:
        return self.content


class Editor:
    def __init__(self) -> None:
        self._content: str = ""

    def type(self, text: str) -> None:
        self._content += text

    @property
    def content(self) -> str:
        return self._content

    def save(self) -> EditorState:
        return EditorState(content=self._content)

    def restore(self, state: EditorState) -> None:
        self._content = state.get_content()


class History:
    def __init__(self) -> None:
        self._states: list[EditorState] = []

    def push(self, state: EditorState) -> None:
        self._states.append(state)

    def pop(self) -> EditorState:
        if not self._states:
            raise RuntimeError("History is empty")
        return self._states.pop()


# Client
editor = Editor()
history = History()

editor.type("Hello")
history.push(editor.save())  # a snapshot before the next change
print(editor.content)  # "Hello"

editor.type(" World")
print(editor.content)  # "Hello World"

# Undo
editor.restore(history.pop())
print(editor.content)  # "Hello"`,

        rust: `use std::time::Instant;

#[derive(Clone)]
struct EditorState {
    content: String,
    timestamp: Instant,
}

impl EditorState {
    fn new(content: &str) -> Self {
        Self {
            content: content.to_string(),
            timestamp: Instant::now(),
        }
    }

    fn get_content(&self) -> &str {
        &self.content
    }
}

struct Editor {
    content: String,
}

impl Editor {
    fn new() -> Self {
        Self { content: String::new() }
    }

    fn type_text(&mut self, text: &str) {
        self.content.push_str(text);
    }

    fn get_content(&self) -> &str {
        &self.content
    }

    fn save(&self) -> EditorState {
        EditorState::new(&self.content)
    }

    fn restore(&mut self, state: &EditorState) {
        self.content = state.get_content().to_string();
    }
}

struct History {
    states: Vec<EditorState>,
}

impl History {
    fn new() -> Self {
        Self { states: Vec::new() }
    }

    fn push(&mut self, state: EditorState) {
        self.states.push(state);
    }

    fn pop(&mut self) -> Option<EditorState> {
        self.states.pop()
    }
}

fn main() {
    let mut editor = Editor::new();
    let mut history = History::new();

    editor.type_text("Hello");
    history.push(editor.save()); // a snapshot before the next change
    println!("{}", editor.get_content()); // "Hello"

    editor.type_text(" World");
    println!("{}", editor.get_content()); // "Hello World"

    // Undo
    if let Some(state) = history.pop() {
        editor.restore(&state);
    }
    println!("{}", editor.get_content()); // "Hello"
}`
    }
};
