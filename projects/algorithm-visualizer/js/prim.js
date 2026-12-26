/* ===== Prim: a minimum spanning tree that grows from one node ===== */

AV['prim'] = { name: 'Prim' };

AV['prim'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Prim’s algorithm grows a minimum spanning tree from one node: at every step it takes the lightest edge that leaves the tree and adds the node at its far end. A priority queue keeps the edges that lead out of the tree.' }
];

AV['prim'].depRules = [
    { name: 'Time', role: 'O(E log V) — with a binary heap', type: 'good' },
    { name: 'Space', role: 'O(V + E) — the queue can hold an outdated entry for every edge', type: 'info' },
    { name: 'Result', role: 'A minimum spanning tree of the component of the start node', type: 'good' },
    { name: 'Negative Weights', role: 'Yes — only the order of the weights matters', type: 'good' },
    { name: 'Graph Type', role: 'Undirected weighted connected graphs', type: 'info' },
    { name: 'Data Structure', role: 'Priority Queue (min-heap) of the edges that leave the tree', type: 'info' }
];

AV['prim'].details = {
    standard: {
        principles: [
            'Start with a tree of one node',
            'Put every edge from the new node of the tree to a node outside it into the priority queue',
            'Extract the lightest edge from the queue',
            'If its far end is already in the tree, the edge would close a cycle — skip it',
            'Otherwise add the edge and the node to the tree and go on with the edges of this node',
            'Stop when all the nodes are in the tree'
        ],
        concepts: [
            { term: 'Minimum Spanning Tree (MST)', definition: 'A set of edges that connects all the nodes without cycles and has the smallest possible total weight. In a connected graph of V nodes it has V − 1 edges.' },
            { term: 'Frontier (Cut)', definition: 'The edges with one end in the tree and the other outside it. The lightest of them is always safe to add — this is the cut property.' },
            { term: 'Lazy Deletion', definition: 'An edge stays in the queue even after both its ends get into the tree. It is recognized and thrown away when it comes out.' },
            { term: 'Priority Queue (Min-Heap)', definition: 'Always returns the lightest edge first. Putting an edge in and taking the lightest out both cost O(log n).' },
            { term: 'Prim and Dijkstra', definition: 'Both grow a tree with a priority queue. Dijkstra orders the queue by the distance from the source, Prim by the weight of a single edge.' }
        ],
        tradeoffs: {
            pros: [
                'Grows one connected tree — what is built so far is always a tree',
                'Fast on dense graphs; over an adjacency matrix it runs in O(V²) with no heap at all',
                'Does not need the edges sorted or even listed up front',
                'Very close to Dijkstra, so it is easy to write once Dijkstra is known',
                'Handles negative weights without any change'
            ],
            cons: [
                'Covers only the component of the start node — a graph that is not connected needs a restart',
                'The lazy version keeps outdated edges in the queue',
                'Needs a priority queue; the eager version needs decrease-key as well',
                'On sparse graphs Kruskal is usually simpler and as fast'
            ],
            whenToUse: 'Use Prim for dense graphs, for graphs given by adjacency lists or a matrix, and whenever the tree has to grow from a given node. For sparse graphs or a ready list of edges, Kruskal is usually simpler.'
        }
    }
};

(function() {
    'use strict';

    /* ===== Steps ===== */
    /* queue: what the queue holds after the step */
    AV.defineSteps({
        PRIM_START: {
            label: 'INIT',
            say: ['av.log.prim_start', 'Start from {node}: the tree is the node {node} alone'],
            apply: function(frame, step) {
                frame.nodes[step.node] = 'visited';
            }
        },

        /* edges: the keys of the edges from the new node of the tree to the nodes outside it; list: their names */
        PRIM_OFFER: {
            label: 'ENQUEUE', pace: 0.7,
            say: function(step) {
                return step.edges.length
                    ? ['av.log.prim_offer', 'The edges of {node} that leave the tree go into the queue: {list}']
                    : ['av.log.prim_offer_none', 'Every edge of {node} leads to a node of the tree: nothing goes into the queue'];
            },
            apply: function(frame, step) {
                Object.assign(frame.edges, AV.mark(step.edges, 'queued'));
                frame.now.edges = AV.mark(step.edges, 'active');
                frame.queue = step.queue;
            }
        },

        PRIM_TAKE: {
            label: 'DEQUEUE', stat: 'edges_checked',
            say: ['av.log.prim_take', 'Extract-min: the edge {from}–{to} ({weight})'],
            apply: function(frame, step) {
                frame.now.edges = AV.mark([AV.edgeKey(step.from, step.to)], 'active');
                frame.now.nodes = AV.mark([step.to], 'visiting');
                frame.queue = step.queue;
            }
        }
    });

    AV['prim'].standard = {
        view: [AV.parts.queue('priority'), AV.parts.graph],
        stats: ['edges_checked', 'tree_edges', 'tree_weight'],
        legend: [
            { swatch: 'node-start', key: 'start_node', text: 'Start Node' },
            { swatch: 'node-unvisited', key: 'mst_outside', text: 'Outside the Tree' },
            { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
            { swatch: 'node-visited', key: 'mst_inside', text: 'In the Tree' },
            { swatch: 'edge-queued', key: 'edge_queued', text: 'Edge in the Queue' },
            { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' },
            { swatch: 'edge-tree', key: 'edge_tree', text: 'Tree Edge' },
            { swatch: 'edge-rejected', key: 'edge_rejected', text: 'Rejected Edge' },
            { swatch: 'edge-weight', key: 'edge_weight', text: 'Edge Weight' }
        ],

        say: {
            MST_ADD: ['av.log.prim_add', '{to} is outside the tree: add {from}–{to} ({weight}), {to} joins the tree'],
            MST_SKIP: ['av.log.prim_skip', '{to} is already in the tree: {from}–{to} would close a cycle — skip']
        },

        data: AV.mstGraph,

        frame: function(data) {
            var frame = AV.graphFrame(data, 'unvisited');
            frame.nodes[data.start] = 'start';
            return frame;
        },

        steps: function(data) {
            var inTree = {};
            var queue = [];    /* [{ from (in the tree), to, weight }], the lightest first */
            var steps = [{ type: 'PRIM_START', node: data.start }];
            var edges = 0, weight = 0;

            function shown() {
                return queue.map(function(edge) { return [edge.from + '–' + edge.to, edge.weight]; });
            }

            /* The node is in the tree now: its edges to the nodes outside wait in the queue */
            function grow(node) {
                inTree[node] = true;
                var fresh = AV.neighbors(data, node).filter(function(next) { return !inTree[next.node]; });
                fresh.forEach(function(next) { queue.push({ from: node, to: next.node, weight: next.weight }); });
                queue.sort(function(a, b) { return a.weight - b.weight; });
                steps.push({
                    type: 'PRIM_OFFER', node: node, queue: shown(),
                    edges: fresh.map(function(next) { return AV.edgeKey(node, next.node); }),
                    list: fresh.map(function(next) { return node + '–' + next.node + ' (' + next.weight + ')'; })
                });
            }

            grow(data.start);
            while (queue.length && edges < data.nodes.length - 1) {
                var edge = queue.shift();
                steps.push(Object.assign({ type: 'PRIM_TAKE', queue: shown() }, edge));
                if (inTree[edge.to]) {
                    steps.push(Object.assign({ type: 'MST_SKIP' }, edge));
                    continue;
                }
                steps.push(Object.assign({ type: 'MST_ADD' }, edge));
                edges++;
                weight += edge.weight;
                /* The last node needs no edges: the entries that are left in the queue are outdated */
                if (edges < data.nodes.length - 1) grow(edge.to);
            }

            steps.push({ type: 'MST_COMPLETE', edges: edges, weight: weight }, { type: 'DONE' });
            return steps;
        }
    };
})();
