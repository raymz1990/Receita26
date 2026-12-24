# Caderno ATRFB 2026

Ambiente de estudos para Analista-Tributário da Receita Federal (FGV). Projeto independente, sem vínculo com a Receita ou a FGV.

O site é estático e o conteúdo vai **cifrado**: sem a senha, o repositório e a página não mostram o material.

## Publicar

```powershell
winget install --id Git.Git -e
```

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\publicar.ps1
```

No GitHub, uma vez: **Settings → Pages → Source: GitHub Actions**.

## Ver localmente

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\servir.ps1
```

## Cuidados
- A senha não é recuperável. Perdida, gere o acervo de novo com outra (as fontes continuam na sua máquina).
- As fontes em texto não vão ao GitHub. A cópia de segurança delas é o próprio `site/acervo.js`: `tools/restaurar.ps1`.
- Como a página é pública, alguém pode tentar adivinhar a senha sem limite de tentativas: use uma frase longa.
- O progresso fica no navegador; exporte em **Desempenho**.
