/* ===== Object Pool Pattern ===== */

PV.patterns['pool'] = {};

PV.patterns['pool'].modes = [
    { id: 'connections', label: 'Database', desc: 'A ConnectionPool manages a fixed set of reusable database connections. Clients call acquire() to get a connection and release() to return it. Connections move between "Available" and "In Use" pools without being created or destroyed each time.' }
];

PV.patterns['pool'].depRules = [
    { name: 'Object Pool', role: 'Manages a collection of reusable objects, handling acquire and release operations' },
    { name: 'Reusable Object', role: 'Expensive-to-create object that is pooled and recycled instead of destroyed' },
    { name: 'Client', role: 'Acquires objects from the pool, uses them, and releases them back when done' }
];

PV.patterns['pool'].details = {
    connections: {
        principles: [
            'Reuse over recreation: acquiring a connection from the pool is orders of magnitude cheaper than opening a new TCP/database handshake',
            'Bounded resources: maxSize caps the number of concurrent connections, preventing resource exhaustion on the database server',
            'Lifecycle management: the pool handles connection creation, validation (isValid), and teardown — clients just acquire and release',
            'Fairness: when all connections are in use, new acquire() calls block or fail fast, preventing unbounded wait times',
            'Transparency: clients use a Connection object the same way whether it was freshly created or recycled from the pool'
        ],
        concepts: [
            { term: 'Resource Pool', definition: 'A container that holds pre-created objects (connections) and lends them out on demand. Avoids the cost of creating and destroying objects for each use.' },
            { term: 'Lazy vs Eager Init', definition: 'Eager: all connections created at startup. Lazy: connections created on first acquire() up to maxSize. Trade-off between startup time and first-request latency.' },
            { term: 'Max Pool Size', definition: 'Upper bound on the number of objects in the pool. Prevents resource exhaustion and ensures the system operates within capacity.' },
            { term: 'Health Check', definition: 'Before returning a connection from the pool, isValid() verifies it is still alive. Stale connections are discarded and replaced.' }
        ],
        tradeoffs: {
            pros: [
                'Drastically reduces connection creation overhead — reuse amortizes the cost',
                'Bounded resource usage prevents database server overload',
                'Centralized lifecycle management simplifies error handling and cleanup',
                'Clients are decoupled from connection creation logic'
            ],
            cons: [
                'Pool size tuning requires load testing — too small causes contention, too large wastes resources',
                'Leaked connections (not released) can exhaust the pool silently',
                'Added complexity: timeout handling, eviction policies, health checks',
                'Stale or broken connections must be detected and replaced'
            ],
            whenToUse: 'Use when creating objects is expensive (database connections, network sockets, heavyweight resources) and the same objects can be safely reused across multiple clients.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('pool', 'connections', {
    request: 'Acquire and release pooled connections',

    view: function(v) {
        return v.row([
            v.cls('pl-client', 'Client', { methods: ['loadUsers()'], tip: ['client', 'Borrows a connection from the pool and has to return it after use'] }),
            v.cls('pl-pool', 'ConnectionPool', {
                fields: [
                    { text: 'available: Connection[]', live: 'pl-val-available', value: '4' },
                    { text: 'inUse: Connection[]', live: 'pl-val-in-use', value: '0' },
                    'maxSize: int = 4'
                ],
                methods: ['acquire(): Connection', 'release(conn)', 'size(): int', 'available(): int'],
                tip: ['pool', 'Manages a fixed-size pool of reusable Connection objects — acquire() lends one out, release() takes it back']
            }),
            v.cls('pl-connection', 'Connection', { fields: ['id: string', 'status: string'], methods: ['execute(sql): Result', 'isValid(): bool'], tip: ['connection', 'A reusable database connection object — created once, recycled many times through the pool'] })
        ], { gap: 110, style: 'align-items:center' }) +
        v.row([
            v.col([
                v.row([v.obj('pl-used-4', 'Conn #4', { tip: ['active-conn', 'Connection currently executing a query for a client'] })], { cls: 'pv-area' }),
                v.label('ui.label.in_use', 'In Use')
            ], { gap: 10 }),
            v.col([
                v.row([
                    v.obj('pl-free-1', 'Conn #1', { visible: true, tip: ['idle-conn', 'Idle connection ready to be acquired by a client'] }),
                    v.obj('pl-free-2', 'Conn #2', { visible: true, tip: ['idle-conn', 'Idle connection ready to be acquired by a client'] }),
                    v.obj('pl-free-3', 'Conn #3', { visible: true, tip: ['idle-conn', 'Idle connection ready to be acquired by a client'] }),
                    v.obj('pl-free-4', 'Conn #4', { visible: true, tip: ['idle-conn', 'Idle connection ready to be acquired by a client'] })
                ], { gap: 14, cls: 'pv-area' }),
                v.label('ui.label.available', 'Available')
            ], { gap: 10 })
        ], { gap: 60, style: 'margin-top:40px' });
    },
    relations: [
        ['pl-client', 'pl-pool', 'depend'],
        ['pl-pool', 'pl-connection', 'compose']
    ],
    steps: [
        { elementId: 'pl-pool', label: 'acquire()',
              description: 'Client calls acquire() on the ConnectionPool', logType: 'REQUEST', arrowFromId: 'pl-client' },
        { elementId: 'pl-free-4', label: 'available.pop()',
              description: 'Four idle connections are waiting: the pool takes the last one', logType: 'POOL' },
        { elementId: 'pl-used-4', label: 'inUse.push(conn)',
              description: 'Conn #4 moves from Available to In Use', logType: 'POOL', showId: 'pl-used-4', hideId: 'pl-free-4', values: { 'pl-val-available': '3', 'pl-val-in-use': '1' } },
        { elementId: 'pl-client', label: 'return Conn #4',
              description: 'The client borrows a ready connection — nothing had to be opened', logType: 'RESPONSE', arrowFromId: 'pl-pool' },
        { elementId: 'pl-used-4', label: 'execute("SELECT * FROM users")',
              description: 'The client runs its SQL query through Conn #4', logType: 'FLOW', arrowFromId: 'pl-client' },
        { elementId: 'pl-pool', label: 'release(conn)',
              description: 'The client must give the connection back, or the pool will run dry', logType: 'REQUEST', arrowFromId: 'pl-client' },
        { elementId: 'pl-free-4', label: 'available.push(conn)',
              description: 'Conn #4 returns to Available: it is reset, not destroyed', logType: 'POOL', showId: 'pl-free-4', hideId: 'pl-used-4', arrowFromId: 'pl-used-4', values: { 'pl-val-available': '4', 'pl-val-in-use': '0' } },
        { elementId: 'pl-pool', label: 'acquire()',
              description: 'Another client calls acquire()', logType: 'REQUEST', arrowFromId: 'pl-client' },
        { elementId: 'pl-used-4', label: 'Conn #4',
              description: 'The same Conn #4 goes to work again — no new object was created', logType: 'POOL', showId: 'pl-used-4', hideId: 'pl-free-4', values: { 'pl-val-available': '3', 'pl-val-in-use': '1' } }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['pool'].codeExamples = {
    connections: {
        php: `<?php
declare(strict_types=1);

class Connection
{
    public string $status = 'idle';

    public function __construct(public readonly string $id) {}

    public function execute(string $sql): array
    {
        $this->status = 'busy';
        $result = ['rows' => "Result of: {$sql}"];
        $this->status = 'idle';
        return $result;
    }

    public function isValid(): bool
    {
        return true; // health check
    }
}

class ConnectionPool
{
    /** @var list<Connection> */
    private array $available = [];
    /** @var list<Connection> */
    private array $inUse = [];

    public function __construct(private readonly int $maxSize)
    {
        for ($i = 1; $i <= $maxSize; $i++) {
            $this->available[] = new Connection("Conn #{$i}");
        }
    }

    public function acquire(): Connection
    {
        $conn = array_pop($this->available)
            ?? throw new \\RuntimeException('Pool exhausted');
        $conn->status = 'active';
        $this->inUse[] = $conn;
        return $conn;
    }

    public function release(Connection $conn): void
    {
        $this->inUse = array_values(array_filter($this->inUse, static fn(Connection $c) => $c !== $conn));
        $conn->status = 'idle';
        $this->available[] = $conn;
    }

    public function size(): int      { return count($this->available) + count($this->inUse); }
    public function available(): int { return count($this->available); }
}

// Client
$pool = new ConnectionPool(4);
$conn = $pool->acquire();
echo $conn->execute('SELECT * FROM users')['rows'], PHP_EOL;
$pool->release($conn);
echo "Available: {$pool->available()}/{$pool->size()}\\n";`,

        go: `package main

import (
	"fmt"
	"sync"
)

type Connection struct {
	ID     string
	Status string
}

func (c *Connection) Execute(sql string) string {
	c.Status = "busy"
	result := fmt.Sprintf("Result of: %s", sql)
	c.Status = "idle"
	return result
}

func (c *Connection) IsValid() bool { return true }

type ConnectionPool struct {
	mu        sync.Mutex
	available []*Connection
	inUse     []*Connection
	maxSize   int
}

func NewConnectionPool(maxSize int) *ConnectionPool {
	pool := &ConnectionPool{maxSize: maxSize}
	for i := 1; i <= maxSize; i++ {
		pool.available = append(pool.available, &Connection{
			ID: fmt.Sprintf("Conn #%d", i), Status: "idle",
		})
	}
	return pool
}

func (p *ConnectionPool) Acquire() (*Connection, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if len(p.available) == 0 {
		return nil, fmt.Errorf("pool exhausted")
	}
	conn := p.available[len(p.available)-1]
	p.available = p.available[:len(p.available)-1]
	conn.Status = "active"
	p.inUse = append(p.inUse, conn)
	return conn, nil
}

func (p *ConnectionPool) Release(conn *Connection) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for i, c := range p.inUse {
		if c == conn {
			p.inUse = append(p.inUse[:i], p.inUse[i+1:]...)
			break
		}
	}
	conn.Status = "idle"
	p.available = append(p.available, conn)
}

func (p *ConnectionPool) Size() int      { return len(p.available) + len(p.inUse) }
func (p *ConnectionPool) Available() int { return len(p.available) }

func main() {
	pool := NewConnectionPool(4)
	conn, _ := pool.Acquire()
	fmt.Println(conn.Execute("SELECT * FROM users"))
	pool.Release(conn)
	fmt.Printf("Available: %d/%d\\n", pool.Available(), pool.Size())
}`,

        python: `from dataclasses import dataclass
from typing import Self


@dataclass(slots=True)
class Connection:
    id: str
    status: str = "idle"

    def execute(self, sql: str) -> dict:
        self.status = "busy"
        result = {"rows": f"Result of: {sql}"}
        self.status = "idle"
        return result

    def is_valid(self) -> bool:
        return True


class ConnectionPool:
    def __init__(self, max_size: int) -> None:
        self._max_size = max_size
        self._available: list[Connection] = [
            Connection(id=f"Conn #{i}") for i in range(1, max_size + 1)
        ]
        self._in_use: list[Connection] = []

    def acquire(self) -> Connection:
        if not self._available:
            raise RuntimeError("Pool exhausted")
        conn = self._available.pop()
        conn.status = "active"
        self._in_use.append(conn)
        return conn

    def release(self, conn: Connection) -> None:
        self._in_use.remove(conn)
        conn.status = "idle"
        self._available.append(conn)

    def size(self) -> int:
        return len(self._available) + len(self._in_use)

    def available(self) -> int:
        return len(self._available)


# Client
pool = ConnectionPool(max_size=4)
conn = pool.acquire()
print(conn.execute("SELECT * FROM users"))
pool.release(conn)
print(f"Available: {pool.available()}/{pool.size()}")`,

        rust: `use std::sync::Mutex;
use std::fmt;

struct Connection {
    id: String,
    status: String,
}

impl Connection {
    fn new(id: &str) -> Self {
        Self { id: id.to_string(), status: "idle".to_string() }
    }

    fn execute(&mut self, sql: &str) -> String {
        self.status = "busy".to_string();
        let result = format!("Result of: {sql}");
        self.status = "idle".to_string();
        result
    }

    fn is_valid(&self) -> bool { true }
}

impl fmt::Display for Connection {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}({})", self.id, self.status)
    }
}

struct ConnectionPool {
    available: Mutex<Vec<Connection>>,
}

impl ConnectionPool {
    fn new(max_size: usize) -> Self {
        let conns = (1..=max_size)
            .map(|i| Connection::new(&format!("Conn #{i}")))
            .collect();
        Self { available: Mutex::new(conns) }
    }

    fn acquire(&self) -> Option<Connection> {
        let mut pool = self.available.lock().unwrap();
        pool.pop().map(|mut c| { c.status = "active".into(); c })
    }

    fn release(&self, mut conn: Connection) {
        conn.status = "idle".into();
        self.available.lock().unwrap().push(conn);
    }

    fn available(&self) -> usize {
        self.available.lock().unwrap().len()
    }
}

fn main() {
    let pool = ConnectionPool::new(4);
    let mut conn = pool.acquire().expect("Pool exhausted");
    println!("{}", conn.execute("SELECT * FROM users"));
    pool.release(conn);
    println!("Available: {}", pool.available());
}`
    }
}
