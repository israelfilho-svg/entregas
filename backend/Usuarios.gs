// =============================================
// Usuarios.gs — Cadastro de vendedores, motoboys e gerentes
// Gerente: cuida de vendedores e motoboys da própria filial.
// Supervisor: cuida de todos, inclusive gerentes.
// =============================================

function _podeGerenciarPerfil(quem, perfilAlvo) {
  if (quem.perfil === 'supervisor') return true;
  if (quem.perfil === 'gerente') return perfilAlvo === 'vendedor' || perfilAlvo === 'motoboy';
  return false;
}

function _exigirGerenciar(quem, alvo) {
  if (!_podeGerenciarPerfil(quem, alvo.perfil)) throw erroApi('PROIBIDO', 'Você não pode alterar usuários do perfil ' + alvo.perfil + '.');
  if (alvo.filial !== 'TODAS') exigirFilial(quem, alvo.filial);
  else if (quem.perfil !== 'supervisor') throw erroApi('PROIBIDO', 'Só o supervisor altera usuários de todas as filiais.');
}

function listarUsuarios(sessao) {
  var quem = sessao.usuario;
  var filiais = filiaisPermitidas(quem);
  return lerTodos('Usuarios')
    .filter(function (u) {
      return quem.perfil === 'supervisor' ||
             (filiais.indexOf(u.filial) >= 0 && _podeGerenciarPerfil(quem, u.perfil));
    })
    .map(usuarioPublico);
}

/** Cria usuário e devolve a senha temporária (mostrada uma única vez). */
function criarUsuario(sessao, dados) {
  var perfil = String(dados.perfil || '');
  if (PERFIS.indexOf(perfil) < 0) throw erroApi('DADOS', 'Perfil inválido.');
  var nome = String(dados.nome || '').trim();
  if (nome.length < 2) throw erroApi('DADOS', 'Informe o nome.');
  var filial = perfil === 'supervisor' ? 'TODAS' : String(dados.filial || '');
  if (filial !== 'TODAS' && !FILIAIS[filial]) throw erroApi('DADOS', 'Filial inválida.');

  var alvo = { perfil: perfil, filial: filial };
  if (sessao) _exigirGerenciar(sessao.usuario, alvo);

  var senha = dados.senha ? validarSenhaNova(dados.senha) : gerarSenhaTemporaria();
  var sal = gerarSal();

  var novo = comTrava(function () {
    var u = {
      id: proximoId('Usuarios', 'id', PREFIXO_ID[perfil]),
      nome: nome, perfil: perfil, filial: filial,
      telefone: String(dados.telefone || ''), ativo: 'sim',
      senha_hash: hashSenha(senha, sal), senha_salt: sal,
      trocar_senha: 'sim', criado_em: agoraISO(), atualizado_em: agoraISO()
    };
    inserir('Usuarios', u);
    return u;
  });
  registrarLog(sessao ? sessao.usuario.id : 'instalador', 'criou_usuario', novo.id);
  return { usuario: usuarioPublico(novo), senha_temporaria: senha };
}

function atualizarUsuario(sessao, dados) {
  var quem = sessao.usuario;
  return comTrava(function () {
    var u = acharPor('Usuarios', 'id', String(dados.id || '').toUpperCase());
    if (!u) throw erroApi('NAO_ENCONTRADO', 'Usuário não encontrado.');
    _exigirGerenciar(quem, u);

    var campos = { atualizado_em: agoraISO() };
    if (dados.nome !== undefined) campos.nome = String(dados.nome).trim();
    if (dados.telefone !== undefined) campos.telefone = String(dados.telefone);
    if (dados.filial !== undefined && u.perfil !== 'supervisor') {
      if (!FILIAIS[dados.filial]) throw erroApi('DADOS', 'Filial inválida.');
      exigirFilial(quem, dados.filial);
      campos.filial = dados.filial;
    }
    if (dados.ativo !== undefined) {
      if (u.id === quem.id) throw erroApi('PROIBIDO', 'Você não pode desativar a si mesmo.');
      campos.ativo = dados.ativo ? 'sim' : 'nao';
    }
    atualizarLinha('Usuarios', u._linha, campos);
    if (campos.ativo === 'nao') encerrarSessoesDoUsuario(u.id);
    registrarLog(quem.id, 'alterou_usuario', { id: u.id, campos: Object.keys(campos) });
    return usuarioPublico(acharPor('Usuarios', 'id', u.id));
  });
}

/** Gera nova senha temporária (para quem esqueceu). */
function redefinirSenha(sessao, dados) {
  var quem = sessao.usuario;
  var senha = gerarSenhaTemporaria();
  comTrava(function () {
    var u = acharPor('Usuarios', 'id', String(dados.id || '').toUpperCase());
    if (!u) throw erroApi('NAO_ENCONTRADO', 'Usuário não encontrado.');
    _exigirGerenciar(quem, u);
    var sal = gerarSal();
    atualizarLinha('Usuarios', u._linha, {
      senha_hash: hashSenha(senha, sal), senha_salt: sal,
      trocar_senha: 'sim', atualizado_em: agoraISO()
    });
    encerrarSessoesDoUsuario(u.id);
    CacheService.getScriptCache().remove('falhas:' + u.id);
  });
  registrarLog(quem.id, 'redefiniu_senha', dados.id);
  return { senha_temporaria: senha };
}
