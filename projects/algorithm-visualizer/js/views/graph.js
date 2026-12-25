/* ===== Graph: nodes and edges as SVG. The common parts of traversals, search trees and recursion trees =====
 *
 * data.nodes    [{ id, x, y, text (the id by default), note (a small text beside the node) }]
 * data.edges    [{ from, to, weight, dashed }]
 * data.levels   [y, ...]: a band behind the nodes of each level
 * data.start, data.goal   the nodes with a ring */

(function() {
    'use strict';

    var RADIUS = 26;

    /* The picture has no arrows: A-B and B-A are one edge */
    AV.edgeKey = function(a, b) {
        return [a, b].sort().join('-');
    };

    /* nodes and edges are states (by id and by AV.edgeKey), labels — the text under a node, values — the second line
       in it, order — the nodes that wear a number, queue — what the panel of AV.parts.queue holds */
    AV.graphFrame = function(data, nodeState, edgeState) {
        var ids = data.nodes.map(function(node) { return node.id; });
        var keys = data.edges.map(function(edge) { return AV.edgeKey(edge.from, edge.to); });
        return {
            nodes: AV.mark(ids, nodeState),
            edges: edgeState ? AV.mark(keys, edgeState) : {},
            labels: {},
            values: {},
            order: [],
            queue: []
        };
    };

    /* ===== Parts of the Picture ===== */
    function drawLevels(svg, levels, left) {
        levels.forEach(function(y, n) {
            svg.append(
                AV.svg('rect', { 'class': 'av-level-band', x: left - 1000, y: y - 40, width: 3000, height: 80 }),
                AV.svg('text', { 'class': 'av-level-label', x: left + 4, y: y - 30 }, AV.tr('av.bfs.level', { n: n }, 'Level {n}'))
            );
        });
    }

    function drawEdge(svg, edge, a, b) {
        var line = AV.svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        svg.append(line);
        if (edge.weight !== undefined) {
            /* Beside the middle of the line, 14px to its side */
            var length = Math.hypot(b.x - a.x, b.y - a.y);
            svg.append(AV.svg('text', {
                'class': 'av-edge-weight',
                x: (a.x + b.x) / 2 - 14 * (b.y - a.y) / length,
                y: (a.y + b.y) / 2 + 14 * (b.x - a.x) / length + 4
            }, String(edge.weight)));
        }
        return line;
    }

    /* Beside the top of the node, on the side with no edge; beside the middle if the edges go up on both sides */
    function noteSpot(node, others) {
        var above = others.filter(function(other) { return other.y < node.y; });
        var toLeft = above.some(function(other) { return other.x < node.x; });
        var toRight = above.some(function(other) { return other.x > node.x; });
        if (toLeft && toRight) return { x: node.x + 42, y: node.y + 4 };
        if (toRight) return { x: node.x - 34, y: node.y - 20, 'text-anchor': 'end' };
        return { x: node.x + 34, y: node.y - 20 };
    }

    function drawNode(svg, node, data, at) {
        var x = node.x, y = node.y;
        var group = AV.svg('g');
        if (node.id === data.start) group.append(AV.svg('circle', { 'class': 'av-start-ring', cx: x, cy: y, r: 32 }));
        if (node.id === data.goal) group.append(AV.svg('circle', { 'class': 'av-goal-ring', cx: x, cy: y, r: 32 }));

        var text = AV.svg('text', { 'class': 'av-node-text', x: x });
        group.append(AV.svg('circle', { 'class': 'av-node-body', cx: x, cy: y, r: RADIUS }), text);
        if (node.note) {
            var others = AV.neighbors(data, node.id).map(function(next) { return at[next.node]; });
            svg.append(AV.svg('text', Object.assign({ 'class': 'av-node-note' }, noteSpot(node, others)), node.note));
        }

        /* These are not in the group: their colours do not depend on the state of the node */
        var label = AV.svg('text', { 'class': 'av-node-label', x: x, y: y + 44 });
        var number = AV.svg('text', { x: x + 20, y: y - 16.5 });
        var badge = AV.svg('g', { 'class': 'av-visit-order' }, [AV.svg('circle', { cx: x + 20, cy: y - 20, r: 9 }), number]);
        svg.append(group, label, badge);

        return function(state, value, under, order) {
            group.setAttribute('class', 'av-node av-node-' + state);
            text.setAttribute('y', value === undefined ? y + 5.5 : y - 1);
            text.replaceChildren(node.text || node.id);
            if (value !== undefined) text.append(AV.svg('tspan', { 'class': 'av-node-value', x: x, dy: 14 }, '=' + value));
            label.textContent = under === undefined ? '' : under;
            badge.toggleAttribute('hidden', !order);
            number.textContent = order || '';
        };
    }

    /* The smallest and the largest x or y */
    function ends(nodes, axis) {
        var values = nodes.map(function(node) { return node[axis]; });
        return [Math.min.apply(null, values), Math.max.apply(null, values)];
    }

    /* On a narrow screen the nodes stand closer, so that the whole picture is larger; neighbors in a row do not touch.
       A picture that is still too wide lies on its side: the levels of the tree go from left to right */
    function narrow(nodes) {
        var gap = Infinity;
        nodes.forEach(function(a) {
            nodes.forEach(function(b) {
                if (a.y === b.y && a.x < b.x) gap = Math.min(gap, b.x - a.x);
            });
        });
        var scale = Math.min(1, Math.max(0.6, 60 / gap));
        var x = ends(nodes, 'x');
        var tooWide = (x[1] - x[0]) * scale > 500;
        return nodes.map(function(node) {
            return Object.assign({}, node, tooWide ? { x: node.y, y: node.x } : { x: node.x * scale });
        });
    }

    AV.parts.graph = function(host, data) {
        var places = host.clientWidth < 600 ? narrow(data.nodes) : data.nodes;
        var at = {};
        places.forEach(function(node) { at[node.id] = node; });

        /* The margins are for the nodes themselves, their rings and labels */
        var x = ends(places, 'x'), y = ends(places, 'y');
        var left = x[0] - 60, top = y[0] - 55;
        var width = x[1] + 60 - left, height = y[1] + 50 - top;
        var svg = AV.svg('svg', {
            'class': 'av-graph-svg',
            viewBox: [left, top, width, height].join(' '),
            style: 'max-height: ' + height + 'px'    /* a wide screen does not make the nodes larger */
        });
        host.append(svg);

        drawLevels(svg, data.levels || [], left);
        var lines = data.edges.map(function(edge) { return drawEdge(svg, edge, at[edge.from], at[edge.to]); });
        var nodes = places.map(function(node) { return drawNode(svg, node, data, at); });

        return function(frame) {
            data.edges.forEach(function(edge, i) {
                var key = AV.edgeKey(edge.from, edge.to);
                var state = (frame.now.edges || {})[key] || frame.edges[key];
                lines[i].setAttribute('class', 'av-edge' + (edge.dashed ? ' av-edge-dashed' : '') + (state ? ' av-edge-' + state : ''));
            });
            data.nodes.forEach(function(node, i) {
                var id = node.id;
                nodes[i]((frame.now.nodes || {})[id] || frame.nodes[id], frame.values[id], frame.labels[id], frame.order.indexOf(id) + 1);
            });
            svg.classList.toggle('is-goal-reached', Boolean(frame.goalReached));
        };
    };

    /* frame.queue: the nodes that wait for their turn, ['B', 'C'] or [['B', 'what it waits with'], ...] */
    AV.parts.queue = function(kind) {
        var texts = {
            queue: { label: ['av.queue.label', 'Queue:'], empty: ['av.queue.empty', 'empty'] },
            stack: { label: ['av.stack.label', 'Stack:'], empty: ['av.stack.empty', 'empty'] },
            priority: { label: ['av.pq.label', 'Priority Queue:'], empty: ['av.pq.empty', 'empty'] }
        }[kind];

        return function(host) {
            var items = AV.el('div', { 'class': 'av-queue-items' });
            var empty = AV.el('span', { 'class': 'av-queue-empty' }, AV.tr(texts.empty[0], null, texts.empty[1]));
            host.append(AV.el('div', { 'class': 'av-queue-panel' }, [
                AV.el('span', { 'class': 'av-queue-label' }, AV.tr(texts.label[0], null, texts.label[1])),
                items
            ]));

            return function(frame) {
                items.replaceChildren.apply(items, frame.queue.map(function(item) {
                    var pair = [].concat(item);
                    return AV.el('span', { 'class': 'av-queue-item' }, pair.length === 1 ? pair : [
                        pair[0], AV.el('span', { 'class': 'av-queue-key' }, '(' + pair[1] + ')')
                    ]);
                }));
                if (!frame.queue.length) items.append(empty);
            };
        };
    };

    /* ===== Traversals: a node waits in the queue, is visited, and its edges are explored ===== */

    /* The same graph for all of them, so that they can be compared */
    AV.exampleGraph = function() {
        return {
            start: 'A',
            nodes: [
                { id: 'A', x: 450, y: 55 },
                { id: 'B', x: 250, y: 160 }, { id: 'C', x: 650, y: 160 },
                { id: 'D', x: 100, y: 290 }, { id: 'E', x: 350, y: 290 }, { id: 'F', x: 550, y: 290 },
                { id: 'G', x: 450, y: 390 }
            ],
            edges: [
                { from: 'A', to: 'B' }, { from: 'A', to: 'C' }, { from: 'B', to: 'D' }, { from: 'B', to: 'E' },
                { from: 'C', to: 'F' }, { from: 'D', to: 'E' }, { from: 'E', to: 'G' }, { from: 'F', to: 'G' }
            ]
        };
    };

    AV.weightedGraph = function() {
        var data = AV.exampleGraph();
        [4, 2, 5, 1, 8, 3, 6, 3].forEach(function(weight, i) { data.edges[i].weight = weight; });
        return data;
    };

    /* [{ node, weight }], in the order of data.edges */
    AV.neighbors = function(data, node) {
        return data.edges.filter(function(edge) {
            return edge.from === node || edge.to === node;
        }).map(function(edge) {
            return { node: edge.from === node ? edge.to : edge.from, weight: edge.weight };
        });
    };

    /* step.queue is what the queue holds after the step, step.label is the new text under the node */
    function wait(frame, step) {
        frame.nodes[step.node] = 'queued';
        frame.queue = step.queue;
        if (step.label !== undefined) frame.labels[step.node] = step.label;
    }

    function visit(frame, step) {
        frame.nodes[step.node] = 'visiting';
        frame.queue = step.queue;
    }

    /* The node was put in the queue more than once and is already done */
    function skip(frame, step) {
        frame.now.nodes = AV.mark([step.node], 'visiting');
        frame.queue = step.queue;
    }

    AV.defineSteps({
        ENQUEUE: { pace: 0.6, apply: wait },
        PUSH: { pace: 0.6, apply: wait },
        DEQUEUE: { stat: 'nodes_visited', apply: visit },
        POP: { stat: 'nodes_visited', apply: visit },
        DEQUEUE_AGAIN: { label: 'DEQUEUE', apply: skip },
        POP_AGAIN: { label: 'POP', apply: skip },

        EDGE: {
            pace: 0.5,
            apply: function(frame, step) {
                var key = AV.edgeKey(step.from, step.to);
                /* It is looked at from both ends, but it is one edge */
                if (!frame.edges[key]) frame.stats.edges_explored++;
                frame.edges[key] = 'traversed';
                frame.now.edges = AV.mark([key], 'active');
            }
        },

        /* A shorter way to the node */
        RELAX: {
            pace: 0.7,
            apply: function(frame, step) {
                wait(frame, step);
                frame.now.edges = AV.mark([AV.edgeKey(step.via, step.node)], 'relaxed');
            }
        },

        VISIT: {
            pace: 0.4,
            apply: function(frame, step) {
                frame.nodes[step.node] = 'visited';
                frame.order.push(step.node);
            }
        },

        COMPLETE: { pace: 0.3 }
    });

    /* The log line of EDGE in a weighted graph: sum = dist + weight against the known distance.
       closed is the line for an edge to a node whose distance is final */
    AV.sayWeightedEdge = function(closed) {
        return function(step) {
            if (step.closed) return closed;
            return step.sum < step.known
                ? ['av.log.edge_better', 'Edge {from}→{to}: {dist} + {weight} = {sum} < {known} — a shorter way']
                : ['av.log.edge_worse', 'Edge {from}→{to}: {dist} + {weight} = {sum} ≥ {known} — no improvement, skip'];
        };
    };

    AV.traversing = function(mode) {
        return Object.assign({
            stats: ['nodes_visited', 'edges_explored'],
            data: AV.exampleGraph,
            frame: function(data) {
                var frame = AV.graphFrame(data, 'unvisited');
                frame.nodes[data.start] = 'start';
                if (data.goal) frame.nodes[data.goal] = 'goal';
                return frame;
            }
        }, mode);
    };
})();
