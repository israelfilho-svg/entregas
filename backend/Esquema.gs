// =============================================
// Esquema.gs — Abas e colunas da planilha
// A ordem das colunas aqui é a ordem na planilha.
// Para adicionar coluna: acrescente no FIM da lista e rode instalar().
// =============================================

var VERSAO_API = '2.0.1-etapa1';
var FUSO = 'America/Sao_Paulo';

var PERFIS = ['vendedor', 'motoboy', 'gerente', 'supervisor'];
var PREFIXO_ID = { vendedor: 'VEN', motoboy: 'MOT', gerente: 'GER', supervisor: 'SUP' };

var FILIAIS = {
  GIM: { nome: 'GIM Farmácia', lat: -15.7801,    lng: -47.9292 },
  ACT: { nome: 'ACT Farmácia', lat: -15.9259366, lng: -48.1056083 }
};

var SESSAO_HORAS = 14;          // uma sessão cobre um turno longo
var LOGIN_MAX_FALHAS = 5;       // tentativas erradas antes de bloquear
var LOGIN_BLOQUEIO_MIN = 15;    // minutos de bloqueio
var SENHA_TEMP_HORAS = 48;      // validade da senha temporária

var ESQUEMA = {
  Config: {
    cor: '#4a86e8',
    colunas: ['chave', 'valor', 'descricao']
  },
  Usuarios: {
    cor: '#34a853',
    colunas: ['id', 'nome', 'perfil', 'filial', 'telefone', 'ativo',
              'senha_hash', 'senha_salt', 'trocar_senha', 'criado_em', 'atualizado_em']
  },
  Sessoes: {
    cor: '#9e9e9e',
    colunas: ['token_hash', 'usuario_id', 'criada_em', 'expira_em', 'dispositivo']
  },
  Clientes: {
    cor: '#0097a7',
    colunas: ['telefone', 'nome', 'endereco', 'bairro', 'referencia',
              'lat', 'lng', 'filial', 'atualizado_em']
  },
  Pedidos: {
    cor: '#e6b800',
    colunas: ['id', 'filial', 'vendedor_id', 'cliente_nome', 'cliente_telefone',
              'endereco', 'bairro', 'referencia', 'lat', 'lng',
              'produtos', 'valor', 'forma_pagamento', 'troco_para', 'obs',
              'status', 'motoboy_id', 'rota_id',
              'criado_em', 'aceito_em', 'saiu_em', 'finalizado_em',
              'recebedor', 'foto_url', 'motivo_falha',
              'valor_recebido', 'forma_recebida']
  },
  Rotas: {
    cor: '#cc0000',
    colunas: ['id', 'motoboy_id', 'filial', 'status',
              'iniciada_em', 'retorno_em',
              'esperado_dinheiro', 'entregue_dinheiro', 'diferenca',
              'acertado_por', 'acertado_em', 'obs']
  },
  GPS: {
    cor: '#37474f',
    colunas: ['motoboy_id', 'filial', 'lat', 'lng', 'precisao_m',
              'velocidade_kmh', 'registrado_em']
  },
  Log: {
    cor: '#795548',
    colunas: ['quando', 'usuario_id', 'acao', 'detalhe']
  }
};

// Status de um pedido ao longo do fluxo (usados a partir da etapa 2)
var STATUS_PEDIDO = ['fila', 'aceito', 'em_rota', 'entregue', 'falha', 'cancelado'];
