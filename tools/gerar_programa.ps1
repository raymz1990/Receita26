# Lê docs/conteudo-programatico.md (parte do Analista) e gera dados/programa.json: disciplinas e árvore de itens.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object Text.UTF8Encoding($false)
$texto = [IO.File]::ReadAllText("$raiz\docs\conteudo-programatico.md", $utf8)
$codigos = @('port','ingl','rlm','cons','admin','adm','dados','cont','trib','legt','adua')
$blocos = @([regex]::Split($texto, '(?m)^### .+$') | Select-Object -Skip 1)
if ($blocos.Count -ne 11) { throw "Esperadas 11 disciplinas, achadas $($blocos.Count)" }

$saida = [ordered]@{}
for ($d = 0; $d -lt 11; $d++) {
  $t = ($blocos[$d] -replace '(?m)^## .+$', '' -replace '\s+', ' ').Trim()
  # conserta números partidos pela quebra de linha do PDF ("1. 2.1." e "4 .2.")
  $t = $t -replace '(\d) \.(?=\d)', '$1.' -replace '(?<=\b\d{1,2}\.) (?=\d{1,2}\.)', ''
  $t = $t -replace '(?<=[\p{L})])\.(?=\d{1,2}\.)', '. '
  # palavras coladas ou partidas pela extração do PDF
  foreach ($par in @('pro gramação=programação', 'Pa péis=Papéis', 'Noç ões=Noções', 'Sol idariedade=Solidariedade', 'Orient ação=Orientação', 'C ooperação=Cooperação', 'servidão a dministrativa=servidão administrativa', 'Servidão a dministrativa=Servidão administrativa', 'decisõe s=decisões', 'oraçãoe=oração e', 'pronomesátonos=pronomes átonos', 'sentidodecorrentes=sentido decorrentes', 'Preservaçãoe=Preservação e', 'dascondições=das condições', 'deBayes=de Bayes', 'contidae=contida e', 'Emenda,reforma=Emenda, reforma', 'Daorganização=Da organização', 'edas=e das', 'dopoder=do poder', 'Regimejurídico=Regime jurídico', 'DisposiçõesPreliminares=Disposições Preliminares', 'deuso=de uso', 'Abordagemburocrática=Abordagem burocrática', 'Organizacionale=Organizacional e', 'emequipe=em equipe', 'Administraçãoe=Administração e', 'PublicMan=Public Man', 'etransformação=e transformação', 'políticaspúblicas=políticas públicas', 'Funçãoalocativa=Função alocativa', 'dedados=de dados', 'Plataformasde=Plataformas de', 'delinguagem=de linguagem', 'dainformação=da informação', 'HTTPS,VPN=HTTPS, VPN', 'dadosusados=dados usados', 'conceitos,estrutura=conceitos, estrutura', 'constitucionaistributários=constitucionais tributários', 'competênciados=competência dos', 'Domicíliotributário=Domicílio tributário', 'Substituiçãotributária=Substituição tributária', 'Certidõesnegativas=Certidões negativas', 'Aspectosteóricos=Aspectos teóricos', 'Social:modelos=Social: modelos', 'Nacionalde=Nacional de', 'decarência=de carência', 'Dependentes:conceito=Dependentes: conceito', 'Parcelasintegrantes=Parcelas integrantes', 'decontribuições=de contribuições', 'Basede=Base de', 'regrasconstitucionais=regras constitucionais', 'Inscriçãoe=Inscrição e', 'AdministraçãoAduaneira=Administração Aduaneira', 'Aduaneirode=Aduaneiro de', 'deMercadoria=de Mercadoria', 'deEntreposto=de Entreposto', 'TributosIncidentes=Tributos Incidentes', 'ePagamento=e Pagamento', 'Isençõese=Isenções e', 'ImpostoSeletivo=Imposto Seletivo', 'Bense=Bens e', 'sobreBens=sobre Bens', 'FatoGerador=Fato Gerador', 'eFato=e Fato', 'Regimesde=Regimes de', 'Tributaçãodas=Tributação das', 'eAplicação=e Aplicação', 'Relacionadasaos=Relacionadas aos', 'Lei nº9=Lei nº 9', 'Administrativa(Lei=Administrativa (Lei', '14. ética=14. Ética', 'governançada=governança da', 'protegidospor=protegidos por', 'compartilhadae=compartilhada e', 'perda de dadose=perda de dados e')) {
    $de, $para = $par.Split('='); $t = $t.Replace($de, $para)
  }
  $achados = [regex]::Matches($t, '(?<![\d/.,])(\d{1,2}(?:\.\d{1,2})*)\.\s*(?=[\p{Lu}(])')
  $itens = @(); $atual = @()
  foreach ($m in $achados) {
    $n = @($m.Groups[1].Value.Split('.') | ForEach-Object { [int]$_ })
    # só aceita o número que continua a sequência (filtra números de lei e de portaria)
    $ok = $false
    if ($atual.Count -eq 0) { $ok = ($n.Count -eq 1 -and $n[0] -eq 1) }
    elseif ($n.Count -eq $atual.Count + 1) { $ok = (($n[0..($atual.Count - 1)] -join '.') -eq ($atual -join '.')) -and $n[-1] -le 2 }
    elseif ($n.Count -le $atual.Count) {
      $k = $n.Count - 1
      $prefixo = if ($k) { ($n[0..($k - 1)] -join '.') -eq ($atual[0..($k - 1)] -join '.') } else { $true }
      $ok = $prefixo -and ($n[$k] - $atual[$k]) -ge 1 -and ($n[$k] - $atual[$k]) -le 2
    }
    if ($ok) { $atual = $n; $itens += [pscustomobject]@{ num = $n -join '.'; ini = $m.Index; corpo = $m.Index + $m.Length } }
  }
  $lista = @()
  for ($i = 0; $i -lt $itens.Count; $i++) {
    $fim = if ($i + 1 -lt $itens.Count) { $itens[$i + 1].ini } else { $t.Length }
    $titulo = $t.Substring($itens[$i].corpo, $fim - $itens[$i].corpo).Trim().TrimEnd('.').TrimEnd(':')
    $lista += [ordered]@{ num = $itens[$i].num; titulo = $titulo }
  }
  if (-not $lista.Count) { $lista = @([ordered]@{ num = '1'; titulo = $t.TrimEnd('.') }) }
  $saida[$codigos[$d]] = $lista
  "$($codigos[$d]): $($lista.Count) itens"
}
New-Item -ItemType Directory -Force "$raiz\dados" | Out-Null
[IO.File]::WriteAllText("$raiz\dados\programa.json", ($saida | ConvertTo-Json -Depth 5 -Compress), $utf8)
