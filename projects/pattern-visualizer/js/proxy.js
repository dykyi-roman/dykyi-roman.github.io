/* ===== Proxy Pattern ===== */

PV.patterns['proxy'] = {};

PV.patterns['proxy'].modes = [
    { id: 'caching', label: 'Database Caching', desc: 'CachingProxy intercepts SQL queries and caches results. On cache miss, it delegates to RealDatabase and stores the result. On cache hit, it returns the cached result without touching the database — improving performance for repeated queries.' }
];

PV.patterns['proxy'].depRules = [
    { name: 'Subject (DatabaseQuery)', role: 'Interface for both the real service and the proxy' },
    { name: 'RealSubject (RealDatabase)', role: 'The actual service that performs expensive operations' },
    { name: 'Proxy (CachingProxy)', role: 'Controls access to the RealSubject and adds caching behavior' },
    { name: 'Client', role: 'Works with the Subject interface, unaware of the proxy' }
];

PV.patterns['proxy'].details = {
    caching: {
        principles: [
            'Provide a surrogate or placeholder for another object to control access to it',
            'The proxy and real subject implement the same interface — they are interchangeable',
            'The proxy can add behavior (caching, access control, logging) without modifying the real subject',
            'Lazy initialization: defer creation of expensive objects until they are actually needed',
            'Transparent to the client — the client does not know whether it talks to a proxy or the real object'
        ],
        concepts: [
            { term: 'Virtual Proxy', definition: 'Delays creation of expensive objects until needed. Creates the real object on first access and caches it for subsequent use.' },
            { term: 'Protection Proxy', definition: 'Controls access to the real object based on permissions. Checks credentials before delegating the request.' },
            { term: 'Caching Proxy', definition: 'Stores results of expensive operations and returns cached data for identical requests, avoiding repeated computation or network calls.' },
            { term: 'Smart Reference', definition: 'Performs additional actions when the real object is accessed, such as reference counting, logging, or thread locking.' }
        ],
        tradeoffs: {
            pros: [
                'Controls access without clients knowing about it',
                'Caching proxy dramatically improves performance for repeated operations',
                'Follows Open/Closed Principle — add behavior without modifying the real object',
                'Can manage the lifecycle of the real service object'
            ],
            cons: [
                'Adds an extra layer of indirection, increasing complexity',
                'Response time may increase due to proxy processing overhead',
                'Cache invalidation is hard — stale data can cause subtle bugs',
                'Proxy must be kept in sync with the real subject\'s interface'
            ],
            whenToUse: 'Use when you need lazy initialization (virtual proxy), access control (protection proxy), caching of expensive operations, logging, or when the real object is remote and you want a local representative.'
        }
    }
};

/* ===== Diagram & Flow ===== */

PV.registerMode('proxy', 'caching', {
    request: 'Database query with Caching Proxy',

    view: function(v) {
        return v.row([
            v.cls('px-client', 'Client', { methods: ['showUsers()'], tip: ['client', 'Client that sends SQL queries through the proxy'] }),
            v.cls('px-subject', 'DatabaseQuery', { stereotype: 'interface', methods: [{ text: 'query(sql): ResultSet', abstract: true }], tip: ['subject', 'Subject interface declaring the query() contract'] })
        ], { gap: 230, style: 'align-items:center' }) +
        v.row([
            v.cls('px-proxy', 'CachingProxy', {
                fields: ['realDb: DatabaseQuery', { text: 'cache: Map =', live: 'px-val-cache', value: '{ }' }],
                methods: ['query(sql): ResultSet'],
                tip: ['proxy', 'CachingProxy that intercepts queries and caches results']
            }),
            v.col([
                v.cls('px-real', 'RealDatabase', { methods: ['query(sql): ResultSet'], tip: ['real', 'RealDatabase that executes actual SQL queries'] }),
                v.obj('px-obj-result', ':ResultSet', { tip: ['obj-result', 'ResultSet returned from database query'] })
            ], { gap: 60 })
        ], { gap: 200, style: 'margin-top:50px' });
    },
    relations: [
        ['px-client', 'px-subject', 'depend'],
        ['px-proxy', 'px-subject', 'implement'],
        ['px-real', 'px-subject', 'implement'],
        ['px-proxy', 'px-real', 'aggregate']
    ],
    steps: [
        { elementId: 'px-proxy', label: 'query("SELECT * FROM users")',
              description: 'The client holds a DatabaseQuery and does not know it is a proxy', logType: 'REQUEST', arrowFromId: 'px-client' },
        { elementId: 'px-proxy', label: 'cache[sql]',
              description: 'The proxy looks in its cache first: a miss', logType: 'CACHE' },
        { elementId: 'px-real', label: 'realDb.query(sql)',
              description: 'Only now is the real database asked', logType: 'FLOW' },
        { elementId: 'px-obj-result', label: 'new ResultSet()',
              description: 'RealDatabase runs the expensive query and builds the result', logType: 'CREATE', spawnId: 'px-obj-result' },
        { elementId: 'px-proxy', label: 'cache[sql] = result',
              description: 'The proxy keeps the result under the text of the query', logType: 'CACHE', values: { 'px-val-cache': '{ sql \u2192 :ResultSet }' } },
        { elementId: 'px-client', label: 'return :ResultSet',
              description: 'The client gets what it asked for', logType: 'RESPONSE' },
        { elementId: 'px-proxy', label: 'query("SELECT * FROM users")',
              description: 'The same query again', logType: 'REQUEST', arrowFromId: 'px-client' },
        { elementId: 'px-proxy', label: 'cache[sql]',
              description: 'A hit: RealDatabase is not called at all', logType: 'CACHE' },
        { elementId: 'px-client', label: 'return :ResultSet',
              description: 'The same result, without a trip to the database', logType: 'RESPONSE' }
    ]
});

/* ===== Code Examples ===== */

PV.patterns['proxy'].codeExamples = {
    caching: {
        php: `<?php
declare(strict_types=1);

interface DatabaseQuery
{
    public function query(string $sql): array;
}

class RealDatabase implements DatabaseQuery
{
    public function query(string $sql): array
    {
        // Expensive operation: execute SQL against real database
        return ['rows' => [['id' => 1, 'name' => 'Alice']], 'sql' => $sql];
    }
}

class CachingProxy implements DatabaseQuery
{
    /** @var array<string, array> */
    private array $cache = [];

    public function __construct(
        private readonly DatabaseQuery $realDb,
    ) {}

    public function query(string $sql): array
    {
        if (isset($this->cache[$sql])) {
            echo "Cache HIT: {$sql}\\n";
            return $this->cache[$sql];
        }

        echo "Cache MISS: {$sql}\\n";
        $result = $this->realDb->query($sql);
        $this->cache[$sql] = $result;

        return $result;
    }
}

// Client code — works with DatabaseQuery interface
$db = new CachingProxy(new RealDatabase());

$result1 = $db->query('SELECT * FROM users');  // MISS — hits real DB
$result2 = $db->query('SELECT * FROM users');  // HIT  — from cache
$result3 = $db->query('SELECT * FROM orders'); // MISS — different query`,

        go: `package main

import "fmt"

type DatabaseQuery interface {
	Query(sql string) map[string]interface{}
}

type RealDatabase struct{}

func (r *RealDatabase) Query(sql string) map[string]interface{} {
	// Expensive operation: execute SQL against real database
	return map[string]interface{}{
		"rows": []map[string]string{{"id": "1", "name": "Alice"}},
		"sql":  sql,
	}
}

type CachingProxy struct {
	realDb DatabaseQuery
	cache  map[string]map[string]interface{}
}

func NewCachingProxy(realDb DatabaseQuery) *CachingProxy {
	return &CachingProxy{
		realDb: realDb,
		cache:  make(map[string]map[string]interface{}),
	}
}

func (p *CachingProxy) Query(sql string) map[string]interface{} {
	if result, ok := p.cache[sql]; ok {
		fmt.Printf("Cache HIT: %s\\n", sql)
		return result
	}

	fmt.Printf("Cache MISS: %s\\n", sql)
	result := p.realDb.Query(sql)
	p.cache[sql] = result

	return result
}

func main() {
	db := NewCachingProxy(&RealDatabase{})

	db.Query("SELECT * FROM users")  // MISS
	db.Query("SELECT * FROM users")  // HIT
	db.Query("SELECT * FROM orders") // MISS
}`,

        python: `from abc import ABC, abstractmethod
from typing import override


class DatabaseQuery(ABC):
    @abstractmethod
    def query(self, sql: str) -> dict:
        ...


class RealDatabase(DatabaseQuery):
    @override
    def query(self, sql: str) -> dict:
        # Expensive operation: execute SQL against real database
        return {"rows": [{"id": 1, "name": "Alice"}], "sql": sql}


class CachingProxy(DatabaseQuery):
    def __init__(self, real_db: DatabaseQuery) -> None:
        self._real_db = real_db
        self._cache: dict[str, dict] = {}

    @override
    def query(self, sql: str) -> dict:
        if sql in self._cache:
            print(f"Cache HIT: {sql}")
            return self._cache[sql]

        print(f"Cache MISS: {sql}")
        result = self._real_db.query(sql)
        self._cache[sql] = result

        return result


# Client code — works with DatabaseQuery interface
db = CachingProxy(RealDatabase())

result1 = db.query("SELECT * FROM users")   # MISS
result2 = db.query("SELECT * FROM users")   # HIT
result3 = db.query("SELECT * FROM orders")  # MISS`,

        rust: `use std::collections::HashMap;

trait DatabaseQuery {
    fn query(&mut self, sql: &str) -> QueryResult;
}

#[derive(Clone, Debug)]
struct QueryResult {
    rows: Vec<Vec<String>>,
    sql: String,
}

struct RealDatabase;

impl DatabaseQuery for RealDatabase {
    fn query(&mut self, sql: &str) -> QueryResult {
        // Expensive operation: execute SQL against real database
        QueryResult {
            rows: vec![vec!["1".into(), "Alice".into()]],
            sql: sql.to_string(),
        }
    }
}

struct CachingProxy {
    real_db: Box<dyn DatabaseQuery>,
    cache: HashMap<String, QueryResult>,
}

impl CachingProxy {
    fn new(real_db: Box<dyn DatabaseQuery>) -> Self {
        Self {
            real_db,
            cache: HashMap::new(),
        }
    }
}

impl DatabaseQuery for CachingProxy {
    fn query(&mut self, sql: &str) -> QueryResult {
        if let Some(cached) = self.cache.get(sql) {
            println!("Cache HIT: {sql}");
            return cached.clone();
        }

        println!("Cache MISS: {sql}");
        let result = self.real_db.query(sql);
        self.cache.insert(sql.to_string(), result.clone());

        result
    }
}

fn main() {
    let mut db = CachingProxy::new(Box::new(RealDatabase));

    db.query("SELECT * FROM users");  // MISS
    db.query("SELECT * FROM users");  // HIT
    db.query("SELECT * FROM orders"); // MISS
}`
    }
};
