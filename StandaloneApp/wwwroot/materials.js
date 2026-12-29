// Materiały wykończeniowe: katalog, wzory w prawdziwych wymiarach, podział lica ściany na pola i przenoszenie wykończeń przy imporcie.
// Czyste funkcje bez DOM i Three.js (testy: tests/materials.test.mjs). Długości w metrach, rozmiary w katalogu w centymetrach.
// Wykończenie to { id, color, size?, turn?, layout?, joint?, jointColor?, laying? }: materiał z katalogu, kolor '#rrggbb', rozmiar, obrót o 90°, układ i fuga płytek oraz układ desek.

/** where: miejsca, do których materiał pasuje (klucze DEFAULT_FINISHES). */
export const MATERIALS = {
    plaster: { name: 'Tynk', group: 'Gładkie', where: ['facade', 'walls', 'trim', 'plinth'], color: '#f3f2ee', roughness: 0.82 },
    paint: { name: 'Farba', group: 'Gładkie', where: ['walls'], color: '#f3f2ee', roughness: 0.82 },
    boards: { name: 'Deska / lamele', group: 'Drewno', where: ['facade', 'walls', 'trim'], color: '#b9793f', roughness: 0.75, pattern: 'boards', sizes: ['6', '10', '14', '20'], size: '10' },
    planks: { name: 'Panele / deska podłogowa', group: 'Drewno', where: ['floors', 'walls'], color: '#b98b56', roughness: 0.5, pattern: 'planks', sizes: ['14x120', '19x129', '20x200', '7x50', '9x54', '12x60'], size: '19x129', laying: ['DECK', 'HERRINGBONE', 'CHEVRON'] },
    tiles: { name: 'Płytki', group: 'Kamień i ceramika', where: ['floors', 'walls', 'facade', 'plinth'], color: '#cfccc6', roughness: 0.35, pattern: 'grid', sizes: ['60x60', '120x60', '120x120', '80x80', '60x30', '30x30', '20x20', '30x10'], size: '60x60', layouts: ['GRID', 'BRICK', 'THIRD', 'HERRINGBONE'] },
    concrete: { name: 'Beton', group: 'Kamień i ceramika', where: ['facade', 'walls', 'floors', 'trim', 'plinth', 'paving', 'kerb'], color: '#a3a6a8', roughness: 0.88, pattern: 'slabs', sizes: ['bez podziału', '120x60', '120x260', '300x150'], size: 'bez podziału' },
    marble: { name: 'Marmur', group: 'Kamień i ceramika', where: ['floors', 'walls'], color: '#e9e7e2', roughness: 0.25, pattern: 'marble', sizes: ['60x60', '120x60', '120x260'], size: '120x60' },
    terrazzo: { name: 'Lastryko', group: 'Kamień i ceramika', where: ['floors', 'walls'], color: '#d8d4cb', roughness: 0.35, pattern: 'terrazzo' },
    microcement: { name: 'Mikrocement', group: 'Kamień i ceramika', where: ['floors', 'walls'], color: '#b5b1aa', roughness: 0.6 },
    brick: { name: 'Cegła', group: 'Kamień i ceramika', where: ['facade', 'walls', 'plinth'], color: '#a4553a', roughness: 0.9, pattern: 'brick', sizes: ['25x6.5', '24x7.1'], size: '25x6.5' },
    // Okładziny z bryłą (cladding.js): lico ściany ma kolor podkładu, a elementy kolor materiału. turn = poziomo.
    slats: { name: 'Lamele elewacyjne', group: 'Okładziny z bryłą', where: ['facade', 'walls'], color: '#9a6638', roughness: 0.7, relief: 'SLATS', backing: '#2a2622', sizes: ['4', '6', '8', '12'], size: '6' },
    seam: { name: 'Blacha na rąbek', group: 'Okładziny z bryłą', where: ['facade', 'walls'], color: '#3d4044', roughness: 0.45, metalness: 0.3, relief: 'SEAM', sizes: ['33', '50', '60'], size: '50' },
    panels: { name: 'Płyty elewacyjne', group: 'Okładziny z bryłą', where: ['facade', 'walls'], color: '#cfc8bd', roughness: 0.6, relief: 'PANELS', backing: '#4a4a4a', sizes: ['60x120', '120x240', '100x300'], size: '60x120' },
    rustic: { name: 'Tynk boniowany', group: 'Okładziny z bryłą', where: ['facade', 'walls'], color: '#e8e2d4', roughness: 0.85, relief: 'RUSTIC', backing: '#a3998a', sizes: ['20', '30', '40'], size: '30' },
    // Tapety: rozmiar to rapport (powtórzenie wzoru) w cm; wzór z przesunięciem o pół rapportu na sąsiednim brycie 53 cm
    stripes: { name: 'Tapeta w pasy', group: 'Tapety', where: ['walls'], color: '#c9d3cf', roughness: 0.85, pattern: 'stripes', sizes: ['5', '10', '20', '32'], size: '10' },
    motif: { name: 'Tapeta ze wzorem', group: 'Tapety', where: ['walls'], color: '#d8cdb8', roughness: 0.85, pattern: 'motif', sizes: ['26', '32', '53', '64'], size: '53' },
    carpet: { name: 'Wykładzina', group: 'Gładkie', where: ['floors'], color: '#8d8f94', roughness: 1 },
    rooftile: { name: 'Dachówka', group: 'Dach i blacha', where: ['roof'], color: '#3d434b', roughness: 0.7, metalness: 0.1, pattern: 'rooftile', sizes: ['30x34', '25x40'], size: '30x34' },
    metal: { name: 'Blacha na rąbek', group: 'Dach i blacha', where: ['roof', 'facade', 'trim'], color: '#3a3f46', roughness: 0.55, metalness: 0.2, pattern: 'seam', sizes: ['52', '33'], size: '52' },
    lacquer: { name: 'Lakier', group: 'Okna i drzwi', where: ['frames', 'doors', 'gates'], color: '#26292e', roughness: 0.4, metalness: 0.15 },
    veneer: { name: 'Okleina drewniana', group: 'Okna i drzwi', where: ['frames', 'doors', 'gates'], color: '#9c6b3b', roughness: 0.5 },
    paver: { name: 'Kostka', group: 'Nawierzchnie utwardzone', where: ['paving'], color: '#8f9498', roughness: 0.92, pattern: 'paver', sizes: ['20x10', '24x16', '20x20', '10x10'], size: '20x10' },
    herringbone: { name: 'Kostka w jodełkę', group: 'Nawierzchnie utwardzone', where: ['paving'], color: '#8f9498', roughness: 0.92, pattern: 'herringbone', sizes: ['20x10', '24x12'], size: '20x10' },
    pavingslab: { name: 'Płyty betonowe', group: 'Nawierzchnie utwardzone', where: ['paving'], color: '#b4b5b2', roughness: 0.9, pattern: 'slabs', sizes: ['40x40', '50x50', '60x60', '80x80', '100x100', '120x60', '60x30'], size: '60x60' },
    flagstone: { name: 'Kamień', group: 'Nawierzchnie utwardzone', where: ['paving'], color: '#a39b8c', roughness: 0.9, pattern: 'flagstone' },
    gravel: { name: 'Żwir', group: 'Nawierzchnie utwardzone', where: ['paving'], color: '#b5ab9a', roughness: 1, pattern: 'grains' },
    deck: { name: 'Deska tarasowa', group: 'Nawierzchnie utwardzone', where: ['paving'], color: '#9a7350', roughness: 0.75, pattern: 'boards', sizes: ['14', '12', '10', '20'], size: '14' },
    lawn: { name: 'Trawnik', group: 'Zieleń', where: ['paving'], color: '#6f8f4a', roughness: 1, pattern: 'grains', isGreen: true },
    bark: { name: 'Kora / rabata', group: 'Zieleń', where: ['paving'], color: '#7a5238', roughness: 1, pattern: 'grains', isGreen: true }
};

/** Powierzchnia, na której rosną rośliny; reszta nawierzchni liczy się jako utwardzona. */
export const isGreen = finish => !!MATERIALS[finish.id].isGreen;

export const DEFAULT_FINISHES = {
    facade: { id: 'plaster', color: '#f3f2ee' },
    plinth: { id: 'plaster', color: '#7d8187' },
    walls: { id: 'paint', color: '#f3f2ee' },
    floors: { id: 'planks', color: '#b98b56', size: '19x129' },
    roof: { id: 'rooftile', color: '#3d434b', size: '30x34' },
    trim: { id: 'plaster', color: '#e9ecef' },
    frames: { id: 'lacquer', color: '#26292e' },
    doors: { id: 'veneer', color: '#9c6b3b' },
    gates: { id: 'lacquer', color: '#343a40' },
    paving: { id: 'paver', color: '#8f9498', size: '20x10' },
    kerb: { id: 'concrete', color: '#a3a6a8', size: 'bez podziału' }
};

/** Gotowe zestawy wykończeń zewnętrznych: elewacja, cokół, dach, obróbki, okna, drzwi i bramy. */
export const FACADE_SCHEMES = [
    { id: 'classic', name: 'Biały klasyczny', finishes: { facade: { id: 'plaster', color: '#f3f2ee' }, plinth: { id: 'plaster', color: '#5c6065' }, roof: { id: 'rooftile', color: '#3d434b', size: '30x34' }, trim: { id: 'plaster', color: '#e9ecef' }, frames: { id: 'lacquer', color: '#26292e' }, doors: { id: 'veneer', color: '#9c6b3b' }, gates: { id: 'lacquer', color: '#343a40' } } },
    { id: 'graphite', name: 'Nowoczesny grafit', finishes: { facade: { id: 'plaster', color: '#e9ecef' }, plinth: { id: 'concrete', color: '#a3a6a8', size: 'bez podziału' }, roof: { id: 'metal', color: '#26292e', size: '52' }, trim: { id: 'metal', color: '#26292e', size: '52' }, frames: { id: 'lacquer', color: '#26292e' }, doors: { id: 'lacquer', color: '#26292e' }, gates: { id: 'lacquer', color: '#26292e' } } },
    { id: 'nordic', name: 'Skandynawski', finishes: { facade: { id: 'boards', color: '#e8e2d4', size: '14', turn: true }, plinth: { id: 'plaster', color: '#8f9498' }, roof: { id: 'metal', color: '#34383d', size: '52' }, trim: { id: 'plaster', color: '#f3f2ee' }, frames: { id: 'lacquer', color: '#f3f2ee' }, doors: { id: 'veneer', color: '#d0a876' }, gates: { id: 'lacquer', color: '#f3f2ee' } } },
    { id: 'barn', name: 'Nowoczesna stodoła', finishes: { facade: { id: 'boards', color: '#1b1c1e', size: '14' }, plinth: { id: 'concrete', color: '#8f9498', size: 'bez podziału' }, roof: { id: 'metal', color: '#1b1c1e', size: '52' }, trim: { id: 'metal', color: '#1b1c1e', size: '52' }, frames: { id: 'lacquer', color: '#1b1c1e' }, doors: { id: 'veneer', color: '#b98b56' }, gates: { id: 'lacquer', color: '#1b1c1e' } } },
    { id: 'wood', name: 'Ciepłe drewno', finishes: { facade: { id: 'slats', color: '#b9793f', size: '6' }, plinth: { id: 'plaster', color: '#5c6065' }, roof: { id: 'rooftile', color: '#34383d', size: '30x34' }, trim: { id: 'plaster', color: '#e8e2d4' }, frames: { id: 'veneer', color: '#9c6b3b' }, doors: { id: 'veneer', color: '#6d4a30' }, gates: { id: 'veneer', color: '#9c6b3b' } } },
    { id: 'brick', name: 'Ceglany', finishes: { facade: { id: 'brick', color: '#a4553a', size: '25x6.5' }, plinth: { id: 'plaster', color: '#5c6065' }, roof: { id: 'rooftile', color: '#6d4a30', size: '30x34' }, trim: { id: 'plaster', color: '#e8e2d4' }, frames: { id: 'lacquer', color: '#f3f2ee' }, doors: { id: 'veneer', color: '#6d4a30' }, gates: { id: 'lacquer', color: '#f3f2ee' } } },
    { id: 'concrete', name: 'Beton i drewno', finishes: { facade: { id: 'concrete', color: '#a3a6a8', size: '120x60' }, plinth: { id: 'concrete', color: '#8f9498', size: 'bez podziału' }, roof: { id: 'metal', color: '#34383d', size: '52' }, trim: { id: 'metal', color: '#34383d', size: '52' }, frames: { id: 'lacquer', color: '#34383d' }, doors: { id: 'veneer', color: '#b98b56' }, gates: { id: 'lacquer', color: '#34383d' } } },
    { id: 'manor', name: 'Dworek', finishes: { facade: { id: 'plaster', color: '#e8e2d4' }, plinth: { id: 'plaster', color: '#a3998a' }, roof: { id: 'rooftile', color: '#a4553a', size: '30x34' }, trim: { id: 'plaster', color: '#f3f2ee' }, frames: { id: 'lacquer', color: '#f3f2ee' }, doors: { id: 'veneer', color: '#6d4a30' }, gates: { id: 'veneer', color: '#6d4a30' } } }
];

/** Zestawy kolorów pokoju: ściany i podłoga, do tego kolor dodatków, tkanin i metalu (black, brass, steel, white). */
export const ROOM_SCHEMES = [
    { id: 'light-oak', name: 'Jasny dąb i biel', finishes: { walls: { id: 'paint', color: '#f3f2ee' }, floors: { id: 'planks', color: '#d0a876', size: '19x129' } }, accent: '#a3b09a', textile: '#d9d4c9', metal: 'black' },
    { id: 'warm-beige', name: 'Ciepłe beże', finishes: { walls: { id: 'paint', color: '#e8e2d4' }, floors: { id: 'planks', color: '#b98b56', size: '20x200' } }, accent: '#a4553a', textile: '#c9b79c', metal: 'brass' },
    { id: 'sage', name: 'Szałwia i drewno', finishes: { walls: { id: 'paint', color: '#a3b09a' }, floors: { id: 'planks', color: '#d0a876', size: '9x54', laying: 'HERRINGBONE' } }, accent: '#2f4a3c', textile: '#e8e2d4', metal: 'brass' },
    { id: 'graphite', name: 'Grafit i beton', finishes: { walls: { id: 'paint', color: '#cfd2d4' }, floors: { id: 'microcement', color: '#8f9498' } }, accent: '#34383d', textile: '#5c6065', metal: 'black' },
    { id: 'navy', name: 'Granat i orzech', finishes: { walls: { id: 'paint', color: '#27384f' }, floors: { id: 'planks', color: '#6d4a30', size: '12x60', laying: 'CHEVRON' } }, accent: '#c58b3f', textile: '#d3c2a3', metal: 'brass' },
    { id: 'marble', name: 'Biały marmur', finishes: { walls: { id: 'paint', color: '#f3f2ee' }, floors: { id: 'marble', color: '#e9e7e2', size: '120x60' } }, accent: '#1b1c1e', textile: '#cfd2d4', metal: 'steel' },
    { id: 'terrazzo', name: 'Lastryko i błękit', finishes: { walls: { id: 'paint', color: '#a9c1d1' }, floors: { id: 'terrazzo', color: '#d8d4cb' } }, accent: '#c9785d', textile: '#f3f2ee', metal: 'white' },
    { id: 'terracotta', name: 'Terakota i len', finishes: { walls: { id: 'paint', color: '#d9b8a3' }, floors: { id: 'planks', color: '#b98b56', size: '14x120' } }, accent: '#a4553a', textile: '#e4dccb', metal: 'black' }
];

export const PLACE_NAMES = {
    facade: 'Elewacja', plinth: 'Cokół', walls: 'Ściany w środku', floors: 'Podłogi', roof: 'Dach', trim: 'Krawędzie i spód dachu', frames: 'Ramy okien i drzwi', doors: 'Skrzydła drzwi', gates: 'Bramy garażowe',
    fronts: 'Fronty mebli', paving: 'Nawierzchnie', kerb: 'Krawężniki', fence: 'Ogrodzenie', fencePosts: 'Słupki ogrodzenia', fenceGates: 'Bramy wjazdowe', fenceWickets: 'Furtki'
};

/** Nazwy grup zestawienia materiałów: miejsca wykończeń i elementy wnętrza bez własnego wykończenia (z etykietą zamiast materiału). */
export const REPORT_NAMES = { ...PLACE_NAMES, columns: 'Słupy', canopies: 'Daszki', handles: 'Uchwyty kuchenne', kitchenLight: 'Oświetlenie szafek', mouldings: 'Listwy', wainscot: 'Boazeria', ceilings: 'Sufity podwieszane', led: 'Taśmy LED', beams: 'Belki sufitowe', floorTrims: 'Listwy między podłogami' };

export const COLORS = [
    ['Biały', '#f3f2ee'], ['Chłodna biel', '#e9ecef'], ['Złamana biel', '#e8e2d4'], ['Jasnoszary', '#cfd2d4'], ['Betonowy', '#a3a6a8'], ['Szary', '#8f9498'], ['Ciemnoszary', '#5c6065'], ['Grafitowy', '#3d434b'], ['Antracyt', '#34383d'], ['Ciemny grafit', '#26292e'], ['Czarny', '#1b1c1e'],
    ['Beż', '#d3c2a3'], ['Szarobeżowy', '#a3998a'], ['Jasny dąb', '#d0a876'], ['Dąb', '#b98b56'], ['Modrzew', '#b9793f'], ['Złoty dąb', '#9c6b3b'], ['Orzech', '#6d4a30'], ['Ceglany', '#a4553a'],
    ['Szałwia', '#a3b09a'], ['Butelkowa zieleń', '#2f4a3c'], ['Błękit', '#a9c1d1'], ['Granat', '#27384f']
];

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** Nazwa koloru z palety, jeśli jest prawie taki sam; inaczej jego zapis. */
export function colorName(hex) {
    const c = rgb(hex), [best] = COLORS.map(([name, value]) => ({ name, gap: Math.max(...rgb(value).map((v, i) => Math.abs(v - c[i]))) })).sort((a, b) => a.gap - b.gap);
    return best.gap <= 6 ? best.name.toLowerCase() : hex;
}

/** Materiał użytkownika (ze zrzutu ze sklepu) dopisany do katalogu; ten sam id podmienia wcześniejszy. */
export function registerCustomMaterial(m) {
    if (!/^u_[a-z0-9_-]+$/.test(m?.id || '') || !m.dataUrl) return false;
    MATERIALS[m.id] = {
        name: m.name || 'Własny materiał', group: 'Własne', where: m.where?.length ? m.where : ['walls'], color: m.color || '#cccccc', roughness: m.roughness ?? 0.5,
        custom: true, image: m.dataUrl, tile: { width: m.width || 0.6, height: m.height || 0.6 }, ...(m.code && { code: m.code })
    };
    return true;
}

/** Definicje własnych materiałów użytych w projekcie (do zapisu razem z nim), bez czystego zdjęcia potrzebnego tylko do edycji. */
export function usedCustomMaterials(json, definitions) {
    const ids = new Set([...json.matchAll(/"(u_[a-z0-9_-]+)"/g)].map(m => m[1]));
    return [...ids].map(id => definitions.get(id)).filter(Boolean).map(({ source, ...definition }) => definition);
}

export const LAYOUT_NAMES = { GRID: 'Prosto', BRICK: 'Cegiełka 1/2', THIRD: 'Przesunięcie 1/3', HERRINGBONE: 'Jodełka' };
/** Układy desek podłogowych (spec.laying); DECK jest domyślny i nie zapisuje się. */
export const LAYING_NAMES = { DECK: 'Deska przesunięta', HERRINGBONE: 'Jodełka klasyczna', CHEVRON: 'Jodełka francuska' };
const layingOf = (spec, finish) => spec?.laying?.includes(finish.laying) && finish.laying !== 'DECK' ? finish.laying : null;
const DEFAULT_JOINT = 2, DEFAULT_JOINT_COLOR = '#d9d9d9';

const clampJoint = value => {
    const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
    return Number.isFinite(n) ? Math.min(10, Math.max(0, n)) : DEFAULT_JOINT;
};
const cleanJointColor = value => (/^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : DEFAULT_JOINT_COLOR);

/** Poprawne wykończenie dla danego miejsca albo null, gdy materiału nie ma w katalogu lub tam nie pasuje. */
export function readFinish(finish, place) {
    const spec = finish && Object.hasOwn(MATERIALS, finish.id) ? MATERIALS[finish.id] : null;
    if (!spec || (place && !spec.where.includes(place))) return null;
    const out = {
        id: finish.id, color: spec.custom ? spec.color : /^#[0-9a-f]{6}$/i.test(finish.color) ? finish.color.toLowerCase() : spec.color,
        ...(spec.sizes && { size: spec.sizes.includes(finish.size) ? finish.size : spec.size }),
        ...((spec.pattern || spec.relief) && finish.turn && { turn: true })
    };
    if (spec.layouts) {
        if (spec.layouts.includes(finish.layout) && finish.layout !== 'GRID') out.layout = finish.layout;
        const joint = clampJoint(finish.joint);
        if (joint !== DEFAULT_JOINT) out.joint = joint;
        const jointColor = cleanJointColor(finish.jointColor);
        if (jointColor !== DEFAULT_JOINT_COLOR) out.jointColor = jointColor;
    }
    const laying = layingOf(spec, finish);
    if (laying) out.laying = laying;
    return out;
}

export const finishKey = f => {
    const spec = MATERIALS[f.id];
    if (spec?.custom) return f.id; // kolor to tylko średnia zdjęcia, mógł się zmienić przy edycji materiału
    const layout = spec?.layouts?.includes(f.layout) && f.layout !== 'GRID' ? f.layout : '';
    const joint = spec?.layouts ? clampJoint(f.joint) : DEFAULT_JOINT;
    const jointColor = spec?.layouts ? cleanJointColor(f.jointColor) : DEFAULT_JOINT_COLOR;
    return [
        f.id, f.color, f.size || '', f.turn ? 'T' : '',
        layout, joint !== DEFAULT_JOINT ? joint : '', jointColor !== DEFAULT_JOINT_COLOR ? jointColor : '',
        ...(layingOf(spec, f) ? [f.laying] : [])
    ].join('|');
};

/** Wymiar jednej płytki albo powtórzenia własnego zdjęcia w metrach; null, gdy materiał nie dzieli się na płytki. */
export function tileSize(finish) {
    const spec = MATERIALS[finish?.id];
    if (spec?.custom) return { ...spec.tile };
    const [width, height] = spec?.layouts && /^[\d.]+x[\d.]+$/.test(finish.size || spec.size || '') ? (finish.size || spec.size).split('x').map(v => parseFloat(v) / 100) : [];
    return width && height ? { width, height } : null;
}

export function finishName(f) {
    const spec = MATERIALS[f.id], size = f.size === spec.sizes?.[0] && f.id === 'concrete' ? '' : f.size;
    if (spec.custom) return `${spec.name}${spec.code ? ` (${spec.code})` : ''}`;
    const parts = [`${spec.name}${size ? ` ${size.replace('x', '×').replace('.', ',')} cm` : ''}`, colorName(f.color)];
    if (spec.relief && spec.relief !== 'PANELS' && spec.relief !== 'RUSTIC') parts.push(f.turn ? 'poziomo' : 'pionowo');
    if (spec.layouts) {
        if (spec.layouts.includes(f.layout) && f.layout !== 'GRID') parts.push(LAYOUT_NAMES[f.layout].toLowerCase());
        const joint = clampJoint(f.joint);
        if (joint !== DEFAULT_JOINT) parts.push(`fuga ${String(joint).replace('.', ',')} mm`);
    }
    if (layingOf(spec, f)) parts.push(LAYING_NAMES[f.laying].toLowerCase());
    return parts.join(', ');
}

// ---- Wzory ----
// Powtarzalne różnice odcieni: ten sam element ma zawsze ten sam odcień
const noise = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Powtarzalny kafel wzoru w metrach: { width, height, joint, jointColor?, cells: [{ x, y, w, h, shade, part }] } albo null dla gładkiego materiału.
 * y rośnie w górę. joint to jasność fugi względem koloru (0..1), jointColor to kolor fugi płytek, shade jasność elementu, part: 'wood', 'edge' (cień), 'light', 'grain' (owal) lub 'vein' (żyłka).
 * polygonGap to szczelina między komórkami, które są wielokątami.
 * Komórka z points ([[x, y], ...]) jest wielokątem, a x, y, w, h to prostokąt, który go obejmuje.
 */
export function patternTile(finish) {
    const spec = MATERIALS[finish.id], { pattern } = spec, size = finish.size;
    if (!pattern || size === 'bez podziału') return null;
    const [w, h] = (size || spec.size || '').split('x').map(v => parseFloat(v) / 100), cells = [];
    let width, height, joint = 0.6, jointColor, polygonGap;
    // Element wystający za kafel wraca z drugiej strony, żeby wzór się powtarzał
    const add = (x, y, cw, ch, shade, part) => {
        for (const dx of x + cw > width + 1e-9 ? [0, -width] : [0]) for (const dy of y + ch > height + 1e-9 ? [0, -height] : [0]) cells.push({ x: x + dx, y: y + dy, w: cw, h: ch, shade, ...(part && { part }) });
    };
    const rows = (count, columns, gap, offset, spread, part) => {
        width = w * columns;
        height = h * count;
        for (let r = 0; r < count; r++) {
            for (let c = 0; c < columns; c++) add((c + offset(r)) * w % width + gap / 2, r * h + gap / 2, w - gap, h - gap, 1 - spread * noise(r + 1, c + 1), part);
        }
    };
    // Wielokąt mieszczący się w szerokości kafla; w pionie może wystawać, wtedy wraca z drugiej strony
    const addPolygon = (points, shade, part) => {
        const xs = points.map(p => p[0]), ys = points.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), cw = Math.max(...xs) - x, ch = Math.max(...ys) - y;
        for (let dy = 0; y + ch - dy > 1e-9; dy += height) cells.push({ x, y: y - dy, w: cw, h: ch, shade, part, points: points.map(([px, py]) => [px, py - dy]) });
    };
    const herringbone = (long, short, gap, spread, repeats = null, part = undefined) => {
        const ratio = Math.max(1, Math.round(long / short)), period = 2 * ratio;
        const steps = repeats ?? period * Math.max(1, Math.ceil(1.5 / (period * short)));
        width = height = short * steps;
        for (let i = 0; i < steps; i++) {
            for (let j = 0; j < steps; j++) {
                const at = ((i - j) % period + period) % period, shade = 1 - spread * noise(i + 1, j + 1);
                if (at === 0) add(i * short + gap / 2, j * short + gap / 2, long - gap, short - gap, shade, part);
                else if (at === period - 1) add(i * short + gap / 2, j * short + gap / 2, short - gap, long - gap, shade, part);
            }
        }
    };
    if (spec.layouts) {
        const layout = spec.layouts.includes(finish.layout) ? finish.layout : 'GRID';
        const gap = clampJoint(finish.joint) / 1000;
        joint = 0.72;
        jointColor = cleanJointColor(finish.jointColor);
        if (layout === 'HERRINGBONE') {
            herringbone(Math.max(w, h), Math.min(w, h), gap, 0.05);
        } else {
            const step = layout === 'THIRD' ? 3 : layout === 'BRICK' ? 2 : 1;
            const count = Math.ceil(Math.max(2, Math.ceil(1 / h)) / step) * step;
            const columns = Math.max(2, Math.ceil(1 / w));
            rows(count, columns, gap, step === 1 ? () => 0 : r => (r % step) / step, 0.05);
        }
    } else if (pattern === 'grid' || pattern === 'slabs') {
        joint = pattern === 'grid' ? 0.72 : 0.55;
        rows(Math.max(2, Math.ceil(1 / h)), Math.max(2, Math.ceil(1 / w)), pattern === 'grid' ? 0.003 : 0.008, () => 0, pattern === 'grid' ? 0.05 : 0.04);
    } else if (pattern === 'brick') {
        joint = 1.45;
        rows(8, 4, 0.011, r => r % 2 / 2, 0.28);
    } else if (pattern === 'paver') {
        joint = 0.5;
        rows(8, 6, 0.006, r => w > h ? r % 2 / 2 : 0, 0.2);
    } else if (pattern === 'herringbone') {
        // Kostka na siatce krótszego boku: poziome i pionowe na przemian
        joint = 0.5;
        herringbone(Math.max(w, h), Math.min(w, h), 0.006, 0.2, 8);
    } else if (pattern === 'flagstone') {
        joint = 0.62;
        width = 2.4;
        height = 1.8;
        let y = 0;
        [0.35, 0.25, 0.4, 0.3, 0.5].forEach((rowHeight, r) => {
            const parts = Array.from({ length: 5 }, (_, c) => 0.6 + noise(r + 2, c + 3)), unit = width / parts.reduce((s, p) => s + p, 0);
            let x = noise(r + 5, 1) * 0.5;
            parts.forEach((p, c) => { add(x % width + 0.006, y + 0.006, p * unit - 0.012, rowHeight - 0.012, 1 - 0.26 * noise(r + 1, c + 7)); x += p * unit; });
            y += rowHeight;
        });
    } else if (pattern === 'grains') {
        const { count, length, thickness, spread } = { gravel: { count: 2600, length: 0.034, thickness: 0.026, spread: 0.45 }, bark: { count: 1300, length: 0.07, thickness: 0.026, spread: 0.6 }, lawn: { count: 5200, length: 0.05, thickness: 0.006, spread: 0.5 } }[finish.id];
        width = height = 1.5;
        joint = finish.id === 'lawn' ? 0.8 : 0.45;
        for (let i = 0; i < count; i++) {
            const isAcross = noise(i, 5) > 0.5, a = length * (0.6 + 0.7 * noise(i, 2)), b = thickness * (0.6 + 0.7 * noise(i, 3));
            add(noise(i, 11) * width, noise(i, 17) * height, isAcross ? a : b, isAcross ? b : a, 1.15 - spread * noise(i, 4), 'grain');
        }
    } else if (pattern === 'marble') {
        joint = 0.55;
        rows(Math.max(2, Math.ceil(1 / h)), Math.max(2, Math.ceil(1 / w)), 0.002, () => 0, 0.05);
        const [r, g, b] = rgb(finish.color || spec.color), isDark = (r * 0.3 + g * 0.59 + b * 0.11) / 255 < 0.35; // na ciemnym kamieniu żyłki są jasne
        cells.slice().forEach((slab, n) => {
            const count = 3 + Math.floor(noise(n + 1, 31) * 3), steps = Math.max(4, Math.round(slab.w / 0.12)), step = slab.w / steps, top = slab.y + slab.h;
            for (let v = 0; v < count; v++) {
                const seed = n * 7 + v + 1, slope = (noise(seed, 41) - 0.5) * 1.6, thick = 0.002 + 0.005 * noise(seed, 43) ** 2, k = noise(seed, 47), shade = isDark ? 2 + 1.5 * k : 0.62 + 0.24 * k;
                let x = slab.x, y = slab.y + slab.h * (v + noise(seed, 53)) / count;
                for (let i = 0; i < steps; i++) {
                    let nx = x + step, ny = y + step * (slope + (noise(seed, 60 + i) - 0.5) * 1.5);
                    const half = thick * (0.5 + 0.5 * noise(seed, 90 + i)) / 2, low = slab.y + half, high = top - half;
                    y = Math.min(high, Math.max(low, y));
                    const isOut = ny < low || ny > high, edge = ny < low ? low : high;
                    if (isOut) { nx = x + (ny === y ? 0 : (edge - y) / (ny - y) * step); ny = edge; }
                    if (nx - x > 1e-4) addPolygon([[x, y - half], [nx, ny - half], [nx, ny + half], [x, y + half]], shade, 'vein');
                    if (isOut) break; // żyłka wyszła poza płytę
                    [x, y] = [nx, ny];
                }
            }
        });
    } else if (pattern === 'terrazzo') {
        width = height = 1.2;
        joint = 1;
        for (let i = 0; i < 700; i++) {
            const a = 0.004 + 0.021 * noise(i, 2) ** 1.4, b = Math.max(0.004, a * (0.5 + 0.5 * noise(i, 3))), isAcross = noise(i, 5) > 0.5;
            add(noise(i, 11) * width, noise(i, 17) * height, isAcross ? a : b, isAcross ? b : a, 0.65 + 0.55 * noise(i, 4), 'grain');
        }
    } else if (pattern === 'planks' && layingOf(spec, finish) === 'HERRINGBONE') {
        joint = 0.5;
        herringbone(Math.max(1, Math.round(h / w)) * w, w, 0.002, 0.2, null, 'wood');
    } else if (pattern === 'planks' && layingOf(spec, finish) === 'CHEVRON') {
        // Deska pochylona o 45° i ścięta pionowo: w kolumnie o szerokości column zajmuje w pionie pitch
        const gap = 0.002, column = h * Math.SQRT1_2, pitch = w * Math.SQRT2, count = Math.ceil(Math.max(1.5, column + pitch) / pitch), high = pitch - gap * Math.SQRT2;
        joint = 0.5;
        polygonGap = gap;
        width = 2 * column;
        height = count * pitch;
        for (let c = 0; c < 2; c++) for (let r = 0; r < count; r++) {
            const x0 = c * column + gap / 2, x1 = (c + 1) * column - gap / 2, rise = column - gap, y = r * pitch + (gap + gap * Math.SQRT2) / 2, [a, b] = c ? [y + rise, y] : [y, y + rise];
            addPolygon([[x0, a], [x1, b], [x1, b + high], [x0, a + high]], 1 - 0.2 * noise(r + 3, c + 5), 'wood');
        }
    } else if (pattern === 'planks') {
        // Deski są zapisane wzdłuż x, dlatego wymiary są zamienione
        const [pw, pl] = [w, h], offsets = [0, 0.4, 0.75, 0.2, 0.6, 0.9];
        width = pl * 2;
        height = pw * 6;
        for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) add((c + offsets[r]) * pl % width + 0.001, r * pw + 0.001, pl - 0.002, pw - 0.002, 1 - 0.2 * noise(r + 3, c + 5), 'wood');
        joint = 0.5;
    } else if (pattern === 'boards') {
        width = w * 8;
        height = 2.4;
        joint = 0.22;
        const gap = Math.min(0.02, w * 0.16);
        for (let c = 0; c < 8; c++) cells.push({ x: c * w + gap / 2, y: 0, w: w - gap, h: height, shade: 1 - 0.22 * noise(c + 2, 7), part: 'wood' });
    } else if (pattern === 'stripes') {
        // Pas ciemniejszy, jasny i cienka linia w każdym rapporcie; nadruk (part 'print') leży na tle w kolorze tapety
        width = w;
        height = 1;
        joint = 1;
        cells.push({ x: 0, y: 0, w, h: 1, shade: 1 }, { x: 0, y: 0, w: w * 0.45, h: 1, shade: 0.84, part: 'print' }, { x: w * 0.62, y: 0, w: Math.max(0.003, w * 0.05), h: 1, shade: 0.72, part: 'print' });
    } else if (pattern === 'motif') {
        // Romb ze schodków w środku bryty i ćwiartki na rogach: drugi bryt jest przesunięty o pół rapportu
        width = 0.53;
        height = w;
        joint = 1;
        cells.push({ x: 0, y: 0, w: width, h: height, shade: 1 });
        const motif = (cx, cy) => {
            const r = Math.min(width, height) * 0.22, steps = 5;
            for (let k = 0; k < steps; k++) {
                const half = r * (1 - k / steps), dy = r * k / steps, hh = r / steps;
                for (const sy of [1, -1]) add(((cx - half) % width + width) % width, ((cy + sy * dy - (sy < 0 ? hh : 0)) % height + height) % height, 2 * half, hh, 0.8, 'print');
            }
        };
        motif(width / 2, height / 2);
        motif(0, 0);
    } else if (pattern === 'rooftile') {
        rows(4, 4, 0.004, r => r % 2 / 2, 0.16);
        for (let r = 0; r < 4; r++) {
            cells.push({ x: 0, y: r * h, w: width, h: 0.022, shade: 0.5, part: 'edge' }, { x: 0, y: r * h + 0.022, w: width, h: 0.012, shade: 1.1, part: 'light' });
        }
    } else { // blacha na rąbek
        width = w * 2;
        height = 1;
        for (let c = 0; c < 2; c++) cells.push({ x: c * w, y: 0, w, h: 1, shade: 1 }, { x: c * w, y: 0, w: 0.025, h: 1, shade: 1.35, part: 'light' }, { x: c * w + 0.025, y: 0, w: 0.02, h: 1, shade: 0.55, part: 'edge' });
    }
    const extra = { ...(jointColor && { jointColor }), ...(polygonGap && { polygonGap }) };
    if (!finish.turn) return { width, height, joint, ...extra, cells };
    return { width: height, height: width, joint, ...extra, cells: cells.map(c => ({ ...c, x: c.y, y: c.x, w: c.h, h: c.w, ...(c.points && { points: c.points.map(([x, y]) => [y, x]) }) })) };
}

/** Czy słoje biegną poziomo. */
export const isGrainFlat = finish => (MATERIALS[finish.id].pattern === 'planks') !== !!finish.turn;

// ---- Pola na licu ściany ----
/** Część wielokąta wypukłego [[a, b], ...] po stronie sign * (p[axis] - limit) >= 0. */
export function clipHalf(polygon, axis, limit, sign) {
    if (!Number.isFinite(limit)) return sign * limit < 0 ? polygon : [];
    const out = [], side = p => sign * (p[axis] - limit);
    polygon.forEach((p, i) => {
        const q = polygon[(i + 1) % polygon.length], a = side(p), b = side(q);
        if (a >= 0) out.push(p);
        if ((a > 0 && b < 0) || (a < 0 && b > 0)) {
            const t = a / (a - b), r = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
            r[axis] = limit;
            out.push(r);
        }
    });
    return out;
}

const signedArea = pts => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const isReal = pts => pts.length >= 3 && Math.abs(signedArea(pts)) > 1e-7;

export const clipToRect = (polygon, r) => {
    const part = clipHalf(clipHalf(clipHalf(clipHalf(polygon, 0, r.u0, 1), 0, r.u1, -1), 1, r.y0, 1), 1, r.y1, -1);
    return isReal(part) ? part : null;
};

/** Dzieli wielokąt (u, y) na części przykryte prostokątami; późniejszy prostokąt leży na wierzchu. Zwraca [{ polygon, rect }]. */
export function splitFace(polygon, rects) {
    let pieces = isReal(polygon) ? [{ polygon, rect: null }] : [];
    for (const rect of rects) {
        pieces = pieces.flatMap(piece => {
            const inside = clipToRect(piece.polygon, rect);
            if (!inside) return [piece];
            const middle = clipHalf(clipHalf(piece.polygon, 0, rect.u0, 1), 0, rect.u1, -1);
            return [
                ...[clipHalf(piece.polygon, 0, rect.u0, -1), clipHalf(piece.polygon, 0, rect.u1, 1), clipHalf(middle, 1, rect.y0, -1), clipHalf(middle, 1, rect.y1, 1)]
                    .filter(isReal).map(polygon => ({ ...piece, polygon })),
                { polygon: inside, rect }
            ];
        });
    }
    return pieces;
}

/**
 * Odcinki jednej strony ściany: [{ u0, u1, place }]. cuts to miejsca, w których może zmienić się pokój,
 * placeAt(u) zwraca to, co jest przed licem: { key, ... } albo null, gdy dochodzi tam inna ściana.
 */
export function sideSpans(length, cuts, placeAt) {
    const at = [0, ...cuts.filter(u => u > 0.02 && u < length - 0.02).sort((a, b) => a - b), length].filter((u, i, all) => i === 0 || u - all[i - 1] > 0.02);
    at[at.length - 1] = length;
    const spans = [];
    for (let i = 0; i + 1 < at.length; i++) {
        const place = placeAt((at[i] + at[i + 1]) / 2), last = spans.at(-1);
        if (last && last.place?.key === place?.key) last.u1 = at[i + 1];
        else spans.push({ u0: at[i], u1: at[i + 1], place });
    }
    if (spans.length) { spans[0].u0 = -Infinity; spans.at(-1).u1 = Infinity; } // lico bywa dłuższe od osi
    return spans;
}

const wallFrame = w => {
    const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z, length = Math.hypot(dx, dz) || 1, dir = { x: dx / length, z: dz / length };
    return { length, dir, normal: { x: -dir.z, z: dir.x } };
};

/** Po ponownym imporcie: wykończenia ścian i otworów oraz ustawienia otworów, których rzut nie podaje, przechodzą na nowe ściany w tym samym miejscu.
 * Zwraca liczbę zgubionych wykończeń. */
export function carryFinishes(oldWalls, newWalls) {
    let lost = 0;
    const faces = newWalls.flatMap(wall => [1, -1].map(side => ({ wall, side, ...wallFrame(wall) })));
    const onFace = (f, p) => {
        const x = p.x - f.wall.start.x, z = p.z - f.wall.start.z;
        return { u: x * f.dir.x + z * f.dir.z, gap: Math.abs((x * f.normal.x + z * f.normal.z) * f.side - f.wall.thickness / 2) };
    };
    for (const wall of oldWalls) {
        const { dir, normal } = wallFrame(wall);
        const point = (side, u) => ({ x: wall.start.x + dir.x * u + normal.x * side * wall.thickness / 2, z: wall.start.z + dir.z * u + normal.z * side * wall.thickness / 2 });
        const find = (side, u) => {
            const p = point(side, u);
            return faces.filter(f => (f.normal.x * f.side * normal.x + f.normal.z * f.side * normal.z) * side > 0.99).map(f => ({ f, ...onFace(f, p) }))
                .filter(x => x.gap < 0.15 && x.u > -0.05 && x.u < x.f.length + 0.05).sort((a, b) => a.gap - b.gap)[0];
        };
        // Początek rytmu okładziny (origin) zostaje w tym samym miejscu domu
        const carryOrigin = ({ origin, side }, f) => origin && { origin: { ...origin, u: onFace(f, point(side, origin.u)).u, reversed: !!origin.reversed !== (f.dir.x * dir.x + f.dir.z * dir.z < 0) } };
        for (const item of wall.finishes || []) {
            const found = find(item.side, item.at);
            if (found) (found.f.wall.finishes ||= []).push({ ...item, side: found.f.side, at: found.u, ...carryOrigin(item, found.f) });
            else lost++;
        }
        for (const item of wall.mouldings || []) {
            const found = find(item.side, item.at);
            if (found) (found.f.wall.mouldings ||= []).push({ ...item, side: found.f.side, at: found.u });
            else lost++;
        }
        for (const field of wall.fields || []) {
            const found = find(field.side, (field.u0 + field.u1) / 2);
            if (!found) { lost++; continue; }
            const ends = [field.u0, field.u1].map(u => onFace(found.f, point(field.side, u)).u).sort((a, b) => a - b);
            (found.f.wall.fields ||= []).push({ ...field, side: found.f.side, u0: ends[0], u1: ends[1], ...carryOrigin(field, found.f), ...(field.start && { start: { ...field.start, u: onFace(found.f, point(field.side, field.start.u)).u } }) });
        }
        for (const op of wall.openings || []) {
            const x = wall.start.x + dir.x * op.dist, z = wall.start.z + dir.z * op.dist;
            const same = newWalls.flatMap(w => (w.openings || []).map(o => ({ o, w, ...wallFrame(w) })))
                .find(n => n.o.type === op.type && Math.hypot(n.w.start.x + n.dir.x * n.o.dist - x, n.w.start.z + n.dir.z * n.o.dist - z) < 0.3);
            if (!same) { lost += op.finish ? 1 : 0; continue; }
            // Tego rzut nie mówi: strona otwierania (liczona od kierunku ściany), kolor bramy i okno sięgające dachu
            const isReversed = same.dir.x * dir.x + same.dir.z * dir.z < 0;
            if (op.finish) same.o.finish = op.finish;
            if (op.color) same.o.color = op.color;
            if (op.canopy) same.o.canopy = op.canopy;
            if (op.style) same.o.style = op.style;
            if (op.shape) same.o.shape = op.shape;
            same.o.flip = !!op.flip !== isReversed;
            if (op.toRoof) Object.assign(same.o, { toRoof: true, sill: op.sill, height: op.height });
        }
    }
    return lost;
}

// ---- Zestawienie ----
/** Sumy w wierszach [{ place, name, amount, unit }] z listy [{ place, finish | label, amount, unit }], w kolejności REPORT_NAMES. */
export function materialReport(entries) {
    const rows = new Map();
    for (const { place, finish, label, amount, unit } of entries) {
        const key = `${place}|${label ?? finishKey(finish)}`, row = rows.get(key) || { place, name: label ?? finishName(finish), amount: 0, unit };
        row.amount += amount;
        rows.set(key, row);
    }
    const order = Object.keys(REPORT_NAMES);
    return order.flatMap(place => {
        const own = [...rows.values()].filter(r => r.place === place && r.amount > 1e-6).sort((a, b) => b.amount - a.amount);
        return own.length ? [{ place, rows: own, total: own.reduce((s, r) => s + r.amount, 0), unit: own[0].unit }] : [];
    });
}
