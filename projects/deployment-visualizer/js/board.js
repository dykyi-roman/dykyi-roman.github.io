/* ===== Board: one SVG diagram — pipeline rail, router, app instances, backing services ===== */

DV.board = (function() {
    'use strict';

    /* ----- Geometry (viewBox units) ----- */
    var W = 1000, H = 540;
    var CY = 263;                                   /* the axis users — router — fleet — I/O hub */
    var RAIL = { y: 44, x0: 60, x1: 870, exitX: 950, labelY: 70, charW: 5.8 };
    var USERS = { x: 16, y: CY - 48, w: 112, h: 96 };
    var ROUTER = { x: 186, y: CY - 52, w: 160, h: 104, bar: 124 };
    var FLEET = { x: 404, w: 240 };
    var FLEET_ROWS = {
        1: [{ y: CY - 65, h: 130 }],
        2: [{ y: 118, h: 122 }, { y: 302, h: 122 }]
    };
    var SERVER = { w: 42, h: 46, gap: 14 };
    var HUB_X = 672;
    var SVC = { x: 740, w: 246, h: 100, y: { db: 92, cache: 200, queue: 308, search: 416 } };
    var SVC_IDS = ['db', 'cache', 'queue', 'search'];
    var SVC_ICONS = { db: '🗄', cache: '⚡', queue: '📬', search: '🔎' };

    var STAGE_ICONS = {
        'build': '🔨', 'stop': '🛑', 'start': '▶', 'migrate': '🔄', 'migrate-expand': '📈',
        'migrate-contract': '📉', 'deploy': '📦', 'health': '🩺', 'smoke': '🧪', 'traffic': '🔀',
        'verify': '🔍', 'toggle': '🚩', 'observe': '📊', 'promote': '⬆', 'mirror': '👥', 'done': '✅',
        'rollback': '↩', 'discard': '🗑'
    };

    /* I/O that means trouble: its particles are red */
    var BAD_IO = ['error', 'lock', 'flush', 'miss'];

    /* What the board shows right now; render() starts it over. */
    var view = null;

    /* ----- Text ----- */
    function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function t(key) { return I18N.t(key); }
    /* A caption is either a language-neutral string ("orders v1") or an i18n key */
    function caption(s) { return /^dv\./.test(s) ? t(s) : s; }

    function byId(id) { return document.getElementById(id); }

    function text(cls, x, y, content, attrs) {
        return '<text class="' + cls + '" x="' + x + '" y="' + y + '"' + (attrs || '') + '>' + esc(content) + '</text>';
    }
    function rect(cls, x, y, w, h, rx, attrs) {
        return '<rect class="' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
            '" rx="' + rx + '"' + (attrs || '') + '/>';
    }

    /* ===== Pipeline Rail ===== */

    /* A label wider than its share of the rail breaks at the space nearest to its middle */
    function stageLabel(id, x, room) {
        var label = t('dv.stage.' + id);
        var lines = [label];
        if (label.length * RAIL.charW > room) {
            var mid = label.length / 2, cut = -1;
            for (var i = label.indexOf(' '); i !== -1; i = label.indexOf(' ', i + 1)) {
                if (cut === -1 || Math.abs(i - mid) < Math.abs(cut - mid)) cut = i;
            }
            if (cut !== -1) lines = [label.slice(0, cut), label.slice(cut + 1)];
        }
        return '<text class="dv-stage-lbl" y="' + RAIL.labelY + '">' + lines.map(function(line, i) {
            return '<tspan x="' + x + '"' + (i ? ' dy="11"' : '') + '>' + esc(line) + '</tspan>';
        }).join('') + '</text>';
    }

    function stageNode(id, x, state, room) {
        return '<g class="dv-stage dv-stage--' + id + ' is-' + state + '" id="dv-stg-' + id + '">' +
            '<circle class="dv-stage-c" cx="' + x + '" cy="' + RAIL.y + '" r="13"/>' +
            text('dv-stage-ic', x, RAIL.y + 5, STAGE_ICONS[id]) +
            stageLabel(id, x, room) + '</g>';
    }

    function railSvg(stages) {
        var step = (RAIL.x1 - RAIL.x0) / (stages.length - 1);
        var top = RAIL.y - 1.5;
        return rect('dv-rail-track', RAIL.x0, top, RAIL.x1 - RAIL.x0, 3, 0) +
            rect('dv-rail-progress', RAIL.x0, top, 0, 3, 0, ' id="dv-rail-progress"') +
            stages.map(function(id, i) {
                view.stageX[id] = RAIL.x0 + i * step;
                return stageNode(id, view.stageX[id], 'pending', step);
            }).join('');
    }

    function markStage(id, state) {
        view.stageState[id] = state;
        byId('dv-stg-' + id).setAttribute('class', 'dv-stage dv-stage--' + id + ' is-' + state);
    }

    /* A stage that is left behind is done — unless it is the one that failed */
    function finish() {
        if (view.stage && view.stageState[view.stage] === 'active') markStage(view.stage, 'done');
    }

    function setStage(id) {
        finish();
        view.stage = id;
        markStage(id, 'active');
        byId('dv-rail-progress').setAttribute('width', view.stageX[id] - RAIL.x0);
    }

    function failStage() {
        markStage(view.stage, 'failed');
        byId('dv-rail-progress').setAttribute('class', 'dv-rail-progress dv-rail-progress--fail');
    }

    /*
     * The way out of a failed pipeline, drawn as an arc from the stage that failed:
     *   rollback — something that was live is taken back;
     *   discard  — nothing was live, an unused environment is thrown away.
     */
    function exitStage(kind) {
        var from = view.stageX[view.stage], x = RAIL.exitX, y = RAIL.y - 15;
        var lift = Math.min(28, (x - from) / 4);
        byId('dv-rail').insertAdjacentHTML('beforeend',
            '<path class="dv-rail-exit" d="M' + from + ',' + y + ' C' + (from + 40) + ',' + (y - lift) + ' ' +
            (x - 40) + ',' + (y - lift) + ' ' + x + ',' + y + '"/>' +
            stageNode(kind, x, 'active', RAIL.exitX - RAIL.x1));
        view.stage = kind;
        view.stageState[kind] = 'active';
    }

    /* ===== Users & Router ===== */
    function usersSvg() {
        var mid = USERS.w / 2;
        return '<g class="dv-node" transform="translate(' + USERS.x + ',' + USERS.y + ')">' +
            rect('dv-node-bg', 0, 0, USERS.w, USERS.h, 10) +
            text('dv-node-glyph', mid, 42, '👥') +
            text('dv-node-title', mid, 66, t('dv.ui.users')) +
            text('dv-node-sub', mid, 83, t('dv.ui.requests')) + '</g>';
    }

    function routerSvg() {
        var mid = ROUTER.w / 2, barX = (ROUTER.w - ROUTER.bar) / 2;
        return '<g class="dv-node dv-node-router" transform="translate(' + ROUTER.x + ',' + ROUTER.y + ')">' +
            rect('dv-node-bg', 0, 0, ROUTER.w, ROUTER.h, 10) +
            text('dv-node-glyph', mid, 32, '🌐') +
            text('dv-node-title', mid, 53, t('dv.ui.router')) +
            '<g class="dv-router-bar">' +
                rect('dv-rt-v1', barX, 63, ROUTER.bar, 15, 3, ' id="dv-rt-v1"') +
                rect('dv-rt-v2', barX, 63, 0, 15, 3, ' id="dv-rt-v2"') +
                text('dv-rt-label', mid, 74, '', ' id="dv-rt-label"') +
            '</g>' +
            '<g id="dv-rt-mirror" style="display:none">' + text('dv-rt-mirror', mid, 94, '⇊ ' + t('dv.ui.mirrored')) + '</g>' +
            '</g>';
    }

    function setTraffic(spec) {
        view.traffic = { v1: spec.v1, v2: spec.v2, mirror: !!spec.mirror };
        var w1 = ROUTER.bar * spec.v1 / 100;
        var v2 = byId('dv-rt-v2');
        byId('dv-rt-v1').setAttribute('width', w1);
        v2.setAttribute('x', (ROUTER.w - ROUTER.bar) / 2 + w1);
        v2.setAttribute('width', ROUTER.bar - w1);
        byId('dv-rt-label').textContent = spec.v1 + '% v1 / ' + spec.v2 + '% v2';
        byId('dv-rt-mirror').style.display = spec.mirror ? '' : 'none';
        syncRoutes();
    }

    /* ===== App Instances ===== */
    function groupBox(i, count) {
        var row = FLEET_ROWS[count][i];
        return { x: FLEET.x, y: row.y, w: FLEET.w, h: row.h, mid: FLEET.x + FLEET.w / 2, cy: row.y + row.h / 2 };
    }

    /* The version a group belongs to; a fleet being replaced in place is of neither */
    function groupVersion(group) {
        if (group.version) return group.version;
        var first = group.instances[0].v;
        return group.instances.every(function(inst) { return inst.v === first; }) ? first : 'mixed';
    }

    function serverSvg(inst, x, y) {
        var mid = x + SERVER.w / 2;
        return '<g class="dv-server dv-server--' + inst.v + ' dv-server--' + inst.h + '">' +
            '<title>' + esc(t('dv.tooltip.health-' + inst.h)) + '</title>' +
            rect('dv-server-bg', x, y, SERVER.w, SERVER.h, 6) +
            text('dv-server-ver', mid, y + 21, inst.v) +
            '<circle class="dv-server-led" cx="' + mid + '" cy="' + (y + 33) + '" r="4.5"/></g>';
    }

    function groupSvg(group, box) {
        var n = group.instances.length;
        var x0 = box.mid - (n * SERVER.w + (n - 1) * SERVER.gap) / 2;
        var y0 = box.y + box.h - SERVER.h - 14;
        return '<g>' + rect('dv-igroup-bg dv-igroup-bg--' + groupVersion(group), box.x, box.y, box.w, box.h, 9) +
            text('dv-igroup-label', box.mid, box.y + 24, t(group.labelKey)) +
            (n ? group.instances.map(function(inst, i) {
                return serverSvg(inst, x0 + i * (SERVER.w + SERVER.gap), y0);
            }).join('') : text('dv-igroup-empty', box.mid, box.cy + 16, '—')) + '</g>';
    }

    function routePath(box) {
        var x = ROUTER.x + ROUTER.w;
        return 'M' + x + ',' + CY + ' C' + (x + 32) + ',' + CY + ' ' + (box.x - 32) + ',' + box.cy + ' ' + (box.x - 6) + ',' + box.cy;
    }

    function setInstances(groups) {
        var count = groups.length;
        view.groups = groups.map(function(group, i) {
            return { version: group.version, instances: group.instances, box: groupBox(i, count) };
        });
        byId('dv-instances').innerHTML = groups.map(function(group, i) {
            return groupSvg(group, view.groups[i].box);
        }).join('');
        byId('dv-routes').innerHTML = view.groups.map(function(group, i) {
            var box = group.box, right = box.x + box.w;
            return '<path class="dv-conn dv-conn--route" id="dv-route-' + i + '" d="' + routePath(box) + '" marker-end="url(#dv-arrow)"/>' +
                '<path class="dv-conn dv-conn--io" d="M' + right + ',' + box.cy + ' L' + HUB_X + ',' + CY + '"/>';
        }).join('');
        syncRoutes();
    }

    /* A connector is lit only while requests travel along it */
    function syncRoutes() {
        if (!view.groups || !view.traffic) return;
        view.groups.forEach(function(group, i) {
            var live = !view.outage && (!group.version || view.traffic[group.version] > 0);
            var mirrored = view.traffic.mirror && group.version === 'v2';
            byId('dv-route-' + i).setAttribute('class', 'dv-conn dv-conn--route' + (live ? ' is-live' : mirrored ? ' is-mirrored' : ''));
        });
    }

    /* ===== Requests ===== */
    function requests() {
        var start = 'M' + (USERS.x + USERS.w) + ',' + CY + ' L' + (ROUTER.x + ROUTER.w) + ',' + CY;
        if (view.outage) return [{ d: start, cls: 'fail', dur: 0.9 }];

        var version = Math.random() * 100 < view.traffic.v1 ? 'v1' : 'v2';
        var group = view.groups.find(function(g) { return g.version === version; }) || view.groups[0];
        var served = group.instances.some(function(inst) { return inst.v === version && inst.h === 'healthy'; });
        var into = function(g) { return routePath(g.box).replace('M', ' L') + ' h40'; };
        var dur = 1.5 + Math.random() * 0.5;
        var list = [{ d: start + into(group), cls: served ? version : 'fail', dur: dur }];
        if (view.traffic.mirror) {
            /* the copy is made by the router, so it leaves when the request gets there */
            list.push({ d: into(view.groups[1]).replace(' L', 'M'), cls: 'mirror', dur: dur * 0.4, delay: dur * 0.6 });
        }
        return list;
    }

    /* ===== Backing Services ===== */

    /* Schema columns per migration phase: cols — what is drawn, mark — the sign after them */
    var DB_PHASES = {
        idle:       { cols: 'v1 v1 v1 v1' },
        running:    { cols: 'run run run run', mark: '🔒' },
        expanded:   { cols: 'v1 v1 v1 v1 new', mark: '+1', tone: 'ok' },
        contracted: { cols: 'v2 v2 v2 v2 gone', mark: '−1', tone: 'ok' },
        applied:    { cols: 'v2 v2 v2 v2', mark: '✓', tone: 'ok' },
        partial:    { cols: 'v2 v2 v1 v1', mark: '✕', tone: 'bad' },
        aborted:    { cols: 'v1 v1 v1 v1', mark: '✕', tone: 'bad' },
        broken:     { cols: 'v2 v2 v2 gone', mark: '⚠', tone: 'bad' },
        restoring:  { cols: 'run run run run', mark: '⏳' },
        restored:   { cols: 'v1 v1 v1 v1', mark: '✓', tone: 'ok' },
        cloning:     { cols: 'v1 v1 v1 v1', clone: 'run', mark: '🔒' },
        cloned:      { cols: 'v1 v1 v1 v1', clone: 'v2', mark: '✓', tone: 'ok' },
        cloneFailed: { cols: 'v1 v1 v1 v1', clone: 'bad', mark: '✕', tone: 'bad' }
    };
    var CACHE_FILL = { warm: 1, mixed: 0.55, warming: 0.5, cold: 0 };
    var CACHE_GRID = { cols: 12, rows: 3 };
    var QUEUE_MAX = 7;

    var services = {
        db: {
            caption: function(s) { return caption(s.schema); },
            mini: function(s) {
                var phase = DB_PHASES[s.phase], x = 0;
                var svg = phase.cols.split(' ').map(function(kind) {
                    var col = rect('dv-col dv-col--' + kind, x, 6, 18, 26, 2);
                    x += 26;
                    return col;
                }).join('');
                if (phase.clone) {
                    svg += '<line class="dv-col-split" x1="' + (x + 2) + '" y1="4" x2="' + (x + 2) + '" y2="34"/>';
                    x += 12;
                    for (var i = 0; i < 4; i++, x += 14) svg += rect('dv-col dv-col--' + phase.clone, x, 12, 10, 20, 2);
                }
                return svg + (phase.mark
                    ? text('dv-mini-mark' + (phase.tone ? ' dv-mark--' + phase.tone : ''), x + 8, 24, phase.mark) : '');
            }
        },
        cache: {
            caption: function(s) { return t('dv.cap.cache.' + s.state) + ' · ' + caption(s.keys); },
            mini: function(s) {
                var total = CACHE_GRID.cols * CACHE_GRID.rows, lit = Math.round(total * CACHE_FILL[s.state]), svg = '';
                for (var i = 0; i < total; i++) {
                    svg += rect('dv-cell dv-cell--' + (i < lit ? 'on' : 'off'),
                        (i % CACHE_GRID.cols) * 13, Math.floor(i / CACHE_GRID.cols) * 11, 10, 8, 1.5);
                }
                return svg;
            }
        },
        queue: {
            caption: function(s) {
                var parts = Object.keys(s.consumers).map(function(who) {
                    return (who === 'shadow' ? t('dv.cap.queue.shadow') : who) + ' ×' + s.consumers[who];
                });
                return parts.length ? parts.join(' + ') : t('dv.cap.queue.none');
            },
            mini: function(s) {
                var shown = Math.min(s.backlog, QUEUE_MAX);
                var svg = rect('dv-q-lane', 0, 9, 208, 18, 3) +
                    '<circle class="dv-q-end" cx="6" cy="18" r="4"/><circle class="dv-q-end" cx="202" cy="18" r="4"/>';
                for (var i = 0; i < shown; i++) {
                    svg += rect('dv-q-msg' + (s.draining ? ' dv-q-msg--drain' : ''), 18 + i * 22, 11, 16, 14, 2);
                }
                if (!s.backlog) svg += text('dv-mini-sub', 104, 21.5, t('dv.cap.queue.empty'));
                else if (s.backlog > shown) svg += text('dv-mini-sub', 184, 21.5, '+' + (s.backlog - shown));
                return svg;
            }
        },
        search: {
            caption: function(s) {
                if (s.note) return t(s.note);
                if (s.alias === 'v2') return 'idx_v2';
                return s.v2 === 'none' ? 'idx_v1' : t('dv.cap.search.' + s.v2);
            },
            mini: function(s) {
                var index = function(v, x) {
                    var cls = s.alias === v ? ' dv-idx--active' : (v === 'v2' && s.v2 === 'none' ? ' dv-idx--none' : '');
                    return '<g class="dv-idx' + cls + '">' + rect('dv-idx-bg', x, 2, 58, 20, 3) +
                        text('dv-idx-t', x + 29, 16, 'idx_' + v) + '</g>';
                };
                return index('v1', 0) + index('v2', 70) + text('dv-idx-alias', 140, 16, 'alias→' + s.alias) +
                    (s.v2 === 'none' ? '' : rect('dv-bar-track', 0, 29, 200, 6, 3) +
                        rect('dv-bar-fill', 0, 29, 2 * s.reindex, 6, 3));
            }
        }
    };

    function serviceSvg(id) {
        return '<g class="dv-svc" id="dv-svc-' + id + '" transform="translate(' + SVC.x + ',' + SVC.y[id] + ')">' +
            '<title>' + esc(t('dv.tooltip.svc-' + id)) + '</title>' +
            rect('dv-svc-bg', 0, 0, SVC.w, SVC.h, 10) +
            rect('dv-svc-edge', 0, 8, 4, SVC.h - 16, 2) +
            text('dv-svc-icon', 16, 29, SVC_ICONS[id]) +
            text('dv-svc-name', 40, 29, t('dv.svc.' + id + '.name')) +
            '<circle class="dv-svc-led" id="dv-led-' + id + '" cx="' + (SVC.w - 16) + '" cy="23" r="5"/>' +
            text('dv-svc-cap', 16, 49, '', ' id="dv-cap-' + id + '"') +
            '<g id="dv-mini-' + id + '" transform="translate(16,58)"></g></g>';
    }

    /* Merges a patch into what the service shows */
    function setService(id, patch) {
        var state = Object.assign(view.services[id] || (view.services[id] = {}), patch);
        byId('dv-svc-' + id).setAttribute('class', 'dv-svc dv-svc--' + state.status);
        byId('dv-cap-' + id).textContent = services[id].caption(state);
        byId('dv-mini-' + id).innerHTML = services[id].mini(state);
    }

    function ioPath(id) {
        var cy = SVC.y[id] + SVC.h / 2;
        return 'M' + HUB_X + ',' + CY + ' C' + (HUB_X + 34) + ',' + CY + ' ' + (HUB_X + 26) + ',' + cy + ' ' + (SVC.x - 6) + ',' + cy;
    }

    /* The LED tells about this step alone: a service the step does not touch goes dark */
    function setIo(patches, quiet) {
        SVC_IDS.forEach(function(id) {
            var io = patches[id] && patches[id].io;
            var led = byId('dv-led-' + id);
            led.setAttribute('class', 'dv-svc-led');
            if (!io) return;
            led.getBoundingClientRect();            /* restarts the CSS animation */
            led.setAttribute('class', 'dv-svc-led dv-led--active dv-led--' + io);
            if (quiet) return;
            var cls = BAD_IO.indexOf(io) === -1 ? 'io-ok' : 'io-bad';
            DV.particles.send([0, 0.2, 0.4].map(function(delay) {
                return { d: ioPath(id) + ' h26', cls: cls, dur: 0.85, delay: delay };
            }));
        });
    }

    /* ===== Feature Flag ===== */

    /* spec — { on, pct }, or null once the flag has been removed from the code */
    function setFlag(spec) {
        var node = byId('dv-flag');
        node.style.display = spec ? '' : 'none';
        if (!spec) return;
        node.setAttribute('class', spec.on ? 'dv-flag--on' : 'dv-flag--off');
        node.innerHTML = '<title>' + esc(t('dv.tooltip.flag')) + '</title>' +
            rect('dv-flag-bg', 0, 0, 222, 40, 8) +
            text('dv-flag-glyph', 14, 26, '🚩') +
            text('dv-flag-name', 36, 25, t('dv.ui.flag')) +
            rect('dv-flag-pill', 122, 9, 44, 22, 11) +
            text('dv-flag-state', 144, 24, spec.on ? 'ON' : 'OFF') +
            text('dv-flag-pct', 210, 25, spec.pct + '%');
    }

    /* ===== Outage ===== */
    function outageSvg() {
        return '<g id="dv-outage" style="display:none">' +
            rect('dv-outage-rect', USERS.x, 88, FLEET.x + FLEET.w - USERS.x, 24, 6) +
            text('dv-outage-text', (USERS.x + FLEET.x + FLEET.w) / 2, 105, '⚠  ' + t('dv.ui.outage')) + '</g>';
    }

    function setOutage(on) {
        view.outage = on;
        byId('dv-outage').style.display = on ? '' : 'none';
        byId('dv-svg').setAttribute('class', on ? 'dv-svg dv-svg--outage' : 'dv-svg');
        syncRoutes();
    }

    /* ===== Render ===== */
    function render(config) {
        view = { stage: null, stageX: {}, stageState: {}, groups: null, traffic: null, outage: false, services: {} };

        var label = t('dv.strategy.' + DV.state.strategy + '.name') + ' — ' +
            t('dv.' + DV.state.strategy + '.mode.' + DV.state.mode + '.name');
        byId('dv-board').innerHTML =
            '<svg class="dv-svg" id="dv-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">' +
            '<defs><marker id="dv-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">' +
                '<path d="M0,0 L6,3 L0,6 Z" class="dv-arrow-head"/></marker></defs>' +
            '<path class="dv-conn" d="M' + (USERS.x + USERS.w) + ',' + CY + ' L' + (ROUTER.x - 6) + ',' + CY + '" marker-end="url(#dv-arrow)"/>' +
            '<g id="dv-routes"></g>' +
            SVC_IDS.map(function(id) {
                return '<path class="dv-conn dv-conn--io" d="' + ioPath(id) + '" marker-end="url(#dv-arrow)"/>';
            }).join('') +
            '<circle class="dv-hub" cx="' + HUB_X + '" cy="' + CY + '" r="3.5"/>' +
            '<g id="dv-particles"></g>' +
            '<g id="dv-rail">' + railSvg(config.stages) + '</g>' +
            usersSvg() + routerSvg() +
            '<g id="dv-instances"></g>' +
            '<g id="dv-flag" style="display:none" transform="translate(' + (FLEET.x + 9) + ',350)"></g>' +
            SVC_IDS.map(serviceSvg).join('') +
            outageSvg() + '</svg>';

        setInstances(config.groups);
        setTraffic(config.traffic);
        setFlag(config.flag || null);
        SVC_IDS.forEach(function(id) { setService(id, config.services[id]); });
        DV.particles.start(requests);
    }

    return {
        render: render,
        setStage: setStage, failStage: failStage, exitStage: exitStage, finish: finish,
        setInstances: setInstances, setTraffic: setTraffic, setFlag: setFlag, setOutage: setOutage,
        setService: setService, setIo: setIo,
        STAGE_ICONS: STAGE_ICONS, DB_PHASES: DB_PHASES, CACHE_FILL: CACHE_FILL
    };
})();
