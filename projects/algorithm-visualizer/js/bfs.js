/* ===== BFS (Breadth-First Search) ===== */

AV['bfs'] = { name: 'BFS' };

AV['bfs'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic BFS: explores a graph level by level using a FIFO queue. Starting from node A, it visits all neighbors before moving to the next depth level, producing a wave-like traversal pattern.' }
];

AV['bfs'].depRules = [
    { name: 'Time', role: 'O(V + E) — every vertex is visited once, every edge is checked at most twice', type: 'good' },
    { name: 'Space', role: 'O(V) — queue + visited set', type: 'info' },
    { name: 'Shortest Path', role: 'Yes — finds shortest path in unweighted graphs', type: 'good' },
    { name: 'Complete', role: 'Yes — always finds a solution if one exists', type: 'good' },
    { name: 'Weighted Graphs', role: 'No — does not handle edge weights (use Dijkstra)', type: 'bad' },
    { name: 'Data Structure', role: 'FIFO Queue', type: 'info' }
];

AV['bfs'].details = {
    standard: {
        principles: [
            'Start from a source node and mark it as visited',
            'Add the source to a FIFO queue',
            'While the queue is not empty: dequeue a node, explore all unvisited neighbors',
            'Each neighbor is enqueued and marked as visited',
            'This guarantees level-by-level (wave) traversal'
        ],
        concepts: [
            { term: 'FIFO Queue', definition: 'First-In-First-Out data structure. Nodes discovered first are explored first, ensuring breadth-first order.' },
            { term: 'Level/Wave', definition: 'All nodes at distance k from the source are explored before any node at distance k+1. This is the key property of BFS.' },
            { term: 'Visited Set', definition: 'Tracks which nodes have been seen to prevent revisiting. Essential for correctness in graphs with cycles.' },
            { term: 'Shortest Path', definition: 'In unweighted graphs, BFS naturally finds the shortest path (fewest edges) from the source to every reachable node.' }
        ],
        tradeoffs: {
            pros: [
                'Finds the shortest path in unweighted graphs',
                'Complete — guaranteed to find a solution if reachable',
                'Simple and intuitive level-by-level exploration',
                'Optimal for finding nearest neighbors or closest nodes',
                'Foundation for many advanced algorithms (Dijkstra, A*)'
            ],
            cons: [
                'O(V) space for the queue — can be large for wide graphs',
                'Not suitable for weighted graphs — use Dijkstra instead',
                'Explores all nodes at current depth before going deeper',
                'Uses more memory than DFS on wide, shallow graphs — the queue holds a whole level'
            ],
            whenToUse: 'Use BFS when you need the shortest path in unweighted graphs, want to explore nodes by distance from source, or need level-order traversal. For weighted graphs, use Dijkstra. For exhaustive deep exploration, consider DFS.'
        }
    }
};

/* ===== Steps ===== */
AV['bfs'].standard = AV.traversing({
    view: [AV.parts.queue('queue'), AV.parts.graph],

    legend: [
        { swatch: 'node-start', key: 'start_node', text: 'Start Node' },
        { swatch: 'node-unvisited', key: 'unvisited', text: 'Unvisited' },
        { swatch: 'node-queued', key: 'in_queue', text: 'In Queue' },
        { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
        { swatch: 'node-visited', key: 'visited', text: 'Visited' },
        { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' },
        { swatch: 'visit-order', key: 'visit_order', text: 'Visit Order' }
    ],

    say: {
        ENQUEUE: ['av.log.enqueue', 'Enqueue {node} (level {level}) | Queue: [{queue}]'],
        DEQUEUE: ['av.log.dequeue', 'Dequeue {node} (level {level}), neighbors to check: {count} | Queue: [{queue}]'],
        EDGE: function(step) {
            return step.known
                ? ['av.log.edge_discovered', 'Edge {from}→{to}: {to} is already discovered — skip']
                : ['av.log.edge_enqueue', 'Edge {from}→{to}: {to} is new — enqueue it'];
        },
        VISIT: ['av.log.visit', '{node} done (level {level}), all neighbors explored | Queue: [{queue}]'],
        COMPLETE: ['av.log.complete', 'BFS complete: {visited}/{total} nodes on {levels} levels']
    },

    /* The rows of the example are its levels */
    data: function() {
        return Object.assign(AV.exampleGraph(), { levels: [55, 160, 290, 390] });
    },

    steps: function(data) {
        var level = {};    /* of every discovered node */
        var queue = [];
        var steps = [];
        var node;

        function discover(found, depth) {
            level[found] = depth;
            queue.push(found);
            steps.push({ type: 'ENQUEUE', node: found, level: depth, queue: queue.slice() });
        }

        function explore(next) {
            var known = next.node in level;
            steps.push({ type: 'EDGE', from: node, to: next.node, known: known });
            if (!known) discover(next.node, level[node] + 1);
        }

        discover(data.start, 0);
        while (queue.length > 0) {
            node = queue.shift();
            var neighbors = AV.neighbors(data, node);
            steps.push({ type: 'DEQUEUE', node: node, level: level[node], count: neighbors.length, queue: queue.slice() });
            neighbors.forEach(explore);
            steps.push({ type: 'VISIT', node: node, level: level[node], queue: queue.slice() });
        }

        /* The last node is on the last level */
        steps.push(
            { type: 'COMPLETE', visited: Object.keys(level).length, total: data.nodes.length, levels: level[node] + 1 },
            { type: 'DONE' }
        );
        return steps;
    }
});
