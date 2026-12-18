// =============================================
// ui.js — Peças de interface compartilhadas
// =============================================
(function (global) {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function $(sel, raiz) { return (raiz || document).querySelector(sel); }

  var timerAviso;
  function aviso(msg, tipo) {
    var el = $('#aviso');
    if (!el) {
      el = document.createElement('div');
      el.id = 'aviso';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'aviso visivel ' + (tipo || '');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(function () { el.className = 'aviso'; }, tipo === 'erro' ? 6000 : 3500);
  }

  /** Abre um diálogo com HTML; devolve o elemento <dialog>. */
  function dialogo(html, opcoes) {
    opcoes = opcoes || {};
    var d = document.createElement('dialog');
    d.className = 'dialogo';
    d.innerHTML = html;
    document.body.appendChild(d);
    d.addEventListener('close', function () { d.remove(); });
    if (opcoes.travado) d.addEventListener('cancel', function (e) { e.preventDefault(); });
    d.querySelectorAll('[data-fechar]').forEach(function (b) {
      b.addEventListener('click', function () { d.close(); });
    });
    d.showModal();
    var foco = d.querySelector('input, select, button');
    if (foco) foco.focus();
    return d;
  }

  /** Desabilita o botão e mostra "..." enquanto a promise roda. */
  function ocupado(botao, promessa) {
    var texto = botao.textContent;
    botao.disabled = true;
    botao.textContent = 'Aguarde…';
    return promessa.finally(function () {
      botao.disabled = false;
      botao.textContent = texto;
    });
  }

  var NOMES_PERFIL = { vendedor: 'Vendedor', motoboy: 'Motoboy', gerente: 'Gerente', supervisor: 'Supervisor' };

  global.UI = { esc: esc, $: $, aviso: aviso, dialogo: dialogo, ocupado: ocupado, NOMES_PERFIL: NOMES_PERFIL };
})(window);
