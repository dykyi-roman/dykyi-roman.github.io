/* ===== Particles: requests and I/O travelling along the connectors (SMIL) ===== */

DV.particles = (function() {
    'use strict';

    var SVGNS = 'http://www.w3.org/2000/svg';
    var MAX_ALIVE = 46;
    var TICK_MS = 480;
    var timer = null;

    function reducedMotion() {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /* p — { d: path, cls: colour modifier, dur: seconds, delay?: seconds } */
    function spawn(p) {
        var layer = document.getElementById('dv-particles');
        if (!layer || layer.childNodes.length > MAX_ALIVE) return;

        var dot = document.createElementNS(SVGNS, 'circle');
        dot.setAttribute('r', '4.2');
        dot.setAttribute('class', 'dv-particle dv-particle--' + p.cls);

        var motion = document.createElementNS(SVGNS, 'animateMotion');
        motion.setAttribute('dur', p.dur + 's');
        motion.setAttribute('path', p.d);
        motion.setAttribute('begin', 'indefinite');
        /* frozen at the end of its path (under a node) until removed, not back at 0,0 */
        motion.setAttribute('fill', 'freeze');

        dot.appendChild(motion);
        layer.appendChild(dot);
        motion.beginElement();
        setTimeout(function() { dot.remove(); }, p.dur * 1000 + 100);
    }

    function send(list) {
        if (document.hidden || reducedMotion()) return;
        list.forEach(function(p) {
            if (p.delay) setTimeout(spawn, p.delay * 1000, p);
            else spawn(p);
        });
    }

    /* next() returns the particles of one tick */
    function start(next) {
        clearInterval(timer);
        timer = setInterval(function() { send(next()); }, TICK_MS);
    }

    return { start: start, send: send };
})();
