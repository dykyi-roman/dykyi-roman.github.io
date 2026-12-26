/* ===== Trie: words stored letter by letter, a common prefix is stored once ===== */

AV['trie'] = { name: 'Trie' };

AV['trie'].modes = [
    { id: 'insert', label: 'Insert', desc: 'Trie Insert: a word goes down from the root letter by letter. Where the child for the next letter exists, it is reused; where it does not, a new node is created. The last node is marked as the end of a word. Words with a common prefix share its nodes.' },
    { id: 'search', label: 'Search', desc: 'Trie Search: follow the letters of the word down from the root. If a child is missing, the word is not there. If all the letters are found, the mark on the last node tells a stored word from a mere prefix.' }
];

AV['trie'].depRules = [
    { name: 'Time', role: 'O(L) — L is the length of the word; the number of stored words does not matter', type: 'good' },
    { name: 'Space', role: 'O(total number of letters) nodes, each with links to its children', type: 'bad' },
    { name: 'Prefix Search', role: 'Yes — every node is a prefix, all its words are below it', type: 'good' },
    { name: 'Collisions', role: 'None — unlike in a hash table', type: 'good' },
    { name: 'Sorted Output', role: 'Yes — depth-first, with the children in alphabetical order', type: 'good' },
    { name: 'Data Structure', role: 'A tree with one letter per node', type: 'info' }
];

AV['trie'].details = {
    insert: {
        principles: [
            'Start at the root, which stands for the empty prefix',
            'For each letter of the word look for the child with this letter',
            'If the child exists, go down to it: this prefix is stored already',
            'If it does not, create it and go down',
            'Mark the last node as the end of a word'
        ],
        concepts: [
            { term: 'Prefix Tree', definition: 'Another name of the trie. The way from the root to a node spells a prefix, and all the words that begin with this prefix are below the node.' },
            { term: 'End-of-Word Mark', definition: 'A flag on a node. Without it there would be no telling whether “car” was stored or is only the beginning of “card”.' },
            { term: 'Shared Prefixes', definition: 'Words that begin in the same way share the nodes of their common part. The more they share, the more memory is saved.' },
            { term: 'Children of a Node', definition: 'Kept in an array with a place for every letter of the alphabet (fast, but wasteful) or in a hash map (compact, a little slower).' },
            { term: 'Radix Tree', definition: 'A compressed trie: a chain of nodes with a single child each is merged into one node that holds several letters.' }
        ],
        tradeoffs: {
            pros: [
                'The time depends on the length of the word only, not on how many words are stored',
                'Common prefixes are stored once',
                'No hash function and no collisions',
                'Words come out in alphabetical order'
            ],
            cons: [
                'A node per letter: links to children can take more memory than the words themselves',
                'The nodes are scattered in memory, so the processor cache helps little',
                'Words with few common prefixes gain nothing',
                'For exact lookups alone a hash table is usually faster and smaller'
            ],
            whenToUse: 'Use a trie when prefixes matter: autocomplete, spell checking, IP routing (longest prefix match), word games. For exact lookups alone take a hash table.'
        }
    },

    search: {
        principles: [
            'Start at the root and take the letters of the word one by one',
            'Go down to the child with the next letter',
            'If there is no such child, the word is not in the trie: stop at once',
            'If the letters are over, look at the mark of the last node',
            'If it is marked, the word is found; if not, it is only a prefix of other words'
        ],
        concepts: [
            { term: 'Early Exit', definition: 'The search stops at the first missing letter, so a word that is not there is often rejected after one or two steps.' },
            { term: 'Prefix Query', definition: 'The same way down without the check of the mark at the end answers another question: is there any word that begins like this?' },
            { term: 'Autocomplete', definition: 'Go down to the node of the typed prefix, then collect all the marked nodes below it.' },
            { term: 'Longest Prefix Match', definition: 'Remember the last marked node on the way down: it is the longest stored word that the text begins with. Routers choose a route for an IP address in this way.' }
        ],
        tradeoffs: {
            pros: [
                'O(L) in the worst case, and often less thanks to the early exit',
                'Tells a stored word from a prefix',
                'The same structure answers prefix queries and autocomplete',
                'No need to compute a hash of the word'
            ],
            cons: [
                'Every letter is a jump to another place in memory',
                'A hash table is usually faster for exact lookups',
                'Searching by the end or the middle of a word needs other structures, a suffix tree for example'
            ],
            whenToUse: 'Use trie search for autocomplete, dictionaries and routing tables — wherever the beginning of a key matters. To find a word anywhere in a text use KMP, Boyer-Moore or a suffix structure.'
        }
    }
};

(function() {
    'use strict';

    var COLUMN = 90;    /* between two leaves */
    var LEVEL = 80;     /* between two levels */

    /* absent: what the search is offered besides the words — prefixes and words that are not there */
    var SAMPLES = [
        { words: ['car', 'cat', 'card', 'do', 'dog'], absent: ['ca', 'cow', 'cards'] },
        { words: ['tea', 'ten', 'to', 'in', 'inn'], absent: ['te', 'tent', 'on'] },
        { words: ['she', 'shell', 'sea', 'see', 'so'], absent: ['sh', 'seed', 'he'] },
        { words: ['app', 'apple', 'apt', 'bat', 'bad'], absent: ['ap', 'ban', 'cat'] }
    ];

    /* A node is named by its way from the root: ^, ^c, ^ca, ^car. It has a place in the picture from the start:
       the leaves stand side by side in alphabetical order, a parent over the middle of its children */
    AV.trieData = function(words, more) {
        var ids = ['^'];
        words.forEach(function(word) {
            word.split('').forEach(function(char, i) {
                var id = '^' + word.slice(0, i + 1);
                if (ids.indexOf(id) === -1) ids.push(id);
            });
        });
        ids.sort();

        var x = {};
        var leaves = 0;
        (function place(id) {
            var children = ids.filter(function(other) { return other.length === id.length + 1 && other.indexOf(id) === 0; });
            children.forEach(place);
            x[id] = children.length ? (x[children[0]] + x[children[children.length - 1]]) / 2 : COLUMN * leaves++;
        })('^');

        return Object.assign({
            words: words,
            list: words.join(' '),
            nodes: ids.map(function(id) {
                return { id: id, text: id === '^' ? '•' : id.slice(-1), x: x[id], y: LEVEL * (id.length - 1) };
            }),
            edges: ids.slice(1).map(function(id) { return { from: id.slice(0, -1), to: id }; })
        }, more);
    };

    function sampleData(old, search) {
        if (old && old.typed) return old;
        var sample = AV.sample(SAMPLES.map(function(item) {
            return Object.assign({ list: item.words.join(' ') }, item);
        }), old, 'list');
        return AV.trieData(sample.words, search
            ? { absent: sample.absent, target: AV.pick(sample.words.concat(sample.absent)) }
            : null);
    }

    /* ===== Input ===== */
    /* Up to seven words of up to six letters, of any alphabet */
    var wordsField = AV.parts.input(
        [{ name: 'list', key: 'av.trie.words', text: 'Words:', type: 'text', max: 48 }],
        function(typed) {
            var words = (typed.list.normalize().toLowerCase().match(/\p{L}+/gu) || []).map(function(word) {
                return word.slice(0, 6);
            }).filter(function(word, i, all) { return all.indexOf(word) === i; }).slice(0, 7);
            return words.length ? AV.trieData(words, { typed: true }) : null;
        }
    );

    var targetField = AV.parts.input(
        [{ name: 'target', key: 'av.trie.target', text: 'Word:', type: 'select', options: function(data) { return data.words.concat(data.absent); } }],
        function(chosen, data) { return Object.assign({}, data, { target: chosen.target }); }
    );

    /* ===== Steps ===== */

    /* The edges from the root to the node of the prefix */
    function wayTo(prefix) {
        return prefix.split('').map(function(char, i) {
            return AV.edgeKey('^' + prefix.slice(0, i), '^' + prefix.slice(0, i + 1));
        });
    }

    function goTo(frame, prefix) {
        frame.now.nodes = AV.mark(['^' + prefix], 'visiting');
        frame.now.edges = AV.mark(wayTo(prefix), 'active');
    }

    function markWord(frame, word) {
        frame.nodes['^' + word] = 'word';
        frame.labels['^' + word] = word;
    }

    /* The search ends at the node of the prefix; the way to it stays on the screen */
    function endAt(frame, prefix, state) {
        frame.nodes['^' + prefix] = state;
        Object.assign(frame.edges, AV.mark(wayTo(prefix), 'active'));
    }

    /* parent is the prefix before the letter char, prefix — together with it; the root has the empty one */
    AV.defineSteps({
        TRIE_WORD: {
            label: 'INSERT', pace: 0.5,
            say: ['av.log.trie_word', 'Insert the word “{word}”'],
            apply: function(frame, step) {
                frame.inserting = step.word;
                goTo(frame, '');
            }
        },

        TRIE_FOLLOW: {
            label: 'TRAVERSE', stat: 'nodes_visited', pace: 0.8,
            say: function(step) {
                return step.parent
                    ? ['av.log.trie_follow', '“{parent}” has a child “{char}”: go down to “{prefix}”']
                    : ['av.log.trie_follow_root', 'The root has a child “{char}”: go down to it'];
            },
            apply: function(frame, step) { goTo(frame, step.prefix); }
        },

        TRIE_CREATE: {
            label: 'CREATE', stat: 'nodes_inserted',
            say: function(step) {
                return step.parent
                    ? ['av.log.trie_create', '“{parent}” has no child “{char}”: create the node “{prefix}”']
                    : ['av.log.trie_create_root', 'The root has no child “{char}”: create it'];
            },
            apply: function(frame, step) {
                frame.nodes['^' + step.prefix] = 'inserted';
                frame.edges[AV.edgeKey('^' + step.parent, '^' + step.prefix)] = 'inserted';
                goTo(frame, step.prefix);
            }
        },

        TRIE_END: {
            label: 'INSERT', pace: 0.8,
            say: ['av.log.trie_end', 'The letters are over: mark “{word}” as the end of a word'],
            apply: function(frame, step) {
                markWord(frame, step.word);
                frame.now.edges = AV.mark(wayTo(step.word), 'active');
            }
        },

        TRIE_BUILT: {
            label: 'COMPLETE', pace: 0.3,
            say: ['av.log.trie_built', 'Words: {words}, letters in them: {letters}, nodes without the root: {nodes}. Common prefixes are stored once'],
            apply: function(frame) { frame.inserting = null; }
        },

        TRIE_SEARCH: {
            label: 'INIT', pace: 0.5,
            say: ['av.log.trie_search', 'Search for “{word}” from the root'],
            apply: function(frame) { goTo(frame, ''); }
        },

        TRIE_MISS: {
            label: 'NOT_FOUND',
            say: function(step) {
                return step.parent
                    ? ['av.log.trie_miss', '“{parent}” has no child “{char}”: the word “{word}” is not in the trie']
                    : ['av.log.trie_miss_root', 'The root has no child “{char}”: the word “{word}” is not in the trie'];
            },
            apply: function(frame, step) { endAt(frame, step.parent, 'broken'); }
        },

        TRIE_PREFIX: {
            label: 'NOT_FOUND',
            say: ['av.log.trie_prefix', 'All the letters are found, but “{word}” is not marked as a word: it is only a prefix'],
            apply: function(frame, step) { endAt(frame, step.word, 'broken'); }
        },

        TRIE_FOUND: {
            label: 'FOUND',
            say: ['av.log.trie_found', 'All the letters are found and “{word}” is marked as a word: found'],
            apply: function(frame, step) { endAt(frame, step.word, 'visited'); }
        }
    });

    /* The step to the next letter of the word: what is done with the letter number i */
    function letter(type, word, i) {
        return { type: type, word: word, char: word[i], parent: word.slice(0, i), prefix: word.slice(0, i + 1) };
    }

    /* ===== Modes ===== */
    AV['trie'].insert = {
        view: [
            wordsField,
            AV.parts.note('av.insert_label', 'Inserting:', function(frame) { return frame.inserting || '—'; }),
            AV.parts.graph
        ],
        stats: ['nodes_visited', 'nodes_inserted'],
        legend: [
            { swatch: 'node-pending', key: 'pending', text: 'Pending' },
            { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
            { swatch: 'node-inserted', key: 'inserted', text: 'Inserted' },
            { swatch: 'node-word', key: 'trie_word', text: 'End of a Word' },
            { swatch: 'edge-active', key: 'trie_way', text: 'Way from the Root' }
        ],

        data: function(old) { return sampleData(old, false); },

        frame: function(data) {
            var frame = AV.graphFrame(data, 'pending', 'pending');
            frame.nodes['^'] = 'inserted';
            frame.inserting = null;
            return frame;
        },

        steps: function(data) {
            var known = {};
            var steps = [];
            data.words.forEach(function(word) {
                steps.push({ type: 'TRIE_WORD', word: word });
                word.split('').forEach(function(char, i) {
                    var step = letter(known[word.slice(0, i + 1)] ? 'TRIE_FOLLOW' : 'TRIE_CREATE', word, i);
                    known[step.prefix] = true;
                    steps.push(step);
                });
                steps.push({ type: 'TRIE_END', word: word });
            });
            steps.push({
                type: 'TRIE_BUILT', words: data.words.length, letters: data.words.join('').length, nodes: Object.keys(known).length
            }, { type: 'DONE' });
            return steps;
        }
    };

    AV['trie'].search = {
        view: [targetField, AV.parts.graph],
        stats: ['nodes_visited'],
        legend: [
            { swatch: 'node-inserted', key: 'trie_prefix', text: 'Prefix' },
            { swatch: 'node-word', key: 'trie_word', text: 'End of a Word' },
            { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
            { swatch: 'node-visited', key: 'found', text: 'Found' },
            { swatch: 'node-broken', key: 'trie_stop', text: 'Not Found' },
            { swatch: 'edge-active', key: 'trie_way', text: 'Way from the Root' }
        ],

        data: function(old) { return sampleData(old, true); },

        frame: function(data) {
            var frame = AV.graphFrame(data, 'inserted', 'inserted');
            data.words.forEach(function(word) { markWord(frame, word); });
            return frame;
        },

        steps: function(data) {
            var word = data.target;
            var steps = [{ type: 'TRIE_SEARCH', word: word }];
            var ids = data.nodes.map(function(node) { return node.id; });
            var isMissing = word.split('').some(function(char, i) {
                var isThere = ids.indexOf('^' + word.slice(0, i + 1)) !== -1;
                steps.push(letter(isThere ? 'TRIE_FOLLOW' : 'TRIE_MISS', word, i));
                return !isThere;
            });
            if (!isMissing) steps.push({ type: data.words.indexOf(word) === -1 ? 'TRIE_PREFIX' : 'TRIE_FOUND', word: word });
            steps.push({ type: 'DONE' });
            return steps;
        }
    };
})();
