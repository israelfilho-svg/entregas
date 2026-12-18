// =============================================
// Auth.gs — Senhas, login, sessões e permissões
// - Senha: SHA-256 com sal, repetido (não fica em texto na planilha)
// - Sessão: token aleatório; na planilha guardamos só o hash do token
// - Bloqueio: LOGIN_MAX_FALHAS erros seguidos travam o código por LOGIN_BLOQUEIO_MIN
// =============================================

var HASH_RODADAS = 300;

function _sha256b64(texto) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes);
}

function gerarSal() {
  return Utilities.getUuid().replace(/-/g, '');
}

function hashSenha(senha, sal) {
  var h = sal + ':' + String(senha);
  for (var i = 0; i < HASH_RODADAS; i++) h = _sha256b64(h + sal);
  return h;
}

var SENHA_MIN = 6;
var SENHAS_OBVIAS = ['123456', '654321', '123123', '112233', '121212', 'abc123', 'senha1',
                     'senha123', 'farmacia', 'qwerty', 'mudar123'];

function validarSenhaNova(senha) {
  var s = String(senha || '');
  if (s.length < SENHA_MIN) throw erroApi('SENHA_FRACA', 'A senha precisa ter pelo menos ' + SENHA_MIN + ' caracteres.');
  if (/^(.)\1+$/.test(s) || SENHAS_OBVIAS.indexOf(s.toLowerCase()) >= 0 ||
      '01234567890'.indexOf(s) >= 0 || '98765432109'.indexOf(s) >= 0) {
    throw erroApi('SENHA_FRACA', 'Escolha uma senha menos óbvia.');
  }
  return s;
}

/**
 * Senha temporária fácil de ditar: 8 dígitos.
 * Usa os bytes de um hash de UUID aleatório (Math.random não serve para senha).
 */
function gerarSenhaTemporaria() {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    Utilities.getUuid() + Utilities.getUuid(), Utilities.Charset.UTF_8);
  var n = '';
  for (var i = 0; n.length < 8 && i < bytes.length; i++) {
    var b = (bytes[i] + 256) % 256;      // Apps Script devolve bytes com sinal
    if (b < 250) n += String(b % 10);    // descarta 250..255 para não viciar os dígitos
  }
  return n;
}

/** Senha temporária vale SENHA_TEMP_HORAS a partir da criação/redefinição. */
function _senhaTemporariaVencida(u) {
  if (String(u.trocar_senha) !== 'sim') return false;
  var limite = new Date(Date.now() - SENHA_TEMP_HORAS * 3600 * 1000);
  return String(u.atualizado_em) < Utilities.formatDate(limite, FUSO, "yyyy-MM-dd'T'HH:mm:ss");
}

function erroApi(codigo, mensagem) {
  var e = new Error(mensagem);
  e.codigo = codigo;
  return e;
}

function usuarioPublico(u) {
  return {
    id: u.id, nome: u.nome, perfil: u.perfil, filial: u.filial,
    telefone: u.telefone || '', ativo: String(u.ativo) === 'sim',
    trocar_senha: String(u.trocar_senha) === 'sim'
  };
}

// ── Bloqueio por tentativas ──

function _chaveFalhas(id) { return 'falhas:' + id; }

function _verificarBloqueio(id) {
  var n = parseInt(CacheService.getScriptCache().get(_chaveFalhas(id)) || '0', 10);
  if (n >= LOGIN_MAX_FALHAS) {
    throw erroApi('BLOQUEADO', 'Muitas tentativas erradas. Aguarde ' + LOGIN_BLOQUEIO_MIN + ' minutos.');
  }
}

function _registrarFalha(id) {
  var cache = CacheService.getScriptCache();
  var n = parseInt(cache.get(_chaveFalhas(id)) || '0', 10) + 1;
  cache.put(_chaveFalhas(id), String(n), LOGIN_BLOQUEIO_MIN * 60);
}

// ── Login / logout ──

function login(dados) {
  var id = String(dados.id || '').trim().toUpperCase();
  var senha = String(dados.senha || '');
  if (!id || !senha) throw erroApi('DADOS', 'Informe o código e a senha.');

  _verificarBloqueio(id);

  var u = acharPor('Usuarios', 'id', id);
  var ok = u && String(u.ativo) === 'sim' && hashSenha(senha, u.senha_salt) === u.senha_hash;
  if (!ok) {
    _registrarFalha(id);
    registrarLog(id, 'login_falhou', '');
    throw erroApi('LOGIN_INVALIDO', 'Código ou senha incorretos.');
  }
  CacheService.getScriptCache().remove(_chaveFalhas(id));
  if (_senhaTemporariaVencida(u)) {
    registrarLog(u.id, 'senha_temporaria_vencida', '');
    throw erroApi('SENHA_VENCIDA', 'Sua senha temporária venceu. Peça uma nova ao gerente.');
  }

  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var expira = new Date(Date.now() + SESSAO_HORAS * 3600 * 1000);
  var expiraISO = Utilities.formatDate(expira, FUSO, "yyyy-MM-dd'T'HH:mm:ss");

  comTrava(function () {
    _limparSessoesVencidas();
    inserir('Sessoes', {
      token_hash: _sha256b64(token), usuario_id: u.id, criada_em: agoraISO(),
      expira_em: expiraISO, dispositivo: String(dados.dispositivo || '').slice(0, 120)
    });
  });
  registrarLog(u.id, 'login', '');

  return { token: token, expira_em: expiraISO, usuario: usuarioPublico(u) };
}

function logout(sessao) {
  comTrava(function () {
    var s = acharPor('Sessoes', 'token_hash', sessao.tokenHash);
    if (s) apagarLinha('Sessoes', s._linha);
  });
  CacheService.getScriptCache().remove('sessao:' + sessao.tokenHash);
  return { saiu: true };
}

function _limparSessoesVencidas() {
  var agora = agoraISO();
  var vencidas = lerTodos('Sessoes').filter(function (s) { return String(s.expira_em) < agora; });
  // apaga de baixo para cima para não deslocar as linhas
  vencidas.sort(function (a, b) { return b._linha - a._linha; })
          .forEach(function (s) { apagarLinha('Sessoes', s._linha); });
}

/**
 * Confere o token e devolve a sessão { usuario, tokenHash }.
 * Usa cache de 10 min para não ler a planilha a cada chamada.
 */
function sessaoDoToken(token) {
  if (!token) throw erroApi('SESSAO_INVALIDA', 'Faça login novamente.');
  var tokenHash = _sha256b64(String(token));
  var cache = CacheService.getScriptCache();
  var chave = 'sessao:' + tokenHash;

  var guardado = cache.get(chave);
  var info = guardado ? JSON.parse(guardado) : null;

  if (!info) {
    var s = acharPor('Sessoes', 'token_hash', tokenHash);
    if (!s) throw erroApi('SESSAO_INVALIDA', 'Sessão expirada. Faça login novamente.');
    info = { usuario_id: s.usuario_id, expira_em: String(s.expira_em) };
  }
  if (info.expira_em < agoraISO()) {
    cache.remove(chave);
    throw erroApi('SESSAO_INVALIDA', 'Sessão expirada. Faça login novamente.');
  }

  var u = acharPor('Usuarios', 'id', info.usuario_id);
  if (!u || String(u.ativo) !== 'sim') {
    cache.remove(chave);
    throw erroApi('SESSAO_INVALIDA', 'Usuário desativado.');
  }
  cache.put(chave, JSON.stringify(info), 600);
  return { usuario: usuarioPublico(u), tokenHash: tokenHash };
}

/** Encerra todas as sessões de um usuário (ex.: ao desativar ou trocar senha). */
function encerrarSessoesDoUsuario(usuarioId, excetoTokenHash) {
  var cache = CacheService.getScriptCache();
  lerTodos('Sessoes')
    .filter(function (s) { return s.usuario_id === usuarioId && s.token_hash !== excetoTokenHash; })
    .sort(function (a, b) { return b._linha - a._linha; })
    .forEach(function (s) {
      cache.remove('sessao:' + s.token_hash);
      apagarLinha('Sessoes', s._linha);
    });
}

// ── Senha do próprio usuário ──

function trocarMinhaSenha(sessao, dados) {
  var u = acharPor('Usuarios', 'id', sessao.usuario.id);
  if (hashSenha(String(dados.senha_atual || ''), u.senha_salt) !== u.senha_hash) {
    throw erroApi('SENHA_ATUAL', 'Senha atual incorreta.');
  }
  var nova = validarSenhaNova(dados.senha_nova);
  if (nova === String(dados.senha_atual)) throw erroApi('SENHA_FRACA', 'A nova senha deve ser diferente da atual.');

  var sal = gerarSal();
  comTrava(function () {
    var atual = acharPor('Usuarios', 'id', u.id);
    atualizarLinha('Usuarios', atual._linha, {
      senha_hash: hashSenha(nova, sal), senha_salt: sal,
      trocar_senha: 'nao', atualizado_em: agoraISO()
    });
    encerrarSessoesDoUsuario(u.id, sessao.tokenHash);
  });
  registrarLog(u.id, 'trocou_senha', '');
  return { ok: true };
}

// ── Permissões ──

/** Filiais que o usuário pode ver/mexer. */
function filiaisPermitidas(usuario) {
  if (usuario.perfil === 'supervisor' || usuario.filial === 'TODAS') return Object.keys(FILIAIS);
  return [usuario.filial];
}

function exigirFilial(usuario, filial) {
  if (filiaisPermitidas(usuario).indexOf(filial) < 0) {
    throw erroApi('PROIBIDO', 'Sem acesso à filial ' + filial + '.');
  }
}
