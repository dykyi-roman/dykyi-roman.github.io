/* ===== Red-Black Tree: a search tree that keeps its balance by the colors of its nodes ===== */

AV['red-black-tree'] = { name: 'Red-Black Tree' };

AV['red-black-tree'].modes = [
    { id: 'insert', label: 'Insert', desc: 'Red-Black Insert: a new value goes down to its place as in any binary search tree and becomes a red node. If its parent is red too, recoloring and at most two rotations restore the rules, and the rules keep the longest way down at most twice as long as the shortest one.' }
];

AV['red-black-tree'].depRules = [
    { name: 'Time', role: 'O(log n) — insert, search and delete, in the worst case too', type: 'good' },
    { name: 'Space', role: 'O(n) — a node per value and one bit for its color', type: 'info' },
    { name: 'Height', role: 'At most 2 · log₂(n + 1)', type: 'good' },
    { name: 'Rotations per Insert', role: 'At most 2; only the recoloring can go up to the root', type: 'good' },
    { name: 'Self-Balancing', role: 'Yes — less strictly than an AVL Tree', type: 'good' },
    { name: 'Used in', role: 'TreeMap in Java, std::map in most C++ libraries, the Linux kernel', type: 'info' }
];

AV['red-black-tree'].details = {
    insert: {
        principles: [
            'Insert the value as in an ordinary binary search tree and color the new node red',
            'If its parent is black, all the rules hold and the insertion is over',
            'If the parent and the uncle are both red, recolor them black and the grandparent red, then check the grandparent in the same way',
            'If the uncle is black or missing, rotate: once if the new node is on the outer side, twice if it is on the inner side',
            'At the end the root is always black'
        ],
        concepts: [
            { term: 'The Rules', definition: 'The root is black. A red node has no red children. Every way from a node down to an empty place passes the same number of black nodes. An empty place counts as black.' },
            { term: 'Black Height', definition: 'The number of black nodes on the way down from a node. It is the same for every way, so a way of alternating red and black nodes is at most twice as long as an all-black one.' },
            { term: 'Uncle', definition: 'The other child of the grandparent. Its color decides how to repair two reds in a row: a red uncle needs only recoloring, a black or missing one needs a rotation.' },
            { term: 'Why a New Node Is Red', definition: 'A red node does not change the number of black nodes on any way. All it can cause is two reds in a row, and that is easier to repair: by recoloring and a rotation or two.' },
            { term: 'Rotation', definition: 'Turns a node and its child round: the child comes up, the node goes down, and one subtree changes its parent. The order of the values stays the same, only the heights change.' }
        ],
        tradeoffs: {
            pros: [
                'Guaranteed O(log n) for insert, search and delete',
                'Few rotations: at most 2 per insertion and 3 per deletion',
                'Faster than an AVL Tree when the data changes often',
                'One extra bit per node is enough',
                'The standard choice for ordered maps and sets in many libraries'
            ],
            cons: [
                'Can be higher than an AVL Tree, so searches are a little slower',
                'Many cases to handle, deletion is especially tricky',
                'Slower than a hash table when the order of the keys does not matter',
                'On disk a B-tree is better: its nodes hold many keys each'
            ],
            whenToUse: 'Use a Red-Black Tree for ordered maps and sets with frequent insertions and deletions — most standard libraries do exactly that. When searches dominate, an AVL Tree is a little faster; when the order does not matter, take a hash table.'
        }
    }
};

(function() {
    'use strict';

    var T = AV.binaryTree;

    /* ===== Steps ===== */
    AV.defineSteps({
        /* node is red. result: ok — its parent is black; otherwise the color of the uncle, none — there is no uncle */
        RB_CHECK: {
            label: 'CHECK', pace: 0.8,
            say: function(step) {
                return {
                    ok: ['av.log.rb_ok', '{node} is red and its parent {parent} is black: all the rules hold'],
                    red: ['av.log.rb_uncle_red', '{node} and its parent {parent} are both red. The uncle {uncle} is red too: recoloring is enough'],
                    black: ['av.log.rb_uncle_black', '{node} and its parent {parent} are both red. The uncle {uncle} is black: a rotation is needed'],
                    none: ['av.log.rb_uncle_none', '{node} and its parent {parent} are both red. There is no uncle, and an empty place counts as black: a rotation is needed']
                }[step.result];
            },
            apply: function(frame, step) {
                frame.now.nodes = AV.mark([step.node, step.parent], step.result === 'ok' ? 'visiting' : 'broken');
                if (step.uncle !== undefined) frame.now.nodes[step.uncle] = 'visiting';
            }
        },

        /* black and red: the nodes that get this color */
        RB_RECOLOR: {
            label: 'RECOLOR',
            say: function(step) {
                return step.root
                    ? ['av.log.rb_root', 'The root is always black: recolor {black}']
                    : ['av.log.rb_recolor', 'Recolor {black} to black and {red} to red'];
            },
            apply: function(frame, step) {
                Object.assign(frame.colors, AV.mark(step.black, 'black'), AV.mark(step.red, 'red'));
                frame.now.nodes = AV.mark(step.black.concat(step.red), 'visiting');
                frame.stats.recolorings += step.black.length + step.red.length;
            }
        }
    });

    AV['red-black-tree'].insert = {
        view: [AV.parts.treeValues, AV.parts.arrivals, AV.parts.tree],
        stats: ['comparisons', 'nodes_inserted', 'rotations', 'recolorings'],
        legend: [
            { swatch: 'node-red', key: 'rb_red', text: 'Red Node' },
            { swatch: 'node-black', key: 'rb_black', text: 'Black Node' },
            { swatch: 'node-ring-visiting', key: 'comparing', text: 'Comparing' },
            { swatch: 'node-ring-visited', key: 'visited', text: 'Visited' },
            { swatch: 'node-ring-broken', key: 'rb_conflict', text: 'Two Reds in a Row' },
            { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' }
        ],

        data: AV.randomTreeData,
        frame: AV.treeFrame,

        steps: function(data) {
            var tree = T.empty();
            var colors = {};
            var steps = [];

            function rotate(node, side) {
                var turn = T.rotate(tree, node, side);
                steps.push({ type: 'TREE_ROTATE', node: node, side: side, up: turn.up, moved: turn.moved });
            }

            function recolor(black, red, isRoot) {
                Object.assign(colors, AV.mark(black, 'black'), AV.mark(red, 'red'));
                steps.push({ type: 'RB_RECOLOR', black: black, red: red, root: isRoot });
            }

            /* node has just become red: goes up as long as the parent of a red node is red */
            function repair(node) {
                var parent = tree.parent[node];
                if (parent === undefined) {
                    recolor([node], [], true);
                    return;
                }
                if (colors[parent] === 'black') {
                    steps.push({ type: 'RB_CHECK', node: node, parent: parent, result: 'ok' });
                    return;
                }

                /* A red parent is not the root, so there is a grandparent */
                var grand = tree.parent[parent];
                var side = tree.left[grand] === parent ? 'left' : 'right';
                var other = side === 'left' ? 'right' : 'left';
                var uncle = tree[other][grand];
                steps.push({
                    type: 'RB_CHECK', node: node, parent: parent, uncle: uncle,
                    result: uncle === undefined ? 'none' : colors[uncle]
                });
                if (colors[uncle] === 'red') {
                    recolor([parent, uncle], [grand]);
                    repair(grand);
                    return;
                }
                /* A node on the inner side first changes places with its parent */
                if (tree[side][parent] !== node) {
                    rotate(parent, side);
                    parent = node;
                }
                recolor([parent], [grand]);
                rotate(grand, other);
            }

            data.values.forEach(function(value) {
                var turns = T.insert(tree, value);
                var last = turns[turns.length - 1] || {};
                steps.push.apply(steps, T.descend(value, turns));
                steps.push({ type: 'TREE_ATTACH', value: value, parent: last.node, side: last.side, color: 'red' });
                colors[value] = 'red';
                repair(value);
            });

            steps.push({ type: 'TREE_BUILT', count: data.values.length, levels: T.height(tree, tree.root) }, { type: 'DONE' });
            return steps;
        }
    };
})();
