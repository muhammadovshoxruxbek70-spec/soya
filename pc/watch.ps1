# Faqat ochiq oynaning nomini o'qiydi (kompyuterdan tashqariga yuborilmaydi)
param([int]$ParentId)
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class W {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
}
"@
while (Get-Process -Id $ParentId -ErrorAction SilentlyContinue) {
  $h = [W]::GetForegroundWindow(); $s = New-Object Text.StringBuilder 512
  [void][W]::GetWindowText($h, $s, 512); $procId = 0; [void][W]::GetWindowThreadProcessId($h, [ref]$procId)
  $n = (Get-Process -Id $procId -ErrorAction SilentlyContinue).ProcessName
  [Console]::Out.WriteLine("$n`t$($s.ToString())"); [Console]::Out.Flush()
  Start-Sleep -Seconds 4
}
