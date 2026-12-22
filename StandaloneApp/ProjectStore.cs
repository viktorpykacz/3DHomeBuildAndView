using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace HomeBuilderStandalone
{
    /// <summary>
    /// Pliki projektu: bezpieczny zapis, kopie poprzednich wersji i autozapis.
    /// Każde uruchomienie ma własny folder autozapisu z otwartym plikiem blokady. Folder bez żywej
    /// blokady został po awarii i nadaje się do odzyskania.
    /// </summary>
    public sealed class ProjectStore : IDisposable
    {
        public const int BackupsPerProject = 10;
        public const int RecentCount = 10;
        private const string ProjectFile = "projekt.json";
        private const string InfoFile = "info.json";
        private const string LockFile = "blokada";
        private const string SourceFile = "zrodlo.txt";
        private const string ImageExtension = ".obraz";
        private const string TimeFormat = "yyyy-MM-dd_HH-mm-ss";

        public sealed record BackupInfo(string Id, string Name, string SourcePath, DateTime Time, double SizeMb);
        public sealed record AutosaveInfo(string Id, string Name, DateTime Time);

        public sealed record RecentInfo(string Path, DateTime Time);

        private readonly string _recentFile;
        private readonly string _autosaveRoot;
        private string _sessionDir = "";
        private FileStream? _lock;
        private string? _recoveredId; // odzyskany autozapis: znika dopiero, gdy powstanie nowy

        public string BackupsRoot { get; }

        /// <summary>Folder danych programu. Zmienna HOMEBUILD_DATA_DIR pozwala testować na osobnych danych.</summary>
        public static string DataDirectory =>
            Environment.GetEnvironmentVariable("HOMEBUILD_DATA_DIR") is { Length: > 0 } custom
                ? custom
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "3DHomeBuildAndView");

        public ProjectStore(string dataDirectory)
        {
            _autosaveRoot = Path.Combine(dataDirectory, "autozapis");
            BackupsRoot = Path.Combine(dataDirectory, "kopie");
            _recentFile = Path.Combine(dataDirectory, "ostatnie.json");
            StartSession();
        }

        // ------------------------------------------------------------------ zapis i kopie

        /// <summary>Zapisuje projekt, odkładając poprzednią wersję pliku. Zwraca ostrzeżenie, gdy kopia się nie udała.</summary>
        public string? Save(string path, string content)
        {
            string? warning = null;
            try
            {
                Backup(path);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                AppLogger.Error("HOST", $"Nie udało się odłożyć kopii pliku {path}", ex);
                warning = "Projekt jest zapisany, ale nie udało się odłożyć kopii poprzedniej wersji.";
            }
            WriteAtomically(path, content);
            return warning;
        }

        /// <summary>Pełny plik tymczasowy, a potem podmiana: przerwany zapis nie niszczy poprzedniego pliku.</summary>
        public static void WriteAtomically(string path, string content)
        {
            string temporary = path + ".tmp";
            try
            {
                using (var stream = new FileStream(temporary, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    using (var writer = new StreamWriter(stream, new UTF8Encoding(false), 65536, leaveOpen: true)) writer.Write(content);
                    stream.Flush(flushToDisk: true);
                }
                File.Move(temporary, path, overwrite: true);
            }
            catch
            {
                try { File.Delete(temporary); } catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
                throw;
            }
        }

        private void Backup(string path)
        {
            if (!File.Exists(path)) return;
            string name = Path.GetFileNameWithoutExtension(path);
            string fullPath = Path.GetFullPath(path);
            // Projekty o tej samej nazwie z różnych folderów nie mieszają kopii
            string hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(fullPath.ToLowerInvariant())))[..8];
            string dir = Path.Combine(BackupsRoot, $"{name}_{hash}");
            Directory.CreateDirectory(dir);
            File.WriteAllText(Path.Combine(dir, SourceFile), fullPath);

            string target = Path.Combine(dir, $"{File.GetLastWriteTime(path).ToString(TimeFormat)}.json");
            File.Copy(path, target, overwrite: true);
            foreach (string old in Directory.GetFiles(dir, "*.json").OrderByDescending(f => f, StringComparer.Ordinal).Skip(BackupsPerProject))
                File.Delete(old);
        }

        public List<BackupInfo> ListBackups()
        {
            var result = new List<BackupInfo>();
            if (!Directory.Exists(BackupsRoot)) return result;
            foreach (string dir in Directory.GetDirectories(BackupsRoot))
            {
                string sourceFile = Path.Combine(dir, SourceFile);
                string source = File.Exists(sourceFile) ? File.ReadAllText(sourceFile) : "";
                string name = source.Length > 0 ? Path.GetFileNameWithoutExtension(source) : Path.GetFileName(dir);
                foreach (string file in Directory.GetFiles(dir, "*.json"))
                {
                    if (!DateTime.TryParseExact(Path.GetFileNameWithoutExtension(file), TimeFormat, null, System.Globalization.DateTimeStyles.None, out DateTime time)) continue;
                    result.Add(new BackupInfo(Path.GetRelativePath(BackupsRoot, file), name, source, time, new FileInfo(file).Length / 1048576.0));
                }
            }
            return result.OrderByDescending(b => b.Time).ToList();
        }

        public (BackupInfo Info, string Json)? ReadBackup(string id)
        {
            // Tylko pozycja z listy, nigdy dowolna ścieżka z komunikatu
            BackupInfo? info = ListBackups().FirstOrDefault(b => b.Id == id);
            return info == null ? null : (info, File.ReadAllText(Path.Combine(BackupsRoot, info.Id)));
        }

        // ------------------------------------------------------------------ ostatnio używane

        /// <summary>Ostatnio otwierane i zapisywane projekty, od najnowszego. Gdy listy jeszcze nie ma, powstaje z plików, które mają kopie.</summary>
        public List<RecentInfo> ListRecent()
        {
            try
            {
                if (File.Exists(_recentFile))
                    return (JsonSerializer.Deserialize<List<RecentInfo>>(File.ReadAllText(_recentFile)) ?? new()).Where(r => !string.IsNullOrEmpty(r?.Path)).ToList();
            }
            catch (JsonException ex)
            {
                AppLogger.Error("HOST", "Uszkodzona lista ostatnio używanych projektów, powstanie nowa", ex);
            }
            return ListBackups().Select(b => b.SourcePath).Where(p => p.Length > 0 && File.Exists(p)).Distinct(StringComparer.OrdinalIgnoreCase)
                .Select(p => new RecentInfo(p, File.GetLastWriteTime(p))).OrderByDescending(r => r.Time).Take(RecentCount).ToList();
        }

        public void AddRecent(string path)
        {
            var items = ListRecent().Where(r => !string.Equals(r.Path, path, StringComparison.OrdinalIgnoreCase)).Prepend(new RecentInfo(path, DateTime.Now));
            WriteAtomically(_recentFile, JsonSerializer.Serialize(items.Take(RecentCount)));
        }

        // ------------------------------------------------------------------ autozapis

        private void StartSession()
        {
            _sessionDir = Path.Combine(_autosaveRoot, $"{DateTime.Now.ToString(TimeFormat)}_{Guid.NewGuid().ToString("N")[..6]}");
            Directory.CreateDirectory(_sessionDir);
            _lock = new FileStream(Path.Combine(_sessionDir, LockFile), FileMode.Create, FileAccess.ReadWrite, FileShare.None, 1, FileOptions.DeleteOnClose);
        }

        /// <summary>Po awarii strony: dotychczasowy autozapis zostaje do odzyskania, a program zaczyna nowy.</summary>
        public void RestartSession()
        {
            Dispose();
            StartSession();
        }

        /// <summary>Obrazy podkładów są w osobnych plikach i przychodzą tylko raz, więc zapis trwa chwilę.</summary>
        public void Autosave(string name, string json, IEnumerable<(string Id, string Data)> newImages)
        {
            foreach (var (id, data) in newImages) WriteAtomically(ImagePath(_sessionDir, id), data);
            WriteAtomically(Path.Combine(_sessionDir, InfoFile), JsonSerializer.Serialize(new { name }));
            WriteAtomically(Path.Combine(_sessionDir, ProjectFile), json);
            DeleteRecovered();
        }

        /// <summary>Projekt jest zapisany albo świadomie porzucony.</summary>
        public void ClearAutosave()
        {
            foreach (string file in Directory.GetFiles(_sessionDir).Where(f => Path.GetFileName(f) != LockFile)) File.Delete(file);
            DeleteRecovered();
        }

        /// <summary>Autozapisy po awariach, od najnowszego. Puste foldery usuwa po drodze.</summary>
        public List<AutosaveInfo> ListRecoverable()
        {
            var result = new List<AutosaveInfo>();
            foreach (string dir in Directory.GetDirectories(_autosaveRoot))
            {
                if (dir == _sessionDir || IsInUse(dir)) continue;
                string project = Path.Combine(dir, ProjectFile);
                if (!File.Exists(project))
                {
                    Directory.Delete(dir, recursive: true);
                    continue;
                }
                result.Add(new AutosaveInfo(Path.GetFileName(dir), ReadName(dir), File.GetLastWriteTime(project)));
            }
            return result.OrderByDescending(a => a.Time).ToList();
        }

        public (AutosaveInfo Info, string Json, Dictionary<string, string> Images)? ReadRecoverable(string id)
        {
            AutosaveInfo? info = ListRecoverable().FirstOrDefault(a => a.Id == id);
            if (info == null) return null;
            string dir = Path.Combine(_autosaveRoot, info.Id);
            string json = File.ReadAllText(Path.Combine(dir, ProjectFile));
            var images = Directory.GetFiles(dir, "*" + ImageExtension)
                .ToDictionary(f => Path.GetFileNameWithoutExtension(f), f => File.ReadAllText(f));
            _recoveredId = info.Id;
            return (info, json, images);
        }

        public void DiscardRecoverable(string id)
        {
            AutosaveInfo? info = ListRecoverable().FirstOrDefault(a => a.Id == id);
            if (info != null) Directory.Delete(Path.Combine(_autosaveRoot, info.Id), recursive: true);
        }

        private void DeleteRecovered()
        {
            if (_recoveredId == null) return;
            string id = _recoveredId;
            _recoveredId = null;
            DiscardRecoverable(id);
        }

        private static string ReadName(string dir)
        {
            try
            {
                using JsonDocument info = JsonDocument.Parse(File.ReadAllText(Path.Combine(dir, InfoFile)));
                return info.RootElement.GetProperty("name").GetString() ?? "";
            }
            catch (Exception ex) when (ex is IOException or JsonException or KeyNotFoundException)
            {
                return "";
            }
        }

        private static string ImagePath(string dir, string id)
        {
            if (id.Length == 0 || !id.All(c => char.IsAsciiLetterOrDigit(c) || c == '_')) throw new ArgumentException("Nieprawidłowy identyfikator obrazu.");
            return Path.Combine(dir, id + ImageExtension);
        }

        private static bool IsInUse(string dir)
        {
            string lockPath = Path.Combine(dir, LockFile);
            if (!File.Exists(lockPath)) return false;
            try
            {
                using var stream = new FileStream(lockPath, FileMode.Open, FileAccess.ReadWrite, FileShare.None);
                return false;
            }
            catch (IOException)
            {
                return true;
            }
        }

        /// <summary>Zwalnia blokadę. Pliki autozapisu zostają, jeśli nikt ich wcześniej nie skasował.</summary>
        public void Dispose()
        {
            _lock?.Dispose();
            _lock = null;
        }
    }
}
