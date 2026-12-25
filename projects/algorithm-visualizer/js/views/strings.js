/* ===== Strings: a text, the pattern under it and the tables of the pattern. The common parts of string matching =====
 *
 * data.text, data.pattern     the strings; data.typed if they come from the fields
 * frame.offset                pattern[0] stands under text[offset]
 * frame.text, frame.pattern   the states of the cells, by index
 * frame.found                 the cells of the text that belong to the occurrences found so far
 * frame[table]                { heads, values }: a cell per head, null is an empty one */

(function() {
    'use strict';

    /* ===== Parts of the Picture ===== */
    function newCell() {
        return AV.el('div', null, [AV.el('span', { 'class': 'av-str-head' }), AV.el('span')]);
    }

    function fill(cell, head, value, state) {
        cell.className = 'av-str-cell' + (state ? ' av-str-' + state : '');
        cell.children[0].textContent = head;
        cell.children[1].textContent = value;
    }

    /* The last of the marked cells */
    function markedCell(marks) {
        return Math.max.apply(null, Object.keys(marks || {}));
    }

    /* tables: [{ name, key, text }], the rows under the pattern: frame[name] with the label in front */
    AV.parts.strings = function(tables) {
        return function(host, data) {
            var length = data.pattern.length;
            var strings = AV.el('div', { 'class': 'av-strings', style: '--av-length: ' + data.text.length });
            host.append(strings);

            function newBox(modifier) {
                var box = AV.el('div', { 'class': 'av-str-box' + modifier });
                strings.append(box);
                return box;
            }

            function newRow(box, key, english) {
                var cells = AV.el('div', { 'class': 'av-str-cells' });
                box.append(AV.el('div', { 'class': 'av-str-row' }, [AV.caption(key, english), cells]));
                return cells;
            }

            var textBox = newBox('');
            var textRow = newRow(textBox, 'av.str.text_label', 'Text:');
            var patternRow = newRow(textBox, 'av.str.pattern_label', 'Pattern:');
            var rows = tables.map(function(table) { return newRow(newBox(' av-str-table'), table.key, table.text); });

            function drawTable(table, row, marks) {
                var cells = AV.fit(row, table.values.length, newCell);
                cells.forEach(function(cell, i) {
                    var known = table.values[i] !== null;
                    var value = known ? String(table.values[i]).replace('-', '−') : '—';
                    fill(cell, table.heads[i], value, marks[i] || (known ? 'known' : ''));
                });
                var marked = markedCell(marks);
                if (marked >= 0) AV.reveal(row.closest('.av-str-box'), cells[marked], cells[marked], cells[0].offsetLeft);
            }

            return function(frame) {
                var now = frame.now, offset = frame.offset;
                var text = AV.fit(textRow, data.text.length, newCell);
                text.forEach(function(cell, i) {
                    var found = frame.found.indexOf(i) !== -1 ? 'found' : '';
                    fill(cell, i, data.text[i], (now.text || {})[i] || frame.text[i] || found);
                });
                var pattern = AV.fit(patternRow, offset + length, newCell);
                pattern.forEach(function(cell, i) {
                    var j = i - offset;
                    if (j < 0) fill(cell, '', '', 'empty');
                    else fill(cell, '', data.pattern[j], (now.pattern || {})[j] || frame.pattern[j]);
                });
                tables.forEach(function(table, t) { drawTable(frame[table.name], rows[t], now[table.name] || {}); });

                /* The whole pattern, or the compared cell if the pattern itself is too wide */
                var labels = pattern[0].offsetLeft;
                var first = pattern[offset], last = pattern[offset + length - 1];
                var marked = markedCell(now.pattern);
                if (last.offsetLeft + last.offsetWidth - first.offsetLeft > textBox.clientWidth - labels) {
                    first = last = pattern[offset + Math.max(marked, 0)];
                }
                AV.reveal(textBox, first, last, labels);
            };
        };
    };

    /* ===== Frames and Steps ===== */
    AV.stringFrame = function(tables) {
        return Object.assign({ offset: 0, text: {}, pattern: {}, found: [] }, tables);
    };

    /* An empty table: the small head above a cell says what the cell is for */
    AV.stringTable = function(heads) {
        return { heads: heads, values: heads.map(function() { return null; }) };
    };

    /* text[ti] = tc against pattern[pi] = pc */
    AV.compareChars = function(data, ti, pi) {
        return { type: 'STR_COMPARE', ti: ti, tc: data.text[ti], pi: pi, pc: data.pattern[pi] };
    };

    AV.patternFound = function(data, offset, tables) {
        return { type: 'STR_FOUND', position: offset, matchEnd: offset + data.pattern.length - 1, tables: tables };
    };

    /* The pattern moves by so many cells, or the search is over if it does not fit in the text any more.
       more: the other fields that the log line needs; keep — how many chars at the start of the pattern are known to match */
    AV.shiftPattern = function(data, from, by, more) {
        var fits = from + by + data.pattern.length <= data.text.length;
        return Object.assign({ type: fits ? 'STR_SHIFT' : 'STR_END', from: from, to: from + by, by: by, keep: 0 }, more);
    };

    AV.defineSteps({
        STR_COMPARE: {
            label: 'COMPARE', stat: 'char_compares',
            say: ['av.log.str_compare', 'Compare text[{ti}]=“{tc}” vs pattern[{pi}]=“{pc}”'],
            apply: function(frame, step) {
                frame.now.text = AV.mark([step.ti], 'comparing');
                frame.now.pattern = AV.mark([step.pi], 'comparing');
            }
        },

        STR_MATCH: {
            label: 'MATCH', pace: 0.5,
            say: ['av.log.str_match_char', 'Match at [{ti}]: “{tc}” — {matched}/{total} chars matched'],
            apply: function(frame, step) {
                frame.text[step.ti] = 'match';
                frame.pattern[step.pi] = 'match';
            }
        },

        /* What the algorithm does about it is worded by the algorithm (mode.say).
           tables: { name: marks }, the cells of the tables that the next shift is taken from */
        STR_MISMATCH: {
            label: 'MISMATCH',
            apply: function(frame, step) {
                frame.now.text = AV.mark([step.ti], 'mismatch');
                frame.now.pattern = AV.mark([step.pi], 'mismatch');
                Object.assign(frame.now, step.tables);
            }
        },

        STR_FOUND: {
            label: 'FOUND', stat: 'matches_found',
            say: ['av.log.str_found', 'Pattern found at text[{position}..{matchEnd}]!'],
            apply: function(frame, step, data) {
                frame.found = frame.found.concat(AV.range(step.position, step.matchEnd));
                frame.text = {};
                frame.pattern = AV.mark(AV.range(0, data.pattern.length - 1), 'found');
                Object.assign(frame.now, step.tables);
            }
        },

        STR_SHIFT: {
            label: 'SHIFT', pace: 0.6,
            apply: function(frame, step) {
                frame.offset = step.to;
                frame.text = AV.mark(AV.range(step.to, step.to + step.keep - 1), 'match');
                frame.pattern = AV.mark(AV.range(0, step.keep - 1), 'match');
            }
        },

        STR_END: {
            label: 'SHIFT', pace: 0.6,
            say: ['av.log.str_end', 'Shift +{by}: the pattern no longer fits in the text — the search is over'],
            apply: function(frame) {
                frame.text = {};
                frame.pattern = {};
            }
        },

        /* The tables of the pattern are filled, the text comes next */
        STR_SCAN: {
            label: 'SCAN', silent: true, pace: 0.3,
            say: ['av.log.str_scan', 'The preprocessing is done: now scan the text']
        }
    });

    /* A mode of string matching: the fields for both strings above the picture */
    AV.matching = function(samples, mode) {
        var fields = [
            { name: 'text', key: 'av.str.text_label', text: 'Text:', type: 'text', max: 60 },
            { name: 'pattern', key: 'av.str.pattern_label', text: 'Pattern:', type: 'text', max: 20 }
        ];
        mode.view.unshift(AV.parts.input(fields, function(values) {
            var text = values.text.trim(), pattern = values.pattern.trim();
            return pattern && pattern.length <= text.length ? { text: text, pattern: pattern, typed: true } : null;
        }));
        return Object.assign({
            stats: ['char_compares', 'matches_found'],
            data: function(old) { return AV.sample(samples, old, 'text'); }
        }, mode);
    };
})();
