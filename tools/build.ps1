# Cifra as fontes locais em site/acervo.js. A senha é pedida no terminal (ou vem de $env:RFB_SENHA).
param([string]$Saida)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
if (-not $Saida) { $Saida = Join-Path $raiz 'site\acervo.js' }
$utf8 = New-Object Text.UTF8Encoding($false)

$senha = $env:RFB_SENHA
if (-not $senha) {
  $s1 = Read-Host 'Senha de acesso ao site' -AsSecureString
  $s2 = Read-Host 'Repita a senha' -AsSecureString
  $abrir = { param($s) [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
  $senha = & $abrir $s1
  if ($senha -cne (& $abrir $s2)) { throw 'As senhas não conferem.' }
}
# O acervo fica público: senha curta pode ser descoberta por tentativa.
if ($senha.Length -lt 12) { throw 'Use uma senha de pelo menos 12 caracteres (uma frase serve).' }

# as fontes sao lidas depois da senha, para publicar o que esta no disco neste momento
$arquivos = [ordered]@{}
foreach ($pasta in 'conteudo', 'questoes', 'redacao', 'dados') {
  $dir = Join-Path $raiz $pasta
  if (-not (Test-Path $dir)) { throw "Pasta de fontes ausente: $pasta (use tools\restaurar.ps1)" }
  Get-ChildItem $dir -Recurse -File | Sort-Object FullName | ForEach-Object {
    $rel = $_.FullName.Substring($raiz.Length + 1).Replace('\', '/')
    $texto = [IO.File]::ReadAllText($_.FullName, $utf8)
    if ($_.Extension -eq '.json') { try { $null = $texto | ConvertFrom-Json } catch { throw "JSON inválido em $rel : $_" } }
    $arquivos[$rel] = $texto
  }
}

$json = @{ gerado = (Get-Date -Format 'yyyy-MM-dd HH:mm'); arquivos = $arquivos } | ConvertTo-Json -Depth 5 -Compress
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$salt = New-Object byte[] 16; $rng.GetBytes($salt)
$iv = New-Object byte[] 16; $rng.GetBytes($iv)
$iter = 600000
$kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($utf8.GetBytes($senha), $salt, $iter, [Security.Cryptography.HashAlgorithmName]::SHA256)
$chave = $kdf.GetBytes(64)

$aes = [Security.Cryptography.Aes]::Create()
$aes.Key = [byte[]]$chave[0..31]; $aes.IV = $iv
$claro = $utf8.GetBytes($json)
$cifrado = $aes.CreateEncryptor().TransformFinalBlock($claro, 0, $claro.Length)
$hmac = New-Object Security.Cryptography.HMACSHA256(, [byte[]]$chave[32..63])
$mac = $hmac.ComputeHash([byte[]]($iv + $cifrado))

$b64 = { param($b) [Convert]::ToBase64String($b) }
$out = "window.ACERVO={v:1,iter:$iter,salt:`"$(& $b64 $salt)`",iv:`"$(& $b64 $iv)`",mac:`"$(& $b64 $mac)`",dados:`"$(& $b64 $cifrado)`"};`n"
[IO.File]::WriteAllText($Saida, $out, $utf8)
"Acervo gerado: $($arquivos.Count) arquivos -> $Saida"
