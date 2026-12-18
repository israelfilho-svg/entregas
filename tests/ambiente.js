// Ambiente simulado do Apps Script: planilha em memória + serviços do Google.
// Usado pelos testes e pelo servidor local (tests/servidor-local.js).
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function criarAmbiente() {
  const abas = {};
  function novaAba(nome) {
    const dados = [];
    const largura = () => Math.max(0, ...dados.map(l => l.length));
    const garantir = (r, c) => {
      while (dados.length < r) dados.push([]);
      const l = dados[r - 1];
      while (l.length < c) l.push('');
    };
    const sh = {
      _dados: dados,
      getName: () => nome,
      // como o Sheets: o apóstrofo inicial só marca texto e não volta na leitura
      getDataRange: () => ({ getValues: () => dados.map(l => { const x = l.map(v => (typeof v === 'string' && v[0] === "'") ? v.slice(1) : v); while (x.length < largura()) x.push(''); return x; }) }),
      appendRow: (linha) => { dados.push(linha.slice()); },
      getLastColumn: () => largura(),
      getLastRow: () => dados.length,
      getMaxRows: () => Math.max(dados.length, 1000),
      setFrozenRows() {}, setTabColor() {},
      deleteRow: (r) => { dados.splice(r - 1, 1); },
      getRange(r, c, nr = 1, nc = 1) {
        const rg = {
          getValues: () => { garantir(r + nr - 1, c + nc - 1); return dados.slice(r - 1, r - 1 + nr).map(l => l.slice(c - 1, c - 1 + nc)); },
          setValues: (v) => { v.forEach((l, i) => l.forEach((x, j) => { garantir(r + i, c + j); dados[r - 1 + i][c - 1 + j] = x; })); return rg; },
          setValue: (x) => { garantir(r, c); dados[r - 1][c - 1] = x; return rg; },
          setFontWeight: () => rg, setBackground: () => rg, setNumberFormat: () => rg
        };
        return rg;
      }
    };
    return sh;
  }
  const ss = {
    getSheetByName: (n) => abas[n] || null,
    insertSheet: (n) => (abas[n] = novaAba(n)),
    getSheets: () => Object.values(abas),
    deleteSheet: (sh) => { delete abas[sh.getName()]; },
    setSpreadsheetTimeZone() {}
  };
  abas['Página1'] = novaAba('Página1');

  const cache = new Map();
  const logs = [];
  const ctx = {
    console: { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push('ERRO ' + a.join(' ')) },
    JSON, Math, Date, String, Object, parseInt, Error,
    SpreadsheetApp: { openById: () => ss },
    CacheService: { getScriptCache: () => ({
      get: (k) => (cache.has(k) ? cache.get(k) : null),
      put: (k, v) => cache.set(k, v),
      remove: (k) => cache.delete(k)
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, txt) => Array.from(crypto.createHash('sha256').update(txt, 'utf8').digest()),
      base64EncodeWebSafe: (bytes) => Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, tz, fmt) => {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
        return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
      }
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (t) => ({ setMimeType: () => ({ texto: t }) })
    }
  };
  vm.createContext(ctx);
  const dir = path.join(__dirname, '..', 'backend');
  const ordem = ['Config.gs', 'Esquema.gs', 'Planilha.gs', 'Auth.gs', 'Usuarios.gs', 'Api.gs', 'Instalar.gs'];
  ordem.forEach(f => vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f }));
  assert.deepStrictEqual(fs.readdirSync(dir).filter(f => f.endsWith('.gs')).sort(), ordem.slice().sort(), 'arquivo .gs novo: inclua no teste');

  const chamar = (acao, dados, token) =>
    JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ acao, dados, token }) } }).texto);
  return { ctx, abas, logs, cache, chamar };
}

module.exports = { criarAmbiente };
