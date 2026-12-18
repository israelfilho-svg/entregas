// =============================================
// modulo.js — Casca comum dos 3 módulos
// Confere a sessão, monta o cabeçalho, força troca de senha temporária
// e oferece "Trocar senha" e "Sair".
// A página declara: <body data-modulo="vendedor" data-perfis="vendedor,gerente,supervisor">
// e chama Modulo.iniciar(function (usuario, filiais) { ... }).
// =============================================
(function (global) {
  'use strict';

  var PAGINA_DO_PERFIL = {
    vendedor: 'vendedor.html', motoboy: 'motoboy.html',
    gerente: 'gerencial.html', supervisor: 'gerencial.html'
  };

  var MODULOS = [
    { id: 'vendedor',  nome: 'Vendas',    pagina: 'vendedor.html',  perfis: ['vendedor', 'gerente', 'supervisor'] },
    { id: 'gerencial', nome: 'Gerencial', pagina: 'gerencial.html', perfis: ['gerente', 'supervisor'] }
  ];

  function irParaLogin(motivo) {
    var url = 'index.html' + (motivo ? '?motivo=' + encodeURIComponent(motivo) : '');
    global.location.replace(url);
  }

  function montarCabecalho(usuario) {
    var modAtual = document.body.dataset.modulo;
    var links = MODULOS
      .filter(function (m) { return m.perfis.indexOf(usuario.perfil) >= 0; })
      .map(function (m) {
        return '<a href="' + m.pagina + '"' + (m.id === modAtual ? ' aria-current="page"' : '') + '>' + m.nome + '</a>';
      });

    var cab = document.createElement('header');
    cab.className = 'cabecalho';
    cab.innerHTML =
      '<div class="marca"><img src="icons/icon-192.png" alt="" width="28" height="28"><span>Entregas</span></div>' +
      (links.length > 1 ? '<nav class="abas-modulo">' + links.join('') + '</nav>' : '') +
      '<div class="usuario">' +
        '<button class="btn-texto" data-instalar hidden>Instalar app</button>' +
        '<button class="btn-usuario" id="menu-usuario" aria-haspopup="true">' +
          '<span class="nome">' + UI.esc(usuario.nome) + '</span>' +
          '<span class="detalhe">' + UI.esc(UI.NOMES_PERFIL[usuario.perfil]) + ' · ' + UI.esc(usuario.filial) + '</span>' +
        '</button>' +
      '</div>';
    document.body.prepend(cab);

    UI.$('#menu-usuario').addEventListener('click', function () {
      var d = UI.dialogo(
        '<h2>' + UI.esc(usuario.nome) + '</h2>' +
        '<p class="leve">Código <strong>' + UI.esc(usuario.id) + '</strong> · ' + UI.esc(UI.NOMES_PERFIL[usuario.perfil]) + ' · ' + UI.esc(usuario.filial) + '</p>' +
        '<div class="acoes coluna">' +
          '<button class="btn secundario" id="m-senha">Trocar senha</button>' +
          '<button class="btn perigo" id="m-sair">Sair</button>' +
          '<button class="btn-texto" data-fechar>Fechar</button>' +
        '</div>');
      UI.$('#m-senha', d).addEventListener('click', function () { d.close(); trocarSenha(false); });
      UI.$('#m-sair', d).addEventListener('click', function () { sair(); });
    });
  }

  function sair() {
    Api.chamar('logout').catch(function () {}).finally(function () {
      Api.Sessao.limpar();
      irParaLogin();
    });
  }

  /** obrigatorio=true: diálogo não fecha até trocar (senha temporária). */
  function trocarSenha(obrigatorio) {
    return new Promise(function (resolve) {
      var d = UI.dialogo(
        '<form method="dialog" class="form">' +
          '<h2>' + (obrigatorio ? 'Crie sua senha' : 'Trocar senha') + '</h2>' +
          (obrigatorio ? '<p class="leve">Você entrou com uma senha temporária. Escolha uma senha só sua para continuar.</p>' : '') +
          '<label>Senha atual' + (obrigatorio ? ' (a temporária)' : '') + '<input type="password" name="atual" autocomplete="current-password" required></label>' +
          '<label>Nova senha<input type="password" name="nova" autocomplete="new-password" minlength="6" required></label>' +
          '<label>Repita a nova senha<input type="password" name="repete" autocomplete="new-password" minlength="6" required></label>' +
          '<p class="erro-form" hidden></p>' +
          '<div class="acoes">' +
            (obrigatorio ? '<button type="button" class="btn-texto" id="ts-sair">Sair</button>' : '<button type="button" class="btn-texto" data-fechar>Cancelar</button>') +
            '<button class="btn" type="submit">Salvar</button>' +
          '</div>' +
        '</form>', { travado: obrigatorio });

      var form = UI.$('form', d);
      var erro = UI.$('.erro-form', d);
      if (obrigatorio) UI.$('#ts-sair', d).addEventListener('click', sair);

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        erro.hidden = true;
        if (form.nova.value !== form.repete.value) {
          erro.textContent = 'As duas senhas novas não são iguais.';
          erro.hidden = false;
          return;
        }
        UI.ocupado(UI.$('[type=submit]', form),
          Api.chamar('trocarSenha', { senha_atual: form.atual.value, senha_nova: form.nova.value })
            .then(function () { return Api.chamar('eu'); })
            .then(function (r) {
              Api.Sessao.atualizarUsuario(r.usuario);
              UI.aviso('Senha alterada.', 'sucesso');
              d.close();
              resolve(r);
            })
            .catch(function (err) {
              erro.textContent = err.message;
              erro.hidden = false;
            }));
      });
    });
  }

  /**
   * Inicia o módulo. aoEntrar(usuario, filiais) roda quando a sessão está válida
   * e a senha não é mais temporária.
   */
  function iniciar(aoEntrar) {
    var permitidos = (document.body.dataset.perfis || '').split(',');
    var s = Api.Sessao.obter();
    if (!s) return irParaLogin();
    if (permitidos.indexOf(s.usuario.perfil) < 0) {
      return global.location.replace(PAGINA_DO_PERFIL[s.usuario.perfil] || 'index.html');
    }

    global.addEventListener('sessao-expirada', function (e) { irParaLogin(e.detail); });
    montarCabecalho(s.usuario);

    // Confere no servidor (usuário pode ter sido desativado ou mudado de filial)
    var conferir = Api.chamar('eu').then(function (r) {
      Api.Sessao.atualizarUsuario(r.usuario);
      if (r.usuario.trocar_senha) return trocarSenha(true);
      return r;
    }).catch(function (err) {
      if (err.codigo === 'SEM_INTERNET') {
        // Sem sinal: segue com o que está salvo no aparelho
        UI.aviso('Sem internet — mostrando dados salvos no aparelho.', 'erro');
        return { usuario: s.usuario, filiais: s.filiais || [] };
      }
      throw err;
    });

    conferir.then(function (r) {
      var atual = Api.Sessao.obter();
      if (atual) { atual.filiais = r.filiais; Api.Sessao.salvar(atual); }
      aoEntrar(r.usuario, r.filiais);
    }).catch(function (err) {
      if (err.codigo !== 'SESSAO_INVALIDA') UI.aviso(err.message, 'erro');
    });
  }

  global.Modulo = { iniciar: iniciar, sair: sair, trocarSenha: trocarSenha, PAGINA_DO_PERFIL: PAGINA_DO_PERFIL };
})(window);
