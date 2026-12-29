import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createGasContext } = require('../preview/gas_runtime.js');

test('L1 validation enforces phone regex, evidence requirement, and conditional rules', () => {
  const gas = createGasContext();

  const bad = gas.validateL1Payload({
    coordinatorName: 'Laura',
    phone: '4141234567', // missing leading 0
    storeCode: 'ST-01',
    supportType: 'Infraestructura de Tienda',
    infraIssue: 'Eléctrico',
    infraPriority: 'Inventada',
    description: 'Falla eléctrica en pasillo principal',
    evidenceImages: []
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 3);

  // Purchase request waives mandatory evidence image
  const purchaseOk = gas.validateL1Payload({
    coordinatorName: 'Laura Gómez',
    phone: '04141234567',
    storeCode: 'ST-01',
    supportType: 'Solicitud de Compra',
    requesterRole: 'Gerente de Tienda',
    description: 'Reposición de rollos térmicos para cajas 1 y 2',
    evidenceImages: []
  });
  assert.equal(purchaseOk.valid, true);

  // Refund > $30 requires account number
  const refundMissingAcct = gas.validateL1Payload({
    coordinatorName: 'Laura Gómez',
    phone: '04141234567',
    storeCode: 'ST-01',
    supportType: 'Cancelación / Reembolso de Cuotas',
    refundClientName: 'Juan Pérez',
    refundOrderNumber: 'ORD-551',
    refundPaid: 'Si',
    refundAmount: 45,
    refundAccount: '',
    description: 'Cliente solicita reembolso de cuota pagada',
    evidenceImages: ['data:image/jpeg;base64,demo']
  });
  assert.equal(refundMissingAcct.valid, false);
});

test('L1 idempotency lock deduplicates retries with the same clientRequestId', () => {
  const gas = createGasContext();
  const payload = {
    clientRequestId: 'uuid-idempotent-001',
    coordinatorName: 'Laura Gómez',
    phone: '04141234567',
    storeCode: 'ST-01',
    registerBox: '2',
    remoteDesktopId: '842 110 299',
    supportType: 'Impresora Fiscal / Térmica',
    description: 'Error de memoria fiscal al emitir cierre Z de caja 2',
    evidenceImages: ['data:image/jpeg;base64,demo']
  };

  const first = gas.submitL1Ticket(payload);
  assert.equal(first.ok, true);
  assert.equal(first.deduplicated, false);
  assert.equal(first.routing.team, 'Soporte Tiendas L1');

  const retry = gas.submitL1Ticket(payload);
  assert.equal(retry.ok, true);
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.ticket.code, first.ticket.code);
});

test('L2 routing handles Development email flow and Prices & Costs restrictions', () => {
  const gas = createGasContext();

  const invalidPrices = gas.validateL2Payload({
    targetArea: 'Precios y Costos',
    requesterName: 'Nadia León',
    department: 'Comercial',
    requestType: 'Proyecto',
    description: 'Nuevo módulo de promociones corporativas'
  });
  assert.equal(invalidPrices.valid, false);

  const devRes = gas.submitL2Ticket({
    clientRequestId: 'uuid-l2-dev-01',
    targetArea: 'Desarrollo de Software',
    requesterName: 'Marcos Vera',
    department: 'Control de Gestión',
    requestType: 'Proyecto',
    impactLevel: 'Alto',
    devProblem: 'Cargas manuales lentas',
    devAcceptance: 'Pipeline automático validado en menos de 2 min',
    description: 'Automatizar conciliación diaria de catálogo y márgenes'
  });
  assert.equal(devRes.ok, true);
  assert.equal(devRes.routing.deliveryChannel, 'EMAIL_AND_WAREHOUSE_LOG');
  assert.equal(devRes.routing.workCategory, 'Herramienta');
});

test('2FA authentication requires 6-digit OTP for protected accounts', () => {
  const gas = createGasContext();
  const step1 = gas.authenticatePortalUser({ username: 'admin', password: 'secret' });
  assert.equal(step1.ok, false);
  assert.equal(step1.needOtp, true);

  const badOtp = gas.authenticatePortalUser({ username: 'admin', password: 'secret', otpCode: '12ab' });
  assert.equal(badOtp.ok, false);

  const step2 = gas.authenticatePortalUser({ username: 'admin', password: 'secret', otpCode: '654321' });
  assert.equal(step2.ok, true);
  assert.equal(step2.session.role, 'manager');
});

test('team insights computes >=90% SLA compliance on demo dataset and operational scorecards', () => {
  const gas = createGasContext();
  const bundle = gas.getInsightsBundle();
  assert.ok(bundle.insights.compliancePct >= 90, `Expected >=90% SLA, got ${bundle.insights.compliancePct}`);
  assert.equal(bundle.insights.goalMet, true);
  assert.ok(bundle.insights.agentScorecards.length === 5);
  assert.ok(Array.isArray(bundle.insights.executiveSummary) && bundle.insights.executiveSummary.length >= 3);
  assert.equal('multipliers' in bundle.insights, false);

  // Batch monitor detects unflagged breached tickets
  const breaches = gas.evaluateBatchSlaBreaches(
    [
      {
        id: 777,
        code: 'NR-777',
        stage: 'En Proceso',
        assigneeId: 'ag-1',
        tags: ['acceso erp'], // 10 min
        assignedAt: '2026-11-18T10:00:00-04:00',
        pauses: [],
        slaBreachedFlag: false
      }
    ],
    { nowIso: '2026-11-18T10:20:00-04:00' }
  );
  assert.equal(breaches.length, 1);
  assert.equal(breaches[0].requiresBreachReason, true);
});
