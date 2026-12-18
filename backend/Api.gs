// =============================================
// Api.gs — Porta de entrada HTTP
// Todas as chamadas são POST com corpo JSON (Content-Type text/plain,
// para o navegador não fazer preflight de CORS):
//   { "acao": "login", "dados": {...} }
//   { "acao": "eu", "token": "...", "dados": {...} }
// Resposta: { ok: true, dados } ou { ok: false, codigo, erro }
// =============================================

var GERENCIA = ['gerente', 'supervisor'];
var TODOS = PERFIS;

/**
 * Tabela de ações: quem pode chamar e o que executa.
 * publico: true -> não exige sessão.
 * Etapas seguintes acrescentam ações aqui (pedidos, fila, rotas, GPS...).
 */
var ACOES = {
  ping:            { publico: true, fn: function () { return { pong: true, versao: VERSAO_API, hora: agoraISO() }; } },
  login:           { publico: true, fn: function (s, d) { return login(d); } },

  eu:              { perfis: TODOS, fn: function (s) { return { usuario: s.usuario, filiais: _filiaisInfo(s.usuario) }; } },
  logout:          { perfis: TODOS, fn: function (s) { return logout(s); } },
  trocarSenha:     { perfis: TODOS, fn: function (s, d) { return trocarMinhaSenha(s, d); } },

  listarUsuarios:  { perfis: GERENCIA, fn: function (s) { return listarUsuarios(s); } },
  criarUsuario:    { perfis: GERENCIA, fn: function (s, d) { return criarUsuario(s, d); } },
  atualizarUsuario:{ perfis: GERENCIA, fn: function (s, d) { return atualizarUsuario(s, d); } },
  redefinirSenha:  { perfis: GERENCIA, fn: function (s, d) { return redefinirSenha(s, d); } }
};

function _filiaisInfo(usuario) {
  return filiaisPermitidas(usuario).map(function (k) {
    return { id: k, nome: FILIAIS[k].nome, lat: FILIAIS[k].lat, lng: FILIAIS[k].lng };
  });
}

function _json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** GET só serve para conferir se o backend está no ar. */
function doGet() {
  return _json({ ok: true, dados: { app: 'entregas', versao: VERSAO_API, hora: agoraISO() } });
}

function doPost(e) {
  var acao = '';
  try {
    var corpo = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    acao = String(corpo.acao || '');
    var def = ACOES[acao];
    if (!def) throw erroApi('ACAO_DESCONHECIDA', 'Ação desconhecida: ' + acao);

    var sessao = null;
    if (!def.publico) {
      sessao = sessaoDoToken(corpo.token);
      if (def.perfis.indexOf(sessao.usuario.perfil) < 0) {
        throw erroApi('PROIBIDO', 'Seu perfil não pode fazer isso.');
      }
      if (sessao.usuario.trocar_senha && acao !== 'trocarSenha' && acao !== 'eu' && acao !== 'logout') {
        throw erroApi('TROCAR_SENHA', 'Troque sua senha temporária para continuar.');
      }
    }
    return _json({ ok: true, dados: def.fn(sessao, corpo.dados || {}) });
  } catch (err) {
    var codigo = err.codigo || 'ERRO_INTERNO';
    var mensagem = err.message || String(err);
    if (codigo === 'ERRO_INTERNO') {
      // detalhe técnico só no registro do Apps Script, nunca para o navegador
      console.error('Falha em ' + acao + ': ' + (err.stack || mensagem));
      mensagem = 'Erro no servidor. Tente de novo; se continuar, avise o supervisor.';
    }
    return _json({ ok: false, codigo: codigo, erro: mensagem });
  }
}
