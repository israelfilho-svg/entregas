// Testa o backend (Apps Script) no Node, com planilha e serviços simulados.
// Rodar: node tests/backend.test.js
const assert = require('assert');
const { criarAmbiente } = require('./ambiente');

let falhas = 0;
function teste(nome, fn) {
  try { fn(); console.log('ok   ' + nome); }
  catch (e) { falhas++; console.log('FALHA ' + nome + '\n      ' + (e.stack || e.message).split('\n').slice(0, 3).join('\n      ')); }
}

function tokenSupNovo() { return amb.chamar('login', { id: 'SUP001', senha: 'farm2026' }).dados.token; }

// ───────────────────────────────────────────
const amb = criarAmbiente();
amb.ctx.instalar();
const linhaSup = amb.logs.find(l => l.includes('Supervisor criado'));
const senhaSup = linhaSup.match(/Senha temporária: (\d+)/)[1];
let tokenSup;

teste('instalar cria todas as abas e remove a Página1', () => {
  ['Config', 'Usuarios', 'Sessoes', 'Clientes', 'Pedidos', 'Rotas', 'GPS', 'Log']
    .forEach(n => assert.ok(amb.abas[n], 'falta aba ' + n));
  assert.ok(!amb.abas['Página1']);
  assert.strictEqual(JSON.stringify(amb.abas.Usuarios._dados[0]), JSON.stringify(amb.ctx.ESQUEMA.Usuarios.colunas));
});

teste('instalar de novo não duplica supervisor nem config', () => {
  amb.ctx.instalar();
  assert.strictEqual(amb.abas.Usuarios._dados.length, 2);
  assert.strictEqual(amb.abas.Config._dados.length, 4);
});

teste('senha não fica em texto puro na planilha', () => {
  const linha = amb.abas.Usuarios._dados[1].join('|');
  assert.ok(!linha.includes(senhaSup));
});

teste('ping funciona sem login', () => {
  const r = amb.chamar('ping');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.dados.pong, true);
});

teste('ação sem token é recusada', () => {
  const r = amb.chamar('eu');
  assert.strictEqual(r.codigo, 'SESSAO_INVALIDA');
});

teste('login com senha errada falha', () => {
  const r = amb.chamar('login', { id: 'SUP001', senha: 'errada' });
  assert.strictEqual(r.codigo, 'LOGIN_INVALIDO');
});

teste('login certo (código em minúsculas) devolve token e pede troca de senha', () => {
  const r = amb.chamar('login', { id: 'sup001', senha: senhaSup });
  assert.strictEqual(r.ok, true, r.erro);
  assert.strictEqual(r.dados.usuario.perfil, 'supervisor');
  assert.strictEqual(r.dados.usuario.trocar_senha, true);
  tokenSup = r.dados.token;
  assert.ok(!amb.abas.Sessoes._dados.flat().includes(tokenSup), 'token guardado em texto puro');
});

teste('com senha temporária só deixa trocar a senha', () => {
  assert.strictEqual(amb.chamar('listarUsuarios', {}, tokenSup).codigo, 'TROCAR_SENHA');
  assert.strictEqual(amb.chamar('eu', {}, tokenSup).ok, true);
});

teste('troca de senha recusa senha óbvia e aceita uma boa', () => {
  assert.strictEqual(amb.chamar('trocarSenha', { senha_atual: senhaSup, senha_nova: '1234' }, tokenSup).codigo, 'SENHA_FRACA');
  assert.strictEqual(amb.chamar('trocarSenha', { senha_atual: 'x', senha_nova: 'farm2026' }, tokenSup).codigo, 'SENHA_ATUAL');
  const r = amb.chamar('trocarSenha', { senha_atual: senhaSup, senha_nova: 'farm2026' }, tokenSup);
  assert.strictEqual(r.ok, true, r.erro);
  assert.strictEqual(amb.chamar('listarUsuarios', {}, tokenSup).ok, true);
});

let senhaGerGim, senhaVen;
teste('supervisor cria gerente; gerente cria vendedor só da sua filial', () => {
  const g = amb.chamar('criarUsuario', { perfil: 'gerente', nome: 'Gerente GIM', filial: 'GIM' }, tokenSup);
  assert.strictEqual(g.ok, true, g.erro);
  assert.strictEqual(g.dados.usuario.id, 'GER001');
  senhaGerGim = g.dados.senha_temporaria;

  let tg = amb.chamar('login', { id: 'GER001', senha: senhaGerGim }).dados.token;
  amb.chamar('trocarSenha', { senha_atual: senhaGerGim, senha_nova: 'gim#2026' }, tg);
  tg = amb.chamar('login', { id: 'GER001', senha: 'gim#2026' }).dados.token;

  const v = amb.chamar('criarUsuario', { perfil: 'vendedor', nome: 'Ana', filial: 'GIM' }, tg);
  assert.strictEqual(v.ok, true, v.erro);
  senhaVen = v.dados.senha_temporaria;
  assert.strictEqual(amb.chamar('criarUsuario', { perfil: 'vendedor', nome: 'Beto', filial: 'ACT' }, tg).codigo, 'PROIBIDO');
  assert.strictEqual(amb.chamar('criarUsuario', { perfil: 'gerente', nome: 'Outro', filial: 'GIM' }, tg).codigo, 'PROIBIDO');
  const lista = amb.chamar('listarUsuarios', {}, tg).dados.map(u => u.id);
  assert.strictEqual(JSON.stringify(lista), JSON.stringify(["VEN001"]));
});

teste('vendedor não acessa cadastro de usuários', () => {
  let t = amb.chamar('login', { id: 'VEN001', senha: senhaVen }).dados.token;
  amb.chamar('trocarSenha', { senha_atual: senhaVen, senha_nova: 'ana#2026' }, t);
  t = amb.chamar('login', { id: 'VEN001', senha: 'ana#2026' }).dados.token;
  assert.strictEqual(amb.chamar('listarUsuarios', {}, t).codigo, 'PROIBIDO');
  assert.strictEqual(amb.chamar('eu', {}, t).dados.filiais.length, 1);
});

teste('trocar senha derruba as outras sessões do usuário', () => {
  const t1 = amb.chamar('login', { id: 'VEN001', senha: 'ana#2026' }).dados.token;
  const t2 = amb.chamar('login', { id: 'VEN001', senha: 'ana#2026' }).dados.token;
  amb.chamar('trocarSenha', { senha_atual: 'ana#2026', senha_nova: 'ana@2027' }, t2);
  assert.strictEqual(amb.chamar('eu', {}, t1).codigo, 'SESSAO_INVALIDA');
  assert.strictEqual(amb.chamar('eu', {}, t2).ok, true);
});

teste('desativar usuário encerra a sessão dele', () => {
  const tv = amb.chamar('login', { id: 'VEN001', senha: 'ana@2027' }).dados.token;
  const r = amb.chamar('atualizarUsuario', { id: 'VEN001', ativo: false }, tokenSup);
  assert.strictEqual(r.ok, true, r.erro);
  assert.strictEqual(amb.chamar('eu', {}, tv).codigo, 'SESSAO_INVALIDA');
  assert.strictEqual(amb.chamar('login', { id: 'VEN001', senha: 'ana@2027' }).codigo, 'LOGIN_INVALIDO');
});

teste('redefinir senha gera nova temporária', () => {
  amb.chamar('atualizarUsuario', { id: 'VEN001', ativo: true }, tokenSup);
  const r = amb.chamar('redefinirSenha', { id: 'VEN001' }, tokenSup);
  const l = amb.chamar('login', { id: 'VEN001', senha: r.dados.senha_temporaria });
  assert.strictEqual(l.ok, true, l.erro);
  assert.strictEqual(l.dados.usuario.trocar_senha, true);
});

teste('5 senhas erradas bloqueiam o código', () => {
  for (let i = 0; i < 5; i++) amb.chamar('login', { id: 'GER001', senha: 'x' });
  assert.strictEqual(amb.chamar('login', { id: 'GER001', senha: 'gim#2026' }).codigo, 'BLOQUEADO');
});

teste('logout invalida o token', () => {
  const t = amb.chamar('login', { id: 'SUP001', senha: 'farm2026' }).dados.token;
  assert.strictEqual(amb.chamar('logout', {}, t).ok, true);
  assert.strictEqual(amb.chamar('eu', {}, t).codigo, 'SESSAO_INVALIDA');
});

teste('senha temporária tem 8 dígitos e senha curta ou óbvia é recusada', () => {
  assert.match(senhaSup, /^\d{8}$/);
  const t = amb.chamar('login', { id: 'SUP001', senha: 'farm2026' }).dados.token;
  ['abc12', '123456', '000000', '12345678', 'Senha123'].forEach(s =>
    assert.strictEqual(amb.chamar('trocarSenha', { senha_atual: 'farm2026', senha_nova: s }, t).codigo, 'SENHA_FRACA', s));
});

teste('senha temporária vence depois de 48 h', () => {
  const r = amb.chamar('redefinirSenha', { id: 'VEN001' }, tokenSupNovo());
  const cols = amb.ctx.ESQUEMA.Usuarios.colunas;
  const linha = amb.abas.Usuarios._dados.find(l => l[0] === 'VEN001');
  linha[cols.indexOf('atualizado_em')] = '2020-01-01T00:00:00';
  assert.strictEqual(amb.chamar('login', { id: 'VEN001', senha: r.dados.senha_temporaria }).codigo, 'SENHA_VENCIDA');
  linha[cols.indexOf('atualizado_em')] = amb.ctx.agoraISO();
  assert.strictEqual(amb.chamar('login', { id: 'VEN001', senha: r.dados.senha_temporaria }).ok, true);
});

teste('texto que começa com = + - @ não vira fórmula na planilha', () => {
  const t = tokenSupNovo();
  const r = amb.chamar('criarUsuario', { perfil: 'motoboy', nome: '=IMPORTXML("http://x.test";"//a")', telefone: '+55 61 90000-0000', filial: 'ACT' }, t);
  assert.strictEqual(r.ok, true, r.erro);
  const bruto = amb.abas.Usuarios._dados.find(l => l[0] === r.dados.usuario.id);
  assert.ok(bruto[1].startsWith("'="), 'nome gravado sem proteção');
  const lido = amb.chamar('listarUsuarios', {}, t).dados.find(u => u.id === r.dados.usuario.id);
  assert.strictEqual(lido.nome, '=IMPORTXML("http://x.test";"//a")');
  assert.strictEqual(lido.telefone, '+55 61 90000-0000');
  amb.chamar('atualizarUsuario', { id: r.dados.usuario.id, nome: '@ruim' }, t);
  assert.ok(amb.abas.Usuarios._dados.find(l => l[0] === r.dados.usuario.id)[1] === "'@ruim");
});

teste('erro interno não mostra detalhe técnico', () => {
  amb.ctx.ACOES.quebrar = { publico: true, fn: () => { throw new Error('Aba "X" não existe'); } };
  const r = amb.chamar('quebrar');
  delete amb.ctx.ACOES.quebrar;
  assert.strictEqual(r.codigo, 'ERRO_INTERNO');
  assert.ok(!r.erro.includes('Aba'));
});

teste('novaSenhaSupervisor() gera senha temporária pelo editor', () => {
  amb.ctx.novaSenhaSupervisor();
  const senha = amb.logs[amb.logs.length - 1].match(/temporária: (\d+)/)[1];
  const l = amb.chamar('login', { id: 'SUP001', senha: senha });
  assert.strictEqual(l.ok, true, l.erro);
  assert.strictEqual(l.dados.usuario.trocar_senha, true);
});

teste('ação desconhecida responde erro claro', () => {
  assert.strictEqual(amb.chamar('apagarTudo').codigo, 'ACAO_DESCONHECIDA');
});

console.log(falhas ? `\n${falhas} teste(s) falharam` : '\nTodos os testes passaram');
process.exit(falhas ? 1 : 0);
