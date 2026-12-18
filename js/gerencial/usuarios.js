// =============================================
// usuarios.js — Cadastro da equipe (módulo gerencial)
// =============================================
(function () {
  'use strict';

  var eu = null;
  var filiais = [];
  var usuarios = [];

  function perfisQuePossoCriar() {
    return eu.perfil === 'supervisor'
      ? ['vendedor', 'motoboy', 'gerente', 'supervisor']
      : ['vendedor', 'motoboy'];
  }

  function carregar() {
    return Api.chamar('listarUsuarios').then(function (lista) {
      usuarios = lista;
      desenhar();
    }).catch(function (err) {
      UI.$('#lista-usuarios').innerHTML = '<tr><td colspan="7" class="erro-form">' + UI.esc(err.message) + '</td></tr>';
    });
  }

  function desenhar() {
    var busca = UI.$('#busca').value.trim().toLowerCase();
    var perfil = UI.$('#filtro-perfil').value;
    var inativos = UI.$('#filtro-inativos').checked;

    var visiveis = usuarios.filter(function (u) {
      if (!inativos && !u.ativo) return false;
      if (perfil && u.perfil !== perfil) return false;
      if (busca && (u.nome + ' ' + u.id).toLowerCase().indexOf(busca) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });

    var corpo = UI.$('#lista-usuarios');
    if (!visiveis.length) {
      corpo.innerHTML = '<tr><td colspan="7" class="leve">Nenhum usuário encontrado.</td></tr>';
      return;
    }
    corpo.innerHTML = visiveis.map(function (u) {
      var souEu = u.id === eu.id;
      return '<tr class="' + (u.ativo ? '' : 'inativo') + '">' +
        '<td><strong>' + UI.esc(u.id) + '</strong></td>' +
        '<td>' + UI.esc(u.nome) + (souEu ? ' <span class="selo">você</span>' : '') + '</td>' +
        '<td>' + UI.esc(UI.NOMES_PERFIL[u.perfil]) + '</td>' +
        '<td data-perfil="' + UI.esc(UI.NOMES_PERFIL[u.perfil]) + ' · ">' + UI.esc(u.filial) + '</td>' +
        '<td>' + UI.esc(u.telefone) + '</td>' +
        '<td>' + (u.ativo ? (u.trocar_senha ? '<span class="selo aviso-selo">senha temporária</span>' : '<span class="selo ok">ativo</span>') : '<span class="selo">desativado</span>') + '</td>' +
        '<td class="acoes-linha"><button class="btn-texto" data-editar="' + UI.esc(u.id) + '">Editar</button></td>' +
        '</tr>';
    }).join('');
  }

  function opcoesFilial(selecionada) {
    return filiais.map(function (f) {
      return '<option value="' + f.id + '"' + (f.id === selecionada ? ' selected' : '') + '>' + UI.esc(f.nome) + '</option>';
    }).join('');
  }

  function mostrarSenha(titulo, usuario, senha) {
    UI.dialogo(
      '<h2>' + UI.esc(titulo) + '</h2>' +
      '<p>Passe estes dados para <strong>' + UI.esc(usuario.nome) + '</strong>. A senha só aparece agora; no primeiro acesso o app pede para trocar.</p>' +
      '<div class="credencial"><span>Código</span><strong>' + UI.esc(usuario.id) + '</strong>' +
      '<span>Senha temporária</span><strong>' + UI.esc(senha) + '</strong></div>' +
      '<div class="acoes">' +
        (usuario.telefone ? '<a class="btn secundario" target="_blank" rel="noopener" href="https://wa.me/55' +
          encodeURIComponent(String(usuario.telefone).replace(/\D/g, '')) + '?text=' +
          encodeURIComponent('Seu acesso ao app de Entregas:\nLink: ' + location.href.replace(/[^/]*$/, '') +
            '\nCódigo: ' + usuario.id + '\nSenha temporária: ' + senha) + '">Enviar por WhatsApp</a>' : '') +
        '<button class="btn" data-fechar>Pronto</button>' +
      '</div>');
  }

  function novo() {
    var perfis = perfisQuePossoCriar();
    var d = UI.dialogo(
      '<form class="form">' +
        '<h2>Novo usuário</h2>' +
        '<label>Nome<input name="nome" required minlength="2" autocomplete="off"></label>' +
        '<label>Perfil<select name="perfil">' + perfis.map(function (p) {
          return '<option value="' + p + '">' + UI.NOMES_PERFIL[p] + '</option>';
        }).join('') + '</select></label>' +
        '<label data-campo-filial>Filial<select name="filial">' + opcoesFilial(filiais[0] && filiais[0].id) + '</select></label>' +
        '<label>Telefone (WhatsApp)<input name="telefone" type="tel" inputmode="tel" placeholder="61 99999-9999"></label>' +
        '<p class="erro-form" hidden></p>' +
        '<div class="acoes"><button type="button" class="btn-texto" data-fechar>Cancelar</button><button class="btn" type="submit">Criar</button></div>' +
      '</form>');
    var form = UI.$('form', d);
    var campoFilial = UI.$('[data-campo-filial]', d);
    form.perfil.addEventListener('change', function () {
      campoFilial.hidden = form.perfil.value === 'supervisor';
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var erro = UI.$('.erro-form', d);
      erro.hidden = true;
      UI.ocupado(UI.$('[type=submit]', form),
        Api.chamar('criarUsuario', {
          nome: form.nome.value, perfil: form.perfil.value,
          filial: form.filial.value, telefone: form.telefone.value
        }).then(function (r) {
          d.close();
          mostrarSenha('Usuário criado', r.usuario, r.senha_temporaria);
          return carregar();
        }).catch(function (err) { erro.textContent = err.message; erro.hidden = false; }));
    });
  }

  function editar(id) {
    var u = usuarios.filter(function (x) { return x.id === id; })[0];
    if (!u) return;
    var souEu = u.id === eu.id;
    var d = UI.dialogo(
      '<form class="form">' +
        '<h2>' + UI.esc(u.id) + ' · ' + UI.esc(UI.NOMES_PERFIL[u.perfil]) + '</h2>' +
        '<label>Nome<input name="nome" required minlength="2" value="' + UI.esc(u.nome) + '"></label>' +
        (u.perfil !== 'supervisor' ? '<label>Filial<select name="filial">' + opcoesFilial(u.filial) + '</select></label>' : '') +
        '<label>Telefone (WhatsApp)<input name="telefone" type="tel" value="' + UI.esc(u.telefone) + '"></label>' +
        '<p class="erro-form" hidden></p>' +
        '<div class="acoes espalhadas">' +
          (souEu ? '' : '<button type="button" class="btn-texto" id="ed-senha">Gerar nova senha</button>') +
          (souEu ? '' : '<button type="button" class="btn-texto ' + (u.ativo ? 'perigo-texto' : '') + '" id="ed-ativo">' + (u.ativo ? 'Desativar' : 'Reativar') + '</button>') +
        '</div>' +
        '<div class="acoes"><button type="button" class="btn-texto" data-fechar>Cancelar</button><button class="btn" type="submit">Salvar</button></div>' +
      '</form>');
    var form = UI.$('form', d);
    var erro = UI.$('.erro-form', d);
    function falhou(err) { erro.textContent = err.message; erro.hidden = false; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var dados = { id: u.id, nome: form.nome.value, telefone: form.telefone.value };
      if (form.filial) dados.filial = form.filial.value;
      UI.ocupado(UI.$('[type=submit]', form),
        Api.chamar('atualizarUsuario', dados).then(function () {
          d.close(); UI.aviso('Dados salvos.', 'sucesso'); return carregar();
        }).catch(falhou));
    });

    var bSenha = UI.$('#ed-senha', d);
    if (bSenha) bSenha.addEventListener('click', function () {
      if (!confirm('Gerar nova senha para ' + u.nome + '? A senha atual deixa de funcionar e ele sai de todos os aparelhos.')) return;
      UI.ocupado(bSenha, Api.chamar('redefinirSenha', { id: u.id }).then(function (r) {
        d.close(); mostrarSenha('Nova senha gerada', u, r.senha_temporaria); return carregar();
      }).catch(falhou));
    });

    var bAtivo = UI.$('#ed-ativo', d);
    if (bAtivo) bAtivo.addEventListener('click', function () {
      if (u.ativo && !confirm('Desativar ' + u.nome + '? Ele não consegue mais entrar no app.')) return;
      UI.ocupado(bAtivo, Api.chamar('atualizarUsuario', { id: u.id, ativo: !u.ativo }).then(function () {
        d.close(); UI.aviso(u.ativo ? 'Usuário desativado.' : 'Usuário reativado.', 'sucesso'); return carregar();
      }).catch(falhou));
    });
  }

  Modulo.iniciar(function (usuario, listaFiliais) {
    eu = usuario;
    filiais = listaFiliais || [];
    UI.$('#escopo').textContent = eu.perfil === 'supervisor'
      ? 'Todas as filiais'
      : 'Vendedores e motoboys da filial ' + eu.filial;
    if (eu.perfil !== 'supervisor') {
      UI.$('#filtro-perfil').querySelectorAll('option[value=gerente], option[value=supervisor]')
        .forEach(function (o) { o.remove(); });
    }
    UI.$('#btn-novo').addEventListener('click', novo);
    UI.$('#busca').addEventListener('input', desenhar);
    UI.$('#filtro-perfil').addEventListener('change', desenhar);
    UI.$('#filtro-inativos').addEventListener('change', desenhar);
    UI.$('#lista-usuarios').addEventListener('click', function (e) {
      var b = e.target.closest('[data-editar]');
      if (b) editar(b.dataset.editar);
    });
    carregar();
  });
})();
