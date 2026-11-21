using System;
using System.IO;
using System.Text;

namespace HomeBuilderStandalone
{
    public static class AppLogger
    {
        private static readonly object SyncLock = new();
        private static string? _logsDir;
        private static bool _initialized;

        public static void Initialize()
        {
            lock (SyncLock)
            {
                if (_initialized) return;
                _logsDir = ResolveLogsDirectory();
                _initialized = true;
                CleanupOldLogs(7);
            }

            Info("HOST", $"=== Uruchomienie 3DHomeBuildAndView | .NET {Environment.Version} | OS: {Environment.OSVersion} ===");
            Info("HOST", $"Katalog logów: {GetLogsDirectory()}");
        }

        public static string GetLogsDirectory()
        {
            lock (SyncLock)
            {
                if (string.IsNullOrEmpty(_logsDir))
                {
                    _logsDir = ResolveLogsDirectory();
                }
                return _logsDir;
            }
        }

        public static string GetCurrentLogFilePath()
        {
            return Path.Combine(GetLogsDirectory(), $"app_{DateTime.Now:yyyy-MM-dd}.log");
        }

        public static void Info(string source, string message) => Write("INFO", source, message);
        public static void Warn(string source, string message) => Write("WARN", source, message);
        public static void Debug(string source, string message) => Write("DEBUG", source, message);

        public static void Error(string source, string message, Exception? ex = null)
        {
            if (ex != null)
            {
                Write("ERROR", source, $"{message} | {ex.GetType().Name}: {ex.Message}\n{ex.StackTrace}");
            }
            else
            {
                Write("ERROR", source, message);
            }
        }

        public static void Write(string level, string source, string message)
        {
            try
            {
                string timestamp = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff");
                string lvl = string.IsNullOrWhiteSpace(level) ? "INFO" : level.Trim().ToUpperInvariant();
                string src = string.IsNullOrWhiteSpace(source) ? "APP" : source.Trim().ToUpperInvariant();
                string line = $"[{timestamp}] [{lvl}] [{src}] {message}{Environment.NewLine}";

                lock (SyncLock)
                {
                    string filePath = GetCurrentLogFilePath();
                    File.AppendAllText(filePath, line, Encoding.UTF8);
                }
            }
            catch
            {
                // Logger nigdy nie może wywrócić aplikacji
            }
        }

        private static string ResolveLogsDirectory()
        {
            // Preferujemy folder logs\ obok pliku wykonywalnego, aby użytkownik miał go od razu pod ręką
            string localLogs = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "logs");
            if (TryEnsureWritableDirectory(localLogs))
            {
                return localLogs;
            }

            // Fallback do %LocalAppData%\3DHomeBuildAndView\logs
            string appDataLogs = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "3DHomeBuildAndView",
                "logs");
            TryEnsureWritableDirectory(appDataLogs);
            return appDataLogs;
        }

        private static bool TryEnsureWritableDirectory(string path)
        {
            try
            {
                Directory.CreateDirectory(path);
                string probe = Path.Combine(path, ".write_test");
                File.WriteAllText(probe, "ok");
                File.Delete(probe);
                return true;
            }
            catch
            {
                return false;
            }
        }

        private static void CleanupOldLogs(int retentionDays)
        {
            try
            {
                if (string.IsNullOrEmpty(_logsDir) || !Directory.Exists(_logsDir)) return;
                DateTime cutoff = DateTime.Now.AddDays(-retentionDays);
                foreach (string file in Directory.GetFiles(_logsDir, "app_*.log"))
                {
                    if (File.GetLastWriteTime(file) < cutoff)
                    {
                        File.Delete(file);
                    }
                }
            }
            catch
            {
                // Ignoruj błędy sprzątania starych logów
            }
        }
    }
}
