/* ===== Bridge Pattern ===== */

PV.patterns['bridge'] = {};

PV.patterns['bridge'].modes = [
    { id: 'remote', label: 'Remote Control', desc: 'RemoteControl (abstraction) is separated from Device (implementation). AdvancedRemote extends the abstraction, while TV and Radio provide concrete implementations. The bridge allows both hierarchies to vary independently.' }
];

PV.patterns['bridge'].depRules = [
    { name: 'Abstraction (RemoteControl)', role: 'Defines the control interface and holds a reference to a Device' },
    { name: 'RefinedAbstraction (AdvancedRemote)', role: 'Extends the abstraction with additional operations' },
    { name: 'Implementor (Device)', role: 'Interface for implementation classes' },
    { name: 'ConcreteImplementor (TV, Radio)', role: 'Provide concrete implementations of the Device interface' }
];

PV.patterns['bridge'].details = {
    remote: {
        principles: [
            'Decouple an abstraction from its implementation so both can vary independently',
            'Prefer composition over inheritance — the abstraction holds a reference to the implementation',
            'Two orthogonal dimensions of change: abstraction hierarchy and implementation hierarchy',
            'Clients work with the abstraction and are unaware of the implementation details',
            'Open/Closed Principle: new abstractions and implementations can be added independently'
        ],
        concepts: [
            { term: 'Abstraction', definition: 'The high-level control layer (RemoteControl) that delegates work to the implementation. It defines the control interface used by clients.' },
            { term: 'Implementor', definition: 'Interface (Device) defining low-level operations. Concrete implementors (TV, Radio) provide platform-specific behavior.' },
            { term: 'Bridge', definition: 'The composition relationship between Abstraction and Implementor. The abstraction holds a reference to the implementation, forming a bridge.' },
            { term: 'Orthogonal Hierarchies', definition: 'Two independent class hierarchies that can be extended without affecting each other: remotes (basic, advanced) and devices (TV, radio).' }
        ],
        tradeoffs: {
            pros: [
                'Both hierarchies can be extended independently without modification',
                'Implementation can be switched at runtime',
                'Platform-specific code is isolated in implementor classes',
                'Reduces class explosion from m×n combinations to m+n'
            ],
            cons: [
                'Increased complexity from the extra abstraction layer',
                'Requires upfront identification of orthogonal dimensions',
                'Overkill for simple scenarios with a single implementation',
                'More indirection can make debugging harder'
            ],
            whenToUse: 'Use when you want to avoid a permanent binding between abstraction and implementation, when both abstraction and implementation should be extensible via subclassing, or when changes in implementation should not impact clients.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('bridge', 'remote', {
    request: 'Control device via Bridge pattern',

    view: function(v) {
        var device = ['enable()', 'disable()', 'isEnabled(): bool', 'getVolume(): int', 'setVolume(volume)'];
        var declare = device.map(function(text) { return { text: text, abstract: true }; });
        return v.row([
            v.cls('br-abstraction', 'RemoteControl', { fields: ['#device: Device'], methods: ['togglePower()', 'volumeUp()', 'volumeDown()'], tip: ['abstraction', 'RemoteControl — holds a Device reference and delegates operations'] }),
            v.cls('br-impl', 'Device', { stereotype: 'interface', methods: declare, tip: ['impl', 'Device interface — defines low-level operations for all devices'] })
        ], { gap: 230, style: 'align-items:center' }) +
        v.row([
            v.cls('br-client', 'Client', { methods: ['watchTv()'], tip: ['client', 'Picks a remote and a device, joins them and then uses only the remote'] }),
            v.col([
                v.cls('br-refined', 'AdvancedRemote', { methods: ['mute()'], tip: ['refined', 'AdvancedRemote — extends RemoteControl with mute() functionality'] }),
                v.obj('br-obj-remote', ':AdvancedRemote', { tip: ['obj-remote', 'Runtime :AdvancedRemote instance'] })
            ], { gap: 40 }),
            v.col([
                v.cls('br-tv', 'TV', {
                    fields: [{ text: 'on: bool =', live: 'br-val-on', value: 'false' }, { text: 'volume: int =', live: 'br-val-volume', value: '50' }],
                    methods: device,
                    tip: ['tv', 'TV — concrete implementor for television']
                }),
                v.obj('br-obj-tv', ':TV', { tip: ['obj-tv', 'Runtime :TV instance connected via bridge'] })
            ], { gap: 44 }),
            v.cls('br-radio', 'Radio', { fields: ['on: bool = false', 'volume: int = 30'], methods: device, tip: ['radio', 'Radio — concrete implementor for radio'] })
        ], { gap: 60 });
    },
    relations: [
        ['br-abstraction', 'br-impl', 'aggregate'],
        ['br-refined', 'br-abstraction', 'inherit'],
        ['br-tv', 'br-impl', 'implement'],
        ['br-radio', 'br-impl', 'implement'],
        ['br-client', 'br-abstraction', 'depend'],
        ['br-obj-remote', 'br-obj-tv', 'link']
    ],
    steps: [
        { elementId: 'br-obj-tv', label: 'new TV()',
              description: 'The implementation is created first and knows nothing about remotes', logType: 'CREATE', arrowFromId: 'br-client', spawnId: 'br-obj-tv' },
        { elementId: 'br-obj-remote', label: 'new AdvancedRemote(tv)',
              description: 'The remote receives the TV as a Device — this reference is the bridge', logType: 'CREATE', arrowFromId: 'br-client', spawnId: 'br-obj-remote' },
        { elementId: 'br-obj-remote', label: 'togglePower()',
              description: 'The client talks only to the remote; togglePower() comes from RemoteControl', logType: 'REQUEST', arrowFromId: 'br-client' },
        { elementId: 'br-obj-tv', label: 'device.enable()',
              description: 'The device was off, so the remote turns it on through the Device interface', logType: 'FLOW', values: { 'br-val-on': 'true' } },
        { elementId: 'br-obj-remote', label: 'mute()',
              description: 'mute() exists only in AdvancedRemote, and Device did not change for it', logType: 'REQUEST', arrowFromId: 'br-client' },
        { elementId: 'br-obj-tv', label: 'device.setVolume(0)',
              description: 'The same remote would work with a Radio: the two hierarchies grow separately', logType: 'FLOW', values: { 'br-val-volume': '0' } }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['bridge'].codeExamples = {
    remote: {
        php: `<?php
declare(strict_types=1);

interface Device
{
    public function enable(): void;
    public function disable(): void;
    public function setVolume(int $volume): void;
    public function getVolume(): int;
    public function isEnabled(): bool;
}

class TV implements Device
{
    private bool $on = false;
    private int $volume = 50;

    public function enable(): void    { $this->on = true; }
    public function disable(): void   { $this->on = false; }
    public function isEnabled(): bool  { return $this->on; }
    public function getVolume(): int   { return $this->volume; }
    public function setVolume(int $volume): void
    {
        $this->volume = max(0, min(100, $volume));
    }
}

class Radio implements Device
{
    private bool $on = false;
    private int $volume = 30;

    public function enable(): void    { $this->on = true; }
    public function disable(): void   { $this->on = false; }
    public function isEnabled(): bool  { return $this->on; }
    public function getVolume(): int   { return $this->volume; }
    public function setVolume(int $volume): void
    {
        $this->volume = max(0, min(100, $volume));
    }
}

class RemoteControl
{
    public function __construct(
        protected Device $device,
    ) {}

    public function togglePower(): void
    {
        $this->device->isEnabled()
            ? $this->device->disable()
            : $this->device->enable();
    }

    public function volumeUp(): void
    {
        $this->device->setVolume($this->device->getVolume() + 10);
    }

    public function volumeDown(): void
    {
        $this->device->setVolume($this->device->getVolume() - 10);
    }
}

class AdvancedRemote extends RemoteControl
{
    public function mute(): void
    {
        $this->device->setVolume(0);
    }
}

// Client
$tv = new TV();
$remote = new AdvancedRemote($tv);
$remote->togglePower();  // TV is ON
$remote->volumeUp();     // volume = 60
$remote->mute();         // volume = 0
printf("TV on=%s volume=%d\\n", var_export($tv->isEnabled(), true), $tv->getVolume());`,

        go: `package main

import "fmt"

type Device interface {
	Enable()
	Disable()
	IsEnabled() bool
	GetVolume() int
	SetVolume(vol int)
}

type TV struct {
	on     bool
	volume int
}

func NewTV() *TV                  { return &TV{volume: 50} }
func (t *TV) Enable()             { t.on = true }
func (t *TV) Disable()            { t.on = false }
func (t *TV) IsEnabled() bool     { return t.on }
func (t *TV) GetVolume() int      { return t.volume }
func (t *TV) SetVolume(vol int) {
	if vol < 0 { vol = 0 }
	if vol > 100 { vol = 100 }
	t.volume = vol
}

type Radio struct {
	on     bool
	volume int
}

func NewRadio() *Radio             { return &Radio{volume: 30} }
func (r *Radio) Enable()           { r.on = true }
func (r *Radio) Disable()          { r.on = false }
func (r *Radio) IsEnabled() bool   { return r.on }
func (r *Radio) GetVolume() int    { return r.volume }
func (r *Radio) SetVolume(vol int) {
	if vol < 0 { vol = 0 }
	if vol > 100 { vol = 100 }
	r.volume = vol
}

type RemoteControl struct {
	device Device
}

func (rc *RemoteControl) TogglePower() {
	if rc.device.IsEnabled() {
		rc.device.Disable()
	} else {
		rc.device.Enable()
	}
}

func (rc *RemoteControl) VolumeUp()   { rc.device.SetVolume(rc.device.GetVolume() + 10) }
func (rc *RemoteControl) VolumeDown() { rc.device.SetVolume(rc.device.GetVolume() - 10) }

type AdvancedRemote struct {
	RemoteControl
}

func NewAdvancedRemote(d Device) *AdvancedRemote {
	return &AdvancedRemote{RemoteControl{device: d}}
}

func (ar *AdvancedRemote) Mute() { ar.device.SetVolume(0) }

func main() {
	tv := NewTV()
	remote := NewAdvancedRemote(tv)
	remote.TogglePower()
	remote.VolumeUp()
	remote.Mute()
	fmt.Printf("TV on=%v volume=%d\\n", tv.IsEnabled(), tv.GetVolume())
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Device(ABC):
    @abstractmethod
    def enable(self) -> None: ...
    @abstractmethod
    def disable(self) -> None: ...
    @abstractmethod
    def is_enabled(self) -> bool: ...
    @abstractmethod
    def get_volume(self) -> int: ...
    @abstractmethod
    def set_volume(self, volume: int) -> None: ...


class TV(Device):
    def __init__(self) -> None:
        self._on = False
        self._volume = 50

    @override
    def enable(self) -> None:      self._on = True
    @override
    def disable(self) -> None:     self._on = False
    @override
    def is_enabled(self) -> bool:  return self._on
    @override
    def get_volume(self) -> int:   return self._volume
    @override
    def set_volume(self, volume: int) -> None:
        self._volume = max(0, min(100, volume))


class Radio(Device):
    def __init__(self) -> None:
        self._on = False
        self._volume = 30

    @override
    def enable(self) -> None:      self._on = True
    @override
    def disable(self) -> None:     self._on = False
    @override
    def is_enabled(self) -> bool:  return self._on
    @override
    def get_volume(self) -> int:   return self._volume
    @override
    def set_volume(self, volume: int) -> None:
        self._volume = max(0, min(100, volume))


class RemoteControl:
    def __init__(self, device: Device) -> None:
        self._device = device

    def toggle_power(self) -> None:
        if self._device.is_enabled():
            self._device.disable()
        else:
            self._device.enable()

    def volume_up(self) -> None:
        self._device.set_volume(self._device.get_volume() + 10)

    def volume_down(self) -> None:
        self._device.set_volume(self._device.get_volume() - 10)


class AdvancedRemote(RemoteControl):
    def mute(self) -> None:
        self._device.set_volume(0)


# Client
tv = TV()
remote = AdvancedRemote(tv)
remote.toggle_power()  # TV is ON
remote.volume_up()     # volume = 60
remote.mute()          # volume = 0
print(f"TV on={tv.is_enabled()} volume={tv.get_volume()}")`,

        rust: `trait Device {
    fn enable(&mut self);
    fn disable(&mut self);
    fn is_enabled(&self) -> bool;
    fn get_volume(&self) -> i32;
    fn set_volume(&mut self, vol: i32);
}

struct TV {
    on: bool,
    volume: i32,
}

impl TV {
    fn new() -> Self { Self { on: false, volume: 50 } }
}

impl Device for TV {
    fn enable(&mut self)           { self.on = true; }
    fn disable(&mut self)          { self.on = false; }
    fn is_enabled(&self) -> bool   { self.on }
    fn get_volume(&self) -> i32    { self.volume }
    fn set_volume(&mut self, vol: i32) {
        self.volume = vol.clamp(0, 100);
    }
}

struct Radio {
    on: bool,
    volume: i32,
}

impl Radio {
    fn new() -> Self { Self { on: false, volume: 30 } }
}

impl Device for Radio {
    fn enable(&mut self)           { self.on = true; }
    fn disable(&mut self)          { self.on = false; }
    fn is_enabled(&self) -> bool   { self.on }
    fn get_volume(&self) -> i32    { self.volume }
    fn set_volume(&mut self, vol: i32) {
        self.volume = vol.clamp(0, 100);
    }
}

struct RemoteControl {
    device: Box<dyn Device>,
}

impl RemoteControl {
    fn new(device: Box<dyn Device>) -> Self { Self { device } }

    fn toggle_power(&mut self) {
        if self.device.is_enabled() {
            self.device.disable();
        } else {
            self.device.enable();
        }
    }

    fn volume_up(&mut self) {
        let vol = self.device.get_volume() + 10;
        self.device.set_volume(vol);
    }

    fn volume_down(&mut self) {
        let vol = self.device.get_volume() - 10;
        self.device.set_volume(vol);
    }
}

struct AdvancedRemote {
    base: RemoteControl,
}

impl AdvancedRemote {
    fn new(device: Box<dyn Device>) -> Self {
        Self { base: RemoteControl::new(device) }
    }

    fn toggle_power(&mut self) { self.base.toggle_power(); }
    fn volume_up(&mut self)    { self.base.volume_up(); }
    fn volume_down(&mut self)  { self.base.volume_down(); }

    fn mute(&mut self) {
        self.base.device.set_volume(0);
    }
}

fn main() {
    let mut remote = AdvancedRemote::new(Box::new(TV::new()));
    remote.toggle_power();
    remote.volume_up();
    remote.mute();
    println!(
        "TV on={} volume={}",
        remote.base.device.is_enabled(),
        remote.base.device.get_volume()
    );
}`
    }
};
