import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createGasContext } = require('../preview/gas_runtime.js');

test('regular business hours ignore overnight gap (16:50 -> next day 08:05 = 15 min)', () => {
  const gas = createGasContext();
  const mins = gas.computeWorkingMinutes(
    '2026-11-16T16:50:00-04:00', // Monday 16:50
    '2026-11-17T08:05:00-04:00', // Tuesday 08:05
    { agentId: 'ag-5', onCallSchedule: {} }
  );
  assert.equal(mins, 15);
});

test('non-on-call agent pauses completely across weekend (Fri 16:50 -> Mon 08:10 = 20 min)', () => {
  const gas = createGasContext();
  const mins = gas.computeWorkingMinutes(
    '2026-11-13T16:50:00-04:00', // Friday 16:50
    '2026-11-16T08:10:00-04:00', // Monday 08:10
    { agentId: 'ag-5', onCallSchedule: {} }
  );
  assert.equal(mins, 20);
});

test('on-call titular counts Saturday hours (08:00-21:00) and weekday evenings (17:00-21:00)', () => {
  const gas = createGasContext();
  const schedule = { '2026-11-14': { titular: 'ag-1', apoyo: ['ag-2'] } };
  const satMins = gas.computeWorkingMinutes(
    '2026-11-14T10:00:00-04:00', // Saturday 10:00
    '2026-11-14T10:25:00-04:00', // Saturday 10:25
    { agentId: 'ag-1', onCallSchedule: schedule }
  );
  assert.equal(satMins, 25);
});

test('on-call apoyo counts extension ONLY when assigned during an on-call window', () => {
  const gas = createGasContext();
  const schedule = { '2026-11-16': { titular: 'ag-1', apoyo: ['ag-4'] } };

  // Assigned during regular hours (16:50) -> evening 17:00-17:30 does NOT count for apoyo
  const regularStart = gas.computeWorkingMinutes(
    '2026-11-16T16:50:00-04:00',
    '2026-11-16T17:30:00-04:00',
    { agentId: 'ag-4', onCallSchedule: schedule }
  );
  assert.equal(regularStart, 10);

  // Assigned during on-call window (17:10) -> evening 17:10-17:30 DOES count for apoyo
  const guardStart = gas.computeWorkingMinutes(
    '2026-11-16T17:10:00-04:00',
    '2026-11-16T17:30:00-04:00',
    { agentId: 'ag-4', onCallSchedule: schedule }
  );
  assert.equal(guardStart, 20);
});

test('pauses in Falla Externa and Finalizado (prior to reopen) are excluded from elapsed SLA', () => {
  const gas = createGasContext();
  const evalRes = gas.evaluateTicketSla(
    {
      id: 9001,
      stage: 'Finalizado',
      assigneeId: 'ag-1',
      tags: ['pedidos duplicados'], // SS-5 = 30 min
      assignedAt: '2026-11-17T10:00:00-04:00',
      closedAt: '2026-11-17T11:10:00-04:00', // 70 min total
      pauses: [
        { start: '2026-11-17T10:10:00-04:00', end: '2026-11-17T10:55:00-04:00', reason: 'Falla Externa' } // 45 min paused
      ],
      reopenCount: 1
    },
    { nowIso: '2026-11-17T12:00:00-04:00' }
  );
  assert.equal(evalRes.elapsedMinutes, 25);
  assert.equal(evalRes.status, 'DENTRO');
  assert.equal(evalRes.wasReopened, true);
});

test('multi-tag resolution picks the strictest SLA policy and respects custom overrides', () => {
  const gas = createGasContext();
  const strictest = gas.resolveTicketSlaPolicy(['gestion presupuesto', 'acceso erp'], {});
  assert.equal(strictest.code, 'SS-1');
  assert.equal(strictest.limitMinutes, 10);

  const overridden = gas.resolveTicketSlaPolicy(['acceso erp'], { 'SS-1': 18 });
  assert.equal(overridden.limitMinutes, 18);
});

test('flags open ticket at >=80% elapsed as isAtRisk and excludes Desestimado tickets', () => {
  const gas = createGasContext();
  const risky = gas.evaluateTicketSla(
    {
      id: 9002,
      stage: 'En Proceso',
      assigneeId: 'ag-2',
      tags: ['permisos usuario erp'], // 30 min
      assignedAt: '2026-11-18T10:00:00-04:00',
      closedAt: null,
      pauses: []
    },
    { nowIso: '2026-11-18T10:25:00-04:00' } // 25/30 = 83.3%
  );
  assert.equal(risky.status, 'EN_CURSO');
  assert.equal(risky.isAtRisk, true);

  const dismissed = gas.evaluateTicketSla({ id: 9003, stage: 'Desestimado', assigneeId: 'ag-2', tags: ['acceso erp'] }, {});
  assert.equal(dismissed.status, 'EXCLUDED');
});
