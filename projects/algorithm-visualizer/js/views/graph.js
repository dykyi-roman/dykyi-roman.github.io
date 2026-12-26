/* ===== Graph: nodes and edges as SVG. The common parts of traversals, shortest paths, spanning trees,
 *       search trees and recursion trees =====
 *
 * data.nodes    [{ id, x, y, text (the id by default), note (a small text beside the node) }]
 * data.edges    [{ from, to, weight, dashed }], one edge at most between two nodes
 * data.directed the edges go from → to and wear a head
 * data.levels   [y, ...]: a band behind the nodes of each level
 * data.start, data.goal   the nodes with a ring */

(function() {
    'use strict';

    var RADIUS = 26;
    var RING = 38;       /* the ring of the start and the goal at its widest; the number of a visit reaches as far */
    var UNDER = 44;      /* the line of the label under a node */
    var BESIDE = 42;     /* where a text beside the middle of a node begins: the ring ends before it */
    var CORNER = { x: 34, y: -20 };    /* the same beside the top of a node, where the number of the visit ends */
    var CLEAR = 4;       /* a label keeps this far from the edges and from the other texts */
    var HEAD = 11;       /* how long the head of a directed edge is */
    var NARROW = 600;    /* a host that is not as wide gets the narrow picture */

    /* Two nodes have one edge between them, whichever way it goes: A-B and B-A are one key */
    AV.edgeKey = function(a, b) {
        return [a, b].sort().join('-');
    };

    /* nodes and edges are states (by id and by AV.edgeKey), labels — the text under a node (beside it, where the edges
       leave no room under it), values — the second line in it, order — the nodes that wear a number,
       queue — what the panel of AV.parts.queue holds */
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

    /* ===== Room for a Text =====
     * A box is { left, top, right, bottom } in the units of the picture */
    function boxOf(text) {
        var box = text.getBBox();
        return { left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height };
    }

    function moved(box, dx, dy) {
        return { left: box.left + dx, top: box.top + dy, right: box.right + dx, bottom: box.bottom + dy };
    }

    function grown(box, by) {
        return { left: box.left - by, top: box.top - by, right: box.right + by, bottom: box.bottom + by };
    }

    function overlap(a, b) {
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    }

    function within(box, area) {
        return box.left >= area.left && box.top >= area.top && box.right <= area.right && box.bottom <= area.bottom;
    }

    /* Does the line from a to b pass through the box? */
    function crosses(box, a, b) {
        var from = 0, to = 1;
        /* Every side of the box cuts the line: what is left of it is the part from..to, 0 at a and 1 at b */
        return [
            [a.x - b.x, a.x - box.left], [b.x - a.x, box.right - a.x],
            [a.y - b.y, a.y - box.top], [b.y - a.y, box.bottom - a.y]
        ].every(function(side) {
            if (side[0] < 0) from = Math.max(from, side[1] / side[0]);
            else if (side[0] > 0) to = Math.min(to, side[1] / side[0]);
            else return side[1] >= 0;
            return from <= to;
        });
    }

    /* Does the node, as large as its ring, reach into the box? */
    function reaches(node, box) {
        var dx = Math.max(box.left - node.x, node.x - box.right, 0);
        var dy = Math.max(box.top - node.y, node.y - box.bottom, 0);
        return Math.hypot(dx, dy) < RING;
    }

    /* ===== Labels ===== */

    /* Every text that the run puts under a node, { id: [text, ...] }. The run is played here without the screen:
       a label does not move during the run, so its place has to do for everything the label will say */
    function labelTexts(data, mode) {
        var texts = {};
        var frame = AV.firstFrame(mode, data);

        function collect() {
            Object.keys(frame.labels).forEach(function(id) {
                var text = String(frame.labels[id]);
                texts[id] = texts[id] || [];
                if (texts[id].indexOf(text) === -1) texts[id].push(text);
            });
        }

        collect();
        mode.steps(data).forEach(function(step) {
            AV.applyStep(frame, step, data);
            collect();
        });
        return texts;
    }

    /* The box of the widest of the texts, in the place where the label is now */
    function widest(label, texts) {
        var shown = label.textContent;
        var boxes = texts.map(function(text) {
            label.textContent = text;
            return boxOf(label);
        });
        label.textContent = shown;
        return boxes.reduce(function(a, b) { return b.right - b.left > a.right - a.left ? b : a; });
    }

    function put(label, x, y) {
        label.setAttribute('x', x);
        label.setAttribute('y', y);
    }

    /* How far from its place under the node a label may stand, the nearest first: aside, as long as it is
       still under the node, then beside the node, then beside its top */
    function labelShifts(width) {
        var shifts = [[0, 0]];
        for (var dx = 2; dx <= width / 2; dx += 2) shifts.push([dx, 0], [-dx, 0]);
        return shifts.concat([
            [BESIDE + width / 2, 4 - UNDER], [-BESIDE - width / 2, 4 - UNDER],
            [-CORNER.x - width / 2, CORNER.y - UNDER], [CORNER.x + width / 2, CORNER.y - UNDER]
        ]);
    }

    /* ===== Parts of the Picture ===== */
    function drawLevels(svg, levels, left) {
        levels.forEach(function(y, n) {
            svg.append(
                AV.svg('rect', { 'class': 'av-level-band', x: left - 1000, y: y - 40, width: 3000, height: 80 }),
                AV.svg('text', { 'class': 'av-level-label', x: left + 4, y: y - 30 }, AV.tr('av.bfs.level', { n: n }, 'Level {n}'))
            );
        });
    }

    /* Two short strokes that meet at the border of the node the edge comes to; along is the direction of the edge */
    function drawHead(node, along) {
        var tip = { x: node.x - along.x * (RADIUS + 2), y: node.y - along.y * (RADIUS + 2) };
        var back = { x: tip.x - along.x * HEAD, y: tip.y - along.y * HEAD };
        var wing = HEAD / 2;
        return AV.svg('path', {
            'class': 'av-edge-head',
            d: 'M' + [back.x - along.y * wing, back.y + along.x * wing] + 'L' + [tip.x, tip.y] +
                'L' + [back.x + along.y * wing, back.y - along.x * wing]
        });
    }

    /* What gets the state of the edge: its line, or the line together with the head */
    function drawEdge(svg, edge, a, b, directed) {
        var length = Math.hypot(b.x - a.x, b.y - a.y);
        var along = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
        var line = AV.svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        var shape = directed ? AV.svg('g', null, [line, drawHead(b, along)]) : line;
        svg.append(shape);
        if (edge.weight !== undefined) {
            /* Beside the middle of the line, 14px to its side */
            svg.append(AV.svg('text', {
                'class': 'av-edge-weight',
                x: (a.x + b.x) / 2 - 14 * along.y,
                y: (a.y + b.y) / 2 + 14 * along.x + 4
            }, AV.number(edge.weight)));
        }
        return shape;
    }

    /* Beside the top of the node, on the side with no edge; beside the middle if the edges go up on both sides */
    function noteSpot(node, others) {
        var above = others.filter(function(other) { return other.y < node.y; });
        var toLeft = above.some(function(other) { return other.x < node.x; });
        var toRight = above.some(function(other) { return other.x > node.x; });
        if (toLeft && toRight) return { x: node.x + BESIDE, y: node.y + 4 };
        if (toRight) return { x: node.x - CORNER.x, y: node.y + CORNER.y, 'text-anchor': 'end' };
        return { x: node.x + CORNER.x, y: node.y + CORNER.y };
    }

    /* { label, show(state, value, under, order) } */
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
        var label = AV.svg('text', { 'class': 'av-node-label', x: x, y: y + UNDER });
        var number = AV.svg('text', { x: x + 20, y: y - 16.5 });
        var badge = AV.svg('g', { 'class': 'av-visit-order' }, [AV.svg('circle', { cx: x + 20, cy: y - 20, r: 9 }), number]);
        svg.append(group, label, badge);

        return {
            label: label,
            show: function(state, value, under, order) {
                group.setAttribute('class', 'av-node av-node-' + state);
                text.setAttribute('y', value === undefined ? y + 5.5 : y - 1);
                text.replaceChildren(node.text || node.id);
                if (value !== undefined) text.append(AV.svg('tspan', { 'class': 'av-node-value', x: x, dy: 14 }, '=' + value));
                label.textContent = under === undefined ? '' : under;
                badge.toggleAttribute('hidden', !order);
                number.textContent = order || '';
            }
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

    /* Fills the svg, which is on the page, with the graph whose nodes stand at the places: { show(frame), place() } */
    function picture(svg, data, places, texts) {
        var at = {};
        places.forEach(function(node) { at[node.id] = node; });

        /* The margins are for the nodes themselves, their rings and labels */
        var x = ends(places, 'x'), y = ends(places, 'y');
        var area = { left: x[0] - 60, top: y[0] - 55, right: x[1] + 60, bottom: y[1] + 50 };
        var height = area.bottom - area.top;
        svg.setAttribute('viewBox', [area.left, area.top, area.right - area.left, height].join(' '));
        svg.style.maxHeight = height + 'px';    /* a wide screen does not make the nodes larger */

        drawLevels(svg, data.levels || [], area.left);
        var lines = data.edges.map(function(edge) {
            return drawEdge(svg, edge, at[edge.from], at[edge.to], data.directed);
        });
        var nodes = places.map(function(node) { return drawNode(svg, node, data, at); });
        var fixed = Array.from(svg.querySelectorAll('.av-edge-weight, .av-node-note'));    /* the texts that stay where they are */

        /* Gives every label its place: under its node, where nothing else is. It is called again when the picture
           becomes larger or smaller: the same text is then a little wider or narrower against the picture */
        function place() {
            var taken = fixed.map(boxOf);

            function isFree(box, owner) {
                var around = grown(box, CLEAR);
                return within(box, area) &&
                    !data.edges.some(function(edge) { return crosses(around, at[edge.from], at[edge.to]); }) &&
                    !places.some(function(node) { return node !== owner && reaches(node, box); }) &&
                    !taken.some(function(other) { return overlap(around, other); });
            }

            places.forEach(function(node, i) {
                if (!texts[node.id]) return;
                var label = nodes[i].label;
                put(label, node.x, node.y + UNDER);
                var home = widest(label, texts[node.id]);
                /* A label that has nowhere to go stays under its node */
                var shift = labelShifts(home.right - home.left).find(function(shift) {
                    return isFree(moved(home, shift[0], shift[1]), node);
                }) || [0, 0];
                put(label, node.x + shift[0], node.y + UNDER + shift[1]);
                taken.push(moved(home, shift[0], shift[1]));
            });
        }

        function show(frame) {
            data.edges.forEach(function(edge, i) {
                var key = AV.edgeKey(edge.from, edge.to);
                var state = (frame.now.edges || {})[key] || frame.edges[key];
                lines[i].setAttribute('class', 'av-edge' + (edge.dashed ? ' av-edge-dashed' : '') + (state ? ' av-edge-' + state : ''));
            });
            data.nodes.forEach(function(node, i) {
                var id = node.id;
                nodes[i].show((frame.now.nodes || {})[id] || frame.nodes[id], frame.values[id], frame.labels[id], frame.order.indexOf(id) + 1);
            });
            svg.classList.toggle('is-goal-reached', Boolean(frame.goalReached));
        }

        place();
        return { place: place, show: show };
    }

    AV.parts.graph = function(host, data, mode) {
        var texts = labelTexts(data, mode);
        var svg = AV.svg('svg', { 'class': 'av-graph-svg' });
        var isNarrow, drawn, frame;

        /* The picture is the one for the width the host has now. When the host becomes narrow or wide,
           the picture is drawn again and shows the frame it has shown; otherwise only the labels find their places */
        function fit() {
            var narrowNow = host.clientWidth < NARROW;
            if (narrowNow === isNarrow) {
                drawn.place();
                return;
            }
            isNarrow = narrowNow;
            svg.replaceChildren();
            drawn = picture(svg, data, isNarrow ? narrow(data.nodes) : data.nodes, texts);
            if (frame) drawn.show(frame);
        }

        host.append(svg);
        fit();

        /* A phone is turned, a window is resized, the page moves its margins: the picture follows its own size.
           Not at once: an observer may not change the size it observes. A picture that has left the page retires */
        var watch = new ResizeObserver(function() {
            requestAnimationFrame(function() {
                if (svg.isConnected) fit();
                else watch.disconnect();
            });
        });
        watch.observe(svg);

        return function(next) {
            frame = next;
            drawn.show(frame);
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

    /* The edges as a row of chips, each in the state that it has in the picture (frame.edges, frame.now.edges).
       order(data): the edges in the order of the chips, data.edges by default */
    AV.parts.edgeList = function(key, english, order) {
        return function(host, data) {
            var edges = order ? order(data) : data.edges;
            var chips = edges.map(function(edge) {
                return AV.el('span', null, [
                    edge.from + (data.directed ? '→' : '–') + edge.to,
                    AV.el('span', { 'class': 'av-queue-key' }, AV.number(edge.weight))
                ]);
            });
            host.append(AV.el('div', { 'class': 'av-queue-panel' }, [
                AV.el('span', { 'class': 'av-queue-label' }, AV.tr(key, null, english)),
                AV.el('div', { 'class': 'av-queue-items' }, chips)
            ]));

            return function(frame) {
                edges.forEach(function(edge, i) {
                    var id = AV.edgeKey(edge.from, edge.to);
                    var state = (frame.now.edges || {})[id] || frame.edges[id];
                    chips[i].className = 'av-chip' + (state ? ' av-chip-' + state : '');
                });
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

    /* ===== Minimum Spanning Trees: an edge joins the tree or is rejected ===== */

    /* The graph of the traversals with two more edges. All the weights differ, so the tree is the only one;
       Reset deals them anew */
    AV.mstGraph = function(old) {
        var weights = old ? AV.shuffle(AV.range(1, 10)) : [6, 2, 7, 5, 1, 10, 4, 8, 9, 3];
        var data = AV.exampleGraph();
        data.edges = ['AB', 'AC', 'BC', 'BD', 'BE', 'CF', 'DE', 'EF', 'EG', 'FG'].map(function(ends, i) {
            return { from: ends[0], to: ends[1], weight: weights[i] };
        });
        return data;
    };

    /* How many edges the tree has and what they weigh is counted here; each algorithm words the lines itself */
    AV.defineSteps({
        /* step.labels: the texts under the nodes that the step changes; step.queue: what the queue holds after it */
        MST_ADD: {
            label: 'ADD', stat: 'tree_edges',
            apply: function(frame, step) {
                frame.edges[AV.edgeKey(step.from, step.to)] = 'tree';
                frame.nodes[step.from] = frame.nodes[step.to] = 'visited';
                frame.stats.tree_weight += step.weight;
                Object.assign(frame.labels, step.labels);
            }
        },

        MST_SKIP: {
            label: 'SKIP', pace: 0.7,
            apply: function(frame, step) {
                frame.edges[AV.edgeKey(step.from, step.to)] = 'rejected';
            }
        },

        /* What is not in the tree is not needed any more: the edges nobody has looked at, the entries left in the queue */
        MST_COMPLETE: {
            label: 'COMPLETE', pace: 0.3,
            say: ['av.log.mst_complete', 'Minimum spanning tree: {edges} edges, total weight {weight}'],
            apply: function(frame, step, data) {
                data.edges.forEach(function(edge) {
                    var key = AV.edgeKey(edge.from, edge.to);
                    if (frame.edges[key] !== 'tree') frame.edges[key] = 'rejected';
                });
                frame.queue = [];
            }
        }
    });
})();
