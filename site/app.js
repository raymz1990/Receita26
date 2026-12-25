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
  const a = { gerado: bruto.gerado, teoria: [], questoes: [], redacoes: [], plano: null, programa: {}, itens: {} };
  for (const [nome, texto] of Object.entries(bruto.arquivos)) {
    const id = nome.split("/").pop().replace(/\.\w+$/, "");
    const titulo = (texto.match(/^# (.+)$/m) || [, id])[1];
    if (nome.startsWith("conteudo/")) a.teoria.push({ id, disc: id.split("-")[0], titulo, md: texto });
    else if (nome.startsWith("questoes/")) a.questoes.push(...JSON.parse(texto));
    else if (nome.startsWith("redacao/")) a.redacoes.push({ id, titulo, md: texto });
    else if (nome === "dados/plano.json") a.plano = JSON.parse(texto);
    else if (nome === "dados/programa.json") a.programa = JSON.parse(texto);
    else if (nome === "dados/itens.json") a.itens = JSON.parse(texto);
  }
  for (const q of a.questoes) { // evita decorar a letra do gabarito
    q.comentarios ||= ["", "", "", "", ""];
    if (q.tipo === "oficial") continue; // prova real mantém a ordem, para conferir com o gabarito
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
// só depois de todos os scripts: painel.js define telas
addEventListener("DOMContentLoaded", () => {
  if (window.ACERVO && sessionStorage.getItem("rfb26_chave")) abrir(bytes(sessionStorage.getItem("rfb26_chave")).buffer).catch(() => sessionStorage.removeItem("rfb26_chave"));
});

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
  <p class="enunciado"><b>${i + 1}.</b> ${esc(q.enunciado)}</p><p><span class="fraco">${DISC[q.disc][0]} · ${esc(q.tema)} · ${origem(q)}</span></p>
  ${q.alts.map((a, k) => `<div><label><input type="radio" name="${q.id}" value="${k}"><span><b>${"ABCDE"[k]})</b> ${esc(a)}</span></label></div>`).join("")}
  <div class="res" aria-live="polite"></div></fieldset>`;
}
function corrigirNaTela(el, q, marcada) {
  el.querySelectorAll("input").forEach((inp, k) => {
    inp.disabled = true;
    const lab = inp.closest("label");
    if (k === q.correta) lab.classList.add("certa"); else if (k === marcada) lab.classList.add("errada");
    if (q.comentarios[k]) lab.insertAdjacentHTML("afterend", `<p class="com">${esc(q.comentarios[k])}</p>`);
  });
  el.querySelector(".res").innerHTML = (marcada === q.correta ? '<p class="ok">Correta.</p>' : `<p class="nok">${marcada == null ? "Em branco" : "Errada"}. Gabarito: ${"ABCDE"[q.correta]}.</p>`) + (q.aprendizado ? `<p><b>Leve para a revisão:</b> ${esc(q.aprendizado)}</p>` : "<p class='fraco'>Comentário ainda não escrito.</p>");
}
function treino(alvo, lista) { // correção imediata
  alvo.innerHTML = lista.length ? lista.map(htmlQuestao).join("") : "<p>Nada para responder aqui.</p>";
  alvo.onchange = e => {
    const el = e.target.closest(".q"), q = lista.find(x => x.id === el.dataset.id), m = +e.target.value;
    registrar(q, m); corrigirNaTela(el, q, m);
  };
}

/* ---------- itens do edital e mapas mentais ---------- */
const NIVEL2 = ["trib", "adm", "rlm", "ingl", "legt", "adua"]; // disciplinas com poucos itens principais
const curto = t => t.length > 90 ? t.slice(0, 88).trim() + "…" : t;
function unidades(disc) {
  const lista = A.programa[disc] || [], nivel = NIVEL2.includes(disc) ? 2 : 1;
  const filhosDe = n => lista.filter(x => x.num.startsWith(n + "."));
  return lista.filter(x => { const d = x.num.split(".").length; return d === nivel || (d < nivel && !filhosDe(x.num).length); }).map(x => ({ ...x, filhos: filhosDe(x.num) }));
}
const docsDe = (disc, num) => A.teoria.filter(t => t.disc === disc && (A.itens[t.id]?.itens || []).some(i => i === num || i.startsWith(num + ".") || num.startsWith(i + ".")));
const questoesDe = docs => { const ids = new Set(docs.flatMap(d => A.itens[d.id]?.questoes || [])); return A.questoes.filter(q => ids.has(q.id)); };
const secaoMapa = md => (md.split(/^## Mapa mental\s*$/m)[1] || "").split(/^## /m)[0].trim();
function arvoreDaLista(texto) {
  const topo = { f: [] }, pilha = [[-1, topo]];
  for (const l of texto.split(/\r?\n/)) {
    const m = l.match(/^( *)- (.+)/); if (!m) continue;
    while (pilha.at(-1)[0] >= m[1].length) pilha.pop();
    const no = { t: m[2], f: [] }; pilha.at(-1)[1].f.push(no); pilha.push([m[1].length, no]);
  }
  return topo.f[0];
}
function arvoreDoEdital(u) {
  const raiz = { t: curto(u.titulo), f: [] }, por = { [u.num]: raiz };
  for (const x of u.filhos) {
    por[x.num] = { t: curto(x.titulo), f: [] };
    (por[x.num.split(".").slice(0, -1).join(".")] || raiz).f.push(por[x.num]);
  }
  return raiz;
}
function desenharMapa(raiz, recordar) {
  const no = (n, nivel) => {
    if (!n.f.length) return `<li><span class="no">${esc(n.t)}</span></li>`;
    const aberto = !recordar || nivel === 0;
    return `<li><button type="button" class="no" data-no aria-expanded="${aberto}">${esc(n.t)}</button><ul ${aberto ? "" : "hidden"}>${n.f.map(x => no(x, nivel + 1)).join("")}</ul></li>`;
  };
  return `<div class="rolar"><ul class="mapa">${no(raiz, 0)}</ul></div>`;
}
function abrirNo(botao, abrir) { botao.setAttribute("aria-expanded", abrir); botao.nextElementSibling.hidden = !abrir; }
function htmlDoc(t) { // texto com o mapa mental desenhado no lugar da lista
  const mapa = secaoMapa(t.md);
  if (!mapa) return md(t.md);
  const [antes, resto] = t.md.split(/^## Mapa mental\s*$/m), depois = resto.slice(resto.search(/^## /m));
  return md(antes) + "<h2>Mapa mental</h2>" + desenharMapa(arvoreDaLista(mapa), false) + md(depois);
}
// questões de prova ligadas ao item (campo item: "disciplina:número")
const oficiaisDe = (disc, num) => A.questoes.filter(q => { const [d, n] = (q.item || "").split(":"); return d === disc && (num === n || num.startsWith(n + ".") || n.startsWith(num + ".")); });
function blocoQuestoes(tela, docs, oficiais = []) {
  const lista = [...oficiais, ...questoesDe(docs)].slice(0, 10);
  tela.insertAdjacentHTML("beforeend", `<h2>Questões comentadas</h2><p class="fraco">Primeiro as de prova FGV, quando há; as demais são autorais no estilo da banca.</p><div id="lista"></div>`);
  treino($("#lista"), lista);
}
function paginaDoc(tela, id) {
  const t = A.teoria.find(x => x.id === id);
  if (!t) return void (location.hash = "#/conteudo");
  tela.innerHTML = `<p><a href="#/conteudo/${t.disc}">${DISC[t.disc][0]}</a></p>${htmlDoc(t)}<ul class="linhas">${feito("lido-" + t.id, "Tema estudado")}</ul>`;
  blocoQuestoes(tela, [t]);
}
// atalhos para o item vizinho; no começo ou no fim da disciplina, passa para a disciplina ao lado
function rodapeItens(disc, num) {
  const l = Object.keys(DISC).flatMap(k => unidades(k).map(u => ({ ...u, disc: k }))), i = l.findIndex(x => x.disc === disc && x.num === num);
  const atalho = (u, classe, rotulo) => u ? `<a class="${classe}" href="#/conteudo/${u.disc}/${u.num}"><small>${rotulo}${u.disc === disc ? "" : " · " + DISC[u.disc][0]}</small>${u.num}. ${esc(curto(u.titulo))}</a>` : "";
  return `<div class="vizinhos" role="navigation" aria-label="Item anterior e próximo">${atalho(l[i - 1], "ant", "← Item anterior")}${atalho(l[i + 1], "prox", "Próximo item →")}</div>`;
}
function paginaItem(tela, disc, num) {
  const u = unidades(disc).find(x => x.num === num);
  if (!u) return void (location.hash = "#/conteudo/" + disc);
  const docs = docsDe(disc, num);
  tela.innerHTML = `<p><a href="#/conteudo/${disc}">${DISC[disc][0]}</a></p><p class="sobre">Item ${u.num} · ${docs.length ? "com texto" : "rascunho"}</p><h1>${esc(u.titulo)}</h1>
  <ul class="linhas">${feito(`item-${disc}-${num}`, "Item estudado")}</ul>
  <h2>O que o edital pede</h2><ul>${(u.filhos.length ? u.filhos : [u]).map(x => `<li>${x.num}. ${esc(x.titulo)}</li>`).join("")}</ul>`;
  if (docs.length) {
    tela.insertAdjacentHTML("beforeend", docs.map(d => docs.length === 1 ? htmlDoc(d).replace(/<h1>.*?<\/h1>/, "") : htmlDoc(d)).join(""));
    blocoQuestoes(tela, docs, oficiaisDe(disc, num));
  } else {
    tela.insertAdjacentHTML("beforeend", `<h2>Mapa mental (estrutura do edital)</h2>${desenharMapa(arvoreDoEdital(u), false)}
    ${["Conceitos e fundamentação", "Como a banca cobra: atenção e pegadinhas", "Resumo final"].map(h => `<h2>${h}</h2><p class="fraco">A construir.</p>`).join("")}`);
    if (oficiaisDe(disc, num).length) blocoQuestoes(tela, [], oficiaisDe(disc, num));
  }
  tela.insertAdjacentHTML("beforeend", rodapeItens(disc, num));
}

/* ---------- telas ---------- */const semanaAtual = () => [...A.plano.semanas].reverse().find(s => s.inicio <= dia());
const feito = (chave, rotulo) => `<li><input type="checkbox" data-feito="${chave}" id="f-${chave}" ${P.feitos[chave] ? "checked" : ""}><label class="cresce" for="f-${chave}">${rotulo}</label></li>`;
const tituloDe = id => A.teoria.find(t => t.id === id)?.titulo || id;

const TELAS = {
  plano: tela => {
    const at = semanaAtual()?.n;
    tela.innerHTML = `<h1>Plano até a prova</h1><p class="fraco">Prova em ${br(A.plano.prova)}. Muda conforme a análise semanal.</p>` + A.plano.semanas.map(s =>
      `<details ${s.n === (at || 1) ? "open" : ""}><summary>Semana ${s.n} · ${br(s.inicio)} · ${s.fase}</summary><div class="rolar"><table>${["trib", "cont", "legt", "adua"].map(k => `<tr><th>${DISC[k][0]}</th><td>${esc(s[k])}</td></tr>`).join("")}<tr><th>Sábado</th><td>${esc(s.sabado)}</td></tr><tr><th>Domingo</th><td>${esc(s.domingo)}</td></tr></table></div></details>`).join("");
  },
  conteudo: (tela, a, b) => {
    if (a === "doc") return paginaDoc(tela, b);
    if (DISC[a] && b) return paginaItem(tela, a, b);
    if (DISC[a]) {
      tela.innerHTML = `<p><a href="#/conteudo">Todas as disciplinas</a></p><h1>${DISC[a][0]}</h1><ul class="linhas">${unidades(a).map(u =>
        `<li><span class="fraco">${u.num}</span><a class="cresce" href="#/conteudo/${a}/${u.num}">${esc(curto(u.titulo))}</a><span class="fraco">${P.feitos[`item-${a}-${u.num}`] ? "estudado · " : ""}${docsDe(a, u.num).length ? "com texto" : "rascunho"}</span></li>`).join("")}</ul>`;
      return;
    }
    tela.innerHTML = "<h1>Conteúdo</h1><p class='fraco'>Todos os itens do edital. “Rascunho” mostra o que o item pede e o mapa da estrutura; o texto é construído item a item.</p>" + [["E", "Conhecimentos específicos"], ["B", "Conhecimentos básicos"]].map(([m, nome]) =>
      `<h2>${nome}</h2><ul class="linhas">${Object.keys(DISC).filter(k => DISC[k][3] === m).map(k => { const u = unidades(k); return `<li><a class="cresce" href="#/conteudo/${k}">${DISC[k][0]}</a><span class="fraco">${u.filter(x => docsDe(k, x.num).length).length} de ${u.length} itens com texto</span></li>`; }).join("")}</ul>`).join("");
  },
  mapas: tela => {
    tela.innerHTML = `<h1>Mapas mentais</h1><p class="fraco">Sorteia um mapa com os ramos fechados: diga o que há em cada um antes de abrir.</p>
    <div class="barra"><select id="m-disc" aria-label="Disciplina"><option value="">Todas as disciplinas</option>${Object.keys(DISC).map(k => `<option value="${k}">${DISC[k][0]}</option>`).join("")}</select>
    <select id="m-fonte" aria-label="Fonte"><option value="texto">Do material escrito</option><option value="edital">Da estrutura do edital</option></select>
    <button class="principal" id="sortear">Sortear outro</button><button id="abrir-mapa">Abrir tudo</button></div><div id="mapa"></div>`;
    let ultimo = "";
    const sortear = () => {
      const disc = $("#m-disc").value;
      let pool = $("#m-fonte").value === "texto"
        ? A.teoria.filter(t => (!disc || t.disc === disc) && secaoMapa(t.md)).map(t => ({ disc: t.disc, raiz: arvoreDaLista(secaoMapa(t.md)) }))
        : Object.keys(DISC).filter(k => !disc || k === disc).flatMap(k => unidades(k).filter(u => u.filhos.length > 1).map(u => ({ disc: k, raiz: arvoreDoEdital(u) })));
      if (!pool.length) return void ($("#mapa").innerHTML = "<p>Ainda não há mapa para essa escolha. Troque a fonte para a estrutura do edital.</p>");
      if (pool.length > 1) pool = pool.filter(x => x.raiz.t !== ultimo);
      const m = pool[Math.floor(Math.random() * pool.length)]; ultimo = m.raiz.t;
      $("#mapa").innerHTML = `<p class="sobre">${DISC[m.disc][0]}</p>${desenharMapa(m.raiz, true)}`;
    };
    $("#sortear").onclick = $("#m-disc").onchange = $("#m-fonte").onchange = sortear;
    $("#abrir-mapa").onclick = () => tela.querySelectorAll("[data-no]").forEach(n => abrirNo(n, true));
    sortear();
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
    const cartas = embaralha(A.teoria.flatMap(t => (t.md.split("## Resumo final")[1] || "").split("\n").map(l => l.match(/^- \*\*(.+?)\*\*: (.+)/)).filter(Boolean).map(m => ({ f: m[1], v: m[2], t: t.titulo }))));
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
    const mod = m => { const l = Object.keys(por).filter(k => DISC[k][3] === m); if (!l.length) return null; const [c, t] = l.reduce((s, k) => [s[0] + por[k][0], s[1] + por[k][1]], [0, 0]); return Math.floor(100 * c / t) + "%"; };
    const pontos = Object.keys(por).reduce((s, k) => s + por[k][0] * DISC[k][2], 0), max = Object.keys(por).reduce((s, k) => s + por[k][1] * DISC[k][2], 0);
    const zeradas = Object.keys(por).filter(k => !por[k][0]);
    P.simulados.push({ data: dia(), tipo: { BE: "Completo", B: "Manhã", E: "Tarde" }[mods], B: mod("B"), E: mod("E"), pontos: `${pontos}/${max}`, zeradas: zeradas.length }); salvar();
    $("#nota").innerHTML = `<h2>Resultado: ${pontos} de ${max} pontos</h2><p>Básicos ${mod("B") ?? "—"} · Específicos ${mod("E") ?? "—"} (mínimo: 50% em cada). ${zeradas.length ? `<span class="nok">Zerou: ${zeradas.map(k => DISC[k][0]).join(", ")}.</span>` : "Nenhuma disciplina zerada."}</p>${mods === "BE" ? `<p class="${aprovado(P.simulados.at(-1)) ? "ok" : "nok"}"><b>${aprovado(P.simulados.at(-1)) ? "Cumpre os critérios da objetiva." : "Não cumpre os critérios da objetiva: na prova, seria eliminação."}</b></p>` : ""}`;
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
  const no = e.target.closest("[data-no]");
  if (no) abrirNo(no, no.getAttribute("aria-expanded") !== "true");
  if (f) baixar(f + ".md", A.teoria.find(t => t.id === f).md);
});
function rota() {
  if (!A) return;
  const [nome = "", id, sub] = location.hash.replace(/^#\//, "").split("/");
  const tela = $("#tela"); tela.innerHTML = "";
  (TELAS[nome] || TELAS[""])(tela, id, sub);
  document.querySelectorAll("#menu a:not(.marca)").forEach(a => a.getAttribute("href") === "#/" + nome ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  $("#titulo").textContent = document.querySelector("#menu a[aria-current]")?.textContent.trim() || "Painel";
  $("#menu").classList.remove("aberto"); window.scrollTo(0, 0);
}
window.addEventListener("hashchange", rota);
