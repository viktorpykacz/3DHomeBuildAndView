using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Windows.Globalization;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

namespace HomeBuilderStandalone
{
    // Kreator własnych materiałów: odczyt tekstu ze zrzutu (OCR Windows, bez internetu) i biblioteka materiałów na dysku.
    public partial class MainWindow
    {
        private static readonly Regex MaterialId = new("^[a-z0-9_-]{1,40}$");
        private static string MaterialsDirectory => Path.Combine(ProjectStore.DataDirectory, "materialy");

        /// <summary>Odczytuje tekst z obrazu (dataUrl) i odsyła wiersze ze słowami i ich prostokątami w pikselach.</summary>
        private async void HandleOcrImage(JsonElement root)
        {
            string requestId = root.TryGetProperty("requestId", out JsonElement rid) ? rid.GetString() ?? "" : "";
            try
            {
                string dataUrl = root.GetProperty("dataUrl").GetString() ?? "";
                byte[] bytes = Convert.FromBase64String(dataUrl[(dataUrl.IndexOf(',') + 1)..]);
                using var stream = new InMemoryRandomAccessStream();
                using (var writer = new DataWriter(stream.GetOutputStreamAt(0)))
                {
                    writer.WriteBytes(bytes);
                    await writer.StoreAsync();
                    await writer.FlushAsync();
                    writer.DetachStream();
                }
                BitmapDecoder decoder = await BitmapDecoder.CreateAsync(stream);
                using SoftwareBitmap bitmap = await decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied);
                OcrEngine? engine = OcrEngine.TryCreateFromLanguage(new Language("pl")) ?? OcrEngine.TryCreateFromUserProfileLanguages();
                if (engine == null)
                {
                    SendToWebView(new { type = "OCR_RESULT", requestId, lines = Array.Empty<object>(), error = "W systemie nie ma pakietu rozpoznawania tekstu (Ustawienia → Czas i język → Język)." });
                    return;
                }
                OcrResult result = await engine.RecognizeAsync(bitmap);
                var lines = result.Lines.Select(line => new
                {
                    text = line.Text,
                    words = line.Words.Select(w => new { text = w.Text, x = w.BoundingRect.X, y = w.BoundingRect.Y, w = w.BoundingRect.Width, h = w.BoundingRect.Height }).ToArray()
                }).ToArray();
                AppLogger.Info("Materiały", $"OCR: {lines.Length} wierszy, język {engine.RecognizerLanguage.LanguageTag}");
                SendToWebView(new { type = "OCR_RESULT", requestId, lines, error = (string?)null });
            }
            catch (Exception ex)
            {
                AppLogger.Error("Materiały", "Nie udało się odczytać tekstu z obrazu", ex);
                SendToWebView(new { type = "OCR_RESULT", requestId, lines = Array.Empty<object>(), error = "Nie udało się odczytać tekstu z obrazu." });
            }
        }

        /// <summary>Zapisuje materiał do biblioteki wspólnej dla projektów (jeden plik JSON na materiał).</summary>
        private void HandleSaveMaterial(JsonElement root)
        {
            JsonElement material = root.GetProperty("material");
            string id = material.GetProperty("id").GetString() ?? "";
            if (!MaterialId.IsMatch(id)) throw new InvalidOperationException("Nieprawidłowy identyfikator materiału.");
            Directory.CreateDirectory(MaterialsDirectory);
            string path = Path.Combine(MaterialsDirectory, id + ".json"), temp = path + ".tmp";
            File.WriteAllText(temp, material.GetRawText());
            File.Move(temp, path, true);
            AppLogger.Info("Materiały", $"Zapisano materiał {id} w bibliotece");
            HandleListMaterials();
        }

        private void HandleDeleteMaterial(JsonElement root)
        {
            string id = root.GetProperty("id").GetString() ?? "";
            if (!MaterialId.IsMatch(id)) return;
            string path = Path.Combine(MaterialsDirectory, id + ".json");
            if (File.Exists(path)) File.Delete(path);
            AppLogger.Info("Materiały", $"Usunięto materiał {id} z biblioteki");
            HandleListMaterials();
        }

        /// <summary>Odsyła wszystkie materiały z biblioteki; uszkodzone pliki pomija.</summary>
        private void HandleListMaterials()
        {
            var materials = new System.Collections.Generic.List<JsonElement>();
            if (Directory.Exists(MaterialsDirectory))
            {
                foreach (string file in Directory.GetFiles(MaterialsDirectory, "*.json").OrderBy(f => File.GetLastWriteTimeUtc(f)))
                {
                    try { materials.Add(JsonDocument.Parse(File.ReadAllText(file)).RootElement.Clone()); }
                    catch (Exception ex) { AppLogger.Warn("Materiały", $"Pominięto uszkodzony plik {Path.GetFileName(file)}: {ex.Message}"); }
                }
            }
            SendToWebView(new { type = "MATERIALS_LISTED", materials });
        }
    }
}
