// =============================================
// Planilha.gs — Leitura e escrita genérica nas abas
// Cada linha vira um objeto { coluna: valor, _linha: n }.
// =============================================

var _ss = null;
function planilha() {
  if (!_ss) _ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return _ss;
}

function aba(nome) {
  var sh = planilha().getSheetByName(nome);
  if (!sh) throw new Error('Aba "' + nome + '" não existe. Rode instalar() no Apps Script.');
  return sh;
}

function agoraISO() {
  return Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd'T'HH:mm:ss");
}

/** Lê a aba inteira como lista de objetos. */
function lerTodos(nomeAba) {
  var sh = aba(nomeAba);
  var valores = sh.getDataRange().getValues();
  if (valores.length < 2) return [];
  var cab = valores[0];
  var lista = [];
  for (var i = 1; i < valores.length; i++) {
    var obj = { _linha: i + 1 };
    for (var c = 0; c < cab.length; c++) {
      var v = valores[i][c];
      if (v instanceof Date) v = Utilities.formatDate(v, FUSO, "yyyy-MM-dd'T'HH:mm:ss");
      obj[cab[c]] = v;
    }
    lista.push(obj);
  }
  return lista;
}

function acharPor(nomeAba, coluna, valor) {
  var alvo = String(valor);
  var todos = lerTodos(nomeAba);
  for (var i = 0; i < todos.length; i++) {
    if (String(todos[i][coluna]) === alvo) return todos[i];
  }
  return null;
}

/**
 * Texto vindo do usuário nunca pode virar fórmula no Sheets
 * (ex.: =IMPORTXML(...) mandaria dados da planilha para fora).
 * O apóstrofo inicial marca "isto é texto"; o Sheets não o devolve na leitura.
 */
function textoSeguro(v) {
  if (typeof v !== 'string') return v;
  return /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

/** Acrescenta um objeto como nova linha, na ordem das colunas do ESQUEMA. */
function inserir(nomeAba, obj) {
  var cols = ESQUEMA[nomeAba].colunas;
  var linha = cols.map(function (c) { return obj[c] === undefined ? '' : textoSeguro(obj[c]); });
  aba(nomeAba).appendRow(linha);
  return obj;
}

/** Atualiza só as colunas informadas da linha `numLinha`. */
function atualizarLinha(nomeAba, numLinha, campos) {
  var sh = aba(nomeAba);
  var cols = ESQUEMA[nomeAba].colunas;
  Object.keys(campos).forEach(function (k) {
    var idx = cols.indexOf(k);
    if (idx < 0) throw new Error('Coluna desconhecida em ' + nomeAba + ': ' + k);
    sh.getRange(numLinha, idx + 1).setValue(textoSeguro(campos[k]));
  });
}

function apagarLinha(nomeAba, numLinha) {
  aba(nomeAba).deleteRow(numLinha);
}

/** Executa fn com trava global — evita dois usuários gravando ao mesmo tempo. */
function comTrava(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Servidor ocupado, tente de novo em instantes.');
  try { return fn(); } finally { lock.releaseLock(); }
}

/** Próximo ID sequencial com prefixo, ex.: proximoId('Usuarios', 'id', 'MOT') -> MOT004 */
function proximoId(nomeAba, coluna, prefixo) {
  var maior = 0;
  lerTodos(nomeAba).forEach(function (r) {
    var s = String(r[coluna]);
    if (s.indexOf(prefixo) === 0) {
      var n = parseInt(s.slice(prefixo.length), 10);
      if (n > maior) maior = n;
    }
  });
  return prefixo + ('00' + (maior + 1)).slice(-3);
}

function registrarLog(usuarioId, acao, detalhe) {
  try {
    inserir('Log', {
      quando: agoraISO(), usuario_id: usuarioId || '', acao: acao,
      detalhe: typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe || '')
    });
  } catch (e) { /* log nunca derruba a operação */ }
}
