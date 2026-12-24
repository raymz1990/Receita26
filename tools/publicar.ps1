# Gera o acervo cifrado, faz commit e envia ao GitHub.
param([string]$Mensagem = 'Atualiza acervo de estudos')
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$git = (Get-Command git -ErrorAction SilentlyContinue).Source
if (-not $git) { $git = 'C:\Program Files\Git\cmd\git.exe' }
if (-not (Test-Path $git)) { throw 'Git não encontrado. Instale com: winget install --id Git.Git -e' }

& (Join-Path $PSScriptRoot 'build.ps1')
# versao nos enderecos: evita o navegador misturar arquivos antigos (cache) com novos
$pagina = Join-Path $raiz 'site\index.html'
$versao = Get-Date -Format 'yyyyMMddHHmmss'
$html = [IO.File]::ReadAllText($pagina, [Text.Encoding]::UTF8) -replace '(style\.css|app\.js|painel\.js|acervo\.js)(\?v=\d+)?"', ('$1?v=' + $versao + '"')
[IO.File]::WriteAllText($pagina, $html, (New-Object Text.UTF8Encoding($false)))
Set-Location $raiz
if (-not (Test-Path '.git')) { & $git init -b main; & $git remote add origin https://github.com/raymz1990/Receita26.git }
& $git add -A
# Trava: o repositório é público; nenhuma fonte em texto pode entrar.
$vazou = & $git diff --cached --name-only | Where-Object { $_ -match '^(conteudo|questoes|redacao|dados|notebooklm|provas|edital|_referencia_transpetro)/' }
if ($vazou) { & $git reset; throw "Publicação abortada: fontes em texto no commit: $($vazou -join ', ')" }
& $git commit -m $Mensagem
if ($LASTEXITCODE -ne 0) { throw 'O commit falhou (se for a primeira vez, configure user.name e user.email no Git).' }
& $git push -u origin main
if ($LASTEXITCODE -ne 0) { throw 'O envio ao GitHub falhou.' }
'Publicado.'
