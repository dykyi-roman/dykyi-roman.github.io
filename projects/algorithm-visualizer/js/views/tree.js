/* ===== Tree: a binary search tree whose nodes move. The common parts of the search trees =====
 *
 * data.values   the values in the order they are inserted, all different
 * frame.tree    { root, left: { node: its left child }, right: { ... }, parent: { ... } }
 * frame.nodes   the state of a node, as in a graph; frame.now.nodes and frame.now.edges (by AV.edgeKey) mark a step
 * frame.badges  { node: the small text at its side } — the balance factor of an AVL tree
 * frame.colors  { node: 'red' | 'black' }
 *
 * A node stands at the place of its value among all the values, left to right, and as deep as it is in the tree:
 * a rotation moves nodes up and down only, and no two edges ever cross. */

(function() {
    'use strict';

    var NARROW = 600;    /* a host that is not as wide gets the narrow picture */
    var LEVEL = 85;      /* from a level of the tree down to the next one */
    var TOP = 45;        /* from the edge of the picture to the middle of the root */

    /* ===== The Tree ===== */
    var T = AV.binaryTree = {
        empty: function() {
            return { root: null, left: {}, right: {}, parent: {} };
        },

        /* Hangs the child under the parent on that side; with no child the place becomes empty */
        link: function(tree, parent, side, child) {
            if (child === undefined) {
                delete tree[side][parent];
                return;
            }
            tree[side][parent] = child;
            tree.parent[child] = parent;
        },

        /* The value takes the place under the parent; with no parent it is the root */
        attach: function(tree, value, parent, side) {
            if (parent === undefined) tree.root = value;
            else T.link(tree, parent, side, value);
        },

        /* Puts the value into its place; returns the turns on the way there from the root: [{ node, side }, ...] */
        insert: function(tree, value) {
            var turns = [];
            var node = tree.root;
            while (node !== null && node !== undefined) {
                var side = value < node ? 'left' : 'right';
                turns.push({ node: node, side: side });
                node = tree[side][node];
            }
            var last = turns[turns.length - 1] || {};
            T.attach(tree, value, last.node, last.side);
            return turns;
        },

        /* The node goes down to the side, its child of the other side comes up into its place.
           Returns { up: that child, moved: the grandchild that changes its parent, if there is one } */
        rotate: function(tree, node, side) {
            var other = side === 'left' ? 'right' : 'left';
            var up = tree[other][node];
            var moved = tree[side][up];
            var parent = tree.parent[node];
            if (parent === undefined) {
                tree.root = up;
                delete tree.parent[up];
            } else {
                T.link(tree, parent, tree.left[parent] === node ? 'left' : 'right', up);
            }
            T.link(tree, node, other, moved);
            T.link(tree, up, side, node);
            return { up: up, moved: moved };
        },

        /* How many levels the subtree of the node has; an empty place has none */
        height: function(tree, node) {
            if (node === null || node === undefined) return 0;
            return 1 + Math.max(T.height(tree, tree.left[node]), T.height(tree, tree.right[node]));
        },

        /* visit(node, depth, parent) for every node, a parent before its children */
        walk: function(tree, visit) {
            (function down(node, depth, parent) {
                if (node === null || node === undefined) return;
                visit(node, depth, parent);
                down(tree.left[node], depth + 1, node);
                down(tree.right[node], depth + 1, node);
            })(tree.root, 0);
        },

        /* The steps of the way down: a comparison and a turn at every node */
        descend: function(value, turns) {
            var steps = [{ type: 'INSERT_START', value: value }];
            turns.forEach(function(turn, i) {
                var next = turns[i + 1];
                steps.push(
                    { type: 'TREE_COMPARE', value: value, node: turn.node },
                    { type: 'TREE_GO', value: value, from: turn.node, side: turn.side, to: next && next.node }
                );
            });
            return steps;
        },

        /* The nodes that the last value has passed are ordinary nodes again */
        forgetWay: function(frame) {
            Object.keys(frame.nodes).forEach(function(id) {
                if (frame.nodes[id] === 'visited') frame.nodes[id] = 'inserted';
            });
        },

        /* The end of the last insertion */
        finish: function(frame) {
            T.forgetWay(frame);
            frame.inserting = null;
        },

        /* The log line of the step that puts a value into its place */
        sayPlace: function(step) {
            if (step.parent === undefined) return ['av.log.tree_place_root', 'The tree is empty: {value} becomes the root'];
            return step.side === 'left'
                ? ['av.log.tree_place_left', 'Place {value} as the left child of {parent}']
                : ['av.log.tree_place_right', 'Place {value} as the right child of {parent}'];
        }
    };

    /* ===== Input ===== */
    AV.treeData = function(values) {
        return { values: values, list: values.join(' ') };
    };

    /* Ten numbers of two digits; what was typed into the field stays */
    AV.randomTreeData = function(old) {
        return old && old.typed ? old : AV.treeData(AV.shuffle(AV.range(10, 99)).slice(0, 10));
    };

    /* "34 12 56": up to ten different numbers from 1 to 99 */
    AV.parts.treeValues = AV.parts.input(
        [{ name: 'list', key: 'av.tree.values', text: 'Values:', type: 'text', max: 40 }],
        function(typed) {
            var values = (typed.list.match(/\d+/g) || []).map(Number).filter(function(value, i, all) {
                return value >= 1 && value <= 99 && all.indexOf(value) === i;
            }).slice(0, 10);
            return values.length ? Object.assign(AV.treeData(values), { typed: true }) : null;
        }
    );

    AV.treeFrame = function() {
        return { tree: T.empty(), nodes: {}, badges: {}, colors: {}, inserting: null };
    };

    /* ===== Steps ===== */
    AV.defineSteps({
        INSERT_START: {
            label: 'INSERT', pace: 0.5,
            say: ['av.log.insert_start', 'Insert value {value}'],
            apply: function(frame, step) {
                T.forgetWay(frame);
                frame.inserting = step.value;
            }
        },

        TREE_COMPARE: {
            label: 'COMPARE', stat: 'comparisons',
            say: ['av.log.tree_compare', 'Compare {value} with node {node}'],
            apply: function(frame, step) {
                frame.nodes[step.node] = 'visiting';
            }
        },

        /* to is the child on that side, if there is one */
        TREE_GO: {
            label: 'TRAVERSE', pace: 0.4,
            say: function(step) {
                if (step.side === 'left') {
                    return step.to
                        ? ['av.log.tree_left', '{value} < {from}: go left to {to}']
                        : ['av.log.tree_left_free', '{value} < {from}: the place on the left is free'];
                }
                return step.to
                    ? ['av.log.tree_right', '{value} > {from}: go right to {to}']
                    : ['av.log.tree_right_free', '{value} > {from}: the place on the right is free'];
            },
            apply: function(frame, step) {
                frame.nodes[step.from] = 'visited';
                if (step.to) frame.now.edges = AV.mark([AV.edgeKey(step.from, step.to)], 'active');
            }
        },

        /* The value becomes a node of the tree that moves. color, badge: what the new node wears */
        TREE_ATTACH: {
            label: 'INSERT', stat: 'nodes_inserted', pace: 0.8,
            say: T.sayPlace,
            apply: function(frame, step) {
                T.attach(frame.tree, step.value, step.parent, step.side);
                frame.nodes[step.value] = 'inserted';
                if (step.color) frame.colors[step.value] = step.color;
                if (step.badge !== undefined) frame.badges[step.value] = step.badge;
                if (step.parent !== undefined) frame.now.edges = AV.mark([AV.edgeKey(step.parent, step.value)], 'active');
            }
        },

        /* node goes down to the side, up is its child that comes up, moved is the grandchild that changes
           its parent; badges: the new texts at the nodes */
        TREE_ROTATE: {
            label: 'ROTATE', stat: 'rotations',
            say: function(step) {
                if (step.side === 'left') {
                    return step.moved === undefined
                        ? ['av.log.rotate_left', 'Rotate left at {node}: {up} comes up, {node} becomes its left child']
                        : ['av.log.rotate_left_moved', 'Rotate left at {node}: {up} comes up, {node} becomes its left child and takes {moved} as its right child'];
                }
                return step.moved === undefined
                    ? ['av.log.rotate_right', 'Rotate right at {node}: {up} comes up, {node} becomes its right child']
                    : ['av.log.rotate_right_moved', 'Rotate right at {node}: {up} comes up, {node} becomes its right child and takes {moved} as its left child'];
            },
            apply: function(frame, step) {
                T.rotate(frame.tree, step.node, step.side);
                Object.assign(frame.badges, step.badges);
                frame.now.nodes = AV.mark([step.node, step.up], 'visiting');
            }
        },

        TREE_BUILT: {
            label: 'COMPLETE', pace: 0.3,
            say: ['av.log.tree_built', 'All the values are in the tree: {count} nodes in {levels} levels'],
            apply: T.finish
        }
    });

    /* ===== Parts of the Picture ===== */

    /* The values in the order they come: the ones in the tree are dim, the one on its way is bright */
    AV.parts.arrivals = function(host, data) {
        var cells = data.values.map(function(value, i) {
            return AV.el('div', null, [
                AV.el('span', { 'class': 'av-cell-index' }, String(i + 1)),
                AV.el('span', { 'class': 'av-cell-value' }, String(value))
            ]);
        });
        host.append(AV.el('div', { 'class': 'av-panel' }, [
            AV.el('div', { 'class': 'av-panel-label' }, AV.tr('av.tree.order', null, 'Insertion order')),
            AV.el('div', { 'class': 'av-cells' }, cells)
        ]));

        return function(frame) {
            data.values.forEach(function(value, i) {
                var state = frame.inserting === value ? 'comparing' : frame.nodes[value] ? 'used' : '';
                cells[i].className = 'av-cell' + (state ? ' av-cell-' + state : '');
            });
        };
    };

    /* How many levels the tree has at its highest. The run is played here without the screen:
       the picture has room for all of them from the start and does not jump */
    function levelsOf(data, mode) {
        var frame = AV.firstFrame(mode, data);
        var most = 1;
        mode.steps(data).forEach(function(step) {
            AV.applyStep(frame, step, data);
            most = Math.max(most, T.height(frame.tree, frame.tree.root));
        });
        return most;
    }

    AV.parts.tree = function(host, data, mode) {
        var svg = AV.svg('svg', { 'class': 'av-graph-svg av-tree-svg' });
        var lines = AV.svg('g'), circles = AV.svg('g');
        var still = window.matchMedia('(prefers-reduced-motion: reduce)');
        var levels = levelsOf(data, mode);
        var rank = {};       /* a value → its place among all the values, from 0 */
        var shown = {};      /* a value → what is drawn of its node, and where the node is now */
        var look, isNarrow, frame, timer;

        data.values.slice().sort(function(a, b) { return a - b; }).forEach(function(value, i) { rank[value] = i; });
        svg.append(lines, circles);
        host.append(svg);

        function make(id) {
            var badgeText = AV.svg('text', { y: 3.5 });
            var badge = AV.svg('g', { 'class': 'av-tree-badge' }, [AV.svg('circle', { r: 10 }), badgeText]);
            var group = AV.svg('g', null, [
                AV.svg('circle', { 'class': 'av-node-body', r: look.radius }),
                AV.svg('text', { 'class': 'av-node-text', y: 5.5 }, String(id)),
                badge
            ]);
            var line = AV.svg('line');
            circles.append(group);
            lines.append(line);
            return { group: group, badge: badge, badgeText: badgeText, line: line };
        }

        function paint(node, id) {
            var state = (frame.now.nodes || {})[id] || frame.nodes[id];
            var color = frame.colors[id];
            var text = frame.badges[id];
            var way = node.parent === undefined ? null : (frame.now.edges || {})[AV.edgeKey(node.parent, id)];
            /* The badge stands beside the top of the node, on the side with no parent */
            var side = node.parent !== undefined && rank[node.parent] > rank[id] ? -1 : 1;

            node.group.setAttribute('class', 'av-node av-node-' + state + (color ? ' av-node-' + color : ''));
            node.badge.style.display = text === undefined ? 'none' : '';
            node.badge.setAttribute('transform', 'translate(' + side * 0.8 * look.radius + ',' + -0.8 * look.radius + ')');
            node.badgeText.textContent = text === undefined ? '' : text;
            node.line.setAttribute('class', 'av-edge av-edge-' + (way || 'inserted'));
            node.line.style.display = node.parent === undefined ? 'none' : '';
        }

        /* Puts every node part of the way from where it is to its place: 0 — where it is, 1 — in its place */
        function put(nodes, from, part) {
            nodes.forEach(function(node, i) {
                node.x = from[i].x + (node.to.x - from[i].x) * part;
                node.y = from[i].y + (node.to.y - from[i].y) * part;
                node.group.setAttribute('transform', 'translate(' + node.x + ',' + node.y + ')');
            });
            nodes.forEach(function(node) {
                var parent = shown[node.parent];
                if (!parent) return;
                node.line.setAttribute('x1', parent.x);
                node.line.setAttribute('y1', parent.y);
                node.line.setAttribute('x2', node.x);
                node.line.setAttribute('y2', node.y);
            });
        }

        /* The nodes go to their places; an edge follows the two nodes it connects */
        function settle(animated) {
            var nodes = Object.keys(shown).map(function(id) { return shown[id]; });
            var from = nodes.map(function(node) { return { x: node.x, y: node.y }; });
            var moves = nodes.some(function(node) { return node.x !== node.to.x || node.y !== node.to.y; });
            var duration = Math.min(400, AV.player.beat * 0.6);
            var start;

            function tick(time) {
                if (start === undefined) start = time;
                var part = Math.min(1, (time - start) / duration);
                put(nodes, from, part < 0.5 ? 2 * part * part : 1 - 2 * (1 - part) * (1 - part));
                if (part < 1) timer = requestAnimationFrame(tick);
            }

            cancelAnimationFrame(timer);
            if (animated && moves && !still.matches) timer = requestAnimationFrame(tick);
            else put(nodes, from, 1);
        }

        function draw(next, step) {
            var places = {};
            frame = next;
            T.walk(frame.tree, function(id, depth, parent) {
                places[id] = { x: look.margin + rank[id] * look.step, y: TOP + depth * LEVEL, parent: parent };
            });

            /* A step back takes nodes out of the tree */
            Object.keys(shown).forEach(function(id) {
                if (places[id]) return;
                shown[id].group.remove();
                shown[id].line.remove();
                delete shown[id];
            });
            Object.keys(places).forEach(function(id) {
                var node = shown[id] = shown[id] || Object.assign(make(id), { x: places[id].x, y: places[id].y });
                node.to = places[id];
                node.parent = places[id].parent;
                paint(node, id);
            });
            settle(Boolean(step));
        }

        /* The picture is the one for the width the host has now: on a narrow screen the nodes are smaller
           and stand closer. When the host becomes narrow or wide, everything is drawn again */
        function fit() {
            var narrowNow = host.clientWidth < NARROW;
            if (narrowNow === isNarrow) return;
            isNarrow = narrowNow;
            look = isNarrow ? { step: 40, radius: 22, margin: 34 } : { step: 80, radius: 26, margin: 60 };

            var height = 2 * TOP + (levels - 1) * LEVEL;
            svg.setAttribute('viewBox', [0, 0, 2 * look.margin + (data.values.length - 1) * look.step, height].join(' '));
            svg.style.maxHeight = height + 'px';    /* a wide screen does not make the nodes larger */
            lines.replaceChildren();
            circles.replaceChildren();
            shown = {};
            if (frame) draw(frame);
        }

        fit();

        /* The picture follows its own size, as a graph does. A picture that has left the page retires */
        var watch = new ResizeObserver(function() {
            requestAnimationFrame(function() {
                if (svg.isConnected) fit();
                else watch.disconnect();
            });
        });
        watch.observe(svg);

        return draw;
    };
})();
