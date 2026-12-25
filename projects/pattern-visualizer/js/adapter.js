/* ===== Adapter Pattern ===== */

PV.patterns['adapter'] = {};

PV.patterns['adapter'].modes = [
    { id: 'payment', label: 'Payment Gateway', desc: 'StripeAdapter adapts the StripeAPI to the PaymentProcessor interface. The client calls pay(amount) on the processor without knowing the underlying payment service. The adapter translates the call into the Stripe-specific createCharge() method.' }
];

PV.patterns['adapter'].depRules = [
    { name: 'Target (PaymentProcessor)', role: 'Defines the interface the client expects' },
    { name: 'Adapter (StripeAdapter)', role: 'Converts the Target interface to the Adaptee interface' },
    { name: 'Adaptee (StripeAPI)', role: 'Existing class with an incompatible interface' },
    { name: 'Client', role: 'Uses the Target interface to interact with the Adaptee through the Adapter' }
];

PV.patterns['adapter'].details = {
    payment: {
        principles: [
            'Convert the interface of a class into another interface that clients expect',
            'Single Responsibility: the adapter handles only interface translation, not business logic',
            'Open/Closed Principle: new adapters can be added without changing existing client code',
            'Program to an interface (PaymentProcessor), not an implementation (StripeAPI)',
            'Composition over inheritance: the object adapter wraps the adaptee rather than extending it'
        ],
        concepts: [
            { term: 'Target Interface', definition: 'The interface the client expects (PaymentProcessor). All interactions go through this abstraction, keeping the client decoupled from concrete services.' },
            { term: 'Adapter', definition: 'A class (StripeAdapter) that implements the Target interface and translates calls to the Adaptee. It bridges the gap between incompatible interfaces.' },
            { term: 'Adaptee', definition: 'The existing class (StripeAPI) with an incompatible interface. It has the functionality the client needs but cannot be used directly.' },
            { term: 'Object Adapter vs Class Adapter', definition: 'Object adapter uses composition (wraps the adaptee); class adapter uses multiple inheritance. Object adapter is more flexible and preferred in most languages.' }
        ],
        tradeoffs: {
            pros: [
                'Enables integration of incompatible interfaces without modifying existing code',
                'Single Responsibility — interface conversion is isolated in the adapter class',
                'Open/Closed Principle — new adapters added without changing client or adaptee',
                'Promotes reuse of existing functionality through wrapping'
            ],
            cons: [
                'Adds an extra layer of indirection, increasing complexity',
                'Multiple adapters for the same adaptee can lead to code duplication',
                'Can hide important interface differences that should be addressed at design level',
                'Performance overhead from delegation through the adapter layer'
            ],
            whenToUse: 'Use when you need to integrate a class with an incompatible interface into your system, wrap legacy or third-party code behind a stable interface, or provide a unified API over multiple services with different interfaces.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('adapter', 'payment', {
    request: 'Adapt payment via Adapter pattern',

    view: function(v) {
        return v.row([
            v.cls('ad-client', 'Client', { methods: ['checkout(amount)'], tip: ['client', 'Client that uses PaymentProcessor interface to process payments'] }),
            v.cls('ad-target', 'PaymentProcessor', { stereotype: 'interface', methods: [{ text: 'pay(amount): bool', abstract: true }], tip: ['target', 'Target interface defining the pay(amount) contract the client expects'] })
        ], { gap: 200, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.cls('ad-adapter', 'StripeAdapter', { fields: ['stripeApi: StripeAPI'], methods: ['pay(amount): bool'], tip: ['adapter', 'Adapter converting PaymentProcessor calls to StripeAPI calls'] }),
                v.obj('ad-obj-adapter', ':StripeAdapter', { tip: ['obj-adapter', 'Runtime instance of StripeAdapter'] })
            ]),
            v.col([
                v.cls('ad-adaptee', 'StripeAPI', { methods: ['createCharge(cents, currency): string'], tip: ['adaptee', 'Existing Stripe API with incompatible createCharge() interface'] }),
                v.obj('ad-obj-adaptee', ':StripeAPI', { tip: ['obj-adaptee', 'Runtime instance of StripeAPI used by the adapter'] })
            ])
        ], { gap: 170, style: 'margin-top:30px' });
    },
    relations: [
        ['ad-client', 'ad-target', 'depend'],
        ['ad-adapter', 'ad-target', 'implement'],
        ['ad-adapter', 'ad-adaptee', 'aggregate'],
        ['ad-obj-adapter', 'ad-obj-adaptee', 'link']
    ],
    steps: [
        { elementId: 'ad-adapter', label: 'new StripeAdapter(stripeApi)',
              description: 'The adapter wraps a StripeAPI object; from here on the client sees only a PaymentProcessor', logType: 'CREATE', arrowFromId: 'ad-client', spawnId: ['ad-obj-adaptee', 'ad-obj-adapter'] },
        { elementId: 'ad-adapter', label: 'pay(100.00)',
              description: 'The client calls the interface it knows', logType: 'REQUEST', arrowFromId: 'ad-client' },
        { elementId: 'ad-adapter', label: 'cents = round(100.00 * 100)',
              description: 'Stripe counts in cents, so the adapter converts the amount', logType: 'FLOW' },
        { elementId: 'ad-adaptee', label: 'createCharge(10000, "usd")',
              description: 'One call is translated into another: different name, different arguments', logType: 'FLOW' },
        { elementId: 'ad-adapter', label: 'return "ch_1234"',
              description: 'StripeAPI answers in its own format — with a charge ID', logType: 'RESPONSE' },
        { elementId: 'ad-client', label: 'return true',
              description: 'The adapter turns the ID into the bool that PaymentProcessor promises', logType: 'RESPONSE' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['adapter'].codeExamples = {
    payment: {
        php: `<?php
declare(strict_types=1);

interface PaymentProcessor
{
    public function pay(float $amount): bool;
}

readonly class StripeAPI
{
    public function createCharge(int $cents, string $currency): string
    {
        // Stripe-specific logic
        return 'ch_' . bin2hex(random_bytes(4));
    }
}

readonly class StripeAdapter implements PaymentProcessor
{
    public function __construct(
        private StripeAPI $stripeApi,
    ) {}

    public function pay(float $amount): bool
    {
        $cents = (int) round($amount * 100); // a plain cast turns 19.99 into 1998
        $chargeId = $this->stripeApi->createCharge($cents, 'usd');

        return $chargeId !== '';
    }
}

// Client
$stripeApi = new StripeAPI();
$processor = new StripeAdapter($stripeApi);
$success = $processor->pay(100.00);
echo $success ? 'Payment succeeded' : 'Payment failed';`,

        go: `package main

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"math"
)

type PaymentProcessor interface {
	Pay(amount float64) bool
}

type StripeAPI struct{}

func (s *StripeAPI) CreateCharge(cents int, currency string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return "ch_" + hex.EncodeToString(b)
}

type StripeAdapter struct {
	stripeApi *StripeAPI
}

func NewStripeAdapter(api *StripeAPI) *StripeAdapter {
	return &StripeAdapter{stripeApi: api}
}

func (a *StripeAdapter) Pay(amount float64) bool {
	cents := int(math.Round(amount * 100)) // a plain cast turns 19.99 into 1998
	chargeId := a.stripeApi.CreateCharge(cents, "usd")
	return chargeId != ""
}

func main() {
	api := &StripeAPI{}
	var processor PaymentProcessor = NewStripeAdapter(api)
	if processor.Pay(100.00) {
		fmt.Println("Payment succeeded")
	} else {
		fmt.Println("Payment failed")
	}
}`,

        python: `from abc import ABC, abstractmethod
from typing import override
import secrets


class PaymentProcessor(ABC):
    @abstractmethod
    def pay(self, amount: float) -> bool: ...


class StripeAPI:
    def create_charge(self, cents: int, currency: str) -> str:
        # Stripe-specific logic
        return f"ch_{secrets.token_hex(4)}"


class StripeAdapter(PaymentProcessor):
    def __init__(self, stripe_api: StripeAPI) -> None:
        self._stripe_api = stripe_api

    @override
    def pay(self, amount: float) -> bool:
        cents = round(amount * 100)  # int() turns 19.99 into 1998
        charge_id = self._stripe_api.create_charge(cents, "usd")
        return charge_id != ""


# Client
stripe_api = StripeAPI()
processor: PaymentProcessor = StripeAdapter(stripe_api)
success = processor.pay(100.00)
print("Payment succeeded" if success else "Payment failed")`,

        rust: `trait PaymentProcessor {
    fn pay(&self, amount: f64) -> bool;
}

struct StripeAPI;

impl StripeAPI {
    fn create_charge(&self, cents: i64, currency: &str) -> String {
        // Stripe-specific logic
        format!("ch_{currency}_{cents:08x}")
    }
}

struct StripeAdapter {
    stripe_api: StripeAPI,
}

impl StripeAdapter {
    fn new(stripe_api: StripeAPI) -> Self {
        Self { stripe_api }
    }
}

impl PaymentProcessor for StripeAdapter {
    fn pay(&self, amount: f64) -> bool {
        let cents = (amount * 100.0).round() as i64; // a plain cast turns 19.99 into 1998
        let charge_id = self.stripe_api.create_charge(cents, "usd");
        !charge_id.is_empty()
    }
}

fn main() {
    let api = StripeAPI;
    let processor = StripeAdapter::new(api);
    if processor.pay(100.00) {
        println!("Payment succeeded");
    } else {
        println!("Payment failed");
    }
}`
    }
};
