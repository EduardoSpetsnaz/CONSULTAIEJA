// 1. Configure aqui a URL da sua API externa quando for usar em produção
// Exemplo: "https://meu-api-consulta.vercel.app/api/consulta"
const API_URL = "https://SEU-BACKEND-AQUI/api/consulta";

// 2. Mude para false quando a API estiver no ar e com CORS liberado para o seu GitHub Pages
const MOCK_MODE = true;

let currentKind = "CNPJ";

const tabCnpj = document.getElementById("tab-cnpj");
const tabCpf = document.getElementById("tab-cpf");
const docLabel = document.getElementById("doc-label");
const docInput = document.getElementById("documento");
const form = document.getElementById("consulta-form");
const submitBtn = document.getElementById("submit-btn");
const errorBox = document.getElementById("error-box");
const resultBox = document.getElementById("result-box");
const yearEl = document.getElementById("ano-atual");

if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

function digits(v) {
  return String(v || "").replace(/\D/g, "");
}

function cnpjChars(v) {
  return String(v || "").replace(/[^0-9a-z]/gi, "").toUpperCase();
}

function validCPF(v) {
  const s = digits(v);
  if (s.length !== 11 || /^(\d)\1+$/.test(s)) return false;
  const calc = (base, factor) => {
    let sum = 0;
    for (let i = 0; i < base.length; i++) {
      sum += Number(base[i]) * (factor - i);
    }
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  const a = calc(s.slice(0, 9), 10);
  const b = calc(s.slice(0, 9) + a, 11);
  return s.endsWith(`${a}${b}`);
}

function validCNPJ(v) {
  const s = cnpjChars(v);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(s) || /^([0-9A-Z])\1+$/.test(s)) return false;
  const value = (ch) => ch.charCodeAt(0) - 48;
  const digit = (base, weights) => {
    const sum = [...base].reduce((acc, ch, i) => acc + value(ch) * weights[i], 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const a = digit(s.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const b = digit(s.slice(0, 12) + a, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return s.endsWith(`${a}${b}`);
}

function formatCPF(v) {
  const s = digits(v).slice(0, 11);
  return s
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

function formatCNPJ(v) {
  const s = cnpjChars(v).slice(0, 14);
  if (!/^[0-9]{0,14}$/.test(s)) return s;
  return s
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function setError(msg) {
  if (!msg) {
    errorBox.hidden = true;
    errorBox.textContent = "";
    return;
  }
  errorBox.hidden = false;
  errorBox.textContent = msg;
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  docInput.disabled = isLoading;
  submitBtn.innerHTML = isLoading
    ? '<span class="spinner" aria-hidden="true"></span>Consultando'
    : "Pesquisar";
}

function changeKind(nextKind, keepValue = false) {
  currentKind = nextKind;
  const isCnpj = nextKind === "CNPJ";

  tabCnpj.classList.toggle("active", isCnpj);
  tabCnpj.setAttribute("aria-selected", String(isCnpj));

  tabCpf.classList.toggle("active", !isCnpj);
  tabCpf.setAttribute("aria-selected", String(!isCnpj));

  docLabel.textContent = `Digite o ${nextKind}`;
  docInput.placeholder = isCnpj ? "00.000.000/0001-00" : "000.000.000-00";
  if (!keepValue) {
    docInput.value = "";
  }
  resultBox.hidden = true;
  resultBox.innerHTML = "";
  setError("");
  docInput.focus();
}

tabCnpj.addEventListener("click", () => changeKind("CNPJ"));
tabCpf.addEventListener("click", () => changeKind("CPF"));

docInput.addEventListener("input", (e) => {
  const val = e.target.value;
  e.target.value = currentKind === "CNPJ" ? formatCNPJ(val) : formatCPF(val);
});

async function mockConsulta(tipo, documento) {
  await new Promise((r) => setTimeout(r, 450));
  if (tipo === "CPF") {
    return {
      tipo: "CPF",
      documento,
      aviso: "Modo demonstração ativo. Desative MOCK_MODE e informe API_URL para consultas reais."
    };
  }
  return {
    tipo: "CNPJ",
    documento: formatCNPJ(documento),
    razaoSocial: "EXEMPLO COMERCIO E SERVICOS LTDA",
    nomeFantasia: "EXEMPLO SERVICOS",
    situacao: "ATIVA",
    municipio: "PALMAS",
    uf: "TO",
    endereco: "QUADRA 104 NORTE, AV. JK, 100 - CENTRO",
    inscricoes: [
      {
        uf: "TO",
        inscricao: "29.000.000-0",
        situacao: "habilitado",
        razaoSocial: "EXEMPLO COMERCIO E SERVICOS LTDA"
      }
    ],
    fonteCnpj: "Demonstração local",
    fonteIE: "Demonstração local",
    ieConsultadoEm: new Date().toISOString()
  };
}

async function fetchRealConsulta(tipo, documento) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tipo, documento })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.erro || "Não foi possível concluir a consulta.");
  }
  return data;
}

function renderResult(data) {
  const isCnpj = data.tipo === "CNPJ";
  const title = data.razaoSocial || (!isCnpj ? "Consulta de CPF" : "Dados cadastrais");
  const badgeText =
    data.situacao ||
    (Array.isArray(data.inscricoes) && data.inscricoes.length
      ? "IE localizada"
      : "Consulta realizada");
  const municipioUf = [data.municipio, data.uf].filter(Boolean).join(" / ") || "Não disponível";

  let html = `
    <div class="result-head">
      <div>
        <div class="result-kicker">RESULTADO DA PESQUISA</div>
        <h2>${escapeHtml(title)}</h2>
      </div>
      <span class="status">${escapeHtml(badgeText)}</span>
    </div>

    <div class="grid">
      <div class="item">
        <small>${escapeHtml(data.tipo)} consultado</small>
        <b>${escapeHtml(data.documento)}</b>
      </div>
      ${
        isCnpj
          ? `
        <div class="item">
          <small>Nome fantasia</small>
          <b>${escapeHtml(data.nomeFantasia || "Não disponível")}</b>
        </div>
        <div class="item">
          <small>Município / UF</small>
          <b>${escapeHtml(municipioUf)}</b>
        </div>
        <div class="item">
          <small>Endereço</small>
          <b>${escapeHtml(data.endereco || "Não disponível")}</b>
        </div>
      `
          : ""
      }
    </div>
  `;

  if (Array.isArray(data.inscricoes) && data.inscricoes.length > 0) {
    html += `<h3>Inscrições estaduais encontradas</h3><div class="ie-list">`;
    for (const ie of data.inscricoes) {
      const isOk = ie.situacao === "habilitado";
      html += `
        <div class="ie-card">
          <div class="ie-uf">${escapeHtml(ie.uf || "--")}</div>
          <div class="ie-main">
            <small>INSCRIÇÃO ESTADUAL</small>
            <b>${escapeHtml(ie.inscricao || "Isento")}</b>
            <span>${escapeHtml(ie.razaoSocial || data.razaoSocial || "")}</span>
          </div>
          <span class="ie-status ${isOk ? "ok" : ""}">${escapeHtml(ie.situacao || "Situação não informada")}</span>
        </div>
      `;
    }
    html += `</div>`;
  }

  if (data.aviso) {
    html += `<div class="alert">${escapeHtml(data.aviso)}</div>`;
  }

  const indisponiveis =
    Array.isArray(data.ufsIndisponiveis) && data.ufsIndisponiveis.length
      ? `UFs sem resposta nesta consulta: ${escapeHtml(data.ufsIndisponiveis.join(", "))}. `
      : "";
  const daBase =
    Array.isArray(data.ufsDaBase) && data.ufsDaBase.length
      ? `Dados provenientes da base anterior: ${escapeHtml(data.ufsDaBase.join(", "))}. Verifique a data de consulta.`
      : "";

  if (indisponiveis || daBase) {
    html += `<div class="hint">${indisponiveis}${daBase}</div>`;
  }

  const fonteTexto = `${data.fonteCnpj || "—"}${data.fonteIE ? ` • ${data.fonteIE}` : ""}`;
  html += `<div class="sources">Fontes: ${escapeHtml(fonteTexto)}</div>`;

  if (data.ieConsultadoEm) {
    const dt = new Date(data.ieConsultadoEm).toLocaleString("pt-BR");
    html += `<div class="sources">Consulta estadual: ${escapeHtml(dt)}</div>`;
  }

  resultBox.innerHTML = html;
  resultBox.hidden = false;
}

async function runConsulta() {
  setError("");
  resultBox.hidden = true;
  resultBox.innerHTML = "";

  const normalized = currentKind === "CNPJ" ? cnpjChars(docInput.value) : digits(docInput.value);
  const isValid = currentKind === "CNPJ" ? validCNPJ(normalized) : validCPF(normalized);

  if (!isValid) {
    setError(`Informe um ${currentKind} válido.`);
    return;
  }

  setLoading(true);
  try {
    const data = MOCK_MODE
      ? await mockConsulta(currentKind, normalized)
      : await fetchRealConsulta(currentKind, normalized);
    renderResult(data);
  } catch (err) {
    setError(err instanceof Error ? err.message : "Erro inesperado.");
  } finally {
    setLoading(false);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  await runConsulta();
});

// Preenche automaticamente se vier ?documento=... na URL (ex.: ?documento=06.980.064/0164-29)
(function initFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const docParam = params.get("documento");
  if (!docParam) return;

  const onlyDigits = digits(docParam);
  const isCpf = onlyDigits.length === 11;
  changeKind(isCpf ? "CPF" : "CNPJ", true);
  docInput.value = isCpf ? formatCPF(docParam) : formatCNPJ(docParam);
  runConsulta();
})();
