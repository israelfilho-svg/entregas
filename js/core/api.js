// =============================================
// api.js — Conversa com o backend e guarda a sessão
// =============================================
(function (global) {
  'use strict';

  var CHAVE_SESSAO = 'entregas.sessao';

  var Sessao = {
    obter: function () {
      try {
        var s = JSON.parse(localStorage.getItem(CHAVE_SESSAO) || 'null');
        if (!s || !s.token) return null;
        if (s.expira_em && s.expira_em < agoraLocalISO()) { Sessao.limpar(); return null; }
        return s;
      } catch (e) { return null; }
    },
    salvar: function (s) { localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s)); },
    atualizarUsuario: function (usuario) {
      var s = Sessao.obter();
      if (s) { s.usuario = usuario; Sessao.salvar(s); }
    },
    limpar: function () { localStorage.removeItem(CHAVE_SESSAO); }
  };

  // Mesmo formato que o backend usa (horário de Brasília, sem fuso)
  function agoraLocalISO() {
    var p = {};
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':' + p.second;
  }

  function ErroApi(codigo, mensagem) {
    var e = new Error(mensagem);
    e.codigo = codigo;
    return e;
  }

  /**
   * Chama uma ação do backend. Devolve Promise com `dados`.
   * Erros têm .codigo: SEM_INTERNET, SESSAO_INVALIDA, PROIBIDO, TROCAR_SENHA...
   */
  function chamar(acao, dados) {
    if (!global.API_URL || global.API_URL.indexOf('http') !== 0) {
      return Promise.reject(ErroApi('SEM_CONFIG', 'O endereço do servidor ainda não foi configurado (js/config.js).'));
    }
    if (!navigator.onLine) {
      return Promise.reject(ErroApi('SEM_INTERNET', 'Sem internet. Tente de novo quando o sinal voltar.'));
    }
    var s = Sessao.obter();
    var corpo = JSON.stringify({ acao: acao, dados: dados || {}, token: s ? s.token : undefined });

    return fetch(global.API_URL, {
      method: 'POST',
      // text/plain evita a checagem extra de CORS, que o Apps Script não responde
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: corpo,
      redirect: 'follow'
    })
      .catch(function () {
        throw ErroApi('SEM_INTERNET', 'Não foi possível falar com o servidor. Verifique a internet.');
      })
      .then(function (r) {
        return r.json().catch(function () {
          throw ErroApi('RESPOSTA_INVALIDA', 'O servidor respondeu algo inesperado. Tente de novo.');
        });
      })
      .then(function (r) {
        if (r.ok) return r.dados;
        if (r.codigo === 'SESSAO_INVALIDA') {
          Sessao.limpar();
          global.dispatchEvent(new CustomEvent('sessao-expirada', { detail: r.erro }));
        }
        throw ErroApi(r.codigo, r.erro);
      });
  }

  global.Api = { chamar: chamar, Sessao: Sessao, agoraLocalISO: agoraLocalISO };
})(window);
