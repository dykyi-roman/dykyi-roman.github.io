/* ===== Table: the two-dimensional table of dynamic programming =====
 *
 * frame.dp         rows of values, null — not known yet
 * frame.states     the state of a cell by AV.cellId; frame.now.cells — what only the current step highlights
 * frame.arrows     where the value of a cell came from: the traceback writes it into the corner
 * frame.heads      { rows: { i: true }, columns: { j: true } }: the heads that belong to the answer
 * frame.now.heads  { row: i, column: j }: the heads of the current step
 * frame.at         { i, j }: the cell to be seen when the table is wider than the screen */

(function() {
    'use strict';

    AV.cellId = function(i, j) {
        return i + ',' + j;
    };

    /* rows and columns are the numbers of the last ones, the first ones have the number 0 */
    AV.tableFrame = function(rows, columns) {
        return {
            dp: AV.range(0, rows).map(function() {
                return AV.range(0, columns).map(function() { return null; });
            }),
            states: {},
            arrows: {},
            heads: { rows: {}, columns: {} },
            at: { i: 0, j: 0 }
        };
    };

    AV.setCell = function(frame, step, state) {
        frame.dp[step.i][step.j] = step.value;
        frame.states[AV.cellId(step.i, step.j)] = state;
        frame.at = { i: step.i, j: step.j };
    };

    /* heads(data) → { rows, columns }: the texts before the rows and over the columns. The first of them stands
       for nothing: the empty string, no items, no capacity */
    AV.parts.table = function(heads) {
        return function(host, data) {
            var texts = heads(data);
            var grid = AV.el('div', { 'class': 'av-dp-table' });
            var box = AV.el('div', { 'class': 'av-dp', style: '--av-columns: ' + (texts.columns.length + 1) }, [grid]);
            host.append(box);

            function add(className, text) {
                var cell = AV.el('span', { 'class': className }, text);
                grid.append(cell);
                return cell;
            }

            function addHead(text, i) {
                return add('av-dp-head' + (i ? '' : ' is-empty'), text);
            }

            add('av-dp-head is-empty', '');
            var columns = texts.columns.map(addHead);
            var rows = texts.rows.map(function(text, i) {
                var head = addHead(text, i);
                return { head: head, cells: columns.map(function() { return add('av-dp-cell'); }) };
            });

            function mark(head, isActive, isKept) {
                head.classList.toggle('is-active', isActive);
                head.classList.toggle('is-kept', Boolean(isKept));
            }

            return function(frame) {
                var now = frame.now.cells || {}, active = frame.now.heads || {};
                columns.forEach(function(head, j) { mark(head, active.column === j, frame.heads.columns[j]); });
                rows.forEach(function(row, i) {
                    mark(row.head, active.row === i, frame.heads.rows[i]);
                    row.cells.forEach(function(cell, j) {
                        var id = AV.cellId(i, j), state = now[id] || frame.states[id];
                        cell.className = 'av-dp-cell' + (state ? ' av-dp-' + state : '');
                        cell.textContent = frame.dp[i][j] === null ? '' : frame.dp[i][j];
                        cell.dataset.arrow = frame.arrows[id] || '';
                    });
                });
                var current = rows[frame.at.i].cells[frame.at.j];
                AV.reveal(box, current, current, rows[0].head.offsetWidth);
            };
        };
    };

    /* ===== Two Strings: dp[i][j] is about the first i chars of s1 and the first j chars of s2 ===== */
    AV.parts.twoStrings = AV.parts.input([
        { name: 's1', key: 'av.lev.s1_label', text: 'String 1:', type: 'text', max: 20 },
        { name: 's2', key: 'av.lev.s2_label', text: 'String 2:', type: 'text', max: 20 }
    ], function(values) {
        var s1 = values.s1.trim(), s2 = values.s2.trim();
        return s1 && s2 ? { s1: s1, s2: s2, typed: true } : null;
    });

    AV.stringHeads = function(data) {
        function chars(string) {
            return ['ε'].concat(string.split('').map(function(char) { return char === ' ' ? '␣' : char; }));
        }
        return { rows: chars(data.s1), columns: chars(data.s2) };
    };

    /* ===== Steps ===== */
    AV.defineSteps({
        /* Row 0 and column 0 at once; each algorithm says why they are zeros */
        TABLE_ZERO: {
            label: 'BASE',
            apply: function(frame) {
                frame.dp.forEach(function(row, i) {
                    row.forEach(function(value, j) {
                        if (i && j) return;
                        row[j] = 0;
                        frame.states[AV.cellId(i, j)] = 'base';
                        frame.stats.cells_filled++;
                    });
                });
            }
        },

        /* The last chars of the two parts, c1 and c2; op is 'match' if they are the same */
        TABLE_COMPARE: {
            label: 'COMPARE', stat: 'char_compares', pace: 0.5,
            say: function(step) {
                var chars = { i: step.i - 1, j: step.j - 1, c1: step.c1, c2: step.c2 };
                return step.op === 'match'
                    ? ['av.log.lev_compare_match', 'Compare s1[{i}]=“{c1}” vs s2[{j}]=“{c2}” — match', chars]
                    : ['av.log.lev_compare_diff', 'Compare s1[{i}]=“{c1}” vs s2[{j}]=“{c2}” — differ', chars];
            },
            apply: function(frame, step) {
                frame.at = { i: step.i, j: step.j };
                frame.now.heads = { row: step.i, column: step.j };
                frame.now.cells = AV.mark([AV.cellId(step.i, step.j)], 'computing');
            }
        }
    });
})();
