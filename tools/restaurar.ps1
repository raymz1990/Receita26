# Recupera conteudo/, questoes/, redacao/ e dados/ a partir de site/acervo.js (cópia de segurança cifrada).
param([switch]$Sobrescrever)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object Text.UTF8Encoding($false)
$js = [IO.File]::ReadAllText((Join-Path $raiz 'site\acervo.js'), $utf8)
function Get-Campo($n) { [regex]::Match($js, $n + ':"([^"]+)"').Groups[1].Value }
$iter = [int][regex]::Match($js, 'iter:(\d+)').Groups[1].Value
$salt = [Convert]::FromBase64String((Get-Campo 'salt'))
$iv = [Convert]::FromBase64String((Get-Campo 'iv'))
$dados = [Convert]::FromBase64String((Get-Campo 'dados'))

$senha = $env:RFB_SENHA
if (-not $senha) { $s = Read-Host 'Senha' -AsSecureString; $senha = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
$kdf = New-Object Security.Cryptography.Rfc2898DeriveBytes($utf8.GetBytes($senha), $salt, $iter, [Security.Cryptography.HashAlgorithmName]::SHA256)
$chave = $kdf.GetBytes(64)
$hmac = New-Object Security.Cryptography.HMACSHA256(, [byte[]]$chave[32..63])
if ([Convert]::ToBase64String($hmac.ComputeHash([byte[]]($iv + $dados))) -cne (Get-Campo 'mac')) { throw 'Senha incorreta ou acervo alterado.' }
$aes = [Security.Cryptography.Aes]::Create(); $aes.Key = [byte[]]$chave[0..31]; $aes.IV = $iv
$obj = $utf8.GetString($aes.CreateDecryptor().TransformFinalBlock($dados, 0, $dados.Length)) | ConvertFrom-Json

foreach ($p in $obj.arquivos.PSObject.Properties) {
  if ($p.Name -notmatch '^(conteudo|questoes|redacao|dados)/[\w\-/]+\.(md|json)$') { throw "Caminho inesperado: $($p.Name)" }
  $destino = Join-Path $raiz $p.Name
  if ((Test-Path $destino) -and -not $Sobrescrever) { "mantido (já existe): $($p.Name)"; continue }
  New-Item -ItemType Directory -Force (Split-Path $destino) | Out-Null
  [IO.File]::WriteAllText($destino, $p.Value, $utf8)
  "restaurado: $($p.Name)"
}
