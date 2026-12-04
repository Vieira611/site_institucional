const calculadora = document.querySelector('#calculadora');
const valorDoacao = document.querySelector('#valor-doacao');
const resultadoDoacao = document.querySelector('#resultado-doacao');
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const numero = new Intl.NumberFormat('pt-BR');
const custoCestaEmCentavos = 5000;

valorDoacao.addEventListener('input', () => {
  resultadoDoacao.textContent = '';
});

calculadora.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const centavos = Math.round(valorDoacao.valueAsNumber * 100);
  if (!Number.isSafeInteger(centavos) || centavos <= 0) {
    resultadoDoacao.textContent = 'Informe um valor válido em reais.';
    return;
  }

  const cestas = Math.floor(centavos / custoCestaEmCentavos);
  const valor = moeda.format(centavos / 100);
  if (cestas === 0) {
    resultadoDoacao.textContent = `Com ${valor}, você contribui para montar uma cesta básica.`;
  } else {
    const unidade = cestas === 1 ? 'cesta básica completa' : 'cestas básicas completas';
    resultadoDoacao.textContent = `Com ${valor}, você ajuda a montar ${numero.format(cestas)} ${unidade}.`;
  }
});

const formulario = document.querySelector('#form-voluntario');
const { nome, email, cep } = formulario.elements;
const statusCep = document.querySelector('#status-cep');
const statusVoluntario = document.querySelector('#status-voluntario');
const enderecoPreenchido = new Map();
let consultaCep;
let cepConsultado = '';

function mostrarStatus(elemento, mensagem, estado = '') {
  elemento.textContent = mensagem;
  elemento.dataset.estado = estado;
}

const conversor = document.querySelector('#conversor');
const valorConversao = document.querySelector('#valor-conversao');
const resultadoConversao = document.querySelector('#resultado-conversao');
const botaoConversao = conversor.querySelector('button');
let consultaCambio;

valorConversao.addEventListener('input', () => {
  consultaCambio?.abort();
  consultaCambio = undefined;
  botaoConversao.disabled = false;
  mostrarStatus(resultadoConversao, '');
});

conversor.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (consultaCambio) return;

  const valor = valorConversao.valueAsNumber;
  if (!Number.isSafeInteger(Math.round(valor * 100)) || valor <= 0) {
    mostrarStatus(resultadoConversao, 'Informe um valor válido em reais.', 'erro');
    return;
  }

  const controlador = new AbortController();
  consultaCambio = controlador;
  const limite = setTimeout(() => controlador.abort(), 10000);
  botaoConversao.disabled = true;
  mostrarStatus(resultadoConversao, 'Consultando cotações…');

  try {
    const resposta = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL', {
      signal: controlador.signal
    });
    if (!resposta.ok) throw new Error('Falha na consulta de câmbio');
    const cotacoes = await resposta.json();
    if (consultaCambio !== controlador) return;

    const equivalentes = ['USD', 'EUR'].map((codigo) => {
      const taxa = Number(cotacoes[codigo + 'BRL']?.bid);
      if (!Number.isFinite(taxa) || taxa <= 0) throw new Error('Cotação inválida');
      const formato = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: codigo,
        currencyDisplay: 'code'
      });
      return formato.format(valor / taxa);
    });
    mostrarStatus(resultadoConversao, `${moeda.format(valor)} equivalem a cerca de ${equivalentes.join(' ou ')}.`, 'sucesso');
  } catch {
    if (consultaCambio === controlador) {
      mostrarStatus(resultadoConversao, 'Não foi possível consultar as cotações. Tente novamente.', 'erro');
    }
  } finally {
    clearTimeout(limite);
    if (consultaCambio === controlador) {
      consultaCambio = undefined;
      botaoConversao.disabled = false;
    }
  }
});

function validarCampo(campo) {
  let mensagem = '';
  if (campo === nome && campo.value.trim().length < 2) {
    mensagem = 'Informe um nome com pelo menos dois caracteres.';
  } else if (campo === email && !campo.validity.valid) {
    mensagem = 'Informe um e-mail válido.';
  } else if (campo === cep && !campo.validity.valid) {
    mensagem = 'Informe um CEP com oito dígitos.';
  }

  campo.setAttribute('aria-invalid', String(Boolean(mensagem)));
  document.querySelector(`#erro-${campo.id}`).textContent = mensagem;
  return !mensagem;
}

async function buscarEndereco() {
  const digitos = cep.value.replace('-', '');
  if (digitos === cepConsultado) return;
  cepConsultado = digitos;
  consultaCep?.abort();
  consultaCep = undefined;

  for (const [campo, valor] of enderecoPreenchido) {
    if (campo.value === valor) campo.value = '';
  }
  enderecoPreenchido.clear();
  mostrarStatus(statusCep, '');
  if (!/^[0-9]{8}$/.test(digitos)) return;

  const controlador = new AbortController();
  consultaCep = controlador;
  const limite = setTimeout(() => controlador.abort(), 8000);
  mostrarStatus(statusCep, 'Consultando CEP…');

  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, {
      signal: controlador.signal
    });
    if (!resposta.ok) throw new Error('Falha na consulta ao ViaCEP');
    const endereco = await resposta.json();
    if (consultaCep !== controlador) return;

    if (endereco.erro) {
      mostrarStatus(statusCep, 'CEP não encontrado. Confira o número ou digite o endereço.', 'erro');
      return;
    }

    for (const nomeCampo of ['logradouro', 'localidade', 'uf']) {
      const campo = formulario.elements[nomeCampo];
      if (!campo.value.trim() && endereco[nomeCampo]) {
        campo.value = endereco[nomeCampo];
        enderecoPreenchido.set(campo, campo.value);
      }
    }
    mostrarStatus(statusCep, 'Confira o endereço encontrado e complete os campos em branco.', 'sucesso');
  } catch {
    if (consultaCep === controlador) {
      cepConsultado = '';
      mostrarStatus(statusCep, 'Não foi possível consultar o CEP. Você pode digitar o endereço.', 'erro');
    }
  } finally {
    clearTimeout(limite);
  }
}

for (const campo of [nome, email, cep]) {
  campo.addEventListener('input', () => validarCampo(campo));
}

formulario.addEventListener('input', () => mostrarStatus(statusVoluntario, ''));
cep.addEventListener('input', buscarEndereco);
cep.addEventListener('blur', buscarEndereco);

formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const invalidos = [nome, email, cep].filter((campo) => !validarCampo(campo));
  if (invalidos.length) {
    invalidos[0].focus();
    mostrarStatus(statusVoluntario, 'Confira os campos destacados.', 'erro');
    return;
  }
  mostrarStatus(statusVoluntario, 'Dados validados nesta demonstração.', 'sucesso');
});

formulario.noValidate = true;
formulario.querySelector('button').disabled = false;

const voltarInicio = document.querySelector('#voltar-inicio');
function atualizarAtalho() {
  voltarInicio.hidden = window.scrollY < 450;
}
window.addEventListener('scroll', atualizarAtalho, { passive: true });
atualizarAtalho();

const elementoMapa = document.querySelector('#mapa');
const statusMapa = document.querySelector('#status-mapa');
const centralizarMapa = document.querySelector('#centralizar-mapa');

if (window.L) {
  const pontoDemonstrativo = [-6.75917, -38.22806];
  elementoMapa.hidden = false;
  const mapa = L.map(elementoMapa, { scrollWheelZoom: false }).setView(pontoDemonstrativo, 14);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  })
    .on('loading', () => mostrarStatus(statusMapa, ''))
    .on('tileerror', () => mostrarStatus(statusMapa, 'Parte do mapa não pôde ser carregada.', 'erro'))
    .addTo(mapa);
  const marcador = L.marker(pontoDemonstrativo, { alt: 'Ponto demonstrativo em Sousa (PB)' })
    .addTo(mapa)
    .bindPopup('Ponto demonstrativo de arrecadação');

  centralizarMapa.hidden = false;
  centralizarMapa.addEventListener('click', () => {
    mapa.setView(pontoDemonstrativo, 14);
    marcador.openPopup();
  });
} else {
  mostrarStatus(statusMapa, 'O mapa não pôde ser carregado.', 'erro');
}
