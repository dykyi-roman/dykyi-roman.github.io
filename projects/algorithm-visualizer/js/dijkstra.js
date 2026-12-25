/* ===== Dijkstra's Shortest Path Algorithm ===== */

AV['dijkstra'] = { name: 'Dijkstra' };

AV['dijkstra'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Dijkstra\'s algorithm finds the shortest path from a source node to all other nodes in a weighted graph. It uses a priority queue to greedily extract the nearest unvisited node and relaxes its neighbors\' distances.' }
];

AV['dijkstra'].depRules = [
    { name: 'Time', role: 'O((V + E) log V) — with min-heap priority queue', type: 'good' },
    { name: 'Space', role: 'O(V + E) — distances + priority queue, which can hold outdated entries', type: 'info' },
    { name: 'Shortest Path', role: 'Yes — finds optimal shortest paths from source', type: 'good' },
    { name: 'Negative Weights', role: 'No — requires non-negative edge weights', type: 'bad' },
    { name: 'Complete', role: 'Yes — finds paths to all reachable nodes', type: 'good' },
    { name: 'Data Structure', role: 'Priority Queue (min-heap)', type: 'info' }
];

AV['dijkstra'].details = {
    standard: {
        principles: [
            'Initialize source distance to 0 and all other distances to ∞',
            'Add source node to the priority queue with distance 0',
            'Extract the node with minimum distance from the priority queue; skip it if it is already finalized',
            'For each neighbor: if current dist + edge weight < known dist, update (relax)',
            'Mark the extracted node as finalized and repeat until queue is empty'
        ],
        concepts: [
            { term: 'Priority Queue (Min-Heap)', definition: 'Always returns the element with the smallest key. Ensures we process the closest unfinalized node first.' },
            { term: 'Relaxation', definition: 'Updating a neighbor\'s distance when a shorter path is found: if dist[u] + weight(u,v) < dist[v], update dist[v].' },
            { term: 'Greedy Choice', definition: 'Always processes the nearest unvisited node. With non-negative weights, this guarantees optimality.' },
            { term: 'Shortest Path Tree', definition: 'The set of edges forming the shortest paths from source to all reachable nodes.' }
        ],
        tradeoffs: {
            pros: [
                'Finds optimal shortest paths in weighted graphs with non-negative weights',
                'More efficient than Bellman-Ford for sparse graphs: O((V+E)log V) vs O(VE)',
                'Greedy approach guarantees correctness without revisiting finalized nodes',
                'Foundation for A*, bidirectional Dijkstra, and other pathfinding variants',
                'Natural fit for GPS routing, network routing, and map navigation'
            ],
            cons: [
                'Cannot handle negative edge weights — use Bellman-Ford instead',
                'Priority queue adds complexity compared to simple BFS',
                'O((V+E)log V) is slower than BFS O(V+E) for unweighted graphs',
                'Only computes single-source shortest paths — use Floyd-Warshall for all-pairs'
            ],
            whenToUse: 'Use Dijkstra when you need shortest paths in weighted graphs with non-negative weights. For unweighted graphs, BFS is simpler. For negative weights, use Bellman-Ford.'
        }
    }
};

/* ===== Steps ===== */
AV['dijkstra'].standard = AV.traversing({
    view: [AV.parts.queue('priority'), AV.parts.graph],

    legend: [
        { swatch: 'node-start', key: 'source_node', text: 'Source Node' },
        { swatch: 'node-unvisited', key: 'unvisited', text: 'Unvisited' },
        { swatch: 'node-queued', key: 'in_pq', text: 'In Priority Queue' },
        { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
        { swatch: 'node-visited', key: 'finalized', text: 'Finalized' },
        { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' },
        { swatch: 'edge-relaxed', key: 'edge_relaxed', text: 'Relaxed Edge' },
        { swatch: 'visit-order', key: 'finalize_order', text: 'Finalize Order' },
        { swatch: 'edge-weight', key: 'edge_weight', text: 'Edge Weight' },
        { swatch: 'dist-label', key: 'dist_label', text: 'Distance' }
    ],

    say: {
        ENQUEUE: ['av.log.enqueue_dijkstra', 'Initialize {node} with distance {dist}'],
        DEQUEUE: ['av.log.dequeue_dijkstra', 'Extract-min {node} (dist={dist}), neighbors not finalized: {count}'],
        DEQUEUE_AGAIN: ['av.log.dequeue_again', 'Extract-min {node} (dist={dist}): an outdated entry, {node} is finalized with {best} — skip'],
        EDGE: AV.sayWeightedEdge(['av.log.edge_finalized', 'Edge {from}→{to}: {to} is already finalized — skip']),
        RELAX: ['av.log.relax', 'Relax {node}: {oldDist} → {newDist} via {via}'],
        VISIT: ['av.log.visit_dijkstra', '{node} finalized (shortest distance = {dist})'],
        COMPLETE: ['av.log.complete_dijkstra', 'Dijkstra complete: shortest paths found to {visited}/{total} nodes']
    },

    data: AV.weightedGraph,

    frame: function(data) {
        var frame = AV.graphFrame(data, 'unvisited');
        frame.nodes[data.start] = 'start';
        frame.labels = AV.mark(Object.keys(frame.nodes), '∞');
        frame.labels[data.start] = 0;
        return frame;
    },

    steps: function(data) {
        var dist = AV.mark(data.nodes.map(function(item) { return item.id; }), Infinity);
        var final = {};
        var queue = [];    /* [[node, distance], ...], the nearest first */
        var steps = [];
        var node;

        function put(id, distance) {
            dist[id] = distance;
            queue.push([id, distance]);
            queue.sort(function(a, b) { return a[1] - b[1]; });
        }

        function isOpen(next) {
            return !final[next.node];
        }

        function explore(next) {
            var known = dist[next.node];
            var sum = dist[node] + next.weight;
            steps.push({
                type: 'EDGE', from: node, to: next.node, closed: !isOpen(next),
                dist: dist[node], weight: next.weight, sum: sum, known: known
            });
            if (!isOpen(next) || sum >= known) return;
            /* The old entry of this node stays in the queue: it comes out later and is skipped */
            put(next.node, sum);
            steps.push({ type: 'RELAX', node: next.node, oldDist: known, newDist: sum, via: node, label: sum, queue: queue.slice() });
        }

        put(data.start, 0);
        steps.push({ type: 'ENQUEUE', node: data.start, dist: 0, queue: queue.slice() });
        while (queue.length > 0) {
            var entry = queue.shift();
            node = entry[0];
            if (final[node]) {
                steps.push({ type: 'DEQUEUE_AGAIN', node: node, dist: entry[1], best: dist[node], queue: queue.slice() });
                continue;
            }

            var neighbors = AV.neighbors(data, node);
            steps.push({ type: 'DEQUEUE', node: node, dist: dist[node], count: neighbors.filter(isOpen).length, queue: queue.slice() });
            neighbors.forEach(explore);
            final[node] = true;
            steps.push({ type: 'VISIT', node: node, dist: dist[node] });
        }

        steps.push({ type: 'COMPLETE', visited: Object.keys(final).length, total: data.nodes.length }, { type: 'DONE' });
        return steps;
    }
});
