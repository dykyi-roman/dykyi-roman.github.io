/* ===== State Pattern ===== */

PV.patterns['state'] = {};

PV.patterns['state'].modes = [
    { id: 'order', label: 'Order Lifecycle', desc: 'An Order (context) delegates behavior to its current OrderState. As the order progresses through Draft → Paid → Shipped → Delivered, each state determines which transitions are valid and handles them differently.' }
];

PV.patterns['state'].depRules = [
    { name: 'Order (Context)', role: 'Maintains current state and delegates behavior' },
    { name: 'OrderState (interface)', role: 'Declares pay(), ship(), deliver() methods' },
    { name: 'DraftState', role: 'Initial state, can transition to Paid' },
    { name: 'PaidState', role: 'Payment received, can transition to Shipped' },
    { name: 'ShippedState', role: 'In transit, can transition to Delivered' },
    { name: 'DeliveredState', role: 'Final state, no further transitions' }
];

PV.patterns['state'].details = {
    order: {
        principles: [
            'State encapsulation: each state is a separate class with its own behavior',
            'Eliminates conditionals: no switch/if chains — polymorphism handles state-specific logic',
            'Open/Closed Principle: a new state is a new class; only the state that leads into it has to change',
            'Single Responsibility: each state class handles only its own transitions',
            'Explicit transitions: state changes are clear and traceable through setState() calls'
        ],
        concepts: [
            { term: 'Context', definition: 'The Order class that maintains a reference to the current state and delegates behavior to it.' },
            { term: 'State', definition: 'The OrderState interface declaring methods for all possible actions (pay, ship, deliver).' },
            { term: 'Concrete State', definition: 'A specific state implementation (DraftState, PaidState, etc.) that handles transitions from that state.' },
            { term: 'Transition', definition: 'A state change triggered by a method call. Each state determines which transitions are valid.' }
        ],
        tradeoffs: {
            pros: [
                'Organizes state-specific code into separate classes',
                'Makes state transitions explicit and easy to trace',
                'Eliminates complex conditional logic for state-dependent behavior',
                'A new state touches only its neighbours in the transition graph, not Order'
            ],
            cons: [
                'Can be overkill for objects with few simple states',
                'Increases the number of classes in the system',
                'State transitions can be hard to track when distributed across classes',
                'Shared data between states requires careful design'
            ],
            whenToUse: 'Use when an object\'s behavior depends on its state and changes at runtime, when operations have large conditional statements based on state, or when you want to model a finite state machine with clear transitions.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('state', 'order', {
    request: 'Order lifecycle via State pattern',

    view: function(v) {
        var methods = ['pay(order)', 'ship(order)', 'deliver(order)'];
        var declare = methods.map(function(text) { return { text: text, abstract: true }; });
        return v.row([
            v.cls('sa-client', 'Client', { methods: ['processOrder()'], tip: ['client', 'Works with Order alone and never sees the state classes'] }),
            v.cls('sa-context', 'Order', {
                fields: [{ text: 'state =', live: 'sa-val-state', value: 'null' }],
                methods: ['setState(state)', 'pay()', 'ship()', 'deliver()'],
                tip: ['context', 'Order maintains current state and delegates pay/ship/deliver calls to it']
            }),
            v.cls('sa-state', 'OrderState', { stereotype: 'interface', methods: declare, tip: ['state', 'OrderState interface — declares pay(), ship(), deliver() for all states'] })
        ], { gap: 140, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('sa-draft', 'DraftState', { methods: methods, tip: ['draft', 'DraftState: initial state, only pay() is valid'] }),
                v.obj('sa-obj-draft', ':DraftState', { tip: ['obj-draft', 'Runtime DraftState instance — initial order state'] })
            ]),
            v.col([
                v.cls('sa-paid', 'PaidState', { methods: methods, tip: ['paid', 'PaidState: payment received, only ship() is valid'] }),
                v.obj('sa-obj-paid', ':PaidState', { tip: ['obj-paid', 'Runtime PaidState instance after payment'] })
            ]),
            v.col([
                v.cls('sa-shipped', 'ShippedState', { methods: methods, tip: ['shipped', 'ShippedState: in transit, only deliver() is valid'] }),
                v.obj('sa-obj-shipped', ':ShippedState', { tip: ['obj-shipped', 'Runtime ShippedState instance after shipping'] })
            ]),
            v.col([
                v.cls('sa-delivered', 'DeliveredState', { methods: methods, tip: ['delivered', 'DeliveredState: final state, no transitions allowed'] }),
                v.obj('sa-obj-delivered', ':DeliveredState', { tip: ['obj-delivered', 'Runtime DeliveredState instance — order complete'] })
            ])
        ], { gap: 66, style: 'margin-top:80px' });
    },
    relations: [
        ['sa-client', 'sa-context', 'depend'],
        ['sa-context', 'sa-state', 'aggregate'],
        ['sa-draft', 'sa-state', 'implement'],
        ['sa-paid', 'sa-state', 'implement'],
        ['sa-shipped', 'sa-state', 'implement'],
        ['sa-delivered', 'sa-state', 'implement']
    ],
    steps: [
        { elementId: 'sa-context', label: 'new Order()',
              description: 'A new order starts as a draft', logType: 'CREATE', arrowFromId: 'sa-client', spawnId: 'sa-obj-draft', values: { 'sa-val-state': ':DraftState' } },
        { elementId: 'sa-context', label: 'pay()',
              description: 'The client calls the order and does not ask what state it is in', logType: 'REQUEST', arrowFromId: 'sa-client' },
        { elementId: 'sa-obj-draft', label: 'state.pay(order)',
              description: 'Order passes the call and itself to the current state', logType: 'FLOW' },
        { elementId: 'sa-context', label: 'order.setState(new PaidState())',
              description: 'DraftState accepts the payment and replaces itself with PaidState', logType: 'CREATE', spawnId: 'sa-obj-paid', values: { 'sa-val-state': ':PaidState' } },
        { elementId: 'sa-context', label: 'ship()',
              description: 'The next request goes to the same Order', logType: 'REQUEST', arrowFromId: 'sa-client' },
        { elementId: 'sa-obj-paid', label: 'state.ship(order)',
              description: 'Now PaidState answers: a draft would have refused to ship', logType: 'FLOW' },
        { elementId: 'sa-context', label: 'order.setState(new ShippedState())',
              description: 'The order moves on to ShippedState', logType: 'CREATE', spawnId: 'sa-obj-shipped', values: { 'sa-val-state': ':ShippedState' } },
        { elementId: 'sa-context', label: 'deliver()',
              description: 'The parcel has arrived', logType: 'REQUEST', arrowFromId: 'sa-client' },
        { elementId: 'sa-obj-shipped', label: 'state.deliver(order)',
              description: 'ShippedState handles the delivery', logType: 'FLOW' },
        { elementId: 'sa-context', label: 'order.setState(new DeliveredState())',
              description: 'The last transition: DeliveredState is final', logType: 'CREATE', spawnId: 'sa-obj-delivered', values: { 'sa-val-state': ':DeliveredState' } },
        { elementId: 'sa-context', label: 'pay()',
              description: 'The very first call once more', logType: 'REQUEST', arrowFromId: 'sa-client' },
        { elementId: 'sa-obj-delivered', label: 'state.pay(order)',
              description: 'The same pay() now lands in a state that allows nothing', logType: 'FLOW' },
        { elementId: 'sa-client', label: 'throw "Order already delivered."',
              description: 'One call, two outcomes, and not a single if in Order', logType: 'RESPONSE' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['state'].codeExamples = {
    order: {
        php: `<?php
declare(strict_types=1);

interface OrderState
{
    public function pay(Order $order): void;
    public function ship(Order $order): void;
    public function deliver(Order $order): void;
}

class Order
{
    private OrderState $state;

    public function __construct()
    {
        $this->state = new DraftState();
    }

    public function setState(OrderState $state): void
    {
        $this->state = $state;
    }

    public function getState(): OrderState
    {
        return $this->state;
    }

    public function pay(): void
    {
        $this->state->pay($this);
    }

    public function ship(): void
    {
        $this->state->ship($this);
    }

    public function deliver(): void
    {
        $this->state->deliver($this);
    }
}

class DraftState implements OrderState
{
    public function pay(Order $order): void
    {
        echo "Payment accepted. Transitioning to PaidState.\\n";
        $order->setState(new PaidState());
    }

    public function ship(Order $order): void
    {
        throw new \\RuntimeException('Cannot ship: order not paid yet.');
    }

    public function deliver(Order $order): void
    {
        throw new \\RuntimeException('Cannot deliver: order not shipped yet.');
    }
}

class PaidState implements OrderState
{
    public function pay(Order $order): void
    {
        throw new \\RuntimeException('Already paid.');
    }

    public function ship(Order $order): void
    {
        echo "Order shipped. Transitioning to ShippedState.\\n";
        $order->setState(new ShippedState());
    }

    public function deliver(Order $order): void
    {
        throw new \\RuntimeException('Cannot deliver: order not shipped yet.');
    }
}

class ShippedState implements OrderState
{
    public function pay(Order $order): void
    {
        throw new \\RuntimeException('Already paid.');
    }

    public function ship(Order $order): void
    {
        throw new \\RuntimeException('Already shipped.');
    }

    public function deliver(Order $order): void
    {
        echo "Order delivered. Transitioning to DeliveredState.\\n";
        $order->setState(new DeliveredState());
    }
}

class DeliveredState implements OrderState
{
    public function pay(Order $order): void
    {
        throw new \\RuntimeException('Order already delivered.');
    }

    public function ship(Order $order): void
    {
        throw new \\RuntimeException('Order already delivered.');
    }

    public function deliver(Order $order): void
    {
        throw new \\RuntimeException('Order already delivered.');
    }
}

// Client
$order = new Order();
$order->pay();     // Draft → Paid
$order->ship();    // Paid → Shipped
$order->deliver(); // Shipped → Delivered
echo get_class($order->getState()); // DeliveredState`,

        go: `package main

import "fmt"

type OrderState interface {
	Pay(order *Order)
	Ship(order *Order)
	Deliver(order *Order)
}

type Order struct {
	state OrderState
}

func NewOrder() *Order {
	return &Order{state: &DraftState{}}
}

func (o *Order) SetState(s OrderState) { o.state = s }
func (o *Order) Pay()                  { o.state.Pay(o) }
func (o *Order) Ship()                 { o.state.Ship(o) }
func (o *Order) Deliver()              { o.state.Deliver(o) }

// DraftState

type DraftState struct{}

func (s *DraftState) Pay(order *Order) {
	fmt.Println("Payment accepted. Transitioning to PaidState.")
	order.SetState(&PaidState{})
}
func (s *DraftState) Ship(order *Order)    { panic("Cannot ship: order not paid yet.") }
func (s *DraftState) Deliver(order *Order) { panic("Cannot deliver: order not shipped yet.") }

// PaidState

type PaidState struct{}

func (s *PaidState) Pay(order *Order) { panic("Already paid.") }
func (s *PaidState) Ship(order *Order) {
	fmt.Println("Order shipped. Transitioning to ShippedState.")
	order.SetState(&ShippedState{})
}
func (s *PaidState) Deliver(order *Order) { panic("Cannot deliver: order not shipped yet.") }

// ShippedState

type ShippedState struct{}

func (s *ShippedState) Pay(order *Order)  { panic("Already paid.") }
func (s *ShippedState) Ship(order *Order) { panic("Already shipped.") }
func (s *ShippedState) Deliver(order *Order) {
	fmt.Println("Order delivered. Transitioning to DeliveredState.")
	order.SetState(&DeliveredState{})
}

// DeliveredState

type DeliveredState struct{}

func (s *DeliveredState) Pay(order *Order)     { panic("Order already delivered.") }
func (s *DeliveredState) Ship(order *Order)    { panic("Order already delivered.") }
func (s *DeliveredState) Deliver(order *Order) { panic("Order already delivered.") }

func main() {
	order := NewOrder()
	order.Pay()     // Draft → Paid
	order.Ship()    // Paid → Shipped
	order.Deliver() // Shipped → Delivered
	fmt.Printf("Final state: %T\\n", order.state)
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class OrderState(ABC):
    @abstractmethod
    def pay(self, order: "Order") -> None: ...

    @abstractmethod
    def ship(self, order: "Order") -> None: ...

    @abstractmethod
    def deliver(self, order: "Order") -> None: ...


class Order:
    def __init__(self) -> None:
        self._state: OrderState = DraftState()

    @property
    def state(self) -> OrderState:
        return self._state

    def set_state(self, state: OrderState) -> None:
        self._state = state

    def pay(self) -> None:
        self._state.pay(self)

    def ship(self) -> None:
        self._state.ship(self)

    def deliver(self) -> None:
        self._state.deliver(self)


class DraftState(OrderState):
    @override
    def pay(self, order: Order) -> None:
        print("Payment accepted. Transitioning to PaidState.")
        order.set_state(PaidState())

    @override
    def ship(self, order: Order) -> None:
        raise RuntimeError("Cannot ship: order not paid yet.")

    @override
    def deliver(self, order: Order) -> None:
        raise RuntimeError("Cannot deliver: order not shipped yet.")


class PaidState(OrderState):
    @override
    def pay(self, order: Order) -> None:
        raise RuntimeError("Already paid.")

    @override
    def ship(self, order: Order) -> None:
        print("Order shipped. Transitioning to ShippedState.")
        order.set_state(ShippedState())

    @override
    def deliver(self, order: Order) -> None:
        raise RuntimeError("Cannot deliver: order not shipped yet.")


class ShippedState(OrderState):
    @override
    def pay(self, order: Order) -> None:
        raise RuntimeError("Already paid.")

    @override
    def ship(self, order: Order) -> None:
        raise RuntimeError("Already shipped.")

    @override
    def deliver(self, order: Order) -> None:
        print("Order delivered. Transitioning to DeliveredState.")
        order.set_state(DeliveredState())


class DeliveredState(OrderState):
    @override
    def pay(self, order: Order) -> None:
        raise RuntimeError("Order already delivered.")

    @override
    def ship(self, order: Order) -> None:
        raise RuntimeError("Order already delivered.")

    @override
    def deliver(self, order: Order) -> None:
        raise RuntimeError("Order already delivered.")


# Client
order = Order()
order.pay()     # Draft → Paid
order.ship()    # Paid → Shipped
order.deliver() # Shipped → Delivered
print(type(order.state).__name__)  # DeliveredState`,

        rust: `trait OrderState {
    fn pay(self: Box<Self>, order: &mut Order);
    fn ship(self: Box<Self>, order: &mut Order);
    fn deliver(self: Box<Self>, order: &mut Order);
    fn name(&self) -> &'static str;
}

struct Order {
    state: Option<Box<dyn OrderState>>,
}

impl Order {
    fn new() -> Self {
        Self { state: Some(Box::new(DraftState)) }
    }

    fn set_state(&mut self, state: Box<dyn OrderState>) {
        self.state = Some(state);
    }

    fn pay(&mut self) {
        if let Some(s) = self.state.take() {
            s.pay(self);
        }
    }

    fn ship(&mut self) {
        if let Some(s) = self.state.take() {
            s.ship(self);
        }
    }

    fn deliver(&mut self) {
        if let Some(s) = self.state.take() {
            s.deliver(self);
        }
    }

    fn state_name(&self) -> &'static str {
        self.state.as_ref().map_or("None", |s| s.name())
    }
}

// DraftState

struct DraftState;

impl OrderState for DraftState {
    fn pay(self: Box<Self>, order: &mut Order) {
        println!("Payment accepted. Transitioning to PaidState.");
        order.set_state(Box::new(PaidState));
    }
    fn ship(self: Box<Self>, _order: &mut Order) {
        panic!("Cannot ship: order not paid yet.");
    }
    fn deliver(self: Box<Self>, _order: &mut Order) {
        panic!("Cannot deliver: order not shipped yet.");
    }
    fn name(&self) -> &'static str { "DraftState" }
}

// PaidState

struct PaidState;

impl OrderState for PaidState {
    fn pay(self: Box<Self>, _order: &mut Order) {
        panic!("Already paid.");
    }
    fn ship(self: Box<Self>, order: &mut Order) {
        println!("Order shipped. Transitioning to ShippedState.");
        order.set_state(Box::new(ShippedState));
    }
    fn deliver(self: Box<Self>, _order: &mut Order) {
        panic!("Cannot deliver: order not shipped yet.");
    }
    fn name(&self) -> &'static str { "PaidState" }
}

// ShippedState

struct ShippedState;

impl OrderState for ShippedState {
    fn pay(self: Box<Self>, _order: &mut Order) {
        panic!("Already paid.");
    }
    fn ship(self: Box<Self>, _order: &mut Order) {
        panic!("Already shipped.");
    }
    fn deliver(self: Box<Self>, order: &mut Order) {
        println!("Order delivered. Transitioning to DeliveredState.");
        order.set_state(Box::new(DeliveredState));
    }
    fn name(&self) -> &'static str { "ShippedState" }
}

// DeliveredState

struct DeliveredState;

impl OrderState for DeliveredState {
    fn pay(self: Box<Self>, _order: &mut Order) {
        panic!("Order already delivered.");
    }
    fn ship(self: Box<Self>, _order: &mut Order) {
        panic!("Order already delivered.");
    }
    fn deliver(self: Box<Self>, _order: &mut Order) {
        panic!("Order already delivered.");
    }
    fn name(&self) -> &'static str { "DeliveredState" }
}

fn main() {
    let mut order = Order::new();
    order.pay();     // Draft → Paid
    order.ship();    // Paid → Shipped
    order.deliver(); // Shipped → Delivered
    println!("Final state: {}", order.state_name());
}`
    }
};
