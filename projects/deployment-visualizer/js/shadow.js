/* ===== Shadow: mirror real traffic to a copy that never answers users ===== */

(function() {
    'use strict';

    /* The live fleet is never touched; shadow — the health of the two shadow instances, if any */
    function fleets(shadow) {
        return [
            { labelKey: 'dv.group.live', version: 'v1', instances: DV.fleet('v1', 'healthy', 4) },
            { labelKey: 'dv.group.shadow', version: 'v2', instances: shadow ? DV.fleet('v2', shadow, 2) : [] }
        ];
    }

    function board() {
        return {
            stages: ['build', 'migrate-expand', 'deploy', 'mirror', 'observe', 'promote', 'done'],
            groups: fleets(null),
            traffic: { v1: 100, v2: 0 },
            services: DV.baseServices('prod v1')
        };
    }

    var MIGRATE_CLONE = { stage: 'migrate-expand', log: 'MIGRATE',
        services: { db: { schema: 'dv.cap.db.clone', phase: 'cloned', io: 'write', status: 'ok' } } };
    var DEPLOY = { stage: 'deploy', log: 'DEPLOY', instances: fleets('starting') };
    var READY = { log: 'HEALTH', instances: fleets('healthy') };
    var MIRROR = { stage: 'mirror', log: 'TRAFFIC', traffic: { v1: 100, v2: 0, mirror: true } };

    /* Mirroring stops, and the shadow fleet goes together with its clones */
    function tearDown(step) {
        return Object.assign({
            traffic: { v1: 100, v2: 0 },
            instances: fleets('stopped'),
            services: {
                db: { schema: 'prod v1', phase: 'idle', status: 'ok' },
                cache: { keys: 'v1', status: 'ok' },
                queue: { consumers: { v1: 4 }, status: 'ok' },
                search: { note: null, status: 'ok' }
            }
        }, step);
    }

    function success() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            MIGRATE_CLONE,
            DEPLOY,
            READY,
            MIRROR,
            { log: 'TRAFFIC' },
            { log: 'DB', services: { db: { io: 'rw' } } },
            { log: 'CACHE', services: { cache: { keys: 'dv.cap.cache.shadow', io: 'read', status: 'ok' } } },
            { log: 'QUEUE', services: { queue: { consumers: { v1: 4, shadow: 2 }, io: 'consume', status: 'ok' } } },
            { log: 'SEARCH', services: { search: { note: 'dv.cap.search.shadow', io: 'write', status: 'ok' } } },
            { stage: 'observe', log: 'OBSERVE' },
            tearDown({ stage: 'promote', log: 'TRAFFIC' }),
            { stage: 'done', log: 'DONE' }
        ];
    }

    function migrationFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            { stage: 'migrate-expand', log: 'MIGRATE',
                services: { db: { schema: 'dv.cap.db.clone-running', phase: 'cloning', io: 'lock', status: 'warn' } } },
            { fail: true, log: 'FAIL',
                services: { db: { schema: 'dv.cap.db.clone-failed', phase: 'cloneFailed', io: 'error', status: 'err' } } },
            { log: 'FAIL' },
            { log: 'TRAFFIC' },
            { exit: 'discard', log: 'DB', services: { db: { schema: 'prod v1', phase: 'idle', status: 'ok' } } },
            { log: 'OBSERVE' },
            { log: 'OBSERVE' }
        ];
    }

    function appFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            MIGRATE_CLONE,
            DEPLOY,
            READY,
            MIRROR,
            { stage: 'observe', log: 'OBSERVE', services: { db: { io: 'rw' } } },
            { fail: true, log: 'FAIL', instances: fleets('unhealthy') },
            { log: 'TRAFFIC' },
            tearDown({ exit: 'discard', log: 'TRAFFIC' }),
            { log: 'OBSERVE' },
            { log: 'OBSERVE' }
        ];
    }

    DV.defineStrategy('shadow', {
        properties: { downtime: 'good', rollback: 'good', cost: 'bad', risk: 'good', migration: 'info' },
        board: board,
        scenarios: { 'success': success, 'migration-fail': migrationFail, 'app-fail': appFail }
    });
})();
