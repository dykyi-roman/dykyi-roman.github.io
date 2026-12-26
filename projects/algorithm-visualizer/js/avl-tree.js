/* ===== AVL Tree: a search tree that rotates as soon as one side gets two levels higher ===== */

AV['avl-tree'] = { name: 'AVL Tree' };

AV['avl-tree'].modes = [
    { id: 'insert', label: 'Insert', desc: 'AVL Insert: a value goes down to its place as in any binary search tree, then the way back up checks every node on it. Where one subtree has become two levels higher than the other, a single or a double rotation restores the balance, so the height always stays O(log n).' }
];

AV['avl-tree'].depRules = [
    { name: 'Time', role: 'O(log n) — insert, search and delete, in the worst case too', type: 'good' },
    { name: 'Space', role: 'O(n) — a node per value, with its height or balance factor', type: 'info' },
    { name: 'Height', role: 'At most about 1.44 · log₂ n', type: 'good' },
    { name: 'Rotations per Insert', role: 'At most 2 — one single or one double rotation', type: 'good' },
    { name: 'Self-Balancing', role: 'Yes — after every insertion and deletion', type: 'good' },
    { name: 'Sorted Output', role: 'Yes — in-order traversal gives sorted sequence', type: 'good' }
];

AV['avl-tree'].details = {
    insert: {
        principles: [
            'Insert the value as in an ordinary binary search tree',
            'Go back up the same way and compute the balance factor of every node: the height of the left subtree minus the height of the right one',
            'A factor of 0 means that the height of the node has not changed: nothing above it can be out of balance, stop',
            'A factor of ±1 is allowed, but the node has become higher: check its parent',
            'A factor of ±2 breaks the rule: a single or a double rotation repairs the node and the whole tree with it'
        ],
        concepts: [
            { term: 'AVL Property', definition: 'For every node, the heights of the two subtrees differ by at most one. Named after Adelson-Velsky and Landis, who published the first self-balancing tree in 1962.' },
            { term: 'Balance Factor', definition: 'The height of the left subtree minus the height of the right one. It is shown beside each node: +1 if the left side is higher, −1 if the right side is.' },
            { term: 'Rotation', definition: 'Turns a node and its child round: the child comes up, the node goes down, and one subtree changes its parent. The order of the values stays the same, only the heights change.' },
            { term: 'Single Rotation (LL, RR)', definition: 'The new value is on the outer side: in the left subtree of the left child or in the right subtree of the right child. One rotation is enough.' },
            { term: 'Double Rotation (LR, RL)', definition: 'The new value is on the inner side. The first rotation, at the child, moves it to the outer side; the second one, at the node, restores the balance.' }
        ],
        tradeoffs: {
            pros: [
                'Guaranteed O(log n) for insert, search and delete',
                'Balanced more strictly than a Red-Black Tree, so searches are faster',
                'Sorted input is no problem: the tree never degenerates into a list',
                'In-order traversal gives sorted output without extra work'
            ],
            cons: [
                'More rotations than in a Red-Black Tree when the data changes often',
                'A deletion can need a rotation on every level up to the root',
                'Every node has to store its height or balance factor',
                'Harder to write than an ordinary binary search tree'
            ],
            whenToUse: 'Use an AVL Tree when searches are far more frequent than insertions and deletions, in dictionaries and in-memory indexes for example. When the data changes often, a Red-Black Tree is usually the better choice.'
        }
    }
};

(function() {
    'use strict';

    var T = AV.binaryTree;

    /* +1, 0, −1 */
    function signed(number) {
        return (number > 0 ? '+' : '') + AV.number(number);
    }

    function opposite(side) {
        return side === 'left' ? 'right' : 'left';
    }

    /* ===== Steps ===== */
    AV.defineSteps({
        /* left and right: the heights of the subtrees, factor: their difference with its sign.
           what follows from it: broken — a rotation, stop — nothing above has changed, root and up — go on */
        AVL_BALANCE: {
            label: 'BALANCE', pace: 0.7,
            say: function(step) {
                return {
                    broken: ['av.log.avl_broken', 'Balance of {node}: {left} − {right} = {factor}. Out of balance, the case is {turns}'],
                    stop: ['av.log.avl_stop', 'Balance of {node}: {left} − {right} = {factor}. Its height has not changed, there is nothing to check above'],
                    root: ['av.log.avl_root', 'Balance of {node}: {left} − {right} = {factor}. This is the root, the whole tree is balanced'],
                    up: ['av.log.avl_up', 'Balance of {node}: {left} − {right} = {factor}. It is allowed, but the node has become higher: check its parent']
                }[step.result];
            },
            apply: function(frame, step) {
                frame.badges[step.node] = step.factor;
                frame.now.nodes = AV.mark([step.node], step.result === 'broken' ? 'broken' : 'computing');
            }
        }
    });

    AV['avl-tree'].insert = {
        view: [AV.parts.treeValues, AV.parts.arrivals, AV.parts.tree],
        stats: ['comparisons', 'nodes_inserted', 'rotations'],
        legend: [
            { swatch: 'node-inserted', key: 'inserted', text: 'Inserted' },
            { swatch: 'node-visiting', key: 'comparing', text: 'Comparing' },
            { swatch: 'node-visited', key: 'visited', text: 'Visited' },
            { swatch: 'node-computing', key: 'balance_check', text: 'Checking the Balance' },
            { swatch: 'node-broken', key: 'out_of_balance', text: 'Out of Balance' },
            { swatch: 'balance', key: 'balance_factor', text: 'Balance Factor' },
            { swatch: 'edge-active', key: 'edge_exploring', text: 'Edge Exploring' }
        ],

        data: AV.randomTreeData,
        frame: AV.treeFrame,

        steps: function(data) {
            var tree = T.empty();
            var steps = [];

            /* Only the two nodes that change places get new balance factors */
            function rotate(node, side) {
                var turn = T.rotate(tree, node, side);
                var badges = {};
                [node, turn.up].forEach(function(id) {
                    badges[id] = signed(T.height(tree, tree.left[id]) - T.height(tree, tree.right[id]));
                });
                steps.push({ type: 'TREE_ROTATE', node: node, side: side, up: turn.up, moved: turn.moved, badges: badges });
            }

            /* Looks at a node on the way back up; returns whether the way ends here */
            function check(value, turn) {
                var node = turn.node, child = tree[turn.side][node];
                var left = T.height(tree, tree.left[node]), right = T.height(tree, tree.right[node]);
                var factor = left - right;
                var isBroken = Math.abs(factor) > 1;
                var next = value < child ? 'left' : 'right';    /* where the value went from the child */
                steps.push({
                    type: 'AVL_BALANCE', node: node, left: left, right: right, factor: signed(factor),
                    turns: isBroken ? (turn.side[0] + next[0]).toUpperCase() : null,
                    result: isBroken ? 'broken' : factor === 0 ? 'stop' : node === tree.root ? 'root' : 'up'
                });
                if (isBroken) {
                    if (next !== turn.side) rotate(child, turn.side);
                    rotate(node, opposite(turn.side));
                }
                return isBroken || factor === 0;
            }

            data.values.forEach(function(value) {
                var turns = T.insert(tree, value);
                var last = turns[turns.length - 1] || {};
                steps.push.apply(steps, T.descend(value, turns));
                steps.push({ type: 'TREE_ATTACH', value: value, parent: last.node, side: last.side, badge: '0' });
                turns.slice().reverse().some(function(turn) { return check(value, turn); });
            });

            steps.push({ type: 'TREE_BUILT', count: data.values.length, levels: T.height(tree, tree.root) }, { type: 'DONE' });
            return steps;
        }
    };
})();
