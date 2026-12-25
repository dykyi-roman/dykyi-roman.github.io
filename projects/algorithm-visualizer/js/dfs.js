/* ===== DFS (Depth-First Search) ===== */

AV['dfs'] = { name: 'DFS' };

AV['dfs'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Classic DFS: explores a graph as deep as possible before backtracking, using a LIFO stack. Starting from node A, it dives down one path until reaching a dead-end, then backtracks to explore unvisited branches.' }
];

AV['dfs'].depRules = [
    { name: 'Time', role: 'O(V + E) — every vertex is visited once, every edge is checked at most twice', type: 'good' },
    { name: 'Space', role: 'O(V + E) — a node can be on the stack several times; the recursive version needs O(V)', type: 'info' },
    { name: 'Shortest Path', role: 'No — does not guarantee shortest path', type: 'bad' },
    { name: 'Complete', role: 'Yes — in finite graphs, thanks to the visited set', type: 'good' },
    { name: 'Cycle Detection', role: 'Yes — naturally detects back edges / cycles', type: 'good' },
    { name: 'Data Structure', role: 'LIFO Stack', type: 'info' }
];

AV['dfs'].details = {
    standard: {
        principles: [
            'Start from a source node and push it onto a LIFO stack',
            'While the stack is not empty: pop a node from the top',
            'If the node is already visited, skip it; otherwise mark it as visited and explore its neighbors',
            'Push all unvisited neighbors onto the stack',
            'This naturally explores as deeply as possible before backtracking'
        ],
        concepts: [
            { term: 'LIFO Stack', definition: 'Last-In-First-Out data structure. The most recently discovered node is explored first, producing a depth-first traversal.' },
            { term: 'Backtracking', definition: 'When DFS reaches a dead-end (no unvisited neighbors), it returns to the most recent node with unexplored branches.' },
            { term: 'Visited Set', definition: 'Tracks which nodes have been seen to prevent revisiting. Essential for correctness in graphs with cycles.' },
            { term: 'Depth', definition: 'DFS explores paths to maximum depth before branching. It does not guarantee visiting nodes in order of distance from source.' }
        ],
        tradeoffs: {
            pros: [
                'Memory-efficient for wide, shallow graphs — keeps only the current path and the branches left on it',
                'Natural basis for topological sorting of DAGs',
                'Detects cycles efficiently via back-edge detection',
                'Foundation for finding connected components and strongly connected components',
                'Simple recursive or iterative implementation'
            ],
            cons: [
                'Does not find shortest paths — path found depends on neighbor ordering',
                'Can get stuck in deep branches if graph is very deep',
                'Traversal order depends on the order of neighbors — another order gives another traversal',
                'Less intuitive than BFS for distance-related problems'
            ],
            whenToUse: 'Use DFS when you need to explore all reachable nodes, detect cycles, perform topological sorting, or find connected components. For shortest paths in unweighted graphs, use BFS instead.'
        }
    }
};

/* ===== Steps ===== */
AV['dfs'].standard = AV.traversing({
    view: [AV.parts.queue('stack'), AV.parts.graph],

    legend: [
        { swatch: 'node-start', key: 'start_node', text: 'Start Node' },
        { swatch: 'node-unvisited', key: 'unvisited', text: 'Unvisited' },
        { swatch: 'node-queued', key: 'in_stack', text: 'In Stack' },
        { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
        { swatch: 'node-visited', key: 'visited', text: 'Visited' },
        { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' },
        { swatch: 'visit-order', key: 'visit_order', text: 'Visit Order' }
    ],

    say: {
        PUSH: ['av.log.push', 'Push {node} (depth {depth}) | Stack: [{queue}]'],
        POP: ['av.log.pop', 'Pop {node} (depth {depth}), unvisited neighbors: {count} | Stack: [{queue}]'],
        POP_AGAIN: ['av.log.pop_again', 'Pop {node}: already visited — skip | Stack: [{queue}]'],
        EDGE: function(step) {
            return step.known
                ? ['av.log.edge_visited', 'Edge {from}→{to}: {to} is already visited — skip']
                : ['av.log.edge_push', 'Edge {from}→{to}: {to} is not visited — push it'];
        },
        VISIT: ['av.log.visit_dfs', '{node} done (depth {depth}), all neighbors explored | Stack: [{queue}]'],
        COMPLETE: ['av.log.complete_dfs', 'DFS complete: {visited}/{total} nodes, max depth {depth}']
    },

    steps: function(data) {
        var depth = {};    /* of every visited node */
        var stack = [];    /* [{ node, depth }]; a node gets here once more from every new neighbor */
        var steps = [];
        var node;

        function names() {
            return stack.map(function(entry) { return entry.node; });
        }

        function push(found, at) {
            stack.push({ node: found, depth: at });
            steps.push({ type: 'PUSH', node: found, depth: at, queue: names() });
        }

        function isNew(next) {
            return !(next.node in depth);
        }

        function explore(next) {
            steps.push({ type: 'EDGE', from: node, to: next.node, known: !isNew(next) });
            if (isNew(next)) push(next.node, depth[node] + 1);
        }

        push(data.start, 0);
        while (stack.length > 0) {
            var entry = stack.pop();
            node = entry.node;
            if (node in depth) {
                steps.push({ type: 'POP_AGAIN', node: node, queue: names() });
                continue;
            }

            depth[node] = entry.depth;
            var neighbors = AV.neighbors(data, node);
            steps.push({ type: 'POP', node: node, depth: depth[node], count: neighbors.filter(isNew).length, queue: names() });
            neighbors.forEach(explore);
            steps.push({ type: 'VISIT', node: node, depth: depth[node], queue: names() });
        }

        var depths = Object.keys(depth).map(function(id) { return depth[id]; });
        steps.push(
            { type: 'COMPLETE', visited: depths.length, total: data.nodes.length, depth: Math.max.apply(null, depths) },
            { type: 'DONE' }
        );
        return steps;
    }
});
