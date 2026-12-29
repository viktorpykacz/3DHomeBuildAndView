using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.ComponentModel;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;

namespace HomeBuilderStandalone
{
    public partial class MainWindow : Window
    {
        private const string CadCacheHost = "cadcache.app";
        private readonly string _cadCacheDir = Path.Combine(ProjectStore.DataDirectory, "cache");
        private ProjectStore? _store;      // null, gdy folder danych jest niedostępny; program działa wtedy bez autozapisu

        private bool _hasUnsavedChanges;   // stan zgłaszany przez JS (PROJECT_STATE)
        private bool _isCloseConfirmed;
        private bool _isWaitingForPrompt;  // JS nie potwierdził jeszcze pytania o zapis

        public MainWindow()
        {
            InitializeComponent();
            Loaded += OnMainWindowLoaded;
            Closing += OnMainWindowClosing;
            Closed += OnMainWindowClosed;
            try
            {
                _store = new ProjectStore(ProjectStore.DataDirectory);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                AppLogger.Error("HOST", "Autozapis i kopie są niedostępne", ex);
            }
        }

        private const int DwmUseImmersiveDarkMode = 20;

        [System.Runtime.InteropServices.DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

        /// <summary>Pasek tytułu w motywie interfejsu; starszy Windows bez tej opcji zostawia go bez zmian.</summary>
        private void SetTitleBarTheme(bool isDark)
        {
            int value = isDark ? 1 : 0;
            DwmSetWindowAttribute(new System.Windows.Interop.WindowInteropHelper(this).Handle, DwmUseImmersiveDarkMode, ref value, sizeof(int));
        }

        /// <summary>Po zwykłym zamknięciu autozapis jest zbędny. Po wymuszonym, gdy strona nie odpowiadała, zostaje.</summary>
        private void OnMainWindowClosed(object? sender, EventArgs e)
        {
            if (_isCloseConfirmed || !_hasUnsavedChanges) HandleAutosaveClear();
            _store?.Dispose();
        }

        /// <summary>Przy niezapisanych zmianach okno zamyka dopiero CLOSE_WINDOW, po odpowiedzi użytkownika w JS.</summary>
        private void OnMainWindowClosing(object? sender, CancelEventArgs e)
        {
            if (_isCloseConfirmed || !_hasUnsavedChanges) return;

            if (_isWaitingForPrompt)
            {
                // Strona nie odpowiedziała na poprzednią próbę, więc pyta samo okno
                MessageBoxResult answer = MessageBox.Show(
                    this,
                    "Program nie odpowiada, a projekt ma niezapisane zmiany.\nZamknąć bez zapisywania?",
                    "3DHomeBuildAndView",
                    MessageBoxButton.YesNo,
                    MessageBoxImage.Warning,
                    MessageBoxResult.No);
                e.Cancel = answer != MessageBoxResult.Yes;
                return;
            }

            e.Cancel = true;
            _isWaitingForPrompt = true;
            SendToWebView(new { type = "CLOSE_REQUESTED" });
        }

        private async void OnMainWindowLoaded(object sender, RoutedEventArgs e)
        {
            try
            {
                string userDataFolder = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "3DHomeBuildAndView_WebView2");

                CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
                await CadWebView.EnsureCoreWebView2Async(env);

                CadWebView.CoreWebView2.Settings.IsWebMessageEnabled = true;
                CadWebView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                CadWebView.CoreWebView2.Settings.AreDevToolsEnabled = true;

                KeyDown += (s, args) =>
                {
                    if (args.Key == System.Windows.Input.Key.F12)
                    {
                        CadWebView.CoreWebView2?.OpenDevToolsWindow();
                    }
                };

                string devWwwrootPath = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, @"..\..\..\wwwroot"));
                string wwwrootPath = Directory.Exists(devWwwrootPath)
                    ? devWwwrootPath
                    : Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "wwwroot");

                Directory.CreateDirectory(_cadCacheDir);
                AppLogger.Info("HOST", $"WebView2 gotowy. Ścieżka wwwroot: {wwwrootPath} | Cache CAD: {_cadCacheDir}");

                await CadWebView.CoreWebView2.CallDevToolsProtocolMethodAsync("Network.enable", "{}");
                await CadWebView.CoreWebView2.CallDevToolsProtocolMethodAsync("Network.setCacheDisabled", "{\"cacheDisabled\":true}");

                CadWebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    "homebuilder.app",
                    wwwrootPath,
                    CoreWebView2HostResourceAccessKind.Allow);

                CadWebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    CadCacheHost,
                    _cadCacheDir,
                    CoreWebView2HostResourceAccessKind.Allow);

                CadWebView.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
                CadWebView.CoreWebView2.ProcessFailed += OnWebViewProcessFailed;
                long cacheBuster = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                CadWebView.CoreWebView2.Navigate($"https://homebuilder.app/index.html?v={cacheBuster}");
            }
            catch (Exception ex)
            {
                AppLogger.Error("HOST", "Błąd inicjalizacji silnika graficznego WebView2", ex);
                MessageBox.Show(
                    $"Błąd inicjalizacji silnika graficznego WebView2:\n{ex.Message}",
                    "3DHomeBuildAndView - Błąd",
                    MessageBoxButton.OK,
                    MessageBoxImage.Error);
            }
        }

        /// <summary>Awaria strony (np. brak pamięci): wczytuje ją od nowa, a projekt można odzyskać z autozapisu.</summary>
        private void OnWebViewProcessFailed(object? sender, CoreWebView2ProcessFailedEventArgs e)
        {
            AppLogger.Error("WEBVIEW", $"Awaria procesu WebView2: {e.ProcessFailedKind}, powód: {e.Reason}, kod: {e.ExitCode}");
            if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
            {
                _isWaitingForPrompt = false;
                _hasUnsavedChanges = false;
                TryStore("Nie udało się rozpocząć nowego autozapisu", store => store.RestartSession());
                Dispatcher.InvokeAsync(() => CadWebView.CoreWebView2?.Reload());
            }
            else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
            {
                MessageBox.Show(
                    this,
                    "Silnik graficzny przestał działać. Uruchom program ponownie. Niezapisane zmiany będzie można odzyskać z autozapisu.",
                    "3DHomeBuildAndView",
                    MessageBoxButton.OK,
                    MessageBoxImage.Error);
                _store?.Dispose(); // bez kasowania autozapisu
                _store = null;
                _isCloseConfirmed = true;
                Dispatcher.InvokeAsync(Close);
            }
        }

        private bool TryStore(string errorMessage, Action<ProjectStore> action)
        {
            if (_store == null) return false;
            try
            {
                action(_store);
                return true;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
            {
                AppLogger.Error("HOST", errorMessage, ex);
                return false;
            }
        }

        private void HandleAutosave(JsonElement root)
        {
            string name = root.GetProperty("name").GetString() ?? "";
            string payload = root.GetProperty("payload").GetString() ?? "";
            var images = new List<(string, string)>();
            foreach (JsonElement image in root.GetProperty("images").EnumerateArray())
                images.Add((image.GetProperty("id").GetString() ?? "", image.GetProperty("data").GetString() ?? ""));
            bool ok = TryStore("Autozapis się nie udał", store => store.Autosave(name, payload, images));
            SendToWebView(new { type = "PROJECT_AUTOSAVED", ok });
        }

        private void HandleAutosaveClear() => TryStore("Nie udało się skasować autozapisu", store => store.ClearAutosave());

        /// <summary>Proponuje najnowszy autozapis pozostały po awarii, jeśli jakiś jest.</summary>
        private void OfferRecovery()
        {
            TryStore("Nie udało się sprawdzić autozapisów", store =>
            {
                if (store.ListRecoverable().FirstOrDefault() is { } latest)
                    SendToWebView(new { type = "RECOVERY_FOUND", id = latest.Id, name = latest.Name, time = latest.Time.ToString("s") });
            });
        }

        private void HandleRecoverAutosave(JsonElement root)
        {
            string id = root.GetProperty("id").GetString() ?? "";
            bool sent = false;
            TryStore("Nie udało się odczytać autozapisu", store =>
            {
                if (store.ReadRecoverable(id) is not { } found) return;
                AppLogger.Info("HOST", $"Odzyskano autozapis „{found.Info.Name}” z {found.Info.Time:yyyy-MM-dd HH:mm:ss}.");
                SendToWebView(new { type = "PROJECT_RECOVERED", name = found.Info.Name, payload = found.Json, images = found.Images });
                sent = true;
            });
            if (!sent) SendToWebView(new { type = "HOST_ERROR", message = "Nie udało się odczytać autozapisu." });
        }

        private void HandleListBackups()
        {
            var items = new List<ProjectStore.BackupInfo>();
            bool ok = TryStore("Nie udało się odczytać listy kopii", store => items = store.ListBackups());
            SendToWebView(new
            {
                type = "BACKUPS_LISTED",
                ok,
                items = items.Select(b => new { id = b.Id, name = b.Name, sourcePath = b.SourcePath, time = b.Time.ToString("s"), sizeMb = b.SizeMb })
            });
        }

        private void HandleOpenBackup(JsonElement root)
        {
            string id = root.GetProperty("id").GetString() ?? "";
            bool sent = false;
            TryStore("Nie udało się odczytać kopii", store =>
            {
                if (store.ReadBackup(id) is not { } found) return;
                AppLogger.Info("HOST", $"Otwarto kopię: {found.Info.Id}");
                SendToWebView(new { type = "PROJECT_LOADED", filePath = found.Info.Name + ".json", payload = found.Json, backupTime = found.Info.Time.ToString("s") });
                sent = true;
            });
            if (!sent) SendToWebView(new { type = "HOST_ERROR", message = "Nie udało się odczytać kopii." });
        }

        /// <summary>Lista ostatnio używanych projektów; plików z odłączonego dysku nie da się otworzyć, ale zostają na liście.</summary>
        private void HandleListRecent()
        {
            var items = new List<ProjectStore.RecentInfo>();
            TryStore("Nie udało się odczytać ostatnio używanych projektów", store => items = store.ListRecent());
            SendToWebView(new
            {
                type = "RECENT_LISTED",
                items = items.Select(r => new { path = r.Path, name = Path.GetFileNameWithoutExtension(r.Path), folder = Path.GetDirectoryName(r.Path), time = r.Time.ToString("s"), exists = File.Exists(r.Path) })
            });
        }

        private void HandleOpenRecent(JsonElement root)
        {
            string path = root.GetProperty("path").GetString() ?? "";
            bool isListed = false;
            TryStore("Nie udało się odczytać ostatnio używanych projektów", store => isListed = store.ListRecent().Any(r => r.Path == path)); // nigdy dowolna ścieżka z komunikatu
            if (isListed && File.Exists(path)) OpenProject(path);
            else SendToWebView(new { type = "HOST_ERROR", message = $"Nie ma już pliku: {path}" });
        }

        private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                using JsonDocument doc = JsonDocument.Parse(e.WebMessageAsJson);
                JsonElement root = doc.RootElement;
                if (!root.TryGetProperty("type", out JsonElement typeProp)) return;

                string? messageType = typeProp.GetString();
                if (messageType != "LOG_EVENT")
                {
                    AppLogger.Debug("IPC", $"Odebrano komunikat z JS: {messageType}");
                }

                switch (messageType)
                {
                    case "LOG_EVENT":
                        HandleLogEvent(root);
                        break;
                    case "THEME_CHANGED":
                        SetTitleBarTheme(root.GetProperty("isDark").GetBoolean());
                        break;
                    case "OPEN_LOGS_FOLDER":
                        HandleOpenLogsFolder();
                        break;
                    case "OPEN_LINK":
                        HandleOpenLink(root);
                        break;
                    case "SAVE_PROJECT_JSON":
                        HandleSaveProjectJson(root);
                        break;
                    case "AUTOSAVE_PROJECT":
                        HandleAutosave(root);
                        break;
                    case "AUTOSAVE_CLEAR":
                        HandleAutosaveClear();
                        break;
                    case "APP_READY":
                        OfferRecovery();
                        break;
                    case "RECOVER_AUTOSAVE":
                        HandleRecoverAutosave(root);
                        break;
                    case "DISCARD_AUTOSAVE":
                        string discardedId = root.GetProperty("id").GetString() ?? "";
                        TryStore("Nie udało się usunąć autozapisu", store => store.DiscardRecoverable(discardedId));
                        OfferRecovery(); // po kilku awariach mogą czekać starsze
                        break;
                    case "LIST_RECENT":
                        HandleListRecent();
                        break;
                    case "OPEN_RECENT":
                        HandleOpenRecent(root);
                        break;
                    case "PROJECT_OPENED": // plik okazał się projektem, więc trafia na listę ostatnio używanych
                        string openedPath = root.GetProperty("path").GetString() ?? "";
                        if (_chosenProjectPaths.Contains(openedPath)) TryStore("Nie udało się zapamiętać ostatnio używanego projektu", store => store.AddRecent(openedPath));
                        break;
                    case "LIST_BACKUPS":
                        HandleListBackups();
                        break;
                    case "OPEN_BACKUP":
                        HandleOpenBackup(root);
                        break;
                    case "PRINT_PDF":
                        HandlePrintPdf(root);
                        break;
                    case "EXPORT_CSV":
                        HandleExportCsv(root);
                        break;
                    case "SAVE_IMAGE":
                        HandleSaveImage(root);
                        break;
                    case "SAVE_FILE":
                        HandleSaveFile(root);
                        break;
                    case "PROJECT_STATE":
                        _hasUnsavedChanges = root.TryGetProperty("hasUnsavedChanges", out JsonElement state) && state.GetBoolean();
                        break;
                    case "CLOSE_PROMPT_SHOWN":
                        _isWaitingForPrompt = false;
                        break;
                    case "CLOSE_WINDOW":
                        _isCloseConfirmed = true;
                        Dispatcher.InvokeAsync(Close); // po powrocie z obsługi zdarzenia WebView2
                        break;
                    case "LOAD_PROJECT_JSON":
                        HandleLoadProjectJson();
                        break;
                    case "OPEN_BLUEPRINT_IMAGE":
                        HandleOpenBlueprintImage(root.TryGetProperty("purpose", out JsonElement purpose) ? purpose.GetString() : null);
                        break;
                    case "PARSE_BLUEPRINT_PDF_DATA":
                        HandleParseBlueprintPdfData(root);
                        break;
                    case "IMPORT_GLTF_MODEL":
                        HandleImportGltfModel();
                        break;
                    case "OCR_IMAGE":
                        HandleOcrImage(root.Clone());
                        break;
                    case "SAVE_MATERIAL":
                        HandleSaveMaterial(root);
                        break;
                    case "DELETE_MATERIAL":
                        HandleDeleteMaterial(root);
                        break;
                    case "LIST_MATERIALS":
                        HandleListMaterials();
                        break;
                }
            }
            catch (Exception ex)
            {
                AppLogger.Error("IPC", "Błąd przetwarzania wiadomości z WebView2", ex);
                SendToWebView(new { type = "HOST_ERROR", message = ex.Message });
            }
        }

        private void HandleLogEvent(JsonElement root)
        {
            string level = root.TryGetProperty("level", out JsonElement l) ? (l.GetString() ?? "INFO") : "INFO";
            string source = root.TryGetProperty("source", out JsonElement s) ? (s.GetString() ?? "JS") : "JS";
            string message = root.TryGetProperty("message", out JsonElement m) ? (m.GetString() ?? "") : "";
            AppLogger.Write(level, source, message);
        }

        /// <summary>Otwiera stronę produktu z listy zakupów w domyślnej przeglądarce; tylko adresy http i https.</summary>
        private void HandleOpenLink(JsonElement root)
        {
            string? address = root.TryGetProperty("url", out JsonElement u) ? u.GetString() : null;
            if (!Uri.TryCreate(address, UriKind.Absolute, out Uri? uri) || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            {
                AppLogger.Warn("HOST", "Pominięto link, który nie jest adresem http ani https");
                return;
            }
            try
            {
                Process.Start(new ProcessStartInfo { FileName = uri.AbsoluteUri, UseShellExecute = true });
            }
            catch (Exception ex)
            {
                AppLogger.Error("HOST", "Nie udało się otworzyć strony w przeglądarce", ex);
            }
        }

        private void HandleOpenLogsFolder()
        {
            try
            {
                string logsDir = AppLogger.GetLogsDirectory();
                Directory.CreateDirectory(logsDir);
                AppLogger.Info("HOST", $"Otwieranie folderu logów w Eksploratorze: {logsDir}");
                Process.Start(new ProcessStartInfo
                {
                    FileName = "explorer.exe",
                    Arguments = $"\"{logsDir}\"",
                    UseShellExecute = true
                });
            }
            catch (Exception ex)
            {
                AppLogger.Error("HOST", "Nie udało się otworzyć folderu logów", ex);
                SendToWebView(new { type = "HOST_ERROR", message = $"Nie udało się otworzyć folderu logów: {ex.Message}" });
            }
        }

        /// <summary>Pliki projektu wskazane przez użytkownika w oknie plików; tylko do nich wolno zapisać bez pytania.</summary>
        private readonly HashSet<string> _chosenProjectPaths = new(StringComparer.OrdinalIgnoreCase);

        /// <summary>Z polem path zapisuje od razu do znanego pliku, bez niego (albo gdy pliku nie znamy lub zniknął folder) pyta o miejsce.</summary>
        private void HandleSaveProjectJson(JsonElement root)
        {
            string payload = root.TryGetProperty("payload", out JsonElement p) ? (p.GetString() ?? "{}") : "{}";
            string name = root.TryGetProperty("name", out JsonElement n) ? (n.GetString() ?? "") : "";
            name = string.Join("_", name.Split(Path.GetInvalidFileNameChars())).Trim();
            string path = root.TryGetProperty("path", out JsonElement known) ? (known.GetString() ?? "") : "";
            if (_chosenProjectPaths.Contains(path) && Directory.Exists(Path.GetDirectoryName(path)))
            {
                SaveProjectTo(path, payload);
                return;
            }
            var dialog = new SaveFileDialog
            {
                Title = "Zapisz projekt jako",
                Filter = "Projekt 3DHomeBuildAndView (*.json)|*.json",
                FileName = $"{(name.Length > 0 ? name : "ProjektDomu_BIM")}.json",
                DefaultExt = ".json"
            };

            if (dialog.ShowDialog(this) == true)
            {
                SaveProjectTo(dialog.FileName, payload);
            }
            else
            {
                SendToWebView(new { type = "PROJECT_SAVE_CANCELLED" });
            }
        }

        private void SaveProjectTo(string path, string payload)
        {
            string? warning = SaveProjectFile(path, payload);
            _chosenProjectPaths.Add(path);
            AppLogger.Info("HOST", $"Zapisano projekt JSON: {path} ({payload.Length / 1024.0:F1} KB).");
            TryStore("Nie udało się zapamiętać ostatnio używanego projektu", store => store.AddRecent(path));
            SendToWebView(new { type = "PROJECT_SAVED", filePath = path, warning });
        }

        /// <summary>Zwraca ostrzeżenie do pokazania użytkownikowi albo null.</summary>
        private string? SaveProjectFile(string path, string payload)
        {
            if (_store != null) return _store.Save(path, payload);
            ProjectStore.WriteAtomically(path, payload);
            return "Projekt jest zapisany, ale kopie i autozapis są niedostępne.";
        }

        private void HandleExportCsv(JsonElement root)
        {
            string content = root.TryGetProperty("content", out JsonElement c) ? (c.GetString() ?? "") : "";
            string name = root.TryGetProperty("name", out JsonElement n) ? (n.GetString() ?? "") : "";
            name = string.Join("_", name.Split(Path.GetInvalidFileNameChars())).Trim();
            string? purpose = root.TryGetProperty("purpose", out JsonElement p) ? p.GetString() : null;
            string suffix = purpose switch { "KITCHEN" => "kuchnia", "FITTED" => "szafy_i_łazienka", "SHOPPING" => "lista_zakupów", _ => "statystyki" };
            var dialog = new SaveFileDialog
            {
                Title = purpose is "KITCHEN" or "FITTED" ? "Zapisz listę dla stolarza (CSV)" : purpose == "SHOPPING" ? "Zapisz listę zakupów (CSV)" : "Eksportuj statystyki (CSV)",
                Filter = "Arkusz CSV (*.csv)|*.csv",
                FileName = $"{(name.Length > 0 ? name : "Dom")}_{suffix}.csv",
                DefaultExt = ".csv"
            };
            if (dialog.ShowDialog(this) != true) return;

            try
            {
                // Excel rozpoznaje polskie znaki po znaczniku BOM
                File.WriteAllText(dialog.FileName, content, new System.Text.UTF8Encoding(true));
                AppLogger.Info("HOST", $"Zapisano CSV: {dialog.FileName}");
                SendToWebView(new { type = "CSV_EXPORTED", filePath = dialog.FileName });
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                AppLogger.Error("HOST", "Nie udało się zapisać statystyk CSV", ex);
                SendToWebView(new { type = "CSV_EXPORTED", error = "Nie udało się zapisać pliku. Jeśli jest otwarty w Excelu, zamknij go i spróbuj ponownie." });
            }
        }

        private static readonly Dictionary<string, string> ExportFilters = new()
        {
            ["dxf"] = "Rysunek DXF (*.dxf)|*.dxf",
            ["glb"] = "Model glTF binarny (*.glb)|*.glb",
            ["obj"] = "Model OBJ (*.obj)|*.obj",
            ["usdz"] = "Model AR na iPhone (*.usdz)|*.usdz",
            ["mp4"] = "Film MP4 (*.mp4)|*.mp4",
            ["webm"] = "Film WebM (*.webm)|*.webm"
        };

        /// <summary>Zapisuje plik eksportu (tekst albo base64) i pliki towarzyszące o tej samej nazwie (np. .mtl obok .obj).</summary>
        private void HandleSaveFile(JsonElement root)
        {
            string ext = root.TryGetProperty("ext", out JsonElement e) ? (e.GetString() ?? "") : "";
            string name = root.TryGetProperty("name", out JsonElement n) ? (n.GetString() ?? "") : "";
            name = string.Join("_", name.Split(Path.GetInvalidFileNameChars())).Trim();
            if (!ExportFilters.TryGetValue(ext, out string? filter))
            {
                SendToWebView(new { type = "FILE_SAVED", error = "Nieznany rodzaj pliku." });
                return;
            }
            var dialog = new SaveFileDialog { Title = "Eksportuj", Filter = filter, FileName = $"{(name.Length > 0 ? name : "Dom")}.{ext}", DefaultExt = "." + ext };
            if (dialog.ShowDialog(this) != true)
            {
                SendToWebView(new { type = "FILE_SAVED", cancelled = true });
                return;
            }
            try
            {
                if (root.TryGetProperty("base64", out JsonElement b) && b.GetString() is string data) File.WriteAllBytes(dialog.FileName, Convert.FromBase64String(data));
                else
                {
                    string text = root.TryGetProperty("text", out JsonElement t) ? (t.GetString() ?? "") : "";
                    // OBJ wskazuje plik materiałów, który leży obok pod nazwą wybraną w oknie
                    if (ext == "obj") text = System.Text.RegularExpressions.Regex.Replace(text, @"^mtllib .*$", "mtllib " + Path.GetFileNameWithoutExtension(dialog.FileName) + ".mtl", System.Text.RegularExpressions.RegexOptions.Multiline);
                    File.WriteAllText(dialog.FileName, text, new System.Text.UTF8Encoding(false));
                }
                if (root.TryGetProperty("extra", out JsonElement extra) && extra.ValueKind == JsonValueKind.Array)
                {
                    foreach (JsonElement x in extra.EnumerateArray())
                    {
                        string xe = x.TryGetProperty("ext", out JsonElement xv) ? (xv.GetString() ?? "") : "";
                        if (xe != "mtl") continue; // tylko znane pliki towarzyszące
                        File.WriteAllText(Path.ChangeExtension(dialog.FileName, xe), x.TryGetProperty("text", out JsonElement xt) ? (xt.GetString() ?? "") : "", new System.Text.UTF8Encoding(false));
                    }
                }
                AppLogger.Info("HOST", $"Wyeksportowano: {dialog.FileName}");
                SendToWebView(new { type = "FILE_SAVED", filePath = dialog.FileName });
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or FormatException)
            {
                AppLogger.Error("HOST", "Nie udało się zapisać eksportu", ex);
                SendToWebView(new { type = "FILE_SAVED", error = "Nie udało się zapisać pliku." });
            }
        }

        /// <summary>Zapisuje obraz PNG przysłany jako data URL (zrzut w wysokiej jakości).</summary>
        private void HandleSaveImage(JsonElement root)
        {
            string dataUrl = root.TryGetProperty("dataUrl", out JsonElement d) ? (d.GetString() ?? "") : "";
            string name = root.TryGetProperty("name", out JsonElement n) ? (n.GetString() ?? "") : "";
            name = string.Join("_", name.Split(Path.GetInvalidFileNameChars())).Trim();
            int comma = dataUrl.IndexOf(',');
            if (!dataUrl.StartsWith("data:image/png;base64,") || comma < 0)
            {
                SendToWebView(new { type = "IMAGE_SAVED", error = "Nieprawidłowy obraz." });
                return;
            }
            var dialog = new SaveFileDialog
            {
                Title = "Zapisz zrzut (PNG)",
                Filter = "Obraz PNG (*.png)|*.png",
                FileName = $"{(name.Length > 0 ? name : "Dom")}.png",
                DefaultExt = ".png"
            };
            if (dialog.ShowDialog(this) != true)
            {
                SendToWebView(new { type = "IMAGE_SAVED", cancelled = true });
                return;
            }
            try
            {
                File.WriteAllBytes(dialog.FileName, Convert.FromBase64String(dataUrl[(comma + 1)..]));
                AppLogger.Info("HOST", $"Zapisano zrzut: {dialog.FileName}");
                SendToWebView(new { type = "IMAGE_SAVED", filePath = dialog.FileName });
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or FormatException)
            {
                AppLogger.Error("HOST", "Nie udało się zapisać zrzutu", ex);
                SendToWebView(new { type = "IMAGE_SAVED", error = "Nie udało się zapisać pliku." });
            }
        }

        /// <summary>Zapisuje do PDF arkusze przygotowane w stronie (element print-root). Wymiary kartki są w milimetrach.</summary>
        private async void HandlePrintPdf(JsonElement root)
        {
            string name = root.TryGetProperty("name", out JsonElement n) ? (n.GetString() ?? "") : "";
            name = string.Join("_", name.Split(Path.GetInvalidFileNameChars())).Trim();
            double width = root.GetProperty("width").GetDouble(), height = root.GetProperty("height").GetDouble();
            var dialog = new SaveFileDialog
            {
                Title = "Zapisz wydruk (PDF)",
                Filter = "Dokument PDF (*.pdf)|*.pdf",
                FileName = $"{(name.Length > 0 ? name : "Dom")}.pdf",
                DefaultExt = ".pdf"
            };
            if (dialog.ShowDialog(this) != true)
            {
                SendToWebView(new { type = "PDF_SAVED" });
                return;
            }

            const string failure = "Nie udało się zapisać pliku PDF. Jeśli jest otwarty w innym programie, zamknij go i spróbuj ponownie.";
            try
            {
                CoreWebView2PrintSettings settings = CadWebView.CoreWebView2.Environment.CreatePrintSettings();
                settings.PageWidth = width / 25.4; // cale
                settings.PageHeight = height / 25.4;
                settings.MarginTop = settings.MarginBottom = settings.MarginLeft = settings.MarginRight = 0;
                settings.ScaleFactor = 1;
                settings.ShouldPrintBackgrounds = true;
                settings.ShouldPrintHeaderAndFooter = false;
                if (await CadWebView.CoreWebView2.PrintToPdfAsync(dialog.FileName, settings))
                {
                    AppLogger.Info("HOST", $"Zapisano wydruk PDF: {dialog.FileName}");
                    SendToWebView(new { type = "PDF_SAVED", filePath = dialog.FileName });
                    return;
                }
                AppLogger.Error("HOST", $"WebView2 nie zapisał wydruku PDF: {dialog.FileName}");
            }
            catch (Exception ex)
            {
                AppLogger.Error("HOST", "Nie udało się zapisać wydruku PDF", ex);
            }
            SendToWebView(new { type = "PDF_SAVED", error = failure });
        }

        private void HandleLoadProjectJson()
        {
            var dialog = new OpenFileDialog
            {
                Title = "Wczytaj projekt domu (JSON)",
                Filter = "Projekt 3DHomeBuildAndView (*.json)|*.json|Wszystkie pliki (*.*)|*.*"
            };

            if (dialog.ShowDialog(this) == true) OpenProject(dialog.FileName);
        }

        private void OpenProject(string path)
        {
            string json = File.ReadAllText(path);
            _chosenProjectPaths.Add(path);
            AppLogger.Info("HOST", $"Wczytano projekt JSON: {path} ({json.Length / 1024.0:F1} KB).");
            SendToWebView(new { type = "PROJECT_LOADED", filePath = path, payload = json });
        }

        private async void HandleOpenBlueprintImage(string? purpose)
        {
            // Zrzut mapy pod działkę, zdjęcie do dziennika budowy albo obraz na mebel: tylko obrazy, bez rozpoznawania rzutu
            bool isMap = purpose is "MAP" or "PHOTO" or "PICTURE";
            var dialog = isMap ? new OpenFileDialog
            {
                Title = purpose switch { "PHOTO" => "Wybierz zdjęcie do dziennika budowy", "PICTURE" => "Wybierz obraz do ramy albo na dywan", _ => "Wybierz zrzut mapy z działką" },
                Filter = "Obrazy (*.png;*.jpg;*.jpeg)|*.png;*.jpg;*.jpeg"
            } : new OpenFileDialog
            {
                Title = "Wybierz rzut architektoniczny (PDF / DXF / PNG / JPG / BMP)",
                Filter = "Wszystkie Rzuty i Pliki (*.pdf;*.dxf;*.png;*.jpg;*.jpeg;*.bmp;*.*)|*.pdf;*.dxf;*.png;*.jpg;*.jpeg;*.bmp;*.*|Pliki PDF CAD (*.pdf)|*.pdf|Rysunki DXF (*.dxf)|*.dxf|Obrazy (*.png;*.jpg;*.jpeg;*.bmp)|*.png;*.jpg;*.jpeg;*.bmp|Wszystkie pliki (*.*)|*.*"
            };

            if (dialog.ShowDialog(this) == true)
            {
                string ext = Path.GetExtension(dialog.FileName).ToLowerInvariant();
                string fileName = Path.GetFileName(dialog.FileName);
                AppLogger.Info("HOST", $"Użytkownik wybrał plik rzutu: '{dialog.FileName}' (ext={ext}).");

                byte[] bytes = File.ReadAllBytes(dialog.FileName);

                if (!isMap) SendToWebView(new
                {
                    type = "BLUEPRINT_PARSE_STARTED",
                    fileName,
                    isPdf = (ext == ".pdf" || ext == ".dxf")
                });

                if ((ext == ".pdf" || ext == ".dxf") && !isMap)
                {
                    await ProcessPdfBytesAsync(bytes, fileName);
                    return;
                }

                string mime = ext == ".png" ? "image/png" : "image/jpeg";
                string dataUrl = $"data:{mime};base64,{Convert.ToBase64String(bytes)}";

                AppLogger.Info("HOST", $"Wysłano obraz rzutu '{fileName}' ({bytes.Length / 1024.0:F1} KB).");
                SendToWebView(new
                {
                    type = "BLUEPRINT_IMAGE_LOADED",
                    fileName,
                    dataUrl,
                    purpose
                });
            }
        }

        private async void HandleParseBlueprintPdfData(JsonElement root)
        {
            try
            {
                string fileName = root.TryGetProperty("fileName", out JsonElement f) ? (f.GetString() ?? "rzut.pdf") : "rzut.pdf";
                string dataUrl = root.TryGetProperty("dataUrl", out JsonElement d) ? (d.GetString() ?? "") : "";

                SendToWebView(new
                {
                    type = "BLUEPRINT_PARSE_STARTED",
                    fileName,
                    isPdf = true
                });

                if (dataUrl.Contains(","))
                {
                    string base64 = dataUrl.Substring(dataUrl.IndexOf(",") + 1);
                    byte[] bytes = Convert.FromBase64String(base64);
                    await ProcessPdfBytesAsync(bytes, fileName);
                }
                else
                {
                    AppLogger.Warn("HOST", $"Otrzymano nieprawidłowy dataUrl dla pliku '{fileName}'.");
                    SendToWebView(new { type = "BLUEPRINT_PARSE_ERROR", message = "Nieprawidłowy format danych pliku PDF." });
                }
            }
            catch (Exception ex)
            {
                AppLogger.Error("HOST", "Błąd w HandleParseBlueprintPdfData", ex);
                SendToWebView(new { type = "BLUEPRINT_PARSE_ERROR", message = ex.Message });
            }
        }

        private async Task ProcessPdfBytesAsync(byte[] bytes, string fileName)
        {
            try
            {
                var swTotal = Stopwatch.StartNew();
                long lastProgressTick = 0;
                string lastPhase = "";

                var (parsed, payloadBytes) = await Task.Run(() =>
                {
                    Action<int, string, string> progress = (percent, phase, detail) =>
                    {
                        long nowTick = Environment.TickCount64;
                        if (percent < 100 && phase == lastPhase && (nowTick - lastProgressTick) < 60)
                        {
                            return;
                        }
                        lastProgressTick = nowTick;
                        lastPhase = phase;

                        SendToWebView(new
                        {
                            type = "BLUEPRINT_PARSE_PROGRESS",
                            percent,
                            phase,
                            detail
                        });
                    };
                    var result = fileName.EndsWith(".dxf", StringComparison.OrdinalIgnoreCase)
                        ? DxfParser.Parse(bytes, fileName, progress)
                        : PdfCadParser.ParsePdf(bytes, fileName, progress);

                    if (!result.Success)
                    {
                        return (result, Array.Empty<byte>());
                    }

                    var swSer = Stopwatch.StartNew();
                    string svgBase64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(result.BlueprintSvg));
                    string svgDataUrl = $"data:image/svg+xml;base64,{svgBase64}";

                    var fullPayload = new
                    {
                        fileName,
                        dataUrl = svgDataUrl,
                        pdfData = result
                    };

                    byte[] serialized = JsonSerializer.SerializeToUtf8Bytes(fullPayload);
                    swSer.Stop();
                    AppLogger.Info("IPC", $"Zserializowano payload Auto-BIM dla '{fileName}' w {swSer.ElapsedMilliseconds} ms (rozmiar: {serialized.Length / 1024.0:F1} KB).");
                    return (result, serialized);
                });

                if (parsed.Success)
                {
                    Directory.CreateDirectory(_cadCacheDir);
                    foreach (string oldFile in Directory.GetFiles(_cadCacheDir, "*.json"))
                    {
                        try { File.Delete(oldFile); } catch { }
                    }

                    string token = $"{Guid.NewGuid():N}.json";
                    string cacheFilePath = Path.Combine(_cadCacheDir, token);
                    await File.WriteAllBytesAsync(cacheFilePath, payloadBytes);
                    string payloadUrl = $"https://{CadCacheHost}/{token}";

                    swTotal.Stop();
                    AppLogger.Info("IPC", $"Zapisano cache CAD '{cacheFilePath}' ({payloadBytes.Length / 1024.0:F1} KB). Wysyłanie BLUEPRINT_PDF_CAD_PARSED (payloadUrl={payloadUrl}, czas całkowity C#: {swTotal.ElapsedMilliseconds} ms).");

                    SendToWebView(new
                    {
                        type = "BLUEPRINT_PDF_CAD_PARSED",
                        fileName,
                        payloadUrl
                    });
                }
                else
                {
                    AppLogger.Warn("PDF", $"Analiza '{fileName}' zakończona niepowodzeniem: {parsed.ErrorMessage}");
                    SendToWebView(new
                    {
                        type = "BLUEPRINT_PARSE_ERROR",
                        message = parsed.ErrorMessage ?? "Nie udało się przeanalizować pliku PDF CAD."
                    });
                }
            }
            catch (Exception ex)
            {
                AppLogger.Error("PDF", $"Wyjątek w ProcessPdfBytesAsync dla '{fileName}'", ex);
                SendToWebView(new
                {
                    type = "BLUEPRINT_PARSE_ERROR",
                    message = $"Błąd podczas przetwarzania pliku PDF: {ex.Message}"
                });
            }
        }

        private void HandleImportGltfModel()
        {
            var dialog = new OpenFileDialog
            {
                Title = "Importuj własny model 3D mebla (.glb / .gltf)",
                Filter = "Modele 3D glTF/GLB (*.glb;*.gltf)|*.glb;*.gltf"
            };

            if (dialog.ShowDialog(this) == true)
            {
                byte[] bytes = File.ReadAllBytes(dialog.FileName);
                string base64 = Convert.ToBase64String(bytes);
                AppLogger.Info("HOST", $"Zaimportowano model glTF: '{dialog.FileName}' ({bytes.Length / 1024.0:F1} KB).");

                SendToWebView(new
                {
                    type = "GLTF_MODEL_LOADED",
                    fileName = Path.GetFileName(dialog.FileName),
                    base64Data = base64
                });
            }
        }

        private void SendToWebView(object messageObj)
        {
            try
            {
                string json = JsonSerializer.Serialize(messageObj);
                // Zawsze kolejkujemy przez Dispatcher.InvokeAsync, aby zachować ścisłą kolejność FIFO wiadomości
                Dispatcher.InvokeAsync(() =>
                {
                    try
                    {
                        CadWebView.CoreWebView2?.PostWebMessageAsJson(json);
                    }
                    catch (Exception ex)
                    {
                        AppLogger.Error("IPC", $"Błąd PostWebMessageAsJson (rozmiar={json.Length} B)", ex);
                    }
                });
            }
            catch (Exception ex)
            {
                AppLogger.Error("IPC", "Błąd serializacji w SendToWebView", ex);
            }
        }
    }
}
