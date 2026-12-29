/**
 * Zero-dependency local HTTP preview server for the Google Apps Script Web App.
 *
 * Serves all 4 HTML portals via `doGet({ parameter: { page } })` and injects a
 * transparent `google.script.run` browser shim backed by POST /api/rpc executing
 * the exact `src/*.gs` functions.
 */

'use strict';

const http = require('node:http');
const { URL } = require('node:url');
const { createGasContext } = require('./gas_runtime');

const PORT = Number(process.env.PORT || 8080);

const ALLOWED_RPC_FUNCTIONS = new Set([
  'authenticatePortalUser',
  'getPortalBootstrapData',
  'submitL1Ticket',
  'submitL2Ticket',
  'getPortalTickets',
  'getAgentSlaBundle',
  'getInsightsBundle',
  'updateSlaPolicyOverride',
  'resetDemoState'
]);

const GOOGLE_SCRIPT_RUN_SHIM = `
<script>
(function () {
  if (window.google && window.google.script && window.google.script.run) return;
  function makeRunner(onSuccess, onFailure) {
    return new Proxy({}, {
      get(_, prop) {
        if (prop === 'withSuccessHandler') {
          return (fn) => makeRunner(fn, onFailure);
        }
        if (prop === 'withFailureHandler') {
          return (fn) => makeRunner(onSuccess, fn);
        }
        return function (...args) {
          fetch('/api/rpc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fn: String(prop), args })
          })
            .then((r) => r.json())
            .then((payload) => {
              if (payload.error) {
                if (onFailure) onFailure(new Error(payload.error));
                else console.error('[RPC Error]', payload.error);
              } else if (onSuccess) {
                onSuccess(payload.result);
              }
            })
            .catch((err) => {
              if (onFailure) onFailure(err);
              else console.error('[RPC Network Error]', err);
            });
        };
      }
    });
  }
  window.google = { script: { run: makeRunner(null, null) } };
})();
</script>
`;

function createPreviewServer() {
  const gas = createGasContext();

  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url, 'http://localhost:' + PORT);

    if (req.method === 'POST' && reqUrl.pathname === '/api/rpc') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const fnName = String(parsed.fn || '');
          const args = Array.isArray(parsed.args) ? parsed.args : [];
          if (!ALLOWED_RPC_FUNCTIONS.has(fnName) || typeof gas[fnName] !== 'function') {
            res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Unknown RPC function: ' + fnName }));
            return;
          }
          const result = gas[fnName](...args);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ result }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: String(err && err.message ? err.message : err) }));
        }
      });
      return;
    }

    if (req.method === 'GET' && (reqUrl.pathname === '/' || reqUrl.pathname === '/index.html')) {
      const page = reqUrl.searchParams.get('page') || 'l1';
      const output = gas.doGet({ parameter: { page } });
      const html = output.getContent().replace('<head>', '<head>' + GOOGLE_SCRIPT_RUN_SHIM);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  });
}

if (require.main === module) {
  const server = createPreviewServer();
  server.listen(PORT, () => {
    console.log('NovaRetail Apps Script Local Preview running at http://localhost:' + PORT);
    console.log('  Portal Tiendas L1:     http://localhost:' + PORT + '/?page=l1');
    console.log('  Portal Corporativo L2: http://localhost:' + PORT + '/?page=l2');
    console.log('  Mi SLA & Calendario:   http://localhost:' + PORT + '/?page=sla');
    console.log('  Insights Gerenciales:  http://localhost:' + PORT + '/?page=insights');
  });
}

module.exports = { createPreviewServer };
