# CLAUDE.md — Ambiente de estudos: Receita Federal 2026, Analista-Tributário (FGV)

## Fatos do edital (nº 1/2026 RFB, DOU 18/12/2026)
- Banca: **FGV**. Prova objetiva e discursiva em **21/03/2027**, manhã (básicos + discursiva) e tarde (específicos), 4h cada turno.
- 140 questões, 5 alternativas. Básicos (peso 1): Português 10, Inglês 8, Raciocínio Lógico e Estatística 8, Constitucional 8, Administrativo 8, Administração e Finanças Públicas 8, Fluência em Dados 10. Específicos (peso 2): Contabilidade 16, Tributário e Previdenciário 20, Legislação Tributária 22, Legislação Aduaneira 22. Total 220 pontos.
- Aprovação na objetiva: ≥50% em básicos, ≥50% em específicos e nenhuma disciplina zerada.
- Discursiva: 1 questão de Direito Tributário e Previdenciário, 20 a 30 linhas, 30 pontos, mínimo 50%.
- Vagas ATRFB: 116 (76 ampla concorrência); 464 discursivas corrigidas (mais correções adicionais da política de gênero).
- Programa completo: `docs/conteudo-programatico.md`. O PDF em `edital/` prevalece.

## Regras de conteúdo
- Delimitar pelo edital. Nunca inventar questão, gabarito, incidência, ano ou citação.
- Questões classificadas como **oficial** (banca, concurso, ano, número, gabarito conferível), **adaptada** ou **autoral** ("questão autoral — estilo FGV"). Autoral nunca é atribuída à FGV.
- Norma legal: citar o dispositivo. Legislação recente (EC 132/2023, LC 214/2025, LC 225/2026, Portaria RFB 647/2026) só com texto conferido; sem conferência, marcar `> Conferir:` no material.
- Padrões da banca são hipóteses até haver provas analisadas (`docs/banca-fgv.md`).
- Português do Brasil, direto. O material ensina antes de cobrar.

## Prioridade
Específicos valem 160 dos 220 pontos objetivos, mais 30 da discursiva: são a prioridade de estudo e a única pauta dos podcasts. Básicos mantêm o mínimo e evitam zero.

## Arquitetura
- Fontes em texto (**locais, fora do Git**): `conteudo/`, `questoes/`, `redacao/`, `dados/`, `notebooklm/`.
- O repositório é **público**: só entra conteúdo cifrado (`site/acervo.js`). Nunca fazer commit das fontes em texto, da senha ou do PDF do edital.
- `tools/build.ps1` cifra (PBKDF2-SHA256 + AES-256-CBC + HMAC); `tools/publicar.ps1` gera, faz commit e envia; `tools/restaurar.ps1` recupera as fontes a partir do acervo; `tools/servir.ps1` é o servidor local.
- Tudo em PowerShell 5.1 e JavaScript puro, sem dependências.
- A senha é digitada pelo usuário no terminal dele. Não pedir nem registrar a senha real no chat ou em arquivo.
- Depois de alterar fontes: `tools/publicar.ps1`.

## Formatos
- `conteudo/<disciplina>-<nn>-<slug>.md`: primeira linha `# Título`; seção final `## Síntese para revisão` com linhas `- **Termo**: definição` (viram flashcards).
- `questoes/*.json`: lista de `{id, disc, tema, tipo, enunciado, alts[5], correta (0-4), comentarios[5], aprendizado}`.
- Códigos de disciplina: `port ingl rlm cons admin adm dados cont trib legt adua`.

## Skills
`.claude/skills/`: `material`, `questoes-fgv`, `podcasts`, `redacao`, `analise-evolucao`.

## Referência
`_referencia_transpetro/` é o projeto anterior (Transpetro/Cesgranrio), mantido só para consulta, fora do Git. Suas regras não valem aqui.
