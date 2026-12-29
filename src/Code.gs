/**
 * Main Google Apps Script Web App Entrypoint & RPC Controller
 *
 * Exposes:
 * - doGet(e): routes to PortalL1, PortalL2, SlaDashboard, or InsightsDashboard.
 * - include(filename): renders shared HTML partials.
 * - Client RPC handlers callable via google.script.run.
 */

const _STATE_KEY_TICKETS = 'NOVARETAIL_DEMO_TICKETS_V1';
const _STATE_KEY_OVERRIDES = 'NOVARETAIL_SLA_OVERRIDES_V1';
const _STATE_KEY_REMOTE_IDS = 'NOVARETAIL_REMOTE_IDS_V1';

function doGet(e) {
  const page = String((e && e.parameter && e.parameter.page) || 'l1').toLowerCase();
  const templateMap = {
    l1: { file: 'PortalL1', title: 'Portal Tiendas L1 · NovaRetail Helpdesk' },
    l2: { file: 'PortalL2', title: 'Portal Corporativo L2 · NovaRetail Helpdesk' },
    sla: { file: 'SlaDashboard', title: 'Mi SLA y Calendario · NovaRetail Helpdesk' },
    insights: { file: 'InsightsDashboard', title: 'Insights Gerenciales y SLA Equipo · NovaRetail' }
  };
  const target = templateMap[page] || templateMap.l1;
  const tpl = HtmlService.createTemplateFromFile(target.file);
  tpl.activePage = page;
  return tpl
    .evaluate()
    .setTitle(target.title)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ==================== PERSISTENCE HELPERS (ScriptProperties / Demo fallback) ====================
function _loadJsonProp(key, fallbackFn) {
  try {
    if (typeof PropertiesService !== 'undefined') {
      const raw = PropertiesService.getScriptProperties().getProperty(key);
      if (raw) return JSON.parse(raw);
    }
  } catch (err) {
    // Fall back to fresh seed
  }
  const initial = fallbackFn();
  _saveJsonProp(key, initial);
  return initial;
}

function _saveJsonProp(key, value) {
  try {
    if (typeof PropertiesService !== 'undefined') {
      PropertiesService.getScriptProperties().setProperty(key, JSON.stringify(value));
    }
  } catch (err) {
    // Ignore storage error in stateless test environments
  }
}

function _getTicketsStore() {
  return _loadJsonProp(_STATE_KEY_TICKETS, buildInitialDemoTickets);
}

function _saveTicketsStore(tickets) {
  _saveJsonProp(_STATE_KEY_TICKETS, tickets);
}

function _getPolicyOverrides() {
  return _loadJsonProp(_STATE_KEY_OVERRIDES, function () {
    return {};
  });
}

function _getRemoteIdCache() {
  return _loadJsonProp(_STATE_KEY_REMOTE_IDS, function () {
    return {
      'ST-01:1': '842 110 201',
      'ST-01:2': '842 110 202',
      'ST-02:1': '842 220 301',
      'ST-03:1': '842 330 401'
    };
  });
}

// ==================== AUTH + 2FA OTP DEMO FLOW ====================
function authenticatePortalUser(credentials) {
  const c = credentials || {};
  const user = String(c.username || '').trim().toLowerCase();
  const pass = String(c.password || '');
  const otp = String(c.otpCode || '').trim();

  if (!user || !pass) {
    return { ok: false, error: 'Ingresa usuario y contraseña.' };
  }
  // Demo rule: users ending in ".2fa" or "admin" require a 6-digit OTP code
  if ((user.indexOf('2fa') !== -1 || user === 'admin') && !otp) {
    return {
      ok: false,
      needOtp: true,
      message: 'Cuenta protegida con 2FA. Ingresa tu código de 6 dígitos (demo: cualquier 6 dígitos).'
    };
  }
  if (otp && !/^\d{6}$/.test(otp)) {
    return { ok: false, needOtp: true, error: 'El código 2FA debe tener exactamente 6 dígitos numéricos.' };
  }

  return {
    ok: true,
    session: {
      username: user,
      displayName: user === 'admin' ? 'Ivanna Pérez (Admin Demo)' : 'Coordinador ' + user.toUpperCase(),
      role: user === 'admin' ? 'manager' : 'store_user'
    }
  };
}

// ==================== INITIAL BOOTSTRAP DATA ====================
function getPortalBootstrapData() {
  return {
    stores: DEMO_STORES,
    agents: DEMO_AGENTS,
    l1SupportTypes: L1_SUPPORT_TYPES,
    infraPriorities: VALID_INFRA_PRIORITIES,
    l2TargetAreas: L2_TARGET_AREAS,
    l2RequestTypes: L2_REQUEST_TYPES,
    remoteIdCache: _getRemoteIdCache(),
    referenceNowIso: DEMO_REFERENCE_NOW_ISO
  };
}

// ==================== IDEMPOTENT TICKET SUBMISSION ====================
function _withIdempotencyLock(clientRequestId, createFn) {
  const reqId = String(clientRequestId || '').trim();
  const lock = typeof LockService !== 'undefined' ? LockService.getScriptLock() : null;
  if (lock) lock.waitLock(10000);
  try {
    if (reqId && typeof CacheService !== 'undefined') {
      const cache = CacheService.getScriptCache();
      const cached = cache.get('REQ_' + reqId);
      if (cached) {
        return Object.assign(JSON.parse(cached), { deduplicated: true });
      }
    }
    const existing = reqId
      ? _getTicketsStore().find(function (t) {
          return t.clientRequestId === reqId;
        })
      : null;
    if (existing) {
      return { ok: true, ticket: existing, deduplicated: true };
    }

    const result = createFn();
    if (result.ok && reqId && typeof CacheService !== 'undefined') {
      CacheService.getScriptCache().put('REQ_' + reqId, JSON.stringify(result), 600);
    }
    return result;
  } finally {
    if (lock) lock.releaseLock();
  }
}

function submitL1Ticket(payload) {
  const check = validateL1Payload(payload);
  if (!check.valid) {
    return { ok: false, errors: check.errors };
  }

  return _withIdempotencyLock(payload.clientRequestId, function () {
    const tickets = _getTicketsStore();
    const nextId = tickets.reduce(function (m, t) {
      return Math.max(m, t.id);
    }, 1000) + 1;

    const store = DEMO_STORES.find(function (s) {
      return s.code === payload.storeCode;
    }) || { code: payload.storeCode, name: payload.storeCode };

    const routing = routeL1Ticket(payload);
    const nowIso = DEMO_REFERENCE_NOW_ISO;
    const assignedAgent = DEMO_AGENTS[nextId % DEMO_AGENTS.length];

    const newTicket = {
      id: nextId,
      code: 'NR-' + nextId,
      clientRequestId: payload.clientRequestId || null,
      portalLevel: 'L1',
      storeCode: store.code,
      storeName: store.name,
      registerBox: payload.registerBox || 'Caja 1',
      remoteDesktopId: payload.remoteDesktopId || '',
      requesterName: String(payload.coordinatorName).trim(),
      phone: String(payload.phone).trim(),
      department: 'Operaciones Tienda',
      team: routing.team,
      category: payload.supportType,
      priority: routing.priority,
      stage: 'Nuevo',
      assigneeId: assignedAgent.id,
      tags: [routing.defaultTag],
      workCategory: 'Soporte',
      createdAt: nowIso,
      assignedAt: nowIso,
      closedAt: null,
      pauses: [],
      reopenCount: 0,
      description: String(payload.description).trim(),
      evidenceCount: (payload.evidenceImages || []).length,
      evidencePreview: (payload.evidenceImages || [])[0] || null
    };

    tickets.unshift(newTicket);
    _saveTicketsStore(tickets);

    // Cache remote desktop ID for store + register box
    if (payload.remoteDesktopId && payload.storeCode && payload.registerBox) {
      const remoteCache = _getRemoteIdCache();
      remoteCache[payload.storeCode + ':' + payload.registerBox] = String(payload.remoteDesktopId).trim();
      _saveJsonProp(_STATE_KEY_REMOTE_IDS, remoteCache);
    }

    const notification = dispatchTelegramNotification(newTicket, routing);
    return {
      ok: true,
      ticket: newTicket,
      routing: routing,
      notification: notification,
      deduplicated: false
    };
  });
}

function submitL2Ticket(payload) {
  const check = validateL2Payload(payload);
  if (!check.valid) {
    return { ok: false, errors: check.errors };
  }

  return _withIdempotencyLock(payload.clientRequestId, function () {
    const tickets = _getTicketsStore();
    const nextId = tickets.reduce(function (m, t) {
      return Math.max(m, t.id);
    }, 1000) + 1;

    const routing = routeL2Ticket(payload);
    const nowIso = DEMO_REFERENCE_NOW_ISO;
    const assignedAgent = DEMO_AGENTS[nextId % 3];

    const newTicket = {
      id: nextId,
      code: 'NR-' + nextId,
      clientRequestId: payload.clientRequestId || null,
      portalLevel: 'L2',
      storeCode: null,
      storeName: null,
      requesterName: String(payload.requesterName).trim(),
      department: String(payload.department).trim(),
      team: routing.team,
      category: payload.requestType,
      subCategory: payload.subCategory || '',
      priority: payload.impactLevel === 'Alto' ? 'Prioridad Alta' : 'Prioridad Media',
      stage: routing.deliveryChannel === 'EMAIL_AND_WAREHOUSE_LOG' ? 'En Proceso' : 'Nuevo',
      assigneeId: assignedAgent.id,
      tags: [routing.defaultTag],
      workCategory: routing.workCategory,
      createdAt: nowIso,
      assignedAt: nowIso,
      closedAt: null,
      pauses: [],
      reopenCount: 0,
      description: String(payload.description).trim(),
      devProblem: payload.devProblem || '',
      devAcceptance: payload.devAcceptance || '',
      erpPermissions: payload.erpPermissions || null,
      deliveryChannel: routing.deliveryChannel
    };

    tickets.unshift(newTicket);
    _saveTicketsStore(tickets);

    const notification =
      routing.deliveryChannel === 'EMAIL_AND_WAREHOUSE_LOG'
        ? dispatchDevelopmentEmail(newTicket)
        : dispatchTelegramNotification(newTicket, routing);

    return {
      ok: true,
      ticket: newTicket,
      routing: routing,
      notification: notification,
      deduplicated: false
    };
  });
}

// ==================== TICKET LISTING & STAGE UPDATES ====================
function getPortalTickets(portalLevel, storeCode) {
  const overrides = _getPolicyOverrides();
  const agentMap = {};
  DEMO_AGENTS.forEach(function (a) {
    agentMap[a.id] = a.name;
  });

  return _getTicketsStore()
    .filter(function (t) {
      if (portalLevel && t.portalLevel !== portalLevel) return false;
      if (storeCode && t.storeCode !== storeCode) return false;
      return true;
    })
    .map(function (t) {
      const sla = evaluateTicketSla(t, {
        nowIso: DEMO_REFERENCE_NOW_ISO,
        onCallSchedule: DEMO_ON_CALL_SCHEDULE,
        policyOverrides: overrides
      });
      return Object.assign({}, t, {
        assigneeName: t.assigneeId ? agentMap[t.assigneeId] || t.assigneeId : 'Sin asignar',
        sla: sla
      });
    });
}

function getAgentSlaBundle(agentId) {
  const overrides = _getPolicyOverrides();
  const selectedId = agentId || DEMO_AGENTS[0].id;
  const tickets = _getTicketsStore()
    .filter(function (t) {
      return selectedId === 'ALL' ? true : t.assigneeId === selectedId;
    })
    .map(function (t) {
      const sla = evaluateTicketSla(t, {
        nowIso: DEMO_REFERENCE_NOW_ISO,
        onCallSchedule: DEMO_ON_CALL_SCHEDULE,
        policyOverrides: overrides
      });
      return Object.assign({}, t, { sla: sla });
    });

  return {
    agents: DEMO_AGENTS,
    selectedAgentId: selectedId,
    policies: getEffectiveSlaCatalog(overrides),
    onCallSchedule: DEMO_ON_CALL_SCHEDULE,
    referenceNowIso: DEMO_REFERENCE_NOW_ISO,
    tickets: tickets
  };
}

function getInsightsBundle() {
  const overrides = _getPolicyOverrides();
  const tickets = _getTicketsStore();
  const insights = computeTeamInsights(tickets, DEMO_AGENTS, {
    nowIso: DEMO_REFERENCE_NOW_ISO,
    onCallSchedule: DEMO_ON_CALL_SCHEDULE,
    policyOverrides: overrides
  });
  return {
    insights: insights,
    policies: getEffectiveSlaCatalog(overrides),
    onCallSchedule: DEMO_ON_CALL_SCHEDULE,
    referenceNowIso: DEMO_REFERENCE_NOW_ISO,
    tickets: getPortalTickets(null, null)
  };
}

function updateSlaPolicyOverride(policyCode, newLimitMinutes) {
  const mins = Number(newLimitMinutes);
  if (!policyCode || !isFinite(mins) || mins <= 0) {
    return { ok: false, error: 'Ingresa un límite en minutos mayor a 0.' };
  }
  const overrides = _getPolicyOverrides();
  overrides[String(policyCode).trim()] = Math.round(mins);
  _saveJsonProp(_STATE_KEY_OVERRIDES, overrides);
  return {
    ok: true,
    policies: getEffectiveSlaCatalog(overrides)
  };
}

function resetDemoState() {
  const fresh = buildInitialDemoTickets();
  _saveTicketsStore(fresh);
  _saveJsonProp(_STATE_KEY_OVERRIDES, {});
  return { ok: true, count: fresh.length };
}
