/* Painel inicial e desempenho semanal. Usa as funções de app.js. */
"use strict";

// Metas do projeto (ajustar na análise semanal).
const META = { respostas: 140, pct: 70 };
// Prova FGV de 2022/2023, ATRFB, 140 pontos (1 por questão): [percentual, posição].
// Fonte: Resultado Definitivo da Prova Objetiva (FGV, 16/05/2023), só as notas e posições.
const REF = [[110 / 140, 1], [96 / 140, 76], [87 / 140, 304], [86 / 140, 351], [75 / 140, 1053]];
const NOME_REF = ["Maior nota", "76ª nota (vagas de ampla em 2026)", "304ª nota (discursivas de ampla em 2026)", "Última vaga de ampla em 2023", "Última discursiva corrigida em 2023"];
const segunda = iso => { const d = new Date(iso + "T12:00"); return somaDias(iso, -((d.getDay() + 6) % 7)); };
const numeroSemana = iso => Math.round((new Date(segunda(iso) + "T12:00") - new Date(A.plano.inicio + "T12:00")) / 6048e5) + 1;
const nomeSemana = iso => numeroSemana(iso) < 1 ? "Aquecimento" : `Semana ${numeroSemana(iso)}`;
const pc = v => (100 * v).toFixed(1).replace(".", ",") + "%";

function resumo(respostas) {
  let n = respostas.length, ok = 0, pts = 0, max = 0;
  for (const r of respostas) { const peso = DISC[r.disc][2]; max += peso; if (r.ok) { ok++; pts += peso; } }
  return { n, ok, pct: max ? pts / max : null };
}
// Edital, item 9.6.12: 50% de acertos em básicos, 50% em específicos e nenhuma disciplina zerada.
const aprovado = s => parseInt(s.B, 10) >= 50 && parseInt(s.E, 10) >= 50 && !s.zeradas;
function criterios() {
  const s = P.simulados.filter(x => x.tipo === "Completo").at(-1);
  const linha = (nome, valor, minimo, ok) => `<div class="par"><span>${nome}<br><small>${minimo}</small></span><b class="${ok == null ? "" : ok ? "ok" : "nok"}">${valor}</b></div>`;
  let b, e, z;
  if (s) { b = parseInt(s.B, 10); e = parseInt(s.E, 10); z = s.zeradas; }
  else { // sem simulado completo: mostra o treino, só como indicador
    const mod = m => { const r = P.respostas.filter(x => DISC[x.disc][3] === m); return r.length ? Math.floor(100 * r.filter(x => x.ok).length / r.length) : null; };
    b = mod("B"); e = mod("E");
    z = P.respostas.length ? Object.keys(DISC).filter(k => { const r = P.respostas.filter(x => x.disc === k); return r.length && !r.some(x => x.ok); }).length : null;
  }
  return `<section class="bloco"><h2>Critérios de aprovação <span class="fraco">${s ? `· simulado de ${br(s.data)}` : "· treino (sem simulado completo)"}</span></h2>
    ${linha("Conhecimentos básicos", b == null ? "—" : b + "%", "mínimo 50% de acertos", b == null ? null : b >= 50)}
    ${linha("Conhecimentos específicos", e == null ? "—" : e + "%", "mínimo 50% de acertos", e == null ? null : e >= 50)}
    ${linha("Disciplinas zeradas", z ?? "—", "nenhuma pode zerar", z == null ? null : z === 0)}
    ${linha("Discursiva", "—", "mínimo 15 de 30 pontos; avaliada na Redação", null)}
    ${s ? `<p class="${aprovado(s) ? "ok" : "nok"}"><b>${aprovado(s) ? "Cumpre os critérios da objetiva." : "Não cumpre: na prova, seria eliminação."}</b></p>` : ""}
    <p class="fraco">Cumprir os mínimos não basta: só as 304 maiores notas de ampla concorrência têm a discursiva corrigida, e há 76 vagas.</p></section>`;
}
function melhorSimulado(semana) { // só simulado completo entra no ranking
  return P.simulados.filter(s => s.tipo === "Completo" && segunda(s.data) === semana)
    .map(s => { const [a, b] = String(s.pontos).split("/").map(Number); return { pct: a / b, max: b, ok: aprovado(s) }; })
    .sort((x, y) => y.ok - x.ok || y.pct - x.pct)[0];
}
function posicao(pct) { // só a faixa: é outra prova, uma posição exata seria falsa precisão
  if (pct == null) return "—";
  if (pct >= REF[0][0]) return "topo (1º)";
  if (pct >= REF[1][0]) return "1º a 76º";
  if (pct >= REF[2][0]) return "76º a 304º";
  if (pct >= REF[4][0]) return "304º a 1.053º";
  return "além do 1.053º";
}
function distancia(pct) { // pontos percentuais até a 304ª nota de 2023
  const d = 100 * (pct - REF[2][0]), v = Math.abs(d).toFixed(1).replace(".", ",");
  return d >= 0 ? `${v} p.p. acima da 304ª nota de 2023` : `faltam ${v} p.p. para a 304ª nota de 2023`;
}
const semanas = () => [...new Set([...P.respostas.map(r => segunda(r.data)), ...P.simulados.map(s => segunda(s.data)), segunda(dia())])].sort();

/* ---------- tarefas de um dia ---------- */
function tarefas(iso) {
  const d = A.plano.dias[iso], s = [...A.plano.semanas].reverse().find(x => x.inicio <= iso), ds = new Date(iso + "T12:00").getDay(), fds = ds === 0 || ds === 6;
  const t = [];
  if (d) {
    d.ler.forEach(id => t.push([`${iso}-ler-${id}`, `Ler: <a href="#/conteudo/doc/${id}">${esc(tituloDe(id))}</a>`]));
    if (d.podcasts.length) t.push([`${iso}-pod`, `<a href="#/podcasts">${d.podcasts.length} podcasts na fila</a> (no trabalho)`]);
  } else if (s && !fds) t.push([`${iso}-teoria`, `Específicos da semana: ${esc(s.trib)} · ${esc(s.cont)} · ${esc(s.legt)} · ${esc(s.adua)}`]);
  if (s && fds) t.push([`${iso}-fds`, esc(ds === 6 ? s.sabado : s.domingo)]);
  if (!fds) {
    const lista = ROTACAO[ds], k = lista[Math.max(0, numeroSemana(iso) - 1) % lista.length], u = unidades(k).find(x => !P.feitos[`item-${k}-${x.num}`]);
    if (u) t.push([`${iso}-basico`, `Básico: <a href="#/conteudo/${k}/${u.num}">${DISC[k][0]} · ${esc(curto(u.titulo))}</a>${docsDe(k, u.num).length ? "" : " <span class='fraco'>(rascunho)</span>"}`]);
    t.push([`${iso}-mini`, '<a href="#/questoes">Minisimulado do dia</a>: 10 específicas e 5 básicas']);
  } else t.push([`${iso}-sim`, '<a href="#/simulado">Abrir o simulado</a>']);
  if (iso === dia()) t.push([`${iso}-rev`, `<a href="#/revisao">Revisão de erros</a>: ${vencidas().length} vencida(s)`]);
  return { tema: d?.tema || (s ? (fds ? "Fim de semana" : "Estudo do dia") : fds ? "Aquecimento" : "Antes da semana 1"), itens: t };
}

/* ---------- painel inicial ---------- */
let diaAberto = null;
TELAS[""] = tela => {
  const hoje = dia(), sel = diaAberto || hoje, t = tarefas(sel), h = new Date().getHours();
  const feitas = t.itens.filter(([k]) => P.feitos[k]).length, total = t.itens.length;
  const sem = resumo(P.respostas.filter(r => segunda(r.data) === segunda(hoje))), sim = melhorSimulado(segunda(hoje));
  const falta = Math.max(0, Math.ceil((new Date(A.plano.prova + "T08:00") - new Date()) / 864e5));
  const faixa = Array.from({ length: 14 }, (_, i) => somaDias(sel, i - 4));
  const stat = (rotulo, valor, nota) => `<div class="bloco"><p class="rotulo">${rotulo}</p><p class="numero">${valor}</p><p class="rotulo">${nota}</p></div>`;
  const discs = Object.keys(DISC).sort((a, b) => DISC[b][1] * DISC[b][2] - DISC[a][1] * DISC[a][2]);

  tela.innerHTML = `<p class="sobre">${nomeSemana(hoje)} · Analista-Tributário</p>
  <h1>${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}. Vamos ao plano.</h1>
  <p class="fraco">Prova FGV em ${br(A.plano.prova)}. Plano de ${br(A.plano.inicio)} até lá.</p>
  <div class="grade g4">
    ${stat("Dias para a prova", falta, `${Math.floor(falta / 7)} semanas e ${falta % 7} dias`)}
    ${stat("Questões na semana", sem.n, `meta: ${META.respostas}`)}
    ${stat("Acerto ponderado", sem.pct == null ? "—" : pc(sem.pct), `meta: ${META.pct}% (específicos valem 2)`)}
    ${stat("Erros a revisar", vencidas().length, `${Object.keys(P.revisoes).length} em acompanhamento`)}
  </div>
  <div class="dias">${faixa.map(d => `<button type="button" data-dia="${d}" class="${d === hoje ? "hoje" : ""}" aria-pressed="${d === sel}" aria-label="${br(d)}"><small>${d === hoje ? "hoje" : new Date(d + "T12:00").toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</small>${d.slice(8)}</button>`).join("")}</div>
  <section class="bloco">
    <h2>${esc(t.tema)} <span class="fraco">· ${br(sel)}</span></h2>
    <div class="trilho" role="progressbar" aria-label="Tarefas do dia" aria-valuenow="${feitas}" aria-valuemax="${total}"><i style="width:${total ? 100 * feitas / total : 0}%"></i></div>
    <p class="fraco" id="andamento">${feitas} de ${total} tarefas</p>
    <ul class="linhas">${t.itens.map(([k, r]) => feito(k, r)).join("")}</ul>
  </section>
  ${criterios()}
  <div class="grade g2">
    <section class="bloco"><h2>Ranking da semana</h2>
      <p class="numero">${sim && !sim.ok ? "<span class='nok'>eliminado</span>" : posicao(sim?.pct)}</p>
      <p class="rotulo">${sim ? (sim.ok ? `Melhor simulado completo: ${pc(sim.pct)}; ${distancia(sim.pct)}. Faixa estimada.` : `${pc(sim.pct)} no total, mas sem cumprir os critérios de aprovação.`) : "Faça um simulado completo nesta semana para estimar a posição."}</p>
      <p><a href="#/desempenho">Ver evolução semanal</a></p></section>
    <section class="bloco"><h2>Acerto por disciplina <span class="fraco">(últimas 40)</span></h2>
      ${discs.map(k => { const e = estatisticas().find(x => x.k === k); return `<div class="linha-disc"><span>${DISC[k][0]}</span><div class="trilho"><i class="${e.pct == null ? "" : e.pct < 50 ? "nok" : e.pct >= META.pct ? "ok" : ""}" style="width:${e.pct || 0}%"></i></div><span>${e.pct == null ? "—" : e.pct + "%"}</span></div>`; }).join("")}</section>
  </div>`;
  tela.querySelectorAll("[data-dia]").forEach(b => b.onclick = () => { diaAberto = b.dataset.dia; rota(); });
  const faixaEl = tela.querySelector(".dias"), marcado = faixaEl.querySelector("[aria-pressed=true]");
  faixaEl.scrollLeft = marcado.offsetLeft - faixaEl.offsetLeft - faixaEl.clientWidth / 2;
  tela.querySelector("section.bloco ul").onchange = () => setTimeout(() => {
    const y = scrollY; rota(); scrollTo(0, y);
  });
};

/* ---------- desempenho ---------- */
const filtro = { periodo: "semana", disc: "" };
TELAS.desempenho = tela => {
  const esta = segunda(dia()), passada = somaDias(esta, -7);
  const noPeriodo = r => filtro.periodo === "tudo" || segunda(r.data) === (filtro.periodo === "semana" ? esta : passada);
  const x = resumo(P.respostas.filter(r => noPeriodo(r) && (!filtro.disc || r.disc === filtro.disc)));
  const metaN = filtro.disc || filtro.periodo === "tudo" ? null : META.respostas;
  const par = (rotulo, valor) => `<div class="par"><span>${rotulo}</span><b>${valor}</b></div>`;
  const cartao = (titulo, voce, meta) => `<section class="bloco"><h2>${titulo}</h2>${par("Você", voce)}${par("Meta", meta)}</section>`;
  const linhas = estatisticas();
  let anterior = null;
  const evolucao = semanas().map(s => {
    const r = resumo(P.respostas.filter(y => segunda(y.data) === s)), sim = melhorSimulado(s);
    const delta = r.pct != null && anterior != null ? Math.round(1000 * (r.pct - anterior)) / 10 : null;
    if (r.pct != null) anterior = r.pct;
    return `<tr><td>${nomeSemana(s)}<br><span class="fraco">${br(s)}</span></td><td>${r.n}</td><td>${r.pct == null ? "—" : pc(r.pct)}</td><td class="${delta < 0 ? "nok" : delta > 0 ? "ok" : ""}">${delta == null ? "—" : (delta > 0 ? "+" : "") + String(delta).replace(".", ",")}</td><td>${sim ? pc(sim.pct) + (sim.max < 220 ? "*" : "") : "—"}</td><td>${sim && !sim.ok ? `<b class="nok">eliminado</b>` : `<b>${posicao(sim?.pct)}</b>${sim ? `<br><span class="fraco">${distancia(sim.pct)}</span>` : ""}`}</td></tr>`;
  });

  tela.innerHTML = `<h1>Desempenho</h1>
  <div class="barra">
    <select id="f-periodo" aria-label="Período"><option value="semana">Esta semana</option><option value="passada">Semana passada</option><option value="tudo">Todo o período</option></select>
    <select id="f-disc" aria-label="Disciplina"><option value="">Todas as disciplinas</option>${Object.keys(DISC).map(k => `<option value="${k}">${DISC[k][0]}</option>`).join("")}</select>
  </div>
  <div class="grade g3">
    ${cartao("Resoluções", x.n, metaN ?? "—")}
    ${cartao("Acertos", x.ok, metaN ? Math.round(metaN * META.pct / 100) : "—")}
    ${cartao("Desempenho", x.pct == null ? "—" : `<span class="ok">${pc(x.pct)}</span> <span class="nok">${pc(1 - x.pct)}</span>`, META.pct + "%")}
  </div>
  ${criterios()}
  <section class="bloco grade"><h2>Ranking semanal</h2><div class="rolar"><table><tr><th>Semana</th><th>Questões</th><th>Acerto</th><th>Variação</th><th>Simulado</th><th>Faixa em 2023</th></tr>${evolucao.reverse().join("")}</table></div>
    <p class="fraco">* Simulado com menos pontos que a prova (220): o banco ainda é pequeno. Questões repetidas inflam a nota.</p></section>
  <section class="bloco grade"><h2>Referência: prova de 2023</h2><div class="rolar"><table><tr><th>Marco</th><th>Posição</th><th>Pontos de 140</th><th>Percentual</th></tr>${REF.map(([p, r], i) => `<tr><td>${NOME_REF[i]}</td><td>${r.toLocaleString("pt-BR")}º</td><td>${Math.round(p * 140)}</td><td>${pc(p)}</td></tr>`).join("")}</table></div>
    <p class="fraco">Resultado definitivo da objetiva (FGV, 16/05/2023). A prova de 2026 tem outros pesos e disciplinas, e 76 vagas de ampla contra 351: a faixa mostra tendência, não prevê classificação.</p></section>
  <h2>Por disciplina</h2><div class="rolar"><table><tr><th>Disciplina</th><th>Respostas</th><th>Acerto</th><th>Situação</th></tr>${linhas.map(l => `<tr><td>${DISC[l.k][0]}</td><td>${l.n}</td><td>${l.pct == null ? "—" : l.pct + "%"}</td><td class="${l.pct != null && l.pct < 50 ? "nok" : ""}">${l.sit}</td></tr>`).join("")}</table></div>
  <h2>Onde atacar</h2><p>${prioridades(linhas)}</p>
  <h2>Simulados</h2>${P.simulados.length ? `<div class="rolar"><table><tr><th>Data</th><th>Tipo</th><th>Básicos</th><th>Específicos</th><th>Pontos</th><th>Zeradas</th></tr>${P.simulados.map(s => `<tr><td>${br(s.data)}</td><td>${s.tipo}</td><td>${s.B ?? "—"}</td><td>${s.E ?? "—"}</td><td>${s.pontos}</td><td>${s.zeradas}</td></tr>`).join("")}</table></div>` : "<p class='fraco'>Nenhum ainda.</p>"}
  <h2>Seus dados</h2><p class="fraco">Ficam só neste navegador, sem sincronizar. Exporte para levar a outro aparelho.</p>
  <div class="barra"><button id="resumo">Copiar resumo para análise</button><button id="exportar">Exportar dados</button><label>Importar <input type="file" id="importar" accept=".json"></label></div>`;

  for (const [id, k] of [["#f-periodo", "periodo"], ["#f-disc", "disc"]]) { const el = $(id); el.value = filtro[k]; el.onchange = () => { filtro[k] = el.value; rota(); }; }
  $("#resumo").onclick = e => copiar(e.target, `Analise meu desempenho (${dia()}).\n` + linhas.map(l => `${DISC[l.k][0]}: ${l.n} respostas, ${l.pct ?? "-"}%`).join("\n") + "\nSimulados: " + JSON.stringify(P.simulados));
  $("#exportar").onclick = () => baixar(`progresso-${dia()}.json`, JSON.stringify(P));
  $("#importar").onchange = async e => {
    try {
      const d = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(d.respostas) || !Array.isArray(d.simulados)) throw 0;
      // só entram valores nos formatos que o próprio site grava
      const data = v => /^\d{4}-\d\d-\d\d$/.test(v);
      d.respostas = d.respostas.filter(r => DISC[r.disc] && data(r.data));
      d.simulados = d.simulados.filter(s => data(s.data)).map(s => ({ data: s.data, tipo: esc(s.tipo), B: s.B == null ? null : esc(s.B), E: s.E == null ? null : esc(s.E), pontos: esc(s.pontos), zeradas: +s.zeradas || 0 }));
      if (confirm("Substituir o progresso deste navegador pelo do arquivo?")) { P = Object.assign(VAZIO(), d); salvar(); rota(); }
    } catch (err) { alert("Arquivo inválido."); }
  };
};
