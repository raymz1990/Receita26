/* Caderno ATRFB: decifra o acervo no navegador e monta as telas. Dados de progresso ficam só no localStorage. */
"use strict";
const DISC = { // nome, questões na prova, peso, módulo
  port: ["Língua Portuguesa", 10, 1, "B"], ingl: ["Língua Inglesa", 8, 1, "B"], rlm: ["Raciocínio Lógico e Estatística", 8, 1, "B"],
  cons: ["Direito Constitucional", 8, 1, "B"], admin: ["Direito Administrativo", 8, 1, "B"], adm: ["Administração e Finanças Públicas", 8, 1, "B"],
  dados: ["Fluência em Dados", 10, 1, "B"], cont: ["Contabilidade Geral", 16, 2, "E"], trib: ["Direito Tributário e Previdenciário", 20, 2, "E"],
  legt: ["Legislação Tributária", 22, 2, "E"], adua: ["Legislação Aduaneira", 22, 2, "E"]
};
const ROTACAO = { 1: ["port"], 2: ["cons", "admin"], 3: ["dados"], 4: ["rlm"], 5: ["ingl", "adm"] };
const ESCADA = [1, 7, 15, 30, 60];
const $ = s => document.querySelector(s);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const dia = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const somaDias = (iso, n) => { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return dia(d); };
const br = iso => iso.split("-").reverse().join("/");
const embaralha = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- progresso local ---------- */
const VAZIO = () => ({ respostas: [], revisoes: {}, feitos: {}, simulados: [], redacoes: {} });
let P = VAZIO();
try { Object.assign(P, JSON.parse(localStorage.getItem("rfb26") || "{}")); } catch (e) {}
const salvar = () => localStorage.setItem("rfb26", JSON.stringify(P));

/* ---------- acesso ---------- */
let A = null; // acervo decifrado e organizado
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));

async function derivar(senha) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes(ACERVO.salt), iterations: ACERVO.iter }, base, 512);
}
async function decifrar(chave) {
  const iv = bytes(ACERVO.iv), dados = bytes(ACERVO.dados), tudo = new Uint8Array(iv.length + dados.length);
  tudo.set(iv); tudo.set(dados, iv.length);
  const mk = await crypto.subtle.importKey("raw", chave.slice(32), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("HMAC", mk, bytes(ACERVO.mac), tudo)) throw new Error("senha");
  const k = await crypto.subtle.importKey("raw", chave.slice(0, 32), "AES-CBC", false, ["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-CBC", iv }, k, dados)));
}
function organizar(bruto) {
  const a = { gerado: bruto.gerado, teoria: [], questoes: [], redacoes: [], plano: null };
  for (const [nome, texto] of Object.entries(bruto.arquivos)) {
    const id = nome.split("/").pop().replace(/\.\w+$/, "");
    const titulo = (texto.match(/^# (.+)$/m) || [, id])[1];
    if (nome.startsWith("conteudo/")) a.teoria.push({ id, disc: id.split("-")[0], titulo, md: texto });
    else if (nome.startsWith("questoes/")) a.questoes.push(...JSON.parse(texto));
    else if (nome.startsWith("redacao/")) a.redacoes.push({ id, titulo, md: texto });
    else if (nome === "dados/plano.json") a.plano = JSON.parse(texto);
  }
  for (const q of a.questoes) { // evita decorar a letra do gabarito
    const ordem = embaralha([0, 1, 2, 3, 4]);
    q.alts = ordem.map(i => q.alts[i]); q.comentarios = ordem.map((_, k) => q.comentarios[ordem[k]]); q.correta = ordem.indexOf(q.correta);
  }
  return a;
}
async function abrir(chave) {
  A = organizar(await decifrar(chave));
  sessionStorage.setItem("rfb26_chave", b64(chave));
  $("#porta").hidden = true; $("#app").hidden = false;
  const falta = Math.ceil((new Date(A.plano.prova + "T08:00") - new Date()) / 864e5);
  $("#contagem").textContent = falta > 0 ? `${falta} dias para a prova` : "Prova realizada";
  rota();
}
$("#entrar").addEventListener("submit", async e => {
  e.preventDefault();
  if (!window.ACERVO) return void ($("#aviso").textContent = "Acervo não gerado. Rode tools\\publicar.ps1.");
  if (!window.crypto?.subtle) return void ($("#aviso").textContent = "Abra por HTTPS ou localhost.");
  $("#aviso").textContent = "Abrindo…";
  try { await abrir(await derivar($("#senha").value)); $("#aviso").textContent = ""; $("#senha").value = ""; }
  catch (err) { $("#aviso").textContent = "Senha incorreta."; console.warn(err.message); }
});
$("#sair").onclick = () => { sessionStorage.removeItem("rfb26_chave"); location.hash = ""; location.reload(); };
$("#tema").onclick = () => {
  const claro = document.documentElement.dataset.theme !== "light";
  document.documentElement.dataset.theme = claro ? "light" : "dark";
  localStorage.setItem("rfb26_tema", claro ? "light" : "dark");
};
$("#menu-btn").onclick = () => $("#menu-btn").setAttribute("aria-expanded", $("#menu").classList.toggle("aberto"));
if (window.ACERVO && sessionStorage.getItem("rfb26_chave")) abrir(bytes(sessionStorage.getItem("rfb26_chave")).buffer).catch(() => sessionStorage.removeItem("rfb26_chave"));

/* ---------- markdown mínimo (o texto é escapado antes) ---------- */
function md(src) {
  const inline = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");
  const out = []; let lista = null, tabela = false;
  const fecha = () => { if (lista) out.push(`</${lista}>`); if (tabela) out.push("</table></div>"); lista = null; tabela = false; };
  for (const l of src.split(/\r?\n/)) {
    let m;
    if (l.startsWith("|")) {
      if (/^\|[\s\-:|]+\|$/.test(l)) continue;
      const tag = tabela ? "td" : "th";
      if (!tabela) { fecha(); out.push('<div class="rolar"><table>'); tabela = true; }
      out.push("<tr>" + l.slice(1, -1).split("|").map(c => `<${tag}>${inline(c.trim())}</${tag}>`).join("") + "</tr>");
    } else if ((m = l.match(/^\s*(-|\d+\.) (.*)/))) {
      const t = m[1] === "-" ? "ul" : "ol";
      if (lista !== t) { fecha(); out.push(`<${t}>`); lista = t; }
      out.push(`<li>${inline(m[2])}</li>`);
    } else if ((m = l.match(/^(#{1,3}) (.*)/))) { fecha(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
    else if (l.startsWith("> ")) { fecha(); out.push(`<blockquote>${inline(l.slice(2))}</blockquote>`); }
    else { fecha(); if (l.trim()) out.push(`<p>${inline(l)}</p>`); }
  }
  fecha(); return out.join("\n");
}

/* ---------- registro de respostas e revisão ---------- */
function registrar(q, marcada) {
  const ok = marcada === q.correta, hoje = dia();
  P.respostas.push({ id: q.id, disc: q.disc, ok, data: hoje });
  const r = P.revisoes[q.id];
  if (!ok) P.revisoes[q.id] = { passo: 0, quando: somaDias(hoje, ESCADA[0]), erros: (r?.erros || 0) + 1 };
  else if (r && r.quando <= hoje) {
    r.passo++;
    if (r.passo >= ESCADA.length) delete P.revisoes[q.id]; else r.quando = somaDias(hoje, ESCADA[r.passo]);
  }
  salvar(); return ok;
}
const vencidas = () => A.questoes.filter(q => P.revisoes[q.id]?.quando <= dia());
// inéditas primeiro; depois as respondidas há mais tempo
function escolher(discs, n) {
  const ult = {}; P.respostas.forEach((r, i) => ult[r.id] = i + 1);
  return embaralha(A.questoes.filter(q => discs.includes(q.disc))).sort((a, b) => (ult[a.id] || 0) - (ult[b.id] || 0)).slice(0, n);
}
const origem = q => q.tipo === "autoral" ? "questão autoral — estilo FGV" : esc(q.fonte || q.tipo);

function htmlQuestao(q, i) {
  return `<fieldset class="q" data-id="${q.id}" style="border-inline:0;border-bottom:0;margin:0;padding-inline:0">
  <p><b>${i + 1}.</b> ${esc(q.enunciado)}<br><span class="fraco">${DISC[q.disc][0]} · ${esc(q.tema)} · ${origem(q)}</span></p>
  ${q.alts.map((a, k) => `<div><label><input type="radio" name="${q.id}" value="${k}"><span><b>${"ABCDE"[k]})</b> ${esc(a)}</span></label></div>`).join("")}
  <div class="res" aria-live="polite"></div></fieldset>`;
}
function corrigirNaTela(el, q, marcada) {
  el.querySelectorAll("input").forEach((inp, k) => {
    inp.disabled = true;
    const lab = inp.closest("label");
    if (k === q.correta) lab.classList.add("certa"); else if (k === marcada) lab.classList.add("errada");
    lab.insertAdjacentHTML("afterend", `<p class="com">${esc(q.comentarios[k])}</p>`);
  });
  el.querySelector(".res").innerHTML = (marcada === q.correta ? '<p class="ok">Correta.</p>' : `<p class="nok">${marcada == null ? "Em branco" : "Errada"}. Gabarito: ${"ABCDE"[q.correta]}.</p>`) + `<p><b>Leve para a revisão:</b> ${esc(q.aprendizado)}</p>`;
}
function treino(alvo, lista) { // correção imediata
  alvo.innerHTML = lista.length ? lista.map(htmlQuestao).join("") : "<p>Nada para responder aqui.</p>";
  alvo.onchange = e => {
    const el = e.target.closest(".q"), q = lista.find(x => x.id === el.dataset.id), m = +e.target.value;
    registrar(q, m); corrigirNaTela(el, q, m);
  };
}

/* ---------- telas ---------- */
const semanaAtual = () => [...A.plano.semanas].reverse().find(s => s.inicio <= dia());
const feito = (chave, rotulo) => `<li><input type="checkbox" data-feito="${chave}" id="f-${chave}" ${P.feitos[chave] ? "checked" : ""}><label class="cresce" for="f-${chave}">${rotulo}</label></li>`;
const tituloDe = id => A.teoria.find(t => t.id === id)?.titulo || id;

const TELAS = {
  "": tela => {
    const hoje = dia(), d = A.plano.dias[hoje], s = semanaAtual(), ds = new Date().getDay(), fds = ds === 0 || ds === 6, v = vencidas().length;
    let itens = "";
    if (d) {
      itens += d.ler.map(id => feito(`${hoje}-ler-${id}`, `Ler: <a href="#/teoria/${id}">${esc(tituloDe(id))}</a>`)).join("");
      if (d.podcasts.length) itens += feito(`${hoje}-pod`, `<a href="#/podcasts">${d.podcasts.length} podcasts na fila</a> (no trabalho)`);
    } else if (s && !fds) itens += feito(`${hoje}-teoria`, `Teoria da semana: ${esc(s.trib)} · ${esc(s.cont)} · ${esc(s.legt)} · ${esc(s.adua)}`);
    if (s && fds) itens += feito(`${hoje}-fds`, esc(ds === 6 ? s.sabado : s.domingo));
    if (!fds) itens += feito(`${hoje}-mini`, '<a href="#/questoes">Minisimulado do dia</a>: 10 específicas e 5 básicas');
    if (fds) itens += feito(`${hoje}-sim`, '<a href="#/simulado">Abrir o simulado</a>');
    itens += feito(`${hoje}-rev`, `<a href="#/revisao">Revisão de erros</a>: ${v} vencida(s)`);
    tela.innerHTML = `<p class="sobre">${br(hoje)}${s ? ` · semana ${s.n} · ${s.fase}` : " · aquecimento"}</p><h1>${esc(d?.tema || (s ? (fds ? "Fim de semana" : "Estudo do dia") : "Antes da semana 1"))}</h1>
    <ul class="linhas">${itens}</ul>
    <p class="fraco">Meta: 1h a 2h nos dias úteis. ${s ? "" : "O plano começa em 28/12."}</p>`;
  },
  plano: tela => {
    const at = semanaAtual()?.n;
    tela.innerHTML = `<h1>Plano até a prova</h1><p class="fraco">Prova em ${br(A.plano.prova)}. Muda conforme a análise semanal.</p>` + A.plano.semanas.map(s =>
      `<details ${s.n === (at || 1) ? "open" : ""}><summary>Semana ${s.n} · ${br(s.inicio)} · ${s.fase}</summary><div class="rolar"><table>${["trib", "cont", "legt", "adua"].map(k => `<tr><th>${DISC[k][0]}</th><td>${esc(s[k])}</td></tr>`).join("")}<tr><th>Sábado</th><td>${esc(s.sabado)}</td></tr><tr><th>Domingo</th><td>${esc(s.domingo)}</td></tr></table></div></details>`).join("");
  },
  teoria: (tela, id) => {
    const t = A.teoria.find(x => x.id === id);
    if (t) {
      tela.innerHTML = `<p><a href="#/teoria">Voltar ao índice</a></p>${md(t.md)}<ul class="linhas">${feito("lido-" + t.id, "Tema estudado")}</ul>`;
      return;
    }
    tela.innerHTML = "<h1>Teoria</h1>" + Object.keys(DISC).map(k => {
      const l = A.teoria.filter(x => x.disc === k);
      return l.length ? `<h2>${DISC[k][0]}</h2><ul class="linhas">${l.map(x => `<li><a class="cresce" href="#/teoria/${x.id}">${esc(x.titulo)}</a><span class="fraco">${P.feitos["lido-" + x.id] ? "estudado" : ""}</span></li>`).join("")}</ul>` : "";
    }).join("") + '<p class="fraco">As demais disciplinas entram conforme o plano semanal.</p>';
  },
  podcasts: tela => {
    const datas = Object.keys(A.plano.dias).filter(d => A.plano.dias[d].podcasts.length).sort();
    const atual = datas.find(d => d >= dia()) || datas.at(-1);
    tela.innerHTML = `<h1>Podcasts</h1><p class="fraco">Só conhecimentos específicos. Baixe a fonte, envie ao NotebookLM, deixe marcada só ela e cole o prompt. Se a cota acabar, pare: a fila está em ordem de prioridade.</p>` + datas.map(d =>
      `<details ${d === atual ? "open" : ""}><summary>${br(d)} · ${A.plano.dias[d].podcasts.length} episódios</summary><ul class="linhas">${A.plano.dias[d].podcasts.map(([c, tp], i) =>
        `<li><input type="checkbox" data-feito="pod-${c}-${tp}" aria-label="Gerado" ${P.feitos[`pod-${c}-${tp}`] ? "checked" : ""}><span class="cresce">${i + 1}. ${esc(tituloDe(c))} <span class="fraco">· ${A.plano.tiposPodcast[tp].nome}</span></span><button data-prompt="${c}|${tp}">Copiar prompt</button><button data-baixar="${c}">Baixar fonte</button></li>`).join("")}</ul></details>`).join("");
  },
  questoes: tela => {
    const rot = ROTACAO[new Date().getDay()] || ["port", "rlm", "dados"];
    tela.innerHTML = `<h1>Minisimulado</h1><div class="barra"><button class="principal" id="do-dia">Do dia (10 + 5)</button>
    <select id="disc" aria-label="Disciplina">${Object.keys(DISC).map(k => `<option value="${k}">${DISC[k][0]} (${A.questoes.filter(q => q.disc === k).length})</option>`).join("")}</select><button id="por-disc">10 desta disciplina</button></div><div id="lista"></div>`;
    const esp = Object.keys(DISC).filter(k => DISC[k][3] === "E");
    $("#do-dia").onclick = () => {
      const basicas = escolher(rot, 5), outras = Object.keys(DISC).filter(k => DISC[k][3] === "B" && !rot.includes(k));
      treino($("#lista"), [...escolher(esp, 10), ...basicas, ...escolher(outras, 5 - basicas.length)]);
    };
    $("#por-disc").onclick = () => treino($("#lista"), escolher([$("#disc").value], 10));
  },
  revisao: tela => {
    tela.innerHTML = `<h1>Revisão de erros</h1><p class="fraco">Cada erro volta em 1, 7, 15, 30 e 60 dias. ${Object.keys(P.revisoes).length} em acompanhamento.</p><div id="lista"></div>`;
    treino($("#lista"), vencidas());
  },
  simulado: tela => {
    tela.innerHTML = `<h1>Simulado</h1><p>Proporções da prova, limitadas ao que existe no banco. Gabarito só depois de entregar.</p>
    <div class="barra"><button class="principal" data-sim="BE">Completo</button><button data-sim="B">Turno da manhã (básicos)</button><button data-sim="E">Turno da tarde (específicos)</button></div><div id="lista"></div>`;
    tela.querySelectorAll("[data-sim]").forEach(b => b.onclick = () => iniciarSimulado(b.dataset.sim));
  },
  cartoes: tela => {
    const cartas = embaralha(A.teoria.flatMap(t => (t.md.split("## Síntese para revisão")[1] || "").split("\n").map(l => l.match(/^- \*\*(.+?)\*\*: (.+)/)).filter(Boolean).map(m => ({ f: m[1], v: m[2], t: t.titulo }))));
    let i = 0, virado = false;
    tela.innerHTML = `<h1>Flashcards</h1><p class="fraco" id="pos"></p><div class="cartao" id="carta" aria-live="polite"></div><div class="barra"><button class="principal" id="virar">Virar</button><button id="prox">Próximo</button></div>`;
    const ver = () => { const c = cartas[i]; $("#pos").textContent = `${i + 1} de ${cartas.length} · ${c.t}`; $("#carta").textContent = virado ? c.v : c.f; };
    $("#virar").onclick = () => { virado = !virado; ver(); };
    $("#prox").onclick = () => { i = (i + 1) % cartas.length; virado = false; ver(); };
    ver();
  },
  redacao: (tela, id) => {
    const r = A.redacoes.find(x => x.id === id) || A.redacoes[0];
    if (!r) return void (tela.innerHTML = "<h1>Redação</h1><p>Sem temas ainda.</p>");
    const [corpo, espelho] = r.md.split(/^## Espelho.*$/m);
    tela.innerHTML = `<p class="sobre">Discursiva · 20 a 30 linhas · 30 pontos</p><div class="barra">${A.redacoes.map(x => `<a href="#/redacao/${x.id}">${esc(x.titulo)}</a>`).join("")}</div>${md(corpo)}
    <h2>Seu texto</h2><textarea id="texto" spellcheck="false" aria-label="Seu texto"></textarea><p class="fraco" id="linhas" aria-live="polite"></p>
    <div class="barra"><button class="principal" id="copiar">Copiar para correção</button></div>
    ${espelho ? `<details><summary>Espelho de correção (abrir depois de escrever)</summary>${md(espelho)}</details>` : ""}`;
    const t = $("#texto"); t.value = P.redacoes[r.id] || "";
    const contar = () => {
      const n = t.value ? t.value.split("\n").reduce((s, p) => s + Math.max(1, Math.ceil(p.length / 70)), 0) : 0;
      $("#linhas").textContent = `Cerca de ${n} linhas manuscritas (estimativa de 70 caracteres por linha). Prefira escrever à mão e digitar depois.`;
    };
    t.oninput = () => { P.redacoes[r.id] = t.value; salvar(); contar(); };
    $("#copiar").onclick = e => copiar(e.target, `Corrija minha discursiva (${r.id}) pelo espelho do projeto.\n\n${t.value}`);
    contar();
  },
  desempenho: tela => {
    const linhas = estatisticas();
    tela.innerHTML = `<h1>Desempenho</h1><div class="rolar"><table><tr><th>Disciplina</th><th>Respostas</th><th>Acerto</th><th>Situação</th></tr>${linhas.map(l => `<tr><td>${DISC[l.k][0]}</td><td>${l.n}</td><td>${l.pct == null ? "—" : l.pct + "%"}</td><td class="${l.pct != null && l.pct < 50 ? "nok" : ""}">${l.sit}</td></tr>`).join("")}</table></div>
    <h2>Onde atacar</h2><p>${prioridades(linhas)}</p>
    <h2>Simulados</h2>${P.simulados.length ? `<div class="rolar"><table><tr><th>Data</th><th>Tipo</th><th>Básicos</th><th>Específicos</th><th>Pontos</th><th>Zeradas</th></tr>${P.simulados.map(s => `<tr><td>${br(s.data)}</td><td>${s.tipo}</td><td>${s.B ?? "—"}</td><td>${s.E ?? "—"}</td><td>${s.pontos}</td><td>${s.zeradas}</td></tr>`).join("")}</table></div>` : "<p class='fraco'>Nenhum ainda.</p>"}
    <h2>Seus dados</h2><p class="fraco">Ficam só neste navegador, sem sincronizar. Exporte para levar a outro aparelho.</p>
    <div class="barra"><button id="resumo">Copiar resumo para análise</button><button id="exportar">Exportar dados</button><label>Importar <input type="file" id="importar" accept=".json"></label></div>`;
    $("#resumo").onclick = e => copiar(e.target, `Analise meu desempenho (${dia()}).\n` + linhas.map(l => `${DISC[l.k][0]}: ${l.n} respostas, ${l.pct ?? "-"}%`).join("\n") + "\nSimulados: " + JSON.stringify(P.simulados));
    $("#exportar").onclick = () => baixar(`progresso-${dia()}.json`, JSON.stringify(P));
    $("#importar").onchange = async e => {
      try {
        const d = JSON.parse(await e.target.files[0].text());
        if (!Array.isArray(d.respostas) || !Array.isArray(d.simulados)) throw 0;
        // só entram valores nos formatos que o próprio site grava
        d.simulados = d.simulados.filter(s => /^\d{4}-\d\d-\d\d$/.test(s.data)).map(s => ({ data: s.data, tipo: esc(s.tipo), B: s.B == null ? null : esc(s.B), E: s.E == null ? null : esc(s.E), pontos: esc(s.pontos), zeradas: +s.zeradas || 0 }));
        if (confirm("Substituir o progresso deste navegador pelo do arquivo?")) { P = Object.assign(VAZIO(), d); salvar(); rota(); }
      } catch (err) { alert("Arquivo inválido."); }
    };
  }
};

function estatisticas() {
  return Object.keys(DISC).map(k => {
    const r = P.respostas.filter(x => x.disc === k).slice(-40), n = r.length, pct = n ? Math.round(100 * r.filter(x => x.ok).length / n) : null;
    const sit = !n ? "sem dados" : n < 10 ? "amostra pequena" : pct < 50 ? "risco de eliminação" : pct < 70 ? "abaixo da meta" : "na meta";
    return { k, n, pct, sit };
  });
}
function prioridades(l) { // pontos em jogo x distância até a meta de 75%
  const v = l.filter(x => x.n >= 10).map(x => ({ x, v: DISC[x.k][1] * DISC[x.k][2] * Math.max(0, 75 - x.pct) })).filter(o => o.v > 0).sort((a, b) => b.v - a.v).slice(0, 3);
  return v.length ? v.map(o => `${DISC[o.x.k][0]} (${o.x.pct}%)`).join(" → ") : "Responda ao menos 10 questões por disciplina para haver diagnóstico.";
}

function iniciarSimulado(mods) {
  const qs = Object.keys(DISC).filter(k => mods.includes(DISC[k][3])).flatMap(k => escolher([k], DISC[k][1]));
  const minutos = Math.round(qs.length * 3.4), fim = Date.now() + minutos * 6e4; // 240 min por turno de 60 a 80 questões
  const alvo = $("#lista"), marcadas = {};
  alvo.innerHTML = `<div class="relogio"><span id="tempo"></span> · <span id="prog">0/${qs.length}</span></div>${qs.map(htmlQuestao).join("")}<div class="barra"><button class="principal" id="entregar">Entregar</button></div><div id="nota" aria-live="polite"></div>`;
  alvo.onchange = e => { marcadas[e.target.name] = +e.target.value; $("#prog").textContent = `${Object.keys(marcadas).length}/${qs.length}`; };
  let relogio;
  const entregar = () => {
    clearInterval(relogio); alvo.onchange = null; $("#entregar").remove();
    const por = {};
    qs.forEach(q => {
      const m = marcadas[q.id] ?? null, ok = registrar(q, m);
      (por[q.disc] ||= [0, 0])[0] += ok ? 1 : 0; por[q.disc][1]++;
      corrigirNaTela(alvo.querySelector(`.q[data-id="${q.id}"]`), q, m);
    });
    const mod = m => { const l = Object.keys(por).filter(k => DISC[k][3] === m); if (!l.length) return null; const [c, t] = l.reduce((s, k) => [s[0] + por[k][0], s[1] + por[k][1]], [0, 0]); return Math.round(100 * c / t) + "%"; };
    const pontos = Object.keys(por).reduce((s, k) => s + por[k][0] * DISC[k][2], 0), max = Object.keys(por).reduce((s, k) => s + por[k][1] * DISC[k][2], 0);
    const zeradas = Object.keys(por).filter(k => !por[k][0]);
    P.simulados.push({ data: dia(), tipo: { BE: "Completo", B: "Manhã", E: "Tarde" }[mods], B: mod("B"), E: mod("E"), pontos: `${pontos}/${max}`, zeradas: zeradas.length }); salvar();
    $("#nota").innerHTML = `<h2>Resultado: ${pontos} de ${max} pontos</h2><p>Básicos ${mod("B") ?? "—"} · Específicos ${mod("E") ?? "—"} (mínimo legal: 50% em cada). ${zeradas.length ? `<span class="nok">Zerou: ${zeradas.map(k => DISC[k][0]).join(", ")}.</span>` : "Nenhuma disciplina zerada."}</p>`;
    $("#nota").scrollIntoView();
  };
  const tic = () => {
    if (!$("#tempo")) return clearInterval(relogio); // saiu da tela
    const s = Math.max(0, Math.round((fim - Date.now()) / 1000));
    $("#tempo").textContent = `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, "0")}min ${String(s % 60).padStart(2, "0")}s`;
    if (!s) entregar();
  };
  relogio = setInterval(tic, 1000); tic();
  $("#entregar").onclick = () => { const b = qs.length - Object.keys(marcadas).length; if (!b || confirm(`${b} em branco. Entregar?`)) entregar(); };
  window.scrollTo(0, 0);
}

/* ---------- utilidades e rotas ---------- */
function baixar(nome, texto) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "text/plain;charset=utf-8" })); a.download = nome; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function copiar(botao, texto) {
  const rotulo = botao.textContent;
  try { await navigator.clipboard.writeText(texto); botao.textContent = "Copiado"; } catch (e) { prompt("Copie:", texto); }
  setTimeout(() => botao.textContent = rotulo, 1500);
}
$("#tela").addEventListener("change", e => { const k = e.target.dataset.feito; if (k) { P.feitos[k] = e.target.checked; salvar(); } });
$("#tela").addEventListener("click", e => {
  const { prompt: p, baixar: f } = e.target.dataset;
  if (p) { const [c, tp] = p.split("|"); copiar(e.target, A.plano.tiposPodcast[tp].prompt.replace("{titulo}", tituloDe(c))); }
  if (f) baixar(f + ".md", A.teoria.find(t => t.id === f).md);
});
function rota() {
  if (!A) return;
  const [nome = "", id] = location.hash.replace(/^#\//, "").split("/");
  const tela = $("#tela"); tela.innerHTML = "";
  (TELAS[nome] || TELAS[""])(tela, id);
  document.querySelectorAll("#menu a").forEach(a => a.getAttribute("href") === "#/" + nome ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  $("#menu").classList.remove("aberto"); window.scrollTo(0, 0);
}
window.addEventListener("hashchange", rota);
