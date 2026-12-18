// "Echoes of Us.exe" — a tiny launcher so the game has its own icon in File Explorer.
// It just runs scripts\launcher.bat (first-time setup, build, play) from its own folder.
// Rebuild with:  scripts\launcher\build.cmd
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("Echoes of Us")]
[assembly: System.Reflection.AssemblyProduct("Echoes of Us")]
[assembly: System.Reflection.AssemblyDescription("A journey through our universe")]

static class EchoesLauncher
{
    [STAThread]
    static void Main()
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        string bat = Path.Combine(dir, "scripts", "launcher.bat");
        if (!File.Exists(bat))
        {
            MessageBox.Show("Could not find scripts\\launcher.bat next to this program.\n\nKeep \"Echoes of Us.exe\" inside the game folder.",
                "Echoes of Us", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        var psi = new ProcessStartInfo("cmd.exe", "/c \"\"" + bat + "\"\"")
        {
            WorkingDirectory = dir,
            UseShellExecute = true,   // gives the setup / server its own little window
        };
        Process.Start(psi);
    }
}
