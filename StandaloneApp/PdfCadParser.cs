using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace HomeBuilderStandalone
{
    public class CadTextItem
    {
        public string Text { get; set; } = "";
        public double X { get; set; }
        public double Y { get; set; }
    }

    public class CadLayerInfo
    {
        public string Tag { get; set; } = "";
        public string Name { get; set; } = "";
        public int SegmentCount { get; set; }
        public int PointCount { get; set; }
        public double MinX { get; set; }
        public double MaxX { get; set; }
        public double MinY { get; set; }
        public double MaxY { get; set; }
        public List<CadSegment> Segments { get; set; } = new();
        public List<string> Texts { get; set; } = new();
        public List<CadTextItem> TextItems { get; set; } = new();
    }

    public class CadSegment
    {
        public double X1 { get; set; }
        public double Y1 { get; set; }
        public double X2 { get; set; }
        public double Y2 { get; set; }
        [JsonIgnore]
        public double Length => Math.Sqrt((X2 - X1) * (X2 - X1) + (Y2 - Y1) * (Y2 - Y1));
    }

    public class CadPdfResult
    {
        public bool Success { get; set; }
        public string? ErrorMessage { get; set; }
        public string FileName { get; set; } = "";
        public double MediaBoxWidth { get; set; }
        public double MediaBoxHeight { get; set; }
        public double ScaleFactor { get; set; } = 1.0;
        public double UnitsPerMeter { get; set; } = 236.2205;
        public string DetectedScale { get; set; } = "1:100";
        public double DetectedScaleRatio { get; set; } = 100.0;
        public string RecommendedWallLayer { get; set; } = "";
        public string RecommendedWindowLayer { get; set; } = "";
        public string RecommendedDoorLayer { get; set; } = "";
        public List<CadLayerInfo> Layers { get; set; } = new();
        [JsonIgnore]
        public string BlueprintSvg { get; set; } = "";
        public double BoundsMinX { get; set; }
        public double BoundsMaxX { get; set; }
        public double BoundsMinY { get; set; }
        public double BoundsMaxY { get; set; }
        public double BuildingMinX { get; set; }
        public double BuildingMaxX { get; set; }
        public double BuildingMinY { get; set; }
        public double BuildingMaxY { get; set; }
        public double BuildingCenterX { get; set; }
        public double BuildingCenterY { get; set; }
        public double SheetCenterX { get; set; }
        public double SheetCenterY { get; set; }
    }

    public static class PdfCadParser
    {
        private static readonly Regex PartitionRegex = new(@"(dzia[łl]ow|partition|trennwand|innenwand|cloison)", RegexOptions.Compiled | RegexOptions.IgnoreCase);
        private static readonly Regex WallRegex = new(
            @"([sś]cian|wall|wand|mur|obrys|arch.*str|struc|part|korp|bare|a-wall)",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex WindowRegex = new(
            @"(okn|window|fenst|glaz|szkl|stolarka.*okn|a-glaz|a-door-glaz)",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static readonly Regex DoorRegex = new(
            @"(drzw|door|tuer|gate|bram|stolarka.*drzw|a-door)",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        // Strumienie bez poleceń rysowania: obrazy, czcionki, profile kolorów, tablice obiektów, metadane
        private static readonly Regex NonDrawingStreamRegex = new(
            @"/Subtype\s*/(Image|XML|Type1C|CIDFontType0C|OpenType)|/Type\s*/(ObjStm|XRef|Metadata)|/Length[123]\s|/N\s+[134]\b",
            RegexOptions.Compiled);

        public static CadPdfResult ParsePdf(byte[] pdfBytes, string fileName, Action<int, string, string>? onProgress = null)
        {
            var sw = Stopwatch.StartNew();
            var result = new CadPdfResult { FileName = fileName };
            AppLogger.Info("PDF", $"Rozpoczęcie analizy pliku '{fileName}' ({pdfBytes.Length / 1024.0:F1} KB).");

            try
            {
                onProgress?.Invoke(5, "Inicjalizacja", "Odczytywanie nagłówków pliku PDF i struktury arkusza...");
                string rawPdf = Encoding.Latin1.GetString(pdfBytes);

                // 1. MediaBox
                var mboxMatch = Regex.Match(rawPdf, @"/MediaBox\s*\[\s*([-\d\.]+)\s+([-\d\.]+)\s+([-\d\.]+)\s+([-\d\.]+)\s*\]");
                if (mboxMatch.Success)
                {
                    double.TryParse(mboxMatch.Groups[3].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out double mw);
                    double.TryParse(mboxMatch.Groups[4].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out double mh);
                    result.MediaBoxWidth = mw;
                    result.MediaBoxHeight = mh;
                }
                else
                {
                    result.MediaBoxWidth = 1191;
                    result.MediaBoxHeight = 842;
                }

                // 2. Discover OCG Layers
                onProgress?.Invoke(15, "Wykrywanie warstw CAD", "Skanowanie słowników warstw OCG i właściwości arkusza...");
                var ocgMap = new Dictionary<string, string>(); // refId -> LayerName
                var ocgTagMap = new Dictionary<string, string>(); // ocX -> LayerName
                var ocgMatches = Regex.Matches(rawPdf, @"(\d+)\s+0\s+obj\s*<<\s*/Type\s*/OCG\s+/Name\s*(?:\((.*?)\)|<([0-9A-Fa-f\s]*)>).*?>>", RegexOptions.Singleline);
                foreach (Match m in ocgMatches)
                {
                    string refId = m.Groups[1].Value;
                    // Nazwy z polskimi literami są zapisane szesnastkowo
                    string name = m.Groups[3].Success ? DecodeHexString(m.Groups[3].Value) : UnescapePdfString(m.Groups[2].Value);
                    ocgMap[refId] = name;
                }

                var propMatches = Regex.Matches(rawPdf, @"/Properties\s*<<\s*(.*?)\s*>>", RegexOptions.Singleline);
                foreach (Match pm in propMatches)
                {
                    var ocItems = Regex.Matches(pm.Groups[1].Value, @"/([^\s]+)\s+(\d+)\s+0\s+R");
                    foreach (Match om in ocItems)
                    {
                        string tag = om.Groups[1].Value;
                        string refId = om.Groups[2].Value;
                        if (ocgMap.TryGetValue(refId, out string? name))
                        {
                            ocgTagMap[tag] = name;
                        }
                    }
                }

                // 3. Decompress all streams
                var streamMatches = Regex.Matches(rawPdf, @"(<<(?:(?!endobj|stream).)*>>)\s*stream\r?\n(.*?)\r?\nendstream", RegexOptions.Singleline);
                var fullContentBuilder = new StringBuilder();
                var drawingStreams = new List<(string content, bool isForm)>();
                int totalStreams = streamMatches.Count;

                for (int sIdx = 0; sIdx < totalStreams; sIdx++)
                {
                    Match sm = streamMatches[sIdx];
                    int startIdx = sm.Groups[2].Index;
                    int length = sm.Groups[2].Length;
                    byte[] streamBytes = new byte[length];
                    Array.Copy(pdfBytes, startIdx, streamBytes, 0, length);

                    byte[]? decompressed = DecompressZlib(streamBytes);
                    if (decompressed != null && decompressed.Length > 0)
                    {
                        string text = Encoding.Latin1.GetString(decompressed);
                        fullContentBuilder.Append(text);
                        fullContentBuilder.Append('\n');

                        string dict = sm.Groups[1].Value;
                        if (!NonDrawingStreamRegex.IsMatch(dict))
                            drawingStreams.Add((text, Regex.IsMatch(dict, @"/Subtype\s*/Form\b")));
                    }

                    if (sIdx % 2 == 0 || sIdx == totalStreams - 1)
                    {
                        int pct = 20 + (int)(20.0 * (sIdx + 1) / Math.Max(1, totalStreams));
                        onProgress?.Invoke(pct, "Dekompresja strumieni", $"Dekompresja strumieni CAD ({sIdx + 1}/{totalStreams})...");
                    }
                }

                string fullContent = fullContentBuilder.ToString();

                // 4. Parse Marked Content Blocks (/OC /ocX BDC ... EMC)
                var layerDataMap = new Dictionary<string, CadLayerInfo>();
                foreach (var kvp in ocgTagMap)
                {
                    layerDataMap[kvp.Key] = new CadLayerInfo
                    {
                        Tag = kvp.Key,
                        Name = kvp.Value,
                        MinX = double.MaxValue,
                        MaxX = double.MinValue,
                        MinY = double.MaxValue,
                        MaxY = double.MinValue
                    };
                }

                CadLayerInfo GetLayer(string tag)
                {
                    if (!layerDataMap.TryGetValue(tag, out CadLayerInfo? layer))
                    {
                        layer = new CadLayerInfo
                        {
                            Tag = tag,
                            Name = ocgTagMap.GetValueOrDefault(tag, tag),
                            MinX = double.MaxValue,
                            MaxX = double.MinValue,
                            MinY = double.MaxValue,
                            MaxY = double.MinValue
                        };
                        layerDataMap[tag] = layer;
                    }
                    return layer;
                }

                // Strumienie strony dzielą stan graficzny, a formularze (Form XObject) mają własny
                var fonts = PdfFontMap.Read(rawPdf, pdfBytes, DecompressZlib);
                var pageState = new GraphicsState();
                for (int dIdx = 0; dIdx < drawingStreams.Count; dIdx++)
                {
                    var (content, isForm) = drawingStreams[dIdx];
                    InterpretContent(content, isForm ? new GraphicsState() : pageState, GetLayer, fonts);
                    int pct = 42 + (int)(18.0 * (dIdx + 1) / drawingStreams.Count);
                    onProgress?.Invoke(pct, "Parsowanie geometrii", $"Analiza wektorów CAD (strumień {dIdx + 1}/{drawingStreams.Count})...");
                }

                result.Layers = layerDataMap.Values
                    .Where(l => l.SegmentCount > 0 || l.Texts.Count > 0)
                    .OrderByDescending(l => l.SegmentCount)
                    .ToList();

                if (result.Layers.Count == 0)
                {
                    result.Success = false;
                    result.ErrorMessage = "Nie znaleziono warstw wektorowych w pliku PDF.";
                    return result;
                }

                FinishResult(result, fullContent, onProgress);
                int totalSegments = result.Layers.Sum(l => l.SegmentCount);

                result.Success = true;
                sw.Stop();
                AppLogger.Info("PDF", $"Zakończono analizę '{fileName}' w {sw.ElapsedMilliseconds} ms | Warstw: {result.Layers.Count}, Segmentów: {totalSegments}, SVG: {result.BlueprintSvg.Length / 1024.0:F1} KB, Skala: {result.DetectedScale}.");
                return result;
            }
            catch (Exception ex)
            {
                sw.Stop();
                AppLogger.Error("PDF", $"Błąd podczas parsowania '{fileName}' po {sw.ElapsedMilliseconds} ms", ex);
                result.Success = false;
                result.ErrorMessage = $"Błąd przetwarzania wektorowego PDF: {ex.Message}";
                return result;
            }
        }

        /// <summary>Granice, klasyfikacja warstw, skala i podkład SVG: wspólne dla PDF i DXF.</summary>
        internal static void FinishResult(CadPdfResult result, string fullContent, Action<int, string, string>? onProgress)
        {
            // 5. Overall geometry bounds & sanitize empty-segment layer bounds
            double bMinX = double.MaxValue, bMaxX = double.MinValue;
            double bMinY = double.MaxValue, bMaxY = double.MinValue;
            foreach (var l in result.Layers)
            {
                if (l.SegmentCount > 0 && double.IsFinite(l.MinX) && double.IsFinite(l.MaxX) && double.IsFinite(l.MinY) && double.IsFinite(l.MaxY))
                {
                    bMinX = Math.Min(bMinX, l.MinX);
                    bMaxX = Math.Max(bMaxX, l.MaxX);
                    bMinY = Math.Min(bMinY, l.MinY);
                    bMaxY = Math.Max(bMaxY, l.MaxY);
                }
                else
                {
                    l.MinX = 0;
                    l.MaxX = 0;
                    l.MinY = 0;
                    l.MaxY = 0;
                }
            }
            result.BoundsMinX = bMinX < double.MaxValue ? bMinX : 0;
            result.BoundsMaxX = bMaxX > double.MinValue ? bMaxX : 1000;
            result.BoundsMinY = bMinY < double.MaxValue ? bMinY : 0;
            result.BoundsMaxY = bMaxY > double.MinValue ? bMaxY : 1000;

            // 6. Universal Layer Classification (Zero Hardcoding)
            onProgress?.Invoke(65, "Klasyfikacja warstw architektonicznych", "Statystyczna i semantyczna identyfikacja warstw ścian, stolarki i słupów...");
            ClassifyLayersUniversally(result);

            // Compute Building Bounds from Recommended Wall Layer
            var recWallLayer = result.Layers.FirstOrDefault(l => l.Tag == result.RecommendedWallLayer);
            if (recWallLayer != null && recWallLayer.Segments.Count > 0)
            {
                result.BuildingMinX = recWallLayer.MinX;
                result.BuildingMaxX = recWallLayer.MaxX;
                result.BuildingMinY = recWallLayer.MinY;
                result.BuildingMaxY = recWallLayer.MaxY;
            }
            else
            {
                result.BuildingMinX = result.BoundsMinX;
                result.BuildingMaxX = result.BoundsMaxX;
                result.BuildingMinY = result.BoundsMinY;
                result.BuildingMaxY = result.BoundsMaxY;
            }
            result.BuildingCenterX = (result.BuildingMinX + result.BuildingMaxX) * 0.5;
            result.BuildingCenterY = (result.BuildingMinY + result.BuildingMaxY) * 0.5;
            result.SheetCenterX = (result.BoundsMinX + result.BoundsMaxX) * 0.5;
            result.SheetCenterY = (result.BoundsMinY + result.BoundsMaxY) * 0.5;

            // 7. Calculate Metric Scale Factor (Units to Meters)
            onProgress?.Invoke(75, "Kalkulacja skali metrycznej", "Wykrywanie skali rysunku oraz granic budynku...");
            DetermineScaleFactor(result, fullContent);

            // 8. Generate Blueprint SVG
            onProgress?.Invoke(85, "Generowanie podglądu SVG", "Tworzenie wektorowego podkładu rzutu...");
            result.BlueprintSvg = GenerateSvg(result);

            onProgress?.Invoke(100, "Zakończono analizę rzutu", "Przekazywanie modelu do widoku Auto-BIM...");
            result.Success = true;
        }

        private static void ClassifyLayersUniversally(CadPdfResult result)
        {
            // Level 1: Semantic Regex Pattern Matching
            CadLayerInfo? bestWall = null;
            CadLayerInfo? bestWindow = null;
            CadLayerInfo? bestDoor = null;

            foreach (var l in result.Layers)
            {
                if (bestWindow == null && WindowRegex.IsMatch(l.Name) && l.SegmentCount > 5)
                {
                    bestWindow = l;
                }
                if (bestDoor == null && DoorRegex.IsMatch(l.Name) && (l.SegmentCount > 5 || l.Texts.Count > 0))
                {
                    bestDoor = l;
                }
            }

            // Ścianki działowe na osobnej warstwie to nie ściany zewnętrzne, więc wybiera się je tylko w ostateczności
            bestWall = result.Layers.Where(l => WallRegex.IsMatch(l.Name) && l.SegmentCount > 10)
                .OrderBy(l => PartitionRegex.IsMatch(l.Name)).FirstOrDefault();

            // Level 2: Geometric heuristics fallback if semantic matching didn't find all
            if (bestWall == null)
            {
                // Walls typically have many long parallel segments
                bestWall = result.Layers
                    .OrderByDescending(l => ScoreLayerAsWall(l))
                    .FirstOrDefault();
            }

            if (bestWindow == null)
            {
                bestWindow = result.Layers
                    .Where(l => l != bestWall && l != bestDoor)
                    .OrderByDescending(l => l.SegmentCount)
                    .FirstOrDefault();
            }

            if (bestDoor == null)
            {
                bestDoor = result.Layers
                    .Where(l => l != bestWall && l != bestWindow && l.Texts.Any(t => t.StartsWith("D") || t.Contains("200")))
                    .FirstOrDefault();
            }

            result.RecommendedWallLayer = bestWall?.Tag ?? "";
            result.RecommendedWindowLayer = bestWindow?.Tag ?? "";
            result.RecommendedDoorLayer = bestDoor?.Tag ?? "";
        }

        private static double ScoreLayerAsWall(CadLayerInfo layer)
        {
            if (layer.SegmentCount < 4) return 0;
            // Check for parallel segments
            double parallelPairs = 0;
            var segs = layer.Segments.Take(100).ToList();
            for (int i = 0; i < segs.Count; i++)
            {
                for (int j = i + 1; j < segs.Count; j++)
                {
                    var s1 = segs[i];
                    var s2 = segs[j];
                    bool s1H = Math.Abs(s1.Y2 - s1.Y1) < 2.0;
                    bool s2H = Math.Abs(s2.Y2 - s2.Y1) < 2.0;
                    bool s1V = Math.Abs(s1.X2 - s1.X1) < 2.0;
                    bool s2V = Math.Abs(s2.X2 - s2.X1) < 2.0;

                    if (s1H && s2H)
                    {
                        double dist = Math.Abs(s1.Y1 - s2.Y1);
                        if (dist > 10 && dist < 400) parallelPairs++;
                    }
                    else if (s1V && s2V)
                    {
                        double dist = Math.Abs(s1.X1 - s2.X1);
                        if (dist > 10 && dist < 400) parallelPairs++;
                    }
                }
            }
            return parallelPairs * Math.Log(layer.SegmentCount + 1);
        }

        private static void DetermineScaleFactor(CadPdfResult result, string fullContent)
        {
            // 1. Search for scale specification in text across the drawing (e.g. "SKALA 1:100", "1:50", "1:75", "1:200", "1:20", "1:500")
            double scaleRatio = 100.0;
            string detectedScale = "1:100";
            var scaleTextMatch = Regex.Match(fullContent, @"(?:skala|scale)?\s*1\s*:\s*([0-9]{2,3})", RegexOptions.IgnoreCase);
            if (scaleTextMatch.Success && double.TryParse(scaleTextMatch.Groups[1].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out double parsedRatio) && parsedRatio >= 10 && parsedRatio <= 1000)
            {
                scaleRatio = parsedRatio;
                detectedScale = $"1:{scaleRatio:0}";
            }

            // 2. 1 m w skali 1:N to (1000 / N) mm na papierze; współrzędne są już w jednostkach CadUnitPt
            double ptPerMeter = (1000.0 / scaleRatio) / 25.4 * 72.0;
            result.UnitsPerMeter = ptPerMeter / CadUnitPt;
            result.ScaleFactor = 1.0 / result.UnitsPerMeter;
            result.DetectedScale = detectedScale;
            result.DetectedScaleRatio = scaleRatio;
        }

        private static string GenerateSvg(CadPdfResult result)
        {
            var sb = new StringBuilder();
            double w = Math.Max(100, result.BoundsMaxX - result.BoundsMinX);
            double h = Math.Max(100, result.BoundsMaxY - result.BoundsMinY);
            double pad = Math.Max(w, h) * 0.05;

            double vx = result.BoundsMinX - pad;
            double vy = result.BoundsMinY - pad;
            double vw = w + pad * 2;
            double vh = h + pad * 2;
            double maxYPad = result.BoundsMaxY + pad;

            sb.AppendFormat(CultureInfo.InvariantCulture,
                "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {0:F1} {1:F1}\" width=\"{0:F1}\" height=\"{1:F1}\">\n",
                vw, vh);
            sb.AppendFormat(CultureInfo.InvariantCulture,
                "  <rect x=\"0\" y=\"0\" width=\"{0:F1}\" height=\"{1:F1}\" fill=\"#ffffff\" />\n",
                vw, vh);

            // Draw layers
            foreach (var l in result.Layers)
            {
                string color = "#cccccc";
                double strokeW = 1.0;

                if (l.Tag == result.RecommendedWallLayer) { color = "#000000"; strokeW = 3.5; }
                else if (l.Tag == result.RecommendedWindowLayer) { color = "#1971c2"; strokeW = 1.8; }
                else if (l.Tag == result.RecommendedDoorLayer) { color = "#d9480f"; strokeW = 1.8; }
                else if (l.Name.Contains("wymiar") || l.Name.Contains("dim")) { color = "#868e96"; strokeW = 0.8; }

                sb.AppendFormat(CultureInfo.InvariantCulture,
                    "  <g id=\"{0}\" stroke=\"{1}\" stroke-width=\"{2:F1}\" fill=\"none\">\n",
                    l.Tag, color, strokeW);

                foreach (var seg in l.Segments)
                {
                    double sx1 = seg.X1 - vx;
                    double sy1 = maxYPad - seg.Y1;
                    double sx2 = seg.X2 - vx;
                    double sy2 = maxYPad - seg.Y2;

                    sb.AppendFormat(CultureInfo.InvariantCulture,
                        "    <line x1=\"{0:F1}\" y1=\"{1:F1}\" x2=\"{2:F1}\" y2=\"{3:F1}\" />\n",
                        sx1, sy1, sx2, sy2);
                }
                sb.Append("  </g>\n");
            }

            sb.Append("</svg>");
            return sb.ToString();
        }

        // ------------------------------------------------------------------
        // Interpreter strumienia rysunkowego PDF
        // ------------------------------------------------------------------

        // Wszystkie współrzędne trafiają do wspólnego układu: punkty PDF / CadUnitPt (typowa jednostka wydruków CAD).
        // Dzięki temu skala nie zależy od tego, jaką macierzą program CAD zapisał arkusz.
        private const double CadUnitPt = 0.12;
        private const int CurveSteps = 8;

        private struct Matrix
        {
            public double A, B, C, D, E, F;
            public static Matrix Identity => new() { A = 1, D = 1 };

            // Zwraca: najpierw m, potem bieżąca macierz (zgodnie z operatorem cm)
            public readonly Matrix Prepend(Matrix m) => new()
            {
                A = m.A * A + m.B * C,
                B = m.A * B + m.B * D,
                C = m.C * A + m.D * C,
                D = m.C * B + m.D * D,
                E = m.E * A + m.F * C + E,
                F = m.E * B + m.F * D + F
            };

            public readonly (double x, double y) Apply(double x, double y) =>
                (Math.Round((A * x + C * y + E) / CadUnitPt, 2), Math.Round((B * x + D * y + F) / CadUnitPt, 2));
        }

        private sealed class GraphicsState
        {
            public Matrix Ctm = Matrix.Identity;
            public string Font = "";
            public readonly Stack<(Matrix ctm, string font)> Saved = new();
            public readonly List<string?> MarkedContent = new();
        }

        private static void InterpretContent(string src, GraphicsState gs, Func<string, CadLayerInfo> getLayer,
            Dictionary<string, Dictionary<int, string>> fonts)
        {
            var operands = new List<object>(); // double, string (nazwa z '/'), PdfText
            var path = new List<CadSegment>();
            double curX = 0, curY = 0, startX = 0, startY = 0; // układ użytkownika
            Matrix textMatrix = Matrix.Identity, lineMatrix = Matrix.Identity;
            double leading = 0;
            int pos = 0;

            double Num(int fromEnd) => operands.Count >= fromEnd && operands[^fromEnd] is double d ? d : 0;

            void AddLine(double x, double y)
            {
                var p1 = gs.Ctm.Apply(curX, curY);
                var p2 = gs.Ctm.Apply(x, y);
                path.Add(new CadSegment { X1 = p1.x, Y1 = p1.y, X2 = p2.x, Y2 = p2.y });
                curX = x; curY = y;
            }

            void AddCurve(double x1, double y1, double x2, double y2, double x3, double y3)
            {
                double x0 = curX, y0 = curY;
                for (int i = 1; i <= CurveSteps; i++)
                {
                    double t = (double)i / CurveSteps, u = 1 - t;
                    AddLine(
                        u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
                        u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3);
                }
            }

            void ClosePath()
            {
                if (Math.Abs(curX - startX) > 1e-4 || Math.Abs(curY - startY) > 1e-4) AddLine(startX, startY);
            }

            CadLayerInfo? CurrentLayer()
            {
                for (int i = gs.MarkedContent.Count - 1; i >= 0; i--)
                {
                    if (gs.MarkedContent[i] is string tag) return getLayer(tag);
                }
                return null;
            }

            void PaintPath()
            {
                var layer = path.Count > 0 ? CurrentLayer() : null;
                if (layer != null)
                {
                    foreach (var seg in path)
                    {
                        layer.Segments.Add(seg);
                        UpdateBounds(layer, seg.X1, seg.Y1);
                        UpdateBounds(layer, seg.X2, seg.Y2);
                    }
                    layer.SegmentCount = layer.Segments.Count;
                }
                path.Clear();
            }

            void ShowText(string text)
            {
                string str = (fonts.TryGetValue(gs.Font, out var map) ? PdfFontMap.Decode(text, map) : PlainText(text)).Trim();
                var layer = str.Length > 0 ? CurrentLayer() : null;
                if (layer == null) return;
                var p = gs.Ctm.Prepend(textMatrix).Apply(0, 0);
                layer.Texts.Add(str);
                layer.TextItems.Add(new CadTextItem { Text = str, X = p.x, Y = p.y });
            }

            void NextLine(double tx, double ty)
            {
                lineMatrix = lineMatrix.Prepend(new Matrix { A = 1, D = 1, E = tx, F = ty });
                textMatrix = lineMatrix;
            }

            while (ReadToken(src, ref pos, out object? tok))
            {
                if (tok is not PdfOperator op)
                {
                    operands.Add(tok!);
                    continue;
                }

                switch (op.Name)
                {
                    case "q": gs.Saved.Push((gs.Ctm, gs.Font)); break;
                    case "Q": if (gs.Saved.Count > 0) (gs.Ctm, gs.Font) = gs.Saved.Pop(); break;
                    case "cm":
                        if (operands.Count >= 6)
                            gs.Ctm = gs.Ctm.Prepend(new Matrix { A = Num(6), B = Num(5), C = Num(4), D = Num(3), E = Num(2), F = Num(1) });
                        break;

                    case "BDC":
                        gs.MarkedContent.Add(operands.Count >= 2 && operands[^2] is string kind && kind == "/OC" && operands[^1] is string tag
                            ? tag.Substring(1) : null);
                        break;
                    case "BMC": gs.MarkedContent.Add(null); break;
                    case "EMC": if (gs.MarkedContent.Count > 0) gs.MarkedContent.RemoveAt(gs.MarkedContent.Count - 1); break;

                    case "m": curX = startX = Num(2); curY = startY = Num(1); break;
                    case "l": AddLine(Num(2), Num(1)); break;
                    case "c": AddCurve(Num(6), Num(5), Num(4), Num(3), Num(2), Num(1)); break;
                    case "v": AddCurve(curX, curY, Num(4), Num(3), Num(2), Num(1)); break;
                    case "y": AddCurve(Num(4), Num(3), Num(2), Num(1), Num(2), Num(1)); break;
                    case "h": ClosePath(); break;
                    case "re":
                        {
                            double x = Num(4), y = Num(3), w = Num(2), h = Num(1);
                            curX = startX = x; curY = startY = y;
                            AddLine(x + w, y); AddLine(x + w, y + h); AddLine(x, y + h); AddLine(x, y);
                            break;
                        }

                    case "S": case "f": case "F": case "f*": case "B": case "B*": PaintPath(); break;
                    case "s": case "b": case "b*": ClosePath(); PaintPath(); break;
                    case "n": path.Clear(); break; // ścieżka przycinania, niewidoczna na rysunku

                    case "Tf": if (operands.Count >= 2 && operands[^2] is string font) gs.Font = font; break;
                    case "BT": textMatrix = lineMatrix = Matrix.Identity; break;
                    case "Tm": textMatrix = lineMatrix = new Matrix { A = Num(6), B = Num(5), C = Num(4), D = Num(3), E = Num(2), F = Num(1) }; break;
                    case "Td": NextLine(Num(2), Num(1)); break;
                    case "TD": leading = -Num(1); NextLine(Num(2), Num(1)); break;
                    case "TL": leading = Num(1); break;
                    case "T*": NextLine(0, -leading); break;
                    case "'": case "\"": NextLine(0, -leading); ShowText(JoinText(operands)); break;
                    case "Tj": case "TJ": ShowText(JoinText(operands)); break;

                    case "ID":
                        {
                            // Obraz osadzony w strumieniu: pomiń dane binarne
                            int end = src.IndexOf("EI", pos, StringComparison.Ordinal);
                            while (end >= 0 && !(char.IsWhiteSpace(src[end - 1]) && (end + 2 >= src.Length || char.IsWhiteSpace(src[end + 2]))))
                                end = src.IndexOf("EI", end + 2, StringComparison.Ordinal);
                            pos = end < 0 ? src.Length : end + 2;
                            break;
                        }
                }
                operands.Clear();
            }
        }

        private sealed record PdfOperator(string Name);
        private sealed record PdfText(string Value);

        private static string JoinText(List<object> operands) =>
            string.Concat(operands.OfType<PdfText>().Select(t => t.Value));

        /// <summary>Tekst czcionki prostej: jeden bajt to jeden znak, znaki sterujące są odstępami.</summary>
        private static string PlainText(string bytes) =>
            Regex.Replace(bytes.Replace("\0", ""), @"[\x01-\x1F]", " ");

        private static bool IsDelimiter(char c) => c is '(' or ')' or '<' or '>' or '[' or ']' or '{' or '}' or '/' or '%';
        private static bool IsPdfSpace(char c) => c is ' ' or '\n' or '\r' or '\t' or '\f' or '\0';

        // Nawiasy tablic i słowników są pomijane: ich elementy trafiają wprost na listę operandów
        private static bool ReadToken(string s, ref int pos, out object? token)
        {
            token = null;
            while (pos < s.Length)
            {
                char c = s[pos];
                if (IsPdfSpace(c) || c is '[' or ']' or '{' or '}' or ')' or '>') { pos++; continue; }
                if (c == '%') { while (pos < s.Length && s[pos] is not ('\n' or '\r')) pos++; continue; }
                if (c == '(') { token = new PdfText(ReadLiteralString(s, ref pos)); return true; }
                if (c == '<')
                {
                    if (pos + 1 < s.Length && s[pos + 1] == '<') { pos += 2; continue; }
                    token = new PdfText(ReadHexString(s, ref pos));
                    return true;
                }

                int start = pos++;
                while (pos < s.Length && !IsPdfSpace(s[pos]) && !IsDelimiter(s[pos])) pos++;
                var word = s.AsSpan(start, pos - start);
                if (c == '/') token = word.ToString();
                else if ((char.IsAsciiDigit(c) || c is '-' or '+' or '.') &&
                         double.TryParse(word, NumberStyles.Float, CultureInfo.InvariantCulture, out double num)) token = num;
                else token = new PdfOperator(word.ToString());
                return true;
            }
            return false;
        }

        private static string ReadLiteralString(string s, ref int pos)
        {
            var sb = new StringBuilder();
            int depth = 0;
            for (; pos < s.Length; pos++)
            {
                char c = s[pos];
                if (c == '\\' && pos + 1 < s.Length)
                {
                    char e = s[++pos];
                    if (e is >= '0' and <= '7')
                    {
                        int code = 0, n = 0;
                        while (n < 3 && pos < s.Length && s[pos] is >= '0' and <= '7') { code = code * 8 + (s[pos] - '0'); pos++; n++; }
                        pos--;
                        sb.Append((char)(code & 0xFF));
                    }
                    else if (e == 'n') sb.Append('\n');
                    else if (e == 'r') sb.Append('\r');
                    else if (e == 't') sb.Append('\t');
                    else if (e == 'b') sb.Append('\b');
                    else if (e == 'f') sb.Append('\f');
                    else if (e is not ('\n' or '\r')) sb.Append(e);
                    continue;
                }
                if (c == '(') { if (depth++ > 0) sb.Append(c); continue; }
                if (c == ')') { if (--depth == 0) { pos++; break; } }
                sb.Append(c);
            }
            return sb.ToString();
        }

        private static string ReadHexString(string s, ref int pos)
        {
            var sb = new StringBuilder();
            int hi = -1;
            for (pos++; pos < s.Length && s[pos] != '>'; pos++)
            {
                if (!char.IsAsciiHexDigit(s[pos])) continue;
                int v = Convert.ToInt32(s[pos].ToString(), 16);
                if (hi < 0) hi = v;
                else { sb.Append((char)(hi * 16 + v)); hi = -1; }
            }
            pos++;
            return sb.ToString();
        }

        private static void UpdateBounds(CadLayerInfo layer, double x, double y)
        {
            layer.PointCount++;
            layer.MinX = Math.Min(layer.MinX, x);
            layer.MaxX = Math.Max(layer.MaxX, x);
            layer.MinY = Math.Min(layer.MinY, y);
            layer.MaxY = Math.Max(layer.MaxY, y);
        }

        private static string UnescapePdfString(string s)
        {
            return s.Replace(@"\ ", " ")
                    .Replace(@"\(", "(")
                    .Replace(@"\)", ")")
                    .Replace(@"\\", @"\")
                    .Replace(@"\/", "/");
        }

        private static string DecodeHexString(string hex)
        {
            hex = Regex.Replace(hex, @"\s", "");
            if (hex.Length % 2 == 1) hex += "0";
            byte[] bytes = Convert.FromHexString(hex);
            return bytes.Length >= 2 && bytes[0] == 0xFE && bytes[1] == 0xFF
                ? System.Text.Encoding.BigEndianUnicode.GetString(bytes, 2, bytes.Length - 2)
                : System.Text.Encoding.Latin1.GetString(bytes);
        }

        private static byte[]? DecompressZlib(byte[] data)
        {
            try
            {
                using var inMs = new MemoryStream(data);
                using var zlib = new ZLibStream(inMs, CompressionMode.Decompress);
                using var outMs = new MemoryStream();
                zlib.CopyTo(outMs);
                return outMs.ToArray();
            }
            catch
            {
                // Fallback: try raw DeflateStream if zlib header is absent
                try
                {
                    using var inMs = new MemoryStream(data);
                    using var def = new DeflateStream(inMs, CompressionMode.Decompress);
                    using var outMs = new MemoryStream();
                    def.CopyTo(outMs);
                    return outMs.ToArray();
                }
                catch
                {
                    return null;
                }
            }
        }
    }
}
