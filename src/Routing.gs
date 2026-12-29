/**
 * L1 (Store) & L2 (Corporate) Ticket Validation, Automatic Routing & Idempotency Rules
 */

const VALID_INFRA_PRIORITIES = [
  'Emergencia',
  'Prioridad Alta',
  'Prioridad Media',
  'Prioridad Baja'
];

const L1_SUPPORT_TYPES = [
  'ERP / Punto de Venta',
  'Impresora Fiscal / Térmica',
  'Redes y Conectividad',
  'Periféricos de Caja',
  'Terminal Bancario (POS)',
  'Cámaras de Seguridad',
  'Biométrico de Asistencia',
  'Infraestructura de Tienda',
  'Cancelación / Reembolso de Cuotas',
  'Alianzas y Activaciones',
  'Solicitud de Compra'
];

const L2_TARGET_AREAS = [
  'Soluciones y Soporte TI',
  'Redes y Conectividad',
  'Soporte Operativo',
  'Desarrollo de Software',
  'Precios y Costos'
];

const L2_REQUEST_TYPES = [
  'Soporte/Incidente',
  'Mejora de Proceso',
  'Automatización',
  'Proyecto',
  'Formación y Desarrollo'
];

const PHONE_REGEX_VE = /^0\d{10}$/;

function validateL1Payload(payload) {
  const errors = [];
  const p = payload || {};

  if (!String(p.coordinatorName || '').trim()) {
    errors.push('El nombre del coordinador o solicitante es obligatorio.');
  }
  const cleanPhone = String(p.phone || '').replace(/[\s-]/g, '');
  if (!PHONE_REGEX_VE.test(cleanPhone)) {
    errors.push('El teléfono debe tener 11 dígitos iniciando en 0 (ej. 04141234567).');
  }
  if (!String(p.storeCode || '').trim()) {
    errors.push('Debe seleccionar una tienda válida.');
  }
  if (L1_SUPPORT_TYPES.indexOf(p.supportType) === -1) {
    errors.push('Tipo de soporte L1 no válido.');
  }
  if (String(p.description || '').trim().length < 10) {
    errors.push('Describe el incidente con al menos 10 caracteres.');
  }

  // Evidence required for all types except Purchase Requests
  const images = Array.isArray(p.evidenceImages) ? p.evidenceImages : [];
  if (p.supportType !== 'Solicitud de Compra' && images.length === 0) {
    errors.push('Debes adjuntar o pegar (Ctrl+V) al menos una evidencia fotográfica.');
  }

  // Conditional validations
  if (p.supportType === 'Infraestructura de Tienda') {
    if (!String(p.infraIssue || '').trim()) {
      errors.push('Indica el tipo de falla de infraestructura.');
    }
    if (VALID_INFRA_PRIORITIES.indexOf(p.infraPriority) === -1) {
      errors.push('Prioridad de infraestructura inválida.');
    }
  }

  if (p.supportType === 'Periféricos de Caja') {
    const items = Array.isArray(p.peripherals) ? p.peripherals : [];
    if (items.length === 0) {
      errors.push('Selecciona al menos un periférico afectado.');
    }
  }

  if (p.supportType === 'Cancelación / Reembolso de Cuotas') {
    if (!String(p.refundClientName || '').trim() || !String(p.refundOrderNumber || '').trim()) {
      errors.push('Nombre del cliente y número de orden son obligatorios para reembolsos.');
    }
    if (p.refundPaid === 'Si') {
      const amount = Number(p.refundAmount || 0);
      if (!amount || amount <= 0) {
        errors.push('Indica un monto de reembolso mayor a 0.');
      }
      if (amount > 30 && !String(p.refundAccount || '').trim()) {
        errors.push('Para reembolsos mayores a USD 30 es obligatorio indicar número de cuenta.');
      }
    }
  }

  if (p.supportType === 'Solicitud de Compra' && !String(p.requesterRole || '').trim()) {
    errors.push('Indica el cargo del solicitante para compras.');
  }

  return {
    valid: errors.length === 0,
    errors: errors
  };
}

function routeL1Ticket(payload) {
  const type = payload.supportType;
  if (type === 'Infraestructura de Tienda') {
    return { team: 'Infraestructura', defaultTag: 'SS-6', priority: payload.infraPriority || 'Prioridad Media' };
  }
  if (type === 'Redes y Conectividad') {
    return { team: 'Redes y Conectividad', defaultTag: 'conectividad fiscal', priority: 'Prioridad Alta' };
  }
  if (type === 'Periféricos de Caja') {
    return { team: 'Periféricos y Hardware', defaultTag: 'impresora termica', priority: 'Prioridad Media' };
  }
  if (type === 'Cancelación / Reembolso de Cuotas') {
    if (payload.refundPaid === 'Si') {
      return { team: 'Operaciones y Reembolsos', defaultTag: 'extraccion nota credito', priority: 'Prioridad Alta' };
    }
    return { team: 'Cancelaciones', defaultTag: 'error nota devolucion', priority: 'Prioridad Media' };
  }
  if (type === 'Solicitud de Compra') {
    return { team: 'Compras y Suministros', defaultTag: 'gestion presupuesto', priority: 'Prioridad Baja' };
  }
  if (type === 'Alianzas y Activaciones') {
    return { team: 'Soporte Alianzas', defaultTag: 'acceso portal', priority: 'Prioridad Media' };
  }
  if (type === 'Impresora Fiscal / Térmica') {
    return { team: 'Soporte Tiendas L1', defaultTag: 'impresora fiscal critica', priority: 'Prioridad Alta' };
  }
  return { team: 'Soporte Tiendas L1', defaultTag: 'acceso erp', priority: 'Prioridad Media' };
}

function validateL2Payload(payload) {
  const errors = [];
  const p = payload || {};

  if (L2_TARGET_AREAS.indexOf(p.targetArea) === -1) {
    errors.push('Área destino no válida.');
  }
  if (!String(p.requesterName || '').trim()) {
    errors.push('El nombre del solicitante es obligatorio.');
  }
  if (!String(p.department || '').trim()) {
    errors.push('Selecciona la dirección o gerencia solicitante.');
  }
  if (L2_REQUEST_TYPES.indexOf(p.requestType) === -1) {
    errors.push('Tipo de requerimiento no válido.');
  }
  if (String(p.description || '').trim().length < 10) {
    errors.push('Describe el requerimiento con al menos 10 caracteres.');
  }

  if (p.targetArea === 'Precios y Costos' && p.requestType !== 'Soporte/Incidente') {
    errors.push('El área de Precios y Costos solo admite requerimientos de tipo Soporte/Incidente.');
  }

  if (p.targetArea === 'Desarrollo de Software') {
    if (!String(p.devProblem || '').trim() || !String(p.devAcceptance || '').trim()) {
      errors.push('Para Desarrollo debes completar el Problema Actual y los Criterios de Aceptación.');
    }
  }

  if (p.subCategory === 'Creación de Usuario ERP') {
    const matrix = p.erpPermissions || {};
    const selectedModules = Object.keys(matrix).filter(function (mod) {
      return matrix[mod] && matrix[mod] !== 'Sin acceso';
    });
    if (!String(p.erpEmployeeName || '').trim() || selectedModules.length === 0) {
      errors.push('Indica el nombre del colaborador y al menos un módulo ERP en la matriz de permisos.');
    }
  }

  return {
    valid: errors.length === 0,
    errors: errors
  };
}

function routeL2Ticket(payload) {
  const area = payload.targetArea;
  if (area === 'Desarrollo de Software') {
    return {
      deliveryChannel: 'EMAIL_AND_WAREHOUSE_LOG',
      team: 'Ingeniería y Desarrollo',
      defaultTag: 'gestion presupuesto',
      workCategory: 'Herramienta'
    };
  }
  if (area === 'Precios y Costos') {
    return {
      deliveryChannel: 'HELPDESK_TICKET',
      team: 'Precios y Costos',
      defaultTag: 'integridad precio producto',
      workCategory: 'Soporte'
    };
  }
  if (area === 'Redes y Conectividad') {
    return {
      deliveryChannel: 'HELPDESK_TICKET',
      team: 'Redes y Conectividad',
      defaultTag: 'acceso erp',
      workCategory: 'Soporte'
    };
  }
  if (area === 'Soporte Operativo') {
    return {
      deliveryChannel: 'HELPDESK_TICKET',
      team: 'Soporte Operativo',
      defaultTag: 'pedidos duplicados',
      workCategory: 'Soporte'
    };
  }

  const workCategoryMap = {
    'Soporte/Incidente': 'Soporte',
    'Mejora de Proceso': 'Mejora',
    'Automatización': 'Herramienta',
    'Proyecto': 'Herramienta',
    'Formación y Desarrollo': 'Formación'
  };
  return {
    deliveryChannel: 'HELPDESK_TICKET',
    team: 'Soluciones y Soporte TI (L2)',
    defaultTag: payload.subCategory === 'Creación de Usuario ERP' ? 'permisos usuario erp' : 'acceso bigquery',
    workCategory: workCategoryMap[payload.requestType] || 'Soporte'
  };
}
