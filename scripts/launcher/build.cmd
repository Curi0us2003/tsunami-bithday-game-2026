@echo off
rem Builds "Echoes of Us.exe" (with the game's icon) using the C# compiler built into Windows.
cd /d "%~dp0..\.."
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ ^
  /win32icon:public\favicon.ico /reference:System.Windows.Forms.dll ^
  /out:"Echoes of Us.exe" scripts\launcher\EchoesLauncher.cs
