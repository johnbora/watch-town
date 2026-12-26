#Requires -Version 7
<#
.SYNOPSIS
  Asks every layer that answers "where is this site?" about one name, from
  this computer outward, then checks the site's HTTPS certificate.

.EXAMPLE
  pwsh ./scripts/check-domain.ps1 watch.xhonibora.com
  pwsh ./scripts/check-domain.ps1 watch.xhonibora.com -Flush
#>
param(
  [string]$Name = 'watch.xhonibora.com',
  # Empty this computer's DNS cache first (same as ipconfig /flushdns).
  [switch]$Flush
)

$zone = ($Name.Split('.') | Select-Object -Last 2) -join '.'
function Section([string]$Text) { Write-Host "`n== $Text" -ForegroundColor Cyan }
function Doh([string]$Query, [string]$Type) {
  # DNS over HTTPS: a public resolver's answer, past your router and ISP.
  curl.exe -s -H 'accept: application/dns-json' "https://cloudflare-dns.com/dns-query?name=$Query&type=$Type" | ConvertFrom-Json
}

if ($Flush) {
  ipconfig /flushdns | Out-Null
  Write-Host 'Emptied this computer''s DNS cache.'
}

Section "1. This computer's DNS cache"
$cached = Get-DnsClientCache -Entry $Name -ErrorAction SilentlyContinue
if ($cached) {
  # Status other than Success (for example NotExist / NoRecords) is a cached "no such name".
  $cached | Format-Table Entry, Type, Status, TimeToLive -AutoSize | Out-Host
} else {
  Write-Host 'Nothing cached for this name.'
}

Section '2. Your own resolver (the router or ISP this computer is set to use)'
$server = Get-DnsClientServerAddress -AddressFamily IPv4 |
  Where-Object { $_.ServerAddresses } | Select-Object -First 1 -ExpandProperty ServerAddresses | Select-Object -First 1
try {
  # Naming a server sends the question there, past this computer's cache.
  Resolve-DnsName $Name -Server $server -ErrorAction Stop |
    Format-Table Name, Type, TTL, NameHost, IPAddress -AutoSize | Out-Host
} catch {
  Write-Host "$server says: $($_.Exception.Message)" -ForegroundColor Yellow
}

Section '3. A public resolver (Cloudflare, over HTTPS)'
$a = Doh $Name 'A'
# Status 0 is NOERROR (found), 3 is NXDOMAIN (no such name).
Write-Host ("Status {0} ({1})" -f $a.Status, $(if ($a.Status -eq 0) { 'found' } elseif ($a.Status -eq 3) { 'no such name' } else { 'other' }))
$types = @{ 1 = 'A'; 5 = 'CNAME'; 6 = 'SOA'; 28 = 'AAAA' }
if ($a.Answer) {
  $a.Answer | Select-Object name, @{ n = 'type'; e = { $types[[int]$_.type] } }, TTL, data |
    Format-Table -AutoSize | Out-Host
}

Section "4. How long a 'no such name' answer can be kept, for anything in $zone"
$soa = Doh $zone 'SOA'
if ($soa.Answer) {
  # SOA data: primary server, admin mailbox, serial, refresh, retry, expire, minimum.
  # Resolvers keep a "no such name" answer for the smaller of the SOA record's
  # TTL and its last field (RFC 2308).
  $minimum = [int](($soa.Answer[0].data -split '\s+')[-1])
  Write-Host "Up to $minimum s ($([math]::Round($minimum / 60)) minutes) in a resolver. Windows itself keeps one for up to 15 minutes."
}

Section '5. HTTPS: who answers, and the certificate it shows'
curl.exe -sI "https://$Name/" | Select-String -Pattern '^(HTTP/|server:|strict-transport-security:)' | Out-Host
try {
  $tcp = [System.Net.Sockets.TcpClient]::new($Name, 443)
  $ssl = [System.Net.Security.SslStream]::new($tcp.GetStream())
  # Throws if the certificate does not match the name or is not trusted.
  $ssl.AuthenticateAsClient($Name)
  $cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($ssl.RemoteCertificate)
  Write-Host "Certificate for $($cert.Subject), issued by $($cert.Issuer), valid until $($cert.NotAfter)"
  $ssl.Dispose(); $tcp.Dispose()
} catch {
  Write-Host "TLS failed: $($_.Exception.Message)" -ForegroundColor Yellow
}

Section 'If step 3 finds the name but this computer does not'
Write-Host '  pwsh ./scripts/check-domain.ps1 -Flush     empties this computer''s cache'
Write-Host '  chrome://net-internals/#dns                 Clear host cache (Chrome keeps its own)'
Write-Host '  wait for the minutes in step 4              if step 2 (your router or ISP) still says no'
