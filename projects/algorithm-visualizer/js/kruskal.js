/* ===== Kruskal: a minimum spanning tree out of the lightest edges that close no cycle ===== */

AV['kruskal'] = { name: 'Kruskal' };

AV['kruskal'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Kruskal’s algorithm builds a minimum spanning tree by taking the edges in the order of their weights and adding every edge that connects two different components. A union-find structure tells in almost constant time whether an edge would close a cycle.' }
];

AV['kruskal'].depRules = [
    { name: 'Time', role: 'O(E log E) — sorting the edges takes most of it', type: 'good' },
    { name: 'Space', role: 'O(V + E) — the sorted list of edges and the union-find arrays', type: 'info' },
    { name: 'Result', role: 'A minimum spanning tree; a spanning forest if the graph is not connected', type: 'good' },
    { name: 'Negative Weights', role: 'Yes — only the order of the weights matters', type: 'good' },
    { name: 'Graph Type', role: 'Undirected weighted graphs', type: 'info' },
    { name: 'Data Structure', role: 'Union-Find (disjoint sets)', type: 'info' }
];

AV['kruskal'].details = {
    standard: {
        principles: [
            'Sort all the edges by weight, the lightest first',
            'At the start every node is a set (a component) of its own',
            'Take the next lightest edge and find the sets of its two ends',
            'Different sets: add the edge to the tree and unite the two sets',
            'The same set: the edge would close a cycle — skip it',
            'Stop when the tree has V − 1 edges'
        ],
        concepts: [
            { term: 'Minimum Spanning Tree (MST)', definition: 'A set of edges that connects all the nodes without cycles and has the smallest possible total weight. In a connected graph of V nodes it has V − 1 edges.' },
            { term: 'Union-Find (Disjoint Sets)', definition: 'Keeps the nodes split into sets and does two things: tells which set a node belongs to (find) and merges two sets (union). The name of the set is shown under each node.' },
            { term: 'Cut Property', definition: 'However the nodes are split into two groups, the lightest edge between the groups belongs to a minimum spanning tree. This is why the greedy choice is safe.' },
            { term: 'Cycle Check', definition: 'An edge whose ends are in the same set would connect two nodes that are connected already, so it would close a cycle and is rejected.' },
            { term: 'Greedy Algorithm', definition: 'Makes the choice that looks best at the moment — the lightest edge that is left — and never takes it back.' }
        ],
        tradeoffs: {
            pros: [
                'Simple: sort the edges, then go through them once with union-find',
                'Fast on sparse graphs, where E is close to V',
                'Works on a graph that is not connected: gives a minimum spanning forest',
                'Fits well when the edges come as a plain list or are sorted already',
                'Handles negative weights without any change'
            ],
            cons: [
                'Needs all the edges up front and has to sort them',
                'On dense graphs the O(E log E) sort makes it slower than Prim with its O(V²) over a matrix',
                'Needs a union-find structure in addition to the graph',
                'What is built so far is a forest, not one growing tree'
            ],
            whenToUse: 'Use Kruskal for sparse graphs, for lists of edges and whenever the edges are cheap to sort — in clustering, for example, where stopping early leaves the required number of components. For dense graphs given by adjacency lists or a matrix, Prim is usually the better choice.'
        }
    }
};

(function() {
    'use strict';

    /* The lightest first; edges of one weight keep their order */
    function byWeight(data) {
        return data.edges.slice().sort(function(a, b) { return a.weight - b.weight; });
    }

    /* ===== Steps ===== */
    AV.defineSteps({
        KRUSKAL_SORT: {
            label: 'INIT',
            say: ['av.log.kruskal_sort', 'Sort the {count} edges by weight, the lightest first. Every node is a set of its own']
        },

        /* a and b: the sets of the two ends */
        KRUSKAL_CHECK: {
            label: 'CHECK', stat: 'edges_checked', pace: 0.7,
            say: ['av.log.kruskal_check', 'Edge {from}–{to} ({weight}): {from} is in the set {a}, {to} is in the set {b}'],
            apply: function(frame, step) {
                frame.now.edges = AV.mark([AV.edgeKey(step.from, step.to)], 'active');
                frame.now.nodes = AV.mark([step.from, step.to], 'visiting');
            }
        }
    });

    AV['kruskal'].standard = {
        view: [AV.parts.edgeList('av.kruskal.sorted', 'Edges by weight:', byWeight), AV.parts.graph],
        stats: ['edges_checked', 'tree_edges', 'tree_weight'],
        legend: [
            { swatch: 'node-unvisited', key: 'mst_outside', text: 'Outside the Tree' },
            { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
            { swatch: 'node-visited', key: 'mst_inside', text: 'In the Tree' },
            { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' },
            { swatch: 'edge-tree', key: 'edge_tree', text: 'Tree Edge' },
            { swatch: 'edge-rejected', key: 'edge_rejected', text: 'Rejected Edge' },
            { swatch: 'edge-weight', key: 'edge_weight', text: 'Edge Weight' },
            { swatch: 'set-label', key: 'set_label', text: 'Set of the Node' }
        ],

        say: {
            MST_ADD: ['av.log.kruskal_add', 'Different sets: add {from}–{to} to the tree, the set {gone} joins the set {kept}'],
            MST_SKIP: ['av.log.kruskal_skip', 'The same set {a}: {from}–{to} would close a cycle — skip']
        },

        data: AV.mstGraph,

        /* The text under a node is the name of its set */
        frame: function(data) {
            var frame = AV.graphFrame(data, 'unvisited');
            data.nodes.forEach(function(node) { frame.labels[node.id] = node.id; });
            return frame;
        },

        steps: function(data) {
            var set = {};         /* node → the name of its set */
            var members = {};     /* the name of a set → its nodes */
            var steps = [{ type: 'KRUSKAL_SORT', count: data.edges.length }];
            var edges = 0, weight = 0;

            data.nodes.forEach(function(node) {
                set[node.id] = node.id;
                members[node.id] = [node.id];
            });

            /* The smaller set joins the larger one; of two equal sets, the one whose name comes first stays */
            function unite(a, b) {
                var kept = members[a].length > members[b].length || (members[a].length === members[b].length && a < b) ? a : b;
                var gone = kept === a ? b : a;
                var labels = AV.mark(members[gone], kept);
                Object.assign(set, labels);
                members[kept] = members[kept].concat(members[gone]);
                return { gone: gone, kept: kept, labels: labels };
            }

            byWeight(data).some(function(edge) {
                var a = set[edge.from], b = set[edge.to];
                steps.push({ type: 'KRUSKAL_CHECK', from: edge.from, to: edge.to, weight: edge.weight, a: a, b: b });
                if (a === b) {
                    steps.push({ type: 'MST_SKIP', from: edge.from, to: edge.to, a: a });
                    return false;
                }
                steps.push(Object.assign({ type: 'MST_ADD', from: edge.from, to: edge.to, weight: edge.weight }, unite(a, b)));
                edges++;
                weight += edge.weight;
                return edges === data.nodes.length - 1;    /* the tree is whole: the edges that are left are not needed */
            });

            steps.push({ type: 'MST_COMPLETE', edges: edges, weight: weight }, { type: 'DONE' });
            return steps;
        }
    };
})();
