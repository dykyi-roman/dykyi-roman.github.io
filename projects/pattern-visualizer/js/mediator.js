/* ===== Mediator Pattern ===== */

PV.patterns['mediator'] = {};

PV.patterns['mediator'].modes = [
    { id: 'chatroom', label: 'Chat Room', desc: 'A ChatRoom (mediator) coordinates communication between User objects. Instead of users referencing each other directly, they send messages through the ChatRoom, which broadcasts to all participants except the sender.' }
];

PV.patterns['mediator'].depRules = [
    { name: 'Mediator (interface)', role: 'Defines sendMessage(message, sender) contract' },
    { name: 'ChatRoom', role: 'Concrete mediator that routes messages between users' },
    { name: 'User', role: 'Colleague that communicates via the mediator' }
];

PV.patterns['mediator'].details = {
    chatroom: {
        principles: [
            'Centralized communication: all inter-object communication goes through the mediator',
            'Loose coupling: colleagues know only the mediator interface, not each other',
            'Single Responsibility: the mediator handles coordination, colleagues handle their own logic',
            'Simplified protocols: many-to-many relationships become one-to-many via the mediator',
            'Open/Closed Principle: new colleague types can be added without changing existing ones'
        ],
        concepts: [
            { term: 'Mediator', definition: 'An interface declaring sendMessage() for routing messages between colleagues.' },
            { term: 'Concrete Mediator', definition: 'ChatRoom implements the mediator interface and knows all registered users to route messages.' },
            { term: 'Colleague', definition: 'User objects that communicate through the mediator rather than directly with each other.' },
            { term: 'Message', definition: 'Data sent from one colleague to others, routed through the mediator.' }
        ],
        tradeoffs: {
            pros: [
                'Reduces coupling — components communicate through a single mediator',
                'Centralizes complex communication logic in one place',
                'Components can be reused independently of the mediator',
                'Simplifies object protocols from many-to-many to one-to-many'
            ],
            cons: [
                'Mediator can become a God Object if too much logic accumulates',
                'Single point of failure — if the mediator fails, all communication stops',
                'Can be harder to understand the flow when all communication is indirect',
                'Performance bottleneck if all messages route through one object'
            ],
            whenToUse: 'Use when a set of objects communicate in complex but well-defined ways, when reusing an object is difficult because it references many other objects, or when you want to customize behavior distributed between several classes without creating many subclasses.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('mediator', 'chatroom', {
    request: 'Chat room communication via Mediator pattern',

    view: function(v) {
        return v.row([
            v.cls('md-user', 'User', { fields: ['name: string', 'mediator: Mediator'], methods: ['send(message)', 'receive(message, from)', 'getName(): string'], tip: ['user', 'User communicates through the mediator, not directly with other users'] }),
            v.cls('md-mediator', 'Mediator', { stereotype: 'interface', methods: [{ text: 'sendMessage(message, sender)', abstract: true }], tip: ['mediator', 'Mediator interface — declares sendMessage() for routing messages'] })
        ], { gap: 190, style: 'align-items:center' }) +
        v.cls('md-chatroom', 'ChatRoom', { fields: ['users: User[] = [alice, bob, charlie]'], methods: ['addUser(user)', 'sendMessage(message, sender)'], tip: ['chatroom', 'ChatRoom manages users and broadcasts messages to all except sender'] }) +
        v.row([
            v.obj('md-obj-alice', 'alice :User', { visible: true, tip: ['obj-alice', 'Alice — a user in the chat room'] }),
            v.obj('md-obj-bob', 'bob :User', { visible: true, tip: ['obj-bob', 'Bob — a user in the chat room'] }),
            v.obj('md-obj-charlie', 'charlie :User', { visible: true, tip: ['obj-charlie', 'Charlie — a user in the chat room'] })
        ], { gap: 150, style: 'margin-top:90px' });
    },
    relations: [
        ['md-user', 'md-mediator', 'aggregate'],
        ['md-chatroom', 'md-mediator', 'implement'],
        ['md-chatroom', 'md-user', 'aggregate', { shift: 26 }]
    ],
    steps: [
        { elementId: 'md-obj-alice', label: 'alice.send("Hello everyone!")',
              description: 'Alice wants to say something. She has no reference to Bob or Charlie', logType: 'REQUEST' },
        { elementId: 'md-chatroom', label: 'mediator.sendMessage(message, this)',
              description: 'She knows only the mediator and gives the message to it', logType: 'FLOW' },
        { elementId: 'md-obj-bob', label: 'receive("Hello everyone!", "Alice")',
              description: 'ChatRoom walks its users and skips the sender; Bob is first', logType: 'FLOW' },
        { elementId: 'md-obj-charlie', label: 'receive("Hello everyone!", "Alice")',
              description: 'Charlie gets the same message', logType: 'FLOW', arrowFromId: 'md-chatroom' },
        { elementId: 'md-obj-bob', label: 'bob.send("Hi, Alice!")',
              description: 'Bob answers in the same way', logType: 'REQUEST', noArrowFromPrev: true },
        { elementId: 'md-chatroom', label: 'mediator.sendMessage(message, this)',
              description: 'Again only through the mediator', logType: 'FLOW' },
        { elementId: 'md-obj-alice', label: 'receive("Hi, Alice!", "Bob")',
              description: 'Now Alice is a recipient', logType: 'FLOW' },
        { elementId: 'md-obj-charlie', label: 'receive("Hi, Alice!", "Bob")',
              description: 'A fourth user would mean one more addUser() and no change in User', logType: 'FLOW', arrowFromId: 'md-chatroom' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['mediator'].codeExamples = {
    chatroom: {
        php: `<?php
declare(strict_types=1);

interface Mediator
{
    public function sendMessage(string $message, User $sender): void;
}

class ChatRoom implements Mediator
{
    /** @var list<User> */
    private array $users = [];

    public function addUser(User $user): void
    {
        $this->users[] = $user;
    }

    public function sendMessage(string $message, User $sender): void
    {
        foreach ($this->users as $user) {
            if ($user !== $sender) {
                $user->receive($message, $sender->getName());
            }
        }
    }
}

class User
{
    public function __construct(
        private readonly string $name,
        private readonly Mediator $mediator,
    ) {}

    public function getName(): string
    {
        return $this->name;
    }

    public function send(string $message): void
    {
        echo "{$this->name} sends: {$message}\\n";
        $this->mediator->sendMessage($message, $this);
    }

    public function receive(string $message, string $from): void
    {
        echo "{$this->name} received from {$from}: {$message}\\n";
    }
}

// Client
$chatRoom = new ChatRoom();

$alice   = new User('Alice', $chatRoom);
$bob     = new User('Bob', $chatRoom);
$charlie = new User('Charlie', $chatRoom);

$chatRoom->addUser($alice);
$chatRoom->addUser($bob);
$chatRoom->addUser($charlie);

$alice->send('Hello everyone!');
$bob->send('Hi, Alice!');`,

        go: `package main

import "fmt"

type Mediator interface {
	SendMessage(message string, sender *User)
}

type ChatRoom struct {
	users []*User
}

func (c *ChatRoom) AddUser(user *User) {
	c.users = append(c.users, user)
}

func (c *ChatRoom) SendMessage(message string, sender *User) {
	for _, user := range c.users {
		if user != sender {
			user.Receive(message, sender.Name)
		}
	}
}

type User struct {
	Name     string
	mediator Mediator
}

func NewUser(name string, mediator Mediator) *User {
	return &User{Name: name, mediator: mediator}
}

func (u *User) Send(message string) {
	fmt.Printf("%s sends: %s\\n", u.Name, message)
	u.mediator.SendMessage(message, u)
}

func (u *User) Receive(message, from string) {
	fmt.Printf("%s received from %s: %s\\n", u.Name, from, message)
}

func main() {
	chatRoom := &ChatRoom{}

	alice := NewUser("Alice", chatRoom)
	bob := NewUser("Bob", chatRoom)
	charlie := NewUser("Charlie", chatRoom)

	chatRoom.AddUser(alice)
	chatRoom.AddUser(bob)
	chatRoom.AddUser(charlie)

	alice.Send("Hello everyone!")
	bob.Send("Hi, Alice!")
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class Mediator(ABC):
    @abstractmethod
    def send_message(self, message: str, sender: "User") -> None: ...


class ChatRoom(Mediator):
    def __init__(self) -> None:
        self._users: list[User] = []

    def add_user(self, user: "User") -> None:
        self._users.append(user)

    @override
    def send_message(self, message: str, sender: "User") -> None:
        for user in self._users:
            if user is not sender:
                user.receive(message, sender.name)


class User:
    def __init__(self, name: str, mediator: Mediator) -> None:
        self.name = name
        self._mediator = mediator

    def send(self, message: str) -> None:
        print(f"{self.name} sends: {message}")
        self._mediator.send_message(message, self)

    def receive(self, message: str, from_user: str) -> None:
        print(f"{self.name} received from {from_user}: {message}")


# Client
chat_room = ChatRoom()

alice = User("Alice", chat_room)
bob = User("Bob", chat_room)
charlie = User("Charlie", chat_room)

chat_room.add_user(alice)
chat_room.add_user(bob)
chat_room.add_user(charlie)

alice.send("Hello everyone!")
bob.send("Hi, Alice!")`,

        rust: `use std::cell::RefCell;
use std::rc::Rc;

trait Mediator {
    fn send_message(&self, message: &str, sender_name: &str);
}

struct ChatRoom {
    users: RefCell<Vec<Rc<User>>>,
}

impl ChatRoom {
    fn new() -> Rc<Self> {
        Rc::new(Self {
            users: RefCell::new(Vec::new()),
        })
    }

    fn add_user(&self, user: Rc<User>) {
        self.users.borrow_mut().push(user);
    }
}

impl Mediator for ChatRoom {
    fn send_message(&self, message: &str, sender_name: &str) {
        for user in self.users.borrow().iter() {
            if user.name != sender_name {
                user.receive(message, sender_name);
            }
        }
    }
}

struct User {
    name: String,
    mediator: Rc<dyn Mediator>,
}

impl User {
    fn new(name: &str, mediator: Rc<dyn Mediator>) -> Rc<Self> {
        Rc::new(Self {
            name: name.to_string(),
            mediator: mediator.clone(),
        })
    }

    fn send(&self, message: &str) {
        println!("{} sends: {}", self.name, message);
        self.mediator.send_message(message, &self.name);
    }

    fn receive(&self, message: &str, from: &str) {
        println!("{} received from {}: {}", self.name, from, message);
    }
}

fn main() {
    let chat_room = ChatRoom::new();

    let alice = User::new("Alice", chat_room.clone());
    let bob = User::new("Bob", chat_room.clone());
    let charlie = User::new("Charlie", chat_room.clone());

    chat_room.add_user(alice.clone());
    chat_room.add_user(bob.clone());
    chat_room.add_user(charlie.clone());

    alice.send("Hello everyone!");
    bob.send("Hi, Alice!");
}`
    }
};
