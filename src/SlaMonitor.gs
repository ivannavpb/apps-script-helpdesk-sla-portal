/**
 * Scheduled SLA Breach Monitor & Executive Operational Insights Engine
 */

const SLA_COMPLIANCE_GOAL_PCT = 90;

function evaluateBatchSlaBreaches(tickets, options) {
  const opts = options || {};
  const newlyBreached = [];

  (tickets || []).forEach(function (ticket) {
    const evalResult = evaluateTicketSla(ticket, opts);
    if (evalResult.status === 'FUERA' && !ticket.slaBreachedFlag) {
      newlyBreached.push({
        ticketId: ticket.id,
        code: ticket.code,
        assigneeId: ticket.assigneeId,
        elapsedMinutes: evalResult.elapsedMinutes,
        limitMinutes: evalResult.limitMinutes,
        policyCode: evalResult.policy ? evalResult.policy.code : 'N/A',
        requiresBreachReason: true
      });
    }
  });

  return newlyBreached;
}

function computeTeamInsights(tickets, agents, options) {
  const opts = options || {};
  const nowMs = new Date(opts.nowIso || new Date().toISOString()).getTime();
  const evaluated = (tickets || []).map(function (t) {
    return {
      ticket: t,
      sla: evaluateTicketSla(t, opts)
    };
  });

  let dentro = 0;
  let fuera = 0;
  let enCurso = 0;
  let pausado = 0;
  let sinPolitica = 0;
  let excluidos = 0;
  let atRiskCount = 0;
  let closedTotal = 0;
  let reopenedCount = 0;

  const breachCauses = {};
  const backlogBuckets = { '< 24h': 0, '1-3 días': 0, '4-7 días': 0, '> 7 días': 0 };
  const dailyMap = {};
  const categoryMix = {};
  const agentStatsMap = {};

  (agents || []).forEach(function (ag) {
    agentStatsMap[ag.id] = {
      id: ag.id,
      name: ag.name,
      role: ag.role,
      totalAssigned: 0,
      dentro: 0,
      fuera: 0,
      enCurso: 0,
      pausado: 0,
      atRisk: 0,
      closedCount: 0,
      reopenedCount: 0,
      avgElapsedMinutes: 0,
      _elapsedSum: 0,
      _elapsedCount: 0,
      compliancePct: 100
    };
  });

  evaluated.forEach(function (item) {
    const t = item.ticket;
    const s = item.sla;
    const agStat = t.assigneeId ? agentStatsMap[t.assigneeId] : null;

    if (s.status === 'EXCLUDED') {
      excluidos += 1;
      return;
    }

    const catKey = t.workCategory || 'Soporte';
    categoryMix[catKey] = (categoryMix[catKey] || 0) + 1;

    const createdDay = String(t.createdAt || '').slice(0, 10);
    if (createdDay) {
      dailyMap[createdDay] = dailyMap[createdDay] || { date: createdDay, created: 0, closed: 0 };
      dailyMap[createdDay].created += 1;
    }
    if (t.closedAt) {
      const closedDay = String(t.closedAt).slice(0, 10);
      dailyMap[closedDay] = dailyMap[closedDay] || { date: closedDay, created: 0, closed: 0 };
      dailyMap[closedDay].closed += 1;
    }

    if (agStat) {
      agStat.totalAssigned += 1;
      if (s.elapsedMinutes > 0) {
        agStat._elapsedSum += s.elapsedMinutes;
        agStat._elapsedCount += 1;
      }
    }

    if (s.status === 'DENTRO') {
      dentro += 1;
      if (agStat) agStat.dentro += 1;
    } else if (s.status === 'FUERA') {
      fuera += 1;
      if (agStat) agStat.fuera += 1;
      const cause = t.breachReason || 'Sin motivo registrado';
      breachCauses[cause] = (breachCauses[cause] || 0) + 1;
    } else if (s.status === 'EN_CURSO') {
      enCurso += 1;
      if (agStat) agStat.enCurso += 1;
      if (s.isAtRisk) {
        atRiskCount += 1;
        if (agStat) agStat.atRisk += 1;
      }
    } else if (s.status === 'PAUSADO') {
      pausado += 1;
      if (agStat) agStat.pausado += 1;
    } else {
      sinPolitica += 1;
    }

    const isClosed = t.stage === 'Finalizado' || t.stage === 'Resuelto' || t.stage === 'Cerrado';
    if (isClosed) {
      closedTotal += 1;
      if (t.reopenCount > 0) reopenedCount += 1;
      if (agStat) {
        agStat.closedCount += 1;
        if (t.reopenCount > 0) agStat.reopenedCount += 1;
      }
    } else {
      const ageHours = (nowMs - new Date(t.createdAt).getTime()) / 3600000;
      if (ageHours < 24) backlogBuckets['< 24h'] += 1;
      else if (ageHours <= 72) backlogBuckets['1-3 días'] += 1;
      else if (ageHours <= 168) backlogBuckets['4-7 días'] += 1;
      else backlogBuckets['> 7 días'] += 1;
    }
  });

  const measurable = dentro + fuera;
  const compliancePct = measurable > 0 ? Math.round((dentro / measurable) * 1000) / 10 : 100;
  const changeSuccessPct =
    closedTotal > 0 ? Math.round(((closedTotal - reopenedCount) / closedTotal) * 1000) / 10 : 100;

  const agentScorecards = Object.keys(agentStatsMap)
    .map(function (id) {
      const a = agentStatsMap[id];
      const m = a.dentro + a.fuera;
      a.compliancePct = m > 0 ? Math.round((a.dentro / m) * 1000) / 10 : 100;
      a.avgElapsedMinutes =
        a._elapsedCount > 0 ? Math.round((a._elapsedSum / a._elapsedCount) * 10) / 10 : 0;
      delete a._elapsedSum;
      delete a._elapsedCount;
      return a;
    })
    .sort(function (a, b) {
      return b.compliancePct - a.compliancePct || b.closedCount - a.closedCount;
    });

  const trendSeries = Object.keys(dailyMap)
    .sort()
    .map(function (d) {
      return dailyMap[d];
    });

  const topCause = Object.keys(breachCauses).sort(function (a, b) {
    return breachCauses[b] - breachCauses[a];
  })[0];

  const executiveSummary = [
    compliancePct >= SLA_COMPLIANCE_GOAL_PCT
      ? 'El equipo mantiene un cumplimiento SLA de ' + compliancePct + '%, superando la meta operativa del 90%.'
      : 'El cumplimiento SLA actual (' + compliancePct + '%) se ubica por debajo de la meta del 90%; priorizar tickets en riesgo.',
    'Tasa de resolución sin reapertura: ' + changeSuccessPct + '% (' + reopenedCount + ' reapertura(s) sobre ' + closedTotal + ' cierres).',
    atRiskCount > 0
      ? 'Atención inmediata: ' + atRiskCount + ' ticket(s) abierto(s) superan el 80% de consumo SLA.'
      : 'Sin tickets abiertos en zona crítica (≥80% SLA).',
    topCause ? 'Principal causa de incumplimiento registrada: ' + topCause + '.' : 'Sin causas de incumplimiento pendientes.'
  ];

  return {
    goalPct: SLA_COMPLIANCE_GOAL_PCT,
    compliancePct: compliancePct,
    goalMet: compliancePct >= SLA_COMPLIANCE_GOAL_PCT,
    changeSuccessPct: changeSuccessPct,
    reopenedCount: reopenedCount,
    closedTotal: closedTotal,
    counts: {
      totalActive: evaluated.length - excluidos,
      dentro: dentro,
      fuera: fuera,
      enCurso: enCurso,
      pausado: pausado,
      sinPolitica: sinPolitica,
      excluidos: excluidos,
      atRisk: atRiskCount
    },
    breachCauses: breachCauses,
    backlogBuckets: backlogBuckets,
    categoryMix: categoryMix,
    trendSeries: trendSeries,
    agentScorecards: agentScorecards,
    executiveSummary: executiveSummary
  };
}
