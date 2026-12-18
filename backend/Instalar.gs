// =============================================
// Instalar.gs — Monta a planilha
// Rode instalar() UMA VEZ pelo editor do Apps Script (botão Executar).
// Pode rodar de novo sem perder dados: só cria o que falta.
// A senha do supervisor aparece no "Registro de execução".
// =============================================

function instalar() {
  var ss = planilha();
  ss.setSpreadsheetTimeZone(FUSO);

  Object.keys(ESQUEMA).forEach(function (nome) {
    var def = ESQUEMA[nome];
    var sh = ss.getSheetByName(nome);
    if (!sh) {
      sh = ss.insertSheet(nome);
      sh.setTabColor(def.cor);
    }
    // Garante as colunas na ordem do esquema (acrescenta as que faltarem no fim)
    var largura = Math.max(sh.getLastColumn(), 1);
    var cabAtual = sh.getRange(1, 1, 1, largura).getValues()[0].filter(String);
    def.colunas.forEach(function (col) {
      if (cabAtual.indexOf(col) < 0) cabAtual.push(col);
    });
    sh.getRange(1, 1, 1, cabAtual.length).setValues([cabAtual])
      .setFontWeight('bold').setBackground('#f1f5f9');
    sh.setFrozenRows(1);
    // Textos como texto puro: evita o Sheets transformar telefone/ID em número ou data
    sh.getRange(1, 1, sh.getMaxRows(), cabAtual.length).setNumberFormat('@');
  });

  // Remove a "Página1"/"Sheet1" vazia criada junto com a planilha
  ['Página1', 'Sheet1', 'Planilha1'].forEach(function (n) {
    var sh = ss.getSheetByName(n);
    if (sh && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });

  _configPadrao();

  var temSupervisor = lerTodos('Usuarios').some(function (u) { return u.perfil === 'supervisor'; });
  if (!temSupervisor) {
    var r = criarUsuario(null, { perfil: 'supervisor', nome: 'Supervisor', filial: 'TODAS' });
    console.log('==============================================');
    console.log('Supervisor criado. Código: ' + r.usuario.id + '   Senha temporária: ' + r.senha_temporaria);
    console.log('No primeiro acesso o app pede para trocar a senha.');
    console.log('==============================================');
  } else {
    console.log('Planilha conferida. Supervisor já existe — nada a criar.');
  }
}

function _configPadrao() {
  var existentes = lerTodos('Config').map(function (c) { return c.chave; });
  [
    ['intervalo_fila_seg', '15',   'De quantos em quantos segundos o app confere pedidos novos'],
    ['intervalo_gps_seg',  '30',   'Intervalo de envio do GPS do motoboy em rota'],
    ['alerta_fila_min',    '10',   'Minutos parado na fila até o pedido ficar em destaque']
  ].forEach(function (c) {
    if (existentes.indexOf(c[0]) < 0) inserir('Config', { chave: c[0], valor: c[1], descricao: c[2] });
  });
}

/**
 * Opcional, para testes: cria 1 vendedor, 1 motoboy e 1 gerente por filial.
 * As senhas temporárias aparecem no Registro de execução.
 */
function criarUsuariosDeTeste() {
  Object.keys(FILIAIS).forEach(function (f) {
    [['vendedor', 'Vendedor ' + f], ['motoboy', 'Motoboy ' + f], ['gerente', 'Gerente ' + f]]
      .forEach(function (p) {
        var r = criarUsuario(null, { perfil: p[0], nome: p[1], filial: f });
        console.log(r.usuario.id + ' (' + p[1] + ')  senha: ' + r.senha_temporaria);
      });
  });
}

/**
 * Emergência: o supervisor esqueceu a senha ou a temporária venceu.
 * Rode pelo editor do Apps Script; a nova senha temporária aparece no Registro de execução.
 * Para outro usuário, troque o código abaixo.
 */
function novaSenhaSupervisor() {
  var id = 'SUP001';
  var senha = gerarSenhaTemporaria();
  var sal = gerarSal();
  comTrava(function () {
    var u = acharPor('Usuarios', 'id', id);
    if (!u) throw new Error('Usuário ' + id + ' não existe.');
    atualizarLinha('Usuarios', u._linha, {
      senha_hash: hashSenha(senha, sal), senha_salt: sal, ativo: 'sim',
      trocar_senha: 'sim', atualizado_em: agoraISO()
    });
    encerrarSessoesDoUsuario(id);
  });
  CacheService.getScriptCache().remove('falhas:' + id);
  registrarLog('editor', 'redefiniu_senha', id);
  console.log(id + '   nova senha temporária: ' + senha + '   (vale ' + SENHA_TEMP_HORAS + ' h)');
}
