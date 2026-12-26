/* ===== Bellman-Ford: shortest paths with negative weights, and the cycle that makes them impossible ===== */

AV['bellman-ford'] = { name: 'Bellman-Ford' };

AV['bellman-ford'].modes = [
    { id: 'standard', label: 'Standard', desc: 'Bellman-Ford finds the shortest paths from a source node in a directed graph whose edges may have negative weights. It relaxes every edge again and again: after pass k all the shortest paths of at most k edges are known, so V − 1 passes are enough. A pass that changes nothing ends the work early.' },
    { id: 'negative-cycle', label: 'Negative Cycle', desc: 'The same algorithm on a graph with a cycle of negative total weight. Every trip round such a cycle makes a path shorter, so the distances never settle: after V − 1 passes an edge can still be relaxed, and this is how Bellman-Ford detects the cycle.' }
];

AV['bellman-ford'].depRules = [
    { name: 'Time', role: 'O(V · E) — up to V − 1 passes over all the edges', type: 'bad' },
    { name: 'Space', role: 'O(V) — a distance and a parent for every node', type: 'good' },
    { name: 'Shortest Path', role: 'Yes — from the source to every reachable node', type: 'good' },
    { name: 'Negative Weights', role: 'Yes — unlike Dijkstra', type: 'good' },
    { name: 'Negative Cycles', role: 'Detected — there are no shortest paths then', type: 'info' },
    { name: 'Data Structure', role: 'A plain list of edges, no priority queue', type: 'info' }
];

AV['bellman-ford'].details = {
    standard: {
        principles: [
            'Set the distance of the source to 0 and of every other node to ∞',
            'One pass: for every edge u→v, if dist[u] + weight < dist[v], update dist[v] (relax the edge)',
            'Repeat the pass V − 1 times: a shortest path has at most V − 1 edges',
            'If a pass changes nothing, the distances are final — stop early',
            'One more pass tells whether an edge can still be relaxed, which means a negative cycle'
        ],
        concepts: [
            { term: 'Relaxation', definition: 'Updating the distance of a node when a shorter path through an edge is found: if dist[u] + weight(u,v) < dist[v], then dist[v] = dist[u] + weight(u,v).' },
            { term: 'Pass', definition: 'One round over all the edges in a fixed order. After pass k the distances of all the nodes whose shortest path has at most k edges are final.' },
            { term: 'Negative Edge', definition: 'An edge that makes a path shorter, a discount or a gain for example. Dijkstra fails on such edges because it never returns to a finalized node; Bellman-Ford finalizes nothing until the end.' },
            { term: 'Shortest-Path Tree', definition: 'For every node, the edge that gave it its current distance. Following these edges back from a node leads to the source along a shortest path.' },
            { term: 'Order of the Edges', definition: 'The result does not depend on it, but the number of passes does: an edge listed before the edge that improves its start is relaxed with an outdated distance and needs another pass. Reset shuffles the edges: compare the number of passes.' }
        ],
        tradeoffs: {
            pros: [
                'Works with negative edge weights',
                'Detects negative cycles reachable from the source',
                'Very simple: two nested loops over a list of edges, no priority queue',
                'Each node needs only what its neighbors know, so it suits distributed routing (distance-vector protocols such as RIP)',
                'Stops early when a pass changes nothing'
            ],
            cons: [
                'O(V · E) is much slower than Dijkstra with its O((V + E) log V)',
                'Checks every edge in every pass, even far from where the distances change',
                'The number of passes depends on the order of the edges',
                'Finds paths from one source only — all pairs need Floyd-Warshall or Johnson'
            ],
            whenToUse: 'Use Bellman-Ford when edge weights can be negative or when negative cycles have to be detected, in currency arbitrage for example. With non-negative weights Dijkstra is faster.'
        }
    },

    'negative-cycle': {
        principles: [
            'Run the usual V − 1 passes over all the edges',
            'Every pass makes the nodes of the negative cycle a little closer again',
            'After V − 1 passes check the edges once more',
            'An edge that can still be relaxed proves a negative cycle',
            'Follow the parents back from that edge to find the nodes of the cycle'
        ],
        concepts: [
            { term: 'Negative Cycle', definition: 'A cycle whose weights sum to less than zero. Every trip round it makes the path shorter, so the nodes reachable from it have no shortest path at all.' },
            { term: 'Why V − 1 Passes', definition: 'Without negative cycles a shortest path never repeats a node, so it has at most V − 1 edges and V − 1 passes settle every distance. A relaxation after that can only come from a cycle.' },
            { term: 'Finding the Cycle', definition: 'Start at the end of the edge that can still be relaxed and go V steps back along the parents: this certainly leads into the cycle. Then walk on along the parents until the same node comes again.' },
            { term: 'Arbitrage', definition: 'With the negated logarithms of exchange rates as weights, a negative cycle is a chain of trades that ends with more money than it started with.' }
        ],
        tradeoffs: {
            pros: [
                'Reports that the problem has no solution instead of returning wrong distances',
                'Finds the nodes of the cycle, not just the fact that it exists',
                'The check costs only one more pass',
                'The base of arbitrage detection and of solving systems of difference constraints'
            ],
            cons: [
                'Finds only the cycles reachable from the source',
                'Needs all V − 1 passes before the check: there is no early stop while the cycle keeps changing the distances',
                'The distances of the nodes reachable from the cycle mean nothing',
                'Reports one cycle, not all of them'
            ],
            whenToUse: 'Use this check whenever negative weights are possible and a wrong answer would be costly: arbitrage detection, scheduling with difference constraints, validating a graph before Johnson’s algorithm.'
        }
    }
};

(function() {
    'use strict';

    /* The nodes of the traversals; an edge is ['AB', weight] and goes from A to B */
    function graphOf(edges) {
        var data = AV.exampleGraph();
        data.directed = true;
        data.edges = edges.map(function(edge) {
            return { from: edge[0][0], to: edge[0][1], weight: edge[1] };
        });
        return data;
    }

    /* C→B stands after the edges that leave B: they are relaxed with an outdated distance and need a second pass */
    function withNegativeEdges() {
        return graphOf([
            ['AB', 6], ['AC', 3], ['BD', 2], ['BE', -3], ['CB', 1],
            ['CF', 4], ['DE', 1], ['EG', 5], ['FE', -2], ['FG', 2]
        ]);
    }

    /* B → E → D → B weighs −1 */
    function withNegativeCycle() {
        return graphOf([['AB', 4], ['AC', 2], ['BE', -3], ['ED', 1], ['DB', 1], ['CF', 3], ['EG', 4], ['FG', 2]]);
    }

    /* ===== Steps ===== */
    /* A step over an edge has what the edge was checked with: dist (of its start), term (“+ 6”, “− 3”), sum and
       known (the distance of its end before the step) */
    AV.defineSteps({
        BF_INIT: {
            label: 'INIT',
            say: ['av.log.bf_init', 'dist[{node}] = 0, every other distance is ∞. A shortest path has at most {passes} edges, so {passes} passes are enough']
        },

        BF_PASS: {
            label: 'PASS', stat: 'passes', silent: true, pace: 0.3,
            say: function(step) {
                return step.check
                    ? ['av.log.bf_pass_check', 'Check pass: an edge that can still be relaxed after {passes} passes means a negative cycle']
                    : ['av.log.bf_pass', 'Pass {pass} of {passes}: relax every edge in the order of the list'];
            }
        },

        /* The edge gives nothing: its start is not reached, or the way through it is not shorter */
        BF_EDGE: {
            label: 'EDGE', stat: 'edges_checked', pace: 0.5,
            say: function(step) {
                return step.dist === Infinity
                    ? ['av.log.bf_edge_unreached', 'Edge {from}→{to}: {from} is not reached yet (∞) — skip']
                    : ['av.log.bf_edge_worse', 'Edge {from}→{to}: {dist} {term} = {sum} ≥ {known} — no improvement'];
            },
            apply: function(frame, step) {
                frame.now.edges = AV.mark([AV.edgeKey(step.from, step.to)], 'active');
            }
        },

        /* parent: the node that the end of the edge was reached from before */
        BF_RELAX: {
            label: 'RELAX', stat: 'edges_checked',
            say: ['av.log.bf_relax', 'Edge {from}→{to}: {dist} {term} = {sum} < {known} — relax: dist[{to}] = {sum}'],
            apply: function(frame, step) {
                var key = AV.edgeKey(step.from, step.to);
                frame.stats.relaxations++;
                if (step.parent) delete frame.edges[AV.edgeKey(step.parent, step.to)];
                frame.edges[key] = 'tree';
                frame.now.edges = AV.mark([key], 'relaxed');
                frame.nodes[step.to] = 'queued';
                frame.labels[step.to] = AV.number(step.sum);
            }
        },

        BF_COMPLETE: {
            label: 'COMPLETE', pace: 0.3,
            say: function(step) {
                return step.early
                    ? ['av.log.bf_complete_early', 'Pass {pass} changed nothing: the distances are final and there is no negative cycle']
                    : ['av.log.bf_complete', 'No edge can be relaxed after {passes} passes: the distances are final and there is no negative cycle'];
            },
            apply: function(frame) {
                Object.keys(frame.nodes).forEach(function(id) {
                    if (frame.nodes[id] !== 'unvisited') frame.nodes[id] = 'visited';
                });
            }
        },

        /* nodes: the cycle, from a node round to the same node */
        BF_CYCLE: {
            label: 'CYCLE', stat: 'edges_checked',
            say: ['av.log.bf_cycle', 'Edge {from}→{to} can still be relaxed: {dist} {term} = {sum} < {known}. Negative cycle {cycle}, total weight {weight}'],
            apply: function(frame, step) {
                step.nodes.slice(1).forEach(function(id, i) {
                    frame.edges[AV.edgeKey(step.nodes[i], id)] = 'path';
                    frame.nodes[id] = 'path';
                });
            }
        }
    });

    function steps(data) {
        var ids = data.nodes.map(function(node) { return node.id; });
        var passes = ids.length - 1;
        var dist = AV.mark(ids, Infinity);
        var parent = {};
        var steps = [];

        /* What the edge would make of the distance of its end */
        function look(edge) {
            var sum = dist[edge.from] + edge.weight;
            return {
                from: edge.from, to: edge.to, dist: dist[edge.from], known: dist[edge.to], sum: sum,
                term: (edge.weight < 0 ? '− ' : '+ ') + Math.abs(edge.weight)
            };
        }

        function weightOf(from, to) {
            return data.edges.find(function(edge) { return edge.from === from && edge.to === to; }).weight;
        }

        /* The parents of a node that can still be relaxed lead into the cycle, V steps are enough to get there.
           Then they go round it, against the edges: the cycle is read the other way */
        function cycleAt(node) {
            ids.forEach(function() { node = parent[node]; });
            var back = [node];
            for (var next = parent[node]; next !== node; next = parent[next]) back.push(next);
            return back.concat(node).reverse();
        }

        dist[data.start] = 0;
        steps.push({ type: 'BF_INIT', node: data.start, passes: passes });

        for (var pass = 1; pass <= passes; pass++) {
            var changed = false;
            steps.push({ type: 'BF_PASS', pass: pass, passes: passes });
            data.edges.forEach(function(edge) {
                var seen = look(edge);
                if (seen.sum >= seen.known) {
                    steps.push(Object.assign({ type: 'BF_EDGE' }, seen));
                    return;
                }
                steps.push(Object.assign({ type: 'BF_RELAX', parent: parent[edge.to] }, seen));
                dist[edge.to] = seen.sum;
                parent[edge.to] = edge.from;
                changed = true;
            });
            if (!changed) {
                steps.push({ type: 'BF_COMPLETE', early: true, pass: pass }, { type: 'DONE' });
                return steps;
            }
        }

        steps.push({ type: 'BF_PASS', check: true, passes: passes });
        var broken = data.edges.find(function(edge) {
            var seen = look(edge);
            if (seen.sum >= seen.known) steps.push(Object.assign({ type: 'BF_EDGE' }, seen));
            return seen.sum < seen.known;
        });
        if (broken) {
            var seen = look(broken);
            parent[broken.to] = broken.from;
            var nodes = cycleAt(broken.to);
            steps.push(Object.assign({
                type: 'BF_CYCLE', nodes: nodes, cycle: nodes.join(' → '),
                weight: nodes.slice(1).reduce(function(sum, id, i) { return sum + weightOf(nodes[i], id); }, 0)
            }, seen));
        } else {
            steps.push({ type: 'BF_COMPLETE', passes: passes });
        }
        steps.push({ type: 'DONE' });
        return steps;
    }

    /* ===== Modes ===== */
    function mode(graph, legend) {
        return {
            view: [AV.parts.edgeList('av.bf.order', 'Edges in the order of a pass:'), AV.parts.graph],
            stats: ['passes', 'edges_checked', 'relaxations'],
            legend: legend,
            steps: steps,

            /* Reset puts the edges in another order: the distances come out the same, the number of passes may not */
            data: function(old) {
                var data = graph();
                if (old) data.edges = AV.shuffle(data.edges);
                return data;
            },

            frame: function(data) {
                var frame = AV.graphFrame(data, 'unvisited');
                frame.nodes[data.start] = 'start';
                frame.labels = AV.mark(Object.keys(frame.nodes), '∞');
                frame.labels[data.start] = '0';
                return frame;
            }
        };
    }

    var LEGEND = [
        { swatch: 'node-start', key: 'source_node', text: 'Source Node' },
        { swatch: 'node-unvisited', key: 'bf_unreached', text: 'Not Reached (∞)' },
        { swatch: 'node-queued', key: 'bf_reached', text: 'Reached' },
        { swatch: 'node-visited', key: 'finalized', text: 'Finalized' },
        { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' },
        { swatch: 'edge-relaxed', key: 'edge_relaxed', text: 'Relaxed Edge' },
        { swatch: 'edge-tree', key: 'sp_tree_edge', text: 'Shortest-Path Tree' },
        { swatch: 'edge-weight', key: 'edge_weight', text: 'Edge Weight' },
        { swatch: 'dist-label', key: 'dist_label', text: 'Distance' }
    ];

    AV['bellman-ford'].standard = mode(withNegativeEdges, LEGEND);

    /* Nothing is final here: the cycle stands in the place of the finalized nodes */
    AV['bellman-ford']['negative-cycle'] = mode(withNegativeCycle, LEGEND.map(function(item) {
        return item.key === 'finalized' ? { swatch: 'edge-path', key: 'negative_cycle', text: 'Negative Cycle' } : item;
    }));
})();
