using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace HomeBuilderStandalone
{
    /// <summary>
    /// Znaki czcionek złożonych (Type0), w których tekst zapisany jest numerami znaków, a nie literami.
    /// Tabela pochodzi z /ToUnicode albo z tabeli cmap osadzonej czcionki TrueType.
    /// </summary>
    internal static class PdfFontMap
    {
        /// <summary>Nazwa czcionki w zasobach (np. "/F2") → tabela kod → znaki. Czcionek prostych tu nie ma.</summary>
        public static Dictionary<string, Dictionary<int, string>> Read(string rawPdf, byte[] pdfBytes, Func<byte[], byte[]?> decompress)
        {
            var fonts = new Dictionary<string, Dictionary<int, string>>();
            var byId = new Dictionary<string, Dictionary<int, string>?>();
            foreach (Match resources in Regex.Matches(rawPdf, @"/Font\s*<<\s*((?:/[^\s/<>\[\]()]+\s+\d+\s+\d+\s+R\s*)+)>>"))
            {
                foreach (Match font in Regex.Matches(resources.Groups[1].Value, @"(/[^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R"))
                {
                    string id = font.Groups[2].Value;
                    if (!byId.TryGetValue(id, out var map)) byId[id] = map = ReadFont(id, rawPdf, pdfBytes, decompress);
                    if (map != null) fonts[font.Groups[1].Value] = map;
                }
            }
            return fonts;
        }

        /// <summary>Kody dwubajtowe na tekst. Znaki spoza tabeli: "?".</summary>
        public static string Decode(string bytes, Dictionary<int, string> map)
        {
            var sb = new StringBuilder();
            for (int i = 0; i + 1 < bytes.Length; i += 2)
            {
                int code = (bytes[i] << 8) | bytes[i + 1];
                sb.Append(map.TryGetValue(code, out string? text) ? text : "?");
            }
            return sb.ToString();
        }

        private static Dictionary<int, string>? ReadFont(string id, string raw, byte[] pdf, Func<byte[], byte[]?> decompress)
        {
            string dict = ObjectText(id, raw);
            if (!Regex.IsMatch(dict, @"/Subtype\s*/Type0\b")) return null;

            byte[]? toUnicode = Reference(dict, "ToUnicode") is string cmapId ? StreamOf(cmapId, raw, pdf, decompress) : null;
            if (toUnicode != null && ParseToUnicode(Encoding.Latin1.GetString(toUnicode)) is { Count: > 0 } direct) return direct;

            // Opis czcionki bywa zapisany wprost albo w osobnym obiekcie (tablica lub słownik)
            string descendant = dict;
            for (int depth = 0; depth < 2 && Reference(descendant, "FontDescriptor") == null; depth++)
            {
                var next = Regex.Match(descendant, depth == 0 ? @"/DescendantFonts\s*\[?\s*(\d+)\s+\d+\s+R" : @"(\d+)\s+\d+\s+R");
                if (!next.Success) break;
                descendant = ObjectText(next.Groups[1].Value, raw);
            }
            byte[]? file = Reference(descendant, "FontDescriptor") is string descriptorId
                && Reference(ObjectText(descriptorId, raw), "FontFile2") is string fileId ? StreamOf(fileId, raw, pdf, decompress) : null;
            if (file != null && ParseTrueType(file) is { Count: > 0 } glyphs) return glyphs;

            // Bez tabeli: popularne czcionki Windows mają litery łacińskie przesunięte o 29, reszta zostaje nieczytelna
            var shifted = new Dictionary<int, string>();
            for (int code = 3; code <= 97; code++) shifted[code] = ((char)(code + 29)).ToString();
            return shifted;
        }

        private static string? Reference(string dict, string key)
        {
            var m = Regex.Match(dict, $@"/{key}\s+(\d+)\s+\d+\s+R");
            return m.Success ? m.Groups[1].Value : null;
        }

        private static int ObjectStart(string id, string raw)
        {
            // Po aktualizacji pliku ten sam obiekt występuje kilka razy, obowiązuje ostatni
            var found = Regex.Matches(raw, $@"(?<!\d){id}\s+\d+\s+obj\b");
            return found.Count > 0 ? found[^1].Index + found[^1].Length : -1;
        }

        private static string ObjectText(string id, string raw)
        {
            int start = ObjectStart(id, raw);
            if (start < 0) return "";
            var end = new Regex(@"\bstream\r?\n|\bendobj\b").Match(raw, start);
            return raw.Substring(start, (end.Success ? end.Index : raw.Length) - start);
        }

        private static byte[]? StreamOf(string id, string raw, byte[] pdf, Func<byte[], byte[]?> decompress)
        {
            int start = ObjectStart(id, raw);
            if (start < 0) return null;
            var open = new Regex(@"\b(?:stream\r?\n|endobj\b)").Match(raw, start);
            if (!open.Success || open.Value.StartsWith("endobj", StringComparison.Ordinal)) return null;
            int from = open.Index + open.Length, to = raw.IndexOf("endstream", from, StringComparison.Ordinal);
            if (to < 0) return null;
            byte[] data = pdf[from..to];
            return raw.Substring(start, open.Index - start).Contains("/FlateDecode") ? decompress(data) : data;
        }

        private static string HexText(string hex)
        {
            var sb = new StringBuilder();
            for (int i = 0; i + 4 <= hex.Length; i += 4) sb.Append((char)int.Parse(hex.AsSpan(i, 4), NumberStyles.HexNumber));
            return sb.ToString();
        }

        private static Dictionary<int, string> ParseToUnicode(string cmap)
        {
            var map = new Dictionary<int, string>();
            int Hex(string s) => int.Parse(s, NumberStyles.HexNumber);
            foreach (Match block in Regex.Matches(cmap, @"beginbfchar(.*?)endbfchar", RegexOptions.Singleline))
                foreach (Match m in Regex.Matches(block.Groups[1].Value, @"<([0-9A-Fa-f]{1,4})>\s*<([0-9A-Fa-f]+)>"))
                    map[Hex(m.Groups[1].Value)] = HexText(m.Groups[2].Value);
            foreach (Match block in Regex.Matches(cmap, @"beginbfrange(.*?)endbfrange", RegexOptions.Singleline))
            {
                foreach (Match m in Regex.Matches(block.Groups[1].Value, @"<([0-9A-Fa-f]{1,4})>\s*<([0-9A-Fa-f]{1,4})>\s*(?:<([0-9A-Fa-f]+)>|\[(.*?)\])", RegexOptions.Singleline))
                {
                    int first = Hex(m.Groups[1].Value), last = Hex(m.Groups[2].Value);
                    var list = Regex.Matches(m.Groups[4].Value, @"<([0-9A-Fa-f]+)>");
                    string start = m.Groups[3].Success ? HexText(m.Groups[3].Value) : "";
                    for (int code = first; code <= last; code++)
                    {
                        int i = code - first;
                        if (start.Length > 0) map[code] = start[..^1] + (char)(start[^1] + i);
                        else if (i < list.Count) map[code] = HexText(list[i].Groups[1].Value);
                    }
                }
            }
            return map;
        }

        /// <summary>Odwraca tabelę cmap (znak → numer) osadzonej czcionki.</summary>
        private static Dictionary<int, string> ParseTrueType(byte[] font)
        {
            var map = new Dictionary<int, string>();
            int U16(int at) => at + 2 <= font.Length ? (font[at] << 8) | font[at + 1] : 0;
            int U32(int at) => (U16(at) << 16) | U16(at + 2);

            int cmap = -1;
            for (int i = 0; i < U16(4); i++)
                if (Encoding.ASCII.GetString(font, 12 + 16 * i, 4) == "cmap") cmap = U32(12 + 16 * i + 8);
            if (cmap < 0) return map;

            for (int i = 0; i < U16(cmap + 2); i++)
            {
                int record = cmap + 4 + 8 * i, platform = U16(record), encoding = U16(record + 2), table = cmap + U32(record + 4);
                if (!(platform == 0 || (platform == 3 && encoding == 1)) || U16(table) != 4) continue; // Unicode, format 4

                int count = U16(table + 6) / 2, ends = table + 14, starts = ends + 2 * count + 2, deltas = starts + 2 * count, offsets = deltas + 2 * count;
                for (int s = 0; s < count; s++)
                {
                    int first = U16(starts + 2 * s), last = U16(ends + 2 * s), delta = U16(deltas + 2 * s), offset = U16(offsets + 2 * s);
                    for (int ch = first; ch <= last && ch < 0xFFFF; ch++)
                    {
                        int glyph = offset == 0 ? ch : U16(offsets + 2 * s + offset + 2 * (ch - first));
                        if (glyph != 0 || offset == 0) glyph = (glyph + delta) & 0xFFFF;
                        if (glyph != 0) map.TryAdd(glyph, ((char)ch).ToString());
                    }
                }
                return map;
            }
            return map;
        }
    }
}
