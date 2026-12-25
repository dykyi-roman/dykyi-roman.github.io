/* ===== Hash Table ===== */
AV['hash-table'] = { name: 'Hash Table' };

AV['hash-table'].modes = [
    { id: 'chaining', label: 'Chaining', desc: 'Separate Chaining: each bucket holds a linked list of keys. On collision, the new key is appended to the chain.' },
    { id: 'linear-probing', label: 'Linear Probing', desc: 'Open Addressing with Linear Probing: each bucket holds at most one key. On collision, the next slots are probed one by one until an empty one is found.' },
    { id: 'search', label: 'Search', desc: 'Search for a key in an already filled hash table with chaining: its hash gives the bucket, then the chain is traversed until the key is found or the chain ends.' }
];

AV['hash-table'].depRules = [
    { name: 'Time (Average Insert)', role: 'O(1) — constant with good hash function', type: 'good' },
    { name: 'Time (Average Search)', role: 'O(1) — constant with good hash function', type: 'good' },
    { name: 'Time (Worst Insert)', role: 'O(n) — all keys collide to same bucket', type: 'bad' },
    { name: 'Time (Worst Search)', role: 'O(n) — degenerate chain or full table', type: 'bad' },
    { name: 'Space', role: 'O(n + m) — n keys + m buckets', type: 'info' },
    { name: 'Hash Function', role: 'h(k) = charSum(k) mod m — sum of character codes', type: 'info' }
];

AV['hash-table'].details = {
    chaining: {
        principles: [
            'Compute the hash index: h(key) = charSum(key) mod tableSize',
            'If the bucket at index h is empty, insert the key directly',
            'If the bucket is occupied (collision), walk its linked list (chain): the key may already be there; a new one is appended at the end',
            'Each bucket can hold an unlimited number of keys via chaining',
            'Load factor α = n/m can exceed 1 without table restructuring'
        ],
        concepts: [
            { term: 'Hash Function', definition: 'Maps a key to a bucket index. h(k) = charSum(k) mod m sums the character codes of the key. It ignores their order, so anagrams always collide: good enough for a demo, not for real data.' },
            { term: 'Collision', definition: 'Two different keys hash to the same bucket index. Inevitable by the Pigeonhole Principle.' },
            { term: 'Separate Chaining', definition: 'Each bucket stores a linked list of all keys that hash to that index.' },
            { term: 'Load Factor', definition: 'Ratio α = n/m. Average chain length equals α.' },
            { term: 'Uniform Hashing', definition: 'Assumption that each key is equally likely to hash to any bucket, giving O(1 + α) on average.' }
        ],
        tradeoffs: {
            pros: [
                'Simple to implement — just a linked list per bucket',
                'Handles any load factor without resizing',
                'Deletion is straightforward',
                'Performance degrades gracefully'
            ],
            cons: [
                'Extra memory for linked list pointers',
                'Poor cache locality',
                'O(n) worst case when all keys collide',
                'Requires dynamic memory allocation'
            ],
            whenToUse: 'Use separate chaining when the load factor is unpredictable, deletions are frequent, or simplicity is preferred.'
        }
    },
    'linear-probing': {
        principles: [
            'Compute the hash index: h(key) = charSum(key) mod tableSize',
            'If the slot is empty, insert the key directly',
            'If occupied, probe to the next slot: (h + 1) mod m, (h + 2) mod m, ...',
            'Continue probing until an empty slot is found',
            'Load factor must stay below 1.0'
        ],
        concepts: [
            { term: 'Open Addressing', definition: 'All keys stored directly in the table. On collision, probe alternative slots.' },
            { term: 'Linear Probing', definition: 'On collision at h, try h+1, h+2, h+3, etc. (mod table size).' },
            { term: 'Primary Clustering', definition: 'Consecutive occupied slots form clusters, degrading performance.' },
            { term: 'Load Factor', definition: 'At α=0.5 a successful search takes ≈ 1.5 probes on average and an insertion ≈ 2.5; at α=0.9 they take ≈ 5.5 and ≈ 50.5.' },
            { term: 'Tombstone', definition: 'Deleted slots marked as \'deleted\' to avoid breaking probe chains.' }
        ],
        tradeoffs: {
            pros: [
                'Cache-friendly — contiguous memory access',
                'No extra pointers or allocation',
                'Simple implementation',
                'Good performance at low load factors'
            ],
            cons: [
                'Primary clustering degrades performance',
                'Deletion requires tombstones or shifting the next keys back',
                'Must resize before becoming full',
                'Sharp degradation above 70% load'
            ],
            whenToUse: 'Use linear probing when memory is limited, cache performance matters, and load factor stays low (< 0.7).'
        }
    },
    search: {
        principles: [
            'Compute the hash: h(target) = charSum(target) mod tableSize',
            'Go to the bucket at index h',
            'Traverse the chain comparing each node with the target',
            'Return found or not-found result'
        ],
        concepts: [
            { term: 'Successful Search', definition: 'Target exists. With chaining it takes about 1 + α/2 key comparisons on average.' },
            { term: 'Unsuccessful Search', definition: 'Target absent. With chaining it is compared with the whole chain, α keys on average.' },
            { term: 'Expected Probes', definition: 'Number of slots examined. Depends on load factor and collision strategy.' }
        ],
        tradeoffs: {
            pros: [
                'O(1) average-case search time',
                'No need to sort data',
                'Consistent performance regardless of insertion order'
            ],
            cons: [
                'O(n) worst case with many collisions',
                'Hash function quality affects performance',
                'No range queries or ordered traversal'
            ],
            whenToUse: 'Use hash-based search for exact-match lookups where average O(1) time is critical.'
        }
    }
};

(function() {
    'use strict';

    var SIZE = 11;

    var WORDS = [
        'cat', 'dog', 'sun', 'map', 'key', 'box', 'pen', 'cup',
        'hat', 'jar', 'log', 'net', 'owl', 'pie', 'red', 'sky',
        'toy', 'van', 'web', 'zip', 'arm', 'bug', 'cow', 'fig',
        'gem', 'hop', 'ice', 'joy', 'kit', 'oak'
    ];

    /* Different keys, half of them numbers and half of them words */
    function randomKeys(count) {
        var numbers = AV.shuffle(AV.range(10, 99)).slice(0, Math.floor(count / 2)).map(String);
        var words = AV.shuffle(WORDS).slice(0, count - numbers.length);
        return AV.shuffle(numbers.concat(words));
    }

    /* ===== The Hash Function and the Table ===== */
    function codesOf(key) {
        return key.split('').map(function(char) { return char.charCodeAt(0); });
    }

    function hashOf(key) {
        return codesOf(key).reduce(function(sum, code) { return sum + code; }, 0) % SIZE;
    }

    /* A list of keys per bucket */
    function newTable() {
        return AV.range(1, SIZE).map(function() { return []; });
    }

    function chainedTable(keys) {
        var table = newTable();
        keys.forEach(function(key) { table[hashOf(key)].push(key); });
        return table;
    }

    /* ===== Parts of the Picture ===== */
    /* h("cat") = (99+97+116) mod 11 = 4 */
    function formula(host) {
        var text = AV.el('span');
        var panel = AV.el('div', { 'class': 'av-formula' }, [AV.caption('av.hash.formula_label', 'Hash function:'), text]);
        host.append(panel);

        return function(frame) {
            var key = frame.key;
            panel.classList.toggle('is-active', !!frame.now.hashing);
            if (key === null) text.replaceChildren('h(k) = charSum(k) mod ' + SIZE);
            else text.replaceChildren(
                'h("', AV.el('b', null, key), '") = (' + codesOf(key).join('+') + ') mod ' + SIZE + ' = ',
                AV.el('b', null, String(hashOf(key)))
            );
        };
    }

    /* frame.table with the states of the buckets, by index, and of the keys, by 'index,position in the chain'.
     * Every bucket has room for its whole chain from the start: nothing moves when it grows */
    function buckets(host, data, mode) {
        var grid = AV.el('div', { 'class': 'av-hash' });
        var slots = (mode.chained ? chainedTable(data.keys) : newTable()).map(function(chain, index) {
            var slot = AV.el('div', { 'class': 'av-hash-slot' });
            var depth = Math.max(chain.length, 1);
            grid.append(AV.el('div', { 'class': 'av-hash-bucket', style: '--av-depth: ' + depth }, [String(index), slot]));
            return slot;
        });
        host.append(grid);

        return function(frame) {
            var bucketStates = Object.assign({}, frame.buckets, frame.now.buckets);
            var keyStates = Object.assign({}, frame.keys, frame.now.keys);
            slots.forEach(function(slot, index) {
                var chain = frame.table[index];
                var state = bucketStates[index];
                slot.className = 'av-hash-slot' + (state ? ' av-hash-' + state : '');
                AV.fit(slot, Math.max(chain.length, 1), function() { return AV.el('span'); }).forEach(function(node, i) {
                    var key = chain[i];
                    node.className = key ? 'av-hash-key av-hash-' + (keyStates[index + ',' + i] || 'occupied') : 'av-hash-none';
                    node.textContent = key || '—';
                });
            });
        };
    }

    function newFrame(table) {
        return { table: table, key: null, buckets: {}, keys: {} };
    }

    /* ===== Steps ===== */
    AV.defineSteps({
        HASH_COMPUTE: {
            label: 'HASH',
            say: ['av.log.hash_compute', 'h(“{key}”) = ({codes}) mod {size} = {index}'],
            apply: function(frame, step) {
                frame.key = step.key;
                frame.buckets = {};
                frame.keys = {};
                frame.now.hashing = true;
            }
        },

        HASH_CHECK: {
            label: 'CHECK', pace: 0.7,
            say: function(step) {
                return step.length
                    ? ['av.log.hash_bucket_taken', 'Bucket [{index}] is not empty, the length of its chain: {length}']
                    : ['av.log.hash_bucket_empty', 'Bucket [{index}] is empty'];
            },
            apply: function(frame, step) { frame.buckets[step.index] = 'checking'; }
        },

        /* Linear probing looks into the slot (hash + k) mod size */
        HASH_PROBE: {
            label: 'PROBE', stat: 'probes', pace: 0.8,
            say: function(step) {
                return step.other
                    ? ['av.log.hash_probe_taken', 'Probe #{num}: ({hash} + {k}) mod {size} = {index}, the slot is taken by “{other}”']
                    : ['av.log.hash_probe_empty', 'Probe #{num}: ({hash} + {k}) mod {size} = {index}, the slot is empty'];
            },
            apply: function(frame, step) {
                if (step.other) frame.buckets[step.index] = 'probed';
                frame.now.buckets = AV.mark([step.index], 'checking');
            }
        },

        HASH_COLLISION: {
            label: 'COLLISION', stat: 'collisions',
            say: ['av.log.hash_collision', 'Collision at [{index}]: “{other}” is already there'],
            apply: function(frame, step) { frame.now.buckets = AV.mark([step.index], 'collision'); }
        },

        /* Along the chain, key by key */
        KEY_COMPARE: {
            label: 'COMPARE', stat: 'key_compares', pace: 0.7,
            say: function(step) {
                if (step.key === step.other) return ['av.log.key_equal', '“{key}” = “{other}”: the keys are equal'];
                return step.last
                    ? ['av.log.key_differs_last', '“{key}” ≠ “{other}”, and the chain ends here']
                    : ['av.log.key_differs', '“{key}” ≠ “{other}”: go to the next key of the chain'];
            },
            apply: function(frame, step) {
                var id = step.index + ',' + step.position;
                frame.keys[id] = 'examined';
                frame.now.keys = AV.mark([id], 'checking');
            }
        },

        HASH_INSERT: {
            label: 'INSERT', stat: 'insertions',
            say: function(step) {
                return step.length > 1
                    ? ['av.log.hash_append', 'Append “{key}” to the chain of bucket [{index}], its length is now {length}']
                    : ['av.log.hash_insert', 'Insert “{key}” at [{index}]'];
            },
            apply: function(frame, step) {
                frame.table[step.index].push(step.key);
                frame.now.keys = AV.mark([step.index + ',' + (step.length - 1)], 'inserting');
            }
        },

        HASH_FOUND: {
            label: 'FOUND',
            say: ['av.log.hash_found', 'Found “{key}” in bucket [{index}], its place in the chain: {place}'],
            apply: function(frame, step) { frame.keys[step.index + ',' + (step.place - 1)] = 'found'; }
        },

        HASH_NOT_FOUND: {
            label: 'NOT_FOUND',
            say: ['av.log.hash_not_found', '“{key}” could only be in bucket [{index}], so it is not in the table']
        },

        HASH_FILLED: {
            label: 'COMPLETE',
            say: ['av.log.hash_filled', 'All the keys are in the table, load factor α = {keys}/{size}'],
            apply: function(frame) {
                frame.key = null;
                frame.buckets = {};
            }
        }
    });

    function computeHash(key) {
        return { type: 'HASH_COMPUTE', key: key, codes: codesOf(key).join('+'), size: SIZE, index: hashOf(key) };
    }

    /* Compares the key with the chain until it is met */
    function walkChain(key, chain, index) {
        var place = chain.indexOf(key);
        return chain.slice(0, place === -1 ? chain.length : place + 1).map(function(other, i) {
            return { type: 'KEY_COMPARE', key: key, other: other, index: index, position: i, last: i === chain.length - 1 };
        });
    }

    /* ===== Common Parts of the Modes ===== */
    var insertingNote = AV.parts.note('av.insert_label', 'Inserting:', function(frame) {
        return frame.key === null ? '—' : frame.key;
    });

    var LEGEND = {
        empty: { swatch: 'hash-empty', key: 'hash_empty', text: 'Empty Bucket' },
        occupied: { swatch: 'hash-occupied', key: 'hash_occupied', text: 'Occupied' },
        checking: { swatch: 'hash-checking', key: 'checking', text: 'Checking' },
        collision: { swatch: 'hash-collision', key: 'hash_collision', text: 'Collision' },
        examined: { swatch: 'hash-examined', key: 'examined', text: 'Examined' },
        probed: { swatch: 'hash-probed', key: 'probed', text: 'Probed' },
        inserting: { swatch: 'hash-inserting', key: 'hash_inserting', text: 'Inserting' },
        found: { swatch: 'hash-found', key: 'found', text: 'Found' }
    };

    /* ===== Chaining ===== */
    AV['hash-table'].chaining = {
        chained: true,
        view: [insertingNote, formula, buckets],
        stats: ['insertions', 'collisions', 'key_compares'],
        legend: [LEGEND.empty, LEGEND.occupied, LEGEND.checking, LEGEND.collision, LEGEND.examined, LEGEND.inserting],

        data: function() { return { keys: randomKeys(AV.random(8, 10)) }; },

        frame: function() { return newFrame(newTable()); },

        steps: function(data) {
            var table = newTable();
            var steps = [];

            data.keys.forEach(function(key) {
                var index = hashOf(key);
                var chain = table[index];
                steps.push(computeHash(key), { type: 'HASH_CHECK', index: index, length: chain.length });
                if (chain.length) {
                    steps.push({ type: 'HASH_COLLISION', index: index, other: chain[0] });
                    steps = steps.concat(walkChain(key, chain, index));
                }
                chain.push(key);
                steps.push({ type: 'HASH_INSERT', key: key, index: index, length: chain.length });
            });

            return steps.concat({ type: 'HASH_FILLED', keys: data.keys.length, size: SIZE }, { type: 'DONE' });
        }
    };

    /* ===== Linear Probing ===== */
    AV['hash-table']['linear-probing'] = {
        view: [insertingNote, formula, buckets],
        stats: ['insertions', 'collisions', 'probes'],
        legend: [LEGEND.empty, LEGEND.occupied, LEGEND.checking, LEGEND.collision, LEGEND.probed, LEGEND.inserting],

        data: function() { return { keys: randomKeys(9) }; },

        frame: function() { return newFrame(newTable()); },

        steps: function(data) {
            var slots = AV.range(1, SIZE).map(function() { return null; });
            var steps = [];

            data.keys.forEach(function(key) {
                var hash = hashOf(key);
                var k = 0;
                var index, other;
                steps.push(computeHash(key));

                /* The table is never full, so an empty slot is always met */
                do {
                    index = (hash + k) % SIZE;
                    other = slots[index];
                    steps.push({ type: 'HASH_PROBE', num: k + 1, hash: hash, k: k, size: SIZE, index: index, other: other });
                    if (other && k === 0) steps.push({ type: 'HASH_COLLISION', index: index, other: other });
                    k++;
                } while (other);

                slots[index] = key;
                steps.push({ type: 'HASH_INSERT', key: key, index: index, length: 1 });
            });

            return steps.concat({ type: 'HASH_FILLED', keys: data.keys.length, size: SIZE }, { type: 'DONE' });
        }
    };

    /* ===== Search in a Table with Chaining ===== */
    var targetField = {
        name: 'target', key: 'av.hash.searching_label', text: 'Search for:', type: 'select',
        options: function(data) { return data.keys.concat(data.absent).sort(); }
    };

    AV['hash-table'].search = {
        chained: true,
        view: [
            AV.parts.input([targetField], function(values, data) {
                return Object.assign({}, data, { target: values.target });
            }),
            formula,
            buckets
        ],
        stats: ['key_compares'],
        legend: [LEGEND.empty, LEGEND.occupied, LEGEND.checking, LEGEND.examined, LEGEND.found],

        /* One key of the list is not in the table */
        data: function() {
            var keys = randomKeys(9);
            var absent = keys.pop();
            return { keys: keys, absent: absent, target: Math.random() < 0.7 ? AV.pick(keys) : absent };
        },

        frame: function(data) { return newFrame(chainedTable(data.keys)); },

        steps: function(data) {
            var key = data.target;
            var index = hashOf(key);
            var chain = chainedTable(data.keys)[index];
            var place = chain.indexOf(key) + 1;
            return [computeHash(key), { type: 'HASH_CHECK', index: index, length: chain.length }]
                .concat(walkChain(key, chain, index))
                .concat(place ? { type: 'HASH_FOUND', key: key, index: index, place: place }
                    : { type: 'HASH_NOT_FOUND', key: key, index: index })
                .concat({ type: 'DONE' });
        }
    };
})();
