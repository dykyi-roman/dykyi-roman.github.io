/* ===== Facade Pattern ===== */

PV.patterns['facade'] = {};

PV.patterns['facade'].modes = [
    { id: 'theater', label: 'Home Theater', desc: 'HomeTheaterFacade simplifies managing a complex home theater system. Instead of calling methods on DVDPlayer, Amplifier, Projector, and Lights individually, the client calls watchMovie() on the facade, which orchestrates all subsystems in the correct order.' }
];

PV.patterns['facade'].depRules = [
    { name: 'Facade (HomeTheaterFacade)', role: 'Provides a simplified interface to the subsystem' },
    { name: 'Subsystem (DVDPlayer, Amplifier, Projector, Lights)', role: 'Complex subsystem classes that do the actual work' },
    { name: 'Client', role: 'Uses the Facade instead of calling subsystem classes directly' }
];

PV.patterns['facade'].details = {
    theater: {
        principles: [
            'Provide a unified, simplified interface to a set of interfaces in a subsystem',
            'Minimize communication and dependencies between subsystems and clients',
            'The facade delegates work to subsystem objects — it does not replace them',
            'Clients can still access subsystem classes directly if they need fine-grained control',
            'Principle of Least Knowledge (Law of Demeter): the client only talks to the facade'
        ],
        concepts: [
            { term: 'Facade', definition: 'A class (HomeTheaterFacade) providing a simple interface to a complex subsystem. It knows which subsystem classes to delegate to.' },
            { term: 'Subsystem Classes', definition: 'Complex classes (DVDPlayer, Amplifier, Projector, Lights) that do the actual work. They are unaware of the facade.' },
            { term: 'Simplified Interface', definition: 'The facade exposes high-level operations (watchMovie, endMovie) that orchestrate multiple subsystem calls in the correct order.' },
            { term: 'Decoupling', definition: 'The client depends only on the facade, not on subsystem internals. Subsystem changes are absorbed by the facade.' }
        ],
        tradeoffs: {
            pros: [
                'Simplifies complex subsystem usage with a clean, high-level API',
                'Decouples clients from subsystem implementation details',
                'Reduces the number of objects clients need to interact with',
                'Promotes layered architecture and Principle of Least Knowledge'
            ],
            cons: [
                'Can become a god object if too many responsibilities are added',
                'May limit access to advanced subsystem features',
                'Adds an extra layer of abstraction that may not always be needed',
                'Changes in subsystem interfaces still require facade updates'
            ],
            whenToUse: 'Use when you want to provide a simple interface to a complex subsystem, when there are many dependencies between clients and the implementation classes, or when you want to layer your subsystems.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('facade', 'theater', {
    request: 'Watch movie via Home Theater Facade',

    view: function(v) {
        return v.row([
            v.cls('fc-client', 'Client', { methods: ['movieNight()'], tip: ['client', 'Client that uses the facade to control the home theater'] }),
            v.cls('fc-facade', 'HomeTheaterFacade', { fields: ['lights: Lights', 'proj: Projector', 'amp: Amplifier', 'dvd: DVDPlayer'], methods: ['watchMovie(title)', 'endMovie()'], tip: ['facade', 'Facade providing watchMovie() and endMovie() high-level operations'] })
        ], { gap: 170, style: 'align-items:center' }) +
        v.row([
            v.cls('fc-lights', 'Lights', { methods: ['dim(level)', 'on()'], tip: ['lights', 'Lights subsystem — controls room lighting'] }),
            v.cls('fc-proj', 'Projector', { methods: ['on()', 'setInput(source)', 'off()'], tip: ['proj', 'Projector subsystem — handles video display'] }),
            v.cls('fc-amp', 'Amplifier', { methods: ['on()', 'setVolume(level)', 'off()'], tip: ['amp', 'Amplifier subsystem — manages audio volume and power'] }),
            v.cls('fc-dvd', 'DVDPlayer', { methods: ['on()', 'play(title)', 'stop()', 'off()'], tip: ['dvd', 'DVDPlayer subsystem — handles disc playback'] })
        ], { gap: 66, style: 'margin-top:90px' });
    },
    relations: [
        ['fc-client', 'fc-facade', 'depend'],
        ['fc-facade', 'fc-lights', 'aggregate'],
        ['fc-facade', 'fc-proj', 'aggregate'],
        ['fc-facade', 'fc-amp', 'aggregate'],
        ['fc-facade', 'fc-dvd', 'aggregate']
    ],
    steps: [
        { elementId: 'fc-facade', label: 'watchMovie("Inception")',
              description: 'One call from the client', logType: 'REQUEST', arrowFromId: 'fc-client' },
        { elementId: 'fc-lights', label: 'dim(30)',
              description: 'The facade starts with the lights: 30%', logType: 'FLOW' },
        { elementId: 'fc-proj', label: 'on()',
              description: 'It turns the projector on', logType: 'FLOW', arrowFromId: 'fc-facade' },
        { elementId: 'fc-proj', label: 'setInput("DVD")',
              description: 'It switches the projector to the DVD input', logType: 'FLOW', arrowFromId: 'fc-facade' },
        { elementId: 'fc-amp', label: 'on()',
              description: 'It turns the amplifier on', logType: 'FLOW', arrowFromId: 'fc-facade' },
        { elementId: 'fc-amp', label: 'setVolume(8)',
              description: 'The volume is set only after the amplifier is on', logType: 'FLOW', arrowFromId: 'fc-facade' },
        { elementId: 'fc-dvd', label: 'on()',
              description: 'It turns the DVD player on', logType: 'FLOW', arrowFromId: 'fc-facade' },
        { elementId: 'fc-dvd', label: 'play("Inception")',
              description: 'And starts the film', logType: 'FLOW', arrowFromId: 'fc-facade' },
        { elementId: 'fc-client', label: 'return',
              description: 'Seven calls in the right order, and the client knows none of these classes', logType: 'RESPONSE', arrowFromId: 'fc-facade' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['facade'].codeExamples = {
    theater: {
        php: `<?php
declare(strict_types=1);

class DVDPlayer
{
    public function on(): void { echo "DVD Player on\\n"; }
    public function play(string $title): void { echo "Playing \\"{$title}\\"\\n"; }
    public function stop(): void { echo "DVD Player stopped\\n"; }
    public function off(): void { echo "DVD Player off\\n"; }
}

class Amplifier
{
    public function on(): void { echo "Amplifier on\\n"; }
    public function setVolume(int $level): void { echo "Volume set to {$level}\\n"; }
    public function off(): void { echo "Amplifier off\\n"; }
}

class Projector
{
    public function on(): void { echo "Projector on\\n"; }
    public function setInput(string $source): void { echo "Input set to {$source}\\n"; }
    public function off(): void { echo "Projector off\\n"; }
}

class Lights
{
    public function dim(int $level): void { echo "Lights dimmed to {$level}%\\n"; }
    public function on(): void { echo "Lights on\\n"; }
}

class HomeTheaterFacade
{
    public function __construct(
        private readonly DVDPlayer $dvd,
        private readonly Amplifier $amp,
        private readonly Projector $proj,
        private readonly Lights $lights,
    ) {}

    public function watchMovie(string $title): void
    {
        echo "Get ready to watch \\"{$title}\\"...\\n";
        $this->lights->dim(30);
        $this->proj->on();
        $this->proj->setInput('DVD');
        $this->amp->on();
        $this->amp->setVolume(8);
        $this->dvd->on();
        $this->dvd->play($title);
    }

    public function endMovie(): void
    {
        echo "Shutting down...\\n";
        $this->dvd->stop();
        $this->dvd->off();
        $this->amp->off();
        $this->proj->off();
        $this->lights->on();
    }
}

// Client
$facade = new HomeTheaterFacade(
    new DVDPlayer(),
    new Amplifier(),
    new Projector(),
    new Lights(),
);
$facade->watchMovie('Inception');
$facade->endMovie();`,

        go: `package main

import "fmt"

type DVDPlayer struct{}

func (d *DVDPlayer) On()               { fmt.Println("DVD Player on") }
func (d *DVDPlayer) Play(title string) { fmt.Printf("Playing %q\\n", title) }
func (d *DVDPlayer) Stop()             { fmt.Println("DVD Player stopped") }
func (d *DVDPlayer) Off()              { fmt.Println("DVD Player off") }

type Amplifier struct{}

func (a *Amplifier) On()              { fmt.Println("Amplifier on") }
func (a *Amplifier) SetVolume(lv int) { fmt.Printf("Volume set to %d\\n", lv) }
func (a *Amplifier) Off()             { fmt.Println("Amplifier off") }

type Projector struct{}

func (p *Projector) On()              { fmt.Println("Projector on") }
func (p *Projector) SetInput(s string) { fmt.Printf("Input set to %s\\n", s) }
func (p *Projector) Off()             { fmt.Println("Projector off") }

type Lights struct{}

func (l *Lights) Dim(level int) { fmt.Printf("Lights dimmed to %d%%\\n", level) }
func (l *Lights) On()           { fmt.Println("Lights on") }

type HomeTheaterFacade struct {
	dvd    *DVDPlayer
	amp    *Amplifier
	proj   *Projector
	lights *Lights
}

func NewHomeTheaterFacade() *HomeTheaterFacade {
	return &HomeTheaterFacade{
		dvd:    &DVDPlayer{},
		amp:    &Amplifier{},
		proj:   &Projector{},
		lights: &Lights{},
	}
}

func (f *HomeTheaterFacade) WatchMovie(title string) {
	fmt.Printf("Get ready to watch %q...\\n", title)
	f.lights.Dim(30)
	f.proj.On()
	f.proj.SetInput("DVD")
	f.amp.On()
	f.amp.SetVolume(8)
	f.dvd.On()
	f.dvd.Play(title)
}

func (f *HomeTheaterFacade) EndMovie() {
	fmt.Println("Shutting down...")
	f.dvd.Stop()
	f.dvd.Off()
	f.amp.Off()
	f.proj.Off()
	f.lights.On()
}

func main() {
	facade := NewHomeTheaterFacade()
	facade.WatchMovie("Inception")
	facade.EndMovie()
}`,

        python: `class DVDPlayer:
    def on(self) -> None:
        print("DVD Player on")

    def play(self, title: str) -> None:
        print(f'Playing "{title}"')

    def stop(self) -> None:
        print("DVD Player stopped")

    def off(self) -> None:
        print("DVD Player off")


class Amplifier:
    def on(self) -> None:
        print("Amplifier on")

    def set_volume(self, level: int) -> None:
        print(f"Volume set to {level}")

    def off(self) -> None:
        print("Amplifier off")


class Projector:
    def on(self) -> None:
        print("Projector on")

    def set_input(self, source: str) -> None:
        print(f"Input set to {source}")

    def off(self) -> None:
        print("Projector off")


class Lights:
    def dim(self, level: int) -> None:
        print(f"Lights dimmed to {level}%")

    def on(self) -> None:
        print("Lights on")


class HomeTheaterFacade:
    def __init__(self) -> None:
        self._dvd = DVDPlayer()
        self._amp = Amplifier()
        self._proj = Projector()
        self._lights = Lights()

    def watch_movie(self, title: str) -> None:
        print(f'Get ready to watch "{title}"...')
        self._lights.dim(30)
        self._proj.on()
        self._proj.set_input("DVD")
        self._amp.on()
        self._amp.set_volume(8)
        self._dvd.on()
        self._dvd.play(title)

    def end_movie(self) -> None:
        print("Shutting down...")
        self._dvd.stop()
        self._dvd.off()
        self._amp.off()
        self._proj.off()
        self._lights.on()


# Client
facade = HomeTheaterFacade()
facade.watch_movie("Inception")
facade.end_movie()`,

        rust: `struct DVDPlayer;

impl DVDPlayer {
    fn on(&self) { println!("DVD Player on"); }
    fn play(&self, title: &str) { println!("Playing \\"{title}\\""); }
    fn stop(&self) { println!("DVD Player stopped"); }
    fn off(&self) { println!("DVD Player off"); }
}

struct Amplifier;

impl Amplifier {
    fn on(&self) { println!("Amplifier on"); }
    fn set_volume(&self, level: u8) { println!("Volume set to {level}"); }
    fn off(&self) { println!("Amplifier off"); }
}

struct Projector;

impl Projector {
    fn on(&self) { println!("Projector on"); }
    fn set_input(&self, source: &str) { println!("Input set to {source}"); }
    fn off(&self) { println!("Projector off"); }
}

struct Lights;

impl Lights {
    fn dim(&self, level: u8) { println!("Lights dimmed to {level}%"); }
    fn on(&self) { println!("Lights on"); }
}

struct HomeTheaterFacade {
    dvd: DVDPlayer,
    amp: Amplifier,
    proj: Projector,
    lights: Lights,
}

impl HomeTheaterFacade {
    fn new() -> Self {
        Self {
            dvd: DVDPlayer,
            amp: Amplifier,
            proj: Projector,
            lights: Lights,
        }
    }

    fn watch_movie(&self, title: &str) {
        println!("Get ready to watch \\"{title}\\"...");
        self.lights.dim(30);
        self.proj.on();
        self.proj.set_input("DVD");
        self.amp.on();
        self.amp.set_volume(8);
        self.dvd.on();
        self.dvd.play(title);
    }

    fn end_movie(&self) {
        println!("Shutting down...");
        self.dvd.stop();
        self.dvd.off();
        self.amp.off();
        self.proj.off();
        self.lights.on();
    }
}

fn main() {
    let facade = HomeTheaterFacade::new();
    facade.watch_movie("Inception");
    facade.end_movie();
}`
    }
};
