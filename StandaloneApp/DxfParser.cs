using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

namespace HomeBuilderStandalone
{
    /// <summary>
    /// Czytnik rysunku DXF (tekstowego) do tego samego wyniku co PdfCadParser, żeby rzut przeszedł przez okno Auto-BIM.
    /// Współrzędne trafiają do układu „papieru w skali 1:100” (jednostki PDF / 0,12), więc dalsza obróbka się nie zmienia.
    /// Obsługiwane: LINE, LWPOLYLINE, POLYLINE/VERTEX, ARC, CIRCLE, ELLIPSE, SPLINE (łamana przez punkty), TEXT, MTEXT, INSERT z blokami.
    /// </summary>
    public static class DxfParser
    {
        private const double UnitsPerRealMm = 236.2205 / 1000.0; // jednostki rysunku 1:100 na milimetr w naturze
        private const int ArcSteps = 24;                         // odcinków na pełny okrąg
        private const int MaxBlockDepth = 8;

        private sealed record Pair(int Code, string Value);

        private sealed class Entity
        {
            public string Type = "";
            public string Layer = "0";
            public List<Pair> Pairs = new();
            public List<Entity> Vertices = new(); // dla POLYLINE
            public string Get(int code, string fallback = "") => Pairs.FirstOrDefault(p => p.Code == code)?.Value ?? fallback;
            public double Num(int code, double fallback = 0) =>
                double.TryParse(Get(code, ""), NumberStyles.Float, CultureInfo.InvariantCulture, out double v) ? v : fallback;
        }

        private readonly struct Xf
        {
            public readonly double A, B, C, D, E, F; // x' = A x + B y + E, y' = C x + D y + F
            public Xf(double a, double b, double c, double d, double e, double f) { A = a; B = b; C = c; D = d; E = e; F = f; }
            public static Xf Identity => new(1, 0, 0, 1, 0, 0);
            public (double x, double y) Apply(double x, double y) => (A * x + B * y + E, C * x + D * y + F);
            /// <summary>Najpierw other, potem this.</summary>
            public Xf Then(Xf outer) => new(
                outer.A * A + outer.B * C, outer.A * B + outer.B * D,
                outer.C * A + outer.D * C, outer.C * B + outer.D * D,
                outer.A * E + outer.B * F + outer.E, outer.C * E + outer.D * F + outer.F);
            public double Scale => Math.Sqrt(Math.Abs(A * D - B * C));
        }

        public static CadPdfResult Parse(byte[] bytes, string fileName, Action<int, string, string>? onProgress = null)
        {
            var result = new CadPdfResult { FileName = fileName };
            try
            {
                onProgress?.Invoke(10, "Odczyt pliku DXF", "Czytanie sekcji nagłówka, bloków i elementów...");
                var pairs = ReadPairs(DecodeText(bytes));
                double unitMm = UnitToMm(pairs);
                var (blocks, entities) = ReadSections(pairs);
                if (entities.Count == 0) { result.ErrorMessage = "Plik DXF nie zawiera elementów rysunku (sekcja ENTITIES jest pusta)."; return result; }

                onProgress?.Invoke(35, "Rozkładanie elementów", $"Elementów: {entities.Count}, bloków: {blocks.Count}...");
                double k = unitMm * UnitsPerRealMm;
                var layers = new Dictionary<string, CadLayerInfo>(StringComparer.OrdinalIgnoreCase);
                var texts = new StringBuilder();
                CadLayerInfo LayerOf(string name)
                {
                    if (!layers.TryGetValue(name, out var layer))
                    {
                        layer = new CadLayerInfo { Tag = name, Name = name, MinX = double.MaxValue, MaxX = double.MinValue, MinY = double.MaxValue, MaxY = double.MinValue };
                        layers[name] = layer;
                    }
                    return layer;
                }
                var root = new Xf(k, 0, 0, k, 0, 0);
                foreach (var e in entities) Emit(e, root, null, blocks, LayerOf, texts, 0);

                result.Layers = layers.Values.Where(l => l.SegmentCount > 0 || l.Texts.Count > 0).OrderByDescending(l => l.SegmentCount).ToList();
                if (result.Layers.All(l => l.SegmentCount == 0))
                {
                    result.ErrorMessage = "Nie znaleziono linii w pliku DXF (obsługiwane są linie, polilinie, łuki, okręgi i bloki).";
                    return result;
                }
                result.MediaBoxWidth = 1191;
                result.MediaBoxHeight = 842;
                // Skala jest stała: współrzędne przeliczono tak, jakby rysunek był w 1:100
                PdfCadParser.FinishResult(result, "1:100\n" + texts, onProgress);
                AppLogger.Info("DXF", $"Wczytano '{fileName}': jednostka {unitMm} mm, warstw {result.Layers.Count}, odcinków {result.Layers.Sum(l => l.SegmentCount)}.");
                return result;
            }
            catch (Exception ex)
            {
                AppLogger.Error("DXF", $"Błąd czytania '{fileName}'", ex);
                result.Success = false;
                result.ErrorMessage = $"Błąd czytania pliku DXF: {ex.Message}";
                return result;
            }
        }

        private static string DecodeText(byte[] bytes)
        {
            if (bytes.Length > 22 && Encoding.ASCII.GetString(bytes, 0, 22).StartsWith("AutoCAD Binary DXF"))
                throw new InvalidOperationException("binarny DXF nie jest obsługiwany, zapisz rysunek jako DXF tekstowy (ASCII)");
            // Nowe pliki są w UTF-8, stare w stronie kodowej Windows; niepoprawny UTF-8 oznacza starą
            try { return new UTF8Encoding(false, true).GetString(bytes); }
            catch (DecoderFallbackException)
            {
                Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);
                return Encoding.GetEncoding(1250).GetString(bytes);
            }
        }

        private static List<Pair> ReadPairs(string text)
        {
            var lines = text.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n');
            var pairs = new List<Pair>(lines.Length / 2);
            for (int i = 0; i + 1 < lines.Length; i += 2)
            {
                if (!int.TryParse(lines[i].Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out int code)) continue;
                pairs.Add(new Pair(code, lines[i + 1].TrimEnd()));
            }
            return pairs;
        }

        /// <summary>$INSUNITS: 1 cal, 2 stopa, 4 mm, 5 cm, 6 m; brak albo 0 to milimetry (typowe dla rysunków architektonicznych).</summary>
        private static double UnitToMm(List<Pair> pairs)
        {
            int i = pairs.FindIndex(p => p.Code == 9 && p.Value.Trim() == "$INSUNITS");
            int units = i >= 0 && i + 1 < pairs.Count && int.TryParse(pairs[i + 1].Value.Trim(), out int u) ? u : 4;
            return units switch { 1 => 25.4, 2 => 304.8, 5 => 10, 6 => 1000, 14 => 100, _ => 1 };
        }

        private static (Dictionary<string, List<Entity>> blocks, List<Entity> entities) ReadSections(List<Pair> pairs)
        {
            var blocks = new Dictionary<string, List<Entity>>(StringComparer.OrdinalIgnoreCase);
            var entities = new List<Entity>();
            string section = "";
            List<Entity>? target = null;
            Entity? current = null, polyline = null;
            for (int i = 0; i < pairs.Count; i++)
            {
                var p = pairs[i];
                if (p.Code == 0)
                {
                    string type = p.Value.Trim();
                    if (type == "SECTION") { section = i + 1 < pairs.Count ? pairs[i + 1].Value.Trim() : ""; current = null; target = section == "ENTITIES" ? entities : null; continue; }
                    if (type == "ENDSEC") { section = ""; current = null; target = null; continue; }
                    if (section == "BLOCKS" && type == "BLOCK")
                    {
                        string name = "";
                        for (int j = i + 1; j < pairs.Count && pairs[j].Code != 0; j++) if (pairs[j].Code == 2) { name = pairs[j].Value.Trim(); break; }
                        target = blocks[name] = new List<Entity>();
                        current = null;
                        continue;
                    }
                    if (section == "BLOCKS" && type == "ENDBLK") { target = null; current = null; continue; }
                    if (target == null) { current = null; continue; }
                    if (type == "VERTEX" && polyline != null) { current = new Entity { Type = type }; polyline.Vertices.Add(current); continue; }
                    if (type == "SEQEND") { polyline = null; current = null; continue; }
                    current = new Entity { Type = type };
                    target.Add(current);
                    polyline = type == "POLYLINE" ? current : null;
                    continue;
                }
                if (current == null) continue;
                if (p.Code == 8) current.Layer = p.Value.Trim();
                current.Pairs.Add(p);
            }
            return (blocks, entities);
        }

        private static void Emit(Entity e, Xf xf, string? insertLayer, Dictionary<string, List<Entity>> blocks, Func<string, CadLayerInfo> layerOf, StringBuilder texts, int depth)
        {
            // Elementy bloku na warstwie 0 przejmują warstwę wstawienia
            string layerName = e.Layer == "0" && insertLayer != null ? insertLayer : e.Layer;
            var layer = layerOf(layerName);
            void Seg(double x1, double y1, double x2, double y2)
            {
                var (ax, ay) = xf.Apply(x1, y1);
                var (bx, by) = xf.Apply(x2, y2);
                if (Math.Abs(ax - bx) < 1e-9 && Math.Abs(ay - by) < 1e-9) return;
                layer.Segments.Add(new CadSegment { X1 = ax, Y1 = ay, X2 = bx, Y2 = by });
                layer.SegmentCount++;
                Bounds(layer, ax, ay); Bounds(layer, bx, by);
            }
            void Arc(double cx, double cy, double r, double a0, double a1)
            {
                double sweep = a1 - a0;
                while (sweep <= 0) sweep += 2 * Math.PI;
                int n = Math.Max(2, (int)Math.Ceiling(ArcSteps * sweep / (2 * Math.PI)));
                for (int i = 0; i < n; i++)
                {
                    double t0 = a0 + sweep * i / n, t1 = a0 + sweep * (i + 1) / n;
                    Seg(cx + r * Math.Cos(t0), cy + r * Math.Sin(t0), cx + r * Math.Cos(t1), cy + r * Math.Sin(t1));
                }
            }
            void Poly(List<(double x, double y, double bulge)> pts, bool closed)
            {
                int count = closed ? pts.Count : pts.Count - 1;
                for (int i = 0; i < count; i++)
                {
                    var a = pts[i]; var b = pts[(i + 1) % pts.Count];
                    if (Math.Abs(a.bulge) < 1e-9) { Seg(a.x, a.y, b.x, b.y); continue; }
                    // Łuk z wybrzuszeniem: kąt środkowy 4·atan(bulge)
                    double theta = 4 * Math.Atan(a.bulge), chord = Math.Sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
                    double r = chord / (2 * Math.Sin(Math.Abs(theta) / 2)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
                    double h = Math.Sqrt(Math.Max(0, r * r - chord * chord / 4)) * Math.Sign(a.bulge) * (Math.Abs(theta) > Math.PI ? -1 : 1);
                    double cx = mx - h * (b.y - a.y) / chord, cy = my + h * (b.x - a.x) / chord;
                    double s = Math.Atan2(a.y - cy, a.x - cx), t = Math.Atan2(b.y - cy, b.x - cx);
                    if (a.bulge > 0) Arc(cx, cy, r, s, t); else Arc(cx, cy, r, t, s);
                }
            }
            switch (e.Type)
            {
                case "LINE":
                    Seg(e.Num(10), e.Num(20), e.Num(11), e.Num(21));
                    break;
                case "LWPOLYLINE":
                {
                    var pts = new List<(double, double, double)>();
                    double x = 0; bool hasX = false;
                    foreach (var p in e.Pairs)
                    {
                        double v = double.TryParse(p.Value, NumberStyles.Float, CultureInfo.InvariantCulture, out double d) ? d : 0;
                        if (p.Code == 10) { x = v; hasX = true; }
                        else if (p.Code == 20 && hasX) { pts.Add((x, v, 0)); hasX = false; }
                        else if (p.Code == 42 && pts.Count > 0) { var last = pts[^1]; pts[^1] = (last.Item1, last.Item2, v); }
                    }
                    if (pts.Count > 1) Poly(pts, ((int)e.Num(70) & 1) == 1);
                    break;
                }
                case "POLYLINE":
                {
                    var pts = e.Vertices.Where(v => ((int)v.Num(70) & 16) == 0).Select(v => (v.Num(10), v.Num(20), v.Num(42))).ToList();
                    if (pts.Count > 1) Poly(pts, ((int)e.Num(70) & 1) == 1);
                    break;
                }
                case "ARC":
                    Arc(e.Num(10), e.Num(20), e.Num(40), e.Num(50) * Math.PI / 180, e.Num(51) * Math.PI / 180);
                    break;
                case "CIRCLE":
                    Arc(e.Num(10), e.Num(20), e.Num(40), 0, 2 * Math.PI);
                    break;
                case "ELLIPSE":
                {
                    double cx = e.Num(10), cy = e.Num(20), mx = e.Num(11), my = e.Num(21), ratio = e.Num(40, 1), t0 = e.Num(41), t1 = e.Num(42, 2 * Math.PI);
                    double sweep = t1 - t0; while (sweep <= 0) sweep += 2 * Math.PI;
                    int n = Math.Max(4, (int)Math.Ceiling(ArcSteps * sweep / (2 * Math.PI)));
                    (double, double) At(double t) => (cx + mx * Math.Cos(t) - my * ratio * Math.Sin(t), cy + my * Math.Cos(t) + mx * ratio * Math.Sin(t));
                    for (int i = 0; i < n; i++) { var a = At(t0 + sweep * i / n); var b = At(t0 + sweep * (i + 1) / n); Seg(a.Item1, a.Item2, b.Item1, b.Item2); }
                    break;
                }
                case "SPLINE":
                {
                    // Łamana przez punkty dopasowania (11/21), a bez nich przez punkty kontrolne (10/20)
                    var fit = Points(e, 11, 21);
                    var pts = fit.Count > 1 ? fit : Points(e, 10, 20);
                    for (int i = 0; i + 1 < pts.Count; i++) Seg(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
                    break;
                }
                case "TEXT":
                case "MTEXT":
                {
                    string text = e.Type == "MTEXT" ? CleanMText(string.Concat(e.Pairs.Where(p => p.Code == 3).Select(p => p.Value)) + e.Get(1)) : e.Get(1);
                    text = Special(text).Trim();
                    if (text.Length == 0) break;
                    var (tx, ty) = xf.Apply(e.Num(10), e.Num(20));
                    layer.Texts.Add(text);
                    layer.TextItems.Add(new CadTextItem { Text = text, X = tx, Y = ty });
                    texts.AppendLine(text);
                    break;
                }
                case "INSERT":
                {
                    if (depth >= MaxBlockDepth || !blocks.TryGetValue(e.Get(2).Trim(), out var block)) break;
                    double sx = e.Num(41, 1), sy = e.Num(42, 1), rot = e.Num(50) * Math.PI / 180, cos = Math.Cos(rot), sin = Math.Sin(rot);
                    var local = new Xf(sx * cos, -sy * sin, sx * sin, sy * cos, e.Num(10), e.Num(20));
                    var full = local.Then(xf);
                    foreach (var child in block) Emit(child, full, layerName, blocks, layerOf, texts, depth + 1);
                    break;
                }
            }
        }

        private static List<(double x, double y)> Points(Entity e, int xCode, int yCode)
        {
            var list = new List<(double, double)>();
            double x = 0; bool hasX = false;
            foreach (var p in e.Pairs)
            {
                if (p.Code == xCode) { x = double.Parse(p.Value, CultureInfo.InvariantCulture); hasX = true; }
                else if (p.Code == yCode && hasX) { list.Add((x, double.Parse(p.Value, CultureInfo.InvariantCulture))); hasX = false; }
            }
            return list;
        }

        /// <summary>Tekst MTEXT bez kodów formatowania: \P to nowy wiersz, {\f...;} i podobne są usuwane.</summary>
        private static string CleanMText(string s)
        {
            s = s.Replace("\\P", " ").Replace("\\~", " ");
            s = Regex.Replace(s, @"\\[A-Za-z][^;\\{}]*;", "");
            s = Regex.Replace(s, @"\\S([^;]*)\^([^;]*);", "$1/$2");
            return s.Replace("{", "").Replace("}", "").Replace("\\\\", "\\");
        }

        /// <summary>Znaki zapisane kodami: \U+00B2 oraz %%c (średnica), %%d (stopień), %%p (plus-minus).</summary>
        private static string Special(string s)
        {
            s = Regex.Replace(s, @"\\U\+([0-9A-Fa-f]{4})", m => ((char)Convert.ToInt32(m.Groups[1].Value, 16)).ToString());
            return Regex.Replace(s, "%%([cdpCDP])", m => char.ToLowerInvariant(m.Groups[1].Value[0]) switch { 'c' => "Ø", 'd' => "°", _ => "±" });
        }

        private static void Bounds(CadLayerInfo l, double x, double y)
        {
            l.PointCount++;
            if (x < l.MinX) l.MinX = x; if (x > l.MaxX) l.MaxX = x;
            if (y < l.MinY) l.MinY = y; if (y > l.MaxY) l.MaxY = y;
        }
    }
}
