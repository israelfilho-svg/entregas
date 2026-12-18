// =============================================
// pwa.js — Registra o service worker e o botão "Instalar app"
// =============================================
(function (global) {
  'use strict';

  var pedidoInstalacao = null;

  if ('serviceWorker' in navigator) {
    global.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) {
        console.warn('Service worker não registrado:', e);
      });
    });
  }

  function atualizarBotoes() {
    var instalado = global.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    document.querySelectorAll('[data-instalar]').forEach(function (b) {
      b.hidden = instalado || (!pedidoInstalacao && !ehIOS());
    });
  }

  function ehIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent); }

  global.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    pedidoInstalacao = e;
    atualizarBotoes();
  });
  global.addEventListener('appinstalled', function () {
    pedidoInstalacao = null;
    atualizarBotoes();
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-instalar]');
    if (!b) return;
    if (pedidoInstalacao) {
      pedidoInstalacao.prompt();
      pedidoInstalacao.userChoice.finally(function () { pedidoInstalacao = null; atualizarBotoes(); });
    } else if (ehIOS()) {
      UI.dialogo('<h2>Instalar no iPhone</h2><p>Toque em <strong>Compartilhar</strong> (quadrado com seta) e depois em <strong>Adicionar à Tela de Início</strong>.</p><div class="acoes"><button class="btn" data-fechar>Entendi</button></div>');
    }
  });

  document.addEventListener('DOMContentLoaded', atualizarBotoes);
})(window);
