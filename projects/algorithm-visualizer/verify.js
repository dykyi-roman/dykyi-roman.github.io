/*
 * Checks the algorithms without a browser:  node verify.js [seed]
 *
 * Runs     every mode is played by the real engine on random inputs, and what it ends with is compared with a plain
 *          solution of the same problem written here. The log lines must have no holes, the counters must be numbers,
 *          and a frame reached by going back must be the same as the frame seen on the way forward.
 * Texts    the English texts of the code must be in i18n/en.json word for word, the other languages must have the same
 *          keys in the same shape, and no key may be left without a use.
 * Styles   every log label, legend swatch and algorithm must have its colour, every script must be on the page.
 *
 * The inputs differ from run to run; the seed in the first line repeats them.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const LANGS = ['en', 'ru', 'fr', 'de', 'es'];
const RUNS = 300;

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const page = read('index.html');
const css = read('css/style.css');
const scripts = Array.from(page.matchAll(/src="js\/([^"]+)"/g), match => match[1]);

/* ===== The Code, without the DOM ===== */
let seed = Number(process.argv[2]) || 1 + Date.now() % 1e6;
console.log('Seed ' + seed);
function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
}

const context = vm.createContext({ I18N: { t: (key, params, english) => english } });
context.window = context;
vm.runInContext('Math', context).random = random;
scripts.filter(file => file !== 'player.js' && file !== 'app.js').forEach(file => {
    vm.runInContext(read('js/' + file), context, { filename: file });
});
const AV = context.AV;
const algorithms = Object.keys(AV).filter(id => AV[id] && AV[id].modes);

/* ===== Report ===== */
let problems = 0;

function report(title, found) {
    console.log((found.length ? '  ✗ ' : '  ✓ ') + title + (found.length ? ': ' + found.length : ''));
    found.slice(0, 15).forEach(line => console.log('      ' + line));
    if (found.length > 15) console.log('      … and ' + (found.length - 15) + ' more');
    problems += found.length;
}

/* ===== What the Runs Must End with =====
 * check(ok, message) and equal(value, expected, message) belong to the run that is looked at */

function sorting({ data, frame, check, equal }) {
    const sorted = data.arr.slice().sort((a, b) => a - b);
    equal(frame.arr, sorted, 'the array is not sorted');
    check(sorted.every((value, i) => frame.state[i] === 'sorted'), 'a column is not marked as sorted');
}

function searching({ data, steps, frame, check, equal }) {
    const index = data.arr.indexOf(data.target);
    const found = steps.find(step => step.type === 'FOUND');
    const dropped = Object.keys(frame.state).filter(i => frame.state[i] === 'examined').map(Number);
    equal(found ? found.index : -1, index, 'the answer');
    equal(frame.stats.eliminated, dropped.length, 'the counter of eliminated elements');
    check(!dropped.includes(index), 'the target itself is eliminated');
    if (index === -1) equal(dropped.length, data.arr.length, 'some elements are neither the target nor eliminated');
}

/* The shortest distances between all the nodes; weight(edge). In a directed graph an edge goes one way only,
   and a node of a negative cycle is nearer than 0 to itself */
function distances(data, weight) {
    const D = {};
    data.nodes.forEach(a => {
        D[a.id] = {};
        data.nodes.forEach(b => { D[a.id][b.id] = a === b ? 0 : Infinity; });
    });
    data.edges.forEach(edge => {
        D[edge.from][edge.to] = weight(edge);
        if (!data.directed) D[edge.to][edge.from] = weight(edge);
    });
    data.nodes.forEach(k => data.nodes.forEach(a => data.nodes.forEach(b => {
        D[a.id][b.id] = Math.min(D[a.id][b.id], D[a.id][k.id] + D[k.id][b.id]);
    })));
    return D;
}

const isConnected = (nodes, edges) => {
    return Object.values(distances({ nodes: nodes, edges: edges }, () => 1)[nodes[0].id]).every(hops => hops < Infinity);
};

/* Against a tree that is made the other way round: the heaviest edge that the graph can do without is thrown away */
function spanning({ data, frame, check, equal }) {
    const weigh = edges => edges.reduce((sum, edge) => sum + edge.weight, 0);
    const tree = data.edges.filter(edge => frame.edges[AV.edgeKey(edge.from, edge.to)] === 'tree');
    let lightest = data.edges.slice().sort((a, b) => b.weight - a.weight);
    lightest.slice().forEach(edge => {
        const rest = lightest.filter(other => other !== edge);
        if (isConnected(data.nodes, rest)) lightest = rest;
    });
    equal(tree.length, data.nodes.length - 1, 'the number of edges in the tree');
    check(isConnected(data.nodes, tree), 'the tree does not reach every node');
    equal(weigh(tree), weigh(lightest), 'the weight of the tree');
    equal([frame.stats.tree_edges, frame.stats.tree_weight], [tree.length, weigh(tree)], 'the counters of the tree');
}

/* A tree of frame.tree as [node, left subtree, right subtree], and its values from left to right */
const nested = (tree, node = tree.root) => node ? [node, nested(tree, tree.left[node] || 0), nested(tree, tree.right[node] || 0)] : null;
const inOrder = tree => tree ? inOrder(tree[1]).concat(tree[0], inOrder(tree[2])) : [];
const height = tree => tree ? 1 + Math.max(height(tree[1]), height(tree[2])) : 0;

const ascending = list => list.every((value, i) => !i || value >= list[i - 1]);
const visited = steps => steps.filter(step => step.type === 'VISIT').map(step => step.node);

const answers = {
    'bubble-sort': sorting, 'selection-sort': sorting, 'insertion-sort': sorting, 'merge-sort': sorting,
    'quick-sort': sorting, 'heap-sort': sorting, 'counting-sort': sorting, 'radix-sort': sorting,
    'linear-search': searching, 'binary-search': searching, 'jump-search': searching, 'interpolation-search': searching,

    'bfs': ({ data, steps, frame, check, equal }) => {
        const hops = distances(data, () => 1)[data.start];
        const order = visited(steps);
        equal(order.slice().sort(), Object.keys(hops).filter(id => hops[id] < Infinity).sort(), 'the visited nodes');
        check(ascending(order.map(id => hops[id])), 'a farther node is visited before a nearer one: ' + order);
        check(steps.every(step => step.type !== 'VISIT' || step.level === hops[step.node]), 'a wrong level');
        equal(frame.stats.edges_explored, data.edges.length, 'every edge is explored once');
    },

    'dfs': ({ data, steps, frame, check, equal }) => {
        const order = visited(steps);
        const path = [];
        const seen = [];
        const fresh = id => AV.neighbors(data, id).map(next => next.node).filter(next => !seen.includes(next));
        order.forEach(id => {
            /* Back to the last node that still has somewhere to go */
            while (path.length && !fresh(path[path.length - 1]).length) path.pop();
            check(!path.length || fresh(path[path.length - 1]).includes(id), 'not depth first: ' + order);
            path.push(id);
            seen.push(id);
        });
        equal(order.slice().sort(), data.nodes.map(node => node.id).sort(), 'the visited nodes');
        equal(frame.stats.edges_explored, data.edges.length, 'every edge is explored once');
    },

    'dijkstra': ({ data, steps, frame, check, equal }) => {
        const D = distances(data, edge => edge.weight)[data.start];
        data.nodes.forEach(node => equal(frame.labels[node.id], D[node.id], 'the distance of ' + node.id));
        check(ascending(visited(steps).map(id => D[id])), 'a farther node is finalized before a nearer one');
    },

    'a-star': ({ data, steps, equal }) => {
        const found = steps.find(step => step.type === 'PATH');
        const cost = found.nodes.slice(1).reduce((sum, id, i) => {
            return sum + AV.neighbors(data, id).find(next => next.node === found.nodes[i]).weight;
        }, 0);
        equal([found.nodes[0], found.nodes[found.nodes.length - 1]], [data.start, data.goal], 'the ends of the path');
        equal([found.cost, cost], Array(2).fill(distances(data, edge => edge.weight)[data.start][data.goal]), 'the cost of the path');
    },

    'bellman-ford': ({ data, steps, frame, check, equal }) => {
        const D = distances(data, edge => edge.weight);
        const cycle = steps.find(step => step.type === 'BF_CYCLE');
        equal(Boolean(cycle), Object.keys(D).some(id => D[data.start][id] < Infinity && D[id][id] < 0), 'is there a negative cycle');
        if (!cycle) {
            data.nodes.forEach(({ id }) => equal(frame.labels[id], AV.number(D[data.start][id]), 'the distance of ' + id));
            return;
        }
        const weights = cycle.nodes.slice(1).map((id, i) => {
            return (data.edges.find(edge => edge.from === cycle.nodes[i] && edge.to === id) || {}).weight;
        });
        equal(cycle.nodes[0], cycle.nodes[cycle.nodes.length - 1], 'the ends of the cycle');
        equal(weights.reduce((sum, weight) => sum + weight), cycle.weight, 'the weight of the cycle');
        check(cycle.weight < 0, 'the cycle is not negative');
    },

    'kruskal': spanning,

    'prim': run => {
        spanning(run);
        /* Every edge of the tree leads from what is in the tree already to a new node */
        const tree = [run.data.start];
        run.steps.filter(step => step.type === 'MST_ADD').forEach(step => {
            run.check(tree.includes(step.from) && !tree.includes(step.to), 'the tree does not grow by ' + step.from + '-' + step.to);
            tree.push(step.to);
        });
    },

    'bst-operations': ({ data, steps, frame, equal }) => {
        const tree = {};
        const depth = {};
        steps.filter(step => step.type === 'TREE_PLACE').forEach(step => {
            tree[step.value] = {};
            depth[step.value] = step.parent ? depth[step.parent] + 1 : 0;
            if (step.parent) tree[step.parent][step.side] = step.value;
        });
        const inOrder = id => id ? inOrder(tree[id].left).concat(id, inOrder(tree[id].right)) : [];
        const root = Object.keys(depth).find(id => !depth[id]);
        const values = data.nodes.map(node => node.id);
        equal(inOrder(root).map(Number), values.slice().sort((a, b) => a - b), 'the tree read from left to right');
        equal(frame.stats.comparisons, values.reduce((sum, id) => sum + depth[id], 0), 'the comparisons');
        data.edges.forEach(edge => equal(depth[edge.to], depth[edge.from] + 1, 'the drawn edge ' + edge.from + '-' + edge.to));
    },

    /* The same tree by the textbook recursion */
    'avl-tree': ({ data, frame, equal }) => {
        const right = ([z, [y, a, b], c]) => [y, a, [z, b, c]];
        const left = ([z, a, [y, b, c]]) => [y, [z, a, b], c];
        const insert = (tree, value) => {
            if (!tree) return [value, null, null];
            let [node, l, r] = tree;
            if (value < node) l = insert(l, value);
            else r = insert(r, value);
            const factor = height(l) - height(r);
            if (factor > 1) return right([node, value < l[0] ? l : left(l), r]);
            if (factor < -1) return left([node, l, value > r[0] ? r : right(r)]);
            return [node, l, r];
        };
        const expected = data.values.reduce((tree, value) => insert(tree, value), null);
        equal(nested(frame.tree), expected, 'the tree');
        (function look(tree) {
            if (!tree) return;
            const factor = height(tree[1]) - height(tree[2]);
            equal(frame.badges[tree[0]], (factor > 0 ? '+' : '') + AV.number(factor), 'the balance factor of ' + tree[0]);
            look(tree[1]);
            look(tree[2]);
        })(expected);
    },

    'red-black-tree': ({ data, frame, check, equal }) => {
        const isRed = tree => Boolean(tree) && frame.colors[tree[0]] === 'red';
        /* How many black nodes there are on the way down, an empty place included */
        const black = tree => {
            if (!tree) return 1;
            const [node, l, r] = tree;
            const heights = [black(l), black(r)];
            check(heights[0] === heights[1], 'the ways down from ' + node + ' have different numbers of black nodes');
            check(!isRed(tree) || !isRed(l) && !isRed(r), 'the red node ' + node + ' has a red child');
            return heights[0] + !isRed(tree);
        };
        const tree = nested(frame.tree);
        equal(inOrder(tree), data.values.slice().sort((a, b) => a - b), 'the tree read from left to right');
        check(!isRed(tree), 'the root is red');
        black(tree);
    },

    'trie': ({ data, steps, frame, equal }) => {
        const prefixes = Array.from(new Set(data.words.flatMap(word => AV.range(1, word.length).map(n => word.slice(0, n))))).sort();
        const ends = Object.keys(frame.nodes).filter(id => frame.nodes[id] === 'word').map(id => id.slice(1)).sort();
        if (data.target) {
            equal(steps[steps.length - 2].type, data.words.includes(data.target) ? 'TRIE_FOUND'
                : prefixes.includes(data.target) ? 'TRIE_PREFIX' : 'TRIE_MISS', 'the answer');
            return;
        }
        equal(steps.filter(step => step.type === 'TRIE_CREATE').map(step => step.prefix).sort(), prefixes, 'the nodes');
        equal(ends, data.words.slice().sort(), 'the marked words');
        equal(frame.stats.nodes_visited + frame.stats.nodes_inserted, data.words.join('').length, 'a step per letter');
    },

    'knapsack': ({ data, steps, frame, check, equal }) => {
        /* Every set of items, one after another */
        const best = (n, capacity) => {
            if (!n) return 0;
            const { weight, value } = data.items[n - 1];
            return Math.max(best(n - 1, capacity), weight > capacity ? 0 : value + best(n - 1, capacity - weight));
        };
        const chosen = steps.find(step => step.type === 'KNAP_ITEMS');
        const sum = field => chosen.items.reduce((total, i) => total + data.items[i - 1][field], 0);
        equal(frame.dp, AV.range(0, data.items.length).map(n => AV.range(0, data.capacity).map(w => best(n, w))), 'the table');
        equal([chosen.weight, chosen.value], [sum('weight'), sum('value')], 'the chosen items');
        check(sum('weight') <= data.capacity, 'the chosen items do not fit');
        equal(sum('value'), best(data.items.length, data.capacity), 'the value of the chosen items');
    },

    'lcs': ({ data, frame, check, equal }) => {
        const { s1, s2 } = data;
        const memo = {};
        const length = (i, j) => {
            const key = i + ',' + j;
            if (!(key in memo)) memo[key] = i && j
                ? Math.max(length(i - 1, j), length(i, j - 1), length(i - 1, j - 1) + (s1[i - 1] === s2[j - 1]))
                : 0;
            return memo[key];
        };
        const isPartOf = string => {
            let from = 0;
            return Array.from(frame.lcs).every(char => (from = string.indexOf(char, from) + 1) > 0);
        };
        equal(frame.dp, AV.range(0, s1.length).map(i => AV.range(0, s2.length).map(j => length(i, j))), 'the table');
        equal(frame.lcs.length, length(s1.length, s2.length), 'the length of “' + frame.lcs + '”');
        check(isPartOf(s1) && isPartOf(s2), '“' + frame.lcs + '” is not in both strings');
    },

    'lis': ({ data, steps, frame, check, equal }) => {
        const { arr } = data;
        const length = i => 1 + Math.max(0, ...AV.range(0, i - 1).filter(j => arr[j] < arr[i]).map(length));
        const lengths = arr.map((a, i) => length(i));
        const taken = AV.range(0, arr.length - 1).filter(i => frame.state[i] === 'found');
        equal(frame.dp.values, lengths, 'the lengths');
        equal(taken.length, Math.max(...lengths), 'the length of the subsequence');
        check(taken.every((i, n) => !n || arr[i] > arr[taken[n - 1]]), 'the subsequence does not increase');
        equal(steps.find(step => step.type === 'LIS_LIST').list, taken.map(i => arr[i]), 'the subsequence');
    },

    'coin-change': ({ data, steps, frame, check, equal }) => {
        const memo = { 0: 0 };
        const fewest = amount => {
            if (!(amount in memo)) memo[amount] = 1 + Math.min(...data.coins.filter(coin => coin <= amount).map(coin => fewest(amount - coin)));
            return memo[amount];
        };
        const count = fewest(data.amount);
        equal(frame.dp.values, AV.range(0, data.amount).map(amount => AV.number(fewest(amount))), 'the table');
        equal(steps.some(step => step.type === 'COIN_IMPOSSIBLE'), count === Infinity, 'can the amount be made');
        if (count === Infinity) return;
        equal(frame.taken.length, count, 'the number of coins');
        equal(frame.taken.reduce((sum, coin) => sum + coin, 0), data.amount, 'the sum of the coins');
        check(frame.taken.every(coin => data.coins.includes(coin)), 'a coin that is not in the set');
    },

    'fibonacci': ({ data, frame, check, equal }) => {
        const F = [0, 1];
        while (F.length <= data.n) F.push(F[F.length - 1] + F[F.length - 2]);
        if (frame.arr) equal(frame.arr, F.slice(0, data.n + 1), 'the table');
        else data.nodes.forEach(node => check(node.text === 'F(' + F.indexOf(frame.values[node.id]) + ')' ||
            frame.values[node.id] === 1, 'the value of ' + node.text));
    },

    'kmp': run => {
        matching(run);
        const pattern = run.data.pattern;
        run.equal(run.frame.lps.values, AV.range(1, pattern.length).map(length => {
            const part = pattern.slice(0, length);
            return AV.range(0, length - 1).reverse().find(k => part.startsWith(part.slice(length - k)));
        }), 'the LPS table');
        run.check(ascending(run.steps.filter(step => step.type === 'STR_COMPARE').map(step => step.ti)), 'it goes back in the text');
    },

    'rabin-karp': run => {
        matching(run);
        const hash = s => Array.from(s).reduce((sum, char) => (sum * 256 + char.charCodeAt(0)) % 101, 0);
        const { text, pattern } = run.data;
        run.steps.filter(step => step.type === 'RK_COMPARE').forEach(step => {
            run.equal([step.hw, step.hp], [hash(text.substr(step.offset, pattern.length)), hash(pattern)], 'the hashes at ' + step.offset);
        });
        run.equal(run.frame.stats.hash_compares, text.length - pattern.length + 1, 'a comparison of hashes per window');
    },

    'boyer-moore': run => {
        matching(run);
        const { pattern } = run.data;
        const { bc, gs } = run.frame;
        const last = pattern.length - 1;
        run.equal(bc.values, bc.heads.map(char => char === '*' ? -1 : pattern.lastIndexOf(char)), 'the bad character table');
        /* The smallest shift that puts the same suffix, after another char, under the matched one */
        run.equal(gs.values, AV.range(0, last).map(j => AV.range(1, pattern.length).find(shift => {
            return AV.range(j + 1, last).every(k => k < shift || pattern[k - shift] === pattern[k]) &&
                (j < shift || pattern[j - shift] !== pattern[j]);
        })), 'the good suffix table');
    },

    'levenshtein': ({ data, steps, frame, equal }) => {
        const { s1, s2 } = data;
        const memo = {};
        const distance = (i, j) => {
            const key = i + ',' + j;
            if (!(key in memo)) memo[key] = i && j
                ? Math.min(distance(i - 1, j) + 1, distance(i, j - 1) + 1, distance(i - 1, j - 1) + (s1[i - 1] !== s2[j - 1]))
                : i + j;
            return memo[key];
        };
        equal(frame.dp, AV.range(0, s1.length).map(i => AV.range(0, s2.length).map(j => distance(i, j))), 'the table');

        const edits = steps.filter(step => step.type === 'LEV_TRACE').reverse();
        const result = { match: 'c1', replace: 'c2', insert: 'c2' };
        equal(edits.map(step => step[result[step.op]] || '').join(''), s2, 'the edits applied to the first string');
        equal(edits.filter(step => step.op !== 'match').length, distance(s1.length, s2.length), 'the number of edits');
    },

    'hash-table': ({ data, mode, steps, frame, equal }) => {
        const size = frame.table.length;
        const table = frame.table.map(() => []);
        data.keys.forEach(key => {
            let index = Array.from(key).reduce((sum, char) => sum + char.charCodeAt(0), 0) % size;
            while (!mode.chained && table[index].length) index = (index + 1) % size;
            table[index].push(key);
        });
        equal(frame.table, table, 'the places of the keys');
        if (data.target) equal(steps.some(step => step.type === 'HASH_FOUND'), data.keys.includes(data.target), 'the answer');
    }
};

/* Every occurrence of the pattern, the overlapping ones too */
function matching({ data, steps, equal }) {
    const found = steps.filter(step => step.type === 'STR_FOUND').map(step => step.position);
    equal(found, AV.range(0, data.text.length - 1).filter(i => data.text.startsWith(data.pattern, i)), 'the occurrences');
}

/* ===== Inputs harder than the ones on the page ===== */
const letters = (size, kinds) => AV.randomArray(size, 0, kinds - 1).map(n => 'abcdefgh'[n]).join('');

function randomGraph() {
    const ids = 'ABCDEFGHIJ'.slice(0, AV.random(2, 10)).split('');
    const edges = {};
    const join = (a, b) => { if (a !== b) edges[AV.edgeKey(a, b)] = { from: a, to: b, weight: AV.random(1, 9) }; };
    ids.slice(1).forEach((id, i) => join(ids[AV.random(0, i)], id));
    ids.forEach(id => join(id, AV.pick(ids)));
    return { start: 'A', nodes: ids.map((id, i) => ({ id: id, x: i * 100, y: 0 })), edges: Object.values(edges) };
}

/* A third of the weights are negative. Some nodes cannot be reached, some cycles are negative */
function directedGraph() {
    const ids = 'ABCDEFG'.slice(0, AV.random(2, 7)).split('');
    const edges = {};
    AV.range(1, 2 * ids.length).forEach(() => {
        const [from, to] = AV.shuffle(ids);
        edges[AV.edgeKey(from, to)] = { from: from, to: to, weight: AV.random(-3, 6) };
    });
    return {
        directed: true, start: 'A', edges: AV.shuffle(Object.values(edges)),
        nodes: ids.map((id, i) => ({ id: id, x: i * 100, y: 0 }))
    };
}

function harder(data, n) {
    if (data.arr) {
        const arr = data.arr.slice(0, AV.random(1, data.arr.length));
        if (data.target) return { arr: arr, target: AV.random(1, 99) };
        /* As it is, sorted, sorted the other way round, all the same */
        const orders = [() => arr, () => arr.sort((a, b) => a - b), () => arr.sort((a, b) => b - a), () => arr.fill(arr[0])];
        return Object.assign({}, data, { arr: orders[n % 4]() });
    }
    if (data.text) {
        const text = letters(AV.random(1, 24), AV.random(1, 4));
        return { text: text, pattern: n % 3 ? text.substr(AV.random(0, text.length - 1), AV.random(1, 8)) : letters(AV.random(1, text.length), 2) };
    }
    if (data.s1) return { s1: letters(AV.random(1, 9), 3), s2: letters(AV.random(1, 9), 3) };
    if (data.values) {
        const values = AV.shuffle(AV.range(1, 99)).slice(0, AV.random(1, 16));
        /* In any order, ascending, descending */
        return AV.treeData([() => values, () => values.sort((a, b) => a - b), () => values.sort((a, b) => b - a)][n % 3]());
    }
    if (data.words) {
        const words = Array.from(new Set(AV.range(1, AV.random(1, 7)).map(() => letters(AV.random(1, 5), 3))));
        return AV.trieData(words, data.target ? { absent: [], target: letters(AV.random(1, 5), 3) } : null);
    }
    if (data.items) {
        const items = AV.range(1, AV.random(1, 6)).map(() => ({ weight: AV.random(1, 8), value: AV.random(1, 9) }));
        return { items: items, capacity: AV.random(1, 10) };
    }
    if (data.coins) return AV.coinData(AV.shuffle(AV.range(1, 9)).slice(0, AV.random(1, 4)), AV.random(1, 20));
    if (data.directed) return directedGraph();
    if (data.goal) {
        /* The heuristic is as good as it can be, or says nothing at all */
        const graph = randomGraph();
        const goal = graph.nodes[graph.nodes.length - 1].id;
        const D = distances(graph, edge => edge.weight)[goal];
        return Object.assign(graph, { goal: goal, h: AV.mark(Object.keys(D), 0) }, n % 2 ? { h: D } : null);
    }
    if (data.start) return Object.assign(randomGraph(), { levels: [] });
    return data;
}

/* ===== Runs ===== */
const labels = new Set(['REQUEST']);

function play(mode, data) {
    const found = [];
    const check = (ok, message) => { if (!ok) found.push(message + ' in ' + JSON.stringify(data).slice(0, 160)); };
    const equal = (value, expected, message) => check(same(value, expected),
        message + ' (' + JSON.stringify(value) + ' instead of ' + JSON.stringify(expected) + ')');

    const before = JSON.stringify(data);
    const steps = mode.steps(data);
    const middle = AV.random(0, steps.length);
    const frame = AV.firstFrame(mode, data);
    let seen = JSON.stringify(frame);
    steps.forEach((step, i) => {
        AV.applyStep(frame, step, data);
        const line = AV.describe(mode, step, data, Object.assign({}, frame.stats));
        if (line) {
            labels.add(line.label);
            check(!/undefined|NaN|null|\{\w*\}|\[object/.test(line.text), 'a hole in the log line “' + line.text + '”');
        }
        if (i + 1 === middle) seen = JSON.stringify(frame);
    });

    const back = AV.firstFrame(mode, data);
    steps.slice(0, middle).forEach(step => AV.applyStep(back, step, data));
    equal(JSON.stringify(back), seen, 'going back to step ' + middle + ' shows another frame');
    equal(JSON.stringify(data), before, 'the steps change the input');
    equal(steps[steps.length - 1].type, 'DONE', 'the last step');
    equal(Object.keys(frame.stats), mode.stats, 'the counters');
    check(Object.values(frame.stats).every(Number.isInteger), 'a counter is not a number');
    answers[mode.algorithm]({ data, mode, steps, frame, check, equal });
    return found;
}

function playMode(id, modeId) {
    const mode = AV.getMode(id, modeId);
    let data;
    let found = [];
    for (let n = 0; n < RUNS && found.length < 5; n++) {
        data = mode.data(data);
        found = found.concat(play(mode, n % 2 ? harder(data, n >> 1) : data));
    }
    report(id + '/' + modeId, found);
}

console.log('Runs: ' + RUNS + ' for each mode');
algorithms.forEach(id => AV[id].modes.forEach(mode => {
    if (answers[id]) playMode(id, mode.id);
    else report(id + '/' + mode.id, ['nothing to compare its answer with: add it to answers']);
}));

/* ===== Texts ===== */
const texts = {};
const twice = [];

function text(key, english) {
    if (key in texts && !same(texts[key], english)) twice.push(key + ': ' + JSON.stringify([texts[key], english]));
    texts[key] = english;
}

/* 'key', 'English'  |  'key', null, 'English'  |  'key', { hole: value }, 'English'  |  key: 'key', text: 'English' */
const STRING = "'((?:[^'\\\\]|\\\\.)*)'";
const PAIR = new RegExp("(?:key: )?'([a-z][\\w-]*\\.[\\w.-]+)',\\s*(?:null,\\s*|\\{[^{}]*\\},\\s*|text: )?" + STRING, 'g');
scripts.forEach(file => {
    for (const match of read('js/' + file).matchAll(PAIR)) text(match[1], vm.runInNewContext("'" + match[2] + "'"));
});
for (const match of page.matchAll(/data-i18n="([^"]+)"[^>]*>([^<]*)</g)) text(match[1], match[2].trim().replace('&amp;', '&'));
for (const match of page.matchAll(/title="([^"]*)" data-i18n-title="([^"]+)"/g)) text(match[2], match[1]);

Object.keys(AV.counters).forEach(id => text('av.stat.' + id, AV.counters[id]));
labels.forEach(label => text('ui.log.type.' + label, label.replace('_', ' ')));
algorithms.forEach(id => {
    const algorithm = AV[id];
    text(id + '.name', algorithm.name);
    text(id + '.depRules', algorithm.depRules.map(rule => ({ name: rule.name, role: rule.role })));
    algorithm.modes.forEach(mode => {
        const details = algorithm.details[mode.id];
        const key = id + '.details.' + mode.id;
        text(id + '.modes.' + mode.id + '.label', mode.label);
        text(id + '.modes.' + mode.id + '.desc', mode.desc);
        text(key + '.principles', details.principles);
        text(key + '.concepts', details.concepts);
        text(key + '.tradeoffs.pros', details.tradeoffs.pros);
        text(key + '.tradeoffs.cons', details.tradeoffs.cons);
        text(key + '.tradeoffs.whenToUse', details.tradeoffs.whenToUse);
        algorithm[mode.id].legend.forEach(item => text('av.legend.' + item.key, item.text));
    });
});

const own = {};
const shared = {};
LANGS.forEach(lang => {
    own[lang] = JSON.parse(read('i18n/' + lang + '.json'));
    shared[lang] = JSON.parse(read('../../resources/i18n/ui.' + lang + '.json'));
});

/* The same lists, the same fields, the same {holes}; an empty string has no shape of its own */
function shape(value) {
    if (typeof value === 'string') return value.trim() ? (value.match(/\{\w+\}/g) || []).sort().join() : 'empty';
    if (Array.isArray(value)) return value.map(shape);
    return Object.keys(value).sort().map(key => [key, shape(value[key])]);
}

console.log('Texts: ' + Object.keys(texts).length);
report('one key, one English text', twice);
report('en.json says what the code says', Object.keys(texts).filter(key => {
    return !same(key in own.en ? own.en[key] : shared.en[key], texts[key]);
}));
report('every key is used', Object.keys(own.en).filter(key => !(key in texts)));
LANGS.slice(1).forEach(lang => {
    const all = Object.assign({}, shared[lang], own[lang]);
    report(lang + '.json has the same keys in the same shape', Object.keys(texts).filter(key => {
        return !(key in all) || !same(shape(all[key]), shape(texts[key]));
    }).concat(Object.keys(own[lang]).filter(key => !(key in own.en)).map(key => key + ' is not in en.json')));
});

/* ===== Styles and the Page ===== */
const files = ['', 'views/'].flatMap(folder => fs.readdirSync(path.join(__dirname, 'js', folder))
    .filter(file => file.endsWith('.js')).map(file => folder + file));
const swatches = new Set(algorithms.flatMap(id => AV[id].modes.flatMap(mode => AV[id][mode.id].legend.map(item => item.swatch))));
/* Those of the list that have no rule in style.css; * stands for the name */
const unstyled = (list, selector) => Array.from(list).filter(name => {
    return !new RegExp(selector.replace(/[.[\]]/g, '\\$&').replace('*', name) + '(?![\\w-])').test(css);
});

console.log('Styles and the page');
report('a colour for every log label', unstyled(labels, '.log-type.*'));
report('a colour for every legend swatch', unstyled(swatches, '.av-legend-*'));
report('accent colours for every algorithm', unstyled(algorithms, '[data-algorithm="*"]'));
const tabs = Array.from(read('js/app.js').match(/categories = \{[^}]*\}/)[0].matchAll(/'([\w-]+)'/g), match => match[1]);
report('the navigation has every algorithm and nothing else', algorithms.filter(id => !tabs.includes(id))
    .concat(tabs.filter(id => !algorithms.includes(id))));
report('every script is on the page', files.filter(file => !scripts.includes(file)));

console.log(problems ? '\n' + problems + ' problems' : '\nAll good');
process.exitCode = problems ? 1 : 0;
