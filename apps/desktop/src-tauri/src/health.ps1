$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$partition = Get-Partition -DriveLetter $env:VOID_DRIVE
$disk = @(Get-Disk -Number $partition.DiskNumber)
if ($disk.Count -ne 1) { exit 1 }
$disk = $disk[0]
$counters = $null
try { $counters = Get-StorageReliabilityCounter -Disk $disk } catch {}
[pscustomobject]@{
    model = $disk.FriendlyName
    bus = [string]$disk.BusType
    status = [string]$disk.HealthStatus
    temperature = $counters.Temperature
    wear = $counters.Wear
    hours = $counters.PowerOnHours
    readErrors = $counters.ReadErrorsUncorrected
    writeErrors = $counters.WriteErrorsUncorrected
} | ConvertTo-Json -Compress
