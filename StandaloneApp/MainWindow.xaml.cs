using System;
using System.Collections.Concurrent;
using System.Diagnostics;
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
        private readonly string _cadCacheDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "3DHomeBuildAndView",
            "cache");

        public MainWindow()
        {
            InitializeComponent();
            Loaded += OnMainWindowLoaded;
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
                    case "OPEN_LOGS_FOLDER":
                        HandleOpenLogsFolder();
                        break;
                    case "SAVE_PROJECT_JSON":
                        HandleSaveProjectJson(root);
                        break;
                    case "LOAD_PROJECT_JSON":
                        HandleLoadProjectJson();
                        break;
                    case "OPEN_BLUEPRINT_IMAGE":
                        HandleOpenBlueprintImage();
                        break;
                    case "PARSE_BLUEPRINT_PDF_DATA":
                        HandleParseBlueprintPdfData(root);
                        break;
                    case "IMPORT_GLTF_MODEL":
                        HandleImportGltfModel();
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

        private void HandleSaveProjectJson(JsonElement root)
        {
            string payload = root.TryGetProperty("payload", out JsonElement p) ? (p.GetString() ?? "{}") : "{}";
            var dialog = new SaveFileDialog
            {
                Title = "Zapisz Projekt Domu BIM (JSON)",
                Filter = "Projekt 3DHomeBuildAndView (*.json)|*.json",
                FileName = "ProjektDomu_BIM.json",
                DefaultExt = ".json"
            };

            if (dialog.ShowDialog(this) == true)
            {
                File.WriteAllText(dialog.FileName, payload);
                AppLogger.Info("HOST", $"Zapisano projekt JSON: {dialog.FileName} ({payload.Length / 1024.0:F1} KB).");
                SendToWebView(new
                {
                    type = "PROJECT_SAVED",
                    filePath = dialog.FileName
                });
            }
        }

        private void HandleLoadProjectJson()
        {
            var dialog = new OpenFileDialog
            {
                Title = "Wczytaj Projekt Domu BIM (JSON)",
                Filter = "Projekt 3DHomeBuildAndView (*.json)|*.json|Wszystkie pliki (*.*)|*.*"
            };

            if (dialog.ShowDialog(this) == true)
            {
                string json = File.ReadAllText(dialog.FileName);
                AppLogger.Info("HOST", $"Wczytano projekt JSON: {dialog.FileName} ({json.Length / 1024.0:F1} KB).");
                SendToWebView(new
                {
                    type = "PROJECT_LOADED",
                    filePath = dialog.FileName,
                    payload = json
                });
            }
        }

        private async void HandleOpenBlueprintImage()
        {
            var dialog = new OpenFileDialog
            {
                Title = "Wybierz Rzut Architektoniczny (PDF / PNG / JPG / BMP)",
                Filter = "Wszystkie Rzuty i Pliki (*.pdf;*.png;*.jpg;*.jpeg;*.bmp;*.*)|*.pdf;*.png;*.jpg;*.jpeg;*.bmp;*.*|Pliki PDF CAD (*.pdf)|*.pdf|Obrazy (*.png;*.jpg;*.jpeg;*.bmp)|*.png;*.jpg;*.jpeg;*.bmp|Wszystkie pliki (*.*)|*.*"
            };

            if (dialog.ShowDialog(this) == true)
            {
                string ext = Path.GetExtension(dialog.FileName).ToLowerInvariant();
                string fileName = Path.GetFileName(dialog.FileName);
                AppLogger.Info("HOST", $"Użytkownik wybrał plik rzutu: '{dialog.FileName}' (ext={ext}).");

                byte[] bytes = File.ReadAllBytes(dialog.FileName);

                SendToWebView(new
                {
                    type = "BLUEPRINT_PARSE_STARTED",
                    fileName,
                    isPdf = (ext == ".pdf")
                });

                if (ext == ".pdf")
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
                    dataUrl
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
                    var result = PdfCadParser.ParsePdf(bytes, fileName, 2.75, (percent, phase, detail) =>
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
                    });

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
                Title = "Importuj Własny Model 3D Mebla (.glb / .gltf)",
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
