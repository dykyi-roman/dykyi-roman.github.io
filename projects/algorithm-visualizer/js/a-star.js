/* ===== A* (A-star) Pathfinding Algorithm ===== */

AV['a-star'] = { name: 'A*' };

AV['a-star'].modes = [
    { id: 'standard', label: 'Standard', desc: 'A* finds the lowest-cost path from a start node to a goal node by ordering the frontier by f(n) = g(n) + h(n): the known cost from start plus a heuristic estimate to the goal. With a consistent heuristic, as here, A* is optimal and typically expands fewer nodes than Dijkstra.' }
];

AV['a-star'].depRules = [
    { name: 'Time', role: 'O((V + E) log V) — with min-heap priority queue', type: 'good' },
    { name: 'Space', role: 'O(V + E) — open set, which can hold outdated entries, + closed set + parents', type: 'info' },
    { name: 'Optimality', role: 'Yes — when h(n) is consistent; if it is only admissible, closed nodes have to be re-opened', type: 'good' },
    { name: 'Completeness', role: 'Yes — in finite graphs with non-negative weights', type: 'good' },
    { name: 'Admissibility', role: 'Required — h(n) must never overestimate true cost', type: 'info' },
    { name: 'Heuristic Quality', role: 'Better h → fewer expansions; h≡0 degrades to Dijkstra', type: 'info' },
    { name: 'Data Structure', role: 'Priority Queue keyed by f = g + h', type: 'info' }
];

AV['a-star'].details = {
    standard: {
        principles: [
            'Initialize g(start)=0, g(n)=∞ otherwise; precompute h(n) for every node',
            'Push start into the open set with f(start) = g(start) + h(start)',
            'Extract the node with minimum f from the open set',
            'If it is the goal, reconstruct the path by walking parent pointers back to start',
            'Otherwise for each neighbor: tentative_g = g(u) + weight(u,v); if better than g(v), relax and push with new f',
            'Move the extracted node into the closed set; repeat until goal is reached or open set is empty'
        ],
        concepts: [
            { term: 'g-score', definition: 'The best known actual cost from the start node to node n. Updated whenever a cheaper path is discovered (relaxation).' },
            { term: 'h-score (heuristic)', definition: 'An estimate of the remaining cost from n to the goal. Must be admissible (never overestimate) to preserve optimality.' },
            { term: 'f-score', definition: 'f(n) = g(n) + h(n). The priority key used to order the open set: smaller f means more promising node.' },
            { term: 'Open Set (Frontier)', definition: 'Priority queue of discovered nodes that have not yet been expanded. Ordered by f-score.' },
            { term: 'Closed Set', definition: 'Nodes already expanded with a finalized g-score. With a consistent heuristic, they do not need re-opening.' },
            { term: 'Admissible Heuristic', definition: 'h(n) ≤ true cost from n to the goal for every n. Guarantees an optimal path as long as closed nodes can be re-opened.' },
            { term: 'Consistent (Monotone) Heuristic', definition: 'For every edge (u,v): h(u) ≤ weight(u,v) + h(v). Implies admissibility and allows skipping re-opens.' }
        ],
        tradeoffs: {
            pros: [
                'Optimal path guaranteed when the heuristic is consistent',
                'Typically expands far fewer nodes than Dijkstra for single-target queries',
                'Tunable: heuristic quality directly controls efficiency vs optimality',
                'Basis for GPS routing, game AI pathfinding, robotics, puzzle solving',
                'Generalizes Dijkstra (h≡0) and Greedy Best-First (g≡0) in one framework'
            ],
            cons: [
                'Requires a domain-specific heuristic — not always obvious how to design',
                'Memory-heavy: stores both open and closed sets plus parent pointers',
                'A non-admissible heuristic breaks optimality (may find suboptimal paths)',
                'With a poor heuristic, performance collapses toward Dijkstra'
            ],
            whenToUse: 'Use A* for single-source-single-target shortest paths when a good admissible heuristic is available. For distances to all nodes or without a heuristic, use Dijkstra. For negative weights, use Bellman-Ford.'
        }
    }
};

/* ===== Steps ===== */
AV.defineSteps({
    INIT: {
        silent: true, pace: 0.5,
        say: ['av.log.heuristic_init', 'Heuristics initialized (goal={goal})']
    },

    /* The goal comes out of the queue: the search ends here, its edges are not explored */
    GOAL: {
        stat: 'nodes_visited',
        say: ['av.log.goal_reached', 'Extract-min {node} (f={f}): this is the goal, the cost of the path is {g}'],
        apply: function(frame, step) {
            frame.nodes[step.node] = 'visiting';
            frame.queue = step.queue;
            frame.order.push(step.node);
            frame.goalReached = true;
        }
    },

    PATH_EDGE: {
        silent: true, pace: 0.25,
        apply: function(frame, step) {
            frame.edges[AV.edgeKey(step.from, step.to)] = 'path';
        }
    },

    PATH: {
        say: ['av.log.path_reconstruct', 'Path: {path} (cost {cost})'],
        apply: function(frame, step) {
            step.nodes.forEach(function(id) { frame.nodes[id] = 'path'; });
        }
    }
});

AV['a-star'].standard = AV.traversing({
    view: [AV.parts.queue('priority'), AV.parts.graph],

    legend: [
        { swatch: 'node-start', key: 'start_node', text: 'Start Node' },
        { swatch: 'node-goal', key: 'goal_node', text: 'Goal Node' },
        { swatch: 'node-unvisited', key: 'unvisited', text: 'Unvisited' },
        { swatch: 'node-queued', key: 'open_set', text: 'Open Set' },
        { swatch: 'node-visiting', key: 'visiting', text: 'Visiting' },
        { swatch: 'node-visited', key: 'closed_set', text: 'Closed Set' },
        { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' },
        { swatch: 'edge-relaxed', key: 'edge_relaxed', text: 'Relaxed Edge' },
        { swatch: 'visit-order', key: 'visit_order', text: 'Visit Order' },
        { swatch: 'edge-path', key: 'path', text: 'Path' }
    ],

    say: {
        ENQUEUE: ['av.log.enqueue_a-star', 'Enqueue {node} (g={g}, h={h}, f={f})'],
        DEQUEUE: ['av.log.dequeue_a-star', 'Extract-min {node} (f={f}, g={g}, h={h}), neighbors not closed: {count}'],
        DEQUEUE_AGAIN: ['av.log.dequeue_again_a-star', 'Extract-min {node} (f={f}): an outdated entry, {node} is already closed — skip'],
        EDGE: AV.sayWeightedEdge(['av.log.edge_closed', 'Edge {from}→{to}: {to} is already closed — skip']),
        RELAX: ['av.log.relax_a-star', 'Relax {node}: g {oldG}→{newG}, f {oldF}→{newF} via {via}'],
        VISIT: ['av.log.visit_a-star', '{node} closed (g={g}, f={f})'],
        COMPLETE: ['av.log.complete_a-star', 'A* complete: path cost {cost}, {expanded} of {total} nodes expanded']
    },

    data: function() {
        var data = AV.weightedGraph();
        data.goal = 'G';
        data.h = { A: 10, B: 6, C: 9, D: 7, E: 5, F: 2, G: 0 };
        data.nodes.forEach(function(node) { node.note = 'h=' + data.h[node.id]; });
        return data;
    },

    steps: function(data) {
        var h = data.h;
        var g = AV.mark(Object.keys(h), Infinity);
        var parent = {};
        var closed = {};
        var open = [];    /* [{ node, g, f }], the smallest f first */
        var steps = [];
        var node;

        function put(id, cost) {
            g[id] = cost;
            open.push({ node: id, g: cost, f: cost + h[id] });
            open.sort(function(a, b) { return a.f - b.f; });
        }

        function queue() {
            return open.map(function(entry) {
                return [entry.node, 'f=' + entry.f + ', g=' + entry.g + ', h=' + h[entry.node]];
            });
        }

        function label(id) {
            return 'g=' + g[id] + ' f=' + (g[id] + h[id]);
        }

        function isOpen(next) {
            return !closed[next.node];
        }

        function explore(next) {
            var id = next.node;
            var known = g[id];
            var sum = g[node] + next.weight;
            steps.push({
                type: 'EDGE', from: node, to: id, closed: !isOpen(next),
                dist: g[node], weight: next.weight, sum: sum, known: known
            });
            if (!isOpen(next) || sum >= known) return;
            put(id, sum);
            parent[id] = node;
            steps.push({
                type: 'RELAX', node: id, via: node, label: label(id), queue: queue(),
                oldG: known, newG: sum, oldF: known + h[id], newF: sum + h[id]
            });
        }

        steps.push({ type: 'INIT', goal: data.goal });
        put(data.start, 0);
        steps.push({
            type: 'ENQUEUE', node: data.start, g: 0, h: h[data.start], f: h[data.start],
            label: label(data.start), queue: queue()
        });

        /* There is a way to the goal, so sooner or later it comes out of the queue */
        for (var entry = open.shift(); entry.node !== data.goal; entry = open.shift()) {
            node = entry.node;
            if (closed[node]) {
                steps.push({ type: 'DEQUEUE_AGAIN', node: node, f: entry.f, queue: queue() });
                continue;
            }

            var neighbors = AV.neighbors(data, node);
            steps.push({
                type: 'DEQUEUE', node: node, f: entry.f, g: entry.g, h: h[node],
                count: neighbors.filter(isOpen).length, queue: queue()
            });
            neighbors.forEach(explore);
            closed[node] = true;
            steps.push({ type: 'VISIT', node: node, g: g[node], f: g[node] + h[node] });
        }
        steps.push({ type: 'GOAL', node: data.goal, f: entry.f, g: entry.g, queue: queue() });

        var path = [data.goal];
        while (path[0] !== data.start) path.unshift(parent[path[0]]);
        path.slice(1).forEach(function(id, i) { steps.push({ type: 'PATH_EDGE', from: path[i], to: id }); });
        steps.push(
            { type: 'PATH', nodes: path, path: path.join(' → '), cost: g[data.goal] },
            { type: 'COMPLETE', cost: g[data.goal], expanded: Object.keys(closed).length, total: data.nodes.length },
            { type: 'DONE' }
        );
        return steps;
    }
});
