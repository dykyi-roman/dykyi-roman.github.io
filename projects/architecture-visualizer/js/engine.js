/* ===== Architecture Visualizer Engine ===== */

(function() {
    'use strict';

    var ARCHV = window.ARCHV = window.ARCHV || {};

    var SVG_NS = 'http://www.w3.org/2000/svg';

    /* How a step looks on the canvas follows from its log type; a step may override it with `arrowKind` */
    var KIND_BY_LOG_TYPE = {
        RESPONSE: 'response',
        REPLAY: 'replay',
        WRITE_EVENT: 'write',
        EVENT: 'async',
        ASYNC: 'async',
        COMPENSATE: 'compensate',
        ERROR: 'error'
    };

    /* Legend labels in the order they are listed; a mode may rename any of them through `legend` */
    var LEGEND = {
        sync: ['arch.legend.sync', 'Sync'],
        replay: ['arch.legend.read_replay', 'Read (replay)'],
        write: ['arch.legend.write_append', 'Write (append)'],
        async: ['arch.legend.async_event', 'Async (Event)'],
        response: ['arch.legend.response', 'Response'],
        error: ['arch.legend.failure', 'Failure'],
        compensate: ['arch.legend.compensate', 'Compensate']
    };

    var BAR_WIDTH = 480;     // an element this wide is a bar (bus, ACL): arrows meet it level with their other end
    var ARROW_PAD = 2;
    var BADGE_RADIUS = 10;
    var BADGE_CLEARANCE = 22;
    /* How an arrow may bow, in the order it is tried: its usual curve, the same one on the other side,
     * then flatter and rounder ones */
    var BOWS = [1, -1, 0.55, -0.55, 1.6, -1.6, 0.2, -0.2];
    /* Where an arrow may aim: the middle of each box first, then a spot off it (a share of the width) on the box
     * it comes to, on the box it leaves, and on both */
    var AIMS = [[0, 0], [0, 0.3], [0, -0.3], [0.3, 0], [-0.3, 0], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3]];
    /* Where the bow is at its fullest: halfway, or nearer one end (a share of the way) — a hook round a corner */
    var SKEWS = [0, 0.3, -0.3];
    var LABEL_LIFTS = [0, 28, 56]; // a step label hangs by its component, or a line or two of text away from it
    var CURVE_STEP = 4;      // a curve is checked every so many pixels: nothing on the diagram is narrower

    ARCHV.state = {
        arch: 'mvc',
        mode: null,
        running: false,
        paused: false,
        runToken: 0,         // bumped whenever the canvas changes hands: a loop holding an older token retires
        pauseWaiters: [],
        flow: null,          // what is on the canvas: { steps, frames, options, painted, requestId }
        requestId: 0,
        stepDelay: 600
    };

    ARCHV.stepMode = { active: false };

    function byId(id) {
        return document.getElementById(id);
    }

    /* ===== Texts ===== */
    ARCHV.text = function(key, fallback, params) {
        return I18N.t(key, params || null, fallback);
    };

    /* Step descriptions are keyed by a hash of their English text: verify.js lists the ones left untranslated */
    ARCHV.logTextKey = function(text) {
        var hash = 0;
        for (var i = 0; i < text.length; i++) {
            hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
        }
        return 'arch.logtext.' + hash.toString(16);
    };

    ARCHV.translateLogText = function(text) {
        return text ? ARCHV.text(ARCHV.logTextKey(text), text) : '';
    };

    /* ===== Mode Registration =====
     * spec: { render() -> html, steps: [], requestLabel, legend? }
     * step: { elementId, label, description, logType, layerId?, alsoIds?, texts?, parallel?,
     *         arrowFromId?, arrowToId?, arrowAlignId?, arrowFromOffset?, arrowToOffset?, arrowBow?,
     *         arrowKind?, arrowBoth?, noArrowFromPrev?, badgePosition? }
     */
    ARCHV.defineMode = function(archId, modeId, spec) {
        var mode = {
            init: function() {
                byId('archv-canvas').innerHTML = spec.render() +
                    (spec.legend === false ? '' : ARCHV.renderLegend(spec.steps, spec.legend));
            },
            steps: function() { return spec.steps; },
            stepOptions: function() {
                return { requestLabel: ARCHV.text(archId + '.requestLabel.' + modeId, spec.requestLabel) };
            },
            run: function() { return ARCHV.animateFlow(mode.steps(), mode.stepOptions()); }
        };
        ARCHV[archId][modeId] = mode;
    };

    /* ===== Event Log ===== */
    ARCHV.log = function(type, text) {
        var logEl = byId('event-log');
        if (!logEl) return;
        var now = new Date();
        var parts = [
            ['log-time', now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0')],
            ['log-type ' + type, ARCHV._logTypeLabel(type)],
            ['log-text', text]
        ];
        var entry = document.createElement('div');
        entry.className = 'log-entry';
        parts.forEach(function(part) {
            var span = document.createElement('span');
            span.className = part[0];
            span.textContent = part[1];
            entry.appendChild(span);
        });
        logEl.appendChild(entry);
        logEl.scrollTop = logEl.scrollHeight;
    };

    ARCHV._logTypeLabel = function(type) {
        return ARCHV.text('ui.log.type.' + type, type.replace(/_/g, ' '));
    };

    ARCHV.clearLog = function() {
        ARCHV._truncateLog(0);
    };

    ARCHV._logLength = function() {
        return byId('event-log').children.length;
    };

    ARCHV._truncateLog = function(length) {
        var logEl = byId('event-log');
        while (logEl.children.length > length) logEl.lastElementChild.remove();
    };

    ARCHV.copyLog = function() {
        var lines = Array.from(document.querySelectorAll('#event-log .log-entry')).map(function(entry) {
            return Array.from(entry.children).map(function(span) { return span.textContent; }).join(' ');
        });
        navigator.clipboard.writeText(lines.join('\n')).then(function() {
            var btn = byId('btn-copy-log');
            btn.textContent = ARCHV.text('ui.btn.copied', 'Copied!');
            setTimeout(function() { btn.textContent = ARCHV.text('ui.btn.copy', 'Copy'); }, 1500);
        });
    };

    /* ===== Stats: always derived from the part of the flow already painted ===== */
    ARCHV.updateStats = function() {
        var flow = ARCHV.state.flow;
        var zones = new Set();
        var steps = 0;
        if (flow) {
            flow.frames.slice(0, flow.painted).forEach(function(frame) {
                frame.forEach(function(entry) {
                    steps++;
                    if (entry.step.layerId) zones.add(entry.step.layerId);
                });
            });
        }
        byId('stat-zones').textContent = zones.size;
        byId('stat-steps').textContent = steps;
    };

    /* What a highlighted zone is called depends on the architecture; a mode without zones shows no counter */
    ARCHV.showZoneStat = function(archId, steps) {
        var label = ARCHV[archId].zoneStat || ['arch.stat.zones', 'Zones'];
        byId('stat-zones-label').textContent = ARCHV.text(label[0], label[1]);
        byId('stat-zones-item').hidden = !steps.some(function(step) { return step.layerId; });
    };

    /* ===== Accent Colors ===== */
    ARCHV.setAccentColors = function(archId) {
        var DARK_INK = '#141922';
        var themes = {
            layered:        { accent: '#6366F1', bg: '#161830', light: '#1e2248' },
            clean:          { accent: '#8B5CF6', bg: '#1a1630', light: '#241e48' },
            hexagonal:      { accent: '#3B82F6', bg: '#0d1630', light: '#152048' },
            ddd:            { accent: '#F59E0B', bg: '#1f1a0d', light: '#302615', ink: DARK_INK },
            cqrs:           { accent: '#10B981', bg: '#0d1f18', light: '#153024', ink: DARK_INK },
            eventsourcing:  { accent: '#EC4899', bg: '#1f0d1a', light: '#301524' },
            eda:            { accent: '#F97316', bg: '#1f150d', light: '#302015', ink: DARK_INK },
            microservices:  { accent: '#84CC16', bg: '#1a1f0d', light: '#283015', ink: DARK_INK },
            mvc:            { accent: '#EF4444', bg: '#1f0d0d', light: '#301515' }
        };
        var theme = themes[archId];
        var root = document.documentElement.style;
        root.setProperty('--archv-accent', theme.accent);
        root.setProperty('--archv-accent-bg', theme.bg);
        root.setProperty('--archv-accent-light', theme.light);
        root.setProperty('--archv-accent-ink', theme.ink || '#fff');
    };

    /* ===== Tooltips ===== */
    /* tooltip: an English text, keyed by the component id, or { key, fallback } when one id needs several */
    ARCHV.tooltipAttr = function(id, tooltip) {
        if (!tooltip) return '';
        var text = typeof tooltip === 'object'
            ? ARCHV.text(tooltip.key, tooltip.fallback)
            : ARCHV.text('arch.tooltip.' + id, tooltip);
        return ' data-tooltip="' + text.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"';
    };

    ARCHV.initTooltips = function() {
        document.addEventListener('mouseover', function(e) {
            var target = e.target.closest('[data-tooltip]');
            if (!target || target.querySelector('.archv-tooltip')) return;
            var tip = document.createElement('div');
            tip.className = 'archv-tooltip';
            tip.textContent = target.getAttribute('data-tooltip');
            target.appendChild(tip);
            /* The area clips what leaves it: with no room above the component the tooltip opens below it */
            var area = byId('viz-area');
            if (restingRect(tip).top < area.getBoundingClientRect().top + area.clientTop) tip.classList.add('is-below');
            ARCHV._keepInside(tip, area);
        });
        document.addEventListener('mouseout', function(e) {
            var target = e.target.closest('[data-tooltip]');
            if (!target || target.contains(e.relatedTarget)) return;
            var tip = target.querySelector('.archv-tooltip');
            if (tip) tip.remove();
        });
    };

    /* ===== Markup Builders ===== */
    ARCHV.renderComponent = function(id, name, icon, tooltip, attrs) {
        return '<span class="archv-component' + (attrs && attrs.cls ? ' ' + attrs.cls : '') + '" id="' + id + '"' +
            (attrs && attrs.style ? ' style="' + attrs.style + '"' : '') +
            ARCHV.tooltipAttr(id, tooltip) + '>' +
            '<span class="comp-icon">' + icon + '</span>' + name + '</span>';
    };

    /* list: [[id, name, icon, tooltip], ...] */
    ARCHV.renderComponents = function(list, cls) {
        return '<div class="archv-components' + (cls ? ' ' + cls : '') + '">' +
            list.map(function(args) { return ARCHV.renderComponent.apply(null, args); }).join('') +
            '</div>';
    };

    /* Every argument after the title is a row of components */
    ARCHV.renderLayer = function(id, title) {
        var rows = Array.prototype.slice.call(arguments, 2);
        return '<div class="archv-layer" id="' + id + '">' +
            (title ? '<div class="archv-layer-name">' + title + '</div>' : '') +
            rows.map(function(row) { return ARCHV.renderComponents(row); }).join('') + '</div>';
    };

    /* The connector shows which way a dependency points, not which way the call goes */
    ARCHV.renderArrowConnector = function(label, up) {
        return '<div class="archv-arrow-connector">' +
            '<span>' + (up ? '&#x25B2;' : '&#x25BC;') + '</span>' +
            (label ? '<span class="archv-arrow-label">' + label + '</span>' : '') +
            '</div>';
    };

    ARCHV.renderContext = function(id, label, body, cls) {
        return '<div class="archv-bounded-context' + (cls ? ' ' + cls : '') + '" id="' + id + '">' +
            '<span class="archv-context-label">' + label + '</span>' + body + '</div>';
    };

    /* A full-width band: event bus, ACL, open host, saga */
    ARCHV.renderBar = function(cls, id, icon, label, tooltip, extra) {
        return '<div class="' + cls + '" id="' + id + '"' + ARCHV.tooltipAttr(id, tooltip) + '>' +
            icon + ' ' + label + (extra || '') + '</div>';
    };

    /* An icon over a name: a service, a consumer, a projection */
    ARCHV.renderCard = function(id, icon, name, tooltip, extra) {
        return '<div class="archv-card" id="' + id + '"' + ARCHV.tooltipAttr(id, tooltip) + '>' +
            '<span>' + icon + '</span><span>' + name + '</span>' + (extra || '') + '</div>';
    };

    /* The legend lists the arrows this flow really draws, so it cannot drift from the steps */
    ARCHV.renderLegend = function(steps, labels) {
        var used = new Set();
        ARCHV._buildFrames(steps).forEach(function(frame) {
            frame.forEach(function(entry) { if (entry.fromId) used.add(entry.kind); });
        });
        return '<div class="archv-flow-legend">' +
            Object.keys(LEGEND).filter(function(kind) { return used.has(kind); }).map(function(kind) {
                var label = (labels && labels[kind]) || LEGEND[kind];
                return '<div class="legend-item"><span class="legend-line flow-kind-' + kind + '"></span> ' +
                    ARCHV.text(label[0], label[1]) + '</div>';
            }).join('') +
            '</div>';
    };

    /* ===== Flow Model =====
     * A frame is what happens at one moment: a step and the `parallel` steps right after it (3a, 3b, 3c).
     */
    ARCHV._buildFrames = function(steps) {
        var frames = [];
        steps.forEach(function(step) {
            if (step.parallel && frames.length) frames[frames.length - 1].push(step);
            else frames.push([step]);
        });
        return frames.map(function(frame, f) {
            var previous = f > 0 ? frames[f - 1][frames[f - 1].length - 1].elementId : null;
            return frame.map(function(step, k) {
                return {
                    step: step,
                    label: (f + 1) + (frame.length > 1 ? String.fromCharCode(97 + k) : ''),
                    kind: step.arrowKind || KIND_BY_LOG_TYPE[step.logType] || 'sync',
                    fromId: step.noArrowFromPrev ? null : (step.arrowFromId || previous)
                };
            });
        });
    };

    ARCHV._openFlow = function(steps, options) {
        ARCHV.clearCanvas();
        ARCHV.state.flow = {
            steps: steps,
            frames: ARCHV._buildFrames(steps),
            options: options,
            painted: 0,
            logMarks: [],
            requestId: ++ARCHV.state.requestId
        };
        ARCHV.updateStats();
        ARCHV.log('REQUEST', 'R' + ARCHV.state.flow.requestId + ': ' + options.requestLabel);
    };

    /* ===== Painting ===== */
    function removeAll(selector) {
        document.querySelectorAll(selector).forEach(function(el) { el.remove(); });
    }

    /* The steps lit a moment ago become visited */
    ARCHV._settle = function() {
        document.querySelectorAll('#archv-canvas .archv-active').forEach(function(el) {
            el.classList.replace('archv-active', 'archv-visited');
        });
        removeAll('.archv-step-indicator');
        ARCHV._ink.plates = [];
    };

    ARCHV._paintFrame = function(index, silent) {
        var flow = ARCHV.state.flow;
        ARCHV._settle();
        /* A silent repaint writes nothing to the log, so the mark of the frame stays where its lines begin */
        if (!silent) flow.logMarks[index] = ARCHV._logLength();
        flow.frames[index].forEach(function(entry) {
            var step = entry.step;
            [step.elementId].concat(step.alsoIds || []).forEach(function(id) {
                byId(id).classList.remove('archv-visited');
                byId(id).classList.add('archv-active');
            });
            if (step.layerId) byId(step.layerId).classList.add('archv-layer-active');
            Object.keys(step.texts || {}).forEach(function(id) { setText(byId(id), step.texts[id]); });
            ARCHV._drawMark(entry);
            if (!silent) {
                ARCHV.log(step.logType, ARCHV.text('ui.log.step', 'Step ' + entry.label, { n: entry.label }) +
                    ': ' + step.label + ' — ' + ARCHV.translateLogText(step.description));
            }
        });
        /* The labels come last: each looks for a place that the badges of the whole frame have left free */
        flow.frames[index].forEach(ARCHV._showIndicator);
        flow.painted = index + 1;
        ARCHV.updateStats();
        ARCHV._followActive(byId(flow.frames[index][0].step.elementId));
    };

    /* A step may change a label on the diagram (the state of a saga); clearing the canvas puts it back */
    function setText(el, text) {
        if (!el.hasAttribute('data-initial-text')) el.setAttribute('data-initial-text', el.textContent);
        el.textContent = text;
        ARCHV._ink.boxes = null;
    }

    ARCHV._showIndicator = function(entry) {
        var indicator = document.createElement('div');
        indicator.className = 'archv-step-indicator';
        indicator.textContent = entry.label + '. ' + ARCHV._logTypeLabel(entry.step.logType) + ': ' + entry.step.label;
        byId(entry.step.elementId).appendChild(indicator);
        ARCHV._placeIndicator(indicator);
    };

    /* The label of a step hangs over its component or under it, slides along it as far as its pointer, which
     * stays at the label's end by then, still stands on the component, and may step a line or two away from it,
     * over a caption or the database of a service. Of those places it takes the one that covers the least: a badge
     * or another label first of all, then a component, a caption, an arrow. Stepping away costs less than
     * covering any of them; over the component, close to it and centred wins a tie. */
    ARCHV._placeIndicator = function(indicator) {
        var ink = ARCHV._obstacles();
        var host = indicator.parentElement;
        var stage = byId('viz-stage').getBoundingClientRect();
        var reach = Math.max(Math.floor((indicator.offsetWidth + host.offsetWidth) / 2) - 20, 0);
        var best = null;

        indicator.style.removeProperty('--archv-shift');
        indicator.style.removeProperty('--archv-lift');
        [false, true].forEach(function(below) {
            indicator.classList.toggle('is-below', below);
            var rest = restingRect(indicator);
            LABEL_LIFTS.forEach(function(lift) {
                var rise = (below ? lift : -lift) * rest.scale;
                for (var shift = 0; shift <= reach; shift += 10) {
                    [shift, -shift].slice(0, shift ? 2 : 1).forEach(function(by) {
                        var rect = {
                            left: rest.left - stage.left + by * rest.scale,
                            right: rest.right - stage.left + by * rest.scale,
                            top: rest.top - stage.top + rise, bottom: rest.bottom - stage.top + rise
                        };
                        var cost = ARCHV._plateCost(rect, host) + (below ? 3 : 0) + lift * 0.6 + shift * 0.02;
                        if (!best || cost < best.cost) {
                            best = { below: below, shift: by, lift: lift, rect: rect, cost: cost };
                        }
                    });
                }
            });
        });
        indicator.classList.toggle('is-below', best.below);
        if (best.shift) indicator.style.setProperty('--archv-shift', best.shift + 'px');
        if (best.lift) indicator.style.setProperty('--archv-lift', best.lift + 'px');
        ink.plates.push({ el: indicator, rect: best.rect });
    };

    /* What a label standing at `rect` would cover. Leaving the stage costs more than anything on it:
     * the area clips whatever sticks out of it */
    ARCHV._plateCost = function(rect, host) {
        var ink = ARCHV._ink;
        var stage = byId('viz-stage');
        var cost = 0;
        if (rect.left < 4 || rect.right > stage.clientWidth - 4) cost += 1000;
        if (rect.top < 2 || rect.bottom > stage.clientHeight - 2) cost += 500;
        ink.badges.forEach(function(badge) { if (inside(rect, badge, BADGE_RADIUS + 1)) cost += 100; });
        ink.plates.forEach(function(plate) { if (overlap(rect, plate.rect, 2)) cost += 100; });
        ink.boxes.forEach(function(box) {
            var related = box.el === host || box.el.contains(host) || host.contains(box.el);
            if (!related && overlap(rect, box, -2)) cost += 70;
        });
        ink.captions.forEach(function(caption) { if (overlap(rect, caption, 1)) cost += 60; });
        ink.curves.forEach(function(curve) {
            if (curve.some(function(point) { return inside(rect, point, 1); })) cost += 40;
        });
        return cost;
    };

    /* A tooltip hangs centred over its component. One that would stick out of a side edge of the box is moved
     * back inside, its pointer staying over the component: the area clips what leaves it and scrolls sideways
     * for what is wider than the stage. */
    ARCHV._keepInside = function(label, box) {
        label.style.removeProperty('--archv-shift');
        var rect = restingRect(label);
        var bounds = box.getBoundingClientRect();
        var gap = 4;
        var shift = Math.max(bounds.left + gap - rect.left, 0) || Math.min(bounds.right - gap - rect.right, 0);
        if (shift) label.style.setProperty('--archv-shift', Math.round(shift / rect.scale) + 'px');
    };

    /* Where a label comes to rest. A component that has just been lit is still growing to its scale,
     * and its label grows with it: what is measured now is not where the label ends up. */
    function restingRect(label) {
        var host = label.parentElement;
        var box = host.getBoundingClientRect();
        var cx = (box.left + box.right) / 2;
        var cy = (box.top + box.bottom) / 2;
        var rect = label.getBoundingClientRect();
        var scale = restingScale(host);
        var grow = scale / scaleOf(getComputedStyle(host).transform);
        return {
            left: cx + (rect.left - cx) * grow,
            right: cx + (rect.right - cx) * grow,
            top: cy + (rect.top - cy) * grow,
            bottom: cy + (rect.bottom - cy) * grow,
            scale: scale
        };
    }

    /* The scale an element is heading for: the last frame of its transition, or what it has when none is running */
    function restingScale(el) {
        var growing = el.getAnimations().filter(function(a) { return a.transitionProperty === 'transform'; })[0];
        var frames = growing ? growing.effect.getKeyframes() : [];
        return scaleOf(frames.length ? frames[frames.length - 1].transform : getComputedStyle(el).transform);
    }

    function scaleOf(transform) {
        return transform && transform !== 'none' ? new DOMMatrix(transform).a : 1;
    }

    /* On a narrow screen the diagram scrolls sideways: keep the active step in sight */
    ARCHV._followActive = function(el) {
        var area = byId('viz-area');
        if (area.scrollWidth <= area.clientWidth) return;
        var rect = el.getBoundingClientRect();
        var areaRect = area.getBoundingClientRect();
        var label = Array.from(el.children).filter(function(child) {
            return child.classList.contains('archv-step-indicator');
        })[0];
        var left = rect.left;
        var right = rect.right;
        if (label) {
            /* The label may stand to a side of its component. The two are shown together; where the screen
             * is too narrow for both, the label is the one to read */
            var plate = restingRect(label);
            left = Math.min(left, plate.left);
            right = Math.max(right, plate.right);
            if (right - left > areaRect.width) {
                left = plate.left;
                right = plate.right;
            }
        }
        area.scrollLeft += (left + right) / 2 - areaRect.left - areaRect.width / 2;
    };

    ARCHV._clearMarks = function() {
        byId('archv-svg-layer').replaceChildren();
        ARCHV._ink = newInk();
    };

    ARCHV._clearPaint = function() {
        ARCHV._clearMarks();
        removeAll('.archv-step-indicator');
        document.querySelectorAll('.archv-active, .archv-visited, .archv-layer-active').forEach(function(el) {
            el.classList.remove('archv-active', 'archv-visited', 'archv-layer-active');
        });
        document.querySelectorAll('[data-initial-text]').forEach(function(el) {
            el.textContent = el.getAttribute('data-initial-text');
            el.removeAttribute('data-initial-text');
        });
    };

    /* Stops whatever is playing and wipes its traces off the diagram */
    ARCHV.clearCanvas = function() {
        ARCHV._stopRun();
        ARCHV.state.flow = null;
        ARCHV._clearPaint();
        ARCHV.updateStats();
    };

    /* The marks are laid out in pixels, so a resized diagram needs them again: arrows, numbers and step labels */
    ARCHV.redrawMarks = function() {
        var flow = ARCHV.state.flow;
        if (!flow) return;
        var labels = ARCHV._ink.plates.map(function(plate) { return plate.el; });
        ARCHV._clearMarks();
        flow.frames.slice(0, flow.painted).forEach(function(frame) { frame.forEach(ARCHV._drawMark); });
        /* In the order the frame put them up, so two labels of one frame do not swap places */
        labels.forEach(ARCHV._placeIndicator);
    };

    /* ===== What Is Drawn, and What It Keeps Clear Of =====
     * badges, curves and plates are the marks on the canvas: the numbers, the arrows (as points along them) and
     * the labels of the current frame, each with the place it took. marks is where every arrow and number of
     * the flow goes, drawn or not yet.
     * boxes and captions are the diagram itself. The last three are worked out when first asked for.
     */
    function newInk() {
        return { badges: [], curves: [], plates: [], marks: null, boxes: null, captions: null };
    }

    ARCHV._ink = newInk();

    /* A component is a box. Every other text is a caption and is measured by its letters: the name of a layer
     * is a line across the whole layer, and only its words are in the way. */
    ARCHV._obstacles = function() {
        var ink = ARCHV._ink;
        if (ink.boxes) return ink;
        var canvas = byId('archv-canvas');
        var stage = byId('viz-stage').getBoundingClientRect();
        var walker = document.createTreeWalker(canvas, NodeFilter.SHOW_TEXT);
        var range = document.createRange();
        ink.boxes = Array.from(canvas.querySelectorAll('[data-tooltip]')).map(function(el) {
            var box = ARCHV._box(el);
            box.el = el;
            return box;
        });
        ink.captions = [];
        for (var node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.nodeValue.trim() || node.parentElement.closest('[data-tooltip], .archv-step-indicator')) continue;
            range.selectNodeContents(node);
            Array.from(range.getClientRects()).forEach(function(rect) {
                if (!rect.width || !rect.height) return;
                ink.captions.push({
                    left: rect.left - stage.left, right: rect.right - stage.left,
                    top: rect.top - stage.top, bottom: rect.bottom - stage.top
                });
            });
        }
        return ink;
    };

    function inside(rect, point, pad) {
        return point.x > rect.left - pad && point.x < rect.right + pad &&
            point.y > rect.top - pad && point.y < rect.bottom + pad;
    }

    function overlap(a, b, pad) {
        return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
    }

    /* ===== Arrows and Badges ===== */
    function svgNode(name, attrs, parent) {
        var node = document.createElementNS(SVG_NS, name);
        Object.keys(attrs).forEach(function(key) { node.setAttribute(key, attrs[key]); });
        parent.appendChild(node);
        return node;
    }

    /* Layout box relative to the stage; built from the centre, so a scaled (active) element measures as usual */
    ARCHV._box = function(el) {
        var stage = byId('viz-stage').getBoundingClientRect();
        var rect = el.getBoundingClientRect();
        var x = rect.left + rect.width / 2 - stage.left;
        var y = rect.top + rect.height / 2 - stage.top;
        var hw = el.offsetWidth / 2;
        var hh = el.offsetHeight / 2;
        return { x: x, y: y, width: hw * 2, left: x - hw, right: x + hw, top: y - hh, bottom: y + hh };
    };

    /* The point inside a box an arrow aims at: its centre, or for a bar the spot level with `level` */
    ARCHV._anchor = function(box, level, offset) {
        if (offset) return { x: box.x + offset * box.width, y: box.y };
        if (box.width < BAR_WIDTH) return { x: box.x, y: box.y };
        return { x: Math.min(Math.max(level, box.left + 24), box.right - 24), y: box.y };
    };

    /* Where the line from `start` (inside the box) towards `end` leaves the box */
    ARCHV._exitPoint = function(box, start, end) {
        var dx = end.x - start.x;
        var dy = end.y - start.y;
        var t = 1;
        if (dx) t = Math.min(t, ((dx > 0 ? box.right + ARROW_PAD : box.left - ARROW_PAD) - start.x) / dx);
        if (dy) t = Math.min(t, ((dy > 0 ? box.bottom + ARROW_PAD : box.top - ARROW_PAD) - start.y) / dy);
        return { x: start.x + dx * t, y: start.y + dy * t };
    };

    /* ===== Laying Out the Marks =====
     * The marks of a flow are laid out all at once, before the first of them is drawn. The arrows go first,
     * each keeping clear of the diagram and of the arrows before it; then the numbers on them — and a number
     * knows every arrow of the flow, those of later steps too, so nothing has to move when the next step comes.
     */
    ARCHV._layout = function() {
        var ink = ARCHV._ink;
        if (ink.marks) return ink.marks;
        var entries = ARCHV.state.flow.frames.reduce(function(all, frame) { return all.concat(frame); }, []);
        var beside = function(entry) {
            return ARCHV._besideElement(byId(entry.step.elementId), entry.step.badgePosition);
        };
        /* A step with no arrow has its number beside its component: a place known before anything is drawn */
        var plan = {
            curves: [], lanes: {},
            badges: entries.filter(function(entry) { return !entry.fromId; }).map(beside)
        };
        ink.marks = new Map();
        entries.forEach(function(entry) {
            var route = entry.fromId ? ARCHV._route(entry, plan) : null;
            var mark = { route: route, spot: route && route.dist >= 28 ? null : beside(entry) };
            if (route) plan.curves.push(route.points);
            if (route && mark.spot) plan.badges.push(mark.spot);
            ink.marks.set(entry, mark);
        });
        entries.forEach(function(entry) {
            var mark = ink.marks.get(entry);
            if (mark.spot) return;
            mark.spot = ARCHV._freeSpot(mark.route, plan);
            plan.badges.push(mark.spot);
        });
        return ink.marks;
    };

    ARCHV._drawMark = function(entry) {
        var mark = ARCHV._layout().get(entry);
        var route = mark.route;
        if (route) {
            var attrs = {
                d: ['M', route.a.x, route.a.y, 'Q', route.control.x, route.control.y, route.b.x, route.b.y].join(' '),
                'class': 'flow-arrow flow-kind-' + entry.kind,
                'marker-end': 'url(#' + ARCHV._marker(entry.kind) + ')'
            };
            if (entry.step.arrowBoth) attrs['marker-start'] = attrs['marker-end'];
            svgNode('path', attrs, byId('archv-svg-layer'));
            ARCHV._ink.curves.push(route.points);
        }
        ARCHV._drawBadge(mark.spot, entry);
    };

    /* The way the arrow of a step takes. `plan` holds what is laid out so far */
    ARCHV._route = function(entry, plan) {
        var step = entry.step;
        var toId = step.arrowToId || step.elementId;
        var ends = [byId(entry.fromId), byId(toId)];
        var fromBox = ARCHV._box(ends[0]);
        var toBox = ARCHV._box(ends[1]);
        var align = step.arrowAlignId ? ARCHV._box(byId(step.arrowAlignId)).x : null;
        var aimAt = function(fromOffset, toOffset) {
            return [
                ARCHV._anchor(fromBox, align === null ? toBox.x : align, fromOffset),
                ARCHV._anchor(toBox, align === null ? fromBox.x : align, toOffset)
            ];
        };

        /* Repeated calls along one lane fan out instead of covering each other */
        var plain = aimAt(step.arrowFromOffset, step.arrowToOffset);
        var lane = [entry.fromId, toId, Math.round(plain[0].x / 30), Math.round(plain[1].x / 30)].join('>');
        var repeat = plan.lanes[lane] = (plan.lanes[lane] || 0) + 1;
        var written = step.arrowBow !== undefined;

        /* One way from box to box: the spots on them the arrow aims at, how far it bows and where it bows most */
        var route = function(aim, skew, bow) {
            var a = ARCHV._exitPoint(fromBox, aim[0], aim[1]);
            var b = ARCHV._exitPoint(toBox, aim[1], aim[0]);
            var dx = b.x - a.x;
            var dy = b.y - a.y;
            var dist = Math.hypot(dx, dy) || 1;
            var bend = written
                ? step.arrowBow * 2
                : Math.min(Math.max(dist * 0.25, 22), 80) * (1 + 0.8 * (repeat - 1)) * bow;
            var control = {
                x: (a.x + b.x) / 2 - dy / dist * bend + dx * skew,
                y: (a.y + b.y) / 2 + dx / dist * bend + dy * skew
            };
            return { a: a, b: b, control: control, dist: dist, points: curvePoints(a, control, b) };
        };

        /* What a step spells out is its author's choice: a bow, or the spots the arrow joins. The rest is tried
         * in order — the middles of the boxes first, an even bow first, the usual one first — and the arrow takes
         * the first way that crosses nothing or, where every way crosses something, the one that crosses the least */
        var aims = written || step.arrowFromOffset !== undefined || step.arrowToOffset !== undefined || align !== null
            ? [plain]
            : AIMS.filter(function(aim) {
                return !(aim[0] && fromBox.width >= BAR_WIDTH) && !(aim[1] && toBox.width >= BAR_WIDTH);
            }).map(function(aim) { return aimAt(aim[0], aim[1]); });
        var chosen = null;
        aims.some(function(aim) {
            return (written ? [0] : SKEWS).some(function(skew) {
                return (written ? [1] : BOWS).some(function(bow) {
                    var next = route(aim, skew, bow);
                    next.cost = ARCHV._curveCost(next.points, ends, plan, chosen ? chosen.cost : Infinity);
                    if (!chosen || next.cost < chosen.cost) chosen = next;
                    return !chosen.cost;
                });
            });
        });
        return chosen;
    };

    function curvePoints(a, control, b) {
        var count = Math.max(Math.ceil((Math.hypot(control.x - a.x, control.y - a.y) +
            Math.hypot(b.x - control.x, b.y - control.y)) / CURVE_STEP), 8);
        var points = [];
        for (var i = 0; i <= count; i++) {
            var t = i / count;
            points.push({
                x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * control.x + t * t * b.x,
                y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * control.y + t * t * b.y
            });
        }
        return points;
    }

    /* What a curve runs over. A component weighs the most; a caption, a badge and an arrow it would lie along
     * weigh the same; leaving the stage is the last thing an arrow does. `ends` are the two elements it joins,
     * `plan` what is laid out so far; a curve that already costs `limit` is no better than the one in hand,
     * and is not looked at further */
    ARCHV._curveCost = function(points, ends, plan, limit) {
        var ink = ARCHV._obstacles();
        var stage = byId('viz-stage');
        var first = points[0];
        var last = points[points.length - 1];
        var crossed = function(rects, pad) {
            return rects.filter(function(rect) {
                return points.some(function(point) { return inside(rect, point, pad); });
            }).length;
        };
        var boxes = ink.boxes.filter(function(box) {
            var joined = ends.some(function(el) {
                return el === box.el || el.contains(box.el) || box.el.contains(el);
            });
            return !joined && !inside(box, first, 0) && !inside(box, last, 0);
        });
        var badges = plan.badges.filter(function(badge) {
            return points.some(function(point) {
                return Math.hypot(point.x - badge.x, point.y - badge.y) < BADGE_RADIUS + 3;
            });
        }).length;
        var outside = points.some(function(point) {
            return point.x < 4 || point.y < 4 || point.x > stage.clientWidth - 4 || point.y > stage.clientHeight - 4;
        });
        var cost = crossed(boxes, 3) * 100 + (crossed(ink.captions, 3) + badges) * 60 + (outside ? 150 : 0);
        if (cost >= limit) return cost;
        /* Two arrows that only cross share a point or two; one that lies along another shares half of itself */
        var probes = points.filter(function(point, i) { return i % 4 === 0; });
        var along = plan.curves.filter(function(curve) {
            return probes.filter(function(probe) {
                return curve.some(function(point) { return Math.hypot(point.x - probe.x, point.y - probe.y) < 5; });
            }).length > probes.length / 2;
        }).length;
        return cost + along * 60;
    };

    ARCHV._marker = function(kind) {
        var id = 'archv-arrowhead-' + kind;
        if (!byId(id)) {
            var marker = svgNode('marker', {
                id: id, markerWidth: 8, markerHeight: 6, refX: 8, refY: 3, orient: 'auto-start-reverse'
            }, svgNode('defs', {}, byId('archv-svg-layer')));
            svgNode('polygon', { points: '0 0, 8 3, 0 6', 'class': 'flow-arrow-head flow-kind-' + kind }, marker);
        }
        return id;
    };

    ARCHV._besideElement = function(el, position) {
        var box = ARCHV._box(el);
        var gap = BADGE_RADIUS + 4;
        if (position === 'top') return { x: box.x, y: box.top - gap };
        if (position === 'right') return { x: box.right + gap, y: box.y };
        return { x: box.left - gap, y: box.y };
    };

    /* Near the arrowhead when there is room, otherwise the spot on the curve furthest from the other badges.
     * A spot on another arrow is worse than any free one, and a spot over a component or a caption is the last resort
     */
    ARCHV._freeSpot = function(route, plan) {
        var ink = ARCHV._obstacles();
        var a = route.a;
        var control = route.control;
        var b = route.b;
        var best = null;
        [0.7, 0.6, 0.5, 0.4, 0.3, 0.8, 0.2, 0.65, 0.55, 0.45, 0.35, 0.75, 0.25].some(function(t) {
            var spot = {
                x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * control.x + t * t * b.x,
                y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * control.y + t * t * b.y
            };
            spot.room = plan.badges.reduce(function(room, badge) {
                return Math.min(room, Math.hypot(badge.x - spot.x, badge.y - spot.y));
            }, Math.hypot(b.x - spot.x, b.y - spot.y));
            var covers = ink.boxes.some(function(box) { return inside(box, spot, 4); }) ||
                ink.captions.some(function(caption) { return inside(caption, spot, BADGE_RADIUS + 1); });
            var onArrow = plan.curves.some(function(curve) {
                return curve !== route.points && curve.some(function(point) {
                    return Math.hypot(point.x - spot.x, point.y - spot.y) < BADGE_RADIUS + 2;
                });
            });
            if (covers) spot.room = Math.min(spot.room / 10, 1);
            else if (onArrow) spot.room = Math.min(spot.room / 2, BADGE_CLEARANCE / 2);
            if (!best || spot.room > best.room) best = spot;
            return spot.room >= BADGE_CLEARANCE;
        });
        return best;
    };

    ARCHV._drawBadge = function(spot, entry) {
        var svg = byId('archv-svg-layer');
        ARCHV._ink.badges.push(spot);
        svgNode('circle', {
            cx: spot.x, cy: spot.y, r: BADGE_RADIUS, 'class': 'flow-step-bg flow-kind-' + entry.kind
        }, svg);
        svgNode('text', {
            x: spot.x, y: spot.y, 'class': 'flow-step-num flow-kind-' + entry.kind + (String(entry.label).length > 2 ? ' is-long' : '')
        }, svg).textContent = entry.label;
    };

    /* ===== Running a Flow ===== */
    ARCHV.sleep = async function(ms, token) {
        await new Promise(function(resolve) { setTimeout(resolve, ms); });
        while (ARCHV.state.paused && token === ARCHV.state.runToken) {
            await new Promise(function(resolve) { ARCHV.state.pauseWaiters.push(resolve); });
        }
    };

    ARCHV._wake = function() {
        ARCHV.state.pauseWaiters.splice(0).forEach(function(resolve) { resolve(); });
    };

    ARCHV.pause = function() {
        ARCHV.state.paused = true;
        ARCHV.syncControls();
    };

    ARCHV.resume = function() {
        ARCHV.state.paused = false;
        ARCHV._wake();
        ARCHV.syncControls();
    };

    /* Whatever loop is still sleeping wakes up to a newer token and leaves without touching the canvas */
    ARCHV._stopRun = function() {
        ARCHV.state.runToken++;
        ARCHV.state.running = false;
        ARCHV.resume();
    };

    ARCHV.animateFlow = async function(steps, options) {
        if (ARCHV.state.running) {
            ARCHV.resume();
            return;
        }
        if (ARCHV.stepMode.active) {
            ARCHV.exitStepMode();
            ARCHV.clearLog();
        }
        ARCHV._openFlow(steps, options);

        var state = ARCHV.state;
        var token = state.runToken;
        var flow = state.flow;
        var startTime = performance.now();
        state.running = true;
        ARCHV.syncControls();

        for (var i = 0; i < flow.frames.length; i++) {
            ARCHV._paintFrame(i);
            await ARCHV.sleep(state.stepDelay, token);
            if (token !== state.runToken) return;
        }

        ARCHV._settle();
        var elapsed = Math.round(performance.now() - startTime);
        ARCHV.log('RESPONSE', 'R' + flow.requestId + ': ' + ARCHV.text('ui.log.flow_completed',
            'Flow completed in ' + elapsed + 'ms (' + steps.length + ' steps)', { time: elapsed, steps: steps.length }));
        state.running = false;
        ARCHV.syncControls();
    };

    /* ===== Step Mode ===== */
    ARCHV.startStepMode = function(steps, options) {
        ARCHV.clearLog();
        ARCHV._openFlow(steps, options);
        ARCHV.stepMode.active = true;
        ARCHV.syncControls();
    };

    /* A paused animation goes on by hand from the frame it stopped at */
    ARCHV.switchToStepMode = function() {
        ARCHV._stopRun();
        ARCHV.stepMode.active = true;
        ARCHV.log('FLOW', ARCHV.text('ui.log.step_mode', 'Switched to step mode at step ' + ARCHV.state.flow.painted,
            { step: ARCHV.state.flow.painted }));
        ARCHV.syncControls();
    };

    ARCHV.stepForward = function() {
        var flow = ARCHV.state.flow;
        if (!ARCHV.stepMode.active || flow.painted >= flow.frames.length) return;
        ARCHV._paintFrame(flow.painted);
        if (flow.painted === flow.frames.length) {
            ARCHV.log('RESPONSE', 'R' + flow.requestId + ': ' + ARCHV.text('ui.log.flow_completed_steps',
                'Flow completed (' + flow.steps.length + ' steps)', { steps: flow.steps.length }));
        }
        ARCHV.syncControls();
    };

    ARCHV.stepBack = function() {
        var flow = ARCHV.state.flow;
        if (!ARCHV.stepMode.active || !flow.painted) return;
        var target = flow.painted - 1;
        ARCHV._truncateLog(flow.logMarks[target]);
        ARCHV._clearPaint();
        flow.painted = 0;
        for (var i = 0; i < target; i++) ARCHV._paintFrame(i, true);
        ARCHV.updateStats();
        ARCHV.syncControls();
    };

    ARCHV.exitStepMode = function() {
        ARCHV.stepMode.active = false;
        ARCHV.clearCanvas();
    };

    /* ===== Controls: one place that knows how the buttons look in every state ===== */
    /* The label keeps its data-i18n, so switching the language relabels the button too */
    function setButton(btn, icon, key, fallback) {
        btn.innerHTML = icon + ' <span data-i18n="' + key + '">' + ARCHV.text(key, fallback) + '</span>';
    }

    ARCHV.syncControls = function() {
        var state = ARCHV.state;
        var stepping = ARCHV.stepMode.active;
        var pauseBtn = byId('btn-pause');
        var stepBtn = byId('btn-step-mode');
        var backBtn = byId('btn-step-back');
        var fwdBtn = byId('btn-step-fwd');

        pauseBtn.disabled = !state.running;
        if (state.paused) setButton(pauseBtn, '&#x25B6;', 'ui.btn.resume', 'Resume');
        else setButton(pauseBtn, '&#x23F8;', 'ui.btn.pause', 'Pause');

        stepBtn.classList.toggle('active', stepping);
        if (stepping) setButton(stepBtn, '&#x23F9;', 'ui.btn.exit_steps', 'Exit Steps');
        else setButton(stepBtn, '&#x23ED;', 'ui.btn.step_mode', 'Step Mode');

        backBtn.hidden = fwdBtn.hidden = !stepping;
        backBtn.disabled = !stepping || !state.flow.painted;
        fwdBtn.disabled = !stepping || state.flow.painted >= state.flow.frames.length;
    };

    /* ===== Panels ===== */
    function setCollapsible(panelId, html) {
        var panel = byId(panelId);
        panel.hidden = !html;
        byId(panelId + '-body').innerHTML = html;
        byId(panelId + '-body').classList.remove('expanded');
        byId(panelId + '-toggle').setAttribute('aria-expanded', 'false');
    }

    function renderList(tag, cls, items) {
        return items.map(function(item) { return '<' + tag + ' class="' + cls + '">' + item + '</' + tag + '>'; }).join('');
    }

    ARCHV.showDetails = function(archId, modeId) {
        var details = ARCHV[archId].details[modeId];
        var prefix = archId + '.details.' + modeId;

        setCollapsible('pattern-details',
            '<div class="pattern-details-section">' +
                '<div class="pattern-details-section-title">' + ARCHV.text('ui.details.principles', 'Principles') + '</div>' +
                '<ul class="pattern-details-list">' +
                    renderList('li', 'pattern-principle', I18N.ta(prefix + '.principles', details.principles)) +
                '</ul>' +
            '</div>' +
            '<div class="pattern-details-section">' +
                '<div class="pattern-details-section-title">' + ARCHV.text('ui.details.concepts', 'Key Concepts') + '</div>' +
                '<div class="pattern-concepts-grid">' +
                    I18N.to(prefix + '.concepts', details.concepts).map(function(concept) {
                        return '<div class="pattern-concept">' +
                            '<span class="pattern-concept-term">' + concept.term + '</span>' +
                            '<span class="pattern-concept-def">' + concept.definition + '</span>' +
                            '</div>';
                    }).join('') +
                '</div>' +
            '</div>');

        var tradeoffs = details.tradeoffs;
        setCollapsible('pattern-tradeoffs',
            '<div class="tradeoffs-grid">' +
                '<div class="tradeoffs-col">' +
                    '<div class="tradeoffs-col-title pros">&#x2705; ' + ARCHV.text('ui.tradeoffs.pros', 'Pros') + '</div>' +
                    renderList('div', 'tradeoffs-item pro', I18N.ta(prefix + '.tradeoffs.pros', tradeoffs.pros)) +
                '</div>' +
                '<div class="tradeoffs-col">' +
                    '<div class="tradeoffs-col-title cons">&#x274C; ' + ARCHV.text('ui.tradeoffs.cons', 'Cons') + '</div>' +
                    renderList('div', 'tradeoffs-item con', I18N.ta(prefix + '.tradeoffs.cons', tradeoffs.cons)) +
                '</div>' +
            '</div>' +
            '<div class="tradeoffs-when">' +
                '<div class="tradeoffs-when-title">' + ARCHV.text('ui.tradeoffs.when', 'When to Use') + '</div>' +
                ARCHV.text(prefix + '.tradeoffs.whenToUse', tradeoffs.whenToUse) +
            '</div>');
    };

    /* depRules is one list for the whole architecture, or an object of lists keyed by mode */
    ARCHV.rulesFor = function(archId, modeId) {
        var rules = ARCHV[archId].depRules;
        return Array.isArray(rules) ? rules : rules[modeId];
    };

    ARCHV.showDependencyRules = function(rules) {
        byId('dep-rules-body').innerHTML = rules.map(function(rule) {
            return '<div class="dep-rule ' + (rule.allowed ? 'allowed' : 'forbidden') + '">' +
                '<span class="dep-rule-icon">' + (rule.allowed ? '&#x2705;' : '&#x274C;') + '</span>' +
                '<span>' + rule.from + ' &#x2192; ' + rule.to + '</span>' +
                '</div>';
        }).join('');
    };
})();
