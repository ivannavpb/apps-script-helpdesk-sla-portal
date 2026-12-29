/**
 * Precision SLA Engine (Google Apps Script V8 / Portable JS)
 *
 * Business rules:
 * - Timezone fixed to UTC-4 (America/Caracas) for deterministic elapsed-time math.
 * - Regular business hours: Mon-Fri 08:00-17:00 always count.
 * - On-call ("Guardia") extension: Mon-Fri 17:00-21:00 and Sat-Sun 08:00-21:00 count
 *   ONLY when the assignee is scheduled as primary on-call ("titular") or support ("apoyo")
 *   for tickets assigned inside an on-call window.
 * - Pauses: intervals spent in "Falla Externa" or "Finalizado" (prior to reopen) are excluded.
 * - Multi-tag resolution: selects the strictest (shortest) matching policy (SS-1 .. SS-8).
 */

const SLA_TZ_OFFSET_MINUTES = -240; // UTC-4 (America/Caracas)
const SLA_WORK_START_MIN = 8 * 60;  // 08:00
const SLA_WORK_END_MIN = 17 * 60;   // 17:00
const SLA_GUARD_END_MIN = 21 * 60;  // 21:00
const SLA_RISK_THRESHOLD_PCT = 80;

const DEFAULT_SLA_POLICIES = [
  {
    code: 'SS-1',
    label: 'Accesos, Impresora Térmica y Tarifas',
    limitMinutes: 10,
    tags: [
      'acceso correo',
      'acceso erp',
      'impresora termica',
      'etiquetas de precio',
      'medios de pago'
    ]
  },
  {
    code: 'SS-2',
    label: 'Reportes POS y Notas de Devolución',
    limitMinutes: 15,
    tags: [
      'verificacion de reportes',
      'error nota devolucion',
      'cierre de caja'
    ]
  },
  {
    code: 'SS-3',
    label: 'Impresora Fiscal Crítica e Integridad de Catálogo',
    limitMinutes: 20,
    tags: [
      'impresora fiscal critica',
      'error operativo usuario',
      'extraccion nota credito',
      'integridad precio producto'
    ]
  },
  {
    code: 'SS-4',
    label: 'Gestión de Accesos AppSheet / Portales',
    limitMinutes: 25,
    tags: [
      'acceso appsheet',
      'acceso portal'
    ]
  },
  {
    code: 'SS-5',
    label: 'Permisos ERP, Pedidos Duplicados y Data Warehouse',
    limitMinutes: 30,
    tags: [
      'permisos usuario erp',
      'pedidos duplicados',
      'acceso bigquery',
      'comando fiscal',
      'configuracion vendedor'
    ]
  },
  {
    code: 'SS-6',
    label: 'Presupuestos, Conectividad Fiscal y Alta de Tienda',
    limitMinutes: 60,
    tags: [
      'gestion presupuesto',
      'conectividad fiscal',
      'configuracion nueva tienda'
    ]
  },
  {
    code: 'SS-7',
    label: 'Actualización de Metas y Objetivos',
    limitMinutes: 120,
    tags: [
      'actualizacion metas',
      'ajuste objetivos'
    ]
  },
  {
    code: 'SS-8',
    label: 'Actualización de Firmware e Inspecciones Anuales',
    limitMinutes: 1560, // 26h
    tags: [
      'actualizacion firmware',
      'inspeccion anual fiscal'
    ]
  }
];

function normalizeSlaTag(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getEffectiveSlaCatalog(customOverrides) {
  const overrides = customOverrides || {};
  const catalog = DEFAULT_SLA_POLICIES.map(function (policy) {
    const customMin = overrides[policy.code];
    return {
      code: policy.code,
      label: policy.label,
      limitMinutes:
        typeof customMin === 'number' && customMin > 0 ? customMin : policy.limitMinutes,
      tags: policy.tags.slice()
    };
  });

  // Support ad-hoc custom tag overrides stored as "tag:<normalizedTag>": minutes
  Object.keys(overrides).forEach(function (key) {
    if (key.indexOf('tag:') === 0 && typeof overrides[key] === 'number' && overrides[key] > 0) {
      const normTag = normalizeSlaTag(key.slice(4));
      if (normTag) {
        catalog.push({
          code: 'CUSTOM',
          label: 'Política personalizada (' + normTag + ')',
          limitMinutes: overrides[key],
          tags: [normTag]
        });
      }
    }
  });

  return catalog;
}

function resolveTicketSlaPolicy(ticketTags, customOverrides) {
  const tags = Array.isArray(ticketTags) ? ticketTags : [];
  if (!tags.length) return null;

  const catalog = getEffectiveSlaCatalog(customOverrides);
  const normalizedTicketTags = tags.map(normalizeSlaTag).filter(Boolean);
  let strictest = null;

  normalizedTicketTags.forEach(function (tTag) {
    catalog.forEach(function (policy) {
      const codeMatch = normalizeSlaTag(policy.code) === tTag;
      const tagMatch = policy.tags.some(function (pTag) {
        return normalizeSlaTag(pTag) === tTag;
      });
      if (codeMatch || tagMatch) {
        if (!strictest || policy.limitMinutes < strictest.limitMinutes) {
          strictest = {
            code: policy.code,
            label: policy.label,
            limitMinutes: policy.limitMinutes,
            matchedTag: tTag
          };
        }
      }
    });
  });

  return strictest;
}

function toLocalCaracasParts(msUtc) {
  const shifted = new Date(msUtc + SLA_TZ_OFFSET_MINUTES * 60000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return {
    dateStr: year + '-' + month + '-' + day,
    dayOfWeek: shifted.getUTCDay(), // 0=Sun, 6=Sat
    minuteOfDay: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    dayStartUtcMs:
      Date.UTC(year, shifted.getUTCMonth(), shifted.getUTCDate(), 0, 0, 0) -
      SLA_TZ_OFFSET_MINUTES * 60000
  };
}

function isInOnCallWindow(msUtc) {
  const parts = toLocalCaracasParts(msUtc);
  const isWeekend = parts.dayOfWeek === 0 || parts.dayOfWeek === 6;
  if (isWeekend) {
    return parts.minuteOfDay >= SLA_WORK_START_MIN && parts.minuteOfDay < SLA_GUARD_END_MIN;
  }
  return parts.minuteOfDay >= SLA_WORK_END_MIN && parts.minuteOfDay < SLA_GUARD_END_MIN;
}

function getAgentDayGuardRole(onCallSchedule, agentId, dateStr) {
  if (!onCallSchedule || !agentId) return null;
  const dayEntry = onCallSchedule[dateStr];
  if (!dayEntry) return null;
  if (dayEntry.titular === agentId) return 'titular';
  if (Array.isArray(dayEntry.apoyo) && dayEntry.apoyo.indexOf(agentId) !== -1) return 'apoyo';
  if (dayEntry.apoyo === agentId) return 'apoyo';
  return null;
}

function subtractIntervals(baseIntervals, pauseIntervals) {
  if (!pauseIntervals || !pauseIntervals.length) return baseIntervals;
  let current = baseIntervals.slice();

  pauseIntervals.forEach(function (pause) {
    const pStart = pause[0];
    const pEnd = pause[1];
    if (pEnd <= pStart) return;
    const next = [];
    current.forEach(function (seg) {
      const sStart = seg[0];
      const sEnd = seg[1];
      if (pEnd <= sStart || pStart >= sEnd) {
        next.push(seg);
      } else {
        if (pStart > sStart) next.push([sStart, pStart]);
        if (pEnd < sEnd) next.push([pEnd, sEnd]);
      }
    });
    current = next;
  });

  return current;
}

function computeWorkingMinutes(startIso, endIso, options) {
  const opts = options || {};
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (!isFinite(startMs) || !isFinite(endMs) || endMs <= startMs) return 0;

  const assignedDuringGuard = isInOnCallWindow(startMs);
  const pauseIntervals = (opts.pauses || [])
    .map(function (p) {
      const ps = new Date(p.start).getTime();
      const pe = p.end ? new Date(p.end).getTime() : endMs;
      return [Math.max(startMs, ps), Math.min(endMs, pe)];
    })
    .filter(function (pair) {
      return isFinite(pair[0]) && isFinite(pair[1]) && pair[1] > pair[0];
    });

  const activeWindows = [];
  let cursorParts = toLocalCaracasParts(startMs);
  let dayStartUtcMs = cursorParts.dayStartUtcMs;

  while (dayStartUtcMs < endMs) {
    const dayParts = toLocalCaracasParts(dayStartUtcMs + 60000);
    const isWeekend = dayParts.dayOfWeek === 0 || dayParts.dayOfWeek === 6;
    const guardRole = getAgentDayGuardRole(opts.onCallSchedule, opts.agentId, dayParts.dateStr);
    const guardApplies =
      guardRole === 'titular' || (guardRole === 'apoyo' && assignedDuringGuard);

    let winStartMin = null;
    let winEndMin = null;

    if (!isWeekend) {
      winStartMin = SLA_WORK_START_MIN;
      winEndMin = guardApplies ? SLA_GUARD_END_MIN : SLA_WORK_END_MIN;
    } else if (guardApplies) {
      winStartMin = SLA_WORK_START_MIN;
      winEndMin = SLA_GUARD_END_MIN;
    }

    if (winStartMin !== null && winEndMin !== null) {
      const segStart = Math.max(startMs, dayStartUtcMs + winStartMin * 60000);
      const segEnd = Math.min(endMs, dayStartUtcMs + winEndMin * 60000);
      if (segEnd > segStart) {
        activeWindows.push([segStart, segEnd]);
      }
    }

    dayStartUtcMs += 24 * 60 * 60000;
  }

  const netWindows = subtractIntervals(activeWindows, pauseIntervals);
  const totalMs = netWindows.reduce(function (acc, seg) {
    return acc + (seg[1] - seg[0]);
  }, 0);

  return Math.round((totalMs / 60000) * 100) / 100;
}

function evaluateTicketSla(ticket, options) {
  const opts = options || {};
  const nowIso = opts.nowIso || new Date().toISOString();
  const stage = String(ticket.stage || 'Nuevo');

  if (stage === 'Desestimado') {
    return {
      status: 'EXCLUDED',
      label: 'Desestimado',
      policy: null,
      elapsedMinutes: 0,
      limitMinutes: 0,
      remainingMinutes: 0,
      percentUsed: 0,
      isAtRisk: false,
      wasReopened: Boolean(ticket.reopenCount > 0)
    };
  }

  const policy = resolveTicketSlaPolicy(ticket.tags, opts.policyOverrides);
  const startIso = ticket.assignedAt || ticket.createdAt;
  if (!ticket.assigneeId || !policy || !startIso) {
    return {
      status: 'SIN_POLITICA',
      label: 'Sin política',
      policy: policy,
      elapsedMinutes: 0,
      limitMinutes: policy ? policy.limitMinutes : 0,
      remainingMinutes: 0,
      percentUsed: 0,
      isAtRisk: false,
      wasReopened: Boolean(ticket.reopenCount > 0)
    };
  }

  const isClosed = stage === 'Finalizado' || stage === 'Resuelto' || stage === 'Cerrado';
  const isPaused = stage === 'Falla Externa';
  const endIso = isClosed && ticket.closedAt ? ticket.closedAt : nowIso;

  const elapsedMinutes = computeWorkingMinutes(startIso, endIso, {
    agentId: ticket.assigneeId,
    onCallSchedule: opts.onCallSchedule || {},
    pauses: ticket.pauses || []
  });

  const limitMinutes = policy.limitMinutes;
  const percentUsed = limitMinutes > 0 ? Math.round((elapsedMinutes / limitMinutes) * 1000) / 10 : 0;
  const remainingMinutes = Math.round((limitMinutes - elapsedMinutes) * 100) / 100;

  let status;
  let label;
  if (elapsedMinutes > limitMinutes) {
    status = 'FUERA';
    label = 'Fuera de SLA';
  } else if (isClosed) {
    status = 'DENTRO';
    label = 'Dentro de SLA';
  } else if (isPaused) {
    status = 'PAUSADO';
    label = 'Pausado (Falla Externa)';
  } else {
    status = 'EN_CURSO';
    label = 'En curso';
  }

  const isAtRisk = status === 'EN_CURSO' && percentUsed >= SLA_RISK_THRESHOLD_PCT;

  return {
    status: status,
    label: label,
    policy: policy,
    elapsedMinutes: elapsedMinutes,
    limitMinutes: limitMinutes,
    remainingMinutes: remainingMinutes,
    percentUsed: percentUsed,
    isAtRisk: isAtRisk,
    wasReopened: Boolean(ticket.reopenCount > 0)
  };
}
