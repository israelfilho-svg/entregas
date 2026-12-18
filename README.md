# Entregas — Farmácia

App de entregas com 3 módulos: **Vendas**, **Motoboy** e **Gerencial**.
É um PWA, ou seja, abre no navegador e pode ser instalado como app no PC e no celular.

- **Telas:** HTML, CSS e JavaScript puro, sem build, hospedadas no GitHub Pages.
- **Backend:** Google Apps Script publicado como App da Web.
- **Dados:** Google Sheets.

## Estrutura

```
index.html            Login (leva cada perfil ao seu módulo)
vendedor.html         Módulo de vendas
motoboy.html          Módulo do motoboy
gerencial.html        Módulo gerencial (equipe; depois fila, acerto, mapa, relatórios)
manifest.webmanifest  Dados do app instalável
sw.js                 Service worker (funciona sem internet)
css/app.css
js/config.js          URL do backend (não é segredo)
js/core/              api.js, ui.js, pwa.js, modulo.js — comuns aos 3 módulos
js/gerencial/         telas do gerencial
icons/
backend/              Código do Apps Script (enviado com clasp)
tests/                node tests/backend.test.js
```

## Perfis

| Perfil     | Código | Entra em             | Pode                                                     |
|------------|--------|----------------------|----------------------------------------------------------|
| vendedor   | VEN001 | Vendas               | lançar e acompanhar pedidos da sua filial                |
| motoboy    | MOT001 | Motoboy              | pegar pedidos da fila da sua filial                      |
| gerente    | GER001 | Gerencial (e Vendas) | gerir vendedores e motoboys da sua filial                |
| supervisor | SUP001 | Gerencial (e Vendas) | tudo, nas duas filiais (GIM e ACT)                       |

As senhas ficam salvas com hash e sal na aba `Usuarios`, e não dá para lê-las na planilha.
Usuário novo recebe uma senha temporária de 8 dígitos, que vale 48 horas, e troca no primeiro acesso.
A senha própria precisa ter pelo menos 6 caracteres.
Depois de 5 senhas erradas, o código fica bloqueado por 15 minutos.

## Backend (Apps Script)

O projeto do Apps Script está ligado à planilha e é atualizado pelo [clasp](https://github.com/google/clasp):

```bash
npx @google/clasp login          # uma vez por computador
npx @google/clasp push --force   # envia backend/
npx @google/clasp create-deployment -i <ID_DA_IMPLANTACAO> -d "descrição"   # atualiza a URL publicada
```

Para uma instalação nova:
1. Crie `backend/Config.gs` a partir de `backend/Config.example.gs.txt`.
2. No editor do Apps Script, rode `instalar()`. A função cria as abas e o supervisor `SUP001`, e a senha temporária aparece no registro de execução.
3. Publique como App da Web, executando como você e com acesso para qualquer pessoa, e coloque a URL em `js/config.js`.

Se o supervisor esquecer a senha, rode `novaSenhaSupervisor()` no editor do Apps Script: a nova senha temporária aparece no registro de execução.

## Segurança

- Nada de segredo vai para este repositório: `backend/Config.gs` (ID da planilha) e `.clasp.json` ficam fora.
- A URL do backend em `js/config.js` é pública de propósito; toda ação além do `ping` exige login.
- Texto digitado pelo usuário nunca vira fórmula na planilha (`textoSeguro` em `backend/Planilha.gs`).
- Erros internos não mostram detalhes técnicos para o navegador; eles ficam no registro do Apps Script.

## Testes

```bash
node tests/backend.test.js
```
