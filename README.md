# 🎫 Suite Multi-Portal de Tickets y Gestión de SLA (`apps-script-helpdesk-sla-portal`)

[![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![Google Apps Script](https://img.shields.io/badge/Google_Apps_Script-V8-4285F4?logo=google&logoColor=white)](src/appsscript.json)
[![Tailwind CSS](https://img.shields.io/badge/UI-Tailwind_CSS-38BDF8?logo=tailwindcss&logoColor=white)](src/PortalL1.html)
[![Chart.js](https://img.shields.io/badge/Charts-Chart.js-FF6384?logo=chartdotjs&logoColor=white)](src/InsightsDashboard.html)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](package.json)

Suite **multi-portal de soporte TI, recepción unificada de requerimientos y control de SLA de precisión** diseñada para **Google Apps Script (V8)** con frontend moderno en **Tailwind CSS + Chart.js**, lista para desplegar con `clasp` **y** ejecutable en 1 comando mediante un simulador local con datos sintéticos.

> **Nota de portafolio (*clean-room*):** Este repositorio está escrito 100% desde cero con fines demostrativos utilizando datos sintéticos de la cadena retail ficticia **NovaRetail** (6 tiendas, 5 especialistas de soporte y 25 tickets realistas). Refleja la arquitectura real utilizada para elevar el cumplimiento de SLA de incidentes en tiendas por encima de la meta del **90%** y sustituir solicitudes informales por flujos trazables.

---

## 🏗️ Arquitectura General

```mermaid
flowchart TB
    subgraph PORTALES["Portales Web (HTML5 + Tailwind CSS + Chart.js)"]
        L1["Portal Tiendas (L1)<br/>Formularios condicionales · Ctrl+V · UUID"]
        L2["Portal Corporativo (L2)<br/>5 áreas · Matriz ERP · Proyectos"]
        AG["Mi SLA & Calendario<br/>KPIs clicables · En Riesgo ≥80% · Guardias"]
        MG["Insights Gerenciales<br/>Meta ≥90% · SLA Equipo · Editor Políticas"]
    end

    subgraph GAS["Backend Google Apps Script (src/*.gs)"]
        CODE["Code.gs<br/>Router doGet · Auth + 2FA OTP · LockService Idempotente"]
        ROUTE["Routing.gs<br/>Validaciones condicionales y enrutamiento por equipo"]
        SLA["SlaEngine.gs<br/>Reloj UTC-4 · Guardias · Pausas · SS-1..SS-8"]
        MON["SlaMonitor.gs<br/>Detector de vencimientos y KPIs operativos"]
        NOTIF["Notifications.gs<br/>Telegram Bot HTML + MailApp (vía ScriptProperties)"]
    end

    PORTALES --> CODE
    CODE --> ROUTE
    CODE --> SLA
    CODE --> MON
    CODE --> NOTIF
```

---

## ✨ Funcionalidades Clave

### 1. Portal Tiendas L1 (`src/PortalL1.html`)
- **Formularios condicionales dinámicos:** 11 categorías de soporte que despliegan campos específicos y validaciones en servidor (Infraestructura con 4 prioridades, Periféricos multi-selección, Reembolsos > USD 30 con cuenta obligatoria, Compras sin obligatoriedad de foto).
- **Pegado directo de evidencias (`Ctrl+V`)** con redimensionado en cliente y vista previa instantánea.
- **Auto-completado de ID remoto** por combinación `Tienda + Caja`.
- **Prevención de duplicados:** UUID por solicitud (`clientRequestId`) protegido con `LockService` + `CacheService`.
- **Flujo interactivo de Auth + 2FA OTP** de 6 dígitos.

### 2. Portal Corporativo L2 (`src/PortalL2.html`)
- **5 áreas destino:** *Soluciones y Soporte TI*, *Redes y Conectividad*, *Soporte Operativo*, *Desarrollo de Software* (enrutado vía correo + log analítico) y *Precios y Costos*.
- **Matriz granular de permisos ERP:** selección por módulo (`Ventas`, `Inventario`, `Compras`, `Contabilidad`, `POS`, `CRM`, `Facturación`, `RRHH`) con niveles `Sin acceso / Lectura / Editor / Admin`.

### 3. Motor de SLA de Precisión (`src/SlaEngine.gs`)
- **Horario laboral real (UTC-4):** Lunes a Viernes `08:00–17:00` siempre cuenta; las noches y fines de semana se congelan automáticamente.
- **Extensión inteligente por guardias (*On-Call*):** `17:00–21:00` (L–V) y `08:00–21:00` (Sáb–Dom) solo cuentan si el especialista está programado como **`titular`**, o como **`apoyo`** cuando el ticket fue asignado durante ventana de guardia.
- **Pausas exactas y reaperturas:** descuenta intervalos en `Falla Externa` y el tiempo transcurrido en `Finalizado` antes de una reapertura, midiendo además la **Tasa de Éxito de Cambios**.
- **Políticas `SS-1` a `SS-8` con precedencia estricta:** si un ticket posee varias etiquetas, aplica el límite más exigente; además permite **editar tiempos SLA en vivo** desde el panel gerencial.

| Código | Alcance | Tiempo Límite Base |
| :--- | :--- | :---: |
| **SS-1** | Accesos (Correo/ERP), Impresora Térmica, Tarifas y Medios de Pago | **10 min** |
| **SS-2** | Verificación de Reportes POS y Notas de Devolución | **15 min** |
| **SS-3** | Impresora Fiscal Crítica, Notas de Crédito e Integridad de Precios | **20 min** |
| **SS-4** | Gestión de Accesos AppSheet / Portales | **25 min** |
| **SS-5** | Permisos ERP, Pedidos Duplicados y Data Warehouse | **30 min** |
| **SS-6** | Presupuestos, Conectividad Fiscal y Alta de Nueva Tienda | **1 h** |
| **SS-7** | Actualización de Metas y Objetivos | **2 h** |
| **SS-8** | Actualización de Firmware Fiscal e Inspecciones Anuales | **26 h** |

### 4. Mi SLA & Calendario (`src/SlaDashboard.html`) e Insights Gerenciales (`src/InsightsDashboard.html`)
- **6 tarjetas KPI clicables** (*Todos, Dentro de SLA, Fuera de SLA, En curso, Pausado, Sin política*), toggle **En Riesgo (≥80%)**, barras de consumo SLA y **calendario mensual con guardias**.
- **Panel Gerencial (*Dashboard* y *SLA Equipo*):** indicador de cumplimiento global vs. **Meta ≥90%**, tasa de éxito sin reapertura, tendencia Entrada vs. Salida, motivos de incumplimiento, backlog por antigüedad, anillos SVG clicables por especialista con *drill-down* de tickets, lectura ejecutiva automática y **Editor en vivo de tiempos SLA**.

---

## 🚀 Cómo Probarlo Localmente (Sin Cuenta de Google)

Este repositorio incluye un servidor local **sin dependencias externas** (`preview/server.js`) que ejecuta los **mismos archivos `src/*.gs`** en un contexto Node.js emulando `google.script.run`, `PropertiesService`, `CacheService` y `LockService`:

```bash
# 1. Ejecutar suite de pruebas automatizadas (Node 20+)
npm test

# 2. Iniciar vista previa local de los 4 portales
npm run preview
```

Luego abre en tu navegador:
- **Portal Tiendas L1:** http://localhost:8080/?page=l1
- **Portal Corporativo L2:** http://localhost:8080/?page=l2
- **Mi SLA & Calendario:** http://localhost:8080/?page=sla
- **Insights Gerenciales:** http://localhost:8080/?page=insights

---

## ☁️ Despliegue Real en Google Apps Script (`clasp`)

1. Copia `.clasp.example.json` a `.clasp.json` y coloca el `scriptId` de tu proyecto de Apps Script.
2. Sube el código de `src/` con `clasp push`.
3. *(Opcional)* Configura `TELEGRAM_BOT_TOKEN`, `TELEGRAM_DEFAULT_CHAT_ID` y `DEV_INBOX_EMAIL` en **Configuración del proyecto → Propiedades de secuencia de comandos (`ScriptProperties`)** para activar alertas reales.
4. Publica como **Aplicación Web** desde *Implementar → Nueva implementación*.

---

## 👩‍💻 Autoría

Desarrollado por **Ivanna Pérez** — [LinkedIn](https://www.linkedin.com/in/ivanna-p%C3%A9rez-4154382ab) · [GitHub](https://github.com/ivannavpb)
