/* ===== Blue-Green: two full environments, one atomic switch ===== */

(function() {
    'use strict';

    /* Blue always runs v1 and Green v2; only their health changes */
    function envs(blue, green) {
        return [
            { labelKey: 'dv.group.blue', version: 'v1', instances: DV.fleet('v1', blue, 4) },
            { labelKey: 'dv.group.green', version: 'v2', instances: DV.fleet('v2', green, 4) }
        ];
    }

    function board() {
        return {
            stages: ['build', 'migrate-expand', 'deploy', 'smoke', 'traffic', 'verify', 'migrate-contract', 'done'],
            groups: envs('healthy', 'idle'),
            traffic: { v1: 100, v2: 0 },
            services: DV.baseServices()
        };
    }

    var EXPAND = { stage: 'migrate-expand', log: 'MIGRATE',
        services: { db: { schema: 'dv.cap.db.expanded', phase: 'expanded', io: 'write', status: 'ok' } } };

    function success() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            { stage: 'deploy', log: 'DEPLOY', instances: envs('healthy', 'starting') },
            { log: 'HEALTH', instances: envs('healthy', 'healthy') },
            { stage: 'smoke', log: 'HEALTH' },
            { log: 'DB', services: { db: { io: 'rw' } } },
            { log: 'CACHE', services: { cache: { keys: 'v1 + v2', state: 'mixed', io: 'read', status: 'warn' } } },
            { log: 'SEARCH', services: { search: { v2: 'ready', reindex: 100, io: 'reindex', status: 'ok' } } },
            { log: 'HEALTH' },
            /* the smoke tests warmed only a little of the v2 cache: real users fill the rest */
            { stage: 'traffic', log: 'TRAFFIC', traffic: { v1: 0, v2: 100 },
                services: { cache: { keys: 'v2', state: 'warming', io: 'miss', status: 'warn' } } },
            { log: 'SEARCH', services: {
                search: { alias: 'v2', io: 'write' },
                queue: { consumers: { v2: 4 }, io: 'consume', status: 'ok' }
            } },
            { stage: 'verify', log: 'OBSERVE', services: { cache: { state: 'warm', io: 'read', status: 'ok' } } },
            { stage: 'migrate-contract', log: 'MIGRATE', instances: envs('stopped', 'healthy'),
                services: { db: { schema: 'orders v2', phase: 'contracted', io: 'write', status: 'ok' } } },
            { stage: 'done', log: 'DONE' }
        ];
    }

    function migrationFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            { stage: 'migrate-expand', log: 'MIGRATE',
                services: { db: { phase: 'running', io: 'lock', status: 'warn' } } },
            { fail: true, log: 'FAIL', services: { db: { phase: 'aborted', io: 'error', status: 'err' } } },
            { log: 'FAIL' },
            { log: 'TRAFFIC' },
            { exit: 'rollback', log: 'ROLLBACK', services: { db: { phase: 'restored', status: 'ok' } } },
            { log: 'OBSERVE' },
            { log: 'OBSERVE' }
        ];
    }

    function appFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            EXPAND,
            { stage: 'deploy', log: 'DEPLOY', instances: envs('healthy', 'starting') },
            { log: 'HEALTH', instances: envs('healthy', 'healthy') },
            { stage: 'smoke', log: 'HEALTH', services: { db: { io: 'rw' } } },
            { fail: true, log: 'FAIL', instances: envs('healthy', 'unhealthy') },
            { log: 'TRAFFIC' },
            /* no rollback: Green never served anyone, it is just thrown away */
            { exit: 'discard', log: 'DEPLOY', instances: envs('healthy', 'stopped') },
            { log: 'DB' },
            { log: 'OBSERVE' }
        ];
    }

    DV.defineStrategy('blue-green', {
        properties: { downtime: 'good', rollback: 'good', cost: 'bad', risk: 'good', migration: 'info' },
        board: board,
        scenarios: { 'success': success, 'migration-fail': migrationFail, 'app-fail': appFail }
    });
})();
