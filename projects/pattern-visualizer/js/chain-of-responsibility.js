/* ===== Chain of Responsibility Pattern ===== */

PV.patterns['chain-of-responsibility'] = {};

PV.patterns['chain-of-responsibility'].modes = [
    { id: 'middleware', label: 'Middleware', desc: 'An HTTP request passes through a chain of handlers: AuthHandler validates the token, ValidationHandler checks the request body, and ThrottleHandler enforces rate limits. Each handler either processes the request or passes it to the next handler in the chain.' }
];

PV.patterns['chain-of-responsibility'].depRules = [
    { name: 'Handler (interface)', role: 'Declares handle(request) and setNext(handler) methods' },
    { name: 'AuthHandler', role: 'Validates authentication tokens' },
    { name: 'ValidationHandler', role: 'Validates request data against rules' },
    { name: 'ThrottleHandler', role: 'Refuses requests above the limit' },
    { name: 'Client', role: 'Sends request through the handler chain' }
];

PV.patterns['chain-of-responsibility'].details = {
    middleware: {
        principles: [
            'Decouple sender from receiver: the client doesn\'t know which handler will process the request',
            'Chain of handlers: each handler decides to process the request or pass it along',
            'Single Responsibility: each handler focuses on one specific concern',
            'Open/Closed Principle: new handlers can be added to the chain without modifying existing ones',
            'Flexible ordering: handlers can be rearranged, added, or removed at runtime'
        ],
        concepts: [
            { term: 'Handler', definition: 'An interface declaring handle(request) and setNext(handler). Each handler either processes the request or delegates to the next.' },
            { term: 'Concrete Handler', definition: 'A specific handler (AuthHandler, ValidationHandler, ThrottleHandler) that implements its own check logic.' },
            { term: 'Chain', definition: 'A linked list of handlers where each handler holds a reference to the next. The request flows through until handled.' },
            { term: 'Client', definition: 'Assembles the chain and sends requests to the first handler. Doesn\'t know which handler will ultimately process the request.' }
        ],
        tradeoffs: {
            pros: [
                'Decouples request senders from receivers — promotes loose coupling',
                'Handlers can be dynamically added, removed, or reordered',
                'Each handler has a single responsibility — easy to test and maintain',
                'Follows Open/Closed Principle — new handlers don\'t affect existing ones'
            ],
            cons: [
                'No guarantee that the request will be handled — it can fall through the chain',
                'Debugging can be difficult when tracking which handler processed a request',
                'Performance overhead if the chain is long and most handlers just pass through',
                'Circular references in the chain can cause infinite loops'
            ],
            whenToUse: 'Use when multiple objects can handle a request and the handler isn\'t known in advance, when you want to issue a request to one of several objects without specifying the receiver explicitly, or in middleware pipelines, event processing, and logging frameworks.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('chain-of-responsibility', 'middleware', {
    request: 'Process request via Chain of Responsibility',

    view: function(v) {
        var handle = ['handle(request): Response'];
        return v.row([
            v.cls('ch-client', 'Client', { methods: ['sendRequest()'], tip: ['client', 'Client sends HTTP request to the handler chain'] }),
            v.cls('ch-handler', 'Handler', { stereotype: 'interface', methods: [{ text: 'setNext(handler): Handler', abstract: true }, { text: handle[0], abstract: true }], tip: ['handler', 'Handler interface — declares handle() and setNext() methods'] }),
            v.cls('ch-abstract', 'AbstractHandler', { stereotype: 'abstract', fields: ['next: Handler'], methods: ['setNext(handler): Handler', handle[0]], tip: ['abstract', 'AbstractHandler keeps the reference to the next handler and passes the request to it by default'] })
        ], { gap: 90, style: 'align-items:center' }) +
        v.row([
            v.cls('ch-auth', 'AuthHandler', { methods: handle, tip: ['auth', 'AuthHandler answers 401 if the request has no Bearer token'] }),
            v.cls('ch-valid', 'ValidationHandler', { methods: handle, tip: ['valid', 'ValidationHandler answers 422 if the body has no name'] }),
            v.cls('ch-throttle', 'ThrottleHandler', { fields: ['requests: int', 'limit: int'], methods: handle, tip: ['throttle', 'ThrottleHandler counts requests and answers 429 above the limit'] })
        ], { gap: 50, style: 'margin-top:20px' }) +
        v.row([
            v.obj('ch-obj-auth', ':AuthHandler', { tip: ['obj-auth', 'AuthHandler passed — token is valid'] }),
            v.obj('ch-obj-valid', ':ValidationHandler', { tip: ['obj-valid', 'ValidationHandler passed — request body is valid'] }),
            v.obj('ch-obj-throttle', ':ThrottleHandler', { tip: ['obj-throttle', 'ThrottleHandler passed — rate limit not exceeded'] }),
            v.obj('ch-obj-response', '200 OK', { tip: ['obj-response', 'All handlers passed — 200 OK response returned'] })
        ], { gap: 90, style: 'margin:70px 0 24px 60px' });
    },
    relations: [
        ['ch-client', 'ch-handler', 'depend'],
        ['ch-abstract', 'ch-handler', 'implement', { shift: 12 }],
        ['ch-abstract', 'ch-handler', 'aggregate', { shift: -12 }],
        ['ch-auth', 'ch-abstract', 'inherit'],
        ['ch-valid', 'ch-abstract', 'inherit'],
        ['ch-throttle', 'ch-abstract', 'inherit'],
        ['ch-obj-auth', 'ch-obj-valid', 'link'],
        ['ch-obj-valid', 'ch-obj-throttle', 'link']
    ],
    steps: [
        { elementId: 'ch-obj-auth', label: 'auth.setNext(validation).setNext(throttle)',
              description: 'Three handlers are created and linked: each knows only the next one', logType: 'CREATE', arrowFromId: 'ch-client', spawnId: ['ch-obj-auth', 'ch-obj-valid', 'ch-obj-throttle'] },
        { elementId: 'ch-obj-auth', label: 'auth.handle(request)',
              description: 'The client gives the request to the first link', logType: 'REQUEST', arrowFromId: 'ch-client' },
        { elementId: 'ch-obj-valid', label: 'next.handle(request)',
              description: 'The token is there, so AuthHandler passes the request on', logType: 'FLOW' },
        { elementId: 'ch-obj-throttle', label: 'next.handle(request)',
              description: 'The body has a name, so ValidationHandler passes it on too', logType: 'FLOW' },
        { elementId: 'ch-obj-response', label: 'new Response(200, "OK")',
              description: 'The limit is not exceeded and there is no next handler: the answer is 200', logType: 'CREATE', spawnId: 'ch-obj-response' },
        { elementId: 'ch-client', label: 'return 200 OK',
              description: 'The response returns to the client', logType: 'RESPONSE' },
        { elementId: 'ch-obj-auth', label: 'auth.handle(requestWithoutToken)',
              description: 'Another request, this time without a token', logType: 'REQUEST', arrowFromId: 'ch-client' },
        { elementId: 'ch-client', label: 'return 401 Unauthorized',
              description: 'AuthHandler answers itself: the rest of the chain never sees the request', logType: 'RESPONSE' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['chain-of-responsibility'].codeExamples = {
    middleware: {
        php: `<?php
declare(strict_types=1);

interface Handler
{
    public function setNext(self $handler): self;
    public function handle(array $request): array;
}

abstract class AbstractHandler implements Handler
{
    private ?Handler $next = null;

    public function setNext(Handler $handler): Handler
    {
        $this->next = $handler;
        return $handler;
    }

    public function handle(array $request): array
    {
        if ($this->next !== null) {
            return $this->next->handle($request);
        }
        return ['status' => 200, 'body' => 'OK'];
    }
}

class AuthHandler extends AbstractHandler
{
    public function handle(array $request): array
    {
        $token = $request['headers']['Authorization'] ?? '';
        if (!str_starts_with($token, 'Bearer ')) {
            return ['status' => 401, 'body' => 'Unauthorized'];
        }
        return parent::handle($request);
    }
}

class ValidationHandler extends AbstractHandler
{
    public function handle(array $request): array
    {
        if (empty($request['body']['name'])) {
            return ['status' => 422, 'body' => 'Validation failed: name required'];
        }
        return parent::handle($request);
    }
}

class ThrottleHandler extends AbstractHandler
{
    private int $requests = 0;
    private readonly int $limit;

    public function __construct(int $limit = 100)
    {
        $this->limit = $limit;
    }

    public function handle(array $request): array
    {
        if (++$this->requests > $this->limit) {
            return ['status' => 429, 'body' => 'Too Many Requests'];
        }
        return parent::handle($request);
    }
}

// Build the chain: Auth -> Validation -> Throttle
$auth = new AuthHandler();
$validation = new ValidationHandler();
$throttle = new ThrottleHandler(limit: 100);

$auth->setNext($validation)->setNext($throttle);

// Client sends request through the chain
$request = [
    'headers' => ['Authorization' => 'Bearer abc123'],
    'body'    => ['name' => 'John'],
];
$response = $auth->handle($request);
echo $response['status'], ' ', $response['body'], PHP_EOL; // 200 OK

$response = $auth->handle(['headers' => [], 'body' => ['name' => 'John']]);
echo $response['status'], ' ', $response['body'], PHP_EOL; // 401 Unauthorized`,

        go: `package main

import "fmt"

type Request struct {
	Headers map[string]string
	Body    map[string]string
}

type Response struct {
	Status int
	Body   string
}

type Handler interface {
	SetNext(handler Handler) Handler
	Handle(req Request) Response
}

type BaseHandler struct {
	next Handler
}

func (b *BaseHandler) SetNext(handler Handler) Handler {
	b.next = handler
	return handler
}

func (b *BaseHandler) HandleNext(req Request) Response {
	if b.next != nil {
		return b.next.Handle(req)
	}
	return Response{Status: 200, Body: "OK"}
}

type AuthHandler struct{ BaseHandler }

func (h *AuthHandler) Handle(req Request) Response {
	token := req.Headers["Authorization"]
	if len(token) < 7 || token[:7] != "Bearer " {
		return Response{Status: 401, Body: "Unauthorized"}
	}
	return h.HandleNext(req)
}

type ValidationHandler struct{ BaseHandler }

func (h *ValidationHandler) Handle(req Request) Response {
	if req.Body["name"] == "" {
		return Response{Status: 422, Body: "Validation failed: name required"}
	}
	return h.HandleNext(req)
}

type ThrottleHandler struct {
	BaseHandler
	limit    int
	requests int
}

func (h *ThrottleHandler) Handle(req Request) Response {
	h.requests++
	if h.requests > h.limit {
		return Response{Status: 429, Body: "Too Many Requests"}
	}
	return h.HandleNext(req)
}

func main() {
	auth := &AuthHandler{}
	validation := &ValidationHandler{}
	throttle := &ThrottleHandler{limit: 100}

	auth.SetNext(validation).SetNext(throttle)

	req := Request{
		Headers: map[string]string{"Authorization": "Bearer abc123"},
		Body:    map[string]string{"name": "John"},
	}
	resp := auth.Handle(req)
	fmt.Printf("Status: %d, Body: %s\\n", resp.Status, resp.Body)
}`,

        python: `from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Self, override


@dataclass(slots=True)
class Request:
    headers: dict[str, str] = field(default_factory=dict)
    body: dict[str, str] = field(default_factory=dict)


@dataclass(slots=True)
class Response:
    status: int = 200
    body: str = "OK"


class Handler(ABC):
    _next: Self | None = None

    def set_next(self, handler: Self) -> Self:
        self._next = handler
        return handler

    @abstractmethod
    def handle(self, request: Request) -> Response: ...

    def handle_next(self, request: Request) -> Response:
        if self._next is not None:
            return self._next.handle(request)
        return Response(status=200, body="OK")


class AuthHandler(Handler):
    @override
    def handle(self, request: Request) -> Response:
        token = request.headers.get("Authorization", "")
        if not token.startswith("Bearer "):
            return Response(status=401, body="Unauthorized")
        return self.handle_next(request)


class ValidationHandler(Handler):
    @override
    def handle(self, request: Request) -> Response:
        if not request.body.get("name"):
            return Response(status=422, body="Validation failed: name required")
        return self.handle_next(request)


class ThrottleHandler(Handler):
    def __init__(self, limit: int = 100) -> None:
        super().__init__()
        self._limit = limit
        self._requests = 0

    @override
    def handle(self, request: Request) -> Response:
        self._requests += 1
        if self._requests > self._limit:
            return Response(status=429, body="Too Many Requests")
        return self.handle_next(request)


# Build the chain: Auth -> Validation -> Throttle
auth = AuthHandler()
validation = ValidationHandler()
throttle = ThrottleHandler(limit=100)

auth.set_next(validation).set_next(throttle)

# Client sends request through the chain
request = Request(
    headers={"Authorization": "Bearer abc123"},
    body={"name": "John"},
)
response = auth.handle(request)
print(f"Status: {response.status}, Body: {response.body}")`,

        rust: `use std::fmt;

struct Request {
    headers: Vec<(&'static str, String)>,
    body: Vec<(&'static str, String)>,
}

impl Request {
    fn header(&self, key: &str) -> Option<&str> {
        self.headers.iter().find(|(k, _)| *k == key).map(|(_, v)| v.as_str())
    }

    fn body_field(&self, key: &str) -> Option<&str> {
        self.body.iter().find(|(k, _)| *k == key).map(|(_, v)| v.as_str())
    }
}

struct Response {
    status: u16,
    body: String,
}

impl fmt::Display for Response {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "Status: {}, Body: {}", self.status, self.body)
    }
}

trait Handler {
    fn set_next(&mut self, next: Box<dyn Handler>);
    fn handle(&mut self, req: &Request) -> Response;
}

struct AuthHandler {
    next: Option<Box<dyn Handler>>,
}

impl AuthHandler {
    fn new() -> Self { Self { next: None } }
}

impl Handler for AuthHandler {
    fn set_next(&mut self, next: Box<dyn Handler>) { self.next = Some(next); }

    fn handle(&mut self, req: &Request) -> Response {
        let token = req.header("Authorization").unwrap_or("");
        if !token.starts_with("Bearer ") {
            return Response { status: 401, body: "Unauthorized".into() };
        }
        match &mut self.next {
            Some(next) => next.handle(req),
            None => Response { status: 200, body: "OK".into() },
        }
    }
}

struct ValidationHandler {
    next: Option<Box<dyn Handler>>,
}

impl ValidationHandler {
    fn new() -> Self { Self { next: None } }
}

impl Handler for ValidationHandler {
    fn set_next(&mut self, next: Box<dyn Handler>) { self.next = Some(next); }

    fn handle(&mut self, req: &Request) -> Response {
        if req.body_field("name").unwrap_or("").is_empty() {
            return Response { status: 422, body: "Validation failed: name required".into() };
        }
        match &mut self.next {
            Some(next) => next.handle(req),
            None => Response { status: 200, body: "OK".into() },
        }
    }
}

struct ThrottleHandler {
    next: Option<Box<dyn Handler>>,
    limit: u32,
    requests: u32,
}

impl ThrottleHandler {
    fn new(limit: u32) -> Self { Self { next: None, limit, requests: 0 } }
}

impl Handler for ThrottleHandler {
    fn set_next(&mut self, next: Box<dyn Handler>) { self.next = Some(next); }

    fn handle(&mut self, req: &Request) -> Response {
        self.requests += 1;
        if self.requests > self.limit {
            return Response { status: 429, body: "Too Many Requests".into() };
        }
        match &mut self.next {
            Some(next) => next.handle(req),
            None => Response { status: 200, body: "OK".into() },
        }
    }
}

fn main() {
    let throttle = ThrottleHandler::new(100);
    let mut validation = ValidationHandler::new();
    validation.set_next(Box::new(throttle));
    let mut auth = AuthHandler::new();
    auth.set_next(Box::new(validation));

    let req = Request {
        headers: vec![("Authorization", "Bearer abc123".into())],
        body: vec![("name", "John".into())],
    };
    let resp = auth.handle(&req);
    println!("{resp}");
}`
    }
};
