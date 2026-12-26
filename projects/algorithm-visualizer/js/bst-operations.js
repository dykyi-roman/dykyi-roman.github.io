/* ===== BST Operations (Binary Search Tree) ===== */

AV['bst-operations'] = { name: 'BST Operations' };

AV['bst-operations'].modes = [
    { id: 'insert', label: 'Insert', desc: 'BST Insert: builds a Binary Search Tree by inserting values one at a time. Each value is compared with nodes starting from the root, going left if smaller or right if larger, until an empty position is found.' }
];

AV['bst-operations'].depRules = [
    { name: 'Time (Average)', role: 'O(log n) — values arrive in random order', type: 'good' },
    { name: 'Time (Worst)', role: 'O(n) — degenerate (linked list)', type: 'bad' },
    { name: 'Space', role: 'O(n) — one node per value', type: 'info' },
    { name: 'In-Place', role: 'No — allocates nodes dynamically', type: 'info' },
    { name: 'Sorted Output', role: 'Yes — in-order traversal gives sorted sequence', type: 'good' },
    { name: 'Self-Balancing', role: 'No — use AVL or Red-Black Tree', type: 'bad' }
];

AV['bst-operations'].details = {
    insert: {
        principles: [
            'Start at the root of the tree',
            'Compare the new value with the current node',
            'If smaller, go to the left child; if larger, go to the right child (all values are different here)',
            'Repeat until an empty position (null child) is found',
            'Place the new value at that empty position'
        ],
        concepts: [
            { term: 'BST Property', definition: 'For every node, all values in the left subtree are smaller, and all values in the right subtree are larger. This invariant is maintained after every insertion.' },
            { term: 'Tree Height', definition: 'The number of edges on the longest root-to-leaf path. Determines the worst-case time for insert and search operations.' },
            { term: 'Balanced vs Degenerate', definition: 'A balanced BST has O(log n) height. A degenerate BST (all nodes in one direction) has O(n) height, reducing to a linked list.' },
            { term: 'In-Order Traversal', definition: 'Visiting left subtree, then root, then right subtree produces values in sorted order. This is a key property of BSTs.' }
        ],
        tradeoffs: {
            pros: [
                'Simple insertion — just follow comparisons down the tree',
                'O(log n) average case for insert, search, and delete',
                'In-order traversal gives sorted output without extra work',
                'Foundation for more advanced trees (AVL, Red-Black)',
                'Dynamic — handles insertions and deletions efficiently'
            ],
            cons: [
                'O(n) worst case if input is sorted (degenerate tree)',
                'Not self-balancing — can become highly unbalanced',
                'No guaranteed O(log n) — depends on insertion order',
                'Extra memory for node pointers compared to arrays'
            ],
            whenToUse: 'Use basic BST for educational purposes or when input is known to be random. For guaranteed O(log n) operations, use self-balancing variants: AVL Tree for read-heavy workloads, Red-Black Tree for write-heavy workloads.'
        }
    }
};

(function() {
    'use strict';

    var T = AV.binaryTree;

    /* The middle first, then both halves in the same way: this order builds a balanced tree */
    function middleFirst(sorted) {
        if (!sorted.length) return [];
        var middle = Math.floor(sorted.length / 2);
        return [sorted[middle]].concat(middleFirst(sorted.slice(0, middle)), middleFirst(sorted.slice(middle + 1)));
    }

    /* ===== Steps ===== */
    /* The way down is in views/tree.js. Nothing moves in this tree: the picture is a graph that has a place
       for every value from the start */
    AV.defineSteps({
        TREE_PLACE: {
            label: 'INSERT', stat: 'nodes_inserted', pace: 0.8,
            say: T.sayPlace,
            apply: function(frame, step) {
                frame.nodes[step.value] = 'inserted';
                if (step.parent === undefined) return;
                var key = AV.edgeKey(step.parent, step.value);
                frame.edges[key] = 'inserted';
                frame.now.edges = AV.mark([key], 'active');
            }
        },

        TREE_COMPLETE: {
            label: 'COMPLETE', pace: 0.3,
            say: ['av.log.complete_tree', 'BST construction complete'],
            apply: T.finish
        }
    });

    AV['bst-operations'].insert = {
        view: [
            AV.parts.note('av.insert_label', 'Inserting:', function(frame) { return frame.inserting || '—'; }),
            AV.parts.graph
        ],
        stats: ['comparisons', 'nodes_inserted'],
        legend: [
            { swatch: 'node-pending', key: 'pending', text: 'Pending' },
            { swatch: 'node-visiting', key: 'comparing', text: 'Comparing' },
            { swatch: 'node-visited', key: 'visited', text: 'Visited' },
            { swatch: 'node-inserted', key: 'inserted', text: 'Inserted' },
            { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' }
        ],

        /* The nodes are listed in the order they are inserted; every turn on the way moves a node half as far as the last */
        data: function() {
            var numbers = AV.shuffle(AV.range(10, 99)).slice(0, 15).sort(function(a, b) { return a - b; });
            var tree = T.empty();
            var edges = [];
            var nodes = middleFirst(numbers).map(function(value) {
                var turns = T.insert(tree, value);
                var x = 450;
                turns.forEach(function(turn, depth) {
                    x += (turn.side === 'left' ? -200 : 200) / Math.pow(2, depth);
                });
                if (turns.length) edges.push({ from: turns[turns.length - 1].node, to: value });
                return { id: value, x: x, y: 55 + 85 * turns.length };
            });
            return { nodes: nodes, edges: edges };
        },

        frame: function(data) {
            var frame = AV.graphFrame(data, 'pending', 'pending');
            frame.inserting = null;
            return frame;
        },

        steps: function(data) {
            var tree = T.empty();
            var steps = [];

            data.nodes.forEach(function(node) {
                var turns = T.insert(tree, node.id);
                var last = turns[turns.length - 1] || {};
                steps.push.apply(steps, T.descend(node.id, turns));
                steps.push({ type: 'TREE_PLACE', value: node.id, parent: last.node, side: last.side });
            });

            steps.push({ type: 'TREE_COMPLETE' }, { type: 'DONE' });
            return steps;
        }
    };
})();
