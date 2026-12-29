/**
 * Deterministic Synthetic Dataset for NovaRetail (100% Clean-Room)
 *
 * Provides fictional stores, support agents, on-call ("guardia") schedules,
 * and 28 realistic tickets covering every SLA status, reopen, pause, breach,
 * and evaluation work category so portals work out-of-the-box in demo mode.
 */

const DEMO_REFERENCE_NOW_ISO = '2026-11-18T15:30:00-04:00'; // Wednesday 15:30 UTC-4

const DEMO_STORES = [
  { code: 'ST-01', name: 'Nova Centro', remotePrefix: '842 110 20' },
  { code: 'ST-02', name: 'Nova Norte', remotePrefix: '842 220 30' },
  { code: 'ST-03', name: 'Nova Este', remotePrefix: '842 330 40' },
  { code: 'ST-04', name: 'Nova Oeste', remotePrefix: '842 440 50' },
  { code: 'ST-05', name: 'Nova Sur', remotePrefix: '842 550 60' },
  { code: 'ST-06', name: 'Nova Express', remotePrefix: '842 660 70' }
];

const DEMO_AGENTS = [
  { id: 'ag-1', name: 'Ana Morales', role: 'Especialista Soluciones TI', email: 'ana.morales@novaretail.demo' },
  { id: 'ag-2', name: 'Carlos Rivas', role: 'Ingeniero de Soporte L2', email: 'carlos.rivas@novaretail.demo' },
  { id: 'ag-3', name: 'Elena Duarte', role: 'Analista de Datos y ERP', email: 'elena.duarte@novaretail.demo' },
  { id: 'ag-4', name: 'Diego Silva', role: 'Especialista de Redes', email: 'diego.silva@novaretail.demo' },
  { id: 'ag-5', name: 'Sofía Méndez', role: 'Soporte Tiendas L1', email: 'sofia.mendez@novaretail.demo' }
];

const DEMO_ON_CALL_SCHEDULE = {
  '2026-11-14': { titular: 'ag-1', apoyo: ['ag-2'] }, // Saturday
  '2026-11-15': { titular: 'ag-1', apoyo: ['ag-5'] }, // Sunday
  '2026-11-16': { titular: 'ag-2', apoyo: ['ag-4'] }, // Monday evening
  '2026-11-17': { titular: 'ag-3', apoyo: ['ag-1'] }, // Tuesday evening
  '2026-11-18': { titular: 'ag-4', apoyo: ['ag-2'] }  // Wednesday evening
};

function buildInitialDemoTickets() {
  return [
    // ---- Closed WITHIN SLA (high compliance ~91%+) ----
    {
      id: 1001, code: 'NR-1001', portalLevel: 'L1', storeCode: 'ST-01', storeName: 'Nova Centro',
      requesterName: 'Laura Gómez', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-1', tags: ['acceso erp'], workCategory: 'Soporte',
      createdAt: '2026-11-04T09:00:00-04:00', assignedAt: '2026-11-04T09:02:00-04:00',
      closedAt: '2026-11-04T09:09:00-04:00', pauses: [], reopenCount: 0,
      description: 'Restablecimiento de sesión POS en caja 2 durante apertura.'
    },
    {
      id: 1002, code: 'NR-1002', portalLevel: 'L1', storeCode: 'ST-02', storeName: 'Nova Norte',
      requesterName: 'Pedro Salas', department: 'Operaciones Tienda', team: 'Periféricos y Hardware',
      category: 'Periféricos de Caja', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-5', tags: ['impresora termica'], workCategory: 'Soporte',
      createdAt: '2026-11-05T10:15:00-04:00', assignedAt: '2026-11-05T10:17:00-04:00',
      closedAt: '2026-11-05T10:24:00-04:00', pauses: [], reopenCount: 0,
      description: 'Reconfiguración de driver USB para impresora térmica de etiquetas.'
    },
    {
      id: 1003, code: 'NR-1003', portalLevel: 'L2', storeCode: null, storeName: null,
      requesterName: 'Marcos Vera', department: 'Control de Gestión', team: 'Soluciones y Soporte TI (L2)',
      category: 'Automatización', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-1', tags: ['acceso bigquery'], workCategory: 'Herramienta',
      createdAt: '2026-11-06T08:30:00-04:00', assignedAt: '2026-11-06T08:35:00-04:00',
      closedAt: '2026-11-06T08:58:00-04:00', pauses: [], reopenCount: 0,
      description: 'Automatización de tabla programada de ventas y margen diario en almacén analítico.'
    },
    {
      id: 1004, code: 'NR-1004', portalLevel: 'L1', storeCode: 'ST-03', storeName: 'Nova Este',
      requesterName: 'Valeria Ruiz', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'Impresora Fiscal / Térmica', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-2', tags: ['impresora fiscal critica'], workCategory: 'Soporte',
      createdAt: '2026-11-09T11:00:00-04:00', assignedAt: '2026-11-09T11:02:00-04:00',
      closedAt: '2026-11-09T11:16:00-04:00', pauses: [], reopenCount: 0,
      description: 'Desbloqueo de memoria de auditoría y prueba de reporte Z.'
    },
    {
      id: 1005, code: 'NR-1005', portalLevel: 'L2', storeCode: null, storeName: null,
      requesterName: 'Nadia León', department: 'Comercial', team: 'Precios y Costos',
      category: 'Soporte/Incidente', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-3', tags: ['integridad precio producto'], workCategory: 'Mejora',
      createdAt: '2026-11-10T09:10:00-04:00', assignedAt: '2026-11-10T09:12:00-04:00',
      closedAt: '2026-11-10T09:27:00-04:00', pauses: [], reopenCount: 0,
      description: 'Regla de validación previa para cargas masivas de listas promocionales.'
    },
    {
      id: 1006, code: 'NR-1006', portalLevel: 'L2', storeCode: null, storeName: null,
      requesterName: 'Andrés Pinto', department: 'Talento Humano', team: 'Soluciones y Soporte TI (L2)',
      category: 'Formación y Desarrollo', priority: 'Prioridad Baja', stage: 'Finalizado',
      assigneeId: 'ag-1', tags: ['permisos usuario erp'], workCategory: 'Formación',
      createdAt: '2026-11-10T14:00:00-04:00', assignedAt: '2026-11-10T14:05:00-04:00',
      closedAt: '2026-11-10T14:25:00-04:00', pauses: [], reopenCount: 0,
      description: 'Guía de inducción y matriz estándar de permisos ERP para supervisores de tienda.'
    },
    {
      id: 1007, code: 'NR-1007', portalLevel: 'L1', storeCode: 'ST-04', storeName: 'Nova Oeste',
      requesterName: 'Luis Herrera', department: 'Operaciones Tienda', team: 'Operaciones y Reembolsos',
      category: 'Cancelación / Reembolso de Cuotas', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-2', tags: ['extraccion nota credito'], workCategory: 'Soporte',
      createdAt: '2026-11-11T10:00:00-04:00', assignedAt: '2026-11-11T10:03:00-04:00',
      closedAt: '2026-11-11T10:18:00-04:00', pauses: [], reopenCount: 0,
      description: 'Emisión de nota de crédito para orden cancelada por cliente.'
    },
    {
      id: 1008, code: 'NR-1008', portalLevel: 'L2', storeCode: null, storeName: null,
      requesterName: 'Camila Soto', department: 'Logística', team: 'Soluciones y Soporte TI (L2)',
      category: 'Proyecto', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-3', tags: ['gestion presupuesto'], workCategory: 'Herramienta',
      createdAt: '2026-11-12T08:15:00-04:00', assignedAt: '2026-11-12T08:20:00-04:00',
      closedAt: '2026-11-12T09:05:00-04:00', pauses: [], reopenCount: 0,
      description: 'Panel de control de inventario en tránsito y alertas automáticas por tienda.'
    },
    {
      id: 1009, code: 'NR-1009', portalLevel: 'L1', storeCode: 'ST-05', storeName: 'Nova Sur',
      requesterName: 'Rosa Delgado', department: 'Operaciones Tienda', team: 'Redes y Conectividad',
      category: 'Redes y Conectividad', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-4', tags: ['conectividad fiscal'], workCategory: 'Soporte',
      createdAt: '2026-11-12T13:10:00-04:00', assignedAt: '2026-11-12T13:15:00-04:00',
      closedAt: '2026-11-12T13:55:00-04:00', pauses: [], reopenCount: 0,
      description: 'Failover de enlace secundario LTE para mantener facturación continua.'
    },
    {
      id: 1010, code: 'NR-1010', portalLevel: 'L1', storeCode: 'ST-06', storeName: 'Nova Express',
      requesterName: 'Jorge Blanco', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-5', tags: ['verificacion de reportes'], workCategory: 'Soporte',
      createdAt: '2026-11-13T09:30:00-04:00', assignedAt: '2026-11-13T09:32:00-04:00',
      closedAt: '2026-11-13T09:44:00-04:00', pauses: [], reopenCount: 0,
      description: 'Validación de cuadre diario entre reporte POS y cierre contable.'
    },
    {
      id: 1011, code: 'NR-1011', portalLevel: 'L2', storeCode: null, storeName: null,
      requesterName: 'Héctor Peña', department: 'Infraestructura', team: 'Redes y Conectividad',
      category: 'Mejora de Proceso', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-4', tags: ['configuracion nueva tienda'], workCategory: 'Mejora',
      createdAt: '2026-11-13T11:00:00-04:00', assignedAt: '2026-11-13T11:05:00-04:00',
      closedAt: '2026-11-13T11:45:00-04:00', pauses: [], reopenCount: 0,
      description: 'Plantilla estandarizada de VLAN y firewall para aperturas Express.'
    },
    {
      id: 1012, code: 'NR-1012', portalLevel: 'L1', storeCode: 'ST-01', storeName: 'Nova Centro',
      requesterName: 'Laura Gómez', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-1', tags: ['medios de pago'], workCategory: 'Soporte',
      // Weekend on-call (Saturday) handled by titular ag-1 within 10 min!
      createdAt: '2026-11-14T11:00:00-04:00', assignedAt: '2026-11-14T11:01:00-04:00',
      closedAt: '2026-11-14T11:08:00-04:00', pauses: [], reopenCount: 0,
      description: 'Activación de método de pago móvil de respaldo en caja 1 (guardia sábado).'
    },
    {
      id: 1013, code: 'NR-1013', portalLevel: 'L1', storeCode: 'ST-02', storeName: 'Nova Norte',
      requesterName: 'Pedro Salas', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'Impresora Fiscal / Térmica', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-2', tags: ['actualizacion firmware'], workCategory: 'Mejora',
      createdAt: '2026-11-16T08:00:00-04:00', assignedAt: '2026-11-16T08:10:00-04:00',
      closedAt: '2026-11-17T10:00:00-04:00', pauses: [], reopenCount: 0,
      description: 'Actualización programada de firmware fiscal v4.2 en cajas 1 y 2.'
    },
    {
      id: 1014, code: 'NR-1014', portalLevel: 'L2', storeCode: null, storeName: null,
      requesterName: 'Elena Vargas', department: 'Finanzas', team: 'Soluciones y Soporte TI (L2)',
      category: 'Mejora de Proceso', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-3', tags: ['actualizacion metas'], workCategory: 'Mejora',
      createdAt: '2026-11-16T10:00:00-04:00', assignedAt: '2026-11-16T10:15:00-04:00',
      closedAt: '2026-11-16T11:30:00-04:00', pauses: [], reopenCount: 0,
      description: 'Automatización de carga mensual de metas por tienda y categoría.'
    },
    {
      id: 1015, code: 'NR-1015', portalLevel: 'L1', storeCode: 'ST-03', storeName: 'Nova Este',
      requesterName: 'Valeria Ruiz', department: 'Operaciones Tienda', team: 'Soporte Alianzas',
      category: 'Alianzas y Activaciones', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-5', tags: ['acceso portal'], workCategory: 'Soporte',
      createdAt: '2026-11-17T09:00:00-04:00', assignedAt: '2026-11-17T09:05:00-04:00',
      closedAt: '2026-11-17T09:22:00-04:00', pauses: [], reopenCount: 0,
      description: 'Habilitación de credenciales de aliado comercial para nueva asesora.'
    },
    {
      id: 1016, code: 'NR-1016', portalLevel: 'L2', storeCode: null, storeName: null,
      requesterName: 'Marcos Vera', department: 'Control de Gestión', team: 'Soluciones y Soporte TI (L2)',
      category: 'Automatización', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-2', tags: ['acceso bigquery'], workCategory: 'Herramienta',
      createdAt: '2026-11-17T13:00:00-04:00', assignedAt: '2026-11-17T13:05:00-04:00',
      closedAt: '2026-11-17T13:29:00-04:00', pauses: [], reopenCount: 0,
      description: 'Despliegue de alerta automatizada de discrepancias de inventario ERP vs físico.'
    },
    {
      id: 1017, code: 'NR-1017', portalLevel: 'L1', storeCode: 'ST-04', storeName: 'Nova Oeste',
      requesterName: 'Luis Herrera', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-1', tags: ['pedidos duplicados'], workCategory: 'Soporte',
      // Demonstrates pause during Falla Externa -> still finishes WITHIN 30 min SLA!
      createdAt: '2026-11-17T14:00:00-04:00', assignedAt: '2026-11-17T14:00:00-04:00',
      closedAt: '2026-11-17T15:05:00-04:00',
      pauses: [{ start: '2026-11-17T14:12:00-04:00', end: '2026-11-17T14:57:00-04:00', reason: 'Falla Externa' }],
      reopenCount: 0,
      description: 'Depuración de orden duplicada tras microcorte del proveedor ISP.'
    },
    {
      id: 1018, code: 'NR-1018', portalLevel: 'L1', storeCode: 'ST-05', storeName: 'Nova Sur',
      requesterName: 'Rosa Delgado', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Media', stage: 'Finalizado',
      assigneeId: 'ag-3', tags: ['error nota devolucion'], workCategory: 'Soporte',
      // Reopened once, still resolved within 15 min working time (paused while initially Finalizado)
      createdAt: '2026-11-18T08:30:00-04:00', assignedAt: '2026-11-18T08:30:00-04:00',
      closedAt: '2026-11-18T09:15:00-04:00',
      pauses: [{ start: '2026-11-18T08:38:00-04:00', end: '2026-11-18T09:10:00-04:00', reason: 'Finalizado' }],
      reopenCount: 1,
      description: 'Corrección de secuencia de nota de devolución (reabierto para ajustar fecha).'
    },

    // ---- Breached SLA (2 tickets -> ~90%+ compliance overall!) ----
    {
      id: 1019, code: 'NR-1019', portalLevel: 'L1', storeCode: 'ST-02', storeName: 'Nova Norte',
      requesterName: 'Pedro Salas', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Alta', stage: 'Finalizado',
      assigneeId: 'ag-5', tags: ['acceso correo'], workCategory: 'Soporte',
      createdAt: '2026-11-16T14:00:00-04:00', assignedAt: '2026-11-16T14:00:00-04:00',
      closedAt: '2026-11-16T14:22:00-04:00', pauses: [], reopenCount: 0,
      slaBreachedFlag: true, breachReason: 'Alta concurrencia en hora pico',
      description: 'Desbloqueo de cuenta corporativa de supervisora de turno.'
    },
    {
      id: 1020, code: 'NR-1020', portalLevel: 'L1', storeCode: 'ST-03', storeName: 'Nova Este',
      requesterName: 'Valeria Ruiz', department: 'Operaciones Tienda', team: 'Redes y Conectividad',
      category: 'Redes y Conectividad', priority: 'Prioridad Alta', stage: 'En Proceso',
      assigneeId: 'ag-4', tags: ['impresora fiscal critica'], workCategory: 'Soporte',
      createdAt: '2026-11-18T14:40:00-04:00', assignedAt: '2026-11-18T14:45:00-04:00',
      closedAt: null, pauses: [], reopenCount: 0,
      slaBreachedFlag: true, breachReason: 'Dependencia de técnico en sitio',
      description: 'Pérdida de comunicación serial con impresora fiscal en caja 3.'
    },

    // ---- Active OPEN tickets: En Riesgo (>=80%), En Curso, Pausado, Sin Política, Desestimado ----
    {
      id: 1021, code: 'NR-1021', portalLevel: 'L1', storeCode: 'ST-01', storeName: 'Nova Centro',
      requesterName: 'Laura Gómez', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Alta', stage: 'En Proceso',
      assigneeId: 'ag-1', tags: ['permisos usuario erp'], workCategory: 'Soporte',
      // Assigned at 15:04 -> 26 min elapsed of 30 min = 86.7% -> EN RIESGO!
      createdAt: '2026-11-18T15:02:00-04:00', assignedAt: '2026-11-18T15:04:00-04:00',
      closedAt: null, pauses: [], reopenCount: 0,
      description: 'Ajuste urgente de perfil de caja para cobertura de turno vespertino.'
    },
    {
      id: 1022, code: 'NR-1022', portalLevel: 'L1', storeCode: 'ST-06', storeName: 'Nova Express',
      requesterName: 'Jorge Blanco', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'Impresora Fiscal / Térmica', priority: 'Prioridad Media', stage: 'En Proceso',
      assigneeId: 'ag-2', tags: ['gestion presupuesto'], workCategory: 'Soporte',
      // Assigned at 15:10 -> 20 min elapsed of 60 min = 33.3% -> EN CURSO
      createdAt: '2026-11-18T15:08:00-04:00', assignedAt: '2026-11-18T15:10:00-04:00',
      closedAt: null, pauses: [], reopenCount: 0,
      description: 'Actualización de parámetros de presupuesto semanal para formato Express.'
    },
    {
      id: 1023, code: 'NR-1023', portalLevel: 'L1', storeCode: 'ST-05', storeName: 'Nova Sur',
      requesterName: 'Rosa Delgado', department: 'Operaciones Tienda', team: 'Redes y Conectividad',
      category: 'Redes y Conectividad', priority: 'Prioridad Alta', stage: 'Falla Externa',
      assigneeId: 'ag-4', tags: ['conectividad fiscal'], workCategory: 'Soporte',
      // Paused in Falla Externa since 14:40 -> only 15 min elapsed of 60 min -> PAUSADO
      createdAt: '2026-11-18T14:20:00-04:00', assignedAt: '2026-11-18T14:25:00-04:00',
      closedAt: null,
      pauses: [{ start: '2026-11-18T14:40:00-04:00', end: null, reason: 'Falla Externa' }],
      reopenCount: 0,
      description: 'Caída general del enlace de fibra del proveedor en zona Sur (en espera de ISP).'
    },
    {
      id: 1024, code: 'NR-1024', portalLevel: 'L1', storeCode: 'ST-04', storeName: 'Nova Oeste',
      requesterName: 'Luis Herrera', department: 'Operaciones Tienda', team: 'Infraestructura',
      category: 'Infraestructura de Tienda', priority: 'Prioridad Baja', stage: 'Nuevo',
      assigneeId: null, tags: ['mobiliario vitrina'], workCategory: 'Soporte',
      // Unassigned & unmapped tag -> SIN_POLITICA
      createdAt: '2026-11-18T13:20:00-04:00', assignedAt: null,
      closedAt: null, pauses: [], reopenCount: 0,
      description: 'Ajuste de cerradura en vitrina lateral de exhibición.'
    },
    {
      id: 1025, code: 'NR-1025', portalLevel: 'L1', storeCode: 'ST-02', storeName: 'Nova Norte',
      requesterName: 'Pedro Salas', department: 'Operaciones Tienda', team: 'Soporte Tiendas L1',
      category: 'ERP / Punto de Venta', priority: 'Prioridad Baja', stage: 'Desestimado',
      assigneeId: 'ag-5', tags: ['acceso erp'], workCategory: 'Soporte',
      createdAt: '2026-11-15T12:00:00-04:00', assignedAt: '2026-11-15T12:05:00-04:00',
      closedAt: '2026-11-15T12:15:00-04:00', pauses: [], reopenCount: 0,
      dismissReason: 'Solicitud duplicada por tienda',
      description: 'Ticket duplicado reportado simultáneamente por dos cajeros.'
    }
  ];
}
