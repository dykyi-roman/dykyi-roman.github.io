/* ===== Big Bang: stop everything, migrate, deploy, start ===== */

(function() {
    'use strict';

    function fleet(version, health) {
        return [{ labelKey: 'dv.group.fleet', instances: DV.fleet(version, health, 4) }];
    }

    function board() {
        return {
            stages: ['build', 'stop', 'migrate', 'deploy', 'health', 'start', 'done'],
            groups: fleet('v1', 'healthy'),
            traffic: { v1: 100, v2: 0 },
            services: DV.baseServices()
        };
    }

    /* The outage starts here: nobody consumes, so Kafka messages pile up */
    function stopFleet(backlog) {
        return { stage: 'stop', log: 'DEPLOY', outage: true, instances: fleet('v1', 'stopped'),
            services: { queue: { consumers: {}, backlog: backlog, status: 'warn' } } };
    }

    function migrate(downtime) {
        return { stage: 'migrate', log: 'MIGRATE', downtime: downtime,
            services: { db: { schema: 'orders v1 → v2', phase: 'running', io: 'lock', status: 'warn' } } };
    }

    function success() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            stopFleet(14),
            migrate(22),
            { log: 'DB', services: { db: { schema: 'orders v2', phase: 'applied', status: 'ok' } } },
            { stage: 'deploy', log: 'DEPLOY', instances: fleet('v2', 'starting') },
            { log: 'CACHE', services: { cache: { keys: 'v2', state: 'cold', io: 'flush', status: 'warn' } } },
            { log: 'SEARCH', services: { search: { v2: 'building', reindex: 0, io: 'reindex', status: 'warn' } } },
            { stage: 'health', log: 'HEALTH', downtime: 9, services: { search: { reindex: 60, io: 'reindex' } } },
            { log: 'HEALTH', instances: fleet('v2', 'healthy'),
                services: { search: { alias: 'v2', v2: 'ready', reindex: 100, status: 'ok' } } },
            { stage: 'start', log: 'TRAFFIC', outage: false, traffic: { v1: 0, v2: 100 },
                services: { queue: { consumers: { v2: 4 } } } },
            { log: 'QUEUE', services: { queue: { draining: true, io: 'consume', status: 'ok' } } },
            { log: 'CACHE', services: { queue: { backlog: 0, draining: false }, cache: { state: 'warming', io: 'miss' } } },
            { log: 'DB', services: { cache: { state: 'warm', io: 'read', status: 'ok' }, db: { io: 'rw' } } },
            { stage: 'done', log: 'DONE' }
        ];
    }

    function migrationFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            stopFleet(11),
            migrate(17),
            { fail: true, log: 'FAIL',
                services: { db: { schema: 'dv.cap.db.partial', phase: 'partial', io: 'error', status: 'err' } } },
            { log: 'FAIL', downtime: 28 },
            { exit: 'rollback', log: 'ROLLBACK', downtime: 33,
                services: { db: { schema: 'dv.cap.db.restoring', phase: 'restoring', io: 'write', status: 'warn' } } },
            { log: 'DB', services: { db: { schema: 'orders v1', phase: 'restored', status: 'ok' } } },
            { log: 'DEPLOY', instances: fleet('v1', 'starting') },
            { log: 'HEALTH', downtime: 12, outage: false, instances: fleet('v1', 'healthy'),
                services: { queue: { consumers: { v1: 4 }, draining: true, io: 'consume' } } },
            { log: 'QUEUE', services: { queue: { backlog: 0, draining: false, status: 'ok' } } },
            { log: 'OBSERVE' }
        ];
    }

    function appFail() {
        return [
            { stage: 'build', log: 'PIPELINE' },
            stopFleet(9),
            migrate(18),
            { log: 'DB', services: { db: { schema: 'orders v2', phase: 'applied', status: 'ok' } } },
            { stage: 'deploy', log: 'DEPLOY', instances: fleet('v2', 'starting'),
                services: { cache: { keys: 'v2', state: 'cold', io: 'flush', status: 'warn' } } },
            { stage: 'health', log: 'HEALTH', downtime: 9 },
            { fail: true, log: 'FAIL', instances: fleet('v2', 'unhealthy') },
            { log: 'FAIL', downtime: 22 },
            { exit: 'rollback', log: 'ROLLBACK', instances: fleet('v1', 'starting') },
            { log: 'FAIL', instances: fleet('v1', 'unhealthy'),
                services: { db: { schema: 'dv.cap.db.incompatible', phase: 'broken', io: 'error', status: 'err' } } },
            { log: 'ROLLBACK', downtime: 34,
                services: { db: { schema: 'dv.cap.db.restoring', phase: 'restoring', io: 'write', status: 'warn' } } },
            { log: 'DB', outage: false, instances: fleet('v1', 'healthy'),
                services: {
                    db: { schema: 'orders v1', phase: 'restored', status: 'ok' },
                    cache: { keys: 'v1', state: 'warming', io: 'miss' },
                    queue: { consumers: { v1: 4 }, backlog: 0, io: 'consume', status: 'ok' }
                } }
        ];
    }

    DV.defineStrategy('big-bang', {
        properties: { downtime: 'bad', rollback: 'bad', cost: 'good', risk: 'bad', migration: 'info' },
        board: board,
        scenarios: { 'success': success, 'migration-fail': migrationFail, 'app-fail': appFail }
    });
})();
