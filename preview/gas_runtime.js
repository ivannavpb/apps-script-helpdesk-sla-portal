/**
 * Local Node.js VM runtime for executing the exact `src/*.gs` files
 * with lightweight in-memory mocks of Google Apps Script services.
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC_DIR = path.resolve(__dirname, '..', 'src');

const GS_LOAD_ORDER = [
  'SlaEngine.gs',
  'Routing.gs',
  'SlaMonitor.gs',
  'Notifications.gs',
  'DemoData.gs',
  'Code.gs'
];

function createGasContext() {
  const scriptProps = new Map();
  const cacheMap = new Map();

  const PropertiesService = {
    getScriptProperties() {
      return {
        getProperty(key) {
          return scriptProps.has(key) ? scriptProps.get(key) : null;
        },
        setProperty(key, value) {
          scriptProps.set(key, String(value));
        },
        deleteProperty(key) {
          scriptProps.delete(key);
        }
      };
    }
  };

  const CacheService = {
    getScriptCache() {
      return {
        get(key) {
          return cacheMap.has(key) ? cacheMap.get(key) : null;
        },
        put(key, value) {
          cacheMap.set(key, String(value));
        },
        remove(key) {
          cacheMap.delete(key);
        }
      };
    }
  };

  const LockService = {
    getScriptLock() {
      return {
        waitLock() {},
        releaseLock() {}
      };
    }
  };

  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' },
    createHtmlOutputFromFile(filename) {
      const fullPath = path.join(SRC_DIR, filename.endsWith('.html') ? filename : filename + '.html');
      const content = fs.readFileSync(fullPath, 'utf8');
      return {
        getContent() {
          return content;
        }
      };
    },
    createTemplateFromFile(filename) {
      const fullPath = path.join(SRC_DIR, filename.endsWith('.html') ? filename : filename + '.html');
      const raw = fs.readFileSync(fullPath, 'utf8');
      const tpl = {
        evaluate() {
          const rendered = raw.replace(/<\?!=\s*include\(['"]([^'"]+)['"]\)\s*;?\s*\?>/g, (_, name) => {
            return HtmlService.createHtmlOutputFromFile(name).getContent();
          });
          return {
            _content: rendered,
            _title: filename,
            setTitle(t) {
              this._title = t;
              return this;
            },
            setXFrameOptionsMode() {
              return this;
            },
            getContent() {
              return this._content;
            }
          };
        }
      };
      return tpl;
    }
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    RegExp,
    Error,
    isFinite,
    PropertiesService,
    CacheService,
    LockService,
    HtmlService
  };

  const ctx = vm.createContext(sandbox);
  for (const file of GS_LOAD_ORDER) {
    const code = fs.readFileSync(path.join(SRC_DIR, file), 'utf8');
    vm.runInContext(code, ctx, { filename: file });
  }
  return ctx;
}

module.exports = { createGasContext, SRC_DIR };
