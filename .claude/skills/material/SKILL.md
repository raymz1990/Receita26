---
name: material
description: Produz teoria para o concurso ATRFB 2026, delimitada pelo edital, em formato que alimenta o site, os flashcards e o NotebookLM. Use ao criar ou revisar conteúdo.
---
1. Ler o item em `docs/conteudo-programatico.md`; não extrapolar.
2. Arquivo `conteudo/<disc>-<nn>-<slug>.md`, título em `#`, texto autossuficiente (também é fonte de podcast): conceito, base legal, exemplos, comparações, pontos de atenção e `## Síntese para revisão` com linhas `- **Termo**: definição`.
3. Citar o dispositivo. O que não foi conferido no texto vigente recebe `> Conferir:`.
4. Específicos primeiro. Depois rodar `tools/publicar.ps1` (usuário).
