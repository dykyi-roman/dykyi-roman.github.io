/* ===== Command Pattern ===== */

PV.patterns['command'] = {};

PV.patterns['command'].modes = [
    { id: 'remote', label: 'Remote Control', desc: 'A RemoteControl (invoker) stores a Command object and executes it on button press. TurnOnCommand and TurnOffCommand encapsulate Light operations and support undo. The invoker is completely decoupled from the receiver.' }
];

PV.patterns['command'].depRules = [
    { name: 'RemoteControl (Invoker)', role: 'Stores and executes commands, maintains undo history' },
    { name: 'Command (interface)', role: 'Declares execute() and undo() methods' },
    { name: 'TurnOnCommand', role: 'Encapsulates turning a device on' },
    { name: 'TurnOffCommand', role: 'Encapsulates turning a device off' },
    { name: 'Light (Receiver)', role: 'The actual device being controlled' }
];

PV.patterns['command'].details = {
    remote: {
        principles: [
            'Encapsulate requests as objects: each command wraps a specific action with its parameters',
            'Decouple invoker from receiver: RemoteControl doesn\'t know about Light directly',
            'Command history enables undo/redo: executed commands are stored for reversal',
            'Single Responsibility: each command class handles one specific operation',
            'Open/Closed Principle: new commands can be added without modifying invoker or receiver'
        ],
        concepts: [
            { term: 'Command', definition: 'An interface declaring execute() and undo() methods. Each concrete command encapsulates an action and its receiver.' },
            { term: 'Invoker', definition: 'The RemoteControl that stores and triggers commands without knowing what they do or who handles them.' },
            { term: 'Receiver', definition: 'The Light object that knows how to perform the actual work (turnOn, turnOff).' },
            { term: 'Undo/Redo', definition: 'Commands stored in a history stack can be undone by calling their undo() method in reverse order.' }
        ],
        tradeoffs: {
            pros: [
                'Decouples the object that invokes the operation from the one that performs it',
                'Commands can be queued, logged, scheduled, and undone',
                'Supports macro commands — composite commands executing multiple actions',
                'Easy to add new commands without changing existing code'
            ],
            cons: [
                'Increases the number of classes — one class per command',
                'Can be overkill for simple operations without undo requirements',
                'Undo can be complex when commands have side effects on external systems',
                'Command parameters must be serializable if commands are persisted'
            ],
            whenToUse: 'Use when you want to parameterize objects with operations, queue or schedule operations for later execution, implement undo/redo functionality, or structure a system around high-level operations built from primitive ones.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('command', 'remote', {
    request: 'Execute and undo via Command pattern',

    view: function(v) {
        var methods = ['execute()', 'undo()'];
        var declare = methods.map(function(text) { return { text: text, abstract: true }; });
        return v.row([
            v.col([
                v.row([
                    v.cls('cm-client', 'Client', { methods: ['main()'], tip: ['client', 'Client creates receiver, commands, and wires them to the invoker'] }),
                    v.cls('cm-invoker', 'RemoteControl', {
                        fields: [{ text: 'command =', live: 'cm-val-command', value: 'null' }, { text: 'history =', live: 'cm-val-history', value: '[ ]' }],
                        methods: ['setCommand(command)', 'pressButton()', 'pressUndo()'],
                        tip: ['invoker', 'RemoteControl stores and executes commands, maintains undo history']
                    })
                ], { gap: 80, style: 'align-items:center' }),
                v.row([
                    v.obj('cm-obj-light', ':Light', { tip: ['obj-light', 'Runtime instance of Light with current state'] }),
                    v.obj('cm-obj-on', ':TurnOnCommand', { tip: ['obj-on', 'Runtime instance of TurnOnCommand in the history stack'] })
                ], { gap: 170 })
            ], { gap: 150 }),
            v.col([
                v.cls('cm-command', 'Command', { stereotype: 'interface', methods: declare, tip: ['command', 'Command interface — declares execute() and undo() methods'] }),
                v.row([
                    v.cls('cm-on', 'TurnOnCommand', { fields: ['light: Light'], methods: methods, tip: ['turnon', 'TurnOnCommand: execute() calls Light.turnOn(), undo() calls Light.turnOff()'] }),
                    v.cls('cm-off', 'TurnOffCommand', { fields: ['light: Light'], methods: methods, tip: ['turnoff', 'TurnOffCommand: execute() calls Light.turnOff(), undo() calls Light.turnOn()'] })
                ], { gap: 30 }),
                v.cls('cm-light', 'Light', { fields: [{ text: 'isOn: bool =', live: 'cm-val-on', value: 'false' }], methods: ['turnOn()', 'turnOff()'], tip: ['light', 'Light is the receiver: it does the actual work'] })
            ], { gap: 56 })
        ], { gap: 50 });
    },
    relations: [
        ['cm-client', 'cm-invoker', 'depend'],
        ['cm-invoker', 'cm-command', 'aggregate'],
        ['cm-on', 'cm-command', 'implement'],
        ['cm-off', 'cm-command', 'implement'],
        ['cm-on', 'cm-light', 'aggregate'],
        ['cm-off', 'cm-light', 'aggregate'],
        ['cm-obj-on', 'cm-obj-light', 'link']
    ],
    steps: [
        { elementId: 'cm-obj-light', label: 'new Light()',
              description: 'The receiver: the only object that can really switch the light', logType: 'CREATE', arrowFromId: 'cm-client', spawnId: 'cm-obj-light' },
        { elementId: 'cm-obj-on', label: 'new TurnOnCommand(light)',
              description: 'The request becomes an object that remembers its receiver', logType: 'CREATE', arrowFromId: 'cm-client', spawnId: 'cm-obj-on' },
        { elementId: 'cm-invoker', label: 'setCommand(turnOn)',
              description: 'The remote gets a Command and does not know what it does', logType: 'REQUEST', arrowFromId: 'cm-client', values: { 'cm-val-command': 'turnOn' } },
        { elementId: 'cm-invoker', label: 'pressButton()',
              description: 'The user presses the button', logType: 'REQUEST', arrowFromId: 'cm-client' },
        { elementId: 'cm-obj-on', label: 'command.execute()',
              description: 'The remote just runs whatever command it holds', logType: 'FLOW' },
        { elementId: 'cm-obj-light', label: 'light.turnOn()',
              description: 'The command calls the receiver: the light is on', logType: 'FLOW', values: { 'cm-val-on': 'true' } },
        { elementId: 'cm-invoker', label: 'history.push(command)',
              description: 'The executed command is kept, so it can be undone later', logType: 'PROPERTY', noArrowFromPrev: true, values: { 'cm-val-history': '[ turnOn ]' } },
        { elementId: 'cm-invoker', label: 'pressUndo()',
              description: 'The user wants the last action back', logType: 'REQUEST', arrowFromId: 'cm-client' },
        { elementId: 'cm-obj-on', label: 'history.pop().undo()',
              description: 'The remote takes the last command from the history and calls undo() on it', logType: 'FLOW', values: { 'cm-val-history': '[ ]' } },
        { elementId: 'cm-obj-light', label: 'light.turnOff()',
              description: 'TurnOnCommand itself knows its opposite: the light is off again', logType: 'FLOW', values: { 'cm-val-on': 'false' } }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['command'].codeExamples = {
    remote: {
        php: `<?php
declare(strict_types=1);

interface Command
{
    public function execute(): void;
    public function undo(): void;
}

class Light
{
    private bool $isOn = false;

    public function turnOn(): void
    {
        $this->isOn = true;
        echo "Light is ON\\n";
    }

    public function turnOff(): void
    {
        $this->isOn = false;
        echo "Light is OFF\\n";
    }

    public function isOn(): bool
    {
        return $this->isOn;
    }
}

readonly class TurnOnCommand implements Command
{
    public function __construct(private Light $light) {}

    public function execute(): void
    {
        $this->light->turnOn();
    }

    public function undo(): void
    {
        $this->light->turnOff();
    }
}

readonly class TurnOffCommand implements Command
{
    public function __construct(private Light $light) {}

    public function execute(): void
    {
        $this->light->turnOff();
    }

    public function undo(): void
    {
        $this->light->turnOn();
    }
}

class RemoteControl
{
    private ?Command $command = null;
    /** @var list<Command> */
    private array $history = [];

    public function setCommand(Command $command): void
    {
        $this->command = $command;
    }

    public function pressButton(): void
    {
        $this->command?->execute();
        if ($this->command !== null) {
            $this->history[] = $this->command;
        }
    }

    public function pressUndo(): void
    {
        $last = array_pop($this->history);
        $last?->undo();
    }
}

// Client
$light = new Light();
$remote = new RemoteControl();

$remote->setCommand(new TurnOnCommand($light));
$remote->pressButton();  // Light is ON
$remote->pressUndo();    // Light is OFF

$remote->setCommand(new TurnOffCommand($light));
$remote->pressButton();  // Light is OFF
$remote->pressUndo();    // Light is ON`,

        go: `package main

import "fmt"

type Command interface {
	Execute()
	Undo()
}

type Light struct {
	IsOn bool
}

func (l *Light) TurnOn() {
	l.IsOn = true
	fmt.Println("Light is ON")
}

func (l *Light) TurnOff() {
	l.IsOn = false
	fmt.Println("Light is OFF")
}

type TurnOnCommand struct {
	light *Light
}

func (c *TurnOnCommand) Execute() { c.light.TurnOn() }
func (c *TurnOnCommand) Undo()    { c.light.TurnOff() }

type TurnOffCommand struct {
	light *Light
}

func (c *TurnOffCommand) Execute() { c.light.TurnOff() }
func (c *TurnOffCommand) Undo()    { c.light.TurnOn() }

type RemoteControl struct {
	command Command
	history []Command
}

func (r *RemoteControl) SetCommand(cmd Command) {
	r.command = cmd
}

func (r *RemoteControl) PressButton() {
	if r.command != nil {
		r.command.Execute()
		r.history = append(r.history, r.command)
	}
}

func (r *RemoteControl) PressUndo() {
	if n := len(r.history); n > 0 {
		last := r.history[n-1]
		r.history = r.history[:n-1]
		last.Undo()
	}
}

func main() {
	light := &Light{}
	remote := &RemoteControl{}

	remote.SetCommand(&TurnOnCommand{light: light})
	remote.PressButton() // Light is ON
	remote.PressUndo()   // Light is OFF

	remote.SetCommand(&TurnOffCommand{light: light})
	remote.PressButton() // Light is OFF
	remote.PressUndo()   // Light is ON
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Command(ABC):
    @abstractmethod
    def execute(self) -> None: ...

    @abstractmethod
    def undo(self) -> None: ...


class Light:
    def __init__(self) -> None:
        self.is_on: bool = False

    def turn_on(self) -> None:
        self.is_on = True
        print("Light is ON")

    def turn_off(self) -> None:
        self.is_on = False
        print("Light is OFF")


class TurnOnCommand(Command):
    def __init__(self, light: Light) -> None:
        self._light = light

    @override
    def execute(self) -> None:
        self._light.turn_on()

    @override
    def undo(self) -> None:
        self._light.turn_off()


class TurnOffCommand(Command):
    def __init__(self, light: Light) -> None:
        self._light = light

    @override
    def execute(self) -> None:
        self._light.turn_off()

    @override
    def undo(self) -> None:
        self._light.turn_on()


class RemoteControl:
    def __init__(self) -> None:
        self._command: Command | None = None
        self._history: list[Command] = []

    def set_command(self, command: Command) -> None:
        self._command = command

    def press_button(self) -> None:
        if self._command is not None:
            self._command.execute()
            self._history.append(self._command)

    def press_undo(self) -> None:
        if self._history:
            last = self._history.pop()
            last.undo()


# Client
light = Light()
remote = RemoteControl()

remote.set_command(TurnOnCommand(light))
remote.press_button()  # Light is ON
remote.press_undo()    # Light is OFF

remote.set_command(TurnOffCommand(light))
remote.press_button()  # Light is OFF
remote.press_undo()    # Light is ON`,

        rust: `trait Command {
    fn execute(&self, light: &mut Light);
    fn undo(&self, light: &mut Light);
}

struct Light {
    is_on: bool,
}

impl Light {
    fn new() -> Self {
        Self { is_on: false }
    }

    fn turn_on(&mut self) {
        self.is_on = true;
        println!("Light is ON");
    }

    fn turn_off(&mut self) {
        self.is_on = false;
        println!("Light is OFF");
    }
}

struct TurnOnCommand;

impl Command for TurnOnCommand {
    fn execute(&self, light: &mut Light) {
        light.turn_on();
    }

    fn undo(&self, light: &mut Light) {
        light.turn_off();
    }
}

struct TurnOffCommand;

impl Command for TurnOffCommand {
    fn execute(&self, light: &mut Light) {
        light.turn_off();
    }

    fn undo(&self, light: &mut Light) {
        light.turn_on();
    }
}

struct RemoteControl {
    command: Option<Box<dyn Command>>,
    history: Vec<Box<dyn Command>>,
}

impl RemoteControl {
    fn new() -> Self {
        Self { command: None, history: Vec::new() }
    }

    fn set_command(&mut self, cmd: Box<dyn Command>) {
        self.command = Some(cmd);
    }

    fn press_button(&mut self, light: &mut Light) {
        if let Some(cmd) = self.command.take() {
            cmd.execute(light);
            self.history.push(cmd);
        }
    }

    fn press_undo(&mut self, light: &mut Light) {
        if let Some(cmd) = self.history.pop() {
            cmd.undo(light);
        }
    }
}

fn main() {
    let mut light = Light::new();
    let mut remote = RemoteControl::new();

    remote.set_command(Box::new(TurnOnCommand));
    remote.press_button(&mut light); // Light is ON
    remote.press_undo(&mut light);   // Light is OFF

    remote.set_command(Box::new(TurnOffCommand));
    remote.press_button(&mut light); // Light is OFF
    remote.press_undo(&mut light);   // Light is ON
}`
    }
}
