# Servidor local de arquivos estáticos (só localhost).
param([int]$Porta = 8765)
$base = Join-Path (Split-Path -Parent $PSScriptRoot) 'site'
$tipos = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8' }
$h = New-Object Net.HttpListener
$h.Prefixes.Add("http://localhost:$Porta/")
$h.Start()
"Servindo em http://localhost:$Porta/"
while ($h.IsListening) {
  $c = $h.GetContext()
  $nome = $c.Request.Url.AbsolutePath.TrimStart('/'); if (-not $nome) { $nome = 'index.html' }
  $arq = Join-Path $base $nome
  if ($nome -match '^[\w\-.]+$' -and (Test-Path $arq -PathType Leaf)) {
    $b = [IO.File]::ReadAllBytes($arq)
    $c.Response.ContentType = $tipos[[IO.Path]::GetExtension($arq)]
    $c.Response.Headers.Add('Cache-Control', 'no-store')
    $c.Response.OutputStream.Write($b, 0, $b.Length)
  } else { $c.Response.StatusCode = 404 }
  $c.Response.Close()
}
