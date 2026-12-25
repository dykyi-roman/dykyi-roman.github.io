/* ===== Singleton Pattern ===== */

PV.patterns['singleton'] = {};

PV.patterns['singleton'].modes = [
    { id: 'database', label: 'Database', desc: 'A DatabaseConnection singleton ensures only one connection instance exists. Multiple clients call getInstance() — the first call creates the connection, subsequent calls return the same instance. All clients share a single connection object.' }
];

PV.patterns['singleton'].depRules = [
    { name: 'Singleton', role: 'Stores its own unique instance; provides global access via static getInstance()' },
    { name: 'Client', role: 'Accesses the singleton exclusively through getInstance(), never via constructor' }
];

PV.patterns['singleton'].details = {
    database: {
        principles: [
            'Ensure a class has only one instance — the constructor is private, getInstance() is the sole entry point',
            'Lazy initialization: the instance is created only when first requested, not at application startup',
            'Thread safety: in concurrent environments, getInstance() must handle race conditions (double-checked locking, volatile, enum, or synchronized block)',
            'Global state risk: while Singleton provides controlled access, the shared mutable state can lead to unexpected side effects across the system',
            'Single Responsibility tension: the class manages both its business logic (query, connect) and its own lifecycle (instance creation and storage)'
        ],
        concepts: [
            { term: 'Lazy Initialization', definition: 'The instance is not created until the first call to getInstance(), saving resources if the singleton is never used during the application lifecycle.' },
            { term: 'Double-Checked Locking', definition: 'A thread-safety optimization: check if instance is null without synchronization first, then synchronize only for the creation block — avoids lock overhead on every call.' },
            { term: 'Registry of Singletons', definition: 'A pattern where multiple singleton classes register themselves in a central registry, allowing lookup by name or type — useful when multiple controlled-instance classes coexist.' },
            { term: 'Private Constructor', definition: 'The constructor is made private to prevent external instantiation. Only the static getInstance() method can create the object, enforcing the single-instance guarantee.' }
        ],
        tradeoffs: {
            pros: [
                'Guarantees exactly one instance — prevents resource conflicts (e.g., multiple DB connections competing for the same port)',
                'Global access without global variables — cleaner than static fields scattered across code',
                'Lazy initialization saves resources when the instance is not always needed',
                'Easy to implement in most languages with minimal boilerplate'
            ],
            cons: [
                'Violates Single Responsibility Principle — the class manages its own lifecycle and business logic',
                'Makes unit testing harder — difficult to mock or replace the singleton in test environments',
                'Introduces hidden dependencies — any class can call getInstance() without declaring the dependency in its constructor or interface',
                'Thread safety adds complexity and potential performance overhead in concurrent environments'
            ],
            whenToUse: 'Use when exactly one instance of a class is needed system-wide (e.g., configuration manager, logging service, hardware driver interface), and you want controlled, lazy access to that instance.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('singleton', 'database', {
    request: 'Three clients share one DB connection',

    view: function(v) {
        return v.row([
            v.cls('sg-client1', 'Client 1', { methods: ['useDatabase()'], tip: ['client1', 'First client — calls getInstance() which triggers instance creation'] }),
            v.cls('sg-client2', 'Client 2', { methods: ['useDatabase()'], tip: ['client2', 'Second client — calls getInstance() and receives the same instance'] }),
            v.cls('sg-client3', 'Client 3', { methods: ['useDatabase()'], tip: ['client3', 'Third client — calls getInstance() and receives the same instance again'] })
        ], { gap: 130 }) +
        v.row([
            v.cls('sg-singleton', 'DatabaseConnection', {
                fields: [
                    { text: '-instance: DatabaseConnection =', isStatic: true, live: 'sg-val-instance', value: 'null' },
                    '-host: string',
                    '-port: int'
                ],
                methods: [
                    { text: '+getInstance(): DatabaseConnection', isStatic: true },
                    '+query(sql): Result',
                    '-DatabaseConnection()'
                ],
                tip: ['singleton', 'Singleton class — stores its own unique instance in a static field and provides global access via getInstance()']
            }),
            v.obj('sg-obj-instance', ':DatabaseConnection', { tip: ['obj-instance', 'The single shared instance — created on first call to getInstance()'] })
        ], { gap: 90, style: 'margin-top:60px;align-items:center' });
    },
    legend: { flow: ['ui.legend.get_instance', 'getInstance()'] },
    relations: [
        ['sg-client1', 'sg-singleton', 'depend', { shift: -26 }],
        ['sg-client2', 'sg-singleton', 'depend', { shift: -20 }],
        ['sg-client3', 'sg-singleton', 'depend']
    ],
    steps: [
        { elementId: 'sg-singleton', label: 'getInstance()',
              description: 'Client 1 needs a database connection — calls DatabaseConnection.getInstance()', logType: 'REQUEST', arrowFromId: 'sg-client1' },
        { elementId: 'sg-singleton', label: 'instance == null',
              description: 'instance == null? Yes — first call, must create new instance', logType: 'FLOW' },
        { elementId: 'sg-obj-instance', label: 'new DatabaseConnection()',
              description: 'new DatabaseConnection() — private constructor called, singleton instance stored in static field', logType: 'CREATE', spawnId: 'sg-obj-instance', values: { 'sg-val-instance': ':DatabaseConnection' } },
        { elementId: 'sg-client1', label: 'return instance',
              description: 'Client 1 receives the singleton DatabaseConnection instance', logType: 'RESPONSE', arrowFromId: 'sg-singleton' },
        { elementId: 'sg-singleton', label: 'getInstance()',
              description: 'Client 2 needs a database connection — calls DatabaseConnection.getInstance()', logType: 'REQUEST', arrowFromId: 'sg-client2' },
        { elementId: 'sg-singleton', label: 'instance != null',
              description: 'instance == null? No — instance already exists, reuse it', logType: 'FLOW' },
        { elementId: 'sg-client2', label: 'return instance',
              description: 'Client 2 receives the exact same DatabaseConnection object — no new instance created', logType: 'RESPONSE', arrowFromId: 'sg-singleton' },
        { elementId: 'sg-singleton', label: 'getInstance()',
              description: 'Client 3 needs a database connection — calls DatabaseConnection.getInstance()', logType: 'REQUEST', arrowFromId: 'sg-client3' },
        { elementId: 'sg-client3', label: 'return instance',
              description: 'Client 3 receives the same DatabaseConnection — all three clients share one instance', logType: 'RESPONSE', arrowFromId: 'sg-singleton' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['singleton'].codeExamples = {
    database: {
        php: `<?php
declare(strict_types=1);

class DatabaseConnection
{
    private static ?self $instance = null;

    private function __construct(
        private readonly string $host,
        private readonly int $port,
    ) {
        $this->connect();
    }

    public static function getInstance(): self
    {
        return self::$instance ??= new self('localhost', 5432);
    }

    private function connect(): void
    {
        // establish connection
    }

    public function query(string $sql): array
    {
        return ['result' => "Executed: {$sql}"];
    }

    private function __clone(): void {}
    public function __wakeup(): never { throw new \\Exception('Cannot unserialize'); }
}

// Three clients share one connection
$conn1 = DatabaseConnection::getInstance();
$conn2 = DatabaseConnection::getInstance();
$conn3 = DatabaseConnection::getInstance();
var_dump($conn1 === $conn2); // true
var_dump($conn2 === $conn3); // true
$conn1->query('SELECT * FROM users');`,

        go: `package main

import (
	"fmt"
	"sync"
)

type DatabaseConnection struct {
	Host string
	Port int
}

func (db *DatabaseConnection) connect() {
	// establish connection
}

func (db *DatabaseConnection) Query(sql string) string {
	return fmt.Sprintf("Executed: %s", sql)
}

var (
	instance *DatabaseConnection
	once     sync.Once
)

func GetInstance() *DatabaseConnection {
	once.Do(func() {
		instance = &DatabaseConnection{Host: "localhost", Port: 5432}
		instance.connect()
	})
	return instance
}

func main() {
	conn1 := GetInstance()
	conn2 := GetInstance()
	conn3 := GetInstance()
	fmt.Println(conn1 == conn2) // true
	fmt.Println(conn2 == conn3) // true
	fmt.Println(conn1.Query("SELECT * FROM users"))
}`,

        python: `from threading import Lock
from typing import Self


class DatabaseConnection:
    _instance: Self | None = None
    _lock: Lock = Lock()

    def __init__(self, host: str, port: int) -> None:
        self.host = host
        self.port = port
        self._connect()

    def __new__(cls, *args: object, **kwargs: object) -> Self:
        raise RuntimeError("Use getInstance() instead")

    @classmethod
    def get_instance(cls) -> Self:
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    instance = object.__new__(cls)
                    instance.host = "localhost"
                    instance.port = 5432
                    instance._connect()
                    cls._instance = instance
        return cls._instance

    def _connect(self) -> None:
        pass  # establish connection

    def query(self, sql: str) -> dict:
        return {"result": f"Executed: {sql}"}


# Three clients share one connection
conn1 = DatabaseConnection.get_instance()
conn2 = DatabaseConnection.get_instance()
conn3 = DatabaseConnection.get_instance()
print(conn1 is conn2)  # True
print(conn2 is conn3)  # True
print(conn1.query("SELECT * FROM users"))`,

        rust: `use std::sync::OnceLock;
use std::fmt;

struct DatabaseConnection {
    host: String,
    port: u16,
}

impl DatabaseConnection {
    fn connect(host: &str, port: u16) -> Self {
        Self { host: host.to_string(), port }
    }

    fn query(&self, sql: &str) -> String {
        format!("Executed on {}:{}: {}", self.host, self.port, sql)
    }
}

impl fmt::Display for DatabaseConnection {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "DB({}:{})", self.host, self.port)
    }
}

static INSTANCE: OnceLock<DatabaseConnection> = OnceLock::new();

fn get_instance() -> &'static DatabaseConnection {
    INSTANCE.get_or_init(|| {
        DatabaseConnection::connect("localhost", 5432)
    })
}

fn main() {
    let conn1 = get_instance();
    let conn2 = get_instance();
    let conn3 = get_instance();
    // All three are the same reference
    assert!(std::ptr::eq(conn1, conn2));
    assert!(std::ptr::eq(conn2, conn3));
    println!("{}", conn1.query("SELECT * FROM users"));
}`
    }
}
