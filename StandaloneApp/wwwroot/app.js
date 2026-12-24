import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { recognizePlan } from './bim-recognition.js';
import { findFurnitureLayer, recognizeFurniture } from './furniture-recognition.js';
import { FURNITURE, FURNITURE_GROUPS, HANDLES, HANDLE_COLORS, WARDROBE_DOORS, WARDROBE_INSIDE, fitToWindow, frontHandles, furnitureParts, hasHandles, readWardrobe } from './furniture.js';
import { kitchenList, planIsland, planKitchen, planKitchenL, planKitchenU } from './kitchen.js';
import { averageColor, findPhotoRect, parseProductText, textureSize } from './material-import.js';
import { GARDEN, GARDEN_GROUPS, gardenParts, gardenSymbol, serviceZone } from './garden.js';
import { PLANTS, PLANT_GROUPS, plantSize, plantParts, plantSymbol, winterShade } from './plants.js';
import { groundParts, lightHeight } from './mep.js';
import { FENCE_TYPES, GATE_TYPES, fenceLayout, fenceParts, gateLeaves, fenceSymbol, fenceReport } from './fence.js';
import {
    STOREY_GAP, alignToFloor, balconyDirection, bandCells, createFloor, floorFootprint, guessFloorFromFileName,
    nextFloorElevation, outerOutlines, outerWalls, railingEdges, slabThickness, snapToWallFaces, sortFloors
} from './floors.js';
import {
    DORMER_WALL, autoRidge, clipOpeningToRoof, cutRoofWindows, dormerCheeks, dormerFits, dormerRoof, expandRoofs, facePoint, heightOn, insetShape,
    kneeWindow, kneeWindowFits, locateOnRoof, lowerRoofLine, polygonArea, roofWindowFromPlan, pointOnRoof, ridgeHeight, roofFaces, roofLines, roofWindowDist, roofWindowFits, roofWindowRect, roofWindowSill,
    shapeTop, undersideAt, visibleRoofPieces, wallTopProfile, isPitched, cutChimneys, chimneyTop, eaveRuns, downpipes, soffits, gableEnds
} from './roof.js';
import { frameSolid, readFrame } from './gable-frame.js';
import {
    defaultRisers, defaultWinders, recognizeStairs, spiralLayout, stairFromCorners, stairLayout, stairExit, stairRailPosts, stairTreads, treadHeightAt
} from './stairs.js';
import { floorRooms, keepRenamed, labelPlace, polygonContains, recognizeRooms } from './rooms.js';
import { clearSpan, dimensionDrawing, dimensionOffset, formatLength, insideWall, lockToAxis, measureBetween, measureText, snapToGeometry, wallCorners } from './measure.js';
import { MATERIAL_COLUMNS, ROOM_COLUMNS, buildingStats, floorRows, houseRows, materialCells, roomCells, statsToCsv } from './stats.js';
import { MAX_PLINTH as TERRAIN_MAX_PLINTH, groundAround, groundHatch, groundLevel as flatGroundLevel, hasTerrain as hasFlatTerrain, openSpans, plinth, plinthArea } from './outdoor.js';
import { contourStep, levelLabel, terrainSurface } from './terrain.js';
import { kerbStrips, pavingTotals, piecesArea, stitchPieces } from './paving.js';
import {
    DEFAULT_TREAD, RULES, boundary, coverPosts, coverRect, describeRaised, doorSteps, gateRamp, surfaceHeight, isRaised, outdoorLayout, outdoorShape,
    outsideOfOpening, railLength, railRuns, raisedAt, raisedBy, stepsFor
} from './terrace.js';
import { PLOT_KINDS, limitCheck, movePoints, northFor, planAngle, plotBalance, plotDistances, plotShape, recognizePlot, resizeSide } from './plot.js';
import { noteLeader } from './notes.js';
import { alignShifts, canTurn, countByType, polishNounForm, dragMode, itemKey, itemsTransform, mirrorAcross, moveItems, rectSelect, selectionSummary, toggleItem, withoutCovered } from './selection.js';
import { moveWall, moveWallEnd, clearances, clearanceDelta, snapOffset, wallNormal } from './wall-edit.js';
import { CITIES, DEFAULT_PLACE, formatHour, litHours, sunDirection, sunPosition, sunTimes } from './sun.js';
import {
    MEP_ITEM_COLUMNS, MEP_LAYERS, MEP_TYPES, MOUNTS, colorOf, cornerDistance, defaultSize, facePosition, formatAmount, hatch, heatingField, mepItemCells, mepReport, nearestFace,
    openingUnder, reattachPoints, symbolBox, symbolLines, symbolShifts, typeOf
} from './mep.js';
import {
    HEADROOM, clearAbove, cutTriangles, fillOutline, flipSection, formatLevel, fromSection, moveSection, nextSectionName, outlineOf, outlineSpans, roomHeights, sectionFrame,
    sectionLevels, sectionSpan, spreadLabels, straightEnd, toSection
} from './section.js';
import {
    FORMATS, SCALES, buildSheet, chainItems, chainPad, depthMap, fitsSheet, furnitureItems, isPictureSheet, itemBounds, openingItems, outerChains, suggestSheets, visibleEdges, wallLayerPolygons, wallPolygons
} from './drawing.js';
import { cornerViews, elevationSides } from './elevation.js';
import {
    COLORS, DEFAULT_FINISHES, FACADE_SCHEMES, LAYOUT_NAMES, MATERIALS, PLACE_NAMES, REPORT_NAMES, carryFinishes, clipToRect, finishKey, finishName, isGrainFlat, isGreen, materialReport, patternTile, readFinish, registerCustomMaterial, sideSpans, splitFace, tileSize, usedCustomMaterials
} from './materials.js';
import { bandBoxes, claddingBoxes } from './cladding.js';
import { PANEL_STYLES, baseboardRuns, ceilingBeams, insetOutline, readInterior, runsLength, wainscotItems } from './interior.js';
import { planeFaces, splitAcross } from './wall-plane.js';
import { JOINERY_COLUMNS, joinerySchedule, joineryTableRows } from './schedules.js';
import { toDxf } from './dxf.js';
import { CHECK_RULES, checkDoors, checkFronts, checkKitchens, checkPassages, checkRooms, checkSashes, checkSwings, checkWindows } from './checks.js';
import { JOURNAL_KINDS, formatDate, isValidDate, journalSummary, photoSize, sortedEntries } from './journal.js';
import { activeVariantId, addVariant, removeVariant, renameVariant, switchVariant, variantList, variantProjects } from './variants.js';
import { meshesToGlb, meshesToObj } from './model-export.js';
import { FIXTURES, KELVINS, LED_LENGTH, applyScene, fixtureParts, kelvinColor, lampPower, readLamp } from './luminaires.js';
import { CUBE_FACES, equirect } from './panorama.js';
import { OCCLUSION, OCCLUSION_FRAGMENT, OCCLUSION_VERTEX, hemisphereKernel } from './occlusion.js';
import { flightPath, orbitPath } from './flythrough.js';
import { BEARING, FROST_ZONES, foundationLayout, lintelSchedule, readFoundation } from './foundations.js';
import { ASSEMBLIES, GROUND_FACTOR, LAYERS, RULES as U_RULES, assemblyThickness, readEnvelope, roomHeatLoss, roomTemperature, uValue } from './assemblies.js';
import { meshesToUsdz } from './usdz.js';
import { packFor, tileBand, tileEstimate } from './tiles.js';
import { SnapshotStore } from './project-snapshot.js';
import { MotionScale, QUALITIES, maxRatio } from './render-quality.js';
import { MAX_STEP, boxSolid, movePerson, outsidePlace, startPlace, wallSolids } from './walk.js';

function logToHost(level, source, message) {
    try {
        if (window.chrome && window.chrome.webview) {
            window.chrome.webview.postMessage({
                type: 'LOG_EVENT',
                level: String(level || 'INFO'),
                source: String(source || 'JS'),
                message: String(message || '')
            });
        }
    } catch {
        // Nie pozwól, aby logger przerwał działanie aplikacji
    }
}

window.addEventListener('error', event => {
    const stack = event.error && event.error.stack ? `\n${event.error.stack}` : '';
    const msg = `${event.message} (${event.filename || 'app.js'}:${event.lineno}:${event.colno})${stack}`;
    console.error('Błąd globalny JS:', event.error || event.message);
    logToHost('ERROR', 'JS', msg);
    if (typeof setTelemetry === 'function') {
        setTelemetry(`Błąd JS [${event.lineno}]: ${event.message}`, true);
    }
});
window.addEventListener('unhandledrejection', event => {
    const reason = event.reason && event.reason.stack ? event.reason.stack : String(event.reason);
    console.error('Unhandled Promise Rejection:', event.reason);
    logToHost('ERROR', 'JS', `Unhandled Promise Rejection: ${reason}`);
});

// ============================================================================
// 1. BIM DOMAIN MODEL & COMMAND HISTORY MANAGER (Undo/Redo Ctrl+Z / Ctrl+Y)
// ============================================================================
let uidCounter = 1000;
const nextId = (prefix = 'id') => `${prefix}_${++uidCounter}_${Math.random().toString(36).slice(2, 6)}`;

class CommandHistoryManager {
    constructor(maxSize = 100) {
        this.undoStack = [];
        this.redoStack = [];
        this.maxSize = maxSize;
    }
    pushSnapshot(description, stateBeforeJson, stateAfterJson, restoreCallback) {
        this.undoStack.push({ description, stateBeforeJson, stateAfterJson, restoreCallback });
        if (this.undoStack.length > this.maxSize) this.undoStack.shift();
        this.redoStack = [];
        updateUndoRedoUI();
    }
    undo() {
        if (this.undoStack.length === 0) return;
        const cmd = this.undoStack.pop();
        this.redoStack.push(cmd);
        cmd.restoreCallback(cmd.stateBeforeJson);
        markDirty();
        updateUndoRedoUI();
        setTelemetry(`Cofnięto: ${cmd.description}`);
    }
    redo() {
        if (this.redoStack.length === 0) return;
        const cmd = this.redoStack.pop();
        this.undoStack.push(cmd);
        cmd.restoreCallback(cmd.stateAfterJson);
        markDirty();
        updateUndoRedoUI();
        setTelemetry(`Ponowiono: ${cmd.description}`);
    }
    clear() {
        this.undoStack = [];
        this.redoStack = [];
        updateUndoRedoUI();
    }
}

const commandHistory = new CommandHistoryManager();
const snapshots = new SnapshotStore(() => nextId('img')); // obrazy podkładów poza historią cofania

/** Wywołaj, gdy cały projekt zastępuje inny. */
function resetHistory() {
    commandHistory.clear();
    snapshots.clear();
}
const gltfLoader = new GLTFLoader();
const customGltfCache = new Map(); // assetId -> normalized THREE.Group template

function createStarterProject() {
    const wSW = { id: 'w_sw', start: { x: -3.2, z: -2.2 }, end: { x: 0.4, z: -2.2 }, thickness: 0.24, height: 2.75, openings: [
        { id: 'op_win1', type: 'WINDOW', dist: 1.8, width: 1.40, height: 1.50, sill: 0.85, flip: false }
    ], mep: [] };
    const wSE = { id: 'w_se', start: { x: 0.4, z: -2.2 }, end: { x: 3.2, z: -2.2 }, thickness: 0.24, height: 2.75, openings: [
        { id: 'op_door_main', type: 'DOOR', dist: 1.4, width: 0.95, height: 2.05, sill: 0.0, flip: false }
    ], mep: [
        { id: 'mep_sw_main', category: 'SWITCH_SINGLE', dist: 0.65, elev: 1.10, worldPos: { x: 1.05, y: 1.10, z: -2.07 }, normal: { x: 0, y: 0, z: 1 } }
    ] };
    const wE = { id: 'w_e', start: { x: 3.2, z: -2.2 }, end: { x: 3.2, z: 2.2 }, thickness: 0.24, height: 2.75, openings: [], mep: [
        { id: 'mep_sock_blat1', category: 'SOCKET_230', dist: 1.60, elev: 1.10, worldPos: { x: 3.07, y: 1.10, z: -0.60 }, normal: { x: -1, y: 0, z: 0 } },
        { id: 'mep_water_c', category: 'WATER_COLD', dist: 3.00, elev: 0.55, worldPos: { x: 3.07, y: 0.55, z: 0.80 }, normal: { x: -1, y: 0, z: 0 } },
        { id: 'mep_water_h', category: 'WATER_HOT', dist: 2.80, elev: 0.55, worldPos: { x: 3.07, y: 0.55, z: 0.60 }, normal: { x: -1, y: 0, z: 0 } },
        { id: 'mep_sewage', category: 'SEWAGE_50', dist: 2.90, elev: 0.42, worldPos: { x: 3.07, y: 0.42, z: 0.70 }, normal: { x: -1, y: 0, z: 0 } }
    ] };
    const wNE = { id: 'w_ne', start: { x: 3.2, z: 2.2 }, end: { x: 0.4, z: 2.2 }, thickness: 0.24, height: 2.75, openings: [], mep: [] };
    const wNW = { id: 'w_nw', start: { x: 0.4, z: 2.2 }, end: { x: -3.2, z: 2.2 }, thickness: 0.24, height: 2.75, openings: [
        { id: 'op_win2', type: 'WINDOW', dist: 1.8, width: 1.40, height: 1.50, sill: 0.85, flip: false }
    ], mep: [] };
    const wW = { id: 'w_w', start: { x: -3.2, z: 2.2 }, end: { x: -3.2, z: -2.2 }, thickness: 0.24, height: 2.75, openings: [], mep: [
        { id: 'mep_sock_sofa', category: 'SOCKET_230', dist: 0.85, elev: 0.30, worldPos: { x: -3.07, y: 0.30, z: 1.35 }, normal: { x: 1, y: 0, z: 0 } }
    ] };
    const wPart = { id: 'w_part', start: { x: 0.4, z: -2.2 }, end: { x: 0.4, z: 2.2 }, thickness: 0.12, height: 2.75, openings: [
        { id: 'op_door_int', type: 'DOOR', dist: 2.2, width: 0.90, height: 2.05, sill: 0.0, flip: false }
    ], mep: [] };

    const innerEastX = 3.2 - 0.12;
    const innerWestX = -3.2 + 0.12;

    const groundFloor = {
        id: 'floor_0',
        name: 'Parter',
        levelIndex: 0,
        elevationY: 0.0,
        defaultHeight: 2.75,
        isAttic: false,
        blueprint: { dataUrl: null, metersPerPixel: 0.01, widthPx: 1000, heightPx: 800, visible: true },
        walls: [wSW, wSE, wE, wNE, wNW, wW, wPart],
        columns: [],
        furnitures: [
            { id: 'f_fridge', assetId: 'appliance_fridge_60', pos: { x: innerEastX, y: 0, z: -1.20 }, rotY: -Math.PI / 2, wallId: 'w_e', hazard: false },
            { id: 'f_cab1', assetId: 'cabinet_base_60', pos: { x: innerEastX, y: 0, z: -0.60 }, rotY: -Math.PI / 2, wallId: 'w_e', hazard: false },
            { id: 'f_dw', assetId: 'appliance_dishwasher_60', pos: { x: innerEastX, y: 0, z: 0.00 }, rotY: -Math.PI / 2, wallId: 'w_e', hazard: true },
            { id: 'f_sink', assetId: 'cabinet_sink_80', pos: { x: innerEastX, y: 0, z: 0.70 }, rotY: -Math.PI / 2, wallId: 'w_e', hazard: true },
            { id: 'f_wallcab1', assetId: 'cabinet_wall_60', pos: { x: innerEastX, y: 1.45, z: -0.60 }, rotY: -Math.PI / 2, wallId: 'w_e', hazard: false },
            { id: 'f_wallcab2', assetId: 'cabinet_wall_60', pos: { x: innerEastX, y: 1.45, z: 0.00 }, rotY: -Math.PI / 2, wallId: 'w_e', hazard: false },
            { id: 'f_sofa', assetId: 'furniture_sofa_220', pos: { x: innerWestX, y: 0, z: 0.00 }, rotY: Math.PI / 2, wallId: 'w_w', hazard: false },
            { id: 'f_table', assetId: 'furniture_table_160', pos: { x: -1.10, y: 0, z: -0.40 }, rotY: 0, wallId: null, hazard: false }
        ],
        ceilingLights: [
            { id: 'light_kuchnia', category: 'CEILING_LIGHT', worldPos: { x: 1.80, y: 2.73, z: 0.0 }, normal: { x: 0, y: -1, z: 0 } },
            { id: 'light_salon', category: 'CEILING_LIGHT', worldPos: { x: -1.40, y: 2.73, z: 0.0 }, normal: { x: 0, y: -1, z: 0 } }
        ],
        mepLinks: [
            { id: 'lnk_1', switchId: 'mep_sw_main', lightId: 'light_kuchnia' },
            { id: 'lnk_2', switchId: 'mep_sw_main', lightId: 'light_salon' }
        ]
    };

    const firstFloor = {
        id: 'floor_1',
        name: 'Piętro 1',
        levelIndex: 1,
        elevationY: 3.00,
        defaultHeight: 2.75,
        isAttic: false,
        blueprint: { dataUrl: null, metersPerPixel: 0.01, widthPx: 1000, heightPx: 800, visible: true },
        walls: [
            { id: 'aw_s', start: { x: -3.2, z: -2.2 }, end: { x: 3.2, z: -2.2 }, thickness: 0.24, height: 2.75, openings: [], mep: [] },
            { id: 'aw_e', start: { x: 3.2, z: -2.2 }, end: { x: 3.2, z: 2.2 }, thickness: 0.24, height: 2.75, openings: [
                { id: 'aop_win1', type: 'WINDOW', dist: 2.2, width: 1.10, height: 1.25, sill: 0.85, flip: false }
            ], mep: [] },
            { id: 'aw_n', start: { x: 3.2, z: 2.2 }, end: { x: -3.2, z: 2.2 }, thickness: 0.24, height: 2.75, openings: [], mep: [] },
            { id: 'aw_w', start: { x: -3.2, z: 2.2 }, end: { x: -3.2, z: -2.2 }, thickness: 0.24, height: 2.75, openings: [
                { id: 'aop_win2', type: 'WINDOW', dist: 2.2, width: 1.10, height: 1.25, sill: 0.85, flip: false }
            ], mep: [] },
            { id: 'aw_part', start: { x: 0.4, z: -2.2 }, end: { x: 0.4, z: 2.2 }, thickness: 0.12, height: 2.75, openings: [
                { id: 'aop_door', type: 'DOOR', dist: 2.2, width: 0.85, height: 2.00, sill: 0.0, flip: false }
            ], mep: [] }
        ],
        columns: [],
        furnitures: [],
        ceilingLights: [],
        mepLinks: []
    };

    return {
        schemaVersion: '5.0.0',
        timeOfDayHours: 14.5,
        activeFloorIndex: 0,
        showRoofMesh: false,
        floors: [groundFloor, firstFloor]
    };
}

let projectData = createStarterProject();

/** Import rzutu zastępuje ściany przykładowego domu, więc jego meble, lampy i gniazdka też znikają. */
const clearStarterContent = (() => {
    const { walls, furnitures, ceilingLights, mepLinks } = createStarterProject().floors[0];
    const ids = new Set([...walls, ...walls.flatMap(w => w.mep), ...furnitures, ...ceilingLights, ...mepLinks].map(x => x.id));
    const own = list => (list || []).filter(x => !ids.has(x.id));
    return floor => {
        if (!floor.walls.some(w => ids.has(w.id))) return;
        for (const wall of floor.walls) wall.mep = own(wall.mep);
        for (const key of ['furnitures', 'ceilingLights', 'mepLinks']) floor[key] = own(floor[key]);
    };
})();
const getActiveFloor = () => projectData.floors[projectData.activeFloorIndex];

function executeWithUndo(description, mutatorFn) {
    const beforeJson = snapshots.pack(projectData);
    mutatorFn();
    const afterJson = snapshots.pack(projectData);
    commandHistory.pushSnapshot(description, beforeJson, afterJson, (restoredJson) => {
        // Nazwa zależy od pliku, a godzina i data to ustawienia widoku, więc cofanie ich nie rusza
        const { name, timeOfDayHours, sunDate, gardenAge, showGrass, showOutdoor } = projectData;
        projectData = { ...snapshots.unpack(restoredJson), name, timeOfDayHours, sunDate, gardenAge, showGrass, showOutdoor };
        rebuildEntireScene();
    });
    if (beforeJson !== afterJson) markDirty();
    rebuildEntireScene();
}

// ============================================================================
// 2. BUILT-IN FURNITURE & KITCHEN CATALOG DEFINITIONS (Sprint 3)
// ============================================================================
// Wyposażenie ogrodu to meble kondygnacji stojącej na terenie; stoją na terenie albo tarasie, nie na podłodze
const isGardenAsset = assetId => !!(GARDEN[assetId] || PLANTS[assetId]);
/** Wiek ogrodu w latach: ustawienie widoku jak data słońca, rośliny mają wielkość z tego wieku. */
const gardenAge = () => projectData.gardenAge || 0;
const plantCatalog = age => Object.fromEntries(Object.keys(PLANTS).map(id => [id, { ...PLANTS[id], size: plantSize(id, age), mountY: 0, snapWall: false, hazard: false, hasDoor: false }]));
const CATALOG_ITEMS = {
    ...FURNITURE,
    ...Object.fromEntries(Object.entries(GARDEN).map(([id, e]) => [id, { ...e, mountY: 0, snapWall: false, hazard: false, hasDoor: false }])),
    ...plantCatalog(0),
    cabinet_base_60: { name: 'Szafka Dolna 60 cm', size: { x: 0.60, y: 0.85, z: 0.60 }, mountY: 0.0, snapWall: true, hazard: false, hasDoor: true },
    cabinet_sink_80: { name: 'Szafka ze Zlewem 80 cm', size: { x: 0.80, y: 0.85, z: 0.60 }, mountY: 0.0, snapWall: true, hazard: true, hasDoor: true },
    appliance_dishwasher_60: { name: 'Zmywarka 60 cm AGD', size: { x: 0.60, y: 0.85, z: 0.60 }, mountY: 0.0, snapWall: true, hazard: true, hasDoor: true },
    cabinet_wall_60: { name: 'Szafka Wisząca 60 cm', size: { x: 0.60, y: 0.72, z: 0.35 }, mountY: 1.45, snapWall: true, hazard: false, hasDoor: true },
    appliance_fridge_60: { name: 'Lodówka 60×200 cm', size: { x: 0.60, y: 2.00, z: 0.65 }, mountY: 0.0, snapWall: true, hazard: false, hasDoor: true },
    furniture_sofa_220: { name: 'Sofa Salonowa 220 cm', size: { x: 2.20, y: 0.82, z: 0.95 }, mountY: 0.0, snapWall: true, hazard: false, hasDoor: false },
    furniture_table_160: { name: 'Stół Jadalniany 160×90', size: { x: 1.60, y: 0.76, z: 0.90 }, mountY: 0.0, snapWall: false, hazard: false, hasDoor: false },
    custom_glb: { name: 'Własny Model 3D (.GLB)', size: { x: 0.60, y: 0.85, z: 0.60 }, mountY: 0.0, snapWall: true, hazard: false, hasDoor: false }
};

// ============================================================================
// 3. THREE.JS PBR ENGINE, CAMERAS, LIGHTING & MATERIALS
// ============================================================================
const canvas = document.getElementById('viewport-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // cienie liczone tylko po invalidateShadows()
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

// Jakość obrazu jest ustawieniem tego komputera, a nie projektu
const QUALITY_KEY = 'render-quality', COUNTER_KEY = 'frame-counter';
let renderQuality = QUALITIES.includes(localStorage.getItem(QUALITY_KEY)) ? localStorage.getItem(QUALITY_KEY) : 'AUTO';
const motionScale = new MotionScale();
let renderSize = '';

/** Rozmiar obrazu z okna, gęstości pikseli bieżącego ekranu i jakości. W ruchu może być mniejszy. */
function applyRenderSize(inMotion = false) {
    const ratio = maxRatio(renderQuality, window.devicePixelRatio) * (inMotion && renderQuality === 'AUTO' ? motionScale.scale : 1);
    const size = [window.innerWidth, window.innerHeight, ratio].join('x');
    if (size === renderSize) return;
    renderSize = size;
    renderer.setPixelRatio(ratio);
    renderer.setSize(window.innerWidth, window.innerHeight);
}
applyRenderSize();

// Obraz rysuje się tylko przez chwilę po zdarzeniu, które mogło go zmienić. Poza tym karta graficzna odpoczywa.
const AWAKE_MS = 1500;
let awakeUntil = 0;
const wakeRenderer = () => { awakeUntil = performance.now() + AWAKE_MS; };
['pointermove', 'mousemove', 'mousedown', 'mouseup', 'wheel', 'keydown', 'keyup', 'click', 'input', 'change', 'resize', 'focus', 'pointerlockchange', 'visibilitychange']
    .forEach(type => window.addEventListener(type, wakeRenderer, { capture: true, passive: true }));
window.chrome?.webview?.addEventListener('message', wakeRenderer);

/** Wywołaj, gdy zmieniło się coś, co rzuca cień, albo położenie słońca. */
function invalidateShadows() {
    renderer.shadowMap.needsUpdate = true;
    wakeRenderer();
}

// Obiekty usunięte ze sceny zwalniają pamięć karty dopiero po narysowaniu nowych:
// wcześniej karta wyrzuciłaby programy cieniujące, których nowe obiekty zaraz potrzebują
let retiredObjects = [];
const isShared = resource => resource.userData.shared;

function retireChildren(group) {
    retiredObjects.push(...group.children);
    group.clear();
}

function disposeRetired() {
    for (const root of retiredObjects) root.traverse(object => {
        if (object.isSprite) return; // wspólna geometria Three.js i podpisy z pamięci podręcznej
        if (object.geometry && !isShared(object.geometry)) object.geometry.dispose();
        for (const material of [object.material].flat()) if (material && !isShared(material)) material.dispose();
    });
    if (retiredObjects.length) { evictGeometries(); evictFinishes(); }
    retiredObjects = [];
}

// Bryły takie same jak w poprzedniej scenie są używane ponownie: wysłanie kilkuset nowych
// do karty graficznej trwa pół sekundy, a zmiana dotyczy zwykle jednej ściany lub mebla
const geometryCache = new Map(); // klucz -> { geometry, generation }
let sceneGeneration = 0;
const planeCache = new Map(); // lica jednej ściany przez wszystkie piętra (wallPlane), do następnej przebudowy
const bandCache = new Map(); // pasy stropu na elewacji (slabBands), do następnej przebudowy
let isRebuilding = false; // poza przebudową powstają tylko podglądy, inne przy każdym ruchu myszy

function cachedGeometry(key, create) {
    let entry = geometryCache.get(key);
    if (!entry && !isRebuilding) return create();
    if (!entry) {
        entry = { geometry: create() };
        entry.geometry.userData.shared = true;
        geometryCache.set(key, entry);
    }
    entry.generation = sceneGeneration;
    return entry.geometry;
}

const boxGeometry = (w, h, d) => cachedGeometry(`box ${w} ${h} ${d}`, () => new THREE.BoxGeometry(w, h, d));

/** Ta sama bryła z poprzedniej sceny, jeśli ma identyczną treść; nowej nikt nie może potem zmieniać. */
function reuseGeometry(geometry) {
    const key = JSON.stringify([
        ...['position', 'normal', 'uv'].map(name => geometry.attributes[name] && Array.from(geometry.attributes[name].array)),
        geometry.index && Array.from(geometry.index.array), geometry.groups
    ]);
    return cachedGeometry(key, () => geometry);
}

/** Zwalnia bryły, których nie użyła ostatnia przebudowa. */
function evictGeometries() {
    for (const [key, { geometry, generation }] of geometryCache) {
        if (generation === sceneGeneration) continue;
        geometry.dispose();
        geometryCache.delete(key);
    }
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x181c24);

// Procedural architectural grid
const gridHelper = new THREE.GridHelper(30, 30, 0x3b485e, 0x252c3a);
gridHelper.position.y = -0.002;
scene.add(gridHelper);

// Cameras: Perspective (3D Orbit & FPP Walkthrough) + Orthographic (2D Top-Down & 2D Wall Elevation)
const perspCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.06, 300);
const orthoCamera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.05, 300);
let activeCamera = perspCamera;
let is2DOrthoMode = false;
let isWallElevation2DMode = false;
let isWalkthroughFPP = false;

// Limity oddalenia; resetCameraCenterFit() podnosi je dla dużych budynków
const zoomLimits = { distance: 45, orthoScale: 35 };
let elevationWall = null; // ściana oglądana w widoku 2D elewacji
const elevationNormal = new THREE.Vector3(0, 0, 1); // jej strona, z której się patrzy

// Orbit Camera State
const camOrbit = {
    target: new THREE.Vector3(0, 0.8, 0),
    distance: 11.5,
    yaw: -0.65,
    pitch: 0.68,
    orthoScale: 5.5
};

// FPP Walkthrough State
const fppState = {
    pos: new THREE.Vector3(1.1, 0.08, -0.8),
    yaw: 0,
    pitch: 0,
    eyeHeight: 1.68,
    keys: { w: false, a: false, s: false, d: false, shift: false }
};
let isRoomLightingOn = true;

// Real-Time PBR Lighting (Sun + Hemisphere Sky + Interior Point Lights)
const hemiLight = new THREE.HemisphereLight(0xddeeff, 0x3d362d, 0.65);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff6e5, 2.2);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 70;
const dShadow = 18;
sunLight.shadow.camera.left = -dShadow;
sunLight.shadow.camera.right = dShadow;
sunLight.shadow.camera.top = dShadow;
sunLight.shadow.camera.bottom = -dShadow;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Światło rozproszone wnętrz w spacerze: zastępuje odbicia od ścian, których silnik nie liczy.
// Słabe światło z boku różnicuje jasność ścian, żeby narożniki były widoczne.
const interiorLight = new THREE.AmbientLight(0xfff1de, 0);
const interiorSideLight = new THREE.DirectionalLight(0xfff1de, 0);
interiorSideLight.position.set(6, 4, 3);
scene.add(interiorLight, interiorSideLight);
let daylight = 1; // 0 w nocy, 1 przy wysokim słońcu

// Niebo i trawa stoją poza buildingGroup, więc nie powstają od nowa przy przebudowie i nie wchodzą do przekroju.
const skyColors = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: 0 }, gain: { value: 1 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: skyColors,
    vertexShader: `varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 top, horizon, sun; uniform float glow, gain;
        void main() {
            vec3 dir = normalize(vDir);
            float toSun = max(dot(dir, sun), 0.0);
            vec3 color = mix(horizon, top, pow(clamp(dir.y, 0.0, 1.0), 0.55)) + glow * vec3(1.0, 0.86, 0.66) * (pow(toSun, 1500.0) * 3.0 + pow(toSun, 24.0) * 0.22);
            gl_FragColor = vec4(color * gain, 1.0);
            #include <colorspace_fragment>
        }`
}));
sky.frustumCulled = false;
sky.renderOrder = -10;
scene.add(sky);

// Otoczenie, które odbija się w szybach, metalu i płytkach i świeci z nieba na ściany: to samo niebo nad płaską ziemią.
// Na rzucie, w przekroju i na elewacjach jest czarne (bez zmiany shaderów), więc wyglądają jak bez niego.
const ENV = { gain: 0.5, ground: new THREE.Color(0x5d5a4c) };
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(), envGround = new THREE.Mesh(new THREE.CircleGeometry(40, 32).rotateX(-Math.PI / 2).translate(0, -1.5, 0), new THREE.MeshBasicMaterial({ toneMapped: false }));
const envSky = new THREE.Mesh(sky.geometry, sky.material);
envSky.frustumCulled = false;
envSky.renderOrder = -10;
envScene.add(envSky, envGround);
const blackScene = new THREE.Scene();
blackScene.background = new THREE.Color(0x000000);
const blackEnvironment = pmrem.fromScene(blackScene).texture;
let skyEnvironment = null, skyEnvironmentKey = '';

function applyEnvironment() {
    scene.environment = (is2DOrthoMode || isWallElevation2DMode) && !isWalkthroughFPP ? blackEnvironment : skyEnvironment?.texture || blackEnvironment;
}

/** Odtwarza mapę otoczenia po zmianie kolorów nieba (pora dnia). */
function bakeEnvironment() {
    const { top, horizon, sun, glow, gain } = skyColors;
    const key = [top.value.getHexString(), horizon.value.getHexString(), ...sun.value.toArray().map(v => v.toFixed(2)), glow.value].join();
    if (key === skyEnvironmentKey) return;
    skyEnvironmentKey = key;
    gain.value = ENV.gain;
    envGround.material.color.copy(ENV.ground).multiplyScalar(0.15 + 0.6 * daylight);
    const old = skyEnvironment;
    skyEnvironment = pmrem.fromScene(envScene);
    gain.value = 1;
    applyEnvironment();
    old?.dispose();
}

const GRASS_REACH = 250, GRASS_TILE = 3; // m

function grassTexture() {
    const size = 512, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = canvas.height = size;
    ctx.fillStyle = '#6c8050';
    ctx.fillRect(0, 0, size, size);
    let seed = 7; // zawsze ta sama trawa
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 9000; i++) {
        const x = random() * size, y = random() * size, angle = random() * Math.PI * 2, length = 4 + random() * 7;
        ctx.strokeStyle = `hsla(${76 + random() * 24}, ${20 + random() * 16}%, ${26 + random() * 26}%, 0.55)`;
        // Źdźbła przy brzegu powtarzają się po drugiej stronie, żeby kafelki nie miały szwów
        for (const dx of [0, x < 12 ? size : x > size - 12 ? -size : null]) for (const dy of [0, y < 12 ? size : y > size - 12 ? -size : null]) {
            if (dx === null || dy === null) continue;
            ctx.beginPath();
            ctx.moveTo(x + dx, y + dy);
            ctx.lineTo(x + dx + Math.cos(angle) * length, y + dy + Math.sin(angle) * length);
            ctx.stroke();
        }
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    return map;
}

const grassMaterial = new THREE.MeshLambertMaterial({ map: grassTexture() });
// Druga, rozciągnięta próbka ukrywa powtarzanie wzoru, a daleko trawa przechodzi w kolor horyzontu
grassMaterial.onBeforeCompile = shader => {
    shader.uniforms.horizon = skyColors.horizon;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvEye = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye; uniform vec3 horizon;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.55 + 2.3 * texture2D(map, vMapUv * 0.09).g;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(horizon, 1.0)).rgb, smoothstep(40.0, 230.0, length(vEye)));');
};
const grass = new THREE.Mesh(new THREE.BufferGeometry(), grassMaterial);
grass.receiveShadow = true;
scene.add(grass);
let grassKey = '';

const isGrassOn = () => projectData.showGrass ?? hasTerrain(projectData);

/** Kolory nieba dla wysokości słońca w stopniach: noc, świt albo zmierzch, dzień. */
function paintSky(altitude, direction) {
    const mix = (from, to, t) => new THREE.Color(from).lerp(new THREE.Color(to), Math.max(0, Math.min(1, t)));
    const dawn = (altitude + 7) / 8, day = (altitude - 1) / 14;
    skyColors.top.value.copy(mix(0x070a11, 0x4b6796, dawn)).lerp(new THREE.Color(0x4a86c8), Math.max(0, Math.min(1, day)));
    skyColors.horizon.value.copy(mix(0x121824, 0xe3b08c, dawn)).lerp(new THREE.Color(0xc6d9e6), Math.max(0, Math.min(1, day)));
    skyColors.sun.value.copy(direction);
    skyColors.glow.value = altitude > -0.833 ? 1 : 0;
}

const MAT = {
    wallFront: new THREE.MeshStandardMaterial({ color: 0xf3f2ee, roughness: 0.82, metalness: 0.02, side: THREE.DoubleSide }),
    wallEdge: new THREE.MeshStandardMaterial({ color: 0xc5c4be, roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide }),
    wallSelected: new THREE.MeshStandardMaterial({ color: 0x4dabf7, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide }),
    roofEdge: new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.85, side: THREE.DoubleSide }),
    roofSelected: new THREE.MeshStandardMaterial({ color: 0x339af0, roughness: 0.6, side: THREE.DoubleSide }),
    frameAnthracite: new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.4, metalness: 0.3 }),
    doorWood: new THREE.MeshStandardMaterial({ color: 0x9c6b3b, roughness: 0.48, metalness: 0.05 }),
    // Bez transmission: wymagałoby rysowania całej sceny drugi raz w każdej klatce
    coverPlan: new THREE.MeshBasicMaterial({ color: 0x495057, transparent: true, opacity: 0.75 }),
    windowGlass: new THREE.MeshStandardMaterial({ color: 0xa5d8ff, transparent: true, opacity: 0.26, roughness: 0.08, depthWrite: false }),
    cabinetBody: new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.6, metalness: 0.05 }),
    cabinetFront: new THREE.MeshStandardMaterial({ color: 0x344050, roughness: 0.32, metalness: 0.12 }),
    countertopOak: new THREE.MeshStandardMaterial({ color: 0xc4945a, roughness: 0.38, metalness: 0.05 }),
    inoxMetal: new THREE.MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.25, metalness: 0.82 }),
    sofaFabric: new THREE.MeshStandardMaterial({ color: 0x495668, roughness: 0.85, metalness: 0.02 }),
    mepWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.05 }),
    mepRed400: new THREE.MeshStandardMaterial({ color: 0xe03131, roughness: 0.35, metalness: 0.1 }),
    mepBlueCold: new THREE.MeshStandardMaterial({ color: 0x1c7ed6, roughness: 0.3, metalness: 0.3 }),
    mepRedHot: new THREE.MeshStandardMaterial({ color: 0xf03e3e, roughness: 0.3, metalness: 0.3 }),
    mepSewage: new THREE.MeshStandardMaterial({ color: 0x6c757d, roughness: 0.5, metalness: 0.1 }),
    mepEmissiveOn: new THREE.MeshStandardMaterial({ color: 0xfff9db, emissive: 0xffe066, emissiveIntensity: 2.5 }),
    mepEmissiveOff: new THREE.MeshStandardMaterial({ color: 0x868e96, emissive: 0x000000, emissiveIntensity: 0 }),
    previewValid: new THREE.MeshBasicMaterial({ color: 0x20c997, transparent: true, opacity: 0.58, side: THREE.DoubleSide }),
    previewInvalid: new THREE.MeshBasicMaterial({ color: 0xff4d4f, transparent: true, opacity: 0.68, side: THREE.DoubleSide }),
    concreteColumn: new THREE.MeshStandardMaterial({ color: 0xced4da, roughness: 0.85, metalness: 0.05 }),
    concreteColumnSelected: new THREE.MeshStandardMaterial({ color: 0x4dabf7, roughness: 0.5, metalness: 0.1 }),
    linen: new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.9, metalness: 0 }),
    glow: new THREE.MeshStandardMaterial({ color: 0xff922b, emissive: 0xff7a1a, emissiveIntensity: 1.2 }),
    terrace: new THREE.MeshStandardMaterial({ color: 0xa9adb0, roughness: 0.9, metalness: 0.02 }),
    darkTrim: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.5, metalness: 0.1 })
};

Object.values(MAT).forEach(material => { material.userData.shared = true; });

const buildingGroup = new THREE.Group();
scene.add(buildingGroup);

const previewGroup = new THREE.Group();
scene.add(previewGroup);

// Live Dimension Lines for MEP & Wall Drawing
const dimLineHoriz = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0x3bc9db, depthTest: false })
);
const dimLineVert = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0x69db7c, depthTest: false })
);
dimLineHoriz.visible = false;
dimLineVert.visible = false;
scene.add(dimLineHoriz, dimLineVert);

// Interactive objects registry for Raycasting & Walkthrough animations
let wallPickMeshes = [];
let selectableObjects = [];
let walkthroughInteractables = [];
const openPassages = new Map(); // id otworu → funkcja zwracająca [od, do] wzdłuż ściany, gdy jest otwarty, albo null
let walkSolids = null;          // przeszkody w spacerze, liczone ponownie po przebudowie i po ruszeniu drzwi
let animatedDoors = [];
let switchLightMap = new Map(); // switchId -> [{ key, ref }]
const lampRefs = new Map();     // id lampy -> { light, bulbMat, power, floorIdx, id, on }, odświeżane przy przebudowie sceny
const lampsOff = new Set();     // lampy zgaszone w spacerze
let isSceneSet = false;         // światła ustawione oknem „Sceny światła” zostają przy wejściu do spaceru
let switchTilts = [];           // ustawiają klawisze włączników po zmianie świateł

// ============================================================================
// 4. GEOMETRY ALGORITHMS: MITER JOINS, ATTIC PLANE CLIPPING & WALL MESHES
// ============================================================================
function intersectLines2D(p1, d1, p2, d2) {
    const cross = d1.x * d2.z - d1.z * d2.x;
    if (Math.abs(cross) < 1e-5) return null;
    const dx = p2.x - p1.x;
    const dz = p2.z - p1.z;
    const t = (dx * d2.z - dz * d2.x) / cross;
    return { x: p1.x + d1.x * t, z: p1.z + d1.z * t };
}

function dist2D(a, b) {
    return Math.hypot(b.x - a.x, b.z - a.z);
}

function normalize2D(v) {
    const len = Math.hypot(v.x, v.z);
    return len > 1e-6 ? { x: v.x / len, z: v.z / len } : { x: 1, z: 0 };
}

function setWallMiterCorner(miters, edge, resL, resR) {
    const m = miters.get(edge.wall.id);
    if (!m) return;
    if (edge.isStart) {
        m.startLeft = resL;
        m.startRight = resR;
    } else {
        m.endRight = resL;
        m.endLeft = resR;
    }
}

/**
 * Solves Miter Joins at all shared wall corners (L, T, X junctions).
 * Handles T-junctions by keeping the continuous through-wall solid and planar,
 * while cleanly butting the branch wall against its face (eliminating notches/gaps).
 */
function solveWallMiters(walls) {
    const miters = new Map();
    const clusters = [];
    const snapTol = 0.02;

    for (const w of walls) {
        const dir = normalize2D({ x: w.end.x - w.start.x, z: w.end.z - w.start.z });
        const n = { x: -dir.z, z: dir.x };
        const ht = w.thickness * 0.5;
        miters.set(w.id, {
            startLeft: { x: w.start.x + n.x * ht, z: w.start.z + n.z * ht },
            startRight: { x: w.start.x - n.x * ht, z: w.start.z - n.z * ht },
            endLeft: { x: w.end.x + n.x * ht, z: w.end.z + n.z * ht },
            endRight: { x: w.end.x - n.x * ht, z: w.end.z - n.z * ht },
            dir,
            normal: n
        });

        const addEndpoint = (pt, isStart, outDir) => {
            const leftN = { x: -outDir.z, z: outDir.x };
            const edge = { wall: w, isStart, outDir, leftN, angle: Math.atan2(outDir.z, outDir.x) };
            for (const c of clusters) {
                if (dist2D(c.center, pt) <= snapTol) {
                    c.edges.push(edge);
                    return;
                }
            }
            clusters.push({ center: { ...pt }, edges: [edge] });
        };

        if (dist2D(w.start, w.end) > 0.05) {
            addEndpoint(w.start, true, dir);
            addEndpoint(w.end, false, { x: -dir.x, z: -dir.z });
        }
    }

    for (const cluster of clusters) {
        const { center, edges } = cluster;
        if (edges.length < 2) continue;

        // Check if there is a collinear pair of edges (Continuous Through-Wall at T-junction)
        let collinearA = null;
        let collinearB = null;
        for (let i = 0; i < edges.length; i++) {
            for (let j = i + 1; j < edges.length; j++) {
                const dot = edges[i].outDir.x * edges[j].outDir.x + edges[i].outDir.z * edges[j].outDir.z;
                if (dot < -0.96) {
                    collinearA = edges[i];
                    collinearB = edges[j];
                    break;
                }
            }
            if (collinearA) break;
        }

        if (collinearA && collinearB && edges.length > 2) {
            // T-junction: Through-wall stays continuous and flat without notched cuts
            const nA = collinearA.leftN;
            const htA = collinearA.wall.thickness * 0.5;

            const pL_A = { x: center.x + nA.x * htA, z: center.z + nA.z * htA };
            const pR_A = { x: center.x - nA.x * htA, z: center.z - nA.z * htA };

            setWallMiterCorner(miters, collinearA, pL_A, pR_A);
            setWallMiterCorner(miters, collinearB, pR_A, pL_A);

            // Abutting branch walls terminate against the near face of the through-wall
            for (const edge of edges) {
                if (edge === collinearA || edge === collinearB) continue;

                const htBranch = edge.wall.thickness * 0.5;
                const dotWithNormal = edge.outDir.x * nA.x + edge.outDir.z * nA.z;

                const cosTheta = Math.max(0.2, Math.abs(dotWithNormal));
                const distToFace = htA / cosTheta;

                const buttCenter = {
                    x: center.x + edge.outDir.x * distToFace,
                    z: center.z + edge.outDir.z * distToFace
                };

                const bL = { x: buttCenter.x + edge.leftN.x * htBranch, z: buttCenter.z + edge.leftN.z * htBranch };
                const bR = { x: buttCenter.x - edge.leftN.x * htBranch, z: buttCenter.z - edge.leftN.z * htBranch };

                setWallMiterCorner(miters, edge, bL, bR);
            }
            continue;
        }

        // Standard radial miter sorting for L-corners and clean bends
        edges.sort((a, b) => a.angle - b.angle);

        for (let i = 0; i < edges.length; i++) {
            const curr = edges[i];
            const ccw = edges[(i + 1) % edges.length];
            const cw = edges[(i - 1 + edges.length) % edges.length];

            const ht = curr.wall.thickness * 0.5;
            const ccwHt = ccw.wall.thickness * 0.5;
            const cwHt = cw.wall.thickness * 0.5;
            const limit = Math.max(curr.wall.thickness, ccw.wall.thickness, cw.wall.thickness) * 2.5;

            const pLeft = { x: center.x + curr.leftN.x * ht, z: center.z + curr.leftN.z * ht };
            const ccwRight = { x: center.x - ccw.leftN.x * ccwHt, z: center.z - ccw.leftN.z * ccwHt };
            const ixL = intersectLines2D(pLeft, curr.outDir, ccwRight, ccw.outDir);
            const resL = (ixL && dist2D(center, ixL) <= limit) ? ixL : pLeft;

            const pRight = { x: center.x - curr.leftN.x * ht, z: center.z - curr.leftN.z * ht };
            const cwLeft = { x: center.x + cw.leftN.x * cwHt, z: center.z + cw.leftN.z * cwHt };
            const ixR = intersectLines2D(pRight, curr.outDir, cwLeft, cw.outDir);
            const resR = (ixR && dist2D(center, ixR) <= limit) ? ixR : pRight;

            setWallMiterCorner(miters, curr, resL, resR);
        }
    }
    return miters;
}

let currentRoofFaces = []; // połacie całego budynku, odświeżane w rebuildEntireScene

/** Na ostatnim piętrze ściany dochodzą do dachu, niskie (balustrady) zostają jakie są. */
const isTopFloorWall = (wall, floor) => !!floor && floor === projectData.floors[projectData.floors.length - 1] && wall.height >= 1.8;

/** Wierzch ściany i kształty jej otworów pod dachem. Otwór o kształcie null w całości wystaje ponad dach. */
function computeWallShape(wall, miter, floor, faces = currentRoofFaces, reach = isTopFloorWall(wall, floor)) {
    const length = dist2D(wall.start, wall.end);
    const top = wallTopProfile(faces, {
        front: [miter.startLeft, miter.endLeft],
        back: [miter.startRight, miter.endRight],
        axis: [wall.start, wall.end],
        height: wall.height,
        base: floor ? floor.elevationY : 0,
        reach
    });
    const roofLine = top.map(s => ({
        u0: s.t0 * length, y0: Math.min(s.front[0], s.back[0]) - 0.06,
        u1: s.t1 * length, y1: Math.min(s.front[1], s.back[1]) - 0.06
    }));
    const openings = new Map();
    for (const op of (wall.openings || [])) {
        const u0 = Math.max(0, op.dist - op.width * 0.5), u1 = Math.min(length, op.dist + op.width * 0.5);
        const height = op.toRoof && faces.length ? 100 : op.height; // „Do dachu”: okno kończy się na połaci
        const full = [{ u: u0, y: op.sill }, { u: u1, y: op.sill }, { u: u1, y: op.sill + op.height }, { u: u0, y: op.sill + op.height }];
        if (currentKnees.has(op.id)) {
            // Nad oknem kolankowym nie ma nadproża: przechodzi w okno w połaci
            openings.set(op.id, [{ u: u0, y: op.sill }, { u: u1, y: op.sill }, { u: u1, y: 100 }, { u: u0, y: 100 }]);
            continue;
        }
        const isRoofed = top.some((s, i) => s.roofed && roofLine[i].u1 > u0 && roofLine[i].u0 < u1);
        const limit = op.lowHeight && op.lowHeight < op.height && !op.toRoof
            ? lowerRoofLine(roofLine, { u0, u1, sill: op.sill, lowHeight: op.lowHeight }) : roofLine;
        openings.set(op.id, isRoofed ? clipOpeningToRoof({ u0, u1, sill: op.sill, height }, limit) : full);
    }
    return { length, top, openings };
}

/** Ściana o stałej wysokości, bez dachu i otworów (podgląd rysowania). */
const flatWallShape = (wall, miter) => computeWallShape({ ...wall, openings: [] }, miter, null, []);

/** Współrzędne wzoru (m) na licu ściany; punkt startu jest liczony od początku ściany i podłogi piętra, pas dekoracyjny zaczyna się od swojego dołu. */
function wallUv(wall, elevation, field = null) {
    const d = wallDirection(wall), sign = d.x + d.z >= 0 ? 1 : -1, along = p => (p.x * d.x + p.z * d.z) * sign;
    if (field?.start) { const from = along(wall.start) + field.start.u * sign; return p => [along(p) - from, p.y - field.start.y]; }
    return field?.fromBottom ? p => [along(p), p.y - field.y0] : p => [along(p), p.y + elevation];
}

/** Wielokąty ściany: [{ points, uv, finish, place, span, field }]; place ma tylko lico, bez paint nie ma podziału na materiały. */
function wallPieces(wall, miter, shape, paint = null) {
    const { length, top } = shape, pieces = [];
    if (length < 0.05) return pieces;

    const lerp = (a, b, t) => a + (b - a) * t;
    const axis = [wall.start, wall.end], lines = { 1: [miter.startLeft, miter.endLeft], [-1]: [miter.startRight, miter.endRight] };
    // Wzór liczy się od początku układu, więc przechodzi bez przerwy między piętrami i ścianami w jednej linii
    const d = wallDirection(wall), sign = d.x + d.z >= 0 ? 1 : -1, elevation = paint?.elevation || 0;
    const alongWall = wallUv(wall, elevation);
    const acrossWall = p => [(p.x * d.nx + p.z * d.nz) * sign, p.y + elevation];
    const flat = p => [p.x, p.z];
    const push = (points, uv, finish, more) => pieces.push({ points, uv: points.map(uv), finish, ...more });
    const at = (side, u, y) => ({ ...facePoint(lines[side], axis, u / length), y });
    const finishAt = (side, u, y) => !paint ? null
        : (paint.fields[side].findLast(f => u >= f.u0 - 1e-3 && u <= f.u1 + 1e-3 && y >= f.y0 && y <= f.y1) || paint.spans[side].find(s => u <= s.u1)).finish;

    const addFace = (side, u0, u1, low, high) => {
        const polygon = [[u0, low[0]], [u1, low[1]], [u1, high[1]], [u0, high[0]]];
        const order = points => side === 1 ? points.reverse() : points;
        if (!paint) { push(order(polygon.map(([u, y]) => at(side, u, y))), alongWall, null); return; }
        const spans = paint.spans[side].map(s => ({ ...s, y0: -Infinity, y1: Infinity, span: s }));
        for (const { polygon: part, rect: span } of splitFace(polygon, spans)) {
            if (!span) continue;
            for (const { polygon: piece, rect: field } of splitFace(part, paint.fields[side])) {
                push(order(piece.map(([u, y]) => at(side, u, y))), wallUv(wall, elevation, field), (field || span).finish, { place: span.place, span: span.span, field, side });
            }
        }
    };
    // Boki, nadproża i parapety: połowa grubości ściany należy do materiału każdej strony
    const addSplit = (front, back, uv, finishes) => {
        const [f0, f1] = front, [b0, b1] = back, mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 });
        if (!paint || finishKey(finishes[0]) === finishKey(finishes[1])) { push([b0, b1, f1, f0], uv, finishes[0]); return; }
        const m0 = mid(f0, b0), m1 = mid(f1, b1);
        push([m0, m1, f1, f0], uv, finishes[0]);
        push([b0, b1, m1, m0], uv, finishes[1]);
    };

    // Bryła między u0 i u1; wysokości osobno na obu końcach i obu licach
    const addSegment = (u0, u1, low, high) => {
        addFace(1, u0, u1, low.front, high.front);
        addFace(-1, u0, u1, low.back, high.back);
        const both = (u, y) => [finishAt(1, u, y), finishAt(-1, u, y)], mid = (u0 + u1) / 2;
        addSplit([at(1, u0, low.front[0]), at(1, u0, high.front[0])], [at(-1, u0, low.back[0]), at(-1, u0, high.back[0])], acrossWall, both(u0, (low.front[0] + high.front[0]) / 2));
        addSplit([at(1, u1, high.front[1]), at(1, u1, low.front[1])], [at(-1, u1, high.back[1]), at(-1, u1, low.back[1])], acrossWall, both(u1, (low.front[1] + high.front[1]) / 2));
        push([at(-1, u0, high.back[0]), at(-1, u1, high.back[1]), at(1, u1, high.front[1]), at(1, u0, high.front[0])], flat, null);
        addSplit([at(1, u1, low.front[1]), at(1, u0, low.front[0])], [at(-1, u1, low.back[1]), at(-1, u0, low.back[0])], flat, both(mid, (low.front[0] + low.front[1]) / 2));
    };

    const level = (y0, y1 = y0) => ({ front: [y0, y1], back: [y0, y1] });

    const openings = (wall.openings || [])
        .filter(o => !(activeTool === 'MOVE_OBJECT' && movingObject?.type === 'OPENING' && movingObject.id === o.id))
        .map(o => shape.openings.get(o.id))
        .filter(Boolean);
    const cuts = [...top.flatMap(s => [s.t0 * length, s.t1 * length]), ...openings.flatMap(o => o.map(p => p.u))]
        .sort((a, b) => a - b)
        .filter((u, i, all) => i === 0 || u - all[i - 1] > 1e-4);

    for (let i = 0; i + 1 < cuts.length; i++) {
        const u0 = cuts[i], u1 = cuts[i + 1], mid = (u0 + u1) / 2;
        const s = top.find(x => x.t1 * length >= mid);
        const at = (line, u) => lerp(line[0], line[1], (u / length - s.t0) / (s.t1 - s.t0));
        const wallTop = { front: [at(s.front, u0), at(s.front, u1)], back: [at(s.back, u0), at(s.back, u1)] };
        const op = openings.find(o => Math.min(...o.map(p => p.u)) < mid && Math.max(...o.map(p => p.u)) > mid);
        if (!op) {
            if (Math.max(...wallTop.front, ...wallTop.back) > 0.001) addSegment(u0, u1, level(0), wallTop);
            continue;
        }
        const sill = Math.min(...op.map(p => p.y));
        if (sill > 0.01) addSegment(u0, u1, level(0), level(sill));
        // Góra otworu jest w tym przedziale prosta, więc wystarczą dwa punkty z jego wnętrza
        const a = shapeTop(op, u0 + (u1 - u0) / 4), b = shapeTop(op, u1 - (u1 - u0) / 4);
        const lintel = level(a - (b - a) / 2, b + (b - a) / 2);
        if (Math.max(...wallTop.front.map((y, k) => y - lintel.front[k])) > 0.01) addSegment(u0, u1, lintel, wallTop);
    }

    return pieces;
}

function buildProceduralWallGeometry(wall, miter, shape = flatWallShape(wall, miter)) {
    const pieces = wallPieces(wall, miter, shape);
    return pieces.length ? groupedMesh(pieces.map(p => ({ ...p, material: MAT.wallFront }))).geometry : new THREE.BufferGeometry();
}

/** Lico pod lamelami i płytami ma kolor podkładu (szczeliny); boki i nadproża zostają w kolorze okładziny. */
const underCladding = finish => finishMaterial(MATERIALS[finish.id].backing ? { id: 'paint', color: MATERIALS[finish.id].backing } : finish);

/** Ściana z materiałami: geometria i materiały jej grup. */
const paintedWall = (wall, miter, shape, paint) => groupedMesh(wallPieces(wall, miter, shape, isPlainScene ? null : paint)
    .map(p => ({ ...p, material: !p.finish ? MAT.wallFront : p.side ? underCladding(p.finish) : finishMaterial(p.finish) })));


// ---- Edycja ścian: uchwyty na końcach, przeciąganie i wymiary tymczasowe ----

const SELECT_TINT = new THREE.MeshBasicMaterial({ color: 0x339af0, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const SELECT_LINE = new THREE.LineBasicMaterial({ color: 0x1971c2 });
const HOVER_LINE = new THREE.LineBasicMaterial({ color: 0x4dabf7 });
// Otwór siedzi w ścianie, która na rzucie go przykrywa: jego obrys jest rysowany na wierzchu
const onTop = material => Object.assign(material.clone(), { depthTest: false, transparent: true });
const OPENING_MARKS = [onTop(SELECT_TINT), onTop(SELECT_LINE), onTop(HOVER_LINE)];
[SELECT_TINT, SELECT_LINE, HOVER_LINE, ...OPENING_MARKS].forEach(m => { m.userData.shared = true; });

/** Bryła otworu w układzie jego grupy: do obrysu zaznaczenia i podświetlenia. */
const openingBox = (wall, op) => new THREE.BoxGeometry(op.width, op.height, wall.thickness + 0.04).translate(0, op.height / 2, 0);

/** Obrys (i przy zaznaczeniu lekkie zabarwienie) obiektu o podanej geometrii, w jego położeniu. */
function addHighlight(parent, geometry, place, isSelected, isOpening = false) {
    const [tint, line, hover] = isOpening ? OPENING_MARKS : [SELECT_TINT, SELECT_LINE, HOVER_LINE];
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 25), isSelected ? line : hover);
    const marks = isSelected ? [new THREE.Mesh(geometry.clone(), tint), lines] : [lines];
    for (const mark of marks) {
        mark.applyMatrix4(place);
        mark.renderOrder = 9;
        parent.add(mark);
    }
}

function hoverOutline(clientX, clientY) {
    mouseNDC.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(mouseNDC, activeCamera);
    const hit = raycaster.intersectObjects(selectableObjects, true)[0], object = hit && pickedObject(hit);
    const { kind, wall, opening } = object?.userData || {};
    if ((kind !== 'WALL' && kind !== 'OPENING') || isItemSelected(kind, kind === 'WALL' ? wall.id : opening.id)) return;
    object.updateWorldMatrix(true, false);
    const geometry = kind === 'WALL' ? object.geometry : openingBox(wall, opening);
    addHighlight(previewGroup, geometry, object.matrixWorld, false, kind === 'OPENING');
    if (kind === 'OPENING') geometry.dispose();
}

let wallDrag = null; // { kind: 'END' | 'BODY', id, end, original, grab, x0, y0, result }

/** Ściana, którą można teraz edytować uchwytami: jedyny zaznaczony element w narzędziu „Wybierz”. */
function editedWall() {
    if (activeTool !== 'SELECT' || isWalkthroughFPP || isSectionView() || isWallElevation2DMode || flight) return null;
    const list = selectionList();
    return list.length === 1 && list[0].type === 'WALL' ? getActiveFloor().walls.find(w => w.id === list[0].id) || null : null;
}

const wallOverlay = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'wall-overlay' }));
const wallLines = wallOverlay.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
const overlayPart = className => wallOverlay.appendChild(Object.assign(document.createElement('div'), { className, hidden: true }));
const endGrips = ['start', 'end'].map(end => {
    const grip = overlayPart('wall-grip');
    grip.title = 'Przeciągnij koniec ściany (Shift: dowolny kąt, Alt: bez połączonych ścian)';
    grip.addEventListener('mousedown', e => {
        const wall = editedWall();
        if (e.button !== 0 || !wall) return;
        e.preventDefault();
        startWallDrag('END', wall, e, end);
    });
    return grip;
});
const wallLabels = ['LENGTH', 1, -1].map(key => {
    const label = overlayPart('wall-dim');
    label.title = key === 'LENGTH' ? 'Długość ściany (kliknij, żeby wpisać)' : 'Odstęp w świetle (kliknij, żeby wpisać)';
    label.addEventListener('click', () => editWallLabel(key, label));
    return { key, label, value: 0 };
});
wallOverlay.addEventListener('wheel', e => { e.preventDefault(); canvas.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false });

function editWallLabel(key, label) {
    const wall = editedWall();
    if (!wall || label.querySelector('input')) return;
    const input = Object.assign(document.createElement('input'), { value: wallLabels.find(l => l.key === key).value.toFixed(2) });
    label.replaceChildren(input);
    let done = false;
    const close = apply => {
        if (done) return;
        done = true;
        const value = parseFloat(input.value.replace(',', '.'));
        input.remove();
        if (apply && value > 0) applyWallValue(wall.id, key, value);
        updateWallOverlay();
    };
    input.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Enter') close(true);
        else if (e.key === 'Escape') close(false);
    });
    input.addEventListener('blur', () => close(false));
    input.focus();
    input.select();
}

/** Wpisana długość albo odstęp; połączone ściany idą razem. */
function applyWallValue(id, key, value) {
    const walls = getActiveFloor().walls, wall = walls.find(w => w.id === id);
    if (!wall) return;
    if (key === 'LENGTH') {
        const length = dist2D(wall.start, wall.end), k = Math.max(0.2, Math.min(60, value)) / length;
        const target = { x: wall.start.x + (wall.end.x - wall.start.x) * k, z: wall.start.z + (wall.end.z - wall.start.z) * k };
        commitWalls('Zmień długość ściany', moveWallEnd(walls, id, 'end', target));
    } else {
        commitWalls('Zmień odstęp ściany', moveWall(walls, id, clearanceDelta(walls, id, key, value)));
    }
}

function commitWalls(label, walls) {
    if (JSON.stringify(walls) === JSON.stringify(getActiveFloor().walls)) return;
    executeWithUndo(label, () => { getActiveFloor().walls = walls; });
    updateActiveToolSummary();
    setTelemetry(`✅ ${label}.`);
}

/** Układa uchwyty i wymiary na ekranie; wywoływane po każdym narysowaniu klatki. */
function updateWallOverlay() {
    const wall = editedWall(), y = wall ? getActiveFloor().elevationY : 0;
    const screen = p => projectToScreen({ x: p.x, y, z: p.z });
    const place = (element, at) => {
        element.hidden = !at;
        if (at) { element.style.left = `${at.x}px`; element.style.top = `${at.y}px`; }
    };
    const ends = wall ? [screen(wall.start), screen(wall.end)] : [null, null];
    endGrips.forEach((grip, i) => place(grip, ends[i]));

    const plan = wall && isPlanMode() && ends[0] && ends[1];
    const found = plan && !wallDrag ? clearances(getActiveFloor().walls, wall.id) : [];
    const lines = [];
    for (const entry of wallLabels) {
        let at = null;
        if (plan && entry.key === 'LENGTH') {
            entry.value = dist2D(wall.start, wall.end);
            const n = wallNormal(wall), middle = { x: wall.start.x + (wall.end.x - wall.start.x) * 0.25, z: wall.start.z + (wall.end.z - wall.start.z) * 0.25 }; // w środku biegną linie odstępów
            const a = screen(middle), b = screen({ x: middle.x + n.x, z: middle.z + n.z }), scale = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            let ux = (b.x - a.x) / scale, uy = (b.y - a.y) / scale;
            if (uy > 0 || (uy === 0 && ux > 0)) { ux = -ux; uy = -uy; } // nad ścianą albo po jej lewej
            const gap = wall.thickness / 2 * scale + 24;
            at = { x: a.x + ux * gap, y: a.y + uy * gap };
        } else if (plan) {
            const clearance = found.find(c => c.side === entry.key);
            if (clearance) {
                entry.value = clearance.distance;
                const a = screen(clearance.a), b = screen(clearance.b);
                lines.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><circle cx="${a.x}" cy="${a.y}" r="2.5"/><circle cx="${b.x}" cy="${b.y}" r="2.5"/>`);
                at = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            }
        }
        if (entry.label.querySelector('input')) { if (at) continue; entry.label.replaceChildren(); }
        place(entry.label, at);
        const text = entry.value.toFixed(2);
        if (at && entry.label.textContent !== text) entry.label.textContent = text;
    }
    const html = lines.join('');
    if (wallLines.innerHTML !== html) wallLines.innerHTML = html;
}

function startWallDrag(kind, wall, e, end = null) {
    closeAllDropdownMenus();
    wallDrag = {
        kind, end, id: wall.id, original: getActiveFloor().walls, floor: getActiveFloor(),
        grab: getFloorIntersectionXZ(e.clientX, e.clientY), x0: e.clientX, y0: e.clientY, result: null
    };
}

/** Punkt, do którego idzie przeciągany koniec: narożnik innej ściany albo długość co 5 cm; z Shift co 45°. */
function wallEndTarget(pt, wall, end, free) {
    const fixed = wall[end === 'start' ? 'end' : 'start'];
    const corner = wallDrag.original.filter(w => w.id !== wall.id).flatMap(w => [w.start, w.end]).find(p => dist2D(pt, p) < 0.25);
    if (corner) return { ...corner };
    const own = normalize2D({ x: wall[end].x - fixed.x, z: wall[end].z - fixed.z });
    let angle = Math.atan2(own.z, own.x), length = (pt.x - fixed.x) * own.x + (pt.z - fixed.z) * own.z;
    if (free) {
        angle = Math.round(Math.atan2(pt.z - fixed.z, pt.x - fixed.x) / (Math.PI / 4)) * (Math.PI / 4);
        length = dist2D(fixed, pt);
    }
    length = Math.max(0.2, Math.round(length * 20) / 20);
    return { x: fixed.x + Math.cos(angle) * length, z: fixed.z + Math.sin(angle) * length };
}

function updateWallDrag(e) {
    const { kind, id, end, original, grab, floor } = wallDrag;
    if (!wallDrag.result && Math.hypot(e.clientX - wallDrag.x0, e.clientY - wallDrag.y0) < 4) return;
    const pt = getFloorIntersectionXZ(e.clientX, e.clientY), wall = original.find(w => w.id === id);
    if (!pt || !grab) return;
    let text;
    if (kind === 'END') {
        wallDrag.result = moveWallEnd(original, id, end, wallEndTarget(pt, wall, end, e.shiftKey), { alone: e.altKey, free: e.shiftKey });
        const moved = wallDrag.result.find(w => w.id === id);
        text = `Długość: ${dist2D(moved.start, moved.end).toFixed(2)} m`;
    } else {
        const n = wallNormal(wall), offset = snapOffset(original, id, (pt.x - grab.x) * n.x + (pt.z - grab.z) * n.z);
        wallDrag.result = moveWall(original, id, { x: n.x * offset, z: n.z * offset }, { alone: e.altKey });
        const moved = wallDrag.result.find(w => w.id === id);
        text = `Przesunięcie: ${Math.abs((moved.start.x - wall.start.x) * n.x + (moved.start.z - wall.start.z) * n.z).toFixed(2)} m`;
    }
    floor.walls = wallDrag.result;
    canvas.style.cursor = 'grabbing';
    rebuildEntireScene();
    showFloatingBadge(e.clientX, e.clientY, text);
    setTelemetry(`${text} | Alt: bez połączonych ścian, Esc: anuluj`);
}

/** Kończy przeciąganie; zwraca false, gdy mysz się nie ruszyła (zwykłe kliknięcie). */
function finishWallDrag() {
    const { result, original, floor, kind } = wallDrag;
    wallDrag = null;
    canvas.style.cursor = 'default';
    document.getElementById('floating-dim-badge').style.display = 'none';
    if (!result) return false;
    floor.walls = original;
    commitWalls(kind === 'END' ? 'Zmień długość ściany' : 'Przesuń ścianę', result);
    rebuildEntireScene();
    return true;
}

function cancelWallDrag() {
    const { original, floor } = wallDrag;
    wallDrag = null;
    floor.walls = original;
    canvas.style.cursor = 'default';
    document.getElementById('floating-dim-badge').style.display = 'none';
    rebuildEntireScene();
    setTelemetry('Anulowano zmianę ściany.');
}

// ---- Otoczenie domu: nawierzchnie ----
const PAVING_LIFT = 0.012, KERB_HEIGHT = 0.05; // m nad terenem
const PAVING_NAMES = { AREA: 'Nawierzchnia', PATH: 'Ścieżka', STRIP: 'Opaska wokół domu', RAMP: 'Pochylnia', COVER: 'Zadaszenie', PLOT: 'Działka', LIMIT: 'Linia zabudowy', FENCE: 'Ogrodzenie', HEDGE: 'Żywopłot' };
const PAVING_POINTS = { AREA: 3, PATH: 2, RAMP: 2, COVER: 2, PLOT: 3, LIMIT: 2, FENCE: 2, HEDGE: 2 }; // najmniej punktów, z których powstaje kształt
const CORNER_MODES = ['RECT', 'TERRACE', 'COVER'];   // rysowane dwoma przeciwległymi narożnikami
const DOOR_MODES = ['STEPS', 'RAMP'];                // stawiane kliknięciem drzwi albo bramy
const LOOP_KINDS = ['AREA', 'PLOT'];                 // obrys zamknięty, punkt po punkcie
const OPEN_KINDS = ['PATH', 'LIMIT', 'FENCE', 'HEDGE'];                // linia, której koniec nie łączy się z początkiem
const PAVING_HIT = 12;                         // px
let pavingMode = 'AREA';
let pavingDraft = [];          // punkty rysowanego pola
let pavingDrag = null;         // { id, index, points, moved }: przeciągany narożnik
let pavingOverride = null;     // pole pokazywane zamiast zapisanego, gdy jest przesuwane
let pavingCorner = null;       // { id, index }: narożnik wskazany do usunięcia
let pavingGroup = null;
let terraceGroup = null;       // tarasy, pochylnie i zadaszenia: widać je także na przekroju
let coverSolids = [];          // zadaszenia; na planie zastępuje je obrys
let coverPlans = [];
let pavingHandles = [];        // { mesh, index, isNew }
let pavingCache = { key: '', layout: [] };
const newPaving = {            // ustawienia następnego rysowanego pola
    AREA: { finish: { ...DEFAULT_FINISHES.paving }, kerb: false, round: 0 },
    PATH: { finish: { ...DEFAULT_FINISHES.paving }, kerb: false, round: 1, width: 1.2 },
    STRIP: { finish: readFinish({ id: 'gravel' }), kerb: true, width: 0.5 },
    TERRACE: { finish: readFinish({ id: 'deck' }), round: 0 },
    STEPS: { finish: readFinish({ id: 'pavingslab' }), round: 0 },
    RAMP: { finish: { ...DEFAULT_FINISHES.paving } },
    COVER: { finish: { ...DEFAULT_FINISHES.frames }, roof: 'SLATS', height: 2.5 },
    PLOT: {},
    LIMIT: {},
    FENCE: { finish: { ...DEFAULT_FINISHES.frames }, type: 'PANEL' },
    GATE: {},
    HEDGE: {}
};
let gateKind = 'SWING';
let hedgeAsset = 'hedge_thuja';  // rodzaj żywopłotu rysowanego łamaną         // rodzaj bramy wstawianej w płot

const pavingAreas = () => projectData.outdoor?.areas || [];
const selectedPaving = () => selectedItem?.type === 'PAVING' ? pavingAreas().find(a => a.id === selectedItem.id) || null : null;
const isOutdoorOn = () => projectData.showOutdoor ?? true;
const pavingPlace = area => ['COVER', 'FENCE'].includes(area.kind) ? 'frames' : 'paving';
const isFence = area => area.kind === 'FENCE';
const fenceAreas = () => pavingAreas().filter(isFence).map(a => pavingOverride?.id === a.id ? pavingOverride : a);
const pavingFinish = area => readFinish(area.finish, pavingPlace(area)) || DEFAULT_FINISHES[pavingPlace(area)];
const isPavingKind = kind => kind === 'PAVING' || kind === 'TERRACE' || kind === 'PLOT';
const isPlotArea = area => PLOT_KINDS.includes(area.kind);
const isHighPaving = area => isRaised(area, areaGround(area));

/**
 * Teren, od którego liczy się taras albo pochylnia. Na płaskim to poziom przy domu.
 * Na spadku: pochylnia schodzi do terenu na swoim dole, stopnie do najniższego terenu przed bokami ze stopniami,
 * a taras bez stopni do najniższego terenu pod narożnikami (od tego zależy balustrada).
 */
function areaGround(area) {
    const ground = groundLevel(projectData);
    if (!terrain() || !area?.points?.length || (area.kind !== 'RAMP' && (area.kind !== 'AREA' || area.level === undefined))) return ground;
    const ring = area.points.map(p => [p.x, p.z]), level = h => Math.round(h * 1000) / 1000;
    if (area.kind === 'RAMP') return level(terrainAt(...(ring[1] || ring[0])));
    const signed = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
    const feet = area.points.flatMap((p, i) => {
        if (!p.steps) return [];
        const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const out = [-(b[1] - a[1]) / l * signed, (b[0] - a[0]) / l * signed]; // na zewnątrz pola
        return [0.25, 0.5, 0.75].map(t => [a[0] + (b[0] - a[0]) * t + out[0], a[1] + (b[1] - a[1]) * t + out[1]]); // metr przed bokiem
    });
    return level(Math.min(...(feet.length ? feet : ring).map(([x, z]) => terrainAt(x, z))));
}
const pavingName = area => area.kind === 'AREA' && isHighPaving(area) ? 'Taras' : PAVING_NAMES[area.kind];
/** Ustawienia, z których powstaje następne pole tego samego rodzaju. */
const pavingDefaults = area => newPaving[area ? (area.kind === 'AREA' && area.level !== undefined ? 'TERRACE' : area.kind) : pavingMode === 'RECT' ? 'AREA' : pavingMode];
/** Poziom podłogi kondygnacji, która stoi na terenie. */
const groundFloorLevel = () => projectData.floors[Math.max(0, currentPlinth().index)].elevationY;
/** Prostokąty domu na poziomie terenu. */
const houseOnGround = () => { const floor = projectData.floors[currentPlinth().index]; return floor?.walls.length ? storeyOutline(floor).rects : []; };

/** Widoczne części wszystkich pól; liczone od nowa tylko po zmianie pól albo ścian. */
function getPavingLayout() {
    const areas = pavingAreas().filter(a => !isPlotArea(a) && !isFence(a)).map(a => pavingOverride?.id === a.id ? pavingOverride : a);
    if (!areas.length) return [];
    const house = houseOnGround(), ground = groundLevel(projectData), key = JSON.stringify([areas, house, ground, projectData.outdoor?.levels]);
    if (pavingCache.key !== key) pavingCache = { key, layout: outdoorLayout(areas, house, ground, areaGround) };
    return pavingCache.layout;
}

/** Kształt jednego pola, także zadaszenia, które nie jest nawierzchnią. */
function pavingShape(area) {
    if (isPlotArea(area)) return plotShape(area);
    if (isFence(area)) return fenceShape(area);
    if (area.kind === 'HEDGE') {
        const ring = area.points.map(p => [p.x, p.z]), edges = ring.slice(1).map((q, i) => [ring[i], q]);
        return { pieces: [], edges, ends: [], error: edges.some(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) ? 'Odcinek żywopłotu jest krótszy niż 30 cm' : null };
    }
    if (area.kind !== 'COVER') return outdoorShape(area, houseOnGround(), areaGround(area));
    const r = coverRect(area), ring = rectLine(r), edges = ring.map((p, i) => [p, ring[(i + 1) % 4]]);
    return Math.min(r.x1 - r.x0, r.z1 - r.z0) < 0.5 ? { pieces: [], edges: [], ends: [], error: 'Zadaszenie jest za małe' } : { pieces: [ring], edges, ends: [] };
}

/** Pole z układu nawierzchni albo zadaszenie w tej samej postaci: { area, pieces, size, outline, error }. */
function pavingItem(id) {
    const item = getPavingLayout().find(l => l.area.id === id);
    if (item) return item;
    const area = pavingOverride?.id === id ? pavingOverride : pavingAreas().find(a => a.id === id);
    if (!area) return null;
    const { pieces, edges, error } = pavingShape(area);
    return { area, pieces, size: piecesArea(pieces), outline: edges, kerbLength: 0, error };
}

/** Wysokość tarasu albo pochylni w punkcie; 0, gdy jest tu zwykły teren. */
const raisedHeight = (x, z) => isOutdoorOn() ? raisedAt(getPavingLayout(), x, z) || 0 : 0;
/** Poziom, na którym stoi wyposażenie ogrodu: teren albo taras pod jego punktem wstawienia. Liczony przy każdym rysowaniu, więc idzie za zmianą terenu. */
const gardenBase = (x, z) => { const raised = raisedHeight(x, z); return raised ? groundLevel(projectData) + raised : terrainAt(x, z); };

// ---- Teren ze spadkiem ----
// Rzędne w punktach (outdoor.levels) rozpinają powierzchnię z trójkątów. Dom, cokół i tarasy stoją na „poziomie przy domu”:
// najniższym miejscu terenu na obrysie parteru. Za spadkiem idą trawa, nawierzchnie, płot, ogród, spacer i linia terenu w przekroju.
let terrainMemo = { levels: null, surface: null };
function terrain() {
    const levels = projectData.outdoor?.levels;
    if (!levels?.length) return null;
    if (terrainMemo.levels !== levels) terrainMemo = { levels, surface: terrainSurface(levels, GRASS_REACH) };
    return terrainMemo.surface;
}
const hasTerrain = project => hasFlatTerrain(project) || !!project.outdoor?.levels?.length;
/** Wysokość terenu w punkcie; bez rzędnych to poziom przy domu. */
const terrainAt = (x, z) => terrain()?.heightAt(x, z) ?? groundLevel(projectData);
/** Przesunięcie terenu w punkcie względem poziomu przy domu (0 bez rzędnych). */
const terrainLift = (x, z) => terrain() ? terrainAt(x, z) - groundLevel(projectData) : 0;

function groundLevel(project) {
    const surface = project === projectData ? terrain() : null;
    if (!surface) return flatGroundLevel(project);
    const floor = project.floors.find(f => f.elevationY > -0.01 && f.walls.length);
    const corners = floor ? storeyOutline(floor).edges.flatMap(e => [[e.x0, e.z0], [e.x1, e.z1]]) : [[0, 0]];
    return Math.max(-TERRAIN_MAX_PLINTH, Math.min(0, Math.round(Math.min(...corners.map(([x, z]) => surface.heightAt(x, z))) * 1000) / 1000));
}


/** Czy nawierzchnie widać: na planie tylko z kondygnacją, która stoi na terenie. */
function isPavingShown() {
    if (isWalkthroughFPP) return isOutdoorOn();
    if (!isOutdoorOn() || isWallElevation2DMode) return false;
    if (is2DOrthoMode) return projectData.activeFloorIndex === Math.max(0, currentPlinth().index);
    return showAllFloorsInCad || getActiveFloor().elevationY > groundLevel(projectData) - 0.05;
}

/** Spód, boki i wierzch krawężnika po wewnętrznej stronie krawędzi pola. */
function kerbPolygons(edges, material) {
    return kerbStrips(edges).flatMap(([a, b, c, d]) => {
        const low = 0, up = KERB_HEIGHT, at = (p, y) => ({ x: p[0], y, z: p[1] }), face = (p, q) => {
            const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
            return { points: [at(p, low), at(p, up), at(q, up), at(q, low)], uv: [[0, 0], [0, up], [length, up], [length, 0]], material };
        };
        return [{ points: [a, d, c, b].map(p => at(p, up)), uv: [a, d, c, b], material }, face(a, b), face(b, c), face(c, d), face(d, a)];
    });
}

/** Same nawierzchnie bez reszty sceny, bo przy przeciąganiu narożnika rysują się po każdym ruchu myszy. */
const yearsLabel = n => `${n} ${n === 1 ? 'rok' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'lata' : 'lat'}`;
function syncGardenAgeUI() {
    const input = document.getElementById('inp-garden-age');
    if (document.activeElement !== input) input.value = gardenAge();
    document.getElementById('lbl-garden-age').textContent = yearsLabel(gardenAge());
}

function buildPaving() {
    syncGardenAgeUI();
    selectableObjects = selectableObjects.filter(o => !isPavingKind(o.userData.kind));
    for (const group of [pavingGroup, terraceGroup]) if (group?.parent) { retireChildren(group); group.removeFromParent(); }
    pavingGroup = new THREE.Group();
    terraceGroup = new THREE.Group();
    pavingGroup.position.y = terraceGroup.position.y = groundLevel(projectData);
    pavingHandles = [];
    coverSolids = [];
    coverPlans = [];
    buildingGroup.add(pavingGroup, terraceGroup);
    buildCovers();
    buildPlot();
    buildFences();
    for (const item of getPavingLayout()) {
        const { area, pieces, outline, kerb, error } = item, group = new THREE.Group();
        group.userData = { kind: item.parts ? 'TERRACE' : 'PAVING', area };
        if (item.parts) buildRaised(group, item);
        else if (pieces.length) {
            const material = finishMaterial(pavingFinish(area)), surface = terrain(), ground = groundLevel(projectData);
            const polygons = surface // na spadku każdy kawałek dzieli się po trójkątach terenu, żeby leżał na nim płasko
                ? pieces.flatMap(p => surface.clip([...p].reverse()).map(q => ({ points: q.map(([x, z, y]) => ({ x, y: y - ground + PAVING_LIFT, z })), uv: q.map(([x, z]) => [x, z]), material })))
                : stitchPieces(pieces).map(p => {
                    const points = [...p].reverse();
                    return { points: points.map(([x, z]) => ({ x, y: PAVING_LIFT, z })), uv: points, material };
                });
            const mesh = groupedMesh(polygons);
            mesh.receiveShadow = true;
            group.add(mesh);
        }
        if (kerb.length) {
            const mesh = groupedMesh(kerbPolygons(kerb, finishMaterial(houseFinish('kerb'))).map(f => terrain() ? { ...f, points: f.points.map(p => ({ ...p, y: p.y + terrainLift(p.x, p.z) })) } : f));
            mesh.receiveShadow = true;
            mesh.userData.isKerb = true;
            group.add(mesh);
        }
        (item.parts ? terraceGroup : pavingGroup).add(group);
        selectableObjects.push(group);
        if (isWalkthroughFPP || isPlainScene || selectedPaving()?.id !== area.id) continue;
        const ring = area.kind === 'STRIP' ? [] : area.points.map(p => [p.x, p.z]);
        const lines = error ? ring.map((p, i) => [p, ring[(i + 1) % ring.length]]).slice(0, area.kind === 'PATH' ? -1 : undefined) : outline;
        pavingGroup.add(item.parts && !error ? pavingLines(raisedEdges(item), 0x4dabf7, false) : pavingLines(lines, error ? 0xfa5252 : 0x4dabf7, !!error));
        if (activeTool === 'SELECT' && area.kind !== 'STRIP') addPavingHandles(area);
    }
}

/** Krawędzie tarasu, stopni i pochylni [[x, z, y], [x, z, y]]. */
const raisedEdges = item => (item.parts || []).flatMap(part => boundary(part).map(e => e.map(p => [...p, surfaceHeight(part, p)])));

/** Taras ze stopniami albo pochylnia: każda część jest zamkniętą bryłą od terenu, dzięki czemu da się ją przeciąć. */
function buildRaised(group, item) {
    const material = finishMaterial(pavingFinish(item.area)), polygons = [];
    for (const part of item.parts) {
        const at = p => ({ x: p[0], y: Math.max(surfaceHeight(part, p), PAVING_LIFT), z: p[1] }), low = p => ({ x: p[0], y: Math.min(terrainLift(p[0], p[1]), at(p).y), z: p[1] });
        for (const piece of stitchPieces(part.pieces)) {
            const top = [...piece].reverse();
            polygons.push({ points: top.map(at), uv: top, material }, { points: piece.map(low), uv: piece, material });
        }
        for (const [p, q] of boundary(part)) {
            const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
            polygons.push({ points: [low(p), at(p), at(q), low(q)], uv: [[0, 0], [0, at(p).y], [l, at(q).y], [l, 0]], material });
        }
    }
    if (polygons.length) {
        const mesh = groupedMesh(polygons);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
    }
    for (const run of railRuns(item, getPavingLayout(), houseOnGround(), groundLevel(projectData))) group.add(createRail(run, item.area.rail === 'GLASS'));
}

/** Balustrada wzdłuż odcinka { a, b, ya, yb }: przy stopniach i pochylni pochylona razem z nimi, z pionowymi słupkami. */
function createRail({ a, b, ya, yb }, isGlass) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
    const group = new THREE.Group(), size = 0.04, height = RULES.railHeight, boxes = [], posts = Math.max(1, Math.ceil(length / 1.5));
    boxes.push([length + size, size, size + 0.01, length / 2, height - size / 2, 0]);
    for (let i = 0; i <= posts; i++) boxes.push([size, height - size, size, length * i / posts, (height - size) / 2, 0]);
    if (isGlass) {
        for (let i = 0; i < posts; i++) {
            const pane = new THREE.Mesh(boxGeometry(length / posts - size - 0.02, height - 0.14, 0.012), MAT.windowGlass);
            pane.position.set(length * (i + 0.5) / posts, height / 2, 0);
            group.add(pane);
        }
    } else {
        const count = Math.round((height - size) / 0.13) - 1; // prześwit poniżej 12 cm
        for (let i = 1; i <= count; i++) boxes.push([length, 0.018, 0.018, length / 2, (height - size) * i / (count + 1), 0]);
    }
    const metal = boxesMesh(boxes, finishMaterial(houseFinish('frames')));
    metal.castShadow = metal.receiveShadow = true;
    metal.userData.isRail = true;
    group.add(metal);
    group.matrixAutoUpdate = false;
    group.matrix.makeBasis(new THREE.Vector3(ux, (yb - ya) / length, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-uz, 0, ux)).setPosition(a[0], ya, a[1]);
    return group;
}

/** Wiele prostopadłościanów [szer., wys., głęb., x, y, z] jako jedna siatka. */
function boxesMesh(boxes, material) {
    const pos = [], normals = [], uvs = [], indices = [];
    for (const [w, h, d, x, y, z] of boxes) {
        const { attributes: { position, normal, uv }, index } = metricBox(w, h, d), first = pos.length / 3;
        for (let i = 0; i < position.count; i++) {
            pos.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z);
            normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
            uvs.push(uv.getX(i), uv.getY(i));
        }
        for (let i = 0; i < index.count; i++) indices.push(first + index.getX(i));
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    return new THREE.Mesh(reuseGeometry(geom), material);
}

const coverAreas = () => pavingAreas().filter(a => a.kind === 'COVER').map(a => pavingOverride?.id === a.id ? pavingOverride : a);
/** Prześwit zadaszenia liczy się od tarasu albo terenu pod jego środkiem. */
const coverBase = r => raisedAt(getPavingLayout(), (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2) || 0;

/** Zadaszenia: słupy i belki, a na nich lamele, pełny dach albo szyba. */
function buildCovers() {
    for (const area of coverAreas()) {
        if (pavingShape(area).error) continue;
        const r = coverRect(area), w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
        const base = coverBase(r) + area.height, beam = 0.16, post = 0.12, boxes = [], group = new THREE.Group(), posts = coverPosts(r, houseOnGround(), post);
        for (const [x, z] of posts) { const y = raisedAt(getPavingLayout(), x, z) || 0; boxes.push([post, base - y, post, x, (base + y) / 2, z]); }
        for (const z of [r.z0 + post / 2, r.z1 - post / 2]) boxes.push([w, beam, post, cx, base + beam / 2, z]);
        for (const x of [r.x0 + post / 2, r.x1 - post / 2]) boxes.push([post, beam, d - 2 * post, x, base + beam / 2, cz]);
        if (area.roof === 'SLATS') { // lamele w poprzek dłuższego boku
            const isWide = w >= d, span = (isWide ? w : d) - 2 * post, count = Math.max(1, Math.round(span / 0.16) - 1);
            for (let i = 1; i <= count; i++) {
                const t = -span / 2 + span * i / (count + 1);
                boxes.push(isWide ? [0.04, 0.12, d - 2 * post, cx + t, base + beam / 2, cz] : [w - 2 * post, 0.12, 0.04, cx, base + beam / 2, cz + t]);
            }
        } else if (area.roof === 'FULL') boxes.push([w + 0.1, 0.08, d + 0.1, cx, base + beam + 0.04, cz]);
        else {
            const glass = new THREE.Mesh(boxGeometry(w, 0.012, d), MAT.windowGlass);
            glass.position.set(cx, base + beam + 0.006, cz);
            group.add(glass);
        }
        const solid = boxesMesh(boxes, finishMaterial(pavingFinish(area)));
        solid.castShadow = solid.receiveShadow = true;
        group.add(solid);
        group.userData = { kind: 'TERRACE', area };
        terraceGroup.add(group);
        selectableObjects.push(group);
        coverSolids.push(group);
        if (isPlainScene || isWalkthroughFPP) continue;

        // Na planie pas obrysu i słupy, żeby było widać taras pod spodem
        const edges = rectLine(r).map((p, i, all) => [p, all[(i + 1) % 4]]);
        const marks = [...kerbStrips(edges, 0.1), ...posts.map(([x, z]) => rectLine({ x0: x - 0.1, z0: z - 0.1, x1: x + 0.1, z1: z + 0.1 }))];
        const plan = groupedMesh(marks.map(p => { const points = [...p].reverse(); return { points: points.map(([x, z]) => ({ x, y: 3.2, z })), uv: points, material: MAT.coverPlan }; }));
        plan.userData = { kind: 'TERRACE', area, isPlanMark: true };
        terraceGroup.add(plan);
        selectableObjects.push(plan);
        coverPlans.push(plan);
        if (selectedPaving()?.id !== area.id) continue;
        pavingGroup.add(pavingLines(edges.map(e => e.map(p => [...p, base + beam])), 0x4dabf7, false));
        if (activeTool === 'SELECT') addPavingHandles(area);
    }
}

/** Linie w układzie grupy nawierzchni; trzecia współrzędna punktu to wysokość. Domyślnie widoczne także przez ściany. */
function pavingLines(lines, color, isOnTop = true) {
    const geom = new THREE.BufferGeometry().setFromPoints(lines.flat().map(([x, z, y = 0]) => new THREE.Vector3(x, y + 0.06, z)));
    const object = new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color, depthTest: !isOnTop, transparent: true }));
    object.renderOrder = 20;
    return object;
}

/** Wysokość uchwytów nad terenem: narożniki tarasu są na jego wierzchu. */
const handleHeight = area => area.kind === 'AREA' && isHighPaving(area) ? raisedBy(area, groundLevel(projectData)) : area.kind === 'COVER' ? coverBase(coverRect(area)) : 0;

function addPavingHandles(area) {
    const height = handleHeight(area) + 0.06, add = (p, index, isNew, hasSteps = false) => {
        const isPicked = !isNew && pavingCorner?.id === area.id && pavingCorner.index === index;
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: isPicked ? 0xff922b : hasSteps ? 0x51cf66 : isNew ? 0xa5d8ff : 0x1971c2, depthTest: false, transparent: true, opacity: isNew ? 0.8 : 1 }));
        mesh.position.set(p.x, height, p.z);
        mesh.renderOrder = 21;
        pavingGroup.add(mesh);
        pavingHandles.push({ mesh, index, isNew });
    };
    area.points.forEach((p, i) => {
        const q = area.points[(i + 1) % area.points.length];
        if (LOOP_KINDS.includes(area.kind) || area.closed || (OPEN_KINDS.includes(area.kind) && i + 1 < area.points.length)) add({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }, i + 1, true, area.kind === 'PLOT' ? p.road : p.steps && isHighPaving(area));
    });
    area.points.forEach((p, i) => add(p, i, false));
    scalePavingHandles();
}

/** Uchwyty mają na ekranie stałą wielkość. */
function scalePavingHandles() {
    if (!pavingHandles.length) return;
    activeCamera.updateMatrixWorld();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(activeCamera.quaternion), p = new THREE.Vector3();
    for (const { mesh, isNew } of pavingHandles) {
        p.copy(mesh.position).setY(mesh.position.y + groundLevel(projectData));
        const a = projectToScreen(p), b = a && projectToScreen(p.add(right));
        if (b) mesh.scale.setScalar((isNew ? 4.5 : 6.5) / Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)));
    }
}

function refreshPaving() {
    buildPaving();
    updateViewDependentVisibility();
    wakeRenderer();
}

function pavingHandleAt(clientX, clientY) {
    if (activeTool !== 'SELECT' || !pavingHandles.length || !isPavingShown()) return null;
    const found = pavingHandles.map(h => {
        const s = projectToScreen({ x: h.mesh.position.x, y: groundLevel(projectData) + h.mesh.position.y, z: h.mesh.position.z });
        return { ...h, d: s ? Math.hypot(s.x - clientX, s.y - clientY) + (h.isNew ? 3 : 0) : Infinity };
    }).filter(h => h.d <= PAVING_HIT).sort((a, b) => a.d - b.d);
    return found[0] || null;
}

/** Miejsce pod kursorem na terenie albo na wysokości height nad nim. */
function groundPointAt(clientX, clientY, height = 0) {
    mouseNDC.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(mouseNDC, activeCamera);
    const hit = raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -groundLevel(projectData) - height), new THREE.Vector3());
    return hit && hit.distanceTo(raycaster.ray.origin) < 250 ? { x: hit.x, z: hit.z } : null;
}

/**
 * Punkt nawierzchni pod kursorem. Najpierw narożniki domu i pól, potem krawędzie, na końcu siatka 5 cm i kąty proste
 * względem sąsiednich punktów. `neighbours`: punkty, z którymi połączy się ten punkt. Shift wyłącza kąty proste.
 */
function pavingPointAt(clientX, clientY, shiftHeld, { neighbours = [], own = [], skipId = null, height = 0 } = {}) {
    const raw = groundPointAt(clientX, clientY, height);
    if (!raw) return null;
    const y = groundLevel(projectData) + height, at = ([x, z]) => ({ x, y, z });
    const edges = [
        ...(projectData.floors[currentPlinth().index]?.walls.length ? storeyOutline(projectData.floors[currentPlinth().index]).edges.map(e => [[e.x0, e.z0], [e.x1, e.z1]]) : []),
        ...pavingAreas().filter(a => a.id !== skipId && a.kind !== 'STRIP')
            .flatMap(a => ['COVER', 'RAMP'].includes(a.kind) ? pavingShape(a).edges : a.points.map((p, i) => [[p.x, p.z], [a.points[(i + 1) % a.points.length].x, a.points[(i + 1) % a.points.length].z]]).slice(0, OPEN_KINDS.includes(a.kind) && !a.closed ? -1 : undefined))
    ];
    const segments = edges.map(e => e.map(at)), last = neighbours[0];
    const snap = snapToGeometry({
        cursor: { x: clientX, y: clientY }, project: projectToScreen, tolerance: PAVING_HIT, from: last ? { ...last, y } : null,
        points: [...own.map(p => ({ ...p, y })), ...segments.flat()], segments
    });
    const round = v => Math.round(v * 20) / 20;
    if (snap?.kind === 'POINT' || snap?.kind === 'FOOT') return { x: snap.p.x, z: snap.p.z, snapped: snap.kind };
    if (snap) {
        // Na ukośnej krawędzi zostaje dokładne miejsce, na prostej zaokrągla się tylko położenie wzdłuż niej
        const line = segments.map(([a, b]) => ({ a, b, d: Math.abs((b.x - a.x) * (snap.p.z - a.z) - (b.z - a.z) * (snap.p.x - a.x)) / (Math.hypot(b.x - a.x, b.z - a.z) || 1) })).sort((p, q) => p.d - q.d)[0];
        const isX = Math.abs(line.a.z - line.b.z) < 1e-4, isZ = Math.abs(line.a.x - line.b.x) < 1e-4;
        return { x: isX ? round(snap.p.x) : snap.p.x, z: isZ ? round(snap.p.z) : snap.p.z, snapped: 'EDGE' };
    }
    const p = { x: round(raw.x), z: round(raw.z) };
    if (shiftHeld) return p;
    const reach = (k, value) => { // najbliższy sąsiad, z którym wyszłaby prosta linia
        const near = neighbours.map(n => n[k]).filter(v => Math.abs(v - value) < Math.max(0.12, dist2D(raw, last || raw) * 0.06)).sort((a, b) => Math.abs(a - value) - Math.abs(b - value));
        return near[0] ?? null;
    };
    return { x: reach('x', raw.x) ?? p.x, z: reach('z', raw.z) ?? p.z };
}

/** Pole z narysowanych dotąd punktów. Prostokąt to pole o czterech narożnikach. */
function draftedPaving(points) {
    const round3 = v => Math.round(v * 1000) / 1000, clean = points.map(p => ({ x: round3(p.x), z: round3(p.z) })), { finish, ...rest } = pavingDefaults();
    const base = { ...rest, ...(finish && { finish: { ...finish } }) };
    if (OPEN_KINDS.includes(pavingMode)) return { id: nextId('pav'), kind: pavingMode, points: clean, ...base, ...(pavingMode === 'FENCE' && pavingDraft.closed && { closed: true }) };
    const [a, b] = clean;
    if (pavingMode === 'COVER') return { id: nextId('pav'), kind: 'COVER', points: clean, ...base };
    if (pavingMode === 'TERRACE') base.level = groundFloorLevel();
    return { id: nextId('pav'), kind: pavingMode === 'PLOT' ? 'PLOT' : 'AREA', points: CORNER_MODES.includes(pavingMode) && b ? [a, { x: b.x, z: a.z }, b, { x: a.x, z: b.z }] : clean, ...base };
}

const pavingNeighbours = () => CORNER_MODES.includes(pavingMode) ? [] : [pavingDraft.at(-1), ...(LOOP_KINDS.includes(pavingMode) && pavingDraft.length > 1 ? [pavingDraft[0]] : [])].filter(Boolean);
const meters = v => `${v.toFixed(2).replace('.', ',')} m`;

/** Drzwi albo brama pod kursorem: { wall, opening, place }. Na planie wystarczy kliknąć obok otworu. */
function doorUnderCursor(clientX, clientY) {
    const floor = projectData.floors[Math.max(0, currentPlinth().index)], house = houseOnGround(), raw = groundPointAt(clientX, clientY, groundFloorLevel() - groundLevel(projectData));
    const isFit = op => pavingMode === 'RAMP' ? op.type === 'GARAGE_DOOR' : op.type !== 'WINDOW' || (op.sill <= 0.1 && op.height >= 1.9);
    let hit = raycaster.intersectObjects(selectableObjects, true)[0]?.object;
    while (hit && !hit.userData.kind) hit = hit.parent;
    const aimed = hit?.userData.kind === 'OPENING' ? hit.userData.opening.id : null;
    return floor.walls.flatMap(wall => (wall.openings || []).filter(isFit).map(opening => {
        const place = outsideOfOpening(wall, opening, house);
        if (!place) return null;
        const { p, dir } = place, along = raw ? Math.abs((raw.x - p[0]) * dir[1] - (raw.z - p[1]) * dir[0]) : Infinity, away = raw ? Math.abs((raw.x - p[0]) * dir[0] + (raw.z - p[1]) * dir[1]) : Infinity;
        return { wall, opening, place, d: aimed === opening.id ? -1 : Math.hypot(Math.max(0, along - opening.width / 2), Math.max(0, away - 0.5)) };
    })).filter(c => c && c.d < 0.6).sort((a, b) => a.d - b.d)[0] || null;
}

/** Podest ze stopniami albo pochylnia przed wskazanym otworem. */
function pavingAtDoor({ opening, place }) {
    const { finish, ...rest } = pavingDefaults(), level = groundFloorLevel(), base = { id: nextId('pav'), ...rest, finish: { ...finish }, level };
    return pavingMode === 'RAMP' ? { ...base, kind: 'RAMP', points: gateRamp(place, level - groundLevel(projectData)), width: opening.width }
        : { ...base, kind: 'AREA', points: doorSteps(place, opening.width) };
}

const DOOR_HINTS = { STEPS: 'Wskaż drzwi zewnętrzne', RAMP: 'Wskaż bramę garażową' };

function previewPavingAtDoor(clientX, clientY) {
    const found = doorUnderCursor(clientX, clientY);
    if (!found) { showFloatingBadge(clientX, clientY, DOOR_HINTS[pavingMode]); return; }
    const area = pavingAtDoor(found), group = new THREE.Group();
    group.position.y = groundLevel(projectData);
    group.add(pavingLines(raisedEdges(pavingShape(area)), 0x4dabf7));
    previewGroup.add(group);
    showFloatingBadge(clientX, clientY, describeRaised(area, areaGround(area)).text);
}

/** Wysokość nad terenem, na której leżą rysowane punkty: taras rysuje się na jego wierzchu, a zadaszenie na tym, co jest pod kursorem. */
function drawingHeight(clientX, clientY) {
    if (pavingDraft.length) return pavingDraft.height || 0;
    const height = groundFloorLevel() - groundLevel(projectData), raw = pavingMode === 'COVER' && groundPointAt(clientX, clientY, height);
    return pavingMode === 'TERRACE' || (raw && raisedHeight(raw.x, raw.z)) ? height : 0;
}

function previewPaving(clientX, clientY, shiftHeld) {
    if (pavingMode === 'GATE') { previewGate(clientX, clientY); return; }
    if (DOOR_MODES.includes(pavingMode)) { previewPavingAtDoor(clientX, clientY); return; }
    const height = drawingHeight(clientX, clientY), p = pavingPointAt(clientX, clientY, shiftHeld, { neighbours: pavingNeighbours(), own: pavingDraft, height });
    if (!p) return;
    const group = new THREE.Group();
    group.position.y = groundLevel(projectData) + height;
    previewGroup.add(group);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: p.snapped ? 0xff922b : 0x20c997, depthTest: false, transparent: true }));
    dot.position.set(p.x, 0.06, p.z);
    dot.renderOrder = 22;
    group.add(dot);
    if (!pavingDraft.length) { showFloatingBadge(clientX, clientY, p.snapped === 'POINT' ? 'Narożnik' : p.snapped ? 'Krawędź' : 'Pierwszy punkt'); return; }

    const points = [...pavingDraft, p], last = pavingDraft.at(-1), isClosing = LOOP_KINDS.includes(pavingMode) && pavingDraft.length >= 3 && dist2D(p, pavingDraft[0]) < 0.02;
    const area = draftedPaving(isClosing ? pavingDraft : points), shape = pavingShape(area), line = area.points.map(q => [q.x, q.z]);
    const isBad = !!shape.error && points.length >= PAVING_POINTS[area.kind];
    group.add(pavingLines(shape.edges.length ? [...shape.edges, ...shape.ends] : line.slice(1).map((q, i) => [line[i], q]), isBad ? 0xfa5252 : 0x4dabf7));
    if (shape.pieces.length) {
        const fill = groupedMesh(shape.pieces.map(q => { const r = [...q].reverse(); return { points: r.map(([x, z]) => ({ x, y: 0.03, z })), uv: r, material: MAT.previewValid }; }));
        group.add(fill);
    }
    const size = CORNER_MODES.includes(pavingMode) ? `${meters(Math.abs(p.x - last.x))} × ${meters(Math.abs(p.z - last.z))}` : meters(dist2D(last, p));
    showFloatingBadge(clientX, clientY, isClosing ? `Zamknij pole: ${formatArea(piecesArea(shape.pieces))}` : `${size}${shape.pieces.length ? ` | ${formatArea(piecesArea(shape.pieces))}` : ''}${isBad ? ` | ${shape.error}` : ''}`);
}

function commitPavingPoint(clientX, clientY, shiftHeld) {
    if (pavingMode === 'GATE') { commitGate(clientX, clientY); return; }
    if (DOOR_MODES.includes(pavingMode)) {
        const found = doorUnderCursor(clientX, clientY);
        if (found) addPaving(pavingAtDoor(found));
        else setTelemetry(`${DOOR_HINTS[pavingMode]} na zewnętrznej ścianie.`, true);
        return;
    }
    const height = drawingHeight(clientX, clientY), p = pavingPointAt(clientX, clientY, shiftHeld, { neighbours: pavingNeighbours(), own: pavingDraft, height });
    if (!p) return;
    const last = pavingDraft.at(-1), isClosing = (LOOP_KINDS.includes(pavingMode) || pavingMode === 'FENCE') && pavingDraft.length >= 3 && dist2D(p, pavingDraft[0]) < 0.02;
    if (pavingMode === 'FENCE' && isClosing) pavingDraft.closed = true;
    if (isClosing || (last && dist2D(p, last) < 0.02)) { finishPaving(); return; }
    pavingDraft.push({ x: p.x, z: p.z });
    pavingDraft.height = height;
    if (CORNER_MODES.includes(pavingMode) && pavingDraft.length === 2) { finishPaving(); return; }
    syncPavingUI();
    setTelemetry(CORNER_MODES.includes(pavingMode) ? 'Wskaż przeciwległy narożnik (Esc: zacznij od nowa).' : OPEN_KINDS.includes(pavingMode) ? `${PAVING_NAMES[pavingMode]}: kolejny punkt albo Enter, żeby zakończyć (Backspace: cofnij punkt).` : pavingMode === 'PLOT' ? 'Działka: kolejny narożnik. Kliknij pierwszy punkt albo naciśnij Enter, żeby zamknąć (Backspace: cofnij punkt).' : 'Pole: kolejny narożnik. Kliknij pierwszy punkt albo naciśnij Enter, żeby zamknąć (Backspace: cofnij punkt).');
}

function finishPaving() {
    const least = CORNER_MODES.includes(pavingMode) ? 2 : PAVING_POINTS[pavingMode];
    if (pavingDraft.length < least) { setTelemetry(`Potrzeba co najmniej ${least} punktów.`, true); return; }
    const area = draftedPaving(pavingDraft), { error } = pavingShape(area);
    if (error) {
        setTelemetry(`${error}. Cofnij ostatni punkt klawiszem Backspace.`, true);
        if (CORNER_MODES.includes(pavingMode)) pavingDraft.pop();
        return;
    }
    pavingDraft = [];
    addPaving(area);
}

function addPaving(area) {
    if (area.kind === 'HEDGE') { addHedge(area); return; }
    selectTool('SELECT');
    selectedItem = { type: 'PAVING', id: area.id };
    executeWithUndo(`Dodaj: ${pavingName(area).toLowerCase()}`, () => { projectData.outdoor = { ...projectData.outdoor, areas: [...pavingAreas(), area] }; });
    rebuildEntireScene();
    updateActiveToolSummary();
    if (isPlotArea(area)) {
        setTelemetry(area.kind === 'PLOT' ? `Działka: ${formatArea(pavingItem(area.id).size)} | Kliknij jasny punkt na boku, który leży przy drodze. Długości wpiszesz w oknie „Działka”.` : 'Narysowano linię zabudowy.');
        return;
    }
    const item = pavingItem(area.id), { text, warnings } = describeRaised(area, areaGround(area));
    const notes = [`${pavingName(area)}: ${formatArea(item?.size || 0)}`, text, ...warnings, area.kind === 'AREA' && text && 'Stopnie: kliknij jasny punkt na boku'].filter(Boolean);
    setTelemetry(item?.size ? notes.join(' | ') : 'Całe pole leży pod domem albo pod innymi nawierzchniami, więc go nie widać.', !item?.size);
}

/** Rysowanie jest możliwe na planie kondygnacji stojącej na terenie i w widoku 3D. */
function startPavingTool(mode) {
    const plot = mode === 'PLOT' && currentPlot();
    if (plot) {
        showOutdoorForEditing();
        selectTool('SELECT');
        selectedItem = { type: 'PAVING', id: plot.id };
        rebuildEntireScene();
        updateActiveToolSummary();
        setTelemetry('Granice już są. Przeciągnij narożnik albo wpisz długości boków w oknie „Działka”.');
        return;
    }
    if (['TERRACE', ...DOOR_MODES].includes(mode) && groundFloorLevel() - groundLevel(projectData) < 0.03) {
        setTelemetry('Podłoga parteru jest na poziomie terenu. Najpierw wpisz „Parter nad terenem”, np. 30 cm.', true);
        document.getElementById('inp-ground').focus();
        return;
    }
    showOutdoorForEditing();
    pavingMode = mode;
    selectTool('DRAW_PAVING');
}

function showOutdoorForEditing() {
    if (isWallElevation2DMode) ensurePlanView();
    const index = Math.max(0, currentPlinth().index);
    if (is2DOrthoMode && projectData.activeFloorIndex !== index) switchFloor(index);
    if (!isOutdoorOn()) projectData.showOutdoor = true;
    if (selectedItem) { selectedItem = null; rebuildEntireScene(); }
    syncOutdoorUI();
    updateViewDependentVisibility();
}

function addHouseStrip() {
    showOutdoorForEditing();
    const existing = pavingAreas().find(a => a.kind === 'STRIP');
    if (existing) {
        selectTool('SELECT');
        selectedItem = { type: 'PAVING', id: existing.id };
        rebuildEntireScene();
        updateActiveToolSummary();
        setTelemetry('Opaska już jest. Szerokość i materiał zmienisz na pasku opcji.');
        return;
    }
    if (!houseOnGround().length) { setTelemetry('Opaska biegnie wzdłuż ścian, a w projekcie nie ma jeszcze ścian.', true); return; }
    addPaving({ id: nextId('pav'), kind: 'STRIP', ...newPaving.STRIP, finish: { ...newPaving.STRIP.finish } });
}

/** Zmiana zaznaczonego pola albo ustawień następnego, gdy nic nie jest zaznaczone. */
function changePaving(description, change) {
    const area = selectedPaving();
    if (!area) {
        Object.assign(pavingDefaults(), change);
        syncPavingUI();
        return true;
    }
    if (isFence(area) && change.points && area.gates?.length) change = { ...change, gates: reattachGates(area, change.points) };
    const { error } = area.kind === 'STRIP' ? {} : pavingShape({ ...area, ...change });
    if (error) {
        setTelemetry(`${error}.`, true);
        refreshPaving();
        syncPavingUI();
        return false;
    }
    executeWithUndo(description, () => Object.assign(pavingAreas().find(a => a.id === area.id), change));
    const defaults = pavingDefaults(area);
    Object.assign(defaults, ...['finish', 'kerb', 'round', 'width', 'roof', 'height'].filter(k => k in defaults).filter(k => k in change).map(k => ({ [k]: change[k] })));
    rebuildEntireScene();
    return true;
}

function startPavingDrag(handle) {
    const area = selectedPaving(), points = area.points.map(p => ({ ...p }));
    if (handle.isNew) points.splice(handle.index, 0, { ...points[handle.index - 1], x: handle.mesh.position.x, z: handle.mesh.position.z }); // dzieli bok razem ze stopniami
    pavingDrag = { id: area.id, index: handle.index, isNew: handle.isNew, points, moved: false, from: { ...prevMouse } };
    canvas.style.cursor = 'grabbing';
}

function updatePavingDrag(clientX, clientY, shiftHeld) {
    const drag = pavingDrag, area = pavingAreas().find(a => a.id === drag.id);
    if (!drag.moved && Math.hypot(clientX - drag.from.x, clientY - drag.from.y) <= 4) return;
    const n = drag.points.length, isLoop = LOOP_KINDS.includes(area.kind) || !!area.closed;
    const neighbours = area.kind === 'COVER' ? [] : [drag.index - 1, drag.index + 1].map(i => isLoop ? (i + n) % n : i).map(i => drag.points[i]).filter(Boolean);
    const p = pavingPointAt(clientX, clientY, shiftHeld, { neighbours, skipId: area.id, height: handleHeight(area) });
    if (!p) return;
    drag.moved = true;
    drag.points[drag.index] = { ...drag.points[drag.index], x: Math.round(p.x * 1000) / 1000, z: Math.round(p.z * 1000) / 1000 };
    pavingOverride = { ...area, points: drag.points.map(q => ({ ...q })) };
    const item = pavingItem(area.id), r = area.kind === 'COVER' && coverRect(pavingOverride);
    refreshPaving();
    const size = r ? `${meters(r.x1 - r.x0)} × ${meters(r.z1 - r.z0)}` : neighbours.map(q => meters(dist2D(q, p))).join(' | ');
    showFloatingBadge(clientX, clientY, item.error || `${size} | ${area.kind === 'RAMP' ? describeRaised(pavingOverride, areaGround(pavingOverride)).text : area.kind === 'LIMIT' ? 'linia zabudowy' : isFence(area) ? fenceSummary(pavingOverride) : formatArea(item.size)}`);
}

function finishPavingDrag() {
    const { id, index, isNew, points, moved } = pavingDrag;
    pavingDrag = pavingOverride = null;
    canvas.style.cursor = 'default';
    clearPreviews();
    pavingCorner = { id, index };
    if (!moved) {
        if (isNew) pavingCorner = null;
        if (isNew && selectedPaving().kind === 'PLOT') { toggleRoad(index - 1); return; }
        if (isNew && isHighPaving(selectedPaving())) { toggleSteps(index - 1); return; }
        refreshPaving();
        setTelemetry(isNew ? 'Przeciągnij jasny punkt, żeby dodać w tym miejscu narożnik.' : 'Wskazano narożnik. Delete usuwa go z pola.');
        return;
    }
    const isPlot = isPlotArea(selectedPaving()), of = isPlot ? 'granicy' : 'nawierzchni';
    if (changePaving(isNew ? `Dodaj narożnik ${of}` : `Przesuń narożnik ${of}`, { points })) setTelemetry(isPlot ? plotSummary() : 'Zmieniono kształt nawierzchni.');
}

/** Stopnie wzdłuż boku tarasu od punktu index do następnego. */
function toggleSteps(index) {
    const area = selectedPaving(), hasSteps = !area.points[index].steps, ground = groundLevel(projectData);
    if (hasSteps && stepsFor(raisedBy(area, areaGround(area))).count < 2) {
        refreshPaving();
        setTelemetry('Taras nie jest wyższy niż jeden stopień (15 cm), więc stopnie nie są potrzebne.', true);
        return;
    }
    const points = area.points.map(({ steps, ...p }, i) => ((i === index ? hasSteps : steps) ? { ...p, steps: true } : p));
    if (!changePaving(hasSteps ? 'Dodaj stopnie' : 'Usuń stopnie', { points })) return;
    const { text, warnings } = describeRaised(selectedPaving(), areaGround(selectedPaving()));
    setTelemetry([hasSteps ? 'Dodano stopnie' : 'Usunięto stopnie', text, ...warnings].join(' | '));
}

function cancelPavingDrag() {
    pavingDrag = pavingOverride = null;
    canvas.style.cursor = 'default';
    clearPreviews();
    refreshPaving();
}

/** Usuwa wskazany narożnik; false, gdy żaden nie jest wskazany. */
function removePavingCorner() {
    const area = selectedPaving();
    if (!area || pavingCorner?.id !== area.id || !area.points?.[pavingCorner.index]) return false;
    const points = area.points.filter((_, i) => i !== pavingCorner.index);
    if (points.length < PAVING_POINTS[area.kind]) { setTelemetry('Tego narożnika nie można usunąć, bo zostałoby za mało punktów.', true); return true; }
    pavingCorner = null;
    if (changePaving('Usuń narożnik nawierzchni', { points })) setTelemetry('Usunięto narożnik.');
    return true;
}

function startMovingPaving() {
    const area = selectedPaving();
    if (!area) return;
    if (area.kind === 'STRIP') { setTelemetry('Opaska zawsze biegnie wzdłuż ścian domu, więc nie można jej przesunąć.', true); return; }
    movingObject = { type: 'PAVING', id: area.id, basePt: null };
    selectTool('MOVE_OBJECT');
    refreshPaving();
    setTelemetry(`${area.kind === 'PLOT' ? 'Przesuwanie granic razem z linią zabudowy' : `Przesuwanie: ${pavingName(area).toLowerCase()}`}. Kliknij LPM w nowym miejscu (Esc: anuluj).`);
}

function movedPaving(clientX, clientY) {
    const area = pavingAreas().find(a => a.id === movingObject.id), pt = area && groundPointAt(clientX, clientY, handleHeight(area));
    if (!pt || !area) return null;
    movingObject.basePt ??= pt;
    const [dx, dz] = ['x', 'z'].map(k => Math.round((pt[k] - movingObject.basePt[k]) * 20) / 20), round3 = v => Math.round(v * 1000) / 1000;
    return { dx, dz, area: { ...area, points: area.points.map(p => ({ ...p, x: round3(p.x + dx), z: round3(p.z + dz) })) } };
}

function syncPavingUI() {
    const area = selectedPaving(), isDrawing = activeTool === 'DRAW_PAVING', kind = area?.kind || { TERRACE: 'AREA', STEPS: 'AREA', RECT: 'AREA' }[pavingMode] || pavingMode, value = area || pavingDefaults();
    const isPlot = PLOT_KINDS.includes(kind), ground = groundLevel(projectData), isHigh = area ? isHighPaving(area) : ['TERRACE', ...DOOR_MODES].includes(pavingMode), isTerrace = isHigh && kind === 'AREA';
    document.querySelectorAll('[data-paving-mode]').forEach(b => b.classList.toggle('active', isDrawing && b.dataset.pavingMode === pavingMode));
    const box = document.getElementById('opt-paving');
    box.classList.toggle('active', isDrawing || !!area);
    if (!isDrawing && !area) return;
    const show = (id, isShown) => { document.getElementById(id).style.display = isShown ? '' : 'none'; }, item = area && pavingItem(area.id);
    document.getElementById('lbl-paving-kind').textContent = (area ? pavingName(area) : { RECT: 'Prostokąt', TERRACE: 'Taras', STEPS: 'Schody do drzwi', GATE: GATE_TYPES[gateKind].name, HEDGE: PLANTS[hedgeAsset].name }[pavingMode] || PAVING_NAMES[kind]).toUpperCase();
    show('box-paving-finish', !isPlot && !['GATE', 'HEDGE'].includes(kind));
    if (!isPlot && !['GATE', 'HEDGE'].includes(kind)) document.getElementById('box-paving-finish').replaceChildren(finishControls({
        value: pavingFinish({ ...value, kind }), place: pavingPlace({ kind }), label: kind === 'FENCE' ? 'kolor' : 'nawierzchnia', onChange: finish => changePaving('Materiał nawierzchni', { finish })
    }));
    show('fld-paving-width', value.width !== undefined);
    show('fld-paving-round', !isHigh && ['AREA', 'PATH'].includes(kind));
    show('fld-paving-kerb', !isHigh && !isPlot && !['COVER', 'FENCE', 'GATE', 'HEDGE'].includes(kind));
    show('fld-fence-type', kind === 'FENCE');
    show('fld-fence-height', kind === 'FENCE');
    show('fld-fence-gates', !!area && kind === 'FENCE');
    show('btn-plot-fence', !!area && kind === 'PLOT');
    if (kind === 'FENCE') {
        document.getElementById('sel-fence-type').value = value.type;
        document.getElementById('inp-fence-height').value = (value.height ?? FENCE_TYPES[value.type].height).toFixed(2);
    }
    show('fld-paving-raised', !!area && kind === 'AREA' && groundFloorLevel() - ground >= 0.03);
    show('fld-paving-drop', !!area && isTerrace);
    show('fld-paving-tread', !!area && isTerrace && area.points.some(p => p.steps));
    show('fld-paving-rail', !!area && isHigh);
    show('fld-cover-roof', kind === 'COVER');
    show('fld-cover-height', kind === 'COVER');
    document.getElementById('chk-paving-raised').checked = isHigh;
    if (area && isHigh) {
        document.getElementById('inp-paving-drop').value = String(Math.round((groundFloorLevel() - area.level) * 1000) / 10);
        document.getElementById('inp-paving-tread').value = String(Math.round((area.tread || DEFAULT_TREAD) * 100));
        document.getElementById('sel-paving-rail').value = area.rail || '';
    }
    if (kind === 'COVER') {
        document.getElementById('sel-cover-roof').value = value.roof;
        document.getElementById('inp-cover-height').value = value.height.toFixed(2);
    }
    if (value.width !== undefined) document.getElementById('inp-paving-width').value = value.width.toFixed(2);
    if (!isHigh) document.getElementById('inp-paving-round').value = (value.round || 0).toFixed(2);
    document.getElementById('chk-paving-kerb').checked = !!value.kerb;
    const { text, warnings } = area && isPlot ? { text: '', warnings: plotProblems().slice(0, 2) } : area ? describeRaised(area, areaGround(area)) : { text: '', warnings: [] }, rail = item?.parts ? railLength(railRuns(item, getPavingLayout(), houseOnGround(), ground)) : 0;
    document.getElementById('lbl-paving-size').textContent = item ? [!['LIMIT', 'FENCE'].includes(kind) && formatArea(item.size), kind === 'FENCE' && fenceSummary(area), text, item.kerbLength && `krawężnik ${meters(item.kerbLength)}`, rail && `balustrada ${meters(rail)}`].filter(Boolean).join(', ') : '';
    document.getElementById('lbl-paving-warning').textContent = warnings.join('. ');
    show('btn-paving-top', !!area && !['STRIP', 'COVER', 'FENCE', ...PLOT_KINDS].includes(kind) && pavingAreas().filter(a => !isPlotArea(a)).at(-1) !== area);
    show('btn-paving-plot', !!area && isPlot);
    show('btn-paving-done', isDrawing && [...LOOP_KINDS, ...OPEN_KINDS].includes(pavingMode) && pavingDraft.length >= PAVING_POINTS[pavingMode]);
    document.getElementById('lbl-paving-hint').textContent = !area ? (pavingMode === 'GATE' ? 'Kliknij płot: otwiera się w stronę kursora | Kliknięcie bramy usuwa ją | Esc: zakończ' : DOOR_MODES.includes(pavingMode) ? `${DOOR_HINTS[pavingMode]} | Esc: zakończ` : CORNER_MODES.includes(pavingMode) ? 'Wskaż dwa przeciwległe narożniki | Esc: zakończ' : 'Shift: dowolny kąt | Enter: zakończ pole | Backspace: cofnij punkt')
        : kind === 'STRIP' ? 'Leży pod innymi polami | Del: usuń'
        : kind === 'FENCE' ? 'Przeciągnij narożnik albo jasny punkt między nimi | Brama, furtka: przyciski obok | M: przesuń | Del: usuń'
        : kind === 'PLOT' ? 'Kliknij jasny punkt: bok przy drodze | Przeciągnij go: nowy narożnik | M: przesuń | Del: usuń'
        : isTerrace ? 'Kliknij jasny punkt: stopnie na tym boku | Przeciągnij go: nowy narożnik | M: przesuń | Del: usuń'
        : ['RAMP', 'COVER'].includes(kind) ? 'Przeciągnij punkt, żeby zmienić wielkość | M: przesuń | Del: usuń' : 'Przeciągnij narożnik albo jasny punkt między nimi | M: przesuń | Del: usuń';
}

// ---- Rzędne terenu ----
let terrainMarks = null;     // warstwice i rzędne, tylko na planie kondygnacji stojącej na terenie
let editedLevelId = null;    // rzędna, której wartość wpisuje się po kliknięciu na planie

function buildTerrainMarks() {
    terrainMarks = null;
    const surface = terrain();
    if (!surface || isWalkthroughFPP) return;
    terrainMarks = new THREE.Group();
    const index = Math.max(0, currentPlinth().index), floor = projectData.floors[index];
    const rects = floor?.walls.length ? storeyOutline(floor).rects : [], inHouse = (x, z) => rects.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
    const y = 19.7, step = contourStep(surface.range), vertices = [], strong = [];
    for (const { y: level, lines } of surface.contours(step)) {
        const isMajor = Math.abs(level / (step * 5) - Math.round(level / (step * 5))) < 1e-6;
        for (const [p, q] of lines) if (!inHouse((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) (isMajor ? strong : vertices).push(p[0], y, p[1], q[0], y, q[1]);
    }
    for (const [list, color] of [[vertices, 0xb08968], [strong, 0x7f5539]]) {
        if (!list.length) continue;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
        const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }));
        lines.renderOrder = 7;
        terrainMarks.add(lines);
    }
    for (const level of projectData.outdoor.levels) {
        const label = roomLabelMaterial([levelLabel(level.y)], false), sprite = new THREE.Sprite(label.material);
        sprite.scale.set(label.width * 0.007, label.height * 0.007, 1);
        sprite.position.set(level.x + 0.25 + label.width * 0.0035, 19.9, level.z - 0.2);
        sprite.renderOrder = 8;
        const cross = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([[-0.2, 0], [0.2, 0], [0, -0.2], [0, 0.2]].map(([dx, dz]) => new THREE.Vector3(level.x + dx, 19.9, level.z + dz))),
            new THREE.LineBasicMaterial({ color: level.id === editedLevelId ? 0x1c7ed6 : 0x7f5539, depthTest: false, transparent: true }));
        cross.renderOrder = 8;
        terrainMarks.add(sprite, cross);
    }
    buildingGroup.add(terrainMarks);
    updateViewDependentVisibility();
}

function startLevelPick() {
    document.getElementById('cad-levels-dialog').classList.remove('show');
    ensurePlanView();
    const index = Math.max(0, currentPlinth().index);
    if (projectData.activeFloorIndex !== index) switchFloor(index);
    selectTool('LEVEL_PICK');
    setTelemetry('Rzędne terenu: kliknij miejsce, w którym znasz wysokość terenu, i wpisz ją. Esc kończy.');
    updateActiveToolSummary();
}

function commitLevelPick(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    const level = { id: nextId('lvl'), x: Math.round(pt.x * 100) / 100, z: Math.round(pt.z * 100) / 100, y: Math.round(terrainAt(pt.x, pt.z) * 100) / 100 };
    executeWithUndo('Dodaj rzędną terenu', () => {
        projectData.outdoor = { ...(projectData.outdoor || { areas: [] }), levels: [...(projectData.outdoor?.levels || []), level] };
    });
    editedLevelId = level.id;
    openLevelsDialog(level.id);
}

function changeLevels(description, change) {
    executeWithUndo(description, () => {
        const levels = change(projectData.outdoor.levels || []);
        projectData.outdoor = { ...projectData.outdoor, levels };
        if (!levels.length) delete projectData.outdoor.levels;
    });
    renderLevelsDialog();
}

function openLevelsDialog(focusId = null) {
    renderLevelsDialog(focusId);
    document.getElementById('cad-levels-dialog').classList.add('show');
}

function renderLevelsDialog(focusId = null) {
    const focused = document.getElementById('tbl-levels').contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
    const levels = projectData.outdoor?.levels || [], el = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });
    const surface = terrain(), info = document.getElementById('box-levels-info');
    info.textContent = surface
        ? `Teren od ${levelLabel(surface.range[0])} do ${levelLabel(surface.range[1])} m, przy domu ${levelLabel(groundLevel(projectData))} m. Warstwice na planie co ${String(contourStep(surface.range)).replace('.', ',')} m.`
        : 'Nie ma jeszcze rzędnych: teren jest płaski na wysokości ustawionej polem „Parter nad terenem”.';
    const table = el('table');
    const head = table.insertRow();
    ['Punkt', 'X (m)', 'Z (m)', 'Rzędna (m)', ''].forEach(t => head.append(el('th', t)));
    levels.forEach((level, i) => {
        const row = table.insertRow(), number = (key, label) => {
            const input = Object.assign(document.createElement('input'), { type: 'number', step: '0.01', value: level[key], className: 'dark-input' });
            input.style.width = '80px';
            input.setAttribute('aria-label', `${label} punktu ${i + 1}`);
            input.addEventListener('change', () => { if (Number.isFinite(input.valueAsNumber)) changeLevels('Zmień rzędną terenu', ls => ls.map(l => l.id === level.id ? { ...l, [key]: Math.round(input.valueAsNumber * 100) / 100 } : l)); });
            if (key === 'y') input.addEventListener('keydown', e => {
                if (e.key !== 'Enter') return;
                input.blur(); // zapisuje wartość przez „change”
                if (editedLevelId === level.id) { editedLevelId = null; startLevelPick(); } // następny punkt
            });
            const cell = row.insertCell();
            cell.append(input);
            return input;
        };
        row.insertCell().textContent = String(i + 1);
        number('x', 'X');
        number('z', 'Z');
        const value = number('y', 'Rzędna');
        const remove = Object.assign(document.createElement('button'), { className: 'cad-btn', textContent: 'Usuń' });
        remove.addEventListener('click', () => changeLevels('Usuń rzędną terenu', ls => ls.filter(l => l.id !== level.id)));
        row.insertCell().append(remove);
        if (level.id === focusId) setTimeout(() => { value.focus(); value.select(); });
    });
    document.getElementById('tbl-levels').replaceChildren(...(levels.length ? [table] : []));
    if (focused) [...table.querySelectorAll('input')].find(i => i.getAttribute('aria-label') === focused)?.focus(); // Tab między polami nie gubi miejsca
    document.getElementById('btn-levels-clear').disabled = !levels.length;
}

document.getElementById('btn-terrain-levels').addEventListener('click', () => openLevelsDialog());
document.getElementById('btn-close-levels-dialog').addEventListener('click', () => { editedLevelId = null; document.getElementById('cad-levels-dialog').classList.remove('show'); rebuildEntireScene(); });
document.getElementById('btn-levels-pick').addEventListener('click', startLevelPick);
document.getElementById('btn-levels-clear').addEventListener('click', () => changeLevels('Usuń rzędne terenu', () => []));

// ---- Mapa działki ----
let siteMapMesh = null;                        // obraz mapy pod działką, tylko na planie
let mapPick = { kind: 'SCALE', a: null, span: null }; // dwa kliknięcia na mapie: skala albo przesunięcie

/** Zrzut mapy (np. z Geoportalu) leżący na terenie; środek w x, z, obrót w stopniach zgodnie z zegarem. */
function buildSiteMap() {
    siteMapMesh = null;
    const map = projectData.outdoor?.map;
    if (!map?.dataUrl) return;
    const w = map.widthPx * map.metersPerPixel, h = map.heightPx * map.metersPerPixel;
    const material = new THREE.MeshBasicMaterial({ map: blueprintTexture(map.dataUrl), transparent: true, opacity: map.opacity ?? 0.8, side: THREE.DoubleSide, depthWrite: false });
    siteMapMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    siteMapMesh.rotation.set(-Math.PI / 2, 0, -(map.turn || 0) * Math.PI / 180);
    siteMapMesh.position.set(map.x || 0, groundLevel(projectData) + 0.002, map.z || 0);
    siteMapMesh.renderOrder = -1;
    buildingGroup.add(siteMapMesh);
    updateViewDependentVisibility();
}

function loadSiteMap(dataUrl, fileName) {
    const img = new Image();
    img.onload = () => {
        const old = projectData.outdoor?.map;
        // Bez skali obraz ma 100 m szerokości; skalę ustawia się potem na podziałce mapy
        const metersPerPixel = old?.metersPerPixel && old.widthPx === img.width ? old.metersPerPixel : 100 / img.width;
        executeWithUndo('Wczytaj mapę działki', () => {
            projectData.outdoor ||= { areas: [] };
            projectData.outdoor.map = { dataUrl, widthPx: img.width, heightPx: img.height, metersPerPixel, x: old?.x || 0, z: old?.z || 0, turn: old?.turn || 0, opacity: old?.opacity ?? 0.8 };
        });
        ensurePlanView();
        if (projectData.activeFloorIndex !== Math.max(0, currentPlinth().index)) switchFloor(Math.max(0, currentPlinth().index));
        renderMapDialog();
        setTelemetry(`Wczytano mapę ${fileName} (${img.width}×${img.height} px). Ustaw teraz skalę przyciskiem „Zmierz skalę”.`);
    };
    img.src = dataUrl;
}

function startMapPick(kind) {
    document.getElementById('cad-map-dialog').classList.remove('show');
    ensurePlanView();
    selectTool('MAP_PICK');
    mapPick = { kind, a: null, span: null };
    setTelemetry(kind === 'SCALE' ? 'Skala mapy: kliknij jeden koniec odcinka o znanej długości, np. podziałki mapy albo boku działki z wypisu.' : 'Przesuwanie mapy: kliknij punkt na mapie, a potem miejsce, w które ma trafić.');
    updateActiveToolSummary();
}

function previewMapPick(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt || !mapPick.a) return;
    const y = getActiveFloor().elevationY + 0.05, line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mapPick.a.x, y, mapPick.a.z), new THREE.Vector3(pt.x, y, pt.z)]), new THREE.LineBasicMaterial({ color: 0xd9480f, depthTest: false }));
    line.renderOrder = 9;
    previewGroup.add(line);
    showFloatingBadge(clientX, clientY, mapPick.kind === 'SCALE' ? `${dist2D(mapPick.a, pt).toFixed(2)} jedn. na obecnej skali` : 'Kliknij miejsce docelowe');
}

function commitMapPick(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    if (!mapPick.a) {
        mapPick.a = { x: pt.x, z: pt.z };
        setTelemetry(mapPick.kind === 'SCALE' ? 'Skala mapy: kliknij drugi koniec odcinka.' : 'Przesuwanie mapy: kliknij miejsce, w które ma trafić ten punkt.');
        return;
    }
    const { kind, a } = mapPick;
    selectTool('SELECT');
    if (kind === 'MOVE') {
        executeWithUndo('Przesuń mapę działki', () => { const map = projectData.outdoor.map; map.x = (map.x || 0) + pt.x - a.x; map.z = (map.z || 0) + pt.z - a.z; });
        return;
    }
    const span = dist2D(a, pt);
    if (span < 0.01) return;
    mapPick = { kind, a, b: { x: pt.x, z: pt.z }, span };
    openMapDialog();
    const input = document.getElementById('inp-map-length');
    input.focus();
    input.select();
}

/** Nowa skala: odcinek zmierzony na mapie ma mieć podaną długość. Punkt pośrodku odcinka zostaje w miejscu. */
function applyMapScale(meters) {
    const { a, b, span } = mapPick;
    if (!span || !(meters > 0.05)) return;
    const k = meters / span, mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    executeWithUndo('Skala mapy działki', () => {
        const map = projectData.outdoor.map;
        map.metersPerPixel *= k;
        map.x = mid.x + ((map.x || 0) - mid.x) * k;
        map.z = mid.z + ((map.z || 0) - mid.z) * k;
    });
    mapPick = { kind: 'SCALE', a: null, span: null };
    renderMapDialog();
    setTelemetry('Ustawiono skalę mapy. Obrysuj teraz granice działki przyciskiem „Granice”, klikając w narożniki na mapie.');
}

function openMapDialog() {
    renderMapDialog();
    document.getElementById('cad-map-dialog').classList.add('show');
}

function renderMapDialog() {
    const map = projectData.outdoor?.map, byId = id => document.getElementById(id), comma = (v, n = 2) => v.toFixed(n).replace('.', ',');
    byId('box-map-info').textContent = map
        ? `Obraz ${map.widthPx}×${map.heightPx} px, 1 px = ${comma(map.metersPerPixel, 3)} m, czyli ${comma(map.widthPx * map.metersPerPixel, 1)} × ${comma(map.heightPx * map.metersPerPixel, 1)} m w terenie.`
        : 'Nie ma jeszcze mapy.';
    ['btn-map-scale', 'btn-map-move', 'btn-map-remove', 'inp-map-turn', 'inp-map-opacity'].forEach(id => { byId(id).disabled = !map; });
    byId('inp-map-turn').value = Math.round((map?.turn || 0) * 10) / 10;
    byId('inp-map-opacity').value = Math.round((map?.opacity ?? 0.8) * 100);
    byId('box-map-length').style.display = mapPick.span ? '' : 'none';
    if (mapPick.span) byId('lbl-map-span').textContent = `Zmierzony odcinek ma teraz ${comma(mapPick.span)} m. Ile ma naprawdę?`;
}

document.getElementById('btn-site-map').addEventListener('click', openMapDialog);
document.getElementById('btn-close-map-dialog').addEventListener('click', () => document.getElementById('cad-map-dialog').classList.remove('show'));
document.getElementById('btn-map-load').addEventListener('click', () => postToHost({ type: 'OPEN_BLUEPRINT_IMAGE', purpose: 'MAP' }));
document.getElementById('btn-map-scale').addEventListener('click', () => startMapPick('SCALE'));
document.getElementById('btn-map-move').addEventListener('click', () => startMapPick('MOVE'));
document.getElementById('btn-map-apply').addEventListener('click', () => applyMapScale(document.getElementById('inp-map-length').valueAsNumber));
document.getElementById('inp-map-length').addEventListener('keydown', e => { if (e.key === 'Enter') applyMapScale(e.target.valueAsNumber); });
document.getElementById('inp-map-turn').addEventListener('change', e => {
    if (!Number.isFinite(e.target.valueAsNumber)) return;
    executeWithUndo('Obróć mapę działki', () => { projectData.outdoor.map.turn = ((e.target.valueAsNumber + 540) % 360) - 180; });
    renderMapDialog();
});
document.getElementById('inp-map-opacity').addEventListener('input', e => {
    projectData.outdoor.map.opacity = e.target.valueAsNumber / 100; // jak suwak przezroczystości podkładu: wygląd, nie zmiana projektu
    if (siteMapMesh) siteMapMesh.material.opacity = projectData.outdoor.map.opacity;
    wakeRenderer();
});
document.getElementById('btn-map-remove').addEventListener('click', () => {
    executeWithUndo('Usuń mapę działki', () => { delete projectData.outdoor.map; });
    mapPick = { kind: 'SCALE', a: null, span: null };
    renderMapDialog();
});

// ---- Zasilanie urządzeń na zewnątrz ----
const DEVICE_SUPPLY = { jacuzzi_stand: 'HOT_TUB_SUPPLY', jacuzzi_sunk: 'HOT_TUB_SUPPLY', sauna_barrel: 'SAUNA_SUPPLY', sauna_cabin: 'SAUNA_SUPPLY' };
const groundPoint = (category, x, z) => ({ id: nextId('mep'), mount: 'GROUND', category, worldPos: { x: Math.round(x * 100) / 100, y: 0, z: Math.round(z * 100) / 100 }, normal: { x: 0, y: 1, z: 0 } });

/** Punkt zasilania za tylnym lewym narożnikiem jacuzzi albo sauny; null dla innych rzeczy. */
function deviceSupply(assetId, pos, rotY, size) {
    const category = DEVICE_SUPPLY[assetId];
    if (!category) return null;
    const sin = Math.sin(rotY || 0), cos = Math.cos(rotY || 0), side = -(size.x / 2 - 0.15), back = -0.4;
    return groundPoint(category, pos.x + side * cos + back * sin, pos.z - side * sin + back * cos);
}

/** Zasilanie napędu przy słupku bramy, po stronie, w którą otwierają się skrzydła. */
function gateSupply(gate) {
    if (!gate) return null;
    const inward = gate.flip ? -1 : 1, [dx, dz] = gate.dir, [nx, nz] = gate.normal;
    const [px, pz] = gate.kind === 'SLIDING' ? (gate.flip ? [gate.b[0] + dx * 0.6, gate.b[1] + dz * 0.6] : [gate.a[0] - dx * 0.6, gate.a[1] - dz * 0.6]) : [gate.b[0] + dx * 0.3, gate.b[1] + dz * 0.3];
    return groundPoint('GATE_SUPPLY', px + nx * 0.35 * inward, pz + nz * 0.35 * inward);
}

// ---- Żywopłot ----
/** Łamana żywopłotu staje się odcinkami, po jednym na bok; w narożnikach zachodzą na siebie o pół szerokości. */
function addHedge(area) {
    const index = Math.max(0, currentPlinth().index), size = plantSize(hedgeAsset, gardenAge()), depth = size.z, points = area.points;
    const pieces = points.slice(1).map((b, i) => {
        const a = points[i], length = dist2D(a, b), ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
        const before = i > 0 ? depth / 2 : 0, after = i < points.length - 2 ? depth / 2 : 0, total = length + before + after;
        const mid = { x: (a.x + b.x) / 2 + ux * (after - before) / 2, z: (a.z + b.z) / 2 + uz * (after - before) / 2 };
        const rotY = Math.atan2(-uz, ux), round3 = v => Math.round(v * 1000) / 1000;
        // Początek mebla leży na tylnej krawędzi, a przód patrzy w lokalne +z, czyli (sin, cos)
        return { id: nextId('furn'), assetId: hedgeAsset, pos: { x: round3(mid.x - Math.sin(rotY) * depth / 2), y: 0, z: round3(mid.z - Math.cos(rotY) * depth / 2) }, rotY, customSize: { x: round3(total), y: size.y, z: size.z } };
    });
    selectTool('SELECT');
    executeWithUndo(`Dodaj: ${PLANTS[hedgeAsset].name.toLowerCase()}`, () => { (projectData.floors[index].furnitures ||= []).push(...pieces); });
    const length = points.slice(1).reduce((s, b, i) => s + dist2D(points[i], b), 0);
    setTelemetry(`${PLANTS[hedgeAsset].name}: ${meters(length)}, ${pieces.length} ${pieces.length === 1 ? 'odcinek' : pieces.length < 5 ? 'odcinki' : 'odcinków'}. Każdy odcinek można potem przesunąć albo usunąć osobno.`);
}

// ---- Ogrodzenie ----
/** Kształt płotu w postaci pola nawierzchni: same krawędzie, bez powierzchni. */
function fenceShape(area) {
    const { error } = fenceLayout(area), ring = area.points.map(p => [p.x, p.z]);
    const edges = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]).slice(0, area.closed ? undefined : -1);
    return { pieces: [], edges: error ? [] : edges, ends: [], error };
}

function fenceSummary(area) {
    const { length, posts, gates, wickets } = fenceReport([area]);
    return [`płot ${meters(length)}`, `słupków ${posts}`, gates && `bram ${gates}`, wickets && `furtek ${wickets}`].filter(Boolean).join(', ');
}

/** Bramy zostają tam, gdzie stały, gdy zmienia się łamana płotu: każda trafia na najbliższy bok. */
function reattachGates(fence, points) {
    const old = fenceLayout(fence).gates, ring = points.map(p => [p.x, p.z]), sides = fence.closed ? ring.length : ring.length - 1;
    return fence.gates.map(gate => {
        const c = old.find(o => o.id === gate.id)?.center;
        if (!c) return gate;
        let best = null;
        for (let i = 0; i < sides; i++) {
            const a = ring[i], b = ring[(i + 1) % ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (length < 1e-6) continue;
            const t = Math.max(0, Math.min(length, ((c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1])) / length));
            const d = Math.hypot(a[0] + (b[0] - a[0]) * t / length - c[0], a[1] + (b[1] - a[1]) * t / length - c[1]);
            if (!best || d < best.d) best = { d, side: i, at: Math.round(t * 1000) / 1000 };
        }
        return best ? { ...gate, side: best.side, at: best.at } : gate;
    });
}

const meshMaterials = new Map();
/** Siatka i panele: kolor płotu, prześwitujące, bo drut z daleka zlewa się w półprzezroczystą płaszczyznę. */
function meshMaterial(color, opacity = 0.35) {
    const key = `${color}|${opacity}`;
    if (!meshMaterials.has(key)) {
        const material = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.3, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
        material.userData.shared = true;
        meshMaterials.set(key, material);
    }
    return meshMaterials.get(key);
}

function fenceMaterials(area) {
    const frame = finishMaterial(pavingFinish(area));
    return { post: frame, infill: area.type === 'PANEL' ? meshMaterial(pavingFinish(area).color, 0.6) : frame, mesh: meshMaterial(pavingFinish(area).color), plinth: finishMaterial(houseFinish('kerb')), wall: finishMaterial(houseFinish('plinth')) };
}

/** Prostopadłościan obrócony wokół osi pionowej, ze współrzędnymi tekstury w metrach. */
function orientedBox({ x, y, z, w, h, d, angle = 0 }, material) {
    const c = Math.cos(angle), s = Math.sin(angle), at = (u, v, t) => ({ x: x + u * c + t * s, y: y + v, z: z - u * s + t * c });
    const [u0, u1, t0, t1] = [-w / 2, w / 2, -d / 2, d / 2], face = (pts, uv) => ({ points: pts, uv, material });
    return [
        face([at(u0, 0, t1), at(u1, 0, t1), at(u1, h, t1), at(u0, h, t1)], [[0, 0], [w, 0], [w, h], [0, h]]),
        face([at(u1, 0, t0), at(u0, 0, t0), at(u0, h, t0), at(u1, h, t0)], [[0, 0], [w, 0], [w, h], [0, h]]),
        face([at(u0, 0, t0), at(u0, 0, t1), at(u0, h, t1), at(u0, h, t0)], [[0, 0], [d, 0], [d, h], [0, h]]),
        face([at(u1, 0, t1), at(u1, 0, t0), at(u1, h, t0), at(u1, h, t1)], [[0, 0], [d, 0], [d, h], [0, h]]),
        face([at(u0, h, t1), at(u1, h, t1), at(u1, h, t0), at(u0, h, t0)], [[0, 0], [w, 0], [w, d], [0, d]])
    ];
}

let fenceGates = [];   // { fence, gate, state }: bramy otwierane w spacerze

/** Płoty z bramami; stoją na terenie, w grupie nawierzchni. */
/** Część płotu na spadku: stoi na niższym końcu, a cokół i mur sięgają do wyższego, więc nic nie wisi w powietrzu. */
function onTerrain(part) {
    if (!terrain()) return part;
    const c = Math.cos(part.angle || 0), s = Math.sin(part.angle || 0), ends = [-1, 1].map(k => terrainLift(part.x + k * part.w / 2 * c, part.z - k * part.w / 2 * s));
    const low = Math.min(...ends), rise = Math.max(...ends) - low;
    return ['wall', 'plinth'].includes(part.mat) ? { ...part, y: part.y + low, h: part.h + rise } : { ...part, y: part.y + terrainLift(part.x, part.z) };
}

function buildFences() {
    fenceGates = [];
    for (const area of fenceAreas()) {
        const layout = fenceLayout(area), group = new THREE.Group();
        group.userData = { kind: 'PAVING', area };
        const materials = fenceMaterials(area), ring = area.points.map(p => [p.x, p.z]);
        const sides = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]).slice(0, area.closed ? undefined : -1);
        if (!layout.error) {
            const mesh = groupedMesh(fenceParts(area).map(onTerrain).flatMap(part => orientedBox(part, materials[part.mat] || materials.post)));
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.userData.letsSunThrough = area.type === 'MESH'; // siatka prawie nie zasłania okien
            group.add(mesh);
            for (const gate of layout.gates) group.add(buildGate(area, gate, materials));
        }
        // Płot jest cienki, więc klika się szerszy, niewidoczny pas
        group.add(groupedMesh(sides.flatMap(side => plotStrip(side, 0.5)).map(q => ({ points: q.map(([x, z]) => ({ x, y: 0.05, z })), uv: q, material: plotPickMaterial }))));
        pavingGroup.add(group);
        selectableObjects.push(group);
        if (isWalkthroughFPP || selectedPaving()?.id !== area.id) continue;
        pavingGroup.add(pavingLines(sides, layout.error ? 0xfa5252 : 0x4dabf7, true));
        if (activeTool === 'SELECT') addPavingHandles(area);
    }
}

/** Skrzydła bramy na zawiasach albo na szynie; w spacerze otwierają się jak drzwi. */
function buildGate(area, gate, materials) {
    const frame = new THREE.Group(), leaves = gateLeaves(gate, area);
    frame.position.set(gate.center[0], 0, gate.center[1]);
    frame.rotation.y = Math.atan2(-gate.dir[1], gate.dir[0]);
    const pivots = leaves.map(leaf => {
        const pivot = new THREE.Group(), mesh = groupedMesh(leaf.parts.flatMap(part => orientedBox(part, materials[part.mat] || materials.post)));
        mesh.castShadow = true;
        pivot.position.set(leaf.pivot[0], 0, leaf.pivot[1]);
        pivot.add(mesh);
        frame.add(pivot);
        return { pivot, leaf };
    });
    const apply = open => pivots.forEach(({ pivot, leaf }) => {
        pivot.rotation.y = -leaf.turn * open; // turn > 0 otwiera w stronę normal, czyli lokalnego +z
        pivot.position.x = leaf.pivot[0] + leaf.slide * open;
    });
    if (!isWalkthroughFPP) { apply(0); return frame; }
    const op = { id: `${area.id}:${gate.id}` };
    addMovingPart(null, op, frame, gate.kind === 'WICKET' ? 'furtkę' : 'bramę', [-gate.width / 2, gate.width / 2], apply);
    fenceGates.push({ area, gate, isOpen: () => !!openPassages.get(op.id)?.() });
    return frame;
}

/** Płot zatrzymuje człowieka; brama tylko zamknięta. */
function fenceSolids() {
    if (!isOutdoorOn()) return [];
    const ground = groundLevel(projectData), bar = (a, b, height) => boxSolid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]), 0.12, ground, ground + height, Math.atan2(a[1] - b[1], b[0] - a[0]));
    return fenceAreas().flatMap(area => {
        const layout = fenceLayout(area), height = area.height ?? FENCE_TYPES[area.type].height;
        if (layout.error) return [];
        const open = new Set(fenceGates.filter(g => g.area.id === area.id && g.isOpen()).map(g => g.gate.id));
        return [...layout.runs.map(r => bar(r.a, r.b, height)), ...layout.gates.filter(g => !open.has(g.id)).map(g => bar(g.a, g.b, height))];
    });
}

/** Najbliższy płot pod kursorem i miejsce bramy na nim: { area, gate, hit } albo null. */
function gateUnderCursor(clientX, clientY) {
    const raw = groundPointAt(clientX, clientY, 0);
    if (!raw) return null;
    let best = null;
    for (const area of fenceAreas()) {
        const ring = area.points.map(p => [p.x, p.z]), sides = area.closed ? ring.length : ring.length - 1;
        for (let i = 0; i < sides; i++) {
            const a = ring[i], b = ring[(i + 1) % ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
            const t = (raw.x - a[0]) * u[0] + (raw.z - a[1]) * u[1], side = (raw.x - a[0]) * -u[1] + (raw.z - a[1]) * u[0];
            if (t < 0 || t > length || Math.abs(side) > 0.8 || (best && Math.abs(side) >= best.d)) continue;
            best = { area, side: i, at: t, d: Math.abs(side), flip: side < 0, length };
        }
    }
    if (!best) return null;
    const { area, side, at, flip, length } = best, layout = fenceLayout(area);
    const hit = layout.gates.find(g => g.side === side && Math.abs(at - (area.gates.find(x => x.id === g.id)?.at ?? -99)) <= g.width / 2);
    if (hit) return { area, hit };
    const width = GATE_TYPES[gateKind].width, place = Math.max(width / 2 + 0.1, Math.min(length - width / 2 - 0.1, Math.round(at * 20) / 20));
    for (const tryFlip of gateKind === 'SLIDING' ? [false, true] : [flip]) {
        const gate = { id: nextId('gate'), kind: gateKind, side, at: Math.round(place * 1000) / 1000, flip: tryFlip };
        const test = fenceLayout({ ...area, gates: [...(area.gates || []), gate] });
        if (!test.rejected.includes(gate.id)) return { area, gate, placed: test.gates.find(g => g.id === gate.id) };
    }
    return { area, error: `${GATE_TYPES[gateKind].name} nie mieści się w tym miejscu płotu` };
}

function previewGate(clientX, clientY) {
    const found = gateUnderCursor(clientX, clientY);
    if (!found) { showFloatingBadge(clientX, clientY, 'Wskaż płot'); return; }
    if (found.hit) { showFloatingBadge(clientX, clientY, `Kliknij, żeby usunąć: ${GATE_TYPES[found.hit.kind].name.toLowerCase()}`); return; }
    if (found.error) { showFloatingBadge(clientX, clientY, found.error); return; }
    const { placed } = found, group = new THREE.Group(), zone = placed.zone;
    group.position.y = groundLevel(projectData);
    group.add(pavingLines([[placed.a, placed.b], ...zone.map((p, i) => [p, zone[(i + 1) % zone.length]])], 0x4dabf7));
    previewGroup.add(group);
    showFloatingBadge(clientX, clientY, `${GATE_TYPES[gateKind].name} ${meters(placed.width)}`);
}

function commitGate(clientX, clientY) {
    const found = gateUnderCursor(clientX, clientY);
    if (!found) { setTelemetry('Wskaż płot, w który ma wejść brama.', true); return; }
    if (found.error) { setTelemetry(`${found.error}.`, true); return; }
    const { area } = found, id = found.hit?.id;
    executeWithUndo(id ? 'Usuń bramę' : `Dodaj: ${GATE_TYPES[gateKind].name.toLowerCase()}`, () => {
        const target = pavingAreas().find(a => a.id === area.id);
        target.gates = id ? (target.gates || []).filter(g => g.id !== id) : [...(target.gates || []), found.gate];
        const supply = !id && found.gate.kind !== 'WICKET' && gateSupply(found.placed);
        if (supply) (projectData.floors[Math.max(0, currentPlinth().index)].mepPoints ||= []).push(supply);
    });
    setTelemetry(`${id ? 'Usunięto bramę' : `Wstawiono: ${GATE_TYPES[gateKind].name.toLowerCase()}`} | ${fenceSummary(pavingAreas().find(a => a.id === area.id))}`);
}

/** Płot po granicach działki, zamknięty. */
function fencePlot() {
    const plot = selectedPaving();
    if (!plot || plot.kind !== 'PLOT') return;
    const { finish, ...rest } = newPaving.FENCE;
    addPaving({ id: nextId('pav'), kind: 'FENCE', ...rest, finish: { ...finish }, closed: true, points: plot.points.map(({ x, z }) => ({ x, z })) });
    setTelemetry(`Ogrodzono działkę | ${fenceSummary(selectedPaving())} | Bramę wstawisz przyciskiem na pasku.`);
}

document.getElementById('sel-fence-type').addEventListener('change', e => changePaving('Rodzaj ogrodzenia', { type: e.target.value, height: FENCE_TYPES[e.target.value].height }));
document.getElementById('inp-fence-height').addEventListener('change', e => {
    const height = Math.min(2.5, Math.max(0.5, parseFloat(e.target.value.replace(',', '.')) || 0));
    if (height) changePaving('Wysokość ogrodzenia', { height });
});
document.querySelectorAll('[data-gate-kind]').forEach(b => b.addEventListener('click', () => { gateKind = b.dataset.gateKind; startPavingTool('GATE'); }));
document.getElementById('btn-plot-fence').addEventListener('click', fencePlot);

// ---- Działka ----
// Dom stoi w początku układu, więc przesunięcie domu na działce to przesunięcie granic i linii zabudowy w drugą stronę.

const PLOT_COLORS = { side: 0xc2255c, road: 0x868e96, LIMIT: 0xe8590c, distance: 0x495057, bad: 0xe03131 };
let plotMarks = null;             // odległości i litery narożników, tylko na planie
let showPlotDistances = true;     // ustawienie widoku, nie zapisuje się
let plotReport = null;            // odległości dla bieżącego stanu, liczone po każdym przerysowaniu nawierzchni

/** Granica i linie zabudowy, także w trakcie przeciągania. */
function shownPlotAreas() {
    const areas = pavingAreas().filter(isPlotArea), shown = pavingOverride && isPlotArea(pavingOverride) ? pavingOverride : null;
    if (!shown) return areas;
    const before = areas.find(a => a.id === shown.id)?.points[0], isMoving = movingObject?.type === 'PAVING' && shown.kind === 'PLOT' && before;
    const shift = isMoving ? { dx: shown.points[0].x - before.x, dz: shown.points[0].z - before.z } : null;
    return areas.map(a => a.id === shown.id ? shown : shift ? { ...a, points: movePoints(a.points, shift) } : a);
}

const currentPlot = () => shownPlotAreas().find(a => a.kind === 'PLOT') || null;
const cornerName = i => i < 26 ? String.fromCharCode(65 + i) : String(i + 1);
const sideName = (i, count) => `${cornerName(i)}–${cornerName((i + 1) % count)}`;

/** Wszystko, co musi stać w odpowiedniej odległości od granicy, w postaci dla plotDistances. */
function plotElements() {
    const loop = points => points.map((p, i) => [p, points[(i + 1) % points.length]]), roofs = projectData.roofs || [];
    const towards = (roof, side, along) => { const [p, q] = [0, 1].map(d => pointOnRoof(roof, side, along, d)); return [p.x - q.x, p.z - q.z]; };
    const storeys = projectData.floors.flatMap((floor, i) => {
        if (isInGround(i)) return [];
        const { edges, rects } = floor.walls.length ? storeyOutline(floor) : { edges: [], rects: [] }, name = floor.name.toLowerCase();
        const openings = floor.walls.flatMap(wall => (wall.openings || []).flatMap(op => {
            const place = outsideOfOpening(wall, op, rects);
            if (!place) return [];
            const { p, dir } = place, half = op.width / 2, at = s => [p[0] - dir[1] * s, p[1] + dir[0] * s];
            return [{ kind: 'OPENING', name: `${{ DOOR: 'drzwi', GARAGE_DOOR: 'brama' }[op.type] || 'okno'} (${name})`, normal: dir, lines: [[at(-half), at(half)]] }];
        }));
        return [
            ...edges.map(e => ({ kind: 'WALL', name: `ściana (${name})`, normal: [e.nx, e.nz], lines: [[[e.x0, e.z0], [e.x1, e.z1]]] })), ...openings,
            ...allBalconies(floor).map(b => ({ kind: 'OTHER', name: 'balkon', lines: loop(rectLine(b)) })),
            ...floorCanopies(floor).map(c => ({ kind: 'OTHER', name: 'daszek', lines: loop(c.corners) }))
        ];
    });
    const eaves = visibleRoofPieces(expandRoofs(roofs)).map(piece => ({ kind: 'EAVE', name: 'okap', lines: loop(piece.polygon.map(p => [p.x, p.z])) }));
    const roofWindows = roofs.flatMap(roof => [
        ...(roof.windows || []).map(w => ({ kind: 'ROOF_WINDOW', name: 'okno dachowe', normal: towards(roof, w.side, w.along), lines: loop(rectLine(roofWindowRect(roof, w))) })),
        ...(roof.dormers || []).filter(d => dormerRoof(roof, d)).flatMap(d => {
            const front = dormerFront(roof, d)?.wall, op = front?.openings[0];
            if (!op) return [];
            const ends = [-1, 1].map(s => pointOnRoof(roof, d.side, d.along + s * op.width / 2, d.setback));
            return [{ kind: 'OPENING', name: 'okno lukarny', normal: towards(roof, d.side, d.along), lines: [ends.map(p => [p.x, p.z])] }];
        })
    ]);
    const raised = getPavingLayout().filter(l => l.parts).map(l => ({ kind: 'OTHER', name: pavingName(l.area).toLowerCase(), lines: l.pieces.flatMap(loop) }));
    const covers = coverAreas().map(area => ({ kind: 'OTHER', name: 'zadaszenie', lines: loop(rectLine(coverRect(area))) }));
    return [...storeys, ...eaves, ...roofWindows, ...raised, ...covers];
}

/** { plot, sides, limits: [{ area, check }] }; bez granicy albo z błędną granicą plot to null. */
function getPlotReport() {
    if (plotReport) return plotReport;
    const areas = shownPlotAreas(), plot = areas.find(a => a.kind === 'PLOT' && !plotShape(a).error) || null;
    if (!plot) return plotReport = { plot: null, sides: [], limits: [] };
    const ground = projectData.floors[Math.max(0, currentPlinth().index)], outline = ground.walls.length ? storeyOutline(ground) : { rects: [], edges: [] };
    const walls = outline.edges.map(e => [[e.x0, e.z0], [e.x1, e.z1]]);
    return plotReport = { plot, sides: plotDistances(plot, plotElements()), limits: areas.filter(a => a.kind === 'LIMIT').map(area => ({ area, check: limitCheck(plot, area, outline.rects, walls) })) };
}

/** Przekroczenia słowami, od największego. */
function plotProblems() {
    const { sides, limits } = getPlotReport();
    const tooClose = sides.flatMap(s => s.items.filter(i => !i.isOk).map(i => ({ lack: i.isOutside ? Infinity : i.need - i.d, text: i.isOutside ? `Bok ${sideName(s.index, sides.length)}: ${i.name} wychodzi poza działkę` : `Bok ${sideName(s.index, sides.length)}: ${i.name} ${meters(i.d)}, wymagane ${meters(i.need)}` })));
    return [
        ...tooClose.sort((a, b) => b.lack - a.lack).map(p => p.text),
        ...limits.filter(l => l.check && !l.check.isOk).map(l => `Dom wychodzi ${formatArea(l.check.over)} za linię zabudowy`)
    ];
}

function plotSummary() {
    const { plot, sides } = getPlotReport(), problems = plotProblems();
    if (!plot) return 'Nie ma poprawnych granic działki, więc odległości się nie liczą';
    return problems.length ? problems.slice(0, 2).join(' | ') : sides.some(s => s.items.length) ? 'Wymagane odległości od granic są zachowane' : 'Narysowano granice';
}

/** Pas o szerokości w wzdłuż odcinka, przedłużony na końcach; dashes to długość kreski i przerwy. */
function plotStrip([a, b], w, dashes = null) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], h = w / 2;
    const at = (t, s) => [a[0] + u[0] * t - u[1] * s, a[1] + u[1] * t + u[0] * s], quad = (s, e) => [at(s, -h), at(e, -h), at(e, h), at(s, h)];
    if (!dashes) return [quad(-h, length + h)];
    const out = [];
    for (let t = 0; t < length; t += dashes[0] + dashes[1]) out.push(quad(t, Math.min(length, t + dashes[0])));
    return out;
}

const plotMaterials = new Map();
function plotMaterial(color) {
    if (!plotMaterials.has(color)) {
        const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
        material.userData.shared = true;
        plotMaterials.set(color, material);
    }
    return plotMaterials.get(color);
}

/** Granice i linia zabudowy na terenie, a na planie także odległości. Wywoływane razem z nawierzchniami. */
function buildPlot() {
    plotReport = null;
    if (plotMarks?.parent) { retireChildren(plotMarks); plotMarks.removeFromParent(); }
    plotMarks = new THREE.Group();
    buildingGroup.add(plotMarks);
    if (isPlainScene) return;
    const flat = (quads, material, y) => {
        const mesh = groupedMesh(quads.map(q => ({ points: q.map(([x, z]) => ({ x, y, z })), uv: q, material })));
        return mesh;
    };
    for (const area of shownPlotAreas()) {
        const points = area.points.map(p => [p.x, p.z]), isPlot = area.kind === 'PLOT', { error } = plotShape(area);
        const sides = points.map((p, i) => [p, points[(i + 1) % points.length]]).slice(0, isPlot ? undefined : -1), group = new THREE.Group();
        sides.forEach((side, i) => group.add(flat(plotStrip(side, isPlot ? 0.1 : 0.12, isPlot ? null : [1, 0.5]), plotMaterial(isPlot ? area.points[i].road ? PLOT_COLORS.road : PLOT_COLORS.side : PLOT_COLORS.LIMIT), 0.05)));
        // Linia jest cienka, więc klika się szerszy, niewidoczny pas
        group.add(flat(sides.flatMap(side => plotStrip(side, 0.5)), plotPickMaterial, 0.05));
        group.userData = { kind: 'PLOT', area };
        pavingGroup.add(group);
        selectableObjects.push(group);
        if (isWalkthroughFPP || selectedPaving()?.id !== area.id) continue;
        pavingGroup.add(pavingLines(sides, error ? 0xfa5252 : 0x4dabf7, true));
        if (activeTool === 'SELECT') addPavingHandles(area);
    }
    if (isWalkthroughFPP) return;
    const { plot, sides, limits } = getPlotReport();
    if (!plot) return;
    const add = ({ p, q, d }, color) => { if (d > 0.02) plotMarks.add(createDimension({ a: { x: p[0], z: p[1] }, b: { x: q[0], z: q[1] }, offset: 0, color })); };
    for (const link of plotLinks(sides)) add(link, link.isOk ? PLOT_COLORS.distance : PLOT_COLORS.bad);
    limits.forEach(({ check }) => check && add(check, check.isOk ? PLOT_COLORS.LIMIT : PLOT_COLORS.bad));
    sides.forEach((side, i) => {
        const before = sides[(i || sides.length) - 1].out, label = roomLabelMaterial([cornerName(i)], false), sprite = new THREE.Sprite(label.material);
        sprite.scale.set(label.width * 0.018, label.height * 0.018, 1);
        sprite.position.set(side.a[0] + (side.out[0] + before[0]) * 0.7, 19.9, side.a[1] + (side.out[1] + before[1]) * 0.7);
        sprite.renderOrder = 8;
        plotMarks.add(sprite);
    });
}
const plotPickMaterial = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
plotPickMaterial.userData.shared = true;

/** Odległości do pokazania: ściana od każdego boku, jeśli mierzy się ją prostopadle, i wszystko, co stoi za blisko. */
const plotLinks = sides => sides.flatMap(s => s.items.filter(i => {
    const slant = Math.abs((i.q[0] - i.p[0]) * (s.b[0] - s.a[0]) + (i.q[1] - i.p[1]) * (s.b[1] - s.a[1]));
    return !i.isOk || (i.kind === 'WALL' && slant < 0.03 * i.d * s.length);
}));

/** Bok od punktu index do następnego leży przy drodze albo nie. */
function toggleRoad(index) {
    const isRoad = !selectedPaving().points[index].road;
    if (setRoad(index, isRoad)) setTelemetry(`${isRoad ? 'Bok przy drodze: wymagane odległości go nie dotyczą' : 'Bok przy sąsiedniej działce'} | ${plotSummary()}`);
}

function setRoad(index, isRoad) {
    return changePlot(isRoad ? 'Bok przy drodze' : 'Bok przy działce', plot => ({ points: plot.points.map(({ road, ...p }, i) => (i === index ? isRoad : road) ? { ...p, road: true } : p) }));
}

/** Zmiana granicy z możliwością cofnięcia; false, gdy wyszłaby z niej błędna działka. */
function changePlot(description, change) {
    const plot = currentPlot(), next = change(plot), { error } = plotShape({ ...plot, ...next });
    if (error) { setTelemetry(`${error}.`, true); return false; }
    executeWithUndo(description, () => Object.assign(pavingAreas().find(a => a.id === plot.id), next));
    updateActiveToolSummary();
    return true;
}

/** Przesuwa i obraca dom względem granic. Północ obraca się razem z działką. */
function moveHouseOnPlot(dx, dz, deg) {
    const { rects } = storeyOutline(projectData.floors[Math.max(0, currentPlinth().index)]), xs = rects.flatMap(r => [r.x0, r.x1]), zs = rects.flatMap(r => [r.z0, r.z1]);
    const c = xs.length ? [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2] : [0, 0];
    executeWithUndo('Przesuń dom na działce', () => {
        // Najpierw przesunięcie wzdłuż obecnych osi rzutu, potem obrót wokół środka domu
        pavingAreas().filter(isPlotArea).forEach(a => { a.points = movePoints(movePoints(a.points, { dx: -dx, dz: -dz }), { deg: -deg, c }); });
        const map = projectData.outdoor?.map;
        if (map) {
            const [p] = movePoints(movePoints([{ x: map.x || 0, z: map.z || 0 }], { dx: -dx, dz: -dz }), { deg: -deg, c });
            Object.assign(map, { x: p.x, z: p.z, turn: ((map.turn || 0) - deg + 540) % 360 - 180 });
        }
        if (deg && projectData.north !== undefined) projectData.north = Math.round(((projectData.north - deg + 540) % 360 - 180) * 10) / 10;
    });
    updateActiveToolSummary();
}

const PLOT_COLUMNS = [['Ściana', ['WALL']], ['Okno, drzwi', ['OPENING', 'ROOF_WINDOW']], ['Okap', ['EAVE']], ['Taras, schody, balkon', ['OTHER']]];

function renderPlotDialog() {
    const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className }), byId = id => document.getElementById(id);
    const { plot, sides, limits } = getPlotReport(), hasNorth = projectData.north !== undefined, comma = v => v.toFixed(2).replace('.', ',');
    byId('box-plot-empty').style.display = plot ? 'none' : '';
    byId('box-plot').style.display = plot ? '' : 'none';
    if (!plot) return;
    const numberInput = (value, label, attributes, onChange) => {
        const input = Object.assign(el('input', '', 'dark-input'), { type: 'number', value, ...attributes });
        input.setAttribute('aria-label', label);
        input.dataset.focus = label;
        input.addEventListener('change', () => { if (Number.isFinite(input.valueAsNumber)) onChange(input.valueAsNumber); renderPlotDialog(); });
        return input;
    };
    const focused = document.activeElement?.dataset?.focus, table = el('table'), head = el('tr'), body = el('tbody');
    ['Bok', 'Długość (m)', 'Azymut (°)', 'Przy drodze', ...PLOT_COLUMNS.map(([name]) => name)].forEach(name => head.append(el('th', name)));
    for (const side of sides) {
        const row = el('tr'), cell = content => { const td = el('td'); td.append(content); row.append(td); return td; }, name = sideName(side.index, sides.length);
        cell(name);
        cell(numberInput(side.length.toFixed(2), `Długość boku ${name}`, { min: 0.5, max: 500, step: 0.01 }, v => {
            if (v >= 0.5 && v <= 500) changePlot('Długość boku działki', p => ({ points: resizeSide(p.points, side.index, v) }));
        }));
        const azimuth = hasNorth ? (planAngle(side.a, side.b) - projectData.north + 720) % 360 : null;
        cell(numberInput(azimuth === null ? '' : azimuth.toFixed(1), `Azymut boku ${name}`, { min: 0, max: 360, step: 0.1, placeholder: '–' }, v => {
            executeWithUndo('Północ z azymutu boku', () => { projectData.north = Math.round(northFor(side.a, side.b, v) * 10) / 10; });
        }));
        const road = Object.assign(el('input'), { type: 'checkbox', checked: side.isRoad });
        road.setAttribute('aria-label', `Bok ${name} przy drodze`);
        road.dataset.focus = `droga ${name}`;
        road.addEventListener('change', () => { setRoad(side.index, road.checked); renderPlotDialog(); });
        cell(road);
        for (const [, kinds] of PLOT_COLUMNS) {
            const item = side.items.find(i => kinds.includes(i.kind)); // pozycje są od najmniejszego zapasu
            const td = cell(!item ? '–' : item.isOutside ? 'poza działką' : side.isRoad ? comma(item.d) : `${comma(item.d)} / ${comma(item.need).replace(/,?0+$/, '')}`);
            if (item) td.title = item.name;
            if (item && !item.isOk) td.className = 'bad';
        }
        body.append(row);
    }
    const thead = el('thead');
    thead.append(head);
    table.append(thead, body);
    byId('tbl-plot').replaceChildren(table);

    const problems = plotProblems(), lines = limits.map(({ check }) => !check ? 'Linia zabudowy nie łączy dwóch boków działki, więc nie da się jej sprawdzić.' : check.isOk ? `Dom stoi ${meters(check.d)} za linią zabudowy, licząc od drogi.` : null).filter(Boolean);
    byId('box-plot-problems').replaceChildren(...(problems.length ? problems.map(p => el('p', p, 'bad')) : [el('p', 'Wymagane odległości są zachowane.')]), ...lines.map(l => el('p', l)));

    const balance = getBuildingStats().house.plot, dl = el('dl'), limitOf = key => plot.limits?.[key];
    const rows = [['Działka', balance.area, null, true], ['Zabudowa', balance.built, balance.builtShare, balance.builtOk], ['Teren utwardzony', balance.hard, balance.hardShare, true], ['Teren zielony', balance.green, balance.greenShare, balance.greenOk]];
    dl.append(...rows.map(([label, area, share, isOk]) => { const row = el('div'); row.append(el('dt', label), el('dd', `${formatArea(area)}${share === null ? '' : ` (${share.toFixed(1).replace('.', ',')}%)`}`, isOk ? '' : 'bad')); return row; }));
    byId('box-plot-balance').replaceChildren(dl);
    for (const [id, key] of [['inp-plot-built', 'built'], ['inp-plot-green', 'green']]) byId(id).value = limitOf(key) ?? '';
    if (focused) [...byId('cad-plot-dialog').querySelectorAll('[data-focus]')].find(e => e.dataset.focus === focused)?.focus();
}

function openPlotDialog() {
    closeAllDropdownMenus();
    ['x', 'z', 'deg'].forEach(k => { document.getElementById(`inp-house-${k}`).value = '0'; });
    renderPlotDialog();
    document.getElementById('cad-plot-dialog').classList.add('show');
}

/** Granice z długościami boków, linia zabudowy i odległości na wydruku rzutu. */
function printedPlot() {
    const { plot, sides, limits } = getPlotReport(), color = '#a61e4d', dimension = ({ p, q, isOk = true }) => ({ type: 'dimension', a: p, b: q, offset: 0, color: isOk ? '#495057' : '#c92a2a' });
    if (!plot) return [];
    const isLeft = ({ a, b, out }) => (b[0] - a[0]) * out[1] - (b[1] - a[1]) * out[0] > 0; // po tej stronie odsunięcie wymiaru jest dodatnie
    return [
        { type: 'lines', lines: [sides.map(s => s.a)], closed: true, width: 0.5, color, dash: [5, 1.2] },
        ...limits.map(l => ({ type: 'lines', lines: [l.area.points.map(p => [p.x, p.z])], width: 0.6, color: '#d9480f', dash: [2.5, 1.2] })),
        ...sides.map(s => ({ type: 'dimension', a: s.a, b: s.b, offsetMm: isLeft(s) ? 4 : -4, color })),
        ...[...plotLinks(sides), ...limits.map(l => l.check).filter(Boolean)].filter(l => l.d > 0.02).map(dimension)
    ];
}

/** Strzałka pochylni w dół spadku. */
function rampArrow({ points, width }) {
    const [a, b] = points.map(p => [p.x, p.z]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], k = Math.min(0.25, width / 4);
    const tip = [b[0] - d[0] * 0.15, b[1] - d[1] * 0.15], wing = s => [tip[0] - d[0] * k - d[1] * s * k, tip[1] - d[1] * k + d[0] * s * k];
    return [[[a[0] + d[0] * 0.15, a[1] + d[1] * 0.15], tip], [wing(1), tip], [wing(-1), tip]];
}

/** Tarasy, pochylnie i zadaszenia, które na wydruku rzutu są zawsze. */
function printedTerraces() {
    const ground = groundLevel(projectData), layout = getPavingLayout(), ink = '#5c636e';
    const raised = layout.filter(l => l.parts && l.pieces.length).flatMap(item => {
        const { area, parts } = item, isRamp = area.kind === 'RAMP', lines = raisedEdges(item).map(e => e.map(([x, z]) => [x, z]));
        const outer = parts[0].pieces.reduce((best, p) => !best || piecesArea([p]) > piecesArea([best]) ? p : best, null), place = outer && labelPlace(outer, 0.9);
        const rails = railRuns(item, layout, houseOnGround(), ground).map(r => [r.a, r.b]);
        const rows = isRamp ? [describeRaised(area, areaGround(area)).text] : [`${pavingName(area)} ${formatLevel(area.level)}`, formatArea(piecesArea(parts[0].pieces))];
        return [
            { type: 'area', polygons: item.pieces, fill: '#f4f2ee', color: '#f4f2ee', width: 0.05 }, { type: 'lines', lines, width: 0.18, color: ink },
            ...(rails.length ? [{ type: 'lines', lines: rails, width: 0.3, color: ink }] : []), ...(isRamp ? [{ type: 'lines', lines: rampArrow(area), width: 0.13, color: ink }] : []),
            ...(place ? [{ type: 'text', x: place.x + (isRamp ? 0.5 : 0), y: place.z + (isRamp ? 0.5 : 0), rows, size: 2.1, color: ink, maxWidth: place.width * 0.94 }] : [])
        ];
    });
    const covers = coverAreas().flatMap(area => {
        const r = coverRect(area), posts = coverPosts(r, houseOnGround()).map(([x, z]) => rectLine({ x0: x - 0.06, z0: z - 0.06, x1: x + 0.06, z1: z + 0.06 }));
        return [{ type: 'lines', lines: [rectLine(r)], closed: true, width: 0.18, color: ink, dash: [1.5, 1] }, { type: 'area', polygons: posts, fill: ink, color: ink, width: 0.05 }];
    });
    // Ogrodzenie: odcinki, słupki, łuki skrzydeł i miejsce, w które odjeżdża brama przesuwna
    const fences = pavingAreas().filter(isFence).flatMap(area => {
        const { lines, posts, swings, zones } = fenceSymbol(area);
        return [
            { type: 'lines', lines, width: 0.25, color: ink }, { type: 'area', polygons: posts, fill: ink, color: ink, width: 0.05 },
            ...(swings.length ? [{ type: 'lines', lines: swings, width: 0.1, color: ink }] : []),
            ...(zones.length ? [{ type: 'lines', lines: zones, closed: true, width: 0.1, color: ink, dash: [1, 0.8] }] : [])
        ];
    });
    return [...raised, ...covers, ...fences];
}

/** Płaskie nawierzchnie, drukowane po włączeniu: jasne pola z obrysem i opisem. */
function printedPaving() {
    return getPavingLayout().filter(l => l.pieces.length && !l.parts).flatMap(({ area, pieces, outline, size }) => {
        const finish = pavingFinish(area), fill = isGreen(finish) ? '#e3edd6' : '#eeece7', outer = pieces.reduce((best, p) => piecesArea([p]) > piecesArea([best]) ? p : best);
        const place = area.kind === 'STRIP' ? null : labelPlace(outer, 0.6), items = [{ type: 'area', polygons: pieces, fill, color: fill, width: 0.05 }, { type: 'lines', lines: outline, width: 0.13, color: '#5c636e' }];
        if (place) items.push({ type: 'text', x: place.x, y: place.z, rows: [MATERIALS[finish.id].name, formatArea(size)], size: 2.1, color: '#5c636e', maxWidth: place.width * 0.94 });
        return items;
    });
}

// ============================================================================
// 5. SCENE REBUILDER (Walls, Openings, Roof, Furniture, MEP & Wiring)
// ============================================================================
let showAllFloorsInCad = false;
let raisedBlueprintMesh = null; // podkład aktywnego piętra, jeśli nie jest ono najniższe
let groundBlueprintMesh = null; // podkład najniższego piętra

let roofSolidGroup = null; // bryła dachu: widok 3D, elewacja i spacer
let planOnlyLines = [];    // strzałki schodów: tylko widok z góry
let noteSprites = [];      // notatki: tylko widok z góry
let roomLabels = [];       // nazwy i powierzchnie pokoi: tylko widok z góry
let showRoomLabels = true;
let dimensionGroup = null; // linie wymiarowe: plan i przekrój
let sectionGroup = null;   // wypełnienia i opisy oglądanego przekroju
let sectionMarks = null;   // linie cięcia: tylko widok z góry
let sectionOutline = [];   // krawędzie przeciętych brył { u, y }, do których przyciąga miarka
let viewedSectionId = null;
let builtSectionId = null; // przekrój, dla którego powstała scena
let showDimensions = true;
let mepSolids = [];        // bryły instalacji: wszędzie poza widokiem z góry
let mepPlanItems = [];     // { group, layer }: symbole instalacji, tylko widok z góry
let mepWires = [];         // połączenia włączników z lampami
const mepLayersOn = new Set(Object.keys(MEP_LAYERS)); // warstwy instalacji widoczne na planie
let checkMarks = []; // { floorIdx, x, z } znaczniki problemów z kontroli projektu, widok, niezapisywane
let highlightedRoom = null; // { floorId, outline } po wybraniu w statystykach, do następnego kliknięcia
let roofPlanGroup = null;  // linie dachu: widok z góry, żeby nie zasłaniać rzutu

let shadowsForPlan = null;

function updateViewDependentVisibility() {
    applyEnvironment();
    const isPlan = is2DOrthoMode && !isWallElevation2DMode && !isWalkthroughFPP;
    if (raisedBlueprintMesh) raisedBlueprintMesh.visible = isPlan;
    if (siteMapMesh) siteMapMesh.visible = isPlan && projectData.activeFloorIndex === Math.max(0, currentPlinth().index);
    if (terrainMarks) terrainMarks.visible = isPlan && projectData.activeFloorIndex === Math.max(0, currentPlinth().index);
    if (isPlan !== shadowsForPlan) { // na planie dach nie rzuca cienia
        shadowsForPlan = isPlan;
        invalidateShadows();
    }
    // Raycaster pomija obiekty po warstwach, a nie po .visible
    const show = (group, isOn) => group?.traverse(o => { if (isOn) o.layers.set(0); else o.layers.disableAll(); });
    show(roofSolidGroup, !isPlan);
    show(roofPlanGroup, isPlan);
    show(dimensionGroup, (isPlan || isSectionView()) && showDimensions);
    show(sectionMarks, isPlan);
    // Z boku siatka byłaby kreską przez opisy, a trawa zasłaniałaby piwnicę, gdy się ją projektuje
    const isSpatial = isWalkthroughFPP || !(is2DOrthoMode || isWallElevation2DMode);
    const hasGrass = isSpatial && (isWalkthroughFPP ? projectData.showGrass !== false : isGrassOn()) && (isWalkthroughFPP || showAllFloorsInCad || getActiveFloor().elevationY > groundLevel(projectData) - 0.05);
    show(grass, hasGrass);
    show(sky, isWalkthroughFPP || hasGrass);
    show(pavingGroup, isPavingShown());
    show(terraceGroup, isPavingShown() || (isOutdoorOn() && isSectionView()));
    (isPlan ? coverSolids : coverPlans).forEach(g => show(g, false));
    // Podkład leży na poziomie podłogi i rozjaśniałby teren: w 3D znika, a na planie nawierzchnie są nad nim
    if (pavingGroup) terraceGroup.position.y = pavingGroup.position.y = isPlan ? Math.max(groundLevel(projectData), getActiveFloor().elevationY) : groundLevel(projectData);
    if (groundBlueprintMesh) groundBlueprintMesh.visible = isPlan || !(hasGrass || (isPavingShown() && pavingAreas().some(a => !isPlotArea(a))));
    show(plotMarks, isPlan && isPavingShown() && showPlotDistances);
    show(gridHelper, !isSectionView() && !hasGrass);
    mepSolids.forEach(g => show(g, !isPlan));
    mepPlanItems.forEach(({ group, layer }) => show(group, isPlan && mepLayersOn.has(layer)));
    mepWires.forEach(l => show(l, !isSectionView() && (!isPlan || mepLayersOn.has('POWER'))));
    planOnlyLines.forEach(l => { l.visible = isPlan; });
    roomLabels.forEach(l => { l.visible = isPlan && showRoomLabels; });
    noteSprites.forEach(l => { l.visible = isPlan; });
}

// Podkład ma kilkanaście MB, więc nie wczytuje się ponownie przy każdej przebudowie
const blueprintTextures = new Map(); // dataUrl -> tekstura

function blueprintTexture(dataUrl) {
    let texture = blueprintTextures.get(dataUrl);
    if (!texture) {
        const used = new Set([...projectData.floors.map(f => f.blueprint?.dataUrl), projectData.outdoor?.map?.dataUrl]);
        for (const [url, old] of blueprintTextures) if (!used.has(url)) { old.dispose(); blueprintTextures.delete(url); }
        texture = new THREE.TextureLoader().load(dataUrl, wakeRenderer);
        blueprintTextures.set(dataUrl, texture);
    }
    return texture;
}

const isFloorShown = fIdx => isWalkthroughFPP || showAllFloorsInCad || isSectionView() || fIdx <= projectData.activeFloorIndex;

function rebuildEntireScene() {
    if (viewedSectionId && !viewedSection()) { // przekrój usunięty, cofnięty albo z poprzedniego projektu
        viewedSectionId = builtSectionId = null;
        if (isWallElevation2DMode && !elevationWall) {
            isWallElevation2DMode = false;
            is2DOrthoMode = true;
            updateCameraTransform();
        }
    }
    builtSectionId = isSectionView() ? viewedSectionId : null;
    retireChildren(buildingGroup);
    sceneGeneration++;
    bandCache.clear();
    planeCache.clear();
    isRebuilding = true;
    invalidateShadows();
    wallPickMeshes = [];
    selectableObjects = [];
    walkthroughInteractables = [];
    animatedDoors = [];
    openPassages.clear();
    walkSolids = null;
    switchLightMap.clear();
    lampRefs.clear();
    switchTilts = [];
    mepSolids = [];
    mepPlanItems = [];
    mepWires = [];
    raisedBlueprintMesh = groundBlueprintMesh = null;
    roofSolidGroup = null;
    roofPlanGroup = null;
    planOnlyLines = [];
    roomLabels = [];
    noteSprites = [];
    measureGeometryCache = null;
    currentKnees = collectKneeWindows();
    currentRoofFaces = roofFaces(expandRoofs(roofsWithoutMoving()));
    syncFloorUI();
    renderSavedViews();
    renderVariants();
    // Pasek opcji pokazuje stan z projektu także po cofnięciu
    const roof = selectedRoof(), stair = selectedStair();
    if (roof) loadRoofOptions(roof); else syncRoofUI();
    if (stair) loadStairOptions(stair); else syncStairUI();
    syncRoofItemUI();
    syncBalconyUI();
    syncDimensionUI();
    syncSectionUI();
    syncSunUI();
    syncOpeningOptions();
    syncOutdoorUI();
    placeGround();
    buildPaving();
    syncPavingUI();
    buildSiteMap();
    buildTerrainMarks();

    const activeIdx = projectData.activeFloorIndex;

    projectData.floors.forEach((floor, fIdx) => {
        // Hide upper floor in CAD Design mode when editing Ground Floor (0) unless showAllFloorsInCad is enabled, and show all in Walkthrough FPP
        if (!isFloorShown(fIdx)) return;

        const floorGroup = new THREE.Group();
        floorGroup.position.y = floor.elevationY;
        floorGroup.userData.storey = fIdx;
        buildingGroup.add(floorGroup);

        // 1. Blueprint Reference Quad
        if (fIdx === activeIdx && floor.blueprint && floor.blueprint.dataUrl && !isWalkthroughFPP) {
            const tex = blueprintTexture(floor.blueprint.dataUrl);
            const wMeters = (floor.blueprint.widthPx || 1000) * floor.blueprint.metersPerPixel;
            const hMeters = (floor.blueprint.heightPx || 800) * floor.blueprint.metersPerPixel;
            const bpMesh = new THREE.Mesh(
                new THREE.PlaneGeometry(wMeters, hMeters),
                new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
            );
            bpMesh.rotation.x = -Math.PI / 2;
            bpMesh.position.x = floor.blueprint.offsetX || 0;
            bpMesh.position.y = 0.005;
            bpMesh.position.z = floor.blueprint.offsetZ || 0;
            floorGroup.add(bpMesh);
            // Arkusz zawieszony nad niższym piętrem zasłaniałby je w widoku 3D
            if (fIdx > 0) raisedBlueprintMesh = bpMesh;
            else groundBlueprintMesh = bpMesh;
            updateViewDependentVisibility();
        }

        // 2. Solve Miter Joins
        const miters = solveWallMiters(floor.walls);

        // 3. Build Walls + Window/Door Frames
        for (const wall of floor.walls) {
            if (activeTool === 'MOVE_OBJECT' && movingObject?.type === 'WALL' && movingObject.id === wall.id) continue;
            const miter = miters.get(wall.id);
            if (!miter) continue;

            const shape = computeWallShape(wall, miter, floor);
            const paint = wallPaint(fIdx, wall);
            const wallMesh = paintedWall(wall, miter, shape, paint);
            if (!isPlainScene || reliefInPlain) addCladding(floorGroup, wall, miter, shape, paint, beltOf(fIdx, wall), isFloorShown(fIdx + 1) ? side => wallBands(fIdx, wall, side).filter(c => !c.face.rank) : undefined);
            wallMesh.castShadow = true;
            wallMesh.receiveShadow = true;
            wallMesh.userData = { kind: 'WALL', floorIdx: fIdx, wall, miter };
            floorGroup.add(wallMesh);
            if (!isPlainScene && fIdx === activeIdx && isItemSelected('WALL', wall.id)) addHighlight(floorGroup, wallMesh.geometry, new THREE.Matrix4(), true);

            if (fIdx === activeIdx) {
                wallPickMeshes.push(wallMesh);
                selectableObjects.push(wallMesh);
            }

            // Build 3D Window & Door Frames
            for (const op of (wall.openings || [])) {
                if (activeTool === 'MOVE_OBJECT' && movingObject?.type === 'OPENING' && movingObject.id === op.id) continue;
                const opShape = shape.openings.get(op.id);
                if (!opShape) continue;
                const opGroup = createOpening3DAssembly(wall, op, miter, opShape);
                if ((!isPlainScene || reliefInPlain) && opShape.length === 4) addFacadeDetails(opGroup, wall, op, [1, -1].find(s => paint.spans[s].find(sp => op.dist <= sp.u1)?.place?.kind === 'FACADE'), fIdx === currentPlinth().index);
                Object.assign(opGroup.userData, { kind: 'OPENING', floorIdx: fIdx, wall, opening: op });
                floorGroup.add(opGroup);
                if (!isPlainScene && fIdx === activeIdx && isItemSelected('OPENING', op.id)) {
                    opGroup.updateMatrix();
                    const box = openingBox(wall, op);
                    addHighlight(floorGroup, box, opGroup.matrix, true, true);
                    box.dispose();
                }
                if (fIdx === activeIdx) selectableObjects.push(opGroup);
            }
        }

        addCanopies(floorGroup, floor, fIdx);

        // 3b. Długość zaznaczonej ściany w pasku opcji
        if (fIdx === activeIdx && selectedItem?.type === 'WALL') {
            const selWall = floor.walls.find(w => w.id === selectedItem.id), wL = document.getElementById('inp-wall-length');
            if (selWall && wL) wL.value = dist2D(selWall.start, selWall.end).toFixed(2);
        }

        // 3c. Build Structural Columns / Pillars
        for (const col of (floor.columns || [])) {
            if (activeTool === 'MOVE_OBJECT' && movingObject?.type === 'COLUMN' && movingObject.id === col.id) continue;
            const colGroup = createColumn3DInstance(col, floor.defaultHeight);
            colGroup.position.set(col.pos.x, 0, col.pos.z);
            colGroup.userData = { kind: 'COLUMN', floorIdx: fIdx, column: col };
            floorGroup.add(colGroup);
            if (fIdx === activeIdx) selectableObjects.push(colGroup);
        }

        // 4. Build Floor Slab from Wall Bounding Footprint
        buildFloorSlabAndStats(floor, floorGroup, fIdx);
        if (fIdx === activeIdx && !isWalkthroughFPP) addRoomLabels(fIdx, floorGroup);
        if (fIdx === activeIdx && !isWalkthroughFPP) addNotes(fIdx, floorGroup);
        if (fIdx === activeIdx && !isWalkthroughFPP) addJournalMarks(fIdx, floorGroup);

        // 5. Build Stairs
        for (const stair of (floor.stairs || [])) {
            const stairGroup = createStair3D(stair, stairHeight(fIdx), null, floor);
            stairGroup.userData = { kind: 'STAIR', floorIdx: fIdx, stair };
            floorGroup.add(stairGroup);
            if (fIdx === activeIdx) selectableObjects.push(stairGroup);
        }
        addVoidRails(fIdx, floorGroup);

        // 5b. Build Balconies
        for (const balcony of allBalconies(floor)) {
            const balconyGroup = createBalcony3D(balcony, floor, slabThickness(projectData.floors, fIdx));
            balconyGroup.userData = { kind: 'BALCONY', floorIdx: fIdx, balcony };
            floorGroup.add(balconyGroup);
            if (fIdx === activeIdx) selectableObjects.push(balconyGroup);
        }

        // 6. Build Kitchen Cabinets, Appliances & Custom GLTF Furniture
        for (const furn of (floor.furnitures || [])) {
            if (activeTool === 'MOVE_OBJECT' && movingObject?.type === 'FURNITURE' && movingObject.id === furn.id) continue;
            const furnGroup = createFurniture3DInstance(furn, floor.elevationY);
            furnGroup.position.set(furn.pos.x, isGardenAsset(furn.assetId) ? gardenBase(furn.pos.x, furn.pos.z) - floor.elevationY : furn.pos.y, furn.pos.z);
            furnGroup.rotation.y = furn.rotY || 0;
            furnGroup.userData = { kind: 'FURNITURE', floorIdx: fIdx, furn };
            floorGroup.add(furnGroup);
            if (selectedItem?.type === 'FURNITURE' && selectedItem.id === furn.id && isGardenAsset(furn.assetId)) {
                const strip = serviceStrip(furn);
                if (strip) { strip.position.copy(furnGroup.position); strip.rotation.y = furnGroup.rotation.y; floorGroup.add(strip); }
            }
            if (fIdx === activeIdx) selectableObjects.push(furnGroup);
        }

        // 7. Instalacje: punkty, podłogówka i połączenia włączników z lampami
        addMepFixtures(floor, fIdx, floorGroup);
    });

    buildRoofs();
    buildChimneys();
    addMepPlan();
    addSectionMarks();
    buildSection();
    addDimensions();
    addSelectionMarks();
    isRebuilding = false;
    switchTilts.forEach(update => update());
    applyTimeOfDay(projectData.timeOfDayHours ?? 14.5);
    updateViewDependentVisibility();
}

/** Własne wykończenie słupa (na zewnątrz albo w środku); null to surowy beton. */
const columnFinish = col => readFinish(col.finish, 'facade') || readFinish(col.finish, 'walls');

/** Lamele, rąbki i płyty na czterech bokach słupa: dwie krzyżujące się „ściany” o wymiarach słupa. */
function addColumnCladding(group, w, d, h, finish) {
    const side = () => [{ u0: 0, u1: Infinity, place: { kind: 'FACADE' }, finish }], paint = { spans: { 1: side(), [-1]: side() }, fields: { 1: [], [-1]: [] } };
    for (const wall of [{ id: 'x', start: { x: -w / 2, z: 0 }, end: { x: w / 2, z: 0 }, thickness: d }, { id: 'z', start: { x: 0, z: -d / 2 }, end: { x: 0, z: d / 2 }, thickness: w }]) {
        Object.assign(wall, { height: h, openings: [] });
        const miter = solveWallMiters([wall]).get(wall.id);
        if (miter) addCladding(group, wall, miter, flatWallShape(wall, miter), paint);
    }
}

function createColumn3DInstance(col, defaultHeight) {
    const group = new THREE.Group();
    const h = col.height || defaultHeight || 2.75;
    const w = col.width || 0.30;
    const d = col.depth || col.width || 0.30;
    const isSelected = selectedItem && selectedItem.type === 'COLUMN' && selectedItem.id === col.id;
    const finish = isPlainScene ? null : columnFinish(col), relief = finish && !col.round && MATERIALS[finish.id].relief;
    const mat = isSelected ? MAT.wallSelected : relief ? underCladding(finish) : finish ? finishMaterial(finish) : MAT.concreteColumn;
    if (relief && !isSelected) addColumnCladding(group, w, d, h, finish);

    let geom;
    if (col.round) {
        geom = new THREE.CylinderGeometry(w * 0.5, w * 0.5, h, 28);
        const uv = geom.attributes.uv; // wzór w metrach, jak na innych bryłach
        for (let i = 0; i < 58; i++) uv.setXY(i, uv.getX(i) * Math.PI * w, uv.getY(i) * h);
    } else {
        geom = metricBox(w, h, d);
    }
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.y = h * 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Architectural edge outlines (visible in both 2D and 3D)
    if (!col.round) {
        const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(geom),
            new THREE.LineBasicMaterial({ color: isSelected ? 0x1971c2 : 0x495057, linewidth: 1.5 })
        );
        edges.position.y = h * 0.5;
        group.add(edges);

        // Top structural 'X' diagonals for standard architectural plan representation
        const hw = w * 0.5, hd = d * 0.5;
        const xPts = [
            new THREE.Vector3(-hw, h + 0.005, -hd),
            new THREE.Vector3(hw, h + 0.005, hd),
            new THREE.Vector3(-hw, h + 0.005, hd),
            new THREE.Vector3(hw, h + 0.005, -hd)
        ];
        const xLines = new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints(xPts),
            new THREE.LineBasicMaterial({ color: isSelected ? 0x1971c2 : 0x343a40 })
        );
        group.add(xLines);
    } else {
        const rad = w * 0.5;
        const xPts = [
            new THREE.Vector3(-rad, h + 0.005, 0),
            new THREE.Vector3(rad, h + 0.005, 0),
            new THREE.Vector3(0, h + 0.005, -rad),
            new THREE.Vector3(0, h + 0.005, rad)
        ];
        const xLines = new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints(xPts),
            new THREE.LineBasicMaterial({ color: isSelected ? 0x1971c2 : 0x343a40 })
        );
        group.add(xLines);
    }

    group.userData = { kind: 'COLUMN', column: col };
    return group;
}

/** Okno albo drzwi o kształcie przyciętym do dachu: rama, szprosy i szyba lub skrzydło. */
function addShapedOpening(group, op, shape, depth) {
    const frame = 0.05, frameMat = frameMaterial(op);
    const local = shape.map(p => ({ u: p.u - op.dist, y: p.y - op.sill }));
    const inner = insetShape(local, frame);
    const toShape = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(p.u, p.y)));
    const addSolid = (outline, thickness, mat) => {
        const geom = new THREE.ExtrudeGeometry(outline, { depth: thickness, bevelEnabled: false });
        geom.translate(0, 0, -thickness / 2);
        const mesh = new THREE.Mesh(reuseGeometry(geom), mat);
        mesh.castShadow = mat !== MAT.windowGlass;
        group.add(mesh);
    };
    const ring = toShape(local);
    ring.holes.push(new THREE.Path(inner.map(p => new THREE.Vector2(p.u, p.y))));
    addSolid(ring, depth, frameMat);
    addSolid(toShape(inner), op.type === 'DOOR' ? 0.042 : 0.016, op.type === 'DOOR' ? finishMaterial(openingFinish(op)) : MAT.windowGlass);

    const panes = op.type === 'DOOR' || op.width < 0.95 ? 1 : Math.max(2, Math.round(op.width / 1.3));
    const half = frame * 0.4;
    // Wysokie przeszklenie: poprzeczka, a nad nią jedna szyba w szczycie
    const apex = Math.max(...inner.map(p => p.y));
    const transom = op.type !== 'DOOR' && apex > 3.2 ? Math.max(2.4, apex * 0.63) : Infinity;
    if (transom < apex) {
        // Boki szyby w szczycie są proste, więc koniec poprzeczki wyznacza przecięcie kształtu z jej wysokością
        const crossings = inner.flatMap((p, i) => {
            const q = inner[(i + 1) % inner.length];
            return (p.y - transom) * (q.y - transom) < 0 ? [p.u + (q.u - p.u) * (transom - p.y) / (q.y - p.y)] : [];
        });
        const u0 = Math.min(...crossings), u1 = Math.max(...crossings);
        addSolid(toShape([{ u: u0, y: transom - half }, { u: u1, y: transom - half }, { u: u1, y: transom + half }, { u: u0, y: transom + half }]), frame, frameMat);
    }
    for (let i = 1; i < panes; i++) {
        const x = -op.width / 2 + op.width * i / panes;
        const tops = [x - half, x + half].map(u => Math.min(transom, shapeTop(inner, u)));
        if (Math.min(...tops) < frame * 2) continue;
        addSolid(toShape([{ u: x - half, y: frame }, { u: x + half, y: frame }, { u: x + half, y: tops[1] }, { u: x - half, y: tops[0] }]), frame, frameMat);
    }
}

function createOpening3DAssembly(wall, op, miter, shape = null) {
    const group = new THREE.Group();
    const cx = wall.start.x + miter.dir.x * op.dist;
    const cz = wall.start.z + miter.dir.z * op.dist;
    group.position.set(cx, op.sill, cz);
    group.rotation.y = Math.atan2(miter.normal.x, miter.normal.z);

    const fThick = 0.05, frameMat = frameMaterial(op);
    const depth = wall.thickness + 0.02;

    const addBox = (w, h, d, x, y, z, mat, parent = group) => {
        const m = new THREE.Mesh(boxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        m.castShadow = mat !== MAT.windowGlass; // inaczej słońce nie wpadałoby do środka
        parent.add(m);
        return m;
    };

    const knee = currentKnees.get(op.id);
    if (knee) {
        addKneeWindow(group, wall, op, knee, knee.top - projectData.floors[knee.floorIdx].elevationY - op.sill);
        return group;
    }

    if (shape) {
        const top = Math.max(...shape.map(p => p.y));
        const isRectangle = shape.length === 4 && shape.filter(p => Math.abs(p.y - top) < 1e-3).length === 2;
        if (!isRectangle && op.type !== 'GARAGE_DOOR') {
            addShapedOpening(group, op, shape, depth);
            // Ścięte drzwi nie mają ruchomego skrzydła, ale nie mogą zamykać pokoju
            if (op.type === 'DOOR' || op.balconyDoor) openPassages.set(op.id, () => [-op.width / 2, op.width / 2]);
            return group;
        }
        if (isRectangle && Math.abs(top - op.sill - op.height) > 1e-3) op = { ...op, height: top - op.sill };
    }

    if (op.type === 'WINDOW' && op.balconyDoor) {
        addBalconyDoor(group, wall, op, miter, depth, addBox);
        return group;
    }
    if (isTerraceDoor(wall, op)) {
        addTerraceDoor(group, wall, op, miter, depth, addBox);
        return group;
    }

    // Frame jambs
    addBox(fThick, op.height, depth, -op.width * 0.5 + fThick * 0.5, op.height * 0.5, 0, frameMat);
    addBox(fThick, op.height, depth, op.width * 0.5 - fThick * 0.5, op.height * 0.5, 0, frameMat);
    addBox(op.width, fThick, depth, 0, op.height - fThick * 0.5, 0, frameMat);

    if (op.type === 'WINDOW') {
        addBox(op.width, fThick, depth, 0, fThick * 0.5, 0, frameMat);
        addBox(op.width + 0.06, 0.03, depth + 0.06, 0, -0.015, 0, frameMat);
        if (op.width >= 0.95) addBox(fThick * 0.8, op.height - fThick * 2, fThick, 0, op.height * 0.5, 0, frameMat);
        addBox(op.width - fThick * 2, op.height - fThick * 2, 0.016, 0, op.height * 0.5, 0, MAT.windowGlass);
    } else if (op.type === 'GARAGE_DOOR') {
        // Sectional Overhead Garage Door (Brama garażowa segmentowa)
        const innerW = op.width - fThick * 2;
        const innerH = op.height - fThick;

        const panelMat = finishMaterial(openingFinish(op));

        // Top lintel / header trim
        addBox(innerW, 0.04, depth + 0.02, 0, op.height - fThick - 0.02, 0, frameMat);

        // Sectional panels (4 horizontal panels with groove reveals)
        const numPanels = 4;
        const panelH = (innerH - 0.02) / numPanels, inside = insideOf(wall, op, miter);
        const gate = new THREE.Group(), panels = [];
        group.add(gate);
        for (let p = 0; p < numPanels; p++) {
            const panel = new THREE.Group();
            gate.add(panel);
            panels.push(panel);
            // Panel body
            addBox(innerW - 0.02, panelH - 0.016, 0.046, 0, 0, 0, panelMat, panel);
            // Horizontal shadow joint reveal between panels
            if (p > 0) {
                addBox(innerW - 0.02, 0.012, 0.050, 0, -panelH * 0.5, 0, MAT.darkTrim, panel);
            }
            // Horizontal embossed architectural ribbing
            addBox(innerW - 0.08, 0.008, 0.048, 0, 0, 0, MAT.darkTrim, panel);
        }

        // Bottom rubber sealing strip
        addBox(innerW, 0.035, 0.052, 0, 0.018 - panelH * 0.5, 0, MAT.darkTrim, panels[0]);

        // Inox handle / latch lock
        addBox(0.24, 0.04, 0.065, 0, panelH * 0.4, 0, MAT.inoxMetal, panels[0]);

        // Segmenty jadą w górę, a nad otworem kładą się pod sufitem wzdłuż prowadnic
        const bend = innerH - panelH * 0.5;
        addMovingPart(wall, op, gate, 'bramę', [-op.width / 2, op.width / 2], open => panels.forEach((panel, p) => {
            const y = panelH * (p + 0.5) + open * innerH, over = Math.max(0, y - bend);
            panel.position.set(0, Math.min(y, bend) + Math.min(over, panelH * 0.5), inside * over);
            panel.rotation.x = inside * Math.min(1, over / (panelH * 0.5)) * Math.PI / 2;
        }));

        // Overhead ceiling guide tracks (prowadnice sufitowe) extending into room interior
        const trackLen = 2.40;
        const trackZ = inside * trackLen * 0.5;
        addBox(0.04, 0.04, trackLen, -(innerW * 0.5 - 0.06), op.height - 0.06, trackZ, MAT.inoxMetal);
        addBox(0.04, 0.04, trackLen, (innerW * 0.5 - 0.06), op.height - 0.06, trackZ, MAT.inoxMetal);
        addBox(0.03, op.height, 0.03, -(innerW * 0.5 - 0.06), op.height * 0.5, inside * 0.05, MAT.inoxMetal);
        addBox(0.03, op.height, 0.03, (innerW * 0.5 - 0.06), op.height * 0.5, inside * 0.05, MAT.inoxMetal);
    } else {
        // Hinged Door Leaf (interactive in Walkthrough FPP!)
        const innerW = op.width - fThick * 2;
        const innerH = op.height - fThick;
        const sign = op.flip ? 1 : -1;
        const hinge = new THREE.Group();
        hinge.position.set(sign * innerW * 0.5, 0, 0);
        group.add(hinge);

        const leaf = addBox(innerW, innerH, 0.042, -sign * innerW * 0.5, innerH * 0.5, 0, finishMaterial(openingFinish(op)), hinge);
        addBox(0.12, 0.025, 0.13, -sign * innerW * 0.82, innerH * 0.5, 0, MAT.inoxMetal, hinge);

        const animState = { hinge, isOpen: false, targetAngle: 0, maxAngle: -sign * (Math.PI * 0.48) };
        animatedDoors.push(animState);
        leaf.userData.interactable = {
            getPrompt: () => animState.isOpen ? '[LPM / E] Zamknij drzwi' : '[LPM / E] Otwórz drzwi',
            interact: () => {
                animState.isOpen = !animState.isOpen;
                animState.targetAngle = animState.isOpen ? animState.maxAngle : 0;
            }
        };
        animState.passage = leaf;
        walkthroughInteractables.push(leaf);
        openPassages.set(op.id, () => animState.isOpen ? [-op.width / 2, op.width / 2] : null);
    }
    return group;
}

/** Po której stronie ściany jest wnętrze: 1 w stronę normalnej, -1 przeciwnie. */
function insideOf(wall, op, miter) {
    const floor = floorOfWall(wall);
    if (!floor) return 1;
    const reach = wall.thickness / 2 + 0.3;
    const at = s => [wall.start.x + miter.dir.x * op.dist + s * reach * miter.normal.x, wall.start.z + miter.dir.z * op.dist + s * reach * miter.normal.z];
    const footprint = storeyOutline(floor);
    return !footprint.contains(...at(1)) && footprint.contains(...at(-1)) ? -1 : 1;
}

/** Część otworu przesuwana klawiszem E. apply(0..1) ustawia ją od zamkniętej do otwartej, gap to przejście po otwarciu. */
function addMovingPart(wall, op, object, name, gap, apply) {
    const state = { isOpen: false, value: 0, apply };
    apply(0);
    animatedDoors.push(state);
    object.userData.interactable = {
        getPrompt: () => `[LPM / E] ${state.isOpen ? 'Zamknij' : 'Otwórz'} ${name}`,
        interact: () => { state.isOpen = !state.isOpen; }
    };
    state.passage = object;
    walkthroughInteractables.push(object);
    openPassages.set(op.id, () => state.isOpen ? gap : null);
}

/** Szerokie okno do podłogi na poziomie terenu jest wyjściem na taras. Wyżej prowadziłoby w powietrze. */
const currentPlinth = () => plinth(projectData.floors, groundLevel(projectData), slabThickness(projectData.floors, 0));
const storeyOutline = floor => getFootprint(`${floor.id}:wnętrze`, floor.walls, []);

function isTerraceDoor(wall, op) {
    const floor = op.type === 'WINDOW' && op.sill <= 0.1 && op.height >= 1.9 && op.width >= 1.2 ? floorOfWall(wall) : null;
    return !!floor && (Math.abs(floor.elevationY - groundLevel(projectData)) <= MAX_STEP || projectData.floors[currentPlinth().index] === floor);
}

/** Przeszklenie tarasowe: dwa skrzydła, jedno przesuwa się za drugie. */
function addTerraceDoor(group, wall, op, miter, depth, addBox) {
    const frameMat = frameMaterial(op), f = 0.05, stile = 0.07, inside = insideOf(wall, op, miter);
    for (const s of [-1, 1]) addBox(f, op.height, depth, s * (op.width - f) / 2, op.height / 2, 0, frameMat);
    addBox(op.width, f, depth, 0, op.height - f / 2, 0, frameMat);
    addBox(op.width, 0.03, depth, 0, 0.005, 0, frameMat);

    const leafW = (op.width - 2 * f + stile) / 2, leafH = op.height - f - 0.02, offset = (op.width - 2 * f - leafW) / 2;
    const slide = op.flip ? 1 : -1;
    const addLeaf = (x, z) => {
        const leaf = new THREE.Group();
        leaf.position.set(x, 0.02, z);
        group.add(leaf);
        for (const s of [-1, 1]) {
            addBox(stile, leafH, 0.05, s * (leafW - stile) / 2, leafH / 2, 0, frameMat, leaf);
            addBox(leafW - 2 * stile, stile, 0.05, 0, s < 0 ? stile / 2 : leafH - stile / 2, 0, frameMat, leaf);
        }
        addBox(leafW - 2 * stile, leafH - 2 * stile, 0.016, 0, leafH / 2, 0, MAT.windowGlass, leaf).castShadow = false;
        return leaf;
    };
    addLeaf(-slide * offset, -inside * 0.03);
    const leaf = addLeaf(slide * offset, inside * 0.03);
    addBox(0.03, 0.3, 0.04, slide * (leafW - stile) / 2, 1.05, inside * 0.04, MAT.inoxMetal, leaf);
    addMovingPart(wall, op, leaf, 'drzwi tarasowe', [slide * stile, slide * op.width / 2], open => { leaf.position.x = slide * offset * (1 - 2 * open); });
}

// Bez mapy otoczenia metaliczne powierzchnie wychodzą w pomieszczeniach czarne, dlatego meble mają materiały matowe
const matte = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
const FURNITURE_MATERIALS = {
    wood: matte(0xc89b66), white: matte(0xf1f3f5), front: matte(0xb9c2cb, 0.6), metal: matte(0x495057, 0.5), inox: matte(0xced4da, 0.35), dark: matte(0x2b3035, 0.4),
    bark: matte(0x5f4634, 0.95), leaf: matte(0x55803c, 0.9), needle: matte(0x3f7250, 0.9), flower: matte(0xc23b32, 0.6),
    fabric: matte(0x8796a8, 0.95), linen: MAT.linen, ceramic: MAT.mepWhite, glass: MAT.windowGlass, glow: MAT.glow
};
// Jedna geometria na wszystkie bryły mebli, wymiar nadaje skala
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1), UNIT_TUBE = new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
const HANDLE_MATERIALS = Object.fromEntries(Object.entries(HANDLE_COLORS).map(([id, [, color]]) => [id, matte(new THREE.Color(color).getHex(), 0.35)]));
[UNIT_BOX, UNIT_TUBE, ...Object.values(FURNITURE_MATERIALS), ...Object.values(HANDLE_MATERIALS)].forEach(resource => { resource.userData.shared = true; });

/** Model z katalogu furniture.js albo null. material zastępuje wszystkie materiały (podgląd wstawiania). */
function createCatalogModel(assetId, size, material = null, front = null, options = null) {
    const parts = furnitureParts(assetId, size, options) || gardenParts(assetId, size) || plantParts(assetId, size);
    if (!parts) return null;
    const group = new THREE.Group();
    for (const p of parts) {
        const mesh = new THREE.Mesh(p.shape === 'tube' ? UNIT_TUBE : UNIT_BOX, material || (front && p.mat === 'front' ? frontMaterial(front) : FURNITURE_MATERIALS[p.mat]));
        mesh.scale.set(p.w, p.h, p.d);
        mesh.position.set(p.x, p.y + p.h / 2, p.z);
        mesh.castShadow = !material && p.mat !== 'glass';
        mesh.receiveShadow = !material;
        group.add(mesh);
    }
    return group;
}

/** Uchwyty na frontach mebla kuchennego (handle, handleColor); osobne bryły, bo mają własny kolor. */
function addHandles(model, furn, size) {
    for (const p of frontHandles(furn.assetId, size, furn.handle).flat()) {
        const mesh = new THREE.Mesh(UNIT_BOX, HANDLE_MATERIALS[furn.handleColor] || HANDLE_MATERIALS.inox);
        mesh.scale.set(p.w, p.h, p.d);
        mesh.position.set(p.x, p.y + p.h / 2, p.z);
        mesh.castShadow = mesh.receiveShadow = true;
        model.add(mesh);
    }
}

/** Roślina ma wielkość z wieku ogrodu; żywopłot zachowuje długość nadaną przez użytkownika. */
function gardenSize(furn) {
    if (!PLANTS[furn.assetId]) return furn.customSize || CATALOG_ITEMS[furn.assetId].size;
    const size = plantSize(furn.assetId, gardenAge());
    return PLANTS[furn.assetId].group === 'HEDGE' ? { ...size, x: furn.customSize?.x ?? size.x } : size;
}
const isTree = id => ['DECIDUOUS', 'CONIFER', 'FRUIT'].includes(PLANTS[id]?.group);

/** Pas potrzebny do obsługi (wejście do jacuzzi, drzwi sauny, miejsce przy grillu), widoczny po zaznaczeniu. */
function serviceStrip(furn) {
    const size = gardenSize(furn), zone = serviceZone(furn.assetId, size);
    if (!zone) return null;
    const rect = (x0, z0, x1, z1) => [new THREE.Vector2(x0, z0), new THREE.Vector2(x1, z0), new THREE.Vector2(x1, z1), new THREE.Vector2(x0, z1)];
    const outer = rect(-size.x / 2 - zone.left, -zone.back, size.x / 2 + zone.right, size.z + zone.front), inner = rect(-size.x / 2, 0, size.x / 2, size.z);
    const shape = new THREE.Shape(outer);
    shape.holes.push(new THREE.Path([...inner].reverse()));
    const lift = GARDEN[furn.assetId].sunk ? 0.11 : 0.02, group = new THREE.Group();
    const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2).translate(0, lift, 0),
        new THREE.MeshBasicMaterial({ color: 0x1971c2, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(outer.map(p => new THREE.Vector3(p.x, lift + 0.005, p.y))), new THREE.LineBasicMaterial({ color: 0x1971c2 }));
    group.add(fill, edge);
    return group;
}

/** Duże rzeczy w ogrodzie (sauna, altana, wiata, samochód) zatrzymują człowieka w spacerze. */
function gardenSolids() {
    const floor = projectData.floors[Math.max(0, currentPlinth().index)];
    return (floor?.furnitures || []).filter(f => GARDEN[f.assetId]?.solid || isTree(f.assetId) || PLANTS[f.assetId]?.group === 'HEDGE').map(f => {
        const size = gardenSize(f), angle = f.rotY || 0, base = gardenBase(f.pos.x, f.pos.z), trunk = isTree(f.assetId) ? Math.min(0.3, size.x) : 0;
        return boxSolid(f.pos.x + Math.sin(angle) * size.z / 2, f.pos.z + Math.cos(angle) * size.z / 2, trunk || size.x, trunk || size.z, base, base + (trunk ? 2 : size.y), angle);
    });
}

/** Wysokość mebla ograniczona połacią dachu nad nim. Zapisany wymiar się nie zmienia. */
function heightUnderRoof(furn, size, elevation) {
    const sin = Math.sin(furn.rotY || 0), cos = Math.cos(furn.rotY || 0), base = elevation + furn.pos.y;
    const limits = [-1, 1].flatMap(s => [0, size.z].map(z => undersideAt(currentRoofFaces, furn.pos.x + s * size.x / 2 * cos + z * sin, furn.pos.z - s * size.x / 2 * sin + z * cos)))
        .filter(hit => hit && hit.y > base + 0.2).map(hit => hit.y - base - 0.02);
    return Math.min(size.y, ...limits);
}

function createFurniture3DInstance(furn, elevation = null) {
    const size = isGardenAsset(furn.assetId) ? gardenSize(furn) : furn.customSize || CATALOG_ITEMS[furn.assetId]?.size || { x: 0.6, y: 0.85, z: 0.6 };
    const model = createCatalogModel(furn.assetId, elevation === null || isGardenAsset(furn.assetId) ? size : { ...size, y: heightUnderRoof(furn, size, elevation) }, null, furn.front, furn.wardrobe);
    if (model) { addHandles(model, furn, elevation === null ? size : { ...size, y: heightUnderRoof(furn, size, elevation) }); return model; }

    const group = new THREE.Group();
    if (furn.assetId.startsWith('custom_glb_') && customGltfCache.has(furn.assetId)) {
        const clone = customGltfCache.get(furn.assetId).clone(true);
        group.add(clone);
        return group;
    }

    const cat = CATALOG_ITEMS[furn.assetId] || CATALOG_ITEMS.cabinet_base_60;
    const { x: w, y: h, z: d } = size;

    const addPart = (bw, bh, bd, px, py, pz, mat, parent = group) => {
        const m = new THREE.Mesh(boxGeometry(bw, bh, bd), mat);
        m.position.set(px, py, pz);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
    };

    if (furn.assetId.startsWith('custom_furn_')) {
        let mat = MAT.countertopOak;
        if (cat.customMat === 'white') mat = MAT.cabinetFront;
        else if (cat.customMat === 'anthracite') mat = MAT.frameAnthracite;
        else if (cat.customMat === 'steel') mat = MAT.inoxMetal;

        addPart(w, h, d, 0, h * 0.5, d * 0.5, mat);
        addPart(w + 0.01, 0.02, d + 0.01, 0, h - 0.01, d * 0.5, MAT.countertopOak);
        return group;
    }

    if (furn.assetId === 'furniture_table_160') {
        addPart(w, 0.04, d, 0, h - 0.02, d * 0.5, MAT.countertopOak);
        const legH = h - 0.04;
        addPart(0.06, legH, 0.06, -w * 0.45, legH * 0.5, 0.08, MAT.frameAnthracite);
        addPart(0.06, legH, 0.06, w * 0.45, legH * 0.5, 0.08, MAT.frameAnthracite);
        addPart(0.06, legH, 0.06, -w * 0.45, legH * 0.5, d - 0.08, MAT.frameAnthracite);
        addPart(0.06, legH, 0.06, w * 0.45, legH * 0.5, d - 0.08, MAT.frameAnthracite);
        return group;
    }

    if (furn.assetId === 'furniture_sofa_220') {
        addPart(w, 0.42, d, 0, 0.21, d * 0.5, MAT.sofaFabric);
        addPart(w, h, 0.22, 0, h * 0.5, 0.11, MAT.sofaFabric);
        addPart(0.18, h * 0.75, d, -w * 0.5 + 0.09, h * 0.375, d * 0.5, MAT.cabinetFront);
        addPart(0.18, h * 0.75, d, w * 0.5 - 0.09, h * 0.375, d * 0.5, MAT.cabinetFront);
        return group;
    }

    // Kitchen Cabinet / Appliance (Bottom-Back-Center Pivot: X in [-w/2, w/2], Y in [0, h], Z in [0, d])
    const hasTop = ['cabinet_base_60', 'cabinet_sink_80', 'appliance_dishwasher_60'].includes(furn.assetId);
    const topH = hasTop ? 0.038 : 0;
    const bodyH = h - topH;
    const isInox = ['appliance_dishwasher_60', 'appliance_fridge_60'].includes(furn.assetId);

    addPart(w - 0.004, bodyH, d - 0.02, 0, bodyH * 0.5, (d - 0.02) * 0.5, isInox ? MAT.inoxMetal : MAT.cabinetBody);
    if (hasTop) {
        addPart(w, topH, d + 0.02, 0, bodyH + topH * 0.5, (d + 0.02) * 0.5, MAT.countertopOak);
    }

    if (furn.assetId === 'cabinet_sink_80') {
        addPart(w * 0.7, 0.015, d * 0.62, 0, h + 0.005, d * 0.52, MAT.inoxMetal);
        addPart(0.035, 0.26, 0.035, 0, h + 0.13, 0.12, MAT.inoxMetal);
        addPart(0.03, 0.03, 0.18, 0, h + 0.25, 0.20, MAT.inoxMetal);
    }

    if (cat.hasDoor) {
        const hinge = new THREE.Group();
        hinge.position.set(-w * 0.5 + 0.01, 0, d - 0.02);
        group.add(hinge);

        const doorFront = addPart(w - 0.008, bodyH - 0.008, 0.02, w * 0.5 - 0.01, bodyH * 0.5, 0.01, isInox ? MAT.inoxMetal : MAT.cabinetFront, hinge);
        addPart(0.02, 0.14, 0.025, w * 0.85, bodyH * 0.75, 0.025, MAT.inoxMetal, hinge);

        const animState = { hinge, isOpen: false, targetAngle: 0, maxAngle: -Math.PI * 0.45 };
        animatedDoors.push(animState);
        doorFront.userData.interactable = {
            getPrompt: () => animState.isOpen ? `[LPM / E] Zamknij: ${cat.name}` : `[LPM / E] Otwórz: ${cat.name}`,
            interact: () => {
                animState.isOpen = !animState.isOpen;
                animState.targetAngle = animState.isOpen ? animState.maxAngle : 0;
            }
        };
        walkthroughInteractables.push(doorFront);
    }
    return group;
}

function playSwitchClickSound() {
    try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(850, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(140, audioCtx.currentTime + 0.035);
        gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.035);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.04);
    } catch (_) {}
}

const footprintCache = new Map(); // id piętra -> { key, footprint }

function getFootprint(cacheId, walls, holes) {
    const key = JSON.stringify([
        walls.map(w => [w.start.x, w.start.z, w.end.x, w.end.z, w.thickness]),
        holes.map(h => [h.x0, h.z0, h.x1, h.z1])
    ]);
    const cached = footprintCache.get(cacheId);
    if (cached?.key === key) return cached.footprint;
    const footprint = floorFootprint(walls, holes);
    footprintCache.set(cacheId, { key, footprint });
    return footprint;
}

/** Płyta o zadanym obrysie: górna powierzchnia w materiale topMat, spód i krawędzie w edgeMat. */
function buildSlabMesh(footprint, topY, thickness, topMat, edgeMat, outerEdgeMat = edgeMat, isOuterEdge = () => true, elevation = 0, bands = null) {
    const pos = [], uvs = [], indices = [];
    const quad = (pts, uv) => {
        const base = pos.length / 3;
        pts.forEach((p, i) => { pos.push(...p); uvs.push(...uv[i]); });
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const horizontal = (r, y, up) => {
        const pts = [[r.x0, y, r.z0], [r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0]];
        if (!up) pts.reverse();
        quad(pts, pts.map(p => [p[0], p[2]]));
    };
    footprint.rects.forEach(r => horizontal(r, topY, true));
    const topCount = indices.length;
    footprint.rects.forEach(r => horizontal(r, topY - thickness, false));
    const addEdge = e => {
        const pts = [[e.x0, topY - thickness, e.z0], [e.x1, topY - thickness, e.z1], [e.x1, topY, e.z1], [e.x0, topY, e.z0]];
        if (e.nx > 0 || e.nz < 0) pts.reverse();
        quad(pts, pts.map(p => [e.nx ? p[2] : p[0], p[1] + elevation]));
    };
    footprint.edges.filter(e => !isOuterEdge(e)).forEach(addEdge);
    const innerCount = indices.length;
    if (!bands) footprint.edges.filter(isOuterEdge).forEach(addEdge);
    const outerCount = indices.length, bandGroups = new Map();
    for (const { points, uv, finish, isClad } of bands || []) {
        const base = pos.length / 3, material = isClad ? underCladding(finish) : finishMaterial(finish), index = bandGroups.get(material) || [];
        points.forEach((p, i) => { pos.push(p.x, p.y - elevation, p.z); uvs.push(...uv[i]); });
        for (let i = 1; i + 1 < points.length; i++) index.push(base, base + i, base + i + 1);
        bandGroups.set(material, index);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.addGroup(0, topCount, 0);
    geom.addGroup(topCount, innerCount - topCount, 1);
    geom.addGroup(innerCount, outerCount - innerCount, 2);
    const materials = [topMat, edgeMat, outerEdgeMat];
    for (const [material, index] of bandGroups) {
        geom.addGroup(indices.length, index.length, materials.length);
        indices.push(...index);
        materials.push(material);
    }
    if (bandGroups.size) geom.setIndex(indices);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(reuseGeometry(geom), materials);
    mesh.receiveShadow = true;
    return mesh;
}

/**
 * Pas stropu na elewacji należy do ściany pod nim (a gdzie jej nie ma, do ściany nad nim): ma jej materiał i prostokąty,
 * które sięgają góry ściany. Zwraca odcinki z bandCells z licem { floorIdx, wall, miter, side, paint } i wysokościami
 * y0..y1 od podłogi kondygnacji tej ściany; null, gdy krawędź stropu należy do cokołu.
 */
function slabBands(floorIdx) {
    if (bandCache.has(floorIdx)) return bandCache.get(floorIdx);
    const { floors } = projectData, floor = floors[floorIdx], base = currentPlinth();
    let cells = null;
    if (floor && floorIdx > 0 && !(base.height && floorIdx <= base.index)) {
        const outline = storeyOutline(floor), thickness = slabThickness(floors, floorIdx);
        const edges = getFootprint(floor.id, floor.walls, slabHoles(floorIdx)).edges.filter(e => !outline.contains((e.x0 + e.x1) / 2 + e.nx * 0.02, (e.z0 + e.z1) / 2 + e.nz * 0.02));
        const faces = [floorIdx - 1, floorIdx].flatMap((idx, rank) => {
            const miters = solveWallMiters(floors[idx].walls);
            return floors[idx].walls.filter(w => miters.has(w.id)).flatMap(wall => {
                const d = wallDirection(wall);
                let paint = null;
                const miter = miters.get(wall.id), endsOf = side => (side === 1 ? [miter.startLeft, miter.endLeft] : [miter.startRight, miter.endRight])
                    .map(q => (q.x - wall.start.x) * d.x + (q.z - wall.start.z) * d.z).sort((a, b) => a - b);
                return [1, -1].map(side => ({ from: endsOf(side)[0], to: endsOf(side)[1],
                    floorIdx: idx, wall, miter, side, rank, start: wall.start, dir: d, normal: { x: d.nx * side, z: d.nz * side }, length: d.length, half: wall.thickness / 2,
                    get paint() { return paint ||= wallPaint(idx, wall); },
                    ranges() { return this.paint.spans[side].filter(s => s.place?.kind === 'FACADE').map(s => [s.u0, s.u1]); }
                }));
            });
        });
        const top = floor.elevationY;
        cells = bandCells(edges, faces).map(cell => {
            const level = cell.face ? floors[cell.face.floorIdx].elevationY : 0;
            return { ...cell, floorIdx, y0: top - thickness - level, y1: top - level };
        });
    }
    bandCache.set(floorIdx, cells);
    return cells;
}

/** Odcinek pasa stropu podzielony na materiały: [{ points (wysokości bezwzględne), uv, finish, span, field }]. */
function bandPieces(cell, paint = cell.face?.paint) {
    const { face, u0, u1, y0, y1 } = cell, level = face ? projectData.floors[face.floorIdx].elevationY : 0;
    const flip = cell.nx > 0 || cell.nz < 0;
    // Czoło ściany i krawędź bez ściany leżą w poprzek, więc zamiast u mają ułamek długości odcinka
    const isWhole = !face || cell.isCap;
    const make = (polygon, uv, more) => {
        const points = polygon.map(([u, y]) => {
            const t = isWhole ? u : (u - u0) / (u1 - u0);
            return { x: cell.x0 + (cell.x1 - cell.x0) * t, y, z: cell.z0 + (cell.z1 - cell.z0) * t };
        });
        const uvs = points.map(uv), out = points.map(p => ({ ...p, y: p.y + level }));
        return { points: flip ? out.reverse() : out, uv: flip ? uvs.reverse() : uvs, ...more };
    };
    const outline = [[0, y0], [1, y0], [1, y1], [0, y1]], acrossUv = p => [cell.nx ? p.z : p.x, p.y + level];
    if (!face) return [make(outline, acrossUv, { finish: facadeFinish(cell.floorIdx - 1), span: null })];
    // Ściana nad stropem zaczyna się od jego wierzchu: jej prostokąty od podłogi schodzą na pas
    const fields = paint.fields[face.side].map(f => face.rank && f.y0 < 0.01 ? { ...f, y0: -Infinity, field: f } : { ...f, field: f });
    if (cell.isCap) { // ten sam materiał, co na czole ściany (finishAt w wallPieces)
        const y = (y0 + y1) / 2, field = fields.findLast(f => u0 >= f.u0 - 1e-3 && u0 <= f.u1 + 1e-3 && y >= f.y0 && y <= f.y1), span = paint.spans[face.side].find(s => u0 <= s.u1);
        return [make(outline, acrossUv, { finish: (field || span).finish, span, field: field?.field })];
    }
    const spans = paint.spans[face.side].map(s => ({ ...s, y0: -Infinity, y1: Infinity, span: s }));
    return splitFace([[u0, y0], [u1, y0], [u1, y1], [u0, y1]], spans).flatMap(({ polygon, rect: span }) => !span ? []
        : splitFace(polygon, fields).map(({ polygon: part, rect }) => make(part, wallUv(face.wall, level, rect?.field), { finish: (rect || span).finish, span: span.span, field: rect?.field, isClad: !face.rank })));
}

/** Odcinki pasa stropu, które należą do jednej strony ściany. */
const wallBands = (floorIdx, wall, side) => [floorIdx, floorIdx + 1].flatMap(i => slabBands(i) || []).filter(c => c.face?.wall === wall && c.face.side === side && !c.isCap);

/** Otwory w podłodze piętra: narysowane oraz te nad schodami z piętra niżej. */
function slabHoles(floorIdx) {
    const own = projectData.floors[floorIdx]?.slabOpenings || [];
    const stairs = projectData.floors[floorIdx - 1]?.stairs || [];
    return [...own, ...stairs.map(({ x0, z0, x1, z1 }) => ({ x0, z0, x1, z1 }))];
}

// ---- Materiały i kolory: rysowanie ----
// Ustawienia domu są w projectData.finishes, wyjątki przy elementach: floor.finishes ({ facade, rooms: [{ x, z, floors, walls }] }),
// wall.finishes (jedna strona ściany w jednym pokoju) i wall.fields (prostokąty na licu), a także finish otworu, dachu i okna dachowego.
const houseFinish = place => readFinish(projectData.finishes?.[place], place) || DEFAULT_FINISHES[place];
/** Kondygnacja pod tą, która stoi na terenie: z jej ścian widać z zewnątrz tylko pas, który należy do cokołu. */
const isInGround = floorIdx => { const { index, height } = currentPlinth(); return height > 0 && floorIdx < index; };
const facadePlace = floorIdx => isInGround(floorIdx) ? 'plinth' : 'facade';
const facadeFinish = floorIdx => {
    const place = facadePlace(Math.max(0, floorIdx));
    return readFinish(projectData.floors[Math.max(0, floorIdx)]?.finishes?.facade, place) || houseFinish(place);
};
const roomEntry = (floorIdx, room) => (projectData.floors[floorIdx].finishes?.rooms || []).find(r => polygonContains(room.outline, r.x, r.z));
/** Współrzędne wzoru podłogi pokoju, od wybranego punktu startu płytek. */
function floorPattern(floorIdx, room) {
    const entry = room && roomEntry(floorIdx, room), start = entry?.floors && entry.floorStart;
    return start ? ([x, z]) => [x - start.x, z - start.z] : p => p;
}
const roomFinish = (floorIdx, room, place) => readFinish(roomEntry(floorIdx, room)?.[place], place) || houseFinish(place);
const GATE_FINISHES = { white: { id: 'lacquer', color: '#f8f9fa' }, wood: { id: 'veneer', color: '#936037' }, oak: { id: 'veneer', color: '#936037' }, black: { id: 'lacquer', color: '#1a1a1a' } };
const OPENING_PLACES = { WINDOW: 'frames', DOOR: 'doors', GARAGE_DOOR: 'gates' };

/** Wykończenie tego, co otwór ma własnego: ramy okna, skrzydła drzwi albo bramy. */
const openingFinish = op => readFinish(op.finish, OPENING_PLACES[op.type]) || (op.type === 'GARAGE_DOOR' ? GATE_FINISHES[op.color] || DEFAULT_FINISHES.gates : houseFinish(OPENING_PLACES[op.type]));
const frameMaterial = op => finishMaterial(op?.type === 'WINDOW' ? openingFinish(op) : houseFinish('frames'));
const roofFinish = roof => readFinish(roof.parent ? roof.dormer.roofFinish : roof.finish, 'roof') || (roof.parent ? roofFinish(roof.parent) : houseFinish('roof'));

const finishMaterials = new Map(); // klucz wykończenia -> { material, generation }
const MAX_FINISHES = 40;           // tyle materiałów zostaje w pamięci na wypadek cofnięcia zmiany

/** Mapowanie tonów ściemnia ciemne kolory dużo mocniej niż jasne, więc rozjaśnia je, żeby grafit nie wychodził czarny. */
function toneLift(color) {
    const base = new THREE.Color(color), lift = v => Math.pow(Math.max(v, 0.01), -0.22);
    return new THREE.Color(lift(base.r), lift(base.g), lift(base.b));
}

// ---- Detale elewacji: parapety zewnętrzne, opaski i rolety (projectData.facadeDetails, dla całego domu) ----
const FACADE_DEFAULTS = { sills: true, trims: 0, blinds: false, canopy: 0, belt: 0 };
const CANOPY_GAP = 0.25; // m od nadproża drzwi do spodu daszka

/** Wysokość gzymsu między kondygnacjami u dołu ściany (0 = bez): tylko nad kondygnacją stojącą na terenie lub wyżej. */
function beltOf(floorIdx, wall) {
    const h = facadeDetails().belt;
    return h > 0 && wall.height >= 1.8 && floorIdx > currentPlinth().index ? h : 0;
}
const facadeDetails = () => ({ ...FACADE_DEFAULTS, ...(projectData.facadeDetails || {}) });

// Własny daszek przy drzwiach: opening.canopy = { depth, left, right, height, gap, finish? } (left i right patrząc na elewację, gap od góry drzwi)
const canopyFinish = canopy => readFinish(canopy.finish, 'facade') || houseFinish('trim');

/** Daszki piętra: { wall, op, canopy, corners [x, z] od ściany, dir na zewnątrz, y0 od podłogi piętra }. */
function floorCanopies(floor) {
    const { rects } = floor.walls.some(w => w.openings?.some(o => o.canopy)) ? storeyOutline(floor) : { rects: [] };
    return floor.walls.flatMap(wall => (wall.openings || []).filter(o => o.canopy?.depth > 0).flatMap(op => {
        const place = outsideOfOpening(wall, op, rects);
        if (!place) return [];
        const { p, dir } = place, { depth, left, right, height, gap } = op.canopy, side = [dir[1], -dir[0]]; // w prawo, patrząc na elewację
        const at = (s, d) => [p[0] + side[0] * s + dir[0] * d, p[1] + side[1] * s + dir[1] * d], a = -op.width / 2 - left, b = op.width / 2 + right;
        return [{ wall, op, canopy: op.canopy, dir, corners: [at(a, 0), at(b, 0), at(b, depth), at(a, depth)], width: b - a, centre: at((a + b) / 2, depth / 2), y0: (op.sill || 0) + op.height + gap, height }];
    }));
}

function addCanopies(floorGroup, floor, floorIdx) {
    for (const { wall, op, canopy, dir, width, centre, y0, height } of floorCanopies(floor)) {
        const mat = finishMaterial(canopyFinish(canopy)), group = new THREE.Group(), rim = Math.min(0.05, height / 3);
        const body = new THREE.Mesh(metricBox(width, height - rim, canopy.depth), mat), cap = new THREE.Mesh(metricBox(width + 0.06, rim, canopy.depth + 0.03), mat);
        body.position.y = (height - rim) / 2;
        cap.position.set(0, height - rim / 2, 0.015); // obróbka wystaje 3 cm przed czoło i boki
        group.add(body, cap);
        group.traverse(o => { o.castShadow = o.receiveShadow = true; });
        group.position.set(centre[0], y0, centre[1]);
        group.rotation.y = Math.atan2(dir[0], dir[1]);
        group.userData = { kind: 'CANOPY', floorIdx, wall, opening: op };
        floorGroup.add(group);
    }
}

async function editCanopy() {
    const op = selectedOpening();
    if (op?.type !== 'DOOR') return;
    const now = op.canopy || { depth: 0, left: 0.3, right: 0.3, height: 0.25, gap: 0.25 }, cm = v => Math.round(v * 100);
    const values = await askValues('Daszek nad drzwiami', [
        { id: 'depth', label: 'Wysięg [cm] (0 = bez daszka)', value: op.canopy ? cm(now.depth) : 120, step: 10, min: 0, max: 400 },
        { id: 'left', label: 'Poza drzwi w lewo, patrząc na elewację [cm]', value: cm(now.left), step: 5, min: 0, max: 500 },
        { id: 'right', label: 'Poza drzwi w prawo [cm]', value: cm(now.right), step: 5, min: 0, max: 500 },
        { id: 'height', label: 'Grubość [cm]', value: cm(now.height), step: 1, min: 6, max: 80 },
        { id: 'gap', label: 'Spód nad górą drzwi [cm]', value: cm(now.gap), step: 5, min: 0, max: 200 }
    ]);
    if (!values) return;
    const m = (v, min, max) => Math.max(min, Math.min(max, v || 0)) / 100;
    const canopy = values.depth > 0 ? { depth: m(values.depth, 0, 400), left: m(values.left, 0, 500), right: m(values.right, 0, 500), height: m(values.height, 6, 80), gap: m(values.gap, 0, 200), ...(now.finish && { finish: now.finish }) } : null;
    executeWithUndo('Daszek nad drzwiami', () => setOrDelete(selectedOpening(), 'canopy', canopy));
    setTelemetry(canopy ? `Daszek: wysięg ${cm(canopy.depth)} cm. Kolor zmienisz narzędziem „Maluj”.` : 'Drzwi bez własnego daszka.');
}

/** Odległość płaszczyzny elewacji od domu: przed daszkami i ramami szczytów. */
const elevationOffset = () => 1 + Math.max(facadeDetails().canopy, 0, ...projectData.floors.flatMap(f => floorCanopies(f).map(c => c.canopy.depth)), ...gableFrames().map(f => f.frame.depth));

/** Dokłada detale od strony elewacji do bryły okna albo drzwi wejściowych (isEntrance: kondygnacja na terenie; układ: z wzdłuż normalnej ściany, strona 1 to +z). */
function addFacadeDetails(group, wall, op, out, isEntrance = false) {
    if (!out) return;
    const det = facadeDetails(), mat = finishMaterial(houseFinish('trim')), face = wall.thickness / 2;
    const box = (w, h, d, x, y, z) => {
        const m = new THREE.Mesh(boxGeometry(w, h, d), mat);
        m.position.set(x, y, z * out);
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
    };
    if (op.type === 'DOOR' && isEntrance && det.canopy > 0 && !op.canopy) { // daszek nad wejściem: płyta szersza od drzwi o 30 cm z każdej strony
        const d = det.canopy;
        box(op.width + 0.6, 0.1, d, 0, op.height + CANOPY_GAP + 0.05, face + d / 2);
        for (const s of [-1, 1]) box(0.03, 0.03, d * 0.9, s * (op.width / 2 + 0.2), op.height + CANOPY_GAP - 0.015, face + d * 0.45); // wsporniki
        return;
    }
    if (op.type !== 'WINDOW' || op.balconyDoor || currentKnees.has(op.id) || isTerraceDoor(wall, op)) return;
    if (det.sills && op.sill > 0.05) box(op.width + 0.08, 0.025, 0.1, 0, -0.035, face + 0.025); // wystaje 7,5 cm przed lico
    const t = Math.min(0.2, Math.max(0, det.trims || 0));
    if (t > 0) {
        for (const s of [-1, 1]) box(t, op.height + t, 0.02, s * (op.width + t) / 2, (op.height + t) / 2 - (det.sills ? 0 : t / 2), face + 0.01);
        box(op.width, t, 0.02, 0, op.height + t / 2, face + 0.01);
        if (!det.sills) box(op.width, t, 0.02, 0, -t / 2, face + 0.01);
    }
    if (det.blinds) {
        box(op.width + 0.1, 0.2, 0.14, 0, op.height + 0.1, face + 0.07);
        for (const s of [-1, 1]) box(0.035, op.height, 0.05, s * (op.width / 2 + 0.0175), op.height / 2, face + 0.025);
    }
}

async function editFacadeDetails() {
    const det = facadeDetails();
    const values = await askValues('Detale elewacji (cały dom)', [
        { id: 'sills', label: 'Parapety zewnętrzne', value: det.sills ? 'yes' : 'no', options: [['yes', 'tak'], ['no', 'nie']] },
        { id: 'trims', label: 'Opaski wokół okien [cm] (0 = bez)', value: Math.round((det.trims || 0) * 100), step: 1, min: 0, max: 20 },
        { id: 'blinds', label: 'Rolety zewnętrzne w kasetach', value: det.blinds ? 'yes' : 'no', options: [['no', 'nie'], ['yes', 'tak']] },
        { id: 'canopy', label: 'Daszek nad drzwiami wejściowymi: wysięg [cm] (0 = bez)', value: Math.round((det.canopy || 0) * 100), step: 10, min: 0, max: 200 },
        { id: 'belt', label: 'Gzyms między kondygnacjami: wysokość [cm] (0 = bez)', value: Math.round((det.belt || 0) * 100), step: 5, min: 0, max: 60 }
    ]);
    if (!values) return;
    const cm = (v, max) => Math.max(0, Math.min(max, v || 0)) / 100;
    executeWithUndo('Detale elewacji', () => {
        projectData.facadeDetails = { sills: values.sills === 'yes', trims: cm(values.trims, 20), blinds: values.blinds === 'yes', canopy: cm(values.canopy, 200), belt: cm(values.belt, 60) };
    });
    setTelemetry(`Detale elewacji: parapety ${values.sills === 'yes' ? 'tak' : 'nie'}, opaski ${values.trims ? `${values.trims} cm` : 'brak'}, rolety ${values.blinds === 'yes' ? 'tak' : 'nie'}, daszek ${values.canopy ? `${values.canopy} cm` : 'brak'}, gzyms ${values.belt ? `${values.belt} cm` : 'brak'}. Kolor: obróbki w oknie Materiały.`);
}

/** Gotowy zestaw wykończeń zewnętrznych dla całego domu; wyjątki pięter, dachów i otworów zostają albo znikają. */
async function applyFacadeScheme() {
    const values = await askValues('Zestaw kolorów elewacji', [
        { id: 'scheme', label: 'Zestaw (elewacja, cokół, dach, obróbki, okna, drzwi, bramy)', value: FACADE_SCHEMES[0].id, options: FACADE_SCHEMES.map(s => [s.id, s.name]) },
        { id: 'own', label: 'Wykończenia ustawione osobno (piętra, dachy, okna i drzwi)', value: 'drop', options: [['drop', 'zastąp zestawem'], ['keep', 'zostaw']] }
    ]);
    const scheme = values && FACADE_SCHEMES.find(s => s.id === values.scheme);
    if (!scheme) return;
    executeWithUndo(`Zestaw kolorów: ${scheme.name}`, () => {
        for (const [place, finish] of Object.entries(scheme.finishes)) setHouseFinish(place, readFinish(finish, place));
        if (values.own !== 'drop') return;
        for (const floor of projectData.floors) {
            if (floor.finishes) delete floor.finishes.facade;
            for (const op of floor.walls.flatMap(w => w.openings || [])) delete op.finish;
        }
        for (const roof of projectData.roofs || []) delete roof.finish;
    });
    setTelemetry(`Zestaw kolorów „${scheme.name}”. Cofnij (Ctrl+Z) wraca do poprzedniego; porównać zestawy można na wariantach projektu.`);
}

/** Materiał elementów okładziny (lamele, rąbki, płyty) w kolorze wykończenia. */
function reliefMaterial(finish) {
    const key = `bryła|${finishKey(finish)}`;
    let entry = finishMaterials.get(key);
    if (!entry) {
        const spec = MATERIALS[finish.id], material = new THREE.MeshStandardMaterial({ color: finish.color, roughness: spec.roughness, metalness: spec.metalness || 0.02 });
        material.color.multiply(toneLift(finish.color));
        material.userData.shared = true;
        entry = { material };
        finishMaterials.set(key, entry);
    }
    entry.generation = sceneGeneration;
    return entry.material;
}

const claddingBox = new THREE.BoxGeometry(1, 1, 1);
claddingBox.userData.shared = true;

/** Okładziny z bryłą na obu licach ściany: pola i odcinki z materiałem z `relief`, bez otworów. Nic z tego nie jest zapisane. */
function addCladding(group, wall, miter, shape, paint, belt = 0, bandsOf = () => []) {
    const { length } = shape;
    if (length < 0.1 || !paint) return;
    const d = wallDirection(wall), axis = [wall.start, wall.end], lines = { 1: [miter.startLeft, miter.endLeft], [-1]: [miter.startRight, miter.endRight] };
    const openingRects = [...shape.openings.values()].filter(Boolean).map(o => ({ u0: Math.min(...o.map(p => p.u)), u1: Math.max(...o.map(p => p.u)), y0: Math.min(...o.map(p => p.y)), y1: Math.max(...o.map(p => p.y)) }));
    // Górna krawędź lica (strona 1 to front profilu), liniowo w każdym odcinku
    const topOf = side => u => {
        const t = Math.max(0, Math.min(1, u / length)), part = shape.top.find(q => t >= q.t0 - 1e-9 && t <= q.t1 + 1e-9) || shape.top.at(-1);
        const [y0, y1] = side === 1 ? part.front : part.back, k = part.t1 > part.t0 ? (t - part.t0) / (part.t1 - part.t0) : 0;
        return y0 + (y1 - y0) * k;
    };
    const byFinish = new Map();
    for (const side of [1, -1]) {
        // Pod stropem okładzina przechodzi przez jego krawędź aż do ściany piętra wyżej
        const wallTop = topOf(side), bands = bandsOf(side).map(c => ({ from: Math.min(c.u0, c.u1) - 1e-3, to: Math.max(c.u0, c.u1) + 1e-3, y0: c.y0, y1: c.y1 }));
        const topAt = u => { const y = wallTop(u), band = bands.find(b => u >= b.from && u <= b.to); return band && y > band.y0 - 0.02 ? Math.max(y, band.y1) : y; };
        const fields = paint.fields[side];
        // Lico w narożniku wychodzi poza oś ściany: okładzina sięga do jego końców
        const [from, to] = lines[side].map(q => (q.x - wall.start.x) * d.x + (q.z - wall.start.z) * d.z).sort((a, b) => a - b);
        const areas = [
            ...paint.spans[side].filter(s => s.place && s.place.kind !== 'INNER').map(s => ({ u0: s.u0 <= 1e-3 ? from : s.u0, u1: s.u1 >= length - 1e-3 ? to : s.u1, y0: 0, y1: 50, finish: s.finish, origin: s.own?.origin, holes: [...openingRects, ...fields] })),
            ...fields.map((f, i) => ({ u0: f.u0, u1: f.u1, y0: f.y0, y1: f.y1, finish: f.finish, origin: f.origin, holes: [...openingRects, ...fields.slice(i + 1)] }))
        ];
        for (const area of areas) {
            const spec = MATERIALS[area.finish?.id];
            if (!spec?.relief) continue;
            const boxes = claddingBoxes({ kind: spec.relief, ...area, size: area.finish.size, vertical: !area.finish.turn, top: topAt });
            const key = finishKey(area.finish), list = byFinish.get(key) || { finish: area.finish, items: [] };
            boxes.forEach(b => list.items.push({ ...b, side }));
            byFinish.set(key, list);
        }
        if (belt > 0) { // gzyms na wysokości stropu, na licu od strony elewacji
            const trim = houseFinish('trim'), key = `gzyms|${finishKey(trim)}`, list = byFinish.get(key) || { finish: trim, items: [] };
            for (const span of paint.spans[side].filter(s => s.place?.kind === 'FACADE')) {
                bandBoxes({ u0: span.u0 <= 1e-3 ? from : span.u0, u1: span.u1 >= length - 1e-3 ? to : span.u1, y0: -belt / 2, y1: belt / 2, depth: 0.05, holes: openingRects })
                    .forEach(b => list.items.push({ ...b, side }));
            }
            byFinish.set(key, list);
        }
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-d.z, d.x)), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const { finish, items } of byFinish.values()) {
        if (!items.length) continue;
        const mesh = new THREE.InstancedMesh(claddingBox, reliefMaterial(finish), items.length);
        items.forEach((b, i) => {
            const c = facePoint(lines[b.side], axis, (b.u0 + b.u1) / 2 / length);
            p.set(c.x + d.nx * b.side * b.depth / 2, (b.y0 + b.y1) / 2, c.z + d.nz * b.side * b.depth / 2);
            s.set(b.u1 - b.u0, b.y1 - b.y0, b.depth);
            mesh.setMatrixAt(i, m.compose(p, q, s));
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { kind: 'CLADDING' };
        group.add(mesh);
    }
}

function finishMaterial(finish) {
    const key = finishKey(finish);
    let entry = finishMaterials.get(key);
    if (!entry) {
        const spec = MATERIALS[finish.id], canvas = spec.custom ? null : patternCanvas(finish);
        const material = new THREE.MeshStandardMaterial({ color: canvas || spec.custom ? 0xffffff : finish.color, roughness: spec.roughness, metalness: spec.metalness || 0.02, side: THREE.DoubleSide });
        if (!spec.custom) material.color.multiply(toneLift(finish.color));
        if (spec.custom) material.map = imageTexture(spec.image, 1 / spec.tile.width, 1 / spec.tile.height);
        if (canvas) {
            const { width, height } = patternTile(finish), map = new THREE.CanvasTexture(canvas);
            map.wrapS = map.wrapT = THREE.RepeatWrapping;
            map.repeat.set(1 / width, 1 / height); // współrzędne tekstury są wszędzie w metrach
            map.colorSpace = THREE.SRGBColorSpace;
            map.anisotropy = 8;
            material.map = map;
        }
        if (material.map) { // do eksportu: jednolity kolor (OBJ) i obraz jednego powtórzenia wzoru (GLB, USDZ)
            material.userData.plainColor = new THREE.Color(finish.color);
            material.userData.picture = { key, url: () => spec.custom ? spec.image : canvas.toDataURL('image/jpeg', 0.88) };
        }
        material.userData.shared = true;
        entry = { material };
        finishMaterials.set(key, entry);
    }
    entry.generation = sceneGeneration;
    return entry.material;
}

/** Tekstura z obrazu (dataUrl); powtarza się co 1/repeat metra. Po wczytaniu odświeża obraz. */
function imageTexture(dataUrl, repeatX = 1, repeatY = 1) {
    const map = new THREE.TextureLoader().load(dataUrl, () => { invalidateShadows(); wakeRenderer(); });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
}

function evictFinishes() {
    for (const [key, { material, generation }] of finishMaterials) {
        if (finishMaterials.size <= MAX_FINISHES) return;
        if (generation === sceneGeneration) continue;
        material.map?.dispose();
        material.dispose();
        finishMaterials.delete(key);
    }
}

/** Kafel wzoru jako obraz albo null dla materiału gładkiego. pxPerMeter: najwyższa gęstość obrazu. */
function patternCanvas(finish, pxPerMeter = 512, maxSize = 1024) {
    const tile = patternTile(finish);
    if (!tile) return null;
    const scale = Math.min(pxPerMeter, maxSize / Math.max(tile.width, tile.height)), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = Math.round(tile.width * scale);
    canvas.height = Math.round(tile.height * scale);
    const base = new THREE.Color().setStyle(finish.color, THREE.LinearSRGBColorSpace);
    const shaded = k => `rgb(${[base.r, base.g, base.b].map(v => Math.round(Math.max(0, Math.min(1, v * k)) * 255)).join()})`;
    ctx.fillStyle = tile.jointColor ? new THREE.Color(tile.jointColor).getStyle() : shaded(tile.joint);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const sx = canvas.width / tile.width, sy = canvas.height / tile.height, isFlat = isGrainFlat(finish);
    tile.cells.forEach((c, i) => {
        const x = c.x * sx, y = canvas.height - (c.y + c.h) * sy, w = c.w * sx, h = c.h * sy;
        if (c.part === 'grain') { // ziarna żwiru, kawałki kory i źdźbła, lekko obrócone i powtórzone na krawędziach kafla
            ctx.fillStyle = shaded(c.shade);
            const turn = (i * 2.399963) % Math.PI, reach = Math.max(w, h);
            for (const dx of [-canvas.width, 0, canvas.width]) for (const dy of [-canvas.height, 0, canvas.height]) {
                const cx = x + w / 2 + dx, cy = y + h / 2 + dy;
                if (cx < -reach || cy < -reach || cx > canvas.width + reach || cy > canvas.height + reach) continue;
                ctx.beginPath();
                ctx.ellipse(cx, cy, w / 2, h / 2, turn, 0, 2 * Math.PI);
                ctx.fill();
            }
            return;
        }
        ctx.fillStyle = c.part === 'edge' ? `rgba(0, 0, 0, ${1 - c.shade})` : c.part === 'light' ? `rgba(255, 255, 255, ${c.shade - 1})` : shaded(c.shade);
        ctx.fillRect(x, y, w, h);
        if (c.part !== 'wood' || scale < 100) return;
        // Słoje: cienkie pasy wzdłuż deski, zawsze takie same dla tej samej deski
        const across = isFlat ? h : w, count = Math.round(across / 3), key = Math.round(c.shade * 1e6);
        for (let k = 0; k < count; k++) {
            const r = Math.abs(Math.sin(key + k * 78.233) * 43758.5453) % 1, at = (k + r) / count * across, size = 0.6 + r * 1.6;
            if (at + size > across) continue;
            ctx.fillStyle = k % 3 ? `rgba(40, 20, 5, ${0.05 + r * 0.13})` : `rgba(255, 235, 205, ${0.04 + r * 0.08})`;
            if (isFlat) ctx.fillRect(x, y + at, w, size); else ctx.fillRect(x + at, y, size, h);
        }
    });
    return canvas;
}

/** Pokój w tym miejscu; przez pustkę w stropie sięga do pokoju piętro niżej. */
function roomPlace(floorIdx, x, z) {
    const floor = projectData.floors[floorIdx];
    if (!floor) return null;
    const rooms = getRooms(floorIdx), index = rooms.findIndex(r => polygonContains(r.outline, x, z));
    if (index >= 0) return { key: `${floorIdx}:${index}`, kind: 'ROOM', floorIdx, room: rooms[index] };
    const isVoid = (floor.slabOpenings || []).some(h => x > Math.min(h.x0, h.x1) && x < Math.max(h.x0, h.x1) && z > Math.min(h.z0, h.z1) && z < Math.max(h.z0, h.z1));
    if (isVoid) return roomPlace(floorIdx - 1, x, z);
    // Ściany przy schodach i nad nimi należą do pokoju, z którego się na nie wchodzi
    const stair = [...(floor.stairs || []), ...(projectData.floors[floorIdx - 1]?.stairs || [])].find(s => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1);
    if (!stair) return null;
    const { x0, z0, x1, z1 } = stair, out = 0.1;
    for (const [px, pz] of [[x0 - out, (z0 + z1) / 2], [x1 + out, (z0 + z1) / 2], [(x0 + x1) / 2, z0 - out], [(x0 + x1) / 2, z1 + out]]) {
        const i = rooms.findIndex(r => polygonContains(r.outline, px, pz));
        if (i >= 0) return { key: `${floorIdx}:${i}`, kind: 'ROOM', floorIdx, room: rooms[i] };
    }
    return null;
}

const wallDirection = wall => {
    const length = dist2D(wall.start, wall.end) || 1, x = (wall.end.x - wall.start.x) / length, z = (wall.end.z - wall.start.z) / length;
    return { length, x, z, nx: -z, nz: x }; // strona 1 to lico „left”
};

let isPlainScene = false; // rysunek przekroju nie potrzebuje podziału ścian na materiały
let reliefInPlain = false; // krawędzie elewacji: okładziny z bryłą, gzymsy i detale także na scenie bez materiałów

/** Wykończenie obu stron ściany: { elevation, spans: { 1: [...], -1: [...] }, fields }, gdzie odcinek ma { u0, u1, place, finish, own }. */
function wallPaint(floorIdx, wall) {
    const floor = projectData.floors[floorIdx], d = wallDirection(wall), others = floor.walls.filter(w => w !== wall), half = wall.thickness / 2;
    const footprint = storeyOutline(floor);
    const corners = [
        ...projectData.floors.slice(0, floorIdx + 1).flatMap((f, i) => i === floorIdx || floor.slabOpenings?.length ? getRooms(i).flatMap(r => r.outline) : []),
        ...others.flatMap(w => { const o = wallDirection(w), h = w.thickness / 2; return [w.start, w.end].flatMap(p => [1, -1].map(s => [p.x + o.nx * h * s, p.z + o.nz * h * s])); })
    ];
    const cuts = corners.map(([x, z]) => [x - wall.start.x, z - wall.start.z]).filter(([x, z]) => Math.abs(x * d.nx + z * d.nz) < half + 0.35).map(([x, z]) => x * d.x + z * d.z);
    const spans = {};
    for (const side of [1, -1]) {
        const placeAt = u => {
            const x = wall.start.x + d.x * u + d.nx * side * (half + 0.06), z = wall.start.z + d.z * u + d.nz * side * (half + 0.06);
            if (insideWall(others, x, z)) return null;
            // Lico bywa cofnięte względem obrysu pokoju albo pustki, więc drugi pomiar jest dalej od ściany
            return roomPlace(floorIdx, x, z) || roomPlace(floorIdx, x + d.nx * side * 0.14, z + d.nz * side * 0.14) || (footprint.contains(x, z) ? { key: 'wnętrze', kind: 'INNER' } : { key: 'elewacja', kind: 'FACADE', floorIdx });
        };
        spans[side] = sideSpans(d.length, cuts, placeAt);
        // Wąski pasek przy narożniku, którego nie obejmuje obrys pokoju, należy do sąsiedniego pokoju
        spans[side].forEach((span, i, all) => {
            if (span.place?.kind !== 'INNER' || Math.min(d.length, span.u1) - Math.max(0, span.u0) > 0.6) return;
            const near = [all[i - 1]?.place, all[i + 1]?.place].filter(p => p && p.kind !== 'INNER');
            span.place = near.find(p => p.kind === 'ROOM') || near[0] || span.place;
        });
        for (const span of spans[side]) {
            const { place } = span;
            if (!place) continue;
            span.own = (wall.finishes || []).findLast(f => f.side === side && f.at >= span.u0 && f.at <= span.u1);
            span.finish = readFinish(span.own?.finish, place.kind === 'FACADE' ? 'facade' : 'walls')
                || (place.kind === 'FACADE' ? facadeFinish(floorIdx) : place.kind === 'ROOM' ? roomFinish(place.floorIdx, place.room, 'walls') : houseFinish('walls'));
        }
        // Miejsce zasłonięte inną ścianą dostaje materiał sąsiada, żeby nie dzielić bryły bez potrzeby
        spans[side].forEach((span, i, all) => { span.finish ||= all[i - 1]?.finish || all.slice(i).find(s => s.finish)?.finish || houseFinish('walls'); });
    }
    return { elevation: floor.elevationY, spans, fields: readFields(wall.fields) };
}

const readFields = fields => {
    const read = (fields || []).map(field => ({ ...field, source: field, finish: readFinish(field.finish) })).filter(f => f.finish);
    return { 1: read.filter(f => f.side === 1), [-1]: read.filter(f => f.side === -1) };
};

/** Przednia ścianka lukarny: na zewnątrz elewacja albo własny materiał lukarny, w środku ściany. */
function dormerPaint(own, wall, base) {
    const { dormer, parent } = own, d = wallDirection(wall), near = pointOnRoof(parent, dormer.side, dormer.along, dormer.setback - 1);
    const out = (near.x - wall.start.x) * d.nx + (near.z - wall.start.z) * d.nz > 0 ? 1 : -1;
    const whole = (place, finish) => [{ u0: -Infinity, u1: Infinity, place, finish }];
    return {
        elevation: base, out, fields: readFields(dormer.fields),
        spans: { [out]: whole({ key: 'lukarna', kind: 'DORMER', dormer }, dormerFinish(dormer)), [-out]: whole({ key: 'wnętrze', kind: 'INNER' }, houseFinish('walls')) }
    };
}
const dormerFinish = dormer => readFinish(dormer.finish, 'facade') || facadeFinish(projectData.floors.length - 1);

/** Prostopadłościan ze współrzędnymi tekstury w metrach. */
const metricBox = (w, h, d) => cachedGeometry(`metry ${w} ${h} ${d}`, () => {
    const geom = new THREE.BoxGeometry(w, h, d), { position, normal, uv } = geom.attributes;
    for (let i = 0; i < position.count; i++) {
        const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
        if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, x, z); else uv.setXY(i, Math.abs(normal.getX(i)) > 0.5 ? z : x, y);
    }
    return geom;
});

/** Bryła z płaskich wielokątów pogrupowanych według materiału; kolejność grup jest w materials. */
function groupedMesh(polygons) {
    const groups = new Map(), pos = [], uvs = [];
    for (const { points, uv, material } of polygons) {
        const base = pos.length / 3, index = groups.get(material) || [];
        points.forEach((p, i) => { pos.push(p.x, p.y, p.z); uvs.push(...uv[i]); });
        for (let i = 1; i + 1 < points.length; i++) index.push(base, base + i, base + i + 1);
        groups.set(material, index);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    let from = 0;
    [...groups.values()].forEach((index, i) => { geom.addGroup(from, index.length, i); from += index.length; });
    geom.setIndex([...groups.values()].flat());
    geom.computeVertexNormals();
    return new THREE.Mesh(reuseGeometry(geom), [...groups.keys()]);
}

/** Podłogi pokoi z innym materiałem niż w całym domu, 3 mm nad płytą, oraz pasy w przejściach między nimi. */
function addRoomFloors(floorIdx, footprint, floorGroup) {
    const floor = projectData.floors[floorIdx];
    if (!floor.finishes?.rooms?.length) return;
    const common = finishKey(houseFinish('floors')), polygons = [];
    const add = (outline, finish, pattern) => {
        const triangles = THREE.ShapeUtils.triangulateShape(outline.map(([x, z]) => new THREE.Vector2(x, z)), []), material = finishMaterial(finish);
        for (const t of triangles) {
            const corners = t.map(i => outline[i]);
            for (const r of footprint.rects) {
                const part = clipToRect(corners, { u0: r.x0, u1: r.x1, y0: r.z0, y1: r.z1 });
                if (!part) continue;
                const isClockwise = part.reduce((s, p, i) => { const q = part[(i + 1) % part.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0;
                const points = isClockwise ? [...part].reverse() : part;
                polygons.push({ points: points.map(([x, z]) => ({ x, y: 0.003, z })), uv: points.map(pattern), material });
            }
        }
    };
    const rooms = getRooms(floorIdx);
    rooms.forEach(room => {
        const finish = roomFinish(floorIdx, room, 'floors');
        const entry = roomEntry(floorIdx, room);
        if (finishKey(finish) !== common || (entry?.floors && entry.floorStart)) add(room.outline, finish, floorPattern(floorIdx, room));
    });
    for (const wall of floor.walls) {
        const d = wallDirection(wall), half = wall.thickness / 2;
        for (const op of (wall.openings || []).filter(o => o.type === 'DOOR' && o.sill < 0.05)) {
            const at = (u, v) => [wall.start.x + d.x * u + d.nx * v, wall.start.z + d.z * u + d.nz * v];
            const near = [1, -1].map(s => rooms.find(r => polygonContains(r.outline, ...at(op.dist, s * (half + 0.1))))), sides = near.map(r => r && roomFinish(floorIdx, r, 'floors'));
            if (!sides[0] || !sides[1] || sides.some(f => finishKey(f) === common)) continue;
            const [a, b] = [op.dist - op.width / 2, op.dist + op.width / 2];
            add([at(a, -half), at(b, -half), at(b, half), at(a, half)], sides[0], floorPattern(floorIdx, near[0]));
        }
    }
    if (!polygons.length) return;
    const mesh = groupedMesh(polygons);
    mesh.receiveShadow = true;
    mesh.userData = { kind: 'FLOOR', floorIdx };
    floorGroup.add(mesh);
}

// ---- Wnętrze: listwy i sufit podwieszany (projectData.interior dla domu, interior przy pokoju w floor.finishes.rooms) ----
const roomInterior = (floorIdx, room) => readInterior(projectData.interior, roomEntry(floorIdx, room)?.interior);
const interiorMaterials = new Map();
function interiorMaterial(color, glow = false) {
    const key = `${color}|${glow}`;
    let material = interiorMaterials.get(key);
    if (!material) {
        material = glow ? new THREE.MeshBasicMaterial({ color: 0xfff1d0 }) : new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
        if (!glow) material.color.multiply(toneLift(color));
        material.userData.shared = true;
        interiorMaterials.set(key, material);
    }
    return material;
}

/** Przejścia na poziomie podłogi (drzwi, bramy, drzwi tarasowe) jako przerwy w listwach. */
function floorGaps(floor) {
    return floor.walls.flatMap(wall => {
        const d = wallDirection(wall);
        return (wall.openings || []).filter(o => o.sill < 0.05).map(o => ({ x: wall.start.x + d.x * o.dist, z: wall.start.z + d.z * o.dist, width: o.width }));
    });
}

/** Okna kondygnacji jako { x, z, width, sill } na osi ściany (boazeria kończy się pod nimi na parapecie). */
function floorWindows(floor) {
    return floor.walls.flatMap(wall => {
        const d = wallDirection(wall);
        return (wall.openings || []).filter(o => o.sill >= 0.05).map(o => ({ x: wall.start.x + d.x * o.dist, z: wall.start.z + d.z * o.dist, width: o.width, sill: o.sill }));
    });
}

/** Boazeria pokoju jako elementy listew. */
const roomWainscot = (floor, { set, runs }) => wainscotItems(runs, { height: set.wainscot, style: set.panel, base: set.base, windows: floorWindows(floor), reach: Math.max(...floor.walls.map(w => w.thickness), 0.1) / 2 + 0.1 });

/** Listwy każdego pokoju danej kondygnacji: [{ room, set, runs }]. */
function roomMouldings(floorIdx) {
    const floor = projectData.floors[floorIdx], gaps = floorGaps(floor);
    return getRooms(floorIdx).filter(r => !r.unlisted).map(room => ({ room, set: roomInterior(floorIdx, room), runs: baseboardRuns(room.outline, gaps, Math.max(...floor.walls.map(w => w.thickness), 0.1) / 2 + 0.1) }));
}

function addInterior(floorIdx, floorGroup) {
    const floor = projectData.floors[floorIdx];
    const underSlopes = floorIdx === projectData.floors.length - 1 && (projectData.roofs || []).some(isPitched);
    const height = floor.defaultHeight, byColor = new Map();
    const strip = (color, glow, item) => { const key = `${color}|${glow}`; (byColor.get(key) || byColor.set(key, { color, glow, items: [] }).get(key)).items.push(item); };
    for (const mouldings of roomMouldings(floorIdx)) {
        const { room, set, runs } = mouldings;
        if (set.wainscot > 0) roomWainscot(floor, mouldings).forEach(item => strip(set.panelColor, false, item));
        if (set.beams > 0 && !underSlopes && isWalkthroughFPP) { // z góry zasłaniałyby pokój, jak sufit podwieszany
            const below = height - set.drop;
            for (const b of ceilingBeams(room.outline, set.beams)) {
                const dx = b.b[0] - b.a[0], dz = b.b[1] - b.a[1], ux = dx / b.length, uz = dz / b.length;
                // Belka 12 × 16 cm: odcinek przesunięty o pół szerokości, bo strip stawia element przed linią
                const r = { a: [b.a[0] + uz * 0.06, b.a[1] - ux * 0.06], b: [b.b[0] + uz * 0.06, b.b[1] - ux * 0.06], nx: -uz, nz: ux, length: b.length };
                strip(set.beamColor, false, { r, y0: below - 0.16, y1: below, depth: 0.12 });
            }
        }
        for (const r of runs) {
            if (set.base > 0) strip(set.color, false, { r, y0: 0, y1: set.base, depth: 0.015 });
            if (set.crown > 0 && !underSlopes) {
                const y1 = height - set.drop; // pod płytą albo pasem sufitu podwieszanego
                strip(set.color, false, { r, y0: y1 - set.crown, y1, depth: set.crown * 0.6 });
            }
        }
        // Sufit podwieszany tylko w spacerze: z góry zasłaniałby pokój
        if (set.drop > 0 && !underSlopes && isWalkthroughFPP) addDroppedCeiling(room, set, height, floorGroup);
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const { color, glow, items } of byColor.values()) {
        const mesh = new THREE.InstancedMesh(claddingBox, interiorMaterial(color, glow), items.length);
        items.forEach(({ r, y0, y1, depth }, i) => {
            const dx = r.b[0] - r.a[0], dz = r.b[1] - r.a[1];
            q.setFromAxisAngle(up, Math.atan2(-dz, dx));
            p.set((r.a[0] + r.b[0]) / 2 + r.nx * depth / 2, (y0 + y1) / 2, (r.a[1] + r.b[1]) / 2 + r.nz * depth / 2);
            mesh.setMatrixAt(i, m.compose(p, q, s.set(r.length, y1 - y0, depth)));
        });
        mesh.receiveShadow = true;
        mesh.userData = { kind: 'MOULDING' };
        floorGroup.add(mesh);
    }
}

/** Płyta sufitu obniżonego o drop; z LED obniżony jest tylko pas przy ścianach, a w jego krawędzi świeci taśma. */
function addDroppedCeiling(room, set, height, floorGroup) {
    const shape = new THREE.Shape(room.outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    const inner = set.led ? insetOutline(room.outline, 0.4) : null;
    if (inner) shape.holes.push(new THREE.Path(inner.map(([x, z]) => new THREE.Vector2(x, -z))));
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
    geometry.rotateX(-Math.PI / 2); // kształt w (x, -z) leży w płaszczyźnie poziomej
    const mesh = new THREE.Mesh(geometry, interiorMaterial(set.color));
    mesh.position.y = height - set.drop - 0.03;
    mesh.receiveShadow = true;
    mesh.userData = { kind: 'CEILING' };
    floorGroup.add(mesh);
    if (!inner) return;
    // Taśma LED na wewnętrznej krawędzi pasa i opaska wnęki do spodu stropu
    const runs = baseboardRuns(inner);
    for (const r of runs) {
        const dx = r.b[0] - r.a[0], dz = r.b[1] - r.a[1], angle = Math.atan2(-dz, dx);
        const add = (h, depth, y, offset, material) => {
            const box = new THREE.Mesh(claddingBox, material);
            box.scale.set(r.length, h, depth);
            box.rotation.y = angle;
            box.position.set((r.a[0] + r.b[0]) / 2 - r.nx * offset, y, (r.a[1] + r.b[1]) / 2 - r.nz * offset);
            floorGroup.add(box);
        };
        add(set.drop, 0.02, height - set.drop / 2, 0.01, interiorMaterial(set.color)); // ścianka wnęki
        add(0.012, 0.015, height - set.drop + 0.006, 0.03, interiorMaterial(set.color, true)); // taśma
    }
}

async function editInterior() {
    const floorIdx = projectData.activeFloorIndex, floor = projectData.floors[floorIdx], rooms = getRooms(floorIdx).filter(r => !r.unlisted);
    const roomName = r => [r.number, r.name].filter(Boolean).join(' ') || 'pokój bez nazwy';
    const house = readInterior(projectData.interior);
    const values = await askValues(`Listwy i sufit (${floor.name})`, [
        { id: 'where', label: 'Dotyczy', value: 'house', options: [['house', 'cały dom'], ...rooms.map((r, i) => [String(i), roomName(r)])] },
        { id: 'base', label: 'Listwa przypodłogowa [cm] (0 = bez)', value: Math.round(house.base * 100), step: 1, min: 0, max: 30 },
        { id: 'crown', label: 'Listwa sufitowa [cm] (0 = bez)', value: Math.round(house.crown * 100), step: 1, min: 0, max: 30 },
        { id: 'drop', label: 'Obniżenie sufitu [cm] (0 = bez)', value: Math.round(house.drop * 100), step: 1, min: 0, max: 60 },
        { id: 'led', label: 'Wnęka LED przy ścianach', value: house.led ? 'yes' : 'no', options: [['no', 'nie'], ['yes', 'tak']] },
        { id: 'color', label: 'Kolor listew i sufitu', value: house.color, type: 'color' },
        { id: 'wainscot', label: 'Boazeria: wysokość [cm] (0 = bez)', value: Math.round(house.wainscot * 100), step: 5, min: 0, max: 180 },
        { id: 'panel', label: 'Boazeria: rodzaj', value: house.panel, options: Object.entries(PANEL_STYLES) },
        { id: 'panelColor', label: 'Kolor boazerii', value: house.panelColor, type: 'color' },
        { id: 'beams', label: 'Belki sufitowe: rozstaw [cm] (0 = bez)', value: Math.round(house.beams * 100), step: 10, min: 0, max: 300 },
        { id: 'beamColor', label: 'Kolor belek', value: house.beamColor, type: 'color' }
    ]);
    if (!values) return;
    const set = readInterior({
        base: values.base / 100, crown: values.crown / 100, drop: values.drop / 100, led: values.led === 'yes', color: String(values.color || '').trim(),
        wainscot: values.wainscot / 100, panel: values.panel, panelColor: String(values.panelColor || '').trim(), beams: values.beams / 100, beamColor: String(values.beamColor || '').trim()
    });
    const room = values.where === 'house' ? null : rooms[Number(values.where)];
    executeWithUndo(room ? `Listwy i sufit: ${roomName(room)}` : 'Listwy i sufit', () => {
        if (room) {
            const finishes = floor.finishes ||= {}, list = finishes.rooms ||= [];
            let entry = roomEntry(floorIdx, room);
            if (!entry) { const { x, z } = labelPlace(room.outline); list.push(entry = { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 }); }
            entry.interior = set;
        } else {
            projectData.interior = set;
            // Ustawienie domu zastępuje wyjątki pokoi
            for (const f of projectData.floors) if (f.finishes?.rooms) f.finishes.rooms = f.finishes.rooms.filter(r => (delete r.interior, r.floors || r.walls));
        }
    });
    const total = projectData.floors.reduce((sum, f, i) => sum + roomMouldings(i).reduce((s, m) => s + (m.set.base > 0 ? runsLength(m.runs) : 0), 0), 0);
    setTelemetry(`Listwy i sufit${room ? ` (${roomName(room)})` : ''}: listwy przypodłogowe w domu ${total.toFixed(1).replace('.', ',')} m${set.drop ? `, sufit obniżony o ${values.drop} cm (widoczny w spacerze)` : ''}.`);
}

/** Sufit pod połacią, gdy spód dachu ma na zewnątrz własny materiał. */
function roofCeiling(roof, pieces) {
    if (!projectData.finishes?.trim || isPlainScene) return null;
    const floor = projectData.floors.findLast(f => f.elevationY < (roof.parent || roof).eave - 0.5);
    if (!floor) return null;
    const polygons = pieces.flatMap(piece => storeyOutline(floor).rects.flatMap(r => {
        const part = clipToRect(piece.polygon.map(p => [p.x, p.z]), { u0: r.x0, u1: r.x1, y0: r.z0, y1: r.z1 });
        return part ? [{ points: part.map(([x, z]) => ({ x, y: heightOn(piece, x, z) - piece.vt - 0.003, z })), uv: part, material: MAT.roofEdge }] : [];
    }));
    if (!polygons.length) return null;
    const mesh = groupedMesh(polygons);
    mesh.receiveShadow = true;
    mesh.userData = { kind: 'CEILING' };
    return mesh;
}

/** Powierzchnie materiałów; ściany i podłogi tylko w pokojach wliczanych do statystyk. */
function getMaterialReport() {
    const entries = [], add = (place, finish, amount, unit = 'm²') => entries.push({ place, finish, amount, unit });
    const addWall = (wall, miter, shape, paint, inGround = false) => wallPieces(wall, miter, shape, paint).forEach(({ points, finish, place }) => {
        if (!place || place.kind === 'INNER' || place.room?.unlisted || (inGround && place.kind === 'FACADE')) return; // pas nad ziemią jest w cokole
        const normal = new THREE.Vector3(), v = p => new THREE.Vector3(p.x, p.y, p.z), origin = v(points[0]);
        for (let i = 1; i + 1 < points.length; i++) normal.add(v(points[i]).sub(origin).cross(v(points[i + 1]).sub(origin)));
        add(place.kind === 'ROOM' ? 'walls' : 'facade', finish, normal.length() / 2);
    });
    const base = currentPlinth();
    if (base.height) add('plinth', houseFinish('plinth'), plinthArea(storeyOutline(projectData.floors[base.index]).edges, base));
    projectData.floors.forEach((floor, floorIdx) => {
        const miters = solveWallMiters(floor.walls);
        for (const wall of floor.walls) {
            const miter = miters.get(wall.id);
            if (miter) addWall(wall, miter, computeWallShape(wall, miter, floor), wallPaint(floorIdx, wall), isInGround(floorIdx));
            for (const op of wall.openings || []) add(OPENING_PLACES[op.type], openingFinish(op), 1, 'szt.');
        }
        if (floorIdx > 0) {
            for (const { points, finish } of (slabBands(floorIdx) || []).flatMap(cell => bandPieces(cell))) {
                const [o, ...rest] = points; // pas jest pionowy, więc pole liczy się z odległości poziomej i wysokości
                const flat = rest.map(p => [(p.x - o.x) + (p.z - o.z), p.y - o.y]);
                add('facade', finish, Math.abs(flat.slice(1).reduce((s, q, i) => s + flat[i][0] * q[1] - q[0] * flat[i][1], 0)) / 2);
            }
        }
        for (const c of floor.columns || []) {
            const finish = columnFinish(c), w = c.width || 0.3;
            if (finish) add('columns', finish, (c.round ? Math.PI * w : 2 * (w + (c.depth || w))) * (c.height || floor.defaultHeight));
        }
        for (const furn of floor.furnitures || []) { // fronty z własnego materiału; zwykły kolor frontu nie jest materiałem do kupienia
            const handles = hasHandles(furn.assetId) ? frontHandles(furn.assetId, furn.customSize || CATALOG_ITEMS[furn.assetId].size, furn.handle).length : 0;
            if (handles) entries.push({ place: 'handles', label: `${HANDLES[furn.handle]}, ${(HANDLE_COLORS[furn.handleColor] || HANDLE_COLORS.inox)[0].toLowerCase()}`, amount: handles, unit: 'szt.' });
            const finish = MATERIALS[furn.front]?.custom && readFinish({ id: furn.front }), size = furn.customSize || CATALOG_ITEMS[furn.assetId]?.size;
            if (!finish || !size) continue;
            const area = (furnitureParts(furn.assetId, size, furn.wardrobe) || []).filter(p => p.mat === 'front')
                .reduce((s, p) => { const [a, b] = [p.w, p.h, p.d].sort((x, y) => y - x); return s + a * b; }, 0);
            if (area) add('fronts', finish, area);
        }
        for (const room of getRooms(floorIdx).filter(r => !r.unlisted)) add('floors', roomFinish(floorIdx, room, 'floors'), room.area);
        const underSlopes = floorIdx === projectData.floors.length - 1 && (projectData.roofs || []).some(isPitched);
        for (const m of roomMouldings(floorIdx)) {
            const length = runsLength(m.runs), cm = v => Math.round(v * 100);
            if (m.set.base > 0) entries.push({ place: 'mouldings', label: `Przypodłogowa ${cm(m.set.base)} cm`, amount: length, unit: 'm' });
            if (m.set.crown > 0 && !underSlopes) entries.push({ place: 'mouldings', label: `Sufitowa ${cm(m.set.crown)} cm`, amount: length, unit: 'm' });
            if (m.set.wainscot > 0) {
                const panels = roomWainscot(floor, m).filter(i => i.depth === 0.012); // pełne płyty; przy ramkach liczy się pas ściany pod listwą
                const area = m.set.panel === 'BOARD' ? panels.reduce((s, i) => s + i.r.length * (i.y1 - i.y0), 0) : length * m.set.wainscot;
                entries.push({ place: 'wainscot', label: `${m.set.panel === 'BOARD' ? 'Pełna' : 'Z ramkami'}, do ${cm(m.set.wainscot)} cm`, amount: area, unit: 'm²' });
            }
            if (m.set.beams > 0 && !underSlopes) entries.push({ place: 'beams', label: `12 × 16 cm co ${cm(m.set.beams)} cm`, amount: ceilingBeams(m.room.outline, m.set.beams).reduce((s, b) => s + b.length, 0), unit: 'm' });
        }
    });
    for (const { area, size, kerbLength } of getPavingLayout()) {
        add('paving', pavingFinish(area), size);
        add('kerb', houseFinish('kerb'), kerbLength, 'm');
    }
    for (const area of pavingAreas().filter(isFence)) {
        const { length, posts, gates, wickets } = fenceReport([area]), finish = pavingFinish(area);
        add('fence', finish, length, 'm');
        add('fencePosts', finish, posts, 'szt.');
        add('fenceGates', finish, gates, 'szt.');
        add('fenceWickets', finish, wickets, 'szt.');
    }
    for (const { own, solid } of gableFrames()) add('facade', frameFinish(own), solid.area);
    const canopies = projectData.floors.flatMap(floorCanopies);
    for (const { canopy, width } of canopies) entries.push({ place: 'canopies', label: `${width.toFixed(2)} × ${canopy.depth.toFixed(2)} m, ${finishName(canopyFinish(canopy))}`.replaceAll('.', ','), amount: 1, unit: 'szt.' });
    const roofs = expandRoofs(projectData.roofs || []);
    for (const piece of visibleRoofPieces(roofs)) add('roof', roofFinish(piece.roof), polygonArea(piece.polygon) * Math.hypot(1, piece.a, piece.b));
    for (const roof of roofs) {
        for (const win of roof.parent ? [] : roof.windows || []) add('frames', readFinish(win.finish, 'frames') || houseFinish('frames'), 1, 'szt.');
        if (!roof.parent) continue;
        for (const [outer] of dormerCheeks(roof)) {
            const [a, b, c] = outer.map(p => new THREE.Vector3(p.x, p.y, p.z));
            add('facade', dormerFinish(roof.dormer), b.sub(a).cross(c.sub(a)).length() / 2);
        }
        const front = dormerFront(roof.parent, roof.dormer);
        if (!front) continue;
        const miter = solveWallMiters([front.wall]).get(front.wall.id);
        addWall(front.wall, miter, computeWallShape(front.wall, miter, { elevationY: front.base }, currentRoofFaces, true), dormerPaint(roof, front.wall, front.base));
        add('frames', houseFinish('frames'), front.wall.openings.length, 'szt.');
    }
    return withTileCounts(materialReport(entries), entries);
}

/** Dopisuje do płytek przybliżoną liczbę sztuk i paczek (z zapasem na docinki). Obwód każdego kawałka szacowany jak dla kwadratu. */
function withTileCounts(report, entries) {
    const byName = new Map();
    for (const e of entries) {
        if (e.unit !== 'm²' || !e.finish || e.place === 'fronts') continue;
        const spec = MATERIALS[e.finish.id], size = spec?.layouts ? e.finish.size || spec.size : spec?.custom ? `${spec.tile.width * 100}x${spec.tile.height * 100}` : null;
        if (!size || !/^\d+(\.\d+)?x\d+(\.\d+)?$/.test(size)) continue;
        const key = `${e.place}|${finishName(e.finish)}`, sum = byName.get(key) || { size, finish: e.finish, area: 0, perimeter: 0 };
        sum.area += e.amount;
        sum.perimeter += 4 * Math.sqrt(Math.max(0, e.amount));
        byName.set(key, sum);
    }
    for (const group of report) for (const row of group.rows) {
        const sum = byName.get(`${group.place}|${row.name}`);
        if (!sum) continue;
        const [w, h] = sum.size.split('x').map(v => parseFloat(v) / 100);
        const joint = MATERIALS[sum.finish.id].custom ? customDefinitions.get(sum.finish.id)?.joint || 0 : sum.finish.joint ?? 2;
        const est = tileEstimate({ area: sum.area, perimeter: sum.perimeter, width: w, height: h, joint: sum.finish.joint ?? 2, layout: sum.finish.layout || 'GRID', packArea: packFor(sum.size) });
        if (est.tiles) row.name += ` — ok. ${est.tiles} szt.${est.packs ? `, ${countOf(est.packs, ['paczka', 'paczki', 'paczek'])}` : ''} (zapas ${est.wastePercent}%)${joint > 0 ? `, fuga ok. ${Math.ceil(est.jointLength)} mb` : ''}`;
    }
    return report;
}

/** Wysokość do pokonania: do podłogi następnego piętra, a bez niego do wysokości, na której powstanie. */
function stairHeight(floorIdx) {
    const floor = projectData.floors[floorIdx], above = projectData.floors[floorIdx + 1];
    return above ? above.elevationY - floor.elevationY : floor.defaultHeight + STOREY_GAP;
}

function createStair3D(stair, height, material = null, floor = null) {
    const group = new THREE.Group();
    const isSelected = selectedItem?.type === 'STAIR' && selectedItem.id === stair.id;
    const treads = stairTreads(stair, height);
    const rise = height / (treads.length + 1);
    const addPrism = (polygon, top, bottom, mat) => {
        const geom = new THREE.ExtrudeGeometry(new THREE.Shape(polygon.map(q => new THREE.Vector2(q.x, -q.z))), { depth: top - bottom, bevelEnabled: false });
        geom.rotateX(-Math.PI / 2);
        geom.translate(0, bottom, 0);
        const mesh = new THREE.Mesh(reuseGeometry(geom), material || mat);
        mesh.castShadow = mesh.receiveShadow = !material;
        group.add(mesh);
        if (!material) {
            group.add(new THREE.LineSegments(reuseGeometry(new THREE.EdgesGeometry(geom)), new THREE.LineBasicMaterial({ color: isSelected ? 0x1971c2 : 0x5c4326 })));
        }
    };
    const wood = isSelected ? MAT.wallSelected : MAT.doorWood;
    treads.forEach(({ polygon, y }) => {
        addPrism(polygon, y, y - 0.05, wood);
        if (!stair.open && stair.shape !== 'SPIRAL') addPrism(polygon, y - 0.05, Math.max(0, y - rise - 0.18), isSelected ? MAT.wallSelected : MAT.concreteColumn);
    });
    const metal = isSelected ? MAT.wallSelected : finishMaterial(houseFinish('frames'));
    if (stair.shape === 'SPIRAL') {
        const { core } = spiralLayout(stair), cx = (stair.x0 + stair.x1) / 2, cz = (stair.z0 + stair.z1) / 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(core * 0.8, core * 0.8, height + 0.9, 20), material || metal);
        post.position.set(cx, (height + 0.9) / 2, cz);
        post.castShadow = !material;
        group.add(post);
    }
    if (!material && stair.rail !== false) addStairRail(stair, height, floor, group, metal);

    // Linia biegu ze strzałką w górę, jak na rzucie
    const centre = poly => new THREE.Vector3(poly.reduce((s, q) => s + q.x, 0) / poly.length, height + 0.05, poly.reduce((s, q) => s + q.z, 0) / poly.length);
    const path = treads.map(tr => centre(tr.polygon));
    if (!material && path.length > 1) {
        const tip = path[path.length - 1], back = tip.clone().sub(path[path.length - 2]).normalize().multiplyScalar(-0.22);
        const side = new THREE.Vector3(-back.z, 0, back.x).multiplyScalar(0.6);
        path.push(tip.clone().add(back).add(side), tip, tip.clone().add(back).sub(side));
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path), new THREE.LineBasicMaterial({ color: 0xe8590c, depthTest: false }));
        line.renderOrder = 5;
        line.userData.planOnly = true;
        planOnlyLines.push(line);
        group.add(line);
    }
    return group;
}

/**
 * Odcinki balustrad wokół otworów w stropie piętra floorIdx: antresole (slabOpenings bez rail: false) oraz otwory
 * schodów z piętra niżej (bez rail: false), z przerwą na wyjście ze schodów. [{ isX, line, from, to }], 5 cm od krawędzi.
 */
function voidRailEdges(floorIdx) {
    const floor = projectData.floors[floorIdx], inset = 0.05, out = [];
    const rectOf = h => ({ x0: Math.min(h.x0, h.x1), z0: Math.min(h.z0, h.z1), x1: Math.max(h.x0, h.x1), z1: Math.max(h.z0, h.z1) });
    const holes = [
        ...(floor.slabOpenings || []).filter(h => h.rail !== false).map(h => ({ rect: rectOf(h), gap: null })),
        ...(floorIdx > 0 ? projectData.floors[floorIdx - 1].stairs || [] : []).filter(s => s.rail !== false).map(s => ({ rect: rectOf(s), gap: stairExit(s, stairHeight(floorIdx - 1)) }))
    ];
    for (const { rect, gap } of holes) {
        for (const edge of railingEdges(rect, floor.walls)) {
            const isX = edge.side === 'N' || edge.side === 'S', line = { N: rect.z0 - inset, S: rect.z1 + inset, W: rect.x0 - inset, E: rect.x1 + inset }[edge.side];
            let parts = [[isX ? edge.x0 : edge.z0, isX ? edge.x1 : edge.z1]];
            if (gap?.side === edge.side) parts = parts.flatMap(([a, b]) => [[a, Math.min(b, gap.from)], [Math.max(a, gap.to), b]]);
            parts.filter(([a, b]) => b - a > 0.1).forEach(([from, to]) => out.push({ isX, line, from, to }));
        }
    }
    return out;
}

/** Balustrada 1,1 m wokół otworów w stropie i nad schodami z piętra niżej; przy schodach kręconych także płyta dookoła okrągłego otworu. */
function addVoidRails(floorIdx, floorGroup) {
    const metal = finishMaterial(houseFinish('frames')), HEIGHT = 1.1, size = 0.04;
    const box = (w, h, d, x, y, z) => { const mesh = new THREE.Mesh(boxGeometry(w, h, d), metal); mesh.position.set(x, y, z); mesh.castShadow = true; floorGroup.add(mesh); };
    for (const { isX, line, from, to } of voidRailEdges(floorIdx)) {
        const length = to - from, mid = (from + to) / 2;
        const bar = (len, bh, d, along, y) => isX ? box(len, bh, d, along, y, line) : box(d, bh, len, line, y, along);
        bar(length + size, size, size + 0.01, mid, HEIGHT - size / 2);
        const posts = Math.max(1, Math.ceil(length / 1.2));
        for (let i = 0; i <= posts; i++) bar(size, HEIGHT - size, size, from + length * i / posts, (HEIGHT - size) / 2);
        const count = Math.max(1, Math.round((HEIGHT - size) / 0.11) - 1);
        for (let i = 1; i <= count; i++) bar(length, 0.016, 0.016, mid, (HEIGHT - size) * i / (count + 1));
    }
    // Otwór nad schodami kręconymi jest prostokątem w siatce stropu: narożniki poza kołem wypełnia płyta
    const thickness = slabThickness(projectData.floors, floorIdx), top = finishMaterial(houseFinish('floors'));
    for (const s of (floorIdx > 0 ? projectData.floors[floorIdx - 1].stairs || [] : []).filter(s => s.shape === 'SPIRAL')) {
        const x0 = Math.min(s.x0, s.x1), x1 = Math.max(s.x0, s.x1), z0 = Math.min(s.z0, s.z1), z1 = Math.max(s.z0, s.z1), r = Math.min(x1 - x0, z1 - z0) / 2;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, shapes = [];
        // Cztery narożniki: od środka jednego boku przez róg do środka drugiego i łukiem z powrotem (w układzie kształtu y = -z)
        [[x1, z0], [x0, z0], [x0, z1], [x1, z1]].forEach(([x, z], k) => {
            const a0 = k * Math.PI / 2, a1 = a0 + Math.PI / 2, shape = new THREE.Shape();
            shape.moveTo(cx + Math.cos(a0) * (x1 - x0) / 2, -cz + Math.sin(a0) * (z1 - z0) / 2);
            shape.lineTo(x, -z);
            shape.lineTo(cx + Math.cos(a1) * (x1 - x0) / 2, -cz + Math.sin(a1) * (z1 - z0) / 2);
            shape.absarc(cx, -cz, r, a1, a0, true);
            shapes.push(shape);
        });
        const geom = new THREE.ExtrudeGeometry(shapes, { depth: thickness, bevelEnabled: false, curveSegments: 16 });
        geom.rotateX(-Math.PI / 2);
        geom.translate(0, -thickness, 0);
        const mesh = new THREE.Mesh(geom, [top, MAT.concreteColumn]);
        mesh.receiveShadow = mesh.castShadow = true;
        floorGroup.add(mesh);
    }
}

/** Czy punkt leży na płycie dookoła okrągłego otworu nad schodami kręconymi z piętra niżej. */
function onSpiralSlab(floorIdx, x, z) {
    return (floorIdx > 0 ? projectData.floors[floorIdx - 1].stairs || [] : []).some(s => {
        if (s.shape !== 'SPIRAL') return false;
        const x0 = Math.min(s.x0, s.x1), x1 = Math.max(s.x0, s.x1), z0 = Math.min(s.z0, s.z1), z1 = Math.max(s.z0, s.z1);
        return x > x0 && x < x1 && z > z0 && z < z1 && Math.hypot(x - (x0 + x1) / 2, z - (z0 + z1) / 2) > Math.min(x1 - x0, z1 - z0) / 2 + 0.02;
    });
}

/** Ciągi słupków balustrady schodów (y względem podłogi piętra): boki wolne od ścian, dusza schodów L, obwód kręconych. */
function stairRailRuns(stair, height, floor) {
    const rect = { x0: Math.min(stair.x0, stair.x1), z0: Math.min(stair.z0, stair.z1), x1: Math.max(stair.x0, stair.x1), z1: Math.max(stair.z0, stair.z1) };
    const free = floor ? railingEdges(rect, floor.walls) : [];
    const isFree = p => p.side === 'ARC' || p.side === 'INNER' || free.some(e => e.side === p.side && (p.side === 'N' || p.side === 'S' ? p.x >= e.x0 - 1e-6 && p.x <= e.x1 + 1e-6 : p.z >= e.z0 - 1e-6 && p.z <= e.z1 + 1e-6));
    const inset = 0.05, cx = (rect.x0 + rect.x1) / 2, cz = (rect.z0 + rect.z1) / 2, runs = [], open = new Map(); // słupki obu stron przychodzą na przemian, więc każdy bok ma swój ciąg
    for (const p of stairRailPosts(stair, height)) {
        if (!isFree(p)) { open.delete(p.side); continue; }
        // Słupek 5 cm do środka stopnia
        const inward = p.side === 'ARC' ? { x: cx - p.x, z: cz - p.z } : p.side === 'INNER' ? { x: 0, z: 0 } : { N: { x: 0, z: 1 }, S: { x: 0, z: -1 }, W: { x: 1, z: 0 }, E: { x: -1, z: 0 } }[p.side];
        const len = Math.hypot(inward.x, inward.z) || 1, at = { x: p.x + inward.x / len * inset, z: p.z + inward.z / len * inset, y: p.y, side: p.side };
        if (!open.has(p.side)) { open.set(p.side, []); runs.push(open.get(p.side)); }
        open.get(p.side).push(at);
    }
    return runs;
}
const STAIR_RAIL = 0.9;

/** Balustrada schodów: słupki na stopniach i pochylona poręcz po ich wierzchołkach. */
function addStairRail(stair, height, floor, group, metal) {
    const bar = (a, b, radius) => {
        const from = new THREE.Vector3(a.x, a.y, a.z), to = new THREE.Vector3(b.x, b.y, b.z), length = from.distanceTo(to);
        if (length < 0.01) return;
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 10), metal);
        mesh.position.copy(from).add(to).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
        mesh.castShadow = true;
        group.add(mesh);
    };
    for (const run of stairRailRuns(stair, height, floor)) {
        run.forEach(p => bar(p, { ...p, y: p.y + STAIR_RAIL }, 0.012));
        for (let i = 0; i + 1 < run.length; i++) bar({ ...run[i], y: run[i].y + STAIR_RAIL }, { ...run[i + 1], y: run[i + 1].y + STAIR_RAIL }, 0.025);
    }
}

/** Balustrady schodów i antresoli jako przeszkody w spacerze. */
function railSolids() {
    const segment = (a, b, y0, y1) => {
        const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
        return length < 0.01 ? boxSolid(a.x, a.z, 0.06, 0.06, y0, y1) : boxSolid((a.x + b.x) / 2, (a.z + b.z) / 2, length + 0.06, 0.06, y0, y1, Math.atan2(-dz, dx));
    };
    return projectData.floors.flatMap((floor, i) => [
        ...(floor.stairs || []).filter(s => s.rail !== false).flatMap(s => stairRailRuns(s, stairHeight(i), floor).flatMap(run => run.slice(1).map((p, k) => {
            const q = run[k];
            return segment(q, p, floor.elevationY + Math.min(q.y, p.y), floor.elevationY + Math.max(q.y, p.y) + STAIR_RAIL);
        }))),
        ...voidRailEdges(i).map(e => segment(e.isX ? { x: e.from, z: e.line } : { x: e.line, z: e.from }, e.isX ? { x: e.to, z: e.line } : { x: e.line, z: e.to }, floor.elevationY, floor.elevationY + 1.1))
    ]);
}

/** Cokół od spodu płyty podłogi do terenu, także pod słupami stojącymi poza domem. */
// ---- Fundamenty i nadproża (projectData.foundation: width, height, zone; bryły i ilości liczone, nie zapisane) ----
const foundationSettings = () => readFoundation(projectData.foundation);

function getFoundations() {
    const floor = projectData.floors[0];
    return foundationLayout(floor?.walls || [], { floorLevel: floor?.elevationY || 0, slab: slabThickness(projectData.floors, 0), ground: groundLevel(projectData), ...foundationSettings() });
}

const projectLintels = () => lintelSchedule(projectData.floors.flatMap(f => f.walls.flatMap(w => (w.openings || []).map(o => ({ width: o.width, thickness: w.thickness, toRoof: o.toRoof })))));

/** Ławy i ściany fundamentowe pod ścianami nośnymi najniższej kondygnacji: tylko w przekroju (widoku i wydruku), bo leżą w ziemi. */
function addFoundations(floor, floorGroup) {
    const f = getFoundations();
    if (!f.runs.length) return;
    const group = new THREE.Group(), base = floor.elevationY;
    group.userData = { kind: 'FOUNDATION' };
    const piece = (run, width, length, y0, y1) => {
        if (y1 - y0 < 0.01) return;
        const dx = run.end.x - run.start.x, dz = run.end.z - run.start.z, mesh = new THREE.Mesh(boxGeometry(length, y1 - y0, width), MAT.concreteColumn);
        mesh.position.set((run.start.x + run.end.x) / 2, (y0 + y1) / 2 - base, (run.start.z + run.end.z) / 2);
        mesh.rotation.y = Math.atan2(-dz, dx);
        group.add(mesh);
    };
    for (const run of f.runs) {
        piece(run, run.footingWidth, run.length + run.footingWidth, run.bottom, run.top); // ława zachodzi w narożnikach
        piece(run, run.thickness, run.length + run.thickness, run.top, run.wallTop);
    }
    floorGroup.add(group);
}

async function editFoundation() {
    const f = foundationSettings();
    const values = await askValues('Fundamenty', [
        { id: 'width', label: 'Szerokość ławy [cm]', value: Math.round(f.width * 100), step: 5, min: 30, max: 150 },
        { id: 'height', label: 'Wysokość ławy [cm]', value: Math.round(f.height * 100), step: 5, min: 20, max: 100 },
        { id: 'zone', label: 'Strefa przemarzania gruntu', value: String(f.zone), options: Object.entries(FROST_ZONES).map(([z, d]) => [z, `${z} (${String(d).replace('.', ',')} m)`]) }
    ]);
    if (!values) return;
    executeWithUndo('Fundamenty', () => { projectData.foundation = readFoundation({ width: values.width / 100, height: values.height / 100, zone: Number(values.zone) }); });
    renderStatsDialog();
}

function foundationSection(el, table) {
    const f = getFoundations(), s = foundationSettings(), lintels = projectLintels(), fmt = (v, d = 2) => v.toFixed(d).replace('.', ',');
    const button = el('button', 'Zmień fundamenty…', 'cad-btn');
    button.addEventListener('click', editFoundation);
    const wallHeight = Math.max(0, f.wallTop - f.top);
    return [
        el('h3', 'Fundamenty i nadproża'),
        f.runs.length ? table(['Element', 'Wymiary', 'Ilość'], [
            ['Ławy fundamentowe', `${Math.round(s.width * 100)} × ${Math.round(s.height * 100)} cm, spód ${formatLevel(f.bottom)}`, `${fmt(f.length, 1)} m, ${fmt(f.footingVolume, 1)} m³ betonu`],
            ['Ściany fundamentowe', `wys. ${fmt(wallHeight)} m, do ${formatLevel(f.wallTop)}`, `${fmt(f.wallArea, 1)} m², ${fmt(f.wallVolume, 1)} m³`],
            ['Wykop pod ławy', `głęb. ${fmt(f.depth)} m od terenu`, `${fmt(f.trench, 1)} m³`]
        ]) : el('p', `Na najniższej kondygnacji nie ma ścian nośnych (od ${Math.round(BEARING * 100)} cm), więc nie ma ław.`),
        lintels.length ? table(['Nadproże', 'Ściana', 'Sztuk'], lintels.map(l => [`${fmt(l.length)} m`, `${Math.round(l.thickness * 100)} cm ${l.bearing ? 'nośna' : 'działowa'}`, String(l.count)])) : el('p', 'Brak otworów, więc brak nadproży.'),
        el('p', `Orientacyjnie, po osiach ścian: spód ławy na głębokości przemarzania (strefa ${s.zone}: ${fmt(FROST_ZONES[s.zone], 1)} m) pod najniższym punktem terenu przy domu, wykop z odsadzką 30 cm. Nadproża z oparciem 15 cm na murze nośnym i 10 cm na działowym, długości co 25 cm. Wymiary ustala konstruktor.`),
        button
    ];
}

function foundationDrawing() {
    const f = getFoundations(), s = foundationSettings(), fmt = (v, d = 2) => v.toFixed(d).replace('.', ','), lintels = projectLintels();
    const wallHeight = Math.max(0, f.wallTop - f.top);
    return { title: 'Fundamenty i nadproża', items: [], pad: { left: 0, right: 0, top: 0, bottom: 0 }, tables: [
        { title: `Fundamenty (spód ławy ${formatLevel(f.bottom)}, strefa przemarzania ${s.zone})`, columns: [{ name: 'Element', width: 40 }, { name: 'Wymiary', width: 70 }, { name: 'Długość [m]', width: 25, align: 'end' }, { name: 'Ilość', width: 40, align: 'end' }], rows: f.runs.length ? [
            ['Ławy fundamentowe', `${Math.round(s.width * 100)} × ${Math.round(s.height * 100)} cm`, fmt(f.length, 1), `${fmt(f.footingVolume, 1)} m³`],
            ['Ściany fundamentowe', `wys. ${fmt(wallHeight)} m, grubość jak ściana`, fmt(f.length, 1), `${fmt(f.wallArea, 1)} m² / ${fmt(f.wallVolume, 1)} m³`],
            ['Wykop', `głęb. ${fmt(f.depth)} m, odsadzka 30 cm`, fmt(f.length, 1), `${fmt(f.trench, 1)} m³`]
        ] : [['–', 'brak ścian nośnych na najniższej kondygnacji', '', '']] },
        { title: 'Nadproża (oparcie 15 cm na murze nośnym, 10 cm na działowym)', columns: [{ name: 'Długość [m]', width: 30, align: 'end' }, { name: 'Ściana', width: 50 }, { name: 'Sztuk', width: 20, align: 'end' }], rows: lintels.length ? lintels.map(l => [fmt(l.length), `${Math.round(l.thickness * 100)} cm ${l.bearing ? 'nośna' : 'działowa'}`, String(l.count)]) : [['–', 'brak otworów', '']] }
    ] };
}

/** Obrys ław na rzucie najniższej kondygnacji, kreską przerywaną. */
function printedFootings() {
    const f = getFoundations();
    if (!f.runs.length) return [];
    const walls = f.runs.map((r, i) => ({ id: `f${i}`, start: r.start, end: r.end, thickness: r.footingWidth, openings: [] })), miters = solveWallMiters(walls);
    return [{ type: 'lines', lines: walls.filter(w => miters.has(w.id)).flatMap(w => wallPolygons(w, miters.get(w.id), [])), closed: true, width: 0.15, color: '#5c636e', dash: [2, 1], layer: 'FUNDAMENTY' }];
}

/** Warstwy ścian z typem przegrody na rzucie w skali 1:50 i dokładniejszej: kolory warstw od strony wnętrza. */
function printedWallLayers(floorIdx) {
    if (printState.scale > 50) return [];
    const floor = projectData.floors[floorIdx], miters = solveWallMiters(floor.walls), outline = storeyOutline(floor), byColor = new Map(), seams = [];
    for (const wall of floor.walls) {
        const id = wallAssembly(wall), miter = miters.get(wall.id);
        if (!id || !miter) continue;
        const { openings: shapes } = computeWallShape(wall, miter, floor), cut = (wall.openings || []).filter(o => shapes.has(o.id));
        let layers = ASSEMBLIES[id].layers;
        // Warstwy są od wnętrza: przy ścianie zewnętrznej wnętrze jest po stronie zawartej w obrysie piętra
        const mid = side => { const a = side === 'L' ? miter.startLeft : miter.startRight, b = side === 'L' ? miter.endLeft : miter.endRight; return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; };
        const l = mid('L'), r = mid('R'), out = { x: (l.x - r.x) / wall.thickness * 0.3, z: (l.z - r.z) / wall.thickness * 0.3 };
        const leftInside = outline.contains(l.x + out.x, l.z + out.z), rightInside = outline.contains(r.x - out.x, r.z - out.z);
        if (!leftInside && rightInside) layers = [...layers].reverse();
        let at = 0;
        const fractions = [0, ...layers.map(([, d]) => (at += d) / wall.thickness)];
        fractions[fractions.length - 1] = 1;
        wallLayerPolygons(wall, miter, cut, fractions).forEach((polygons, i) => {
            const color = LAYERS[layers[i][0]].color;
            byColor.set(color, [...(byColor.get(color) || []), ...polygons]);
            if (i) seams.push(...polygons.map(p => [p[0], p[1]]));
        });
    }
    return [...[...byColor].map(([fill, polygons]) => ({ type: 'area', polygons, fill, layer: 'WARSTWY' })),
        ...(seams.length ? [{ type: 'lines', lines: seams, width: 0.13, color: '#1b1f27', layer: 'WARSTWY' }] : [])];
}

function addPlinth({ height, isBuilt }, floor, outline, slab, floorGroup) {
    const group = new THREE.Group(), material = finishMaterial(houseFinish('plinth'));
    group.userData = { kind: 'PLINTH' };
    if (isBuilt) group.add(buildSlabMesh(outline, -slab, height - slab, material, material, material, () => true, floor.elevationY));
    for (const col of (floor.columns || []).filter(c => !outline.contains(c.pos.x, c.pos.z))) {
        const width = col.width || 0.3, mesh = new THREE.Mesh(col.round ? new THREE.CylinderGeometry(width / 2, width / 2, height, 28) : boxGeometry(width, height, col.depth || width), MAT.concreteColumn);
        mesh.position.set(col.pos.x, -height / 2, col.pos.z);
        mesh.receiveShadow = true;
        group.add(mesh);
    }
    group.children.forEach(mesh => { mesh.castShadow = true; });
    floorGroup.add(group);
}

/** Trawa i siatka na poziomie terenu. Nad piwnicą trawa ma otwór w kształcie domu. */
function placeGround() {
    const ground = groundLevel(projectData), { index, height } = currentPlinth();
    gridHelper.position.y = ground - 0.002;
    grass.position.y = height ? ground : ground - 0.01; // przy podłodze równo z terenem płaszczyzny nie mogą się pokrywać
    const surface = terrain();
    if (surface) grass.position.y = height ? 0 : -0.01; // wierzchołki mają już wysokość terenu
    // Teren ze spadkiem może wyjść ponad podłogę, więc zawsze omija dom
    const upTo = surface ? Math.max(0, index) : index, rects = upTo > 0 || surface ? projectData.floors.slice(0, upTo + 1).filter(f => f.walls.length).flatMap(f => storeyOutline(f).rects) : [];
    const key = JSON.stringify([rects, surface && terrainMemo.levels]);
    if (key === grassKey) return;
    grassKey = key;
    const pos = [], uvs = [], normals = [], indices = [];
    for (const r of groundAround(rects, GRASS_REACH)) {
        const quad = [[r.x0, r.z0], [r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0]];
        for (const piece of surface ? surface.clip(quad) : [quad.map(([x, z]) => [x, z, 0])]) {
            const first = pos.length / 3;
            for (const [x, z, y] of piece) { pos.push(x, y, z); normals.push(0, 1, 0); uvs.push(x / GRASS_TILE, z / GRASS_TILE); }
            for (let i = 1; i + 1 < piece.length; i++) indices.push(first, first + i, first + i + 1);
        }
    }
    grass.geometry.dispose();
    grass.geometry = new THREE.BufferGeometry();
    grass.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    grass.geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    grass.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    grass.geometry.setIndex(indices);
    if (surface) grass.geometry.computeVertexNormals();
}

function buildFloorSlabAndStats(floor, floorGroup, floorIdx) {
    const isActiveFloor = floorIdx === projectData.activeFloorIndex;
    const holes = floor.slabOpenings || [];
    const footprint = getFootprint(floor.id, floor.walls, slabHoles(floorIdx));

    if (footprint.area > 0) {
        const thickness = slabThickness(projectData.floors, floorIdx);
        // Na elewacji krawędź stropu ma kolor ściany, w pustkach i przy schodach zostaje widoczna
        const outline = storeyOutline(floor);
        const base = currentPlinth();
        const isOuterEdge = e => !outline.contains((e.x0 + e.x1) / 2 + e.nx * 0.02, (e.z0 + e.z1) / 2 + e.nz * 0.02);
        const bands = isPlainScene ? null : slabBands(floorIdx)?.flatMap(cell => bandPieces(cell));
        const slabMesh = buildSlabMesh(footprint, 0, thickness, finishMaterial(houseFinish('floors')), MAT.wallEdge, finishMaterial(base.index === floorIdx && base.height ? houseFinish('plinth') : facadeFinish(floorIdx - 1)), isOuterEdge, floor.elevationY, bands);
        slabMesh.castShadow = floorIdx > 0;
        slabMesh.userData = { kind: 'SLAB', floorIdx };
        floorGroup.add(slabMesh);
        if (!isPlainScene) addRoomFloors(floorIdx, footprint, floorGroup);
        if (!isPlainScene) addInterior(floorIdx, floorGroup);
        if (floorIdx === 0 && (isPlainScene || isSectionView())) addFoundations(floor, floorGroup);
        if (base.index === floorIdx && base.height) addPlinth(base, floor, outline, thickness, floorGroup);

        // Sufit w trybie spaceru, z otworami stropu piętra wyżej
        const isUnderSlopes = floorIdx === projectData.floors.length - 1 && (projectData.roofs || []).some(isPitched);
        if (isWalkthroughFPP && !isUnderSlopes) {
            const holesAbove = slabHoles(floorIdx + 1);
            const ceiling = getFootprint(`${floor.id}:sufit`, floor.walls, holesAbove);
            // 5 mm poniżej spodu stropu, żeby płaszczyzny się nie pokrywały
            const ceilMesh = buildSlabMesh(ceiling, floor.defaultHeight + 0.145, 0.15, MAT.wallFront, MAT.wallFront);
            ceilMesh.castShadow = true;
            floorGroup.add(ceilMesh);
        }
    }

    // Obrysy otworów w stropie: widoczne i zaznaczalne tylko na aktywnym piętrze
    if (isActiveFloor && !isWalkthroughFPP) {
        holes.forEach(h => {
            const isSelected = selectedItem?.type === 'SLAB_OPENING' && selectedItem.id === h.id;
            const group = createSlabOpeningMarker(h, isSelected ? 0x4dabf7 : 0xffa94d, isSelected ? 0.4 : 0.14);
            group.userData = { kind: 'SLAB_OPENING', floorIdx, slabOpening: h };
            floorGroup.add(group);
            selectableObjects.push(group);
        });
    }

    if (isActiveFloor) {
        const statsEl = document.getElementById('lbl-floor-stats');
        if (statsEl) {
            statsEl.textContent = `${floor.name} | Ściany: ${floor.walls.length} | Meble: ${(floor.furnitures || []).length} | Pow. obrysu: ${footprint.area.toFixed(1)} m²`;
        }
    }
}

const roomsCache = new Map(); // id piętra -> { key, rooms }

/** Pomieszczenia piętra: z rzutu i z zamkniętych układów ścian. */
function getRooms(floorIdx) {
    const floor = projectData.floors[floorIdx], holes = slabHoles(floorIdx);
    const key = JSON.stringify([
        floor.walls.map(w => [w.start.x, w.start.z, w.end.x, w.end.z, w.thickness]), holes.map(h => [h.x0, h.z0, h.x1, h.z1]), floor.rooms || []
    ]);
    const cached = roomsCache.get(floor.id);
    if (cached?.key === key) return cached.rooms;
    const rooms = floorRooms(floor, holes);
    roomsCache.set(floor.id, { key, rooms });
    return rooms;
}

const formatArea = area => `${area.toFixed(2).replace('.', ',')} m²`;
const roomLabelMaterials = new Map(); // treść podpisu -> { material, aspect }

function roomLabelMaterial(lines, uncertain, color = null) {
    const key = JSON.stringify([lines, uncertain, color]);
    if (roomLabelMaterials.has(key)) return roomLabelMaterials.get(key);
    const size = 44, gap = 8, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const font = i => `${i < lines.length - 1 ? 600 : 400} ${size}px "Segoe UI", sans-serif`;
    canvas.width = Math.ceil(Math.max(...lines.map((line, i) => { ctx.font = font(i); return ctx.measureText(line).width; }))) + 24;
    canvas.height = lines.length * (size + gap) + 16;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    lines.forEach((line, i) => {
        const y = 8 + (i + 0.5) * (size + gap);
        ctx.font = font(i);
        ctx.lineWidth = 10;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.strokeText(line, canvas.width / 2, y);
        ctx.fillStyle = color || (uncertain ? '#c92a2a' : '#1b1f27');
        ctx.fillText(line, canvas.width / 2, y);
    });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const entry = { material: new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }), width: canvas.width, height: canvas.height };
    roomLabelMaterials.set(key, entry);
    return entry;
}

/** Nazwa i powierzchnia na środku pokoju, zmniejszone, gdy pokój jest wąski. */
function addRoomLabels(floorIdx, floorGroup) {
    for (const mark of checkMarks.filter(m => m.floorIdx === floorIdx)) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 32), new THREE.MeshBasicMaterial({ color: 0xe03131, transparent: true, opacity: 0.85, depthTest: false }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(mark.x, 0.05, mark.z);
        ring.renderOrder = 5;
        planOnlyLines.push(ring);
        floorGroup.add(ring);
    }
    if (highlightedRoom?.floorId === projectData.floors[floorIdx].id) {
        const shape = new THREE.Shape(highlightedRoom.outline.map(([x, z]) => new THREE.Vector2(x, -z)));
        const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: 0x339af0, transparent: true, opacity: 0.35, depthTest: false }));
        fill.rotation.x = -Math.PI / 2;
        fill.renderOrder = 4;
        planOnlyLines.push(fill);
        floorGroup.add(fill);
    }
    const PX = 0.006; // m na piksel podpisu: litery około 26 cm
    for (const room of getRooms(floorIdx)) {
        const place = labelPlace(room.outline, 0.9);
        if (!place) continue;
        const area = formatArea(room.area), words = room.name.split(' ');
        let label = roomLabelMaterial([room.name, area], room.uncertain);
        if (label.width * PX > place.width && words.length > 1) {
            // Podział w miejscu, które daje najkrótszy dłuższy wiersz
            const split = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
                .sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0];
            label = roomLabelMaterial([...split, area], room.uncertain);
        }
        const scale = PX * Math.min(1, place.width * 0.94 / (label.width * PX));
        const sprite = new THREE.Sprite(label.material);
        sprite.scale.set(label.width * scale, label.height * scale, 1);
        sprite.position.set(place.x, 0.1, place.z);
        sprite.renderOrder = 6;
        roomLabels.push(sprite);
        floorGroup.add(sprite);
    }
}

const shapeArea = points => Math.abs(points.reduce((s, p, i) => {
    const q = points[(i + 1) % points.length];
    return s + p.u * q.y - q.u * p.y;
}, 0)) / 2;

/** Statystyki bieżącego projektu; ściany i otwory mają kształt taki jak w modelu, razem ze ścięciem pod dachem. */
function getBuildingStats() {
    const roofs = projectData.roofs || [];
    const floors = projectData.floors.map((floor, i) => {
        const miters = solveWallMiters(floor.walls);
        const walls = floor.walls.filter(w => miters.has(w.id) && dist2D(w.start, w.end) > 0.05).map(wall => {
            const shape = computeWallShape(wall, miters.get(wall.id), floor, currentRoofFaces);
            const average = s => (s.front[0] + s.front[1] + s.back[0] + s.back[1]) / 4;
            const openings = (wall.openings || []).filter(op => shape.openings.get(op.id)).map(op => {
                const knee = currentKnees.get(op.id);
                const area = knee ? op.width * Math.max(0, Math.min(op.height, knee.top - floor.elevationY - op.sill)) : shapeArea(shape.openings.get(op.id));
                return { type: op.type, dist: op.dist, area, glass: area + (knee ? knee.window.width * knee.window.height : 0) };
            });
            return { start: wall.start, end: wall.end, thickness: wall.thickness, area: shape.length * shape.top.reduce((s, part) => s + (part.t1 - part.t0) * average(part), 0), openings };
        });
        return { id: floor.id, name: floor.name, elevationY: floor.elevationY, height: floor.defaultHeight, rooms: getRooms(i), holes: slabHoles(i), voids: floor.slabOpenings || [], walls };
    });
    const roofWindows = roofs.flatMap(roof => [
        ...(roof.windows || []).map(w => {
            const r = roofWindowRect(roof, w);
            return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, area: w.width * w.height };
        }),
        ...(roof.dormers || []).filter(d => dormerRoof(roof, d)).flatMap(d => {
            const opening = dormerFront(roof, d)?.wall.openings[0];
            return opening ? [{ ...pointOnRoof(roof, d.side, d.along, d.setback + 0.3), area: opening.width * opening.height }] : [];
        })
    ]);
    const stats = buildingStats({ floors, roofs, roofWindows, terrain: groundLevel(projectData), paving: pavingTotals(getPavingLayout(), finish => isGreen(pavingFinish({ finish }))) });
    const plot = currentPlot();
    if (plot && !pavingShape(plot).error) stats.house.plot = plotBalance(plot, stats.house.builtArea, getPavingLayout(), area => isGreen(pavingFinish(area)));
    return stats;
}

// ---- Przegrody i orientacyjne straty ciepła (projectData.envelope; nic z wyników nie jest zapisane) ----
const envelope = () => readEnvelope(projectData.envelope);

/** Typ przegrody ściany, gdy jest znany i zgadza się z grubością ściany; inaczej null. */
const wallAssembly = wall => wall.assembly && ASSEMBLIES[wall.assembly] && Math.abs(assemblyThickness(wall.assembly) - wall.thickness) < 0.005 ? wall.assembly : null;

/** Typ wybrany w pasku opcji ściany, jeśli pasuje do grubości nowej ściany. */
function chosenAssembly(thickness) {
    const id = document.getElementById('sel-wall-assembly')?.value;
    return id && ASSEMBLIES[id] && Math.abs(assemblyThickness(id) - thickness) < 0.005 ? id : null;
}

/** U ściany zewnętrznej: jej własny typ zewnętrzny albo typ ścian domu. */
const outerWallU = (wall, env) => { const id = wallAssembly(wall); return uValue(id && ASSEMBLIES[id].kind === 'WALL' ? id : env.wall); };

/** Straty ciepła pomieszczeń: ściany zewnętrzne dzielone na pokoje próbkami wzdłuż osi, dach nad najwyższą kondygnacją, grunt pod najniższą. */
function getHeatLoss() {
    const env = envelope(), u = { wall: uValue(env.wall), roof: uValue(env.roof), ground: uValue(env.ground) };
    const top = projectData.floors.length - 1, roofs = projectData.roofs || [];
    const roofWindows = roofs.flatMap(roof => (roof.windows || []).map(w => { const r = roofWindowRect(roof, w); return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, area: w.width * w.height }; }));
    const result = projectData.floors.flatMap((floor, floorIdx) => {
        const rooms = getRooms(floorIdx).filter(r => !r.unlisted);
        if (!rooms.length) return [];
        const parts = new Map(rooms.map(r => [r, { wall: 0, wallUA: 0, window: 0, door: 0, roofWindow: 0 }]));
        const roomAt = (x, z) => rooms.find(r => polygonContains(r.outline, x, z));
        const miters = solveWallMiters(floor.walls), outer = new Set(outerWalls(floor.walls).map(w => w.id));
        for (const wall of floor.walls.filter(w => outer.has(w.id) && miters.has(w.id))) {
            const shape = computeWallShape(wall, miters.get(wall.id), floor, currentRoofFaces), d = wallDirection(wall), reach = wall.thickness / 2 + 0.1;
            const gross = shape.length * shape.top.reduce((s, q) => s + (q.t1 - q.t0) * (q.front[0] + q.front[1] + q.back[0] + q.back[1]) / 4, 0);
            const inside = u => { for (const s of [1, -1]) { const r = roomAt(wall.start.x + d.x * u + d.nx * reach * s, wall.start.z + d.z * u + d.nz * reach * s); if (r) return r; } return null; };
            const n = Math.max(2, Math.ceil(shape.length / 0.25)), uw = outerWallU(wall, env);
            for (let k = 0; k < n; k++) { const r = inside((k + 0.5) / n * shape.length); if (r) { parts.get(r).wall += gross / n; parts.get(r).wallUA += uw * gross / n; } }
            for (const op of wall.openings || []) {
                const polygon = shape.openings.get(op.id), r = polygon && inside(op.dist);
                if (!r) continue;
                const area = shapeArea(polygon), p = parts.get(r);
                p.wall -= area;
                p.wallUA -= uw * area;
                p[op.type === 'WINDOW' ? 'window' : 'door'] += area;
            }
        }
        return rooms.map(room => {
            const p = parts.get(room), list = [{ area: p.wall, u: p.wall > 1e-6 ? p.wallUA / p.wall : u.wall }, { area: p.window, u: env.windowU }, { area: p.door, u: env.doorU }];
            if (floorIdx === top) {
                const windows = roofWindows.filter(w => polygonContains(room.outline, w.x, w.z)).reduce((s, w) => s + w.area, 0);
                list.push({ area: room.area - windows, u: u.roof }, { area: windows, u: U_RULES.ROOF_WINDOW });
            }
            if (floorIdx === 0) list.push({ area: room.area, u: u.ground, factor: GROUND_FACTOR });
            const inside = roomTemperature(room.name);
            return { floor: floor.name, room, inside, ...roomHeatLoss({ parts: list, volume: room.area * floor.defaultHeight, inside, outside: env.outside }) };
        });
    });
    const area = result.reduce((s, r) => s + r.room.area, 0), total = result.reduce((s, r) => s + r.total, 0);
    return { env, u, rooms: result, area, total };
}

async function editEnvelope() {
    const env = envelope(), pick = kind => Object.entries(ASSEMBLIES).filter(([, a]) => a.kind === kind).map(([id, a]) => [id, `${a.name} (U ${uValue(id).toFixed(2).replace('.', ',')})`]);
    const values = await askValues('Przegrody domu', [
        { id: 'wall', label: 'Ściany zewnętrzne', value: env.wall, options: pick('WALL') },
        { id: 'roof', label: 'Dach / strop nad poddaszem', value: env.roof, options: pick('ROOF') },
        { id: 'ground', label: 'Podłoga na gruncie', value: env.ground, options: pick('GROUND') },
        { id: 'windowU', label: 'Okna: U [W/m²K]', value: env.windowU, step: 0.1, min: 0.4, max: 6 },
        { id: 'doorU', label: 'Drzwi zewnętrzne: U [W/m²K]', value: env.doorU, step: 0.1, min: 0.4, max: 6 },
        { id: 'outside', label: 'Temperatura zewnętrzna [°C] (strefa I −16 … V −24)', value: env.outside, step: 1, min: -30, max: 0 }
    ]);
    if (!values) return;
    executeWithUndo('Przegrody domu', () => { projectData.envelope = readEnvelope(values); });
    if (document.getElementById('cad-stats-dialog').classList.contains('show')) renderStatsDialog();
}

function envelopeSection(el, table) {
    const loss = getHeatLoss(), { env, u } = loss, fmt = (v, d = 2) => v.toFixed(d).replace('.', ',');
    const layers = id => ASSEMBLIES[id].layers.map(([l, d]) => `${LAYERS[l].name[0].toLowerCase()}${LAYERS[l].name.slice(1)} ${fmt(d * 100, d * 100 % 1 ? 1 : 0)}`).join(', ');
    const check = (value, limit) => `${fmt(value)} ${value <= limit + 1e-9 ? '✓' : `✗ (wymagane ≤ ${fmt(limit)})`}`;
    const button = el('button', 'Zmień przegrody…', 'cad-btn');
    button.addEventListener('click', editEnvelope);
    return [
        el('h3', 'Przegrody i straty ciepła'),
        table(['Przegroda', 'Typ', 'Grubość', 'U [W/m²K]'], [
            ['Ściany zewnętrzne', ASSEMBLIES[env.wall].name, `${fmt(assemblyThickness(env.wall) * 100, 1)} cm`, check(u.wall, U_RULES.WALL)],
            ['Dach', ASSEMBLIES[env.roof].name, `${fmt(assemblyThickness(env.roof) * 100, 1)} cm`, check(u.roof, U_RULES.ROOF)],
            ['Podłoga na gruncie', ASSEMBLIES[env.ground].name, `${fmt(assemblyThickness(env.ground) * 100, 1)} cm`, check(u.ground, U_RULES.GROUND)],
            ['Okna', '', '', check(env.windowU, U_RULES.WINDOW)], ['Drzwi zewnętrzne', '', '', check(env.doorU, U_RULES.DOOR)]
        ]),
        el('p', `Warstwy od wewnątrz [cm]. Ściany: ${layers(env.wall)}. Dach: ${layers(env.roof)}. Podłoga: ${layers(env.ground)}.`),
        table(['Kondygnacja', 'Pomieszczenie', 'Temp.', 'Przenikanie', 'Wentylacja', 'Razem', 'W/m²'], loss.rooms.map(r => [
            r.floor, r.room.name || r.room.number || 'pokój', `${r.inside} °C`, `${Math.round(r.transmission)} W`, `${Math.round(r.ventilation)} W`, `${Math.round(r.total)} W`, r.room.area > 0 ? String(Math.round(r.total / r.room.area)) : '–'
        ])),
        el('p', `Dom: ${fmt(loss.total / 1000, 1)} kW przy ${env.outside} °C na zewnątrz, ${loss.area > 0 ? Math.round(loss.total / loss.area) : 0} W/m². Orientacyjnie: bez mostków cieplnych, przepływu między pokojami i rekuperacji, wentylacja 0,5 wymiany na godzinę, grunt uproszczony. Nie zastępuje obliczeń projektanta instalacji.`),
        button
    ];
}

function renderStatsDialog() {
    const stats = getBuildingStats(), el = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
    const table = (head, rows) => {
        const t = el('table', ''), tr = (cells, tag) => {
            const row = el('tr', '');
            row.append(...cells.map(c => { const td = el(tag, ''); td.append(c); return td; }));
            return row;
        };
        const thead = el('thead', ''), tbody = el('tbody', '');
        thead.append(tr(head, 'th'));
        tbody.append(...rows.map(r => tr(r, 'td')));
        t.append(thead, tbody);
        return t;
    };

    const house = el('dl', '');
    house.append(...houseRows(stats.house).map(([label, value, unit]) => {
        const item = el('div', '');
        item.append(el('dt', label), el('dd', `${value} ${unit}`));
        return item;
    }));
    const rooms = stats.floors.map((floor, floorIdx) => {
        const part = el('section', '');
        part.append(el('h4', floor.name));
        if (floor.rooms.length) {
            const t = table(ROOM_COLUMNS, floor.rooms.map(room => {
                const [number, name, ...rest] = roomCells(room), button = el('button', name, 'stats-room');
                button.title = 'Pokaż na planie';
                button.addEventListener('click', () => showRoomOnPlan(floorIdx, room));
                return [number, button, ...rest];
            }));
            t.className = 'stats-rooms';
            part.append(t);
        } else part.append(el('p', 'Brak zamkniętych pomieszczeń.'));
        if (floor.unlisted) part.append(el('p', 'Na tym piętrze jest przestrzeń, której rzut nie opisuje. Nie wlicza się do sum; nazwiesz ją w oknie „Pomieszczenia”.'));
        return part;
    });
    const mep = getMepReport(), mepSections = [];
    if (mep.counts.length) {
        mepSections.push(table(['', ...stats.floors.map(f => f.name), 'Razem'], mep.counts.map(c => [`${c.name} (${c.unit})`, ...c.perFloor.map(v => formatAmount(v, c.unit)), formatAmount(c.total, c.unit)])));
        for (const { floor, room, items } of mep.rooms) {
            const t = table(MEP_ITEM_COLUMNS, items.map(mepItemCells));
            t.className = 'stats-mep';
            mepSections.push(el('h4', `${room} (${floor})`), t);
        }
    } else mepSections.push(el('p', 'Nie ma jeszcze punktów instalacji. Wstawisz je na karcie „Instalacje”.'));
    if (mep.cables.length) {
        mepSections.push(el('h4', 'Kable i rury na zewnątrz'), table(['Punkt', 'Do ściany domu', `Z zapasem ${CABLE_RESERVE} m`, 'Wychodzi przez'], mep.cables.map(c => [c.name, meters(c.distance), meters(c.length), c.side])));
        mepSections.push(el('p', `Przepusty w fundamencie: ${mep.passages.map(p => `${p.name.toLowerCase()} – ${p.side} (${p.count} ${p.count === 1 ? 'przewód' : p.count < 5 ? 'przewody' : 'przewodów'})`).join('; ')}. Długość to prosta droga do najbliższej ściany; trasę wokół tarasu i drzew wyznacza projektant instalacji.`));
    }
    document.getElementById('box-stats').replaceChildren(
        el('h3', 'Cały dom'), house,
        el('h3', 'Kondygnacje'), table(['', ...stats.floors.map(f => f.name)], floorRows(stats.floors)),
        el('h3', 'Pomieszczenia'), ...rooms,
        el('h3', 'Materiały'), Object.assign(table(MATERIAL_COLUMNS, materialCells(getMaterialReport(), REPORT_NAMES)), { className: 'materials-table' }),
        el('p', 'Powierzchnie bez otworów, a dach razem z oknami. Ściany przy schodach należą do pokoju, z którego się na nie wchodzi. Glify okien i wierzchy ścian nie są liczone. Nawierzchnie zachodzące na siebie liczą się raz, bez miejsca pod domem.'),
        el('h3', 'Instalacje'), ...mepSections,
        ...envelopeSection(el, table),
        ...foundationSection(el, table)
    );
    return stats;
}

// ---- Kontrola projektu (checks.js): problemy z miejscem na planie, nic nie jest zapisane ----
function getProjectChecks() {
    const stats = getBuildingStats(), top = projectData.floors.length - 1, pitched = (projectData.roofs || []).some(isPitched);
    const located = [];
    projectData.floors.forEach((floor, floorIdx) => {
        const rooms = getRooms(floorIdx), statRooms = stats.floors[floorIdx]?.rooms || [];
        const at = (room, extra) => { const p = labelPlace(room.outline) || { x: room.outline[0][0], z: room.outline[0][1] }; return { floorIdx, x: p.x, z: p.z, outline: room.outline, ...extra }; };
        const roomInput = statRooms.map((r, i) => ({ key: `room:${floorIdx}:${i}`, name: r.name, area: r.area, glass: r.glass, height: floorIdx === top && pitched ? null : floor.defaultHeight, room: r }));
        for (const issue of checkRooms(roomInput)) located.push({ ...issue, place: at(roomInput.find(r => r.key === issue.key).room) });
        const outer = new Set(outerWalls(floor.walls).map(w => w.id)), miters = solveWallMiters(floor.walls);
        const roomAt = (x, z) => rooms.find(r => polygonContains(r.outline, x, z));
        const doors = [], swings = [], places = new Map();
        for (const wall of floor.walls) {
            const d = wallDirection(wall), m = miters.get(wall.id);
            for (const op of (wall.openings || []).filter(o => o.type === 'DOOR')) {
                const cx = wall.start.x + d.x * op.dist, cz = wall.start.z + d.z * op.dist, reach = wall.thickness / 2 + 0.2, key = `door:${op.id}`;
                const names = [1, -1].map(s => roomAt(cx + d.nx * reach * s, cz + d.nz * reach * s)?.name).filter(Boolean);
                doors.push({ key, width: op.width, isEntrance: outer.has(wall.id), rooms: names });
                places.set(key, { floorIdx, x: cx, z: cz });
                if (m) { // skrzydło otwiera się na stronę -normal, jak na rzucie
                    const side = -1, off = wall.thickness / 2 + op.width / 2;
                    swings.push({ key, rect: { cx: cx + m.normal.x * side * off, cz: cz + m.normal.z * side * off, w: op.width, d: op.width, angle: Math.atan2(-d.z, d.x) } });
                }
            }
        }
        for (const issue of checkDoors(doors)) located.push({ ...issue, place: places.get(issue.key) });
        const furniture = (floor.furnitures || []).filter(f => !isGardenAsset(f.assetId)).flatMap(f => {
            const cat = CATALOG_ITEMS[f.assetId], size = f.customSize || cat?.size;
            if (!size || size.y < 0.03 || (f.pos.y || 0) >= 2.05) return [];
            const a = f.rotY || 0, cx = f.pos.x + Math.sin(a) * size.z / 2, cz = f.pos.z + Math.cos(a) * size.z / 2;
            places.set(`furn:${f.id}`, { floorIdx, x: cx, z: cz });
            return [{ key: `furn:${f.id}`, name: cat?.name || 'Mebel', rect: { cx, cz, w: size.x, d: size.z, angle: a } }];
        });
        for (const issue of checkSwings(swings, furniture)) located.push({ ...issue, place: places.get(issue.key) });

        // Wszystkie meble (także wiszące) z wysokością, do okien, frontów i kuchni
        const pieces = (floor.furnitures || []).filter(f => !isGardenAsset(f.assetId)).flatMap(f => {
            const cat = CATALOG_ITEMS[f.assetId], size = f.customSize || cat?.size;
            if (!size) return [];
            const a = f.rotY || 0, cx = f.pos.x + Math.sin(a) * size.z / 2, cz = f.pos.z + Math.cos(a) * size.z / 2, y0 = f.pos.y || 0;
            places.set(`furn:${f.id}`, { floorIdx, x: cx, z: cz });
            const group = cat?.group || (/^(cabinet|appliance)_/.test(f.assetId) ? 'KITCHEN' : null);
            return [{ key: `furn:${f.id}`, assetId: f.assetId, group, cat, name: cat?.name || 'Mebel', rect: { cx, cz, w: size.x, d: size.z, angle: a }, y0, y1: y0 + size.y }];
        });
        const SOFT = /^(rug|rug_round|curtains|roller_blind|venetian_blind|picture|mirror|tv_wall|linear_drain|shower_tray|plant_pot|floor_lamp)$/;
        const wallRects = floor.walls.filter(w => dist2D(w.start, w.end) > 0.05).map(w => {
            const dx = w.end.x - w.start.x, dz = w.end.z - w.start.z;
            return { key: `wall:${w.id}`, rect: { cx: (w.start.x + w.end.x) / 2, cz: (w.start.z + w.end.z) / 2, w: Math.hypot(dx, dz) + w.thickness, d: w.thickness, angle: Math.atan2(-dz, dx) } };
        });
        const standing = pieces.filter(p => !SOFT.test(p.assetId) && p.y0 < 0.5 && p.y1 - p.y0 >= 0.3);
        const NO_FRONT = /^(kitchen_(hood|wall|sink|hob|countertop|filler|upstand)|bar_stool|cabinet_wall_60|wc_frame|wall_niche|shower_walkin)$/;
        const fronts = standing.filter(p => ['STORAGE', 'KITCHEN', 'BATH'].includes(p.group) && !NO_FRONT.test(p.assetId));
        const tight = new Set();
        for (const issue of checkFronts(fronts, [...standing, ...wallRects])) { tight.add(issue.key); located.push({ ...issue, place: places.get(issue.key) }); }

        // Przejścia: drzwi po obu stronach ściany (tylko od strony pomieszczeń), krzesła i hokery można odsunąć
        const segments = floor.walls.filter(w => dist2D(w.start, w.end) > 0.05), polygonRects = polygons => polygons.map(p => { // prostokąt opisany na stopniu
            const xs = p.map(q => q.x), zs = p.map(q => q.z);
            return { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cz: (Math.min(...zs) + Math.max(...zs)) / 2, w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs) };
        });
        const solids = [...wallRects.map(w => w.rect),
            ...slabHoles(floorIdx).map(h => ({ cx: (h.x0 + h.x1) / 2, cz: (h.z0 + h.z1) / 2, w: Math.abs(h.x1 - h.x0), d: Math.abs(h.z1 - h.z0) })),
            ...(floor.stairs || []).flatMap(s => polygonRects(stairTreads(s, stairHeight(floorIdx)).filter(t => t.y < 2).map(t => t.polygon))),
            ...(floor.columns || []).map(c => ({ cx: c.pos.x, cz: c.pos.z, w: c.width || 0.3, d: c.depth || c.width || 0.3 }))];
        const doorSides = segments.flatMap(w => {
            const d = wallDirection(w);
            return (w.openings || []).filter(o => o.type === 'DOOR').flatMap(o => [1, -1].flatMap(s => {
                const face = w.thickness / 2, x = w.start.x + d.x * o.dist + d.nx * face * s, z = w.start.z + d.z * o.dist + d.nz * face * s, room = roomAt(x + d.nx * 0.2 * s, z + d.nz * 0.2 * s);
                const other = roomAt(x - d.nx * (2 * face + 0.2) * s, z - d.nz * (2 * face + 0.2) * s);
                return room ? [{ key: `door:${o.id}`, name: other?.name ? `do: ${other.name}` : 'na zewnątrz', x, z, nx: d.nx * s, nz: d.nz * s, width: o.width }] : [];
            }));
        });
        const MOVABLE = /^(dining_chair|bar_stool|office_chair)$/, OPEN_ACCESS = /^(bed_single|bed_double|sofa_u|sofa_l|furniture_sofa_220|dining_table|furniture_table_160|desk)$/;
        const inTheWay = standing.filter(p => !MOVABLE.test(p.assetId));
        const targets = [...fronts.map(p => ({ key: p.key, name: p.name, rect: p.rect, front: true })), ...inTheWay.filter(p => OPEN_ACCESS.test(p.assetId)).map(p => ({ key: p.key, name: p.name, rect: p.rect }))];
        for (const { x, z, ...issue } of checkPassages({ walls: solids, furniture: inTheWay.map(p => p.rect), doors: doorSides, targets })) {
            if (!issue.keys.every(k => tight.has(k))) located.push({ ...issue, place: { floorIdx, x, z } }); // ciasno przed samym frontem jest już zgłoszone
        }

        const windows = floor.walls.flatMap(w => {
            const d = wallDirection(w);
            return (w.openings || []).filter(o => o.type === 'WINDOW').map(o => ({
                key: `win:${o.id}`, sill: o.sill || 0, top: (o.sill || 0) + (o.height || 1.5), reach: w.thickness / 2 + 0.25,
                a: { x: w.start.x + d.x * (o.dist - o.width / 2), z: w.start.z + d.z * (o.dist - o.width / 2) },
                b: { x: w.start.x + d.x * (o.dist + o.width / 2), z: w.start.z + d.z * (o.dist + o.width / 2) }
            }));
        });
        const blocking = pieces.filter(p => !SOFT.test(p.assetId) && !p.cat?.fitWindow && !/^kitchen_(sink|hob|countertop|upstand)$/.test(p.assetId)); // zlew i płyta leżą w blacie
        const seen = new Set();
        for (const issue of checkWindows(windows, blocking)) if (!seen.has(issue.key)) { seen.add(issue.key); located.push({ ...issue, place: places.get(issue.key) }); }

        // Skrzydła okien otwierane do środka: od 0,95 m dwa (jak w modelu), węższe jedno z zawiasami z lewej albo prawej
        const sashes = floor.walls.filter(w => outer.has(w.id) && miters.has(w.id)).flatMap(w => {
            const d = wallDirection(w), m = miters.get(w.id);
            return (w.openings || []).filter(o => o.type === 'WINDOW' && !o.knee && !isTerraceDoor(w, o)).flatMap(o => {
                const s = insideOf(w, o, m), inward = [m.normal.x * s, m.normal.z * s], half = o.width / 2 - 0.05, two = o.width >= 0.95;
                const hinge = k => ({ x: w.start.x + d.x * (o.dist + k * half) + inward[0] * w.thickness / 2, z: w.start.z + d.z * (o.dist + k * half) + inward[1] * w.thickness / 2 });
                return (two ? [-1, 1] : [-1]).map(k => ({ key: `win:${o.id}`, hinge: hinge(k), along: [-k * d.x, -k * d.z], inward, length: two ? Math.min(half, 1) : 2 * half, sill: o.sill || 0, top: (o.sill || 0) + (o.height || 1.5) }));
            });
        });
        const taps = pieces.filter(p => p.assetId === 'kitchen_sink').map(p => { // bateria zlewu, w miejscu z modelu
            const s = Math.sin(p.rect.angle), c = Math.cos(p.rect.angle), a = -p.rect.w * 0.2, b = -p.rect.d * 0.3;
            return { ...p, name: 'Bateria zlewu', rect: { cx: p.rect.cx + a * c + b * s, cz: p.rect.cz - a * s + b * c, w: 0.03, d: p.rect.d * 0.3, angle: p.rect.angle } };
        });
        for (const issue of checkSashes(sashes, [...blocking.filter(p => !seen.has(p.key)), ...taps])) located.push({ ...issue, place: places.get(issue.key) });

        // Trójkąt roboczy: zlew, płyta i lodówka w jednym pomieszczeniu, punkty przed ich frontami
        const frontPoint = p => ({ x: p.rect.cx + Math.sin(p.rect.angle) * (p.rect.d / 2 + 0.3), z: p.rect.cz + Math.cos(p.rect.angle) * (p.rect.d / 2 + 0.3) });
        const ROLE = { sink: /^(kitchen_sink|cabinet_sink_80)$/, hob: /^kitchen_hob$/, fridge: /^(kitchen_fridge|appliance_fridge_60)$/ };
        const kitchens = rooms.flatMap((room, r) => {
            const inside = pieces.filter(p => polygonContains(room.outline, p.rect.cx, p.rect.cz)), pick = re => inside.find(p => re.test(p.assetId));
            const sink = pick(ROLE.sink), hob = pick(ROLE.hob), fridge = pick(ROLE.fridge);
            if (!sink || !hob || !fridge) return [];
            const key = `kitchen:${floorIdx}:${r}`, place = labelPlace(room.outline) || { x: sink.rect.cx, z: sink.rect.cz };
            places.set(key, { floorIdx, x: place.x, z: place.z, outline: room.outline });
            return [{ key, name: room.name, sink: frontPoint(sink), hob: frontPoint(hob), fridge: frontPoint(fridge) }];
        });
        for (const issue of checkKitchens(kitchens)) located.push({ ...issue, place: places.get(issue.key) });
    });
    return located;
}

const CHECK_TITLES = { DAYLIGHT: 'Doświetlenie', HEIGHT: 'Wysokość pomieszczeń', DOOR: 'Szerokość drzwi', SWING: 'Meble w polu otwierania drzwi', FRONT: 'Miejsce przed meblami', PASSAGE: 'Szerokość przejść', WINDOW: 'Meble przy oknach', SASH: 'Otwieranie okien', KITCHEN: 'Trójkąt roboczy kuchni' };

function renderChecksDialog() {
    const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
    const issues = getProjectChecks();
    checkMarks = issues.map(i => i.place).filter(Boolean);
    const box = document.getElementById('box-checks'), parts = [];
    if (!issues.length) parts.push(el('p', 'Nie znaleziono problemów.'));
    else parts.push(el('p', `Znaleziono ${issues.length}. Czerwone okręgi na rzucie pokazują miejsca; „Pokaż” przechodzi do rzutu.`));
    for (const [kind, title] of Object.entries(CHECK_TITLES)) {
        const own = issues.filter(i => i.kind === kind);
        if (!own.length) continue;
        parts.push(el('h3', `${title} (${own.length})`));
        for (const issue of own) {
            const row = el('div', '', 'check-row'), button = el('button', 'Pokaż', 'cad-btn');
            button.addEventListener('click', () => showCheckPlace(issue.place));
            row.append(el('span', `${projectData.floors[issue.place.floorIdx]?.name}: ${issue.message}`), button);
            parts.push(row);
        }
    }
    parts.push(el('p', `Progi: okna co najmniej 1:${CHECK_RULES.daylight} powierzchni podłogi pokoi, wysokość ${String(CHECK_RULES.height).replace('.', ',')} m (bez kondygnacji pod skosami), drzwi do pokoi ${Math.round(CHECK_RULES.door * 100)} cm, do łazienki ${Math.round(CHECK_RULES.wetDoor * 100)} cm, wejściowe ${Math.round(CHECK_RULES.entrance * 100)} cm (szerokość otworu), przed frontami szaf, szafek i urządzeń łazienki ${Math.round(CHECK_RULES.front * 100)} cm, przejście do mebli ${Math.round(CHECK_RULES.passage * 100)} cm i między drzwiami ${Math.round(CHECK_RULES.doorPassage * 100)} cm (krzesła można odsunąć), okna otwierane do środka co najmniej do ${CHECK_RULES.sash}°, trójkąt roboczy kuchni (zlew, płyta, lodówka) o bokach ${String(CHECK_RULES.legMin).replace('.', ',')}–${String(CHECK_RULES.legMax).replace('.', ',')} m. Kontrola pomocnicza, nie zastępuje sprawdzenia projektu.`));
    box.replaceChildren(...parts);
    rebuildEntireScene();
}

function showCheckPlace(place) {
    document.getElementById('cad-checks-dialog').classList.remove('show');
    isWallElevation2DMode = false;
    is2DOrthoMode = true;
    highlightedRoom = place.outline ? { floorId: projectData.floors[place.floorIdx].id, outline: place.outline } : null;
    switchFloor(place.floorIdx);
    camOrbit.target.set(place.x, projectData.floors[place.floorIdx].elevationY + 0.8, place.z);
    camOrbit.orthoScale = 5;
    updateCameraTransform();
    rebuildEntireScene();
}

document.getElementById('btn-checks').addEventListener('click', () => {
    closeAllDropdownMenus();
    renderChecksDialog();
    document.getElementById('cad-checks-dialog').classList.add('show');
});
['btn-close-checks-dialog', 'btn-done-checks-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => document.getElementById('cad-checks-dialog').classList.remove('show')));
document.getElementById('btn-hide-check-marks').addEventListener('click', () => { checkMarks = []; rebuildEntireScene(); setTelemetry('Ukryto znaczniki kontroli.'); });

/** Zamyka statystyki i pokazuje pokój na planie, z wypełnionym obrysem. */
function showRoomOnPlan(floorIdx, room) {
    document.getElementById('cad-stats-dialog').classList.remove('show');
    isWallElevation2DMode = false;
    is2DOrthoMode = true;
    highlightedRoom = { floorId: projectData.floors[floorIdx].id, outline: room.outline };
    switchFloor(floorIdx);
    const xs = room.outline.map(p => p[0]), zs = room.outline.map(p => p[1]);
    const width = Math.max(...xs) - Math.min(...xs), depth = Math.max(...zs) - Math.min(...zs);
    camOrbit.target.set((Math.max(...xs) + Math.min(...xs)) / 2, projectData.floors[floorIdx].elevationY + 0.8, (Math.max(...zs) + Math.min(...zs)) / 2);
    camOrbit.orthoScale = Math.max(4, depth * 1.3, width * 1.3 * window.innerHeight / window.innerWidth);
    updateCameraTransform();
    setTelemetry(`${room.number ? `${room.number} ` : ''}${room.name}: ${formatArea(room.area)}`);
}

function renderRoomsDialog() {
    const list = document.getElementById('list-rooms');
    const sections = projectData.floors.map((floor, floorIdx) => {
        const rooms = getRooms(floorIdx), counted = rooms.filter(r => !r.unlisted), section = document.createElement('section');
        const head = document.createElement('h3');
        head.textContent = `${floor.name}: ${counted.length ? `${counted.length} pom., razem ${formatArea(counted.reduce((s, r) => s + r.area, 0))}` : 'brak zamkniętych pomieszczeń'}`;
        section.append(head, ...rooms.map(room => roomRow(floor.id, room)));
        return section;
    });
    list.replaceChildren(...sections.reverse());
}

function roomRow(floorId, room) {
    const row = document.createElement('div');
    row.className = 'room-row' + (room.uncertain ? ' uncertain' : '');
    const number = document.createElement('span');
    number.textContent = room.number || '–';
    const name = document.createElement('input');
    Object.assign(name, { type: 'text', value: room.name, maxLength: 40 });
    name.setAttribute('aria-label', `Nazwa pomieszczenia ${room.number || room.name}`);
    name.addEventListener('change', () => {
        const value = name.value.trim();
        if (!value || value === room.name) { name.value = room.name; return; }
        executeWithUndo(`Zmień nazwę pomieszczenia „${room.name}”`, () => {
            const floor = projectData.floors.find(f => f.id === floorId);
            floor.rooms = floor.rooms || [];
            const stored = floor.rooms.find(r => r.id === room.id);
            if (stored) Object.assign(stored, { name: value }, stored.fromPlan && { renamed: true });
            else {
                const { x, z } = labelPlace(room.outline);
                room.id = nextId('room');
                floor.rooms.push({ id: room.id, name: value, x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 });
            }
        });
        // Bez przerysowania, żeby Tab przechodził do następnego pola; nazwa nowego pokoju zmienia sumę
        if (room.unlisted) renderRoomsDialog(); else room.name = value;
    });
    const area = document.createElement('span');
    area.className = 'room-area';
    area.textContent = formatArea(room.area);
    const remove = document.createElement('button');
    remove.className = 'cad-btn floor-remove';
    remove.textContent = 'Usuń';
    remove.title = room.fromPlan ? 'Usuń pomieszczenie odczytane z rzutu' : 'To pomieszczenie wynika ze ścian i znika razem z nimi';
    remove.disabled = !room.fromPlan;
    remove.addEventListener('click', () => {
        executeWithUndo(`Usuń pomieszczenie „${room.name}”`, () => {
            const floor = projectData.floors.find(f => f.id === floorId);
            floor.rooms = floor.rooms.filter(r => r.id !== room.id);
        });
        renderRoomsDialog();
    });
    row.append(number, name, area, remove);
    if (room.note) {
        const note = document.createElement('small');
        note.textContent = room.uncertain ? `Do sprawdzenia: ${room.note}` : room.note;
        row.append(note);
    }
    return row;
}

function createSlabOpeningMarker(h, color, opacity) {
    const group = new THREE.Group();
    const x0 = Math.min(h.x0, h.x1), x1 = Math.max(h.x0, h.x1), z0 = Math.min(h.z0, h.z1), z1 = Math.max(h.z0, h.z1);
    const fill = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0, z1 - z0),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set((x0 + x1) * 0.5, 0.01, (z0 + z1) * 0.5);
    const corners = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector3(x, 0.012, z));
    const material = new THREE.LineBasicMaterial({ color });
    group.add(
        fill,
        new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(corners), material),
        new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([corners[0], corners[2], corners[1], corners[3]]), material)
    );
    return group;
}

/** Balkon albo taras: płyta na poziomie podłogi piętra i balustrada na krawędziach, przy których nie ma ściany. */
function createBalcony3D(balcony, floor, thickness, material = null) {
    const group = new THREE.Group();
    const { x0, z0, x1, z1 } = balcony;
    const isSelected = selectedItem?.type === 'BALCONY' && selectedItem.id === balcony.id;
    const addBox = (w, h, d, x, y, z, mat) => {
        const mesh = new THREE.Mesh(metricBox(w, h, d), material || mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = !material && mat !== MAT.windowGlass;
        group.add(mesh);
        return mesh;
    };
    const finish = 0.03;
    addBox(x1 - x0, finish, z1 - z0, (x0 + x1) / 2, -finish / 2, (z0 + z1) / 2, isSelected ? MAT.wallSelected : MAT.terrace);
    addBox(x1 - x0, thickness - finish, z1 - z0, (x0 + x1) / 2, -finish - (thickness - finish) / 2, (z0 + z1) / 2, isSelected ? MAT.wallSelected : finishMaterial(facadeFinish(projectData.floors.indexOf(floor) - 1)));
    if (balcony.rail === 'NONE') return group;

    // Balustrada stoi 5 cm od krawędzi płyty
    const inset = 0.05, height = balcony.railHeight, size = 0.04;
    const metal = isSelected ? MAT.wallSelected : finishMaterial(houseFinish('frames'));
    const others = (floor.balconies || []).filter(b => b.id !== balcony.id);
    for (const edge of railingEdges(balcony, floor.walls, others)) {
        const isX = edge.side === 'N' || edge.side === 'S';
        const line = { N: z0 + inset, S: z1 - inset, W: x0 + inset, E: x1 - inset }[edge.side];
        const [lo, hi] = isX ? [x0, x1] : [z0, z1];
        const from = Math.max(isX ? edge.x0 : edge.z0, lo + inset), to = Math.min(isX ? edge.x1 : edge.z1, hi - inset);
        const length = to - from, mid = (from + to) / 2;
        const bar = (len, h, d, along, y, mat) => isX ? addBox(len, h, d, along, y, line, mat) : addBox(d, h, len, line, y, along, mat);

        bar(length + size, size, size + 0.01, mid, height - size / 2, metal);
        const posts = Math.max(1, Math.ceil(length / 1.5));
        for (let i = 0; i <= posts; i++) bar(size, height - size, size, from + length * i / posts, (height - size) / 2, metal);
        if (balcony.rail === 'GLASS') {
            for (let i = 0; i < posts; i++) bar(length / posts - size - 0.02, height - 0.14, 0.012, from + length * (i + 0.5) / posts, height / 2, MAT.windowGlass);
        } else {
            const count = Math.max(1, Math.round((height - size) / 0.13) - 1); // prześwit poniżej 12 cm
            for (let i = 1; i <= count; i++) bar(length, 0.018, 0.018, mid, (height - size) * i / (count + 1), metal);
        }
    }
    return group;
}

const allBalconies = floor => floor?.balconies || [];

/** Piętro, do którego należy ściana. */
const floorOfWall = wall => projectData.floors.find(f => f.walls.some(w => w.id === wall.id));

/** Przeszklone skrzydła drzwi balkonowych: w szerokich otwierane jest jedno z dwóch, zawsze do wnętrza. */
function addBalconyDoor(group, wall, op, miter, depth, addBox) {
    const frameMat = frameMaterial(op), f = 0.05, stile = 0.08;
    const out = balconyDirection(wall, op, miter.normal, allBalconies(floorOfWall(wall))) || 1;
    addBox(f, op.height, depth, -op.width / 2 + f / 2, op.height / 2, 0, frameMat);
    addBox(f, op.height, depth, op.width / 2 - f / 2, op.height / 2, 0, frameMat);
    addBox(op.width, f, depth, 0, op.height - f / 2, 0, frameMat);
    addBox(op.width, 0.03, depth, 0, 0.005, 0, frameMat); // niski próg

    const innerW = op.width - 2 * f, leafH = op.height - f - 0.025, leaves = innerW >= 1.2 ? 2 : 1, leafW = innerW / leaves;
    for (let i = 0; i < leaves; i++) {
        const s = leaves === 2 ? (i === 0 ? -1 : 1) : (op.flip ? 1 : -1); // strona zawiasów
        const isMoving = leaves === 1 || (op.flip ? i === 1 : i === 0);
        const hinge = new THREE.Group();
        hinge.position.set(s * innerW / 2, 0.022, 0);
        group.add(hinge);
        const part = (w, h, d, x, y, mat) => addBox(w, h, d, -s * x, y, 0, mat, hinge);
        part(stile, leafH, 0.06, stile / 2, leafH / 2, frameMat);
        part(stile, leafH, 0.06, leafW - stile / 2, leafH / 2, frameMat);
        part(leafW - 2 * stile, stile, 0.06, leafW / 2, stile / 2, frameMat);
        part(leafW - 2 * stile, stile, 0.06, leafW / 2, leafH - stile / 2, frameMat);
        const glass = part(leafW - 2 * stile, leafH - 2 * stile, 0.016, leafW / 2, leafH / 2, MAT.windowGlass);
        glass.castShadow = false;
        if (!isMoving) continue;

        part(0.025, 0.14, 0.12, leafW - stile / 2, Math.min(1.05, leafH / 2), MAT.inoxMetal);
        const state = { hinge, isOpen: false, targetAngle: 0 };
        animatedDoors.push(state);
        group.userData.interactable = {
            getPrompt: () => state.isOpen ? '[LPM / E] Zamknij drzwi balkonowe' : '[LPM / E] Otwórz drzwi balkonowe',
            interact: () => {
                state.isOpen = !state.isOpen;
                state.targetAngle = state.isOpen ? -out * s * Math.PI * 0.47 : 0;
            }
        };
        state.passage = group;
        walkthroughInteractables.push(group);
        const edge = s * op.width / 2, gap = [edge, leaves === 1 ? -edge : 0];
        openPassages.set(op.id, () => state.isOpen ? gap : null);
    }
}

/** Pionowa część okna kolankowego, przy zewnętrznym licu ściany; nad załamaniem zaczyna się okno w połaci. */
function addKneeWindow(group, wall, op, knee, height) {
    const frameMat = frameMaterial(op), f = 0.07, z = knee.out * (wall.thickness / 2 - 0.05);
    const addBox = (w, h, d, x, y, dz, mat) => {
        const mesh = new THREE.Mesh(boxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z + dz);
        mesh.castShadow = mat !== MAT.windowGlass;
        group.add(mesh);
    };
    for (const s of [-1, 1]) addBox(f, height, 0.1, s * (op.width - f) / 2, height / 2, 0, frameMat);
    addBox(op.width - 2 * f, f, 0.1, 0, f / 2, 0, frameMat);
    addBox(op.width - 2 * f, f, 0.1, 0, height - f / 2, 0, frameMat);
    addBox(op.width - 2 * f, height - 2 * f, 0.016, 0, height / 2, 0, MAT.windowGlass);
    addBox(op.width + 0.06, 0.03, 0.16, 0, -0.015, knee.out * 0.03, frameMat);
}

/** Okna kolankowe całego projektu: id otworu → { roof, window, top, out, wall, opening, floorIdx }. */
function collectKneeWindows() {
    const knees = new Map(), roofs = projectData.roofs || [];
    if (!roofs.length) return knees;
    projectData.floors.forEach((floor, floorIdx) => {
        for (const wall of floor.walls) {
            for (const opening of (wall.openings || [])) {
                if (!opening.knee || (activeTool === 'MOVE_OBJECT' && movingObject?.id === opening.id)) continue;
                const knee = kneeWindow(roofs, wall, opening);
                if (knee && knee.top - floor.elevationY - opening.sill > 0.3 && kneeWindowFits(roofs, knee)) {
                    knees.set(opening.id, { ...knee, wall, opening, floorIdx });
                }
            }
        }
    });
    return knees;
}

/** Dachy projektu razem z oknami, które należą do okien kolankowych w ścianach. */
const roofsWithKnees = (roofs = projectData.roofs || []) => currentKnees.size === 0 ? roofs : roofs.map(r => ({
    ...r, windows: [...(r.windows || []), ...[...currentKnees.values()].filter(k => k.roof.id === r.id).map(k => k.window)]
}));

/** Dach należy do całego budynku; w projekcie widać go razem z piętrem, które przykrywa. */
function isRoofShown(roof) {
    if (isWalkthroughFPP || isSectionView()) return true;
    if (!projectData.showRoofMesh) return false;
    const hiddenFloor = showAllFloorsInCad ? null : projectData.floors[projectData.activeFloorIndex + 1];
    return !hiddenFloor || roof.eave <= hiddenFloor.elevationY + 0.5;
}

/** Dachy bez przesuwanego właśnie okna albo lukarny (te rysuje podgląd). */
function roofsWithoutMoving() {
    const roofs = roofsWithKnees();
    if (activeTool !== 'MOVE_OBJECT' || !ROOF_ITEMS[movingObject?.type]) return roofs;
    const { list } = ROOF_ITEMS[movingObject.type];
    return roofs.map(r => ({ ...r, [list]: (r[list] || []).filter(x => x.id !== movingObject.id) }));
}

function buildRoofs() {
    const roofs = expandRoofs(roofsWithoutMoving());
    roofSolidGroup = null;
    if (!roofs.length) return;
    const pieces = cutChimneys(cutRoofWindows(visibleRoofPieces(roofs)), projectData.chimneys || []).filter(p => isRoofShown(p.roof.parent || p.roof));
    roofSolidGroup = new THREE.Group();
    roofPlanGroup = new THREE.Group();
    buildingGroup.add(roofSolidGroup, roofPlanGroup);
    const add = (object, parent, userData) => {
        object.userData = userData;
        parent.add(object);
        if (!isWalkthroughFPP) selectableObjects.push(object);
    };

    for (const roof of roofs) {
        const own = pieces.filter(p => p.roof === roof);
        if (!isRoofShown(roof.parent || roof) || (!own.length && !roof.parent)) continue;
        const isSelected = selectedItem?.id === roof.id;
        const mesh = new THREE.Mesh(buildRoofGeometry(own), [isSelected ? MAT.roofSelected : finishMaterial(roofFinish(roof)), finishMaterial(houseFinish('trim'))]);
        const ceiling = roofCeiling(roof, own);
        if (ceiling) roofSolidGroup.add(ceiling);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if (roof.parent) {
            const group = createDormerWalls(roof, currentRoofFaces);
            mesh.userData = { isRoof: true };
            group.add(mesh);
            const info = { kind: 'DORMER', roofItem: roof.dormer, roof: roof.parent };
            add(group, roofSolidGroup, info);
            // Na rzucie pas przy licu zostaje wolny, żeby dało się zaznaczyć ścianę i okna pod lukarną
            const { dormer } = roof, depth = roof.parent.ridge === 'X' ? roof.z1 - roof.z0 : roof.x1 - roof.x0;
            const near = Math.max(dormer.setback, 0.5), far = dormer.setback + depth;
            if (far - near > 0.1) {
                const a = pointOnRoof(roof.parent, dormer.side, dormer.along - dormer.width / 2, near);
                const b = pointOnRoof(roof.parent, dormer.side, dormer.along + dormer.width / 2, far);
                add(createPlanMarker(a, b, isSelected ? 0x339af0 : 0xffa94d, isSelected ? 0.4 : 0.15), roofPlanGroup, info);
            }
            continue;
        }

        add(mesh, roofSolidGroup, { kind: 'ROOF', roof });
        for (const win of (roof.windows || [])) {
            const isWinSelected = selectedItem?.id === win.id || (selectedItem?.type === 'OPENING' && win.id === `${selectedItem.id}:skos`);
            const knee = win.knee && [...currentKnees.values()].find(k => k.window === win);
            const isKneeActive = knee && knee.floorIdx === projectData.activeFloorIndex;
            const info = isKneeActive ? { kind: 'OPENING', floorIdx: knee.floorIdx, wall: knee.wall, opening: knee.opening }
                : knee ? { kind: 'ROOF', roof } : { kind: 'ROOF_WINDOW', roofItem: win, roof };
            add(createRoofWindow3D(roof, win, isWinSelected ? MAT.roofSelected : knee ? frameMaterial(knee.opening) : finishMaterial(readFinish(win.finish, 'frames') || houseFinish('frames'))), roofSolidGroup, info);
            const r = roofWindowRect(roof, win);
            add(createPlanMarker({ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z1 }, isWinSelected ? 0x339af0 : 0x74c0fc, isWinSelected ? 0.6 : 0.4), roofPlanGroup, info);
        }
    }

    addGutters(pieces.filter(p => !p.roof.parent), roofSolidGroup);
    addSoffits(pieces.filter(p => !p.roof.parent), roofSolidGroup);
    addGableFrames(roofSolidGroup);
    const points = roofLines(pieces).flatMap(([p, q]) => [p, q]).map(p => new THREE.Vector3(p.x, 20, p.z));
    const lines = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: 0xe8590c, depthTest: false })
    );
    lines.renderOrder = 5;
    roofPlanGroup.add(lines);
}

/** Pole widoczne z góry, nad wszystkim innym. */
function createPlanMarker(a, b, color, opacity) {
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.abs(b.x - a.x), Math.abs(b.z - a.z)),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((a.x + b.x) / 2, 19.9, (a.z + b.z) / 2);
    return mesh;
}

function createRoofWindow3D(roof, win, material = null) {
    const group = new THREE.Group();
    const slopeAngle = roof.pitch * Math.PI / 180;
    const depth = win.height * Math.cos(slopeAngle);
    const at = dist => {
        const p = pointOnRoof(roof, win.side, win.along, dist);
        return new THREE.Vector3(p.x, roof.eave + dist * Math.tan(slopeAngle), p.z);
    };
    // Oś Y okna biegnie w górę połaci, a Z na zewnątrz
    const up = at(1).sub(at(0)).normalize();
    const along = new THREE.Vector3(up.z, 0, -up.x).normalize();
    const out = new THREE.Vector3().crossVectors(along, up);
    if (out.y < 0) { along.negate(); out.negate(); }
    group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, up, out));
    group.position.copy(at(win.dist + depth / 2));

    const addBox = (w, h, d, x, y, z, mat) => {
        const mesh = new THREE.Mesh(boxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = mat !== MAT.windowGlass;
        group.add(mesh);
    };
    const f = 0.07, frame = material || finishMaterial(houseFinish('frames'));
    for (const s of [-1, 1]) {
        addBox(f, win.height, 0.16, s * (win.width - f) / 2, 0, 0, frame);
        addBox(win.width - 2 * f, f, 0.16, 0, s * (win.height - f) / 2, 0, frame);
    }
    addBox(win.width - 2 * f, win.height - 2 * f, 0.02, 0, 0, 0.02, material === MAT.previewInvalid ? material : MAT.windowGlass);
    return group;
}

/** Ściana czołowa lukarny cofniętej od ściany domu, z oknem, gdy się mieści; null, gdy lukarna stoi na ścianie. */
function dormerFront(roof, dormer) {
    if (dormer.setback < 0.05) return null;
    const tan = Math.tan(roof.pitch * Math.PI / 180), drop = roof.thickness * Math.hypot(1, tan);
    const base = roof.eave + dormer.setback * tan - drop;
    const at = s => pointOnRoof(roof, dormer.side, dormer.along + s * dormer.width / 2, dormer.setback + DORMER_WALL / 2);
    const sill = drop + 0.12, height = dormer.top - 0.45 - base - sill;
    return {
        base,
        wall: {
            id: dormer.id, start: at(-1), end: at(1), thickness: DORMER_WALL, height: 1,
            openings: height >= 0.3 && dormer.width >= 0.9
                ? [{ id: 'okno', type: 'WINDOW', dist: dormer.width / 2, width: dormer.width - 0.5, height, sill }] : []
        }
    };
}

/** Ścianki boczne lukarny, a gdy jest cofnięta od lica ściany, także ściana czołowa z oknem. */
function createDormerWalls(own, faces, material = null) {
    const { parent: roof, dormer } = own;
    const group = new THREE.Group();
    const addMesh = (mesh, parent = group) => {
        if (material) mesh.material = material;
        mesh.castShadow = mesh.receiveShadow = !material;
        parent.add(mesh);
        return mesh;
    };
    const outside = finishMaterial(dormerFinish(dormer)), inside = finishMaterial(houseFinish('walls')), alongX = roof.ridge !== 'X';

    for (const [outer, inner] of dormerCheeks(own)) {
        const polygons = [];
        const tri = (mat, ...points) => polygons.push({ points, uv: points.map(p => [alongX ? p.x : p.z, p.y]), material: mat });
        // Kierunek ścianek zależy od strony dachu, więc obie strony trójkątów są rysowane
        const both = (mat, a, b, c) => { tri(mat, a, b, c); tri(mat, a, c, b); };
        both(outside, ...outer);
        both(inside, ...inner);
        for (let i = 0; i < 3; i++) {
            const k = (i + 1) % 3;
            both(outside, outer[i], outer[k], inner[k]);
            both(outside, outer[i], inner[k], inner[i]);
        }
        addMesh(groupedMesh(polygons));
    }

    const frontWall = dormerFront(roof, dormer);
    if (frontWall) {
        const { wall, base } = frontWall;
        const miter = solveWallMiters([wall]).get(wall.id);
        const shape = computeWallShape(wall, miter, { elevationY: base }, faces, true);
        const front = new THREE.Group();
        front.position.y = base;
        const paint = dormerPaint(own, wall, base);
        addMesh(paintedWall(wall, miter, shape, paint), front).userData.front = { wall, base, dormer, paint };
        const opShape = shape.openings.get('okno');
        if (opShape && !material) front.add(createOpening3DAssembly(wall, wall.openings[0], miter, opShape));
        group.add(front);
    }
    return group;
}

/** Grupa 0: wierzch z dachówką, grupa 1: spód i krawędzie. */
/** Rynny pod okapami i rury spustowe do terenu. Nic z tego nie jest zapisane: wynikają z połaci. */
function addGutters(pieces, parent) {
    const runs = eaveRuns(pieces);
    if (!runs.length) return;
    const metal = finishMaterial(houseFinish('trim')), group = new THREE.Group(), R = 0.065;
    for (const run of runs) {
        const dx = run.q.x - run.p.x, dz = run.q.z - run.p.z, length = Math.hypot(dx, dz);
        if (length < 0.1) continue;
        // Rynna wisi przed krawędzią dachu, tuż pod wierzchem połaci
        Object.assign(run, { dir: { x: dx / length, z: dz / length }, out: { x: dz / length, z: -dx / length }, bottom: run.y - 0.07 });
        const gutter = new THREE.Mesh(new THREE.CylinderGeometry(R, R, length, 10, 1, false, 0, Math.PI), metal);
        gutter.position.set((run.p.x + run.q.x) / 2 + run.out.x * R, run.bottom, (run.p.z + run.q.z) / 2 + run.out.z * R);
        gutter.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(run.dir.x, 0, run.dir.z));
        gutter.rotateY(Math.PI / 2);
        group.add(gutter);
    }
    const tube = (from, to) => {
        const dir = to.clone().sub(from), mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, dir.length(), 10), metal);
        mesh.position.copy(from).add(to).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        group.add(mesh);
    };
    for (const pipe of downpipes(runs)) {
        const near = p => Math.hypot(p.x - pipe.x, p.z - pipe.z);
        const run = runs.filter(r => r.dir).sort((a, b) => Math.min(near(a.p), near(a.q)) - Math.min(near(b.p), near(b.q)))[0];
        if (!run) continue;
        const roof = pieces.find(p => Math.abs(heightOn(p, run.p.x, run.p.z) - run.y) < 0.02)?.roof, isAtStart = near(run.p) < near(run.q), end = isAtStart ? run.p : run.q, s = isAtStart ? 1 : -1;
        // Wzdłuż okapu rura cofa się na ścianę: za okap szczytowy albo ramę szczytu, które wystają przed narożnik domu
        const frame = roof?.type === 'GABLE' && (roof.frames || []).map(readFrame).find(f => f && f.end === (end[roof.ridge === 'X' ? 'x' : 'z'] < (roof.ridge === 'X' ? roof.x0 + roof.x1 : roof.z0 + roof.z1) / 2 ? 0 : 1));
        const back = 0.12 + (roof?.overhang || 0) + (frame ? frame.depth : 0), overhang = roof?.overhang || 0;
        const at = (away, y) => new THREE.Vector3(end.x + run.dir.x * s * back + run.out.x * away, y, end.z + run.dir.z * s * back + run.out.z * away);
        const top = at(R, run.bottom - 0.03), knee = at(0.06 - overhang, run.bottom - Math.max(0.12, overhang)), base = terrainAt(knee.x, knee.z);
        if (knee.y - base < 0.3) continue;
        tube(top, knee);
        tube(knee, knee.clone().setY(base));
    }
    group.traverse(o => { o.castShadow = true; });
    group.userData = { kind: 'GUTTER' };
    parent.add(group);
}

/** Ramy szczytów: portal przed ścianą szczytową, od terenu pod wysunięty dach. Zapisane są tylko wymiary (roof.frames). */
function gableFrames() {
    const roofs = projectData.roofs || [];
    return roofs.flatMap(roof => (roof.frames || []).flatMap(own => {
        const frame = readFrame(own);
        if (!frame || roof.type !== 'GABLE' || !gableEnds(roof, roofs)[frame.end]) return [];
        const along = (roof.ridge === 'X' ? [roof.x0, roof.x1] : [roof.z0, roof.z1])[frame.end], sides = roof.ridge === 'X' ? [roof.z0, roof.z1] : [roof.x0, roof.x1];
        const base = Math.min(...sides.map(s => roof.ridge === 'X' ? terrainAt(along, s) : terrainAt(s, along)));
        const solid = frameSolid(roof, frame, base);
        return solid ? [{ roof, own, frame, solid, base }] : [];
    }));
}

const frameFinish = own => readFinish(own.finish, 'facade') || houseFinish('trim');

function addGableFrames(parent) {
    for (const { roof, own, solid } of gableFrames()) {
        if (!isRoofShown(roof)) continue;
        const shape = new THREE.Shape(solid.outline.map(p => new THREE.Vector2(p.s, p.y)));
        const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: solid.to - solid.from, bevelEnabled: false }), selectedItem?.id === roof.id ? MAT.roofSelected : finishMaterial(frameFinish(own)));
        if (solid.axis === 'X') { mesh.rotation.y = -Math.PI / 2; mesh.position.x = solid.to; } else mesh.position.z = solid.from;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData = { kind: 'GABLE_FRAME', roof, frame: own };
        parent.add(mesh);
        if (!isWalkthroughFPP) selectableObjects.push(mesh);
    }
}

/** Słupki ram zatrzymują osobę w spacerze. */
const frameSolids = () => gableFrames().flatMap(({ roof, frame, solid }) => {
    const c = (solid.from + solid.to) / 2, d = solid.to - solid.from, sides = roof.ridge === 'X' ? [roof.z0, roof.z1] : [roof.x0, roof.x1];
    return [sides[0] + frame.width / 2, sides[1] - frame.width / 2].map(s => {
        const [x, z, w, l] = roof.ridge === 'X' ? [c, s, d, frame.width] : [s, c, frame.width, d];
        return boxSolid(x, z, w, l, solid.outline.reduce((y, p) => Math.min(y, p.y), Infinity), roof.eave, 0);
    });
});

async function editGableFrame() {
    const roof = selectedRoof();
    if (roof?.type !== 'GABLE') return;
    const free = gableEnds(roof, projectData.roofs), names = roof.ridge === 'X' ? ['lewy na planie', 'prawy na planie'] : ['górny na planie', 'dolny na planie'];
    const now = (roof.frames || []).map(readFrame).filter(Boolean), first = now[0] || readFrame({ end: 0 });
    const options = [['none', 'bez ramy'], ...[0, 1].filter(e => free[e]).map(e => [String(e), names[e]]), ...(free[0] && free[1] ? [['both', 'oba']] : [])];
    const values = await askValues('Rama szczytu', [
        { id: 'end', label: 'Szczyt', value: now.length > 1 ? 'both' : now.length ? String(now[0].end) : 'none', options },
        { id: 'depth', label: 'Wysunięcie przed ścianę [cm]', value: Math.round(first.depth * 100), step: 5, min: 5, max: 150 },
        { id: 'width', label: 'Szerokość słupków [cm]', value: Math.round(first.width * 100), step: 5, min: 10, max: 200 },
        { id: 'band', label: 'Szerokość pasa pod dachem [cm]', value: Math.round(first.band * 100), step: 5, min: 10, max: 200 }
    ]);
    if (!values) return;
    const finishes = roof.frames || [], ends = values.end === 'none' ? [] : values.end === 'both' ? [0, 1] : [Number(values.end)];
    const frames = ends.map(end => {
        const finish = (finishes.find(f => f.end === end) || finishes[0])?.finish;
        return readFrame({ end, depth: values.depth / 100, width: values.width / 100, band: values.band / 100, ...(finish && { finish }) });
    }).filter(Boolean);
    executeWithUndo('Rama szczytu', () => { setOrDelete(selectedRoof(), 'frames', frames.length ? frames : null); });
    const drawn = gableFrames().filter(f => f.roof.id === roof.id).length;
    setTelemetry(drawn < frames.length ? 'Ramy nie da się narysować: słupki są za szerokie albo okap za nisko.' : frames.length ? 'Dodano ramę szczytu. Kolor zmienisz narzędziem „Maluj”.' : 'Szczyt bez ramy.', drawn < frames.length);
}

/** Podbitki: poziomy spód okapu od krawędzi połaci do lica ściany, w wykończeniu krawędzi i spodu dachu. */
function addSoffits(pieces, parent) {
    const material = finishMaterial(houseFinish('trim')), group = new THREE.Group();
    for (const s of soffits(pieces)) {
        const shape = new THREE.Shape(s.polygon.map(v => new THREE.Vector2(v.x, v.z)));
        const geom = new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2); // (x, z) kształtu → (x, 0, z), lico w dół
        const mesh = new THREE.Mesh(geom, material);
        mesh.position.y = s.y - 0.005;
        mesh.receiveShadow = true;
        group.add(mesh);
    }
    if (!group.children.length) return;
    group.userData = { kind: 'GUTTER' };
    parent.add(group);
}

/** Kominy: od stropu najniższej kondygnacji do czapy ponad dachem. */
function buildChimneys() {
    const chimneys = projectData.chimneys || [];
    if (!chimneys.length || !roofSolidGroup || !(projectData.roofs || []).some(isRoofShown)) return;
    const faces = roofFaces(expandRoofs(projectData.roofs || [])), base = Math.min(...projectData.floors.map(f => f.elevationY));
    const brick = finishMaterial(readFinish({ id: 'brick', color: '#8b4a36', size: '25x6.5' })), cap = finishMaterial(readFinish({ id: 'concrete', color: '#9a9ea2' }));
    for (const ch of chimneys) {
        const top = chimneyTopOf(ch, faces), isSelected = isItemSelected('CHIMNEY', ch.id), group = new THREE.Group();
        const shaft = new THREE.Mesh(metricBox(ch.width, top - 0.08 - base, ch.depth), isSelected ? MAT.roofSelected : brick);
        shaft.position.set(ch.x, (top - 0.08 + base) / 2, ch.z);
        const slab = new THREE.Mesh(metricBox(ch.width + 0.12, 0.08, ch.depth + 0.12), isSelected ? MAT.roofSelected : cap);
        slab.position.set(ch.x, top - 0.04, ch.z);
        group.add(shaft, slab);
        group.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
        group.userData = { kind: 'CHIMNEY', chimney: ch };
        roofSolidGroup.add(group);
        if (!isWalkthroughFPP) selectableObjects.push(group);
    }
}

const chimneyTopOf = (ch, faces = roofFaces(expandRoofs(projectData.roofs || []))) =>
    ch.top ?? chimneyTop(faces, ch) ?? Math.max(...projectData.floors.map(f => f.elevationY + (f.defaultHeight || 2.7))) + 1;

async function placeChimney(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    const values = await askValues('Komin', [
        { id: 'width', label: 'Szerokość [m] (X)', value: 0.5, step: 0.05, min: 0.2, max: 3 },
        { id: 'depth', label: 'Głębokość [m] (Z)', value: 0.5, step: 0.05, min: 0.2, max: 3 },
        { id: 'top', label: 'Wierzch czapy [m] (0 = 60 cm nad najwyższym punktem dachu)', value: 0, step: 0.05 }
    ]);
    if (!values) return;
    const ch = { id: `ch_${Date.now().toString(36)}`, x: Math.round(pt.x * 100) / 100, z: Math.round(pt.z * 100) / 100, width: Math.max(0.2, values.width || 0.5), depth: Math.max(0.2, values.depth || 0.5) };
    if (values.top > 0) ch.top = values.top;
    executeWithUndo('Komin', () => { (projectData.chimneys ||= []).push(ch); });
    setTelemetry(`Dodano komin ${ch.width.toFixed(2)} × ${ch.depth.toFixed(2)} m, czapa na ${formatElevation(chimneyTopOf(ch))}. Delete: usuń po zaznaczeniu.`);
}

function buildRoofGeometry(pieces) {
    const pos = [], uvs = [], topIdx = [], bottomIdx = [], edgeIdx = [];
    const push = (x, y, z, u, v) => { pos.push(x, y, z); uvs.push(u, v); return pos.length / 3 - 1; };
    for (const piece of pieces) {
        const { polygon, a, b, vt } = piece;
        const stretch = Math.hypot(1, a, b);
        const uv = p => Math.abs(a) > Math.abs(b) ? [p.z, p.x * stretch * Math.sign(a)] : [p.x, p.z * stretch * (Math.sign(b) || 1)];
        const top = polygon.map(p => push(p.x, heightOn(piece, p.x, p.z), p.z, ...uv(p)));
        const bottom = polygon.map(p => push(p.x, heightOn(piece, p.x, p.z) - vt, p.z, ...uv(p)));
        // Wielokąty są prawoskrętne w układzie (x, z), więc przy osi Y w górę kolejność trzeba odwrócić
        for (let i = 1; i + 1 < polygon.length; i++) {
            topIdx.push(top[0], top[i + 1], top[i]);
            bottomIdx.push(bottom[0], bottom[i], bottom[i + 1]);
        }
        polygon.forEach((p, i) => {
            const q = polygon[(i + 1) % polygon.length];
            const yp = heightOn(piece, p.x, p.z), yq = heightOn(piece, q.x, q.z);
            const side = r => Math.abs(q.x - p.x) > Math.abs(q.z - p.z) ? r.x : r.z;
            const v = [push(p.x, yp - vt, p.z, side(p), yp - vt), push(q.x, yq - vt, q.z, side(q), yq - vt), push(q.x, yq, q.z, side(q), yq), push(p.x, yp, p.z, side(p), yp)];
            edgeIdx.push(v[0], v[2], v[1], v[0], v[3], v[2]);
        });
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex([...topIdx, ...bottomIdx, ...edgeIdx]);
    geom.addGroup(0, topIdx.length, 0);
    geom.addGroup(topIdx.length, bottomIdx.length + edgeIdx.length, 1);
    geom.computeVertexNormals();
    return reuseGeometry(geom);
}

// ============================================================================
// 6. INTERACTIVE CAD TOOLS (Default: SELECT & NAVIGATE — no accidental walls!)
// ============================================================================
let activeTool = 'SELECT';
let activeCatalogId = 'cabinet_base_60';
let activeMepCategory = 'SOCKET_230';
let freeFurnitureYaw = 0;
let hoverPointer = null; // ostatnie położenie kursora nad widokiem, do odświeżenia podglądu bez ruchu myszy

let wallChainStart = null;
let slabOpeningStart = null;
let roofStart = null;
let stairStart = null;
let balconyStart = null;
let currentKnees = new Map(); // okna kolankowe wyliczone przy ostatniej przebudowie sceny
let calibrationPtA = null;
let calibrationPtB = null;
let pendingSwitchId = null, pendingSwitchKey = 0;
let heatingStart = null;
let sectionStart = null;
let selectedItem = null;
let selectedItems = []; // zaznaczenie wielu elementów; selectedItem jest w nim elementem głównym
let selectAdditive = false; // Ctrl albo Shift przy ostatnim kliknięciu

/** Zaznaczone elementy: lista, gdy jest w niej element główny, inaczej sam element główny (ustawiany w wielu miejscach). */
function selectionList() {
    if (!selectedItem) return [];
    return selectedItems.some(i => itemKey(i) === itemKey(selectedItem)) ? selectedItems : [selectedItem];
}

function isItemSelected(type, id) {
    return selectionList().some(i => i.id === id && (!type || i.type === type));
}

function setSelection(items, primary = null) {
    selectedItems = items;
    selectedItem = primary ?? items.at(-1) ?? null;
}

/** Element danych, który przedstawia obiekt sceny, w tej samej postaci co selectedItem. */
function objectItem(curr) {
    const d = curr.userData, kind = d.kind;
    if (kind === 'WALL') return { type: 'WALL', id: d.wall.id };
    if (kind === 'OPENING') return { type: 'OPENING', id: d.opening.id, wallId: d.wall.id, opening: d.opening };
    if (kind === 'FURNITURE') return { type: 'FURNITURE', id: d.furn.id };
    if (kind === 'MEP' || kind === 'CEILING_LIGHT') return { type: kind, id: d.mep.id };
    if (kind === 'HEATING_FIELD') return { type: kind, id: d.field.id };
    if (kind === 'SLAB_OPENING') return { type: kind, id: d.slabOpening.id };
    if (ROOF_ITEMS[kind]) return { type: kind, id: d.roofItem.id };
    if (kind === 'BALCONY') return { type: kind, id: d.balcony.id };
    if (isPavingKind(kind)) return { type: 'PAVING', id: d.area.id };
    if (kind === 'SECTION') return { type: kind, id: d.section.id };
    if (kind === 'DIMENSION') return { type: kind, id: d.dimension.id };
    if (kind === 'STAIR') return { type: kind, id: d.stair.id };
    if (kind === 'ROOF' || kind === 'GABLE_FRAME') return { type: 'ROOF', id: d.roof.id };
    if (kind === 'COLUMN') return { type: kind, id: d.column.id };
    if (kind === 'NOTE') return { type: kind, id: d.note.id };
    if (kind === 'CHIMNEY') return { type: kind, id: d.chimney.id };
    return null;
}

const SELECTION_NAMES = {
    WALL: ['ściana', 'ściany', 'ścian'], OPENING: ['otwór', 'otwory', 'otworów'], FURNITURE: ['mebel', 'meble', 'mebli'],
    MEP: ['punkt instalacji', 'punkty instalacji', 'punktów instalacji'], CEILING_LIGHT: ['lampa', 'lampy', 'lamp'],
    HEATING_FIELD: ['pole podłogówki', 'pola podłogówki', 'pól podłogówki'], SLAB_OPENING: ['otwór w stropie', 'otwory w stropie', 'otworów w stropie'],
    ROOF_WINDOW: ['okno dachowe', 'okna dachowe', 'okien dachowych'], DORMER: ['lukarna', 'lukarny', 'lukarn'], BALCONY: ['balkon', 'balkony', 'balkonów'],
    PAVING: ['element otoczenia', 'elementy otoczenia', 'elementów otoczenia'], SECTION: ['przekrój', 'przekroje', 'przekrojów'],
    DIMENSION: ['wymiar', 'wymiary', 'wymiarów'], NOTE: ['notatka', 'notatki', 'notatek'], CHIMNEY: ['komin', 'kominy', 'kominów'], STAIR: ['schody', 'schody', 'schodów'], ROOF: ['dach', 'dachy', 'dachów'], COLUMN: ['słup', 'słupy', 'słupów']
};

/** Obiekty aktywnego piętra z ich elementami, bez dachów, przekrojów i działki, które nie należą do piętra. */
function floorObjects() {
    const skip = new Set(['ROOF', 'SECTION', ...Object.keys(ROOF_ITEMS)]), seen = new Set(), found = [];
    for (const object of selectableObjects) {
        const item = objectItem(object);
        if (!item || skip.has(item.type) || seen.has(itemKey(item))) continue;
        if (item.type === 'PAVING' && isPlotArea(object.userData.area)) continue;
        seen.add(itemKey(item));
        found.push({ item, object });
    }
    return found;
}

const selectAllOnFloor = () => floorObjects().map(({ item }) => item);

/** Obrys elementu na rzucie w metrach, do wyboru prostokątem. */
function planShape(item, object) {
    const d = object.userData;
    if (item.type === 'WALL' || item.type === 'OPENING') {
        const { start: a, end: b } = d.wall, length = dist2D(a, b) || 1, ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
        if (item.type === 'OPENING') {
            const { dist, width } = d.opening;
            return { points: [[a.x + ux * (dist - width / 2), a.z + uz * (dist - width / 2)], [a.x + ux * (dist + width / 2), a.z + uz * (dist + width / 2)]], closed: false };
        }
        const t = (d.wall.thickness || 0.24) / 2, nx = -uz * t, nz = ux * t;
        return { points: [[a.x + nx, a.z + nz], [b.x + nx, b.z + nz], [b.x - nx, b.z - nz], [a.x - nx, a.z - nz]], closed: true };
    }
    const area = item.type === 'PAVING' ? d.area : null;
    if (area?.points?.length > 1 && area.kind !== 'COVER') return { points: area.points.map(p => [p.x, p.z]), closed: isFence(area) ? !!area.closed : !['PATH', 'LIMIT', 'HEDGE'].includes(area.kind) };
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return null;
    return { points: [[box.min.x, box.min.z], [box.max.x, box.min.z], [box.max.x, box.max.z], [box.min.x, box.max.z]], closed: true };
}

let marquee = null; // prostokąt zaznaczania na rzucie: { x0, y0 } w pikselach ekranu

function drawMarquee(x, y) {
    let el = document.getElementById('selection-marquee');
    if (!el) {
        el = document.createElement('div');
        el.id = 'selection-marquee';
        el.style.cssText = 'position:fixed;pointer-events:none;z-index:50;border:1px solid var(--ui-accent);background:var(--ui-accent-soft)';
        document.body.appendChild(el);
    }
    const { x0, y0 } = marquee;
    Object.assign(el.style, { display: 'block', left: `${Math.min(x0, x)}px`, top: `${Math.min(y0, y)}px`, width: `${Math.abs(x - x0)}px`, height: `${Math.abs(y - y0)}px`, borderStyle: dragMode(x0, x) === 'WINDOW' ? 'solid' : 'dashed' });
}

/** Dokłada do zaznaczenia to, co obejmuje (w prawo) albo czego dotyka (w lewo) prostokąt narysowany na rzucie. */
function finishMarquee(x, y) {
    const start = marquee;
    marquee = null;
    document.getElementById('selection-marquee')?.style.setProperty('display', 'none');
    const a = getFloorIntersectionXZ(start.x0, start.y0), b = getFloorIntersectionXZ(x, y);
    if (!a || !b) return;
    const found = floorObjects(), byKey = new Map(found.map(f => [itemKey(f.item), f.item]));
    const shapes = found.map(({ item, object }) => ({ key: itemKey(item), ...planShape(item, object) })).filter(s => s.points);
    const picked = rectSelect(shapes, { x0: a.x, z0: a.z, x1: b.x, z1: b.z }, dragMode(start.x0, x)).map(key => byKey.get(key));
    const list = selectionList(), have = new Set(list.map(itemKey));
    setSelection([...list, ...picked.filter(i => !have.has(itemKey(i)))]);
    rebuildEntireScene();
    updateActiveToolSummary();
    const all = selectionList();
    setTelemetry(all.length ? `${selectionSummary(all, SELECTION_NAMES)} (Shift+przeciągnij w prawo: całe w środku, w lewo: wszystko, czego dotknie)` : 'Prostokąt nie objął żadnego elementu.');
}

/** Ramki wokół zaznaczonych obiektów, gdy zaznaczony jest więcej niż jeden. */
let selectionMarks = null; // { outer, inner, pivot }: ramki zaznaczenia, które przesuwa podgląd przesuwania grupy

function addSelectionMarks() {
    selectionMarks = null;
    if (selectionList().length < 2 && movingObject?.type !== 'GROUP') return;
    const box = new THREE.Box3(), all = new THREE.Box3(), material = new THREE.LineBasicMaterial({ color: 0x1971c2, depthTest: false, transparent: true });
    const outer = new THREE.Group(), inner = new THREE.Group();
    outer.add(inner);
    buildingGroup.add(outer);
    for (const object of selectableObjects) {
        const item = objectItem(object);
        if (!item || !isItemSelected(item.type, item.id)) continue;
        box.setFromObject(object);
        if (box.isEmpty()) continue;
        const size = box.getSize(new THREE.Vector3()).addScalar(0.04), center = box.getCenter(new THREE.Vector3());
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), material);
        lines.position.copy(center);
        lines.renderOrder = 10;
        inner.add(lines);
        all.union(box);
    }
    if (all.isEmpty()) return;
    const grid = v => Math.round(v / 0.05) * 0.05, middle = all.getCenter(new THREE.Vector3());
    selectionMarks = { outer, inner, pivot: { x: grid(middle.x), z: grid(middle.z) } };
    placeSelectionMarks();
}

/** Ustawia ramki zgodnie z przesuwaną grupą (wektor i obrót z movingObject). */
function placeSelectionMarks() {
    if (!selectionMarks) return;
    const { outer, inner, pivot } = selectionMarks, move = movingObject?.type === 'GROUP' ? movingObject : { delta: { x: 0, z: 0 }, quarter: 0 };
    outer.position.set(pivot.x + move.delta.x, 0, pivot.z + move.delta.z);
    outer.rotation.y = move.quarter * Math.PI / 2;
    inner.position.set(-pivot.x, 0, -pivot.z);
    wakeRenderer();
}

const GROUP_FIXED = new Set(['ROOF', 'SECTION', 'ROOF_WINDOW', 'DORMER']);
const ELEMENTS = ['element', 'elementy', 'elementów'];
const countOf = (n, forms = ELEMENTS) => `${n} ${polishNounForm(n, forms)}`;

// ---- Schowek: Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+D ----

let clipboard = null; // { elevation, entries: [{ type, data }], links }: kopie danych, bez scen

/** Lista piętra albo projektu, w której leży element danego rodzaju (do kopiowania i wklejania). */
const CLIP_LISTS = {
    WALL: ['walls', 'w'], FURNITURE: ['furnitures', 'furn'], COLUMN: ['columns', 'col'], SLAB_OPENING: ['slabOpenings', 'so'],
    HEATING_FIELD: ['floorHeating', 'fh'], BALCONY: ['balconies', 'ba'], STAIR: ['stairs', 'st'], DIMENSION: ['dimensions', 'dim'],
    CEILING_LIGHT: ['ceilingLights', 'mep'], MEP: ['mepPoints', 'mep'], PAVING: [null, 'pav'], NOTE: ['notes', 'note']
};

/** Kopie danych zaznaczonych elementów. Otwory i punkty na ścianach jadą w swoich ścianach, a same nie są kopiowane. */
function copySelection() {
    const floor = getActiveFloor(), items = withoutCovered(selectionList()), entries = [];
    for (const item of items) {
        const [list] = CLIP_LISTS[item.type] || [];
        const source = item.type === 'PAVING' ? pavingAreas() : list && floor[list];
        const data = source?.find(x => x.id === item.id);
        if (data) entries.push({ type: item.type, data: JSON.parse(JSON.stringify(data)) });
    }
    const ids = new Set(entries.flatMap(e => [e.data.id, ...(e.data.mep || []).map(m => m.id)]));
    const links = (floor.mepLinks || []).filter(l => ids.has(l.switchId) && ids.has(l.lightId)).map(l => ({ ...l }));
    const skipped = items.filter(i => !ids.has(i.id)).length; // punkty na skopiowanych ścianach jadą z nimi
    return entries.length ? { elevation: floor.elevationY, entries, links, skipped } : null;
}

/** Wkleja kopie na aktywne piętro w tym samym miejscu planu, z nowymi identyfikatorami, i zaczyna ich przesuwanie. */
function pasteEntries(clip, what) {
    if (!clip) {
        setTelemetry('Schowek jest pusty. Zaznacz elementy i naciśnij Ctrl+C.', true);
        return;
    }
    if (isSectionView()) ensurePlanView();
    let items = [];
    executeWithUndo(what, () => { items = insertCopies(clip, getActiveFloor()); });
    setSelection(items);
    rebuildEntireScene();
    updateActiveToolSummary();
    if (items.length > 1) startMovingGroup();
    else if (items.length) startMovingSelectedItem();
    if (movingObject) movingObject.isPaste = true;
    setTelemetry(`${what}: ${selectionSummary(items, SELECTION_NAMES)}. Stoją w tym samym miejscu planu: przesuń kursor i kliknij nowe miejsce albo Esc, żeby zostały.`);
}

/** Wstawia kopie ze schowka na piętro z nowymi identyfikatorami (wywoływać w executeWithUndo). Zwraca nowe elementy. */
function insertCopies(clip, floor) {
    const items = [];
    {
        const lift = floor.elevationY - clip.elevation, ids = new Map();
        const fresh = (old, prefix) => { const id = nextId(prefix); ids.set(old, id); return id; };
        const copies = clip.entries.map(({ type, data }) => {
            const copy = JSON.parse(JSON.stringify(data));
            copy.id = fresh(data.id, CLIP_LISTS[type][1]);
            (copy.openings || []).forEach(o => { o.id = fresh(o.id, 'op'); });
            (copy.mep || []).forEach(m => { m.id = fresh(m.id, 'mep'); });
            (copy.gates || []).forEach(g => { g.id = fresh(g.id, 'gate'); });
            if (type === 'DIMENSION') for (const end of [copy.a, copy.b]) if (typeof end.y === 'number') end.y += lift;
            return { type, copy };
        });
        for (const { type, copy } of copies) {
            if (type === 'FURNITURE' && copy.wallId) copy.wallId = ids.get(copy.wallId) || (floor.walls.some(w => w.id === copy.wallId) ? copy.wallId : null);
            if (type === 'PAVING') (projectData.outdoor ||= {}).areas = [...pavingAreas(), copy];
            else floor[CLIP_LISTS[type][0]] = [...(floor[CLIP_LISTS[type][0]] || []), copy];
            items.push({ type, id: copy.id });
        }
        const links = clip.links.map(l => ({ ...l, id: nextId('lnk'), switchId: ids.get(l.switchId), lightId: ids.get(l.lightId) }));
        if (links.length) floor.mepLinks = [...(floor.mepLinks || []), ...links];
    }
    return items;
}

// ---- Lustro, obrót o kąt, szyk, wyrównanie ----

/** Prostokąty zaznaczonych elementów na planie (z brył sceny), po kluczu elementu. */
function selectionBoxes(items) {
    const keys = new Set(items.map(itemKey)), boxes = new Map(), box = new THREE.Box3();
    for (const object of selectableObjects) {
        const item = objectItem(object);
        if (!item || !keys.has(itemKey(item))) continue;
        box.setFromObject(object);
        if (box.isEmpty()) continue;
        const old = boxes.get(itemKey(item)), b = { key: itemKey(item), x0: box.min.x, z0: box.min.z, x1: box.max.x, z1: box.max.z };
        boxes.set(b.key, old ? { key: b.key, x0: Math.min(old.x0, b.x0), z0: Math.min(old.z0, b.z0), x1: Math.max(old.x1, b.x1), z1: Math.max(old.z1, b.z1) } : b);
    }
    return boxes;
}

/** Zaznaczone elementy, które da się przekształcać, albo null z komunikatem. */
function editableSelection(action) {
    if (isSectionView()) { setTelemetry(`${action}: przełącz się na plan albo widok 3D.`, true); return null; }
    const items = withoutCovered(selectionList()).filter(i => !GROUP_FIXED.has(i.type));
    if (!items.length) { setTelemetry(`${action}: najpierw zaznacz elementy (Ctrl/Shift+klik, Ctrl+A albo prostokąt na rzucie).`, true); return null; }
    return items;
}

/** Środek zaznaczenia na siatce 5 cm. */
function selectionPivot(items) {
    const boxes = [...selectionBoxes(items).values()];
    if (!boxes.length) return { x: 0, z: 0 };
    const grid = v => Math.round(v / 0.05) * 0.05;
    return { x: grid((Math.min(...boxes.map(b => b.x0)) + Math.max(...boxes.map(b => b.x1))) / 2), z: grid((Math.min(...boxes.map(b => b.z0)) + Math.max(...boxes.map(b => b.z1))) / 2) };
}

function transformSelection(action, items, move) {
    let changed = 0;
    executeWithUndo(`${action} (${items.length})`, () => { changed = moveItems(getActiveFloor(), pavingAreas(), items, move, projectData.chimneys); });
    rebuildEntireScene();
    updateActiveToolSummary();
    setTelemetry(changed ? `${action}: zmieniono ${countOf(changed)}.` : `${action}: nic się nie zmieniło.`, !changed);
}

function mirrorSelection(axis) {
    const items = editableSelection('Lustro');
    if (items) transformSelection(axis === 'X' ? 'Lustro względem pionowej osi' : 'Lustro względem poziomej osi', items, { mirror: axis, c: selectionPivot(items) });
}

// Lustro względem osi wskazanej dwoma punktami na planie
let mirrorPick = null; // { items, boxes }: elementy zapamiętane przed wskazaniem osi

function startMirrorAxis() {
    const items = editableSelection('Lustro względem osi');
    if (!items) return;
    const boxes = [...selectionBoxes(items).values()];
    ensurePlanView();
    selectTool('MIRROR_AXIS');
    mirrorPick = { items, boxes };
    setTelemetry('Lustro: wskaż na planie dwa punkty osi (Shift: tylko w poziomie albo w pionie, Esc: anuluj).');
}

/** Ruch lustra; oś odchylona najwyżej o 1° od poziomu, pionu albo 45° przyjmuje dokładnie ten kąt. */
function mirrorMove(a, b) {
    const move = mirrorAcross(a, b), square = move && Math.round(move.angle / 90) * 90;
    return move && Math.abs(move.angle - square) <= 2 ? { ...move, angle: square } : move;
}

function previewMirrorAxis(clientX, clientY, shiftHeld) {
    const found = mirrorPick && measurePointAt(clientX, clientY, shiftHeld), [from] = measurePoints;
    if (!found) return;
    const y = found.p.y, move = from && mirrorMove(from, found.p);
    addMeasureLines([[from || found.p, found.p]], 0x9c36b5);
    if (move) {
        const t = itemsTransform(move);
        addMeasureLines(mirrorPick.boxes.flatMap(b => {
            const c = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]].map(([x, z]) => ({ ...t.point({ x, z }), y }));
            return c.map((p, i) => [p, c[(i + 1) % 4]]);
        }), 0x1971c2);
    }
    showFloatingBadge(clientX, clientY, [from ? 'Drugi punkt osi' : 'Pierwszy punkt osi', SNAP_NAMES[found.kind]].filter(Boolean).join(' | '));
}

async function clickMirrorAxis(clientX, clientY, shiftHeld) {
    const found = mirrorPick && measurePointAt(clientX, clientY, shiftHeld);
    if (!found) return;
    if (!measurePoints.length) { measurePoints = [found.p]; return; }
    const move = mirrorMove(measurePoints[0], found.p), { items } = mirrorPick;
    if (!move) { setTelemetry('Lustro: drugi punkt osi musi leżeć dalej od pierwszego.', true); return; }
    if (!canTurn(items, move.angle)) {
        measurePoints = [];
        setTelemetry('Schody, balkony, otwory w stropie, kominy i pola podłogówki odbijają się tylko względem osi poziomej, pionowej albo pod 45°. Wskaż taką oś (Shift) albo ujmij je z zaznaczenia.', true);
        return;
    }
    selectTool('SELECT');
    const values = await askValues('Lustro względem osi', [{ id: 'keep', label: 'Oryginał', value: 'NO', options: [['NO', 'Odbij zaznaczone elementy'], ['YES', 'Zostaw i wstaw odbitą kopię']] }]);
    if (!values) return;
    if (values.keep !== 'YES') { transformSelection('Lustro względem osi', items, move); return; }
    const clip = copySelection();
    if (!clip) { setTelemetry('Lustro: tych elementów nie da się skopiować.', true); return; }
    let copies = [];
    executeWithUndo(`Lustrzana kopia (${items.length})`, () => {
        const floor = getActiveFloor();
        copies = insertCopies(clip, floor);
        moveItems(floor, pavingAreas(), copies, move);
    });
    setSelection(copies);
    rebuildEntireScene();
    updateActiveToolSummary();
    setTelemetry(`Lustro: wstawiono odbitą kopię. ${selectionSummary(copies, SELECTION_NAMES)}.${clip.skipped ? ` Pominięto ${clip.skipped}.` : ''}`);
}

/** Okno z polami: fields = [{ id, label, value, step?, min?, max?, options? }]. Zwraca wartości albo null. */
function askValues(title, fields) {
    const dialog = document.getElementById('cad-values-dialog'), box = document.getElementById('values-dialog-fields');
    document.getElementById('values-dialog-title').textContent = title;
    box.innerHTML = '';
    for (const f of fields) {
        const label = document.createElement('label'), input = document.createElement(f.options ? 'select' : 'input');
        label.textContent = f.label;
        label.htmlFor = input.id = `values-${f.id}`;
        input.className = f.options ? 'ribbon-select' : 'dark-input';
        if (f.options) f.options.forEach(([value, text]) => input.add(new Option(text, value)));
        else if (f.type === 'color' || f.type === 'text') input.type = f.type;
        else Object.assign(input, { type: 'number', step: f.step ?? 0.1, ...(f.min !== undefined && { min: f.min }), ...(f.max !== undefined && { max: f.max }) });
        input.value = f.value;
        box.append(label, input);
    }
    dialog.classList.add('show');
    box.querySelector('input, select')?.focus();
    box.querySelector('input')?.select();
    return new Promise(resolve => {
        const done = ok => {
            dialog.classList.remove('show');
            dialog.removeEventListener('keydown', onKey);
            ['values-dialog-ok', 'values-dialog-cancel', 'values-dialog-close'].forEach(id => { document.getElementById(id).onclick = null; });
            resolve(ok ? Object.fromEntries(fields.map(f => { const v = document.getElementById(`values-${f.id}`).value; return [f.id, f.options || f.type ? v : parseFloat(String(v).replace(',', '.'))]; })) : null);
        };
        const onKey = e => { if (e.key === 'Enter') { e.preventDefault(); done(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
        dialog.addEventListener('keydown', onKey);
        document.getElementById('values-dialog-ok').onclick = () => done(true);
        document.getElementById('values-dialog-cancel').onclick = () => done(false);
        document.getElementById('values-dialog-close').onclick = () => done(false);
    });
}

let lastTurn = 90, lastArray = { count: 3, dx: 1, dz: 0 }, lastAlign = 'LEFT';

async function rotateSelectionByAngle() {
    const items = editableSelection('Obrót');
    if (!items) return;
    const values = await askValues('Obróć zaznaczone o kąt', [{ id: 'angle', label: 'Kąt [°], dodatni przeciwnie do wskazówek zegara na planie', value: lastTurn, step: 5 }]);
    if (!values || !Number.isFinite(values.angle) || !values.angle) return;
    lastTurn = values.angle;
    if (!canTurn(items, values.angle)) {
        setTelemetry('Schody, balkony, otwory w stropie i pola podłogówki obracają się tylko o wielokrotność 90°. Ujmij je z zaznaczenia albo wpisz taki kąt.', true);
        return;
    }
    transformSelection(`Obrót o ${values.angle}°`, items, { angle: values.angle, c: selectionPivot(items) });
}

async function arraySelection() {
    const items = editableSelection('Szyk');
    if (!items) return;
    const boxes = [...selectionBoxes(items).values()];
    const width = boxes.length ? Math.max(...boxes.map(b => b.x1)) - Math.min(...boxes.map(b => b.x0)) : 1;
    const values = await askValues('Szyk: kopie co odstęp', [
        { id: 'count', label: 'Liczba kopii', value: lastArray.count, step: 1, min: 1, max: 50 },
        { id: 'dx', label: 'Odstęp X [m] (w prawo)', value: lastArray.count === 3 && lastArray.dx === 1 ? Math.round(width * 100) / 100 || 1 : lastArray.dx, step: 0.05 },
        { id: 'dz', label: 'Odstęp Z [m] (w dół planu)', value: lastArray.dz, step: 0.05 }
    ]);
    if (!values) return;
    const count = Math.max(1, Math.min(50, Math.round(values.count || 0))), dx = values.dx || 0, dz = values.dz || 0;
    if (!dx && !dz) { setTelemetry('Szyk: wpisz odstęp różny od zera.', true); return; }
    lastArray = { count, dx, dz };
    const clip = copySelection();
    if (!clip) { setTelemetry('Szyk: tych elementów nie da się skopiować.', true); return; }
    const all = [...items];
    executeWithUndo(`Szyk: ${countOf(count, ['kopia', 'kopie', 'kopii'])}`, () => {
        const floor = getActiveFloor();
        for (let i = 1; i <= count; i++) {
            const copies = insertCopies(clip, floor);
            moveItems(floor, pavingAreas(), copies, { dx: dx * i, dz: dz * i });
            all.push(...copies);
        }
    });
    setSelection(all);
    rebuildEntireScene();
    updateActiveToolSummary();
    setTelemetry(`Szyk: ${countOf(count, ['kopia', 'kopie', 'kopii'])} co ${dx.toFixed(2)} m × ${dz.toFixed(2)} m. ${selectionSummary(all, SELECTION_NAMES)}.`);
}

const ALIGN_MODES = [['LEFT', 'Do lewej krawędzi'], ['RIGHT', 'Do prawej krawędzi'], ['TOP', 'Do górnej krawędzi'], ['BOTTOM', 'Do dolnej krawędzi'],
    ['CENTER_X', 'Środki w pionie (jedna kolumna)'], ['CENTER_Z', 'Środki w poziomie (jeden rząd)'], ['SPREAD_X', 'Rozłóż równo w poziomie'], ['SPREAD_Z', 'Rozłóż równo w pionie']];

async function alignSelection() {
    const items = editableSelection('Wyrównanie');
    if (!items) return;
    if (items.length < 2) { setTelemetry('Wyrównanie: zaznacz co najmniej dwa elementy.', true); return; }
    const values = await askValues('Wyrównaj zaznaczone', [{ id: 'mode', label: 'Sposób', value: lastAlign, options: ALIGN_MODES }]);
    if (!values) return;
    lastAlign = values.mode;
    const boxes = selectionBoxes(items), shifts = alignShifts([...boxes.values()], values.mode);
    let changed = 0;
    executeWithUndo(`Wyrównaj (${items.length})`, () => {
        const floor = getActiveFloor();
        for (const item of items) {
            const s = shifts.get(itemKey(item));
            if (s && (Math.abs(s.dx) > 1e-4 || Math.abs(s.dz) > 1e-4)) changed += moveItems(floor, pavingAreas(), [item], s, projectData.chimneys);
        }
    });
    rebuildEntireScene();
    updateActiveToolSummary();
    setTelemetry(changed ? `Wyrównano: przesunięto ${countOf(changed)} (${ALIGN_MODES.find(m => m[0] === values.mode)[1].toLowerCase()}).` : 'Elementy już są wyrównane.');
}

// ---- Kreator kuchni ----

let kitchenStart = null; // pierwszy punkt ciągu kuchennego
const KITCHEN_DEPTH = 0.6, ISLAND_OVERHANG = 0.35, YES_NO = [['1', 'Tak'], ['0', 'Nie']];

/** Punkt na licu ściany pod kursorem (co 5 cm wzdłuż osi) i strona ściany zwrócona do kursora. */
function kitchenPick(clientX, clientY) {
    mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, activeCamera);
    const hit = raycaster.intersectObjects(wallPickMeshes, false)[0];
    if (!hit) return null;
    const { wall } = hit.object.userData, d = wallDirection(wall), len = d.length;
    if (len < 0.3) return null;
    const dir = { x: d.x, z: d.z };
    const side = (hit.point.x - wall.start.x) * d.nx + (hit.point.z - wall.start.z) * d.nz >= 0 ? 1 : -1;
    const n = { x: d.nx * side, z: d.nz * side }, half = wall.thickness / 2;
    const along = Math.round(Math.max(0, Math.min(len, (hit.point.x - wall.start.x) * dir.x + (hit.point.z - wall.start.z) * dir.z)) / 0.05) * 0.05;
    return { wall, side, n, dir, along, point: { x: wall.start.x + dir.x * along + n.x * half, z: wall.start.z + dir.z * along + n.z * half } };
}

/** Ciąg od pierwszego punktu do drugiego: początek po lewej patrząc na ścianę, kierunek a w prawo. */
function kitchenRun(start, end) {
    const a = { x: start.n.z, z: -start.n.x }, u = p => p.x * a.x + p.z * a.z;
    const [p0, p1] = u(start.point) <= u(end.point) ? [start.point, end.point] : [end.point, start.point];
    return { wall: start.wall, side: start.side, n: start.n, a, origin: p0, length: Math.round((u(p1) - u(p0)) * 1000) / 1000, rotY: Math.atan2(start.n.x, start.n.z) };
}

function previewKitchen(clientX, clientY) {
    const pick = kitchenPick(clientX, clientY);
    if (!pick) return;
    const elevation = getActiveFloor().elevationY;
    const box = (origin, a, n, length, from = 0) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(length - from, 0.05), 0.86, KITCHEN_DEPTH), MAT.previewValid);
        const mid = from + (length - from) / 2;
        mesh.position.set(origin.x + a.x * mid + n.x * KITCHEN_DEPTH / 2, elevation + 0.43, origin.z + a.z * mid + n.z * KITCHEN_DEPTH / 2);
        mesh.rotation.y = Math.atan2(n.x, n.z);
        previewGroup.add(mesh);
    };
    if (!kitchenStart) {
        box({ x: pick.point.x - pick.n.z * 0.3, z: pick.point.z + pick.n.x * 0.3 }, { x: pick.n.z, z: -pick.n.x }, pick.n, 0.6);
        showFloatingBadge(clientX, clientY, 'Kliknij początek ciągu kuchennego na ścianie');
        return;
    }
    if (pick.wall.id !== kitchenStart.wall.id) {
        const runs = kitchenL(kitchenStart, pick);
        if (runs.error) { showFloatingBadge(clientX, clientY, `Kuchnia L: ${runs.error}`); return; }
        box(runs.a.origin, runs.a.a, runs.a.n, runs.a.length);
        box(runs.b.origin, runs.b.a, runs.b.n, runs.b.length, KITCHEN_DEPTH);
        showFloatingBadge(clientX, clientY, `Kuchnia narożna: ${runs.a.length.toFixed(2)} m + ${runs.b.length.toFixed(2)} m | kliknij (L albo U wybierzesz w oknie)`);
        return;
    }
    if (pick.side !== kitchenStart.side) { showFloatingBadge(clientX, clientY, 'Koniec ciągu musi leżeć po tej samej stronie ściany'); return; }
    const run = kitchenRun(kitchenStart, pick);
    box(run.origin, run.a, run.n, run.length);
    showFloatingBadge(clientX, clientY, `Ciąg kuchenny: ${run.length.toFixed(2)} m | kliknij koniec albo sąsiednią ścianę (L)`);
}

/** Kuchnia w kształcie L: dwa punkty na sąsiednich ścianach, narożnik na przecięciu ich lic. Ramię A od pierwszego punktu do narożnika, B od narożnika do drugiego. */
function kitchenL(first, second) {
    const d1 = first.dir, d2 = second.dir, cross = d1.x * d2.z - d1.z * d2.x;
    if (Math.abs(cross) < 0.5) return { error: 'ściany muszą się stykać pod kątem (jedna przy drugiej).' };
    const s = ((second.point.x - first.point.x) * d2.z - (second.point.z - first.point.z) * d2.x) / cross;
    const corner = { x: first.point.x + d1.x * s, z: first.point.z + d1.z * s };
    const leg = (pick, from, to) => {
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        return { wall: pick.wall, side: pick.side, n: pick.n, a: { x: (to.x - from.x) / (length || 1), z: (to.z - from.z) / (length || 1) }, origin: from, length: Math.round(length * 1000) / 1000, rotY: Math.atan2(pick.n.x, pick.n.z) };
    };
    const a = leg(first, first.point, corner), b = leg(second, corner, second.point);
    const inner = (first.n.x * (second.point.x - corner.x) + first.n.z * (second.point.z - corner.z)) > 0 && (second.n.x * (first.point.x - corner.x) + second.n.z * (first.point.z - corner.z)) > 0;
    if (!inner || a.length < 0.5 || b.length < 0.5) return { error: 'kliknij lica dwóch ścian tego samego pomieszczenia, które tworzą narożnik.' };
    return { a, b };
}

/** Otwory ściany ciągu jako odcinki u (nad nimi nie wiszą szafki). */
function runGaps(run) {
    const { start, end } = run.wall, wallLength = Math.hypot(end.x - start.x, end.z - start.z);
    return (run.wall.openings || []).map(op => {
        const c = { x: start.x + (end.x - start.x) * op.dist / wallLength, z: start.z + (end.z - start.z) * op.dist / wallLength };
        const u = (c.x - run.origin.x) * run.a.x + (c.z - run.origin.z) * run.a.z;
        return { u0: u - op.width / 2, u1: u + op.width / 2 };
    });
}

/** Trzecie ramię kuchni U: lico ściany naprzeciw pierwszej, na którą trafia ciąg drugiego ramienia. */
function kitchenU(runs) {
    const { a, b } = runs, from = { x: b.origin.x + b.n.x * 0.3, z: b.origin.z + b.n.z * 0.3 };
    let best = null;
    for (const wall of getActiveFloor().walls) {
        if (wall.id === b.wall.id) continue;
        const ex = wall.end.x - wall.start.x, ez = wall.end.z - wall.start.z, len = Math.hypot(ex, ez);
        const den = b.a.x * ez - b.a.z * ex;
        if (len < 0.3 || Math.abs(den) < 0.5 * len) continue; // tylko ściany w poprzek ciągu
        const t = ((wall.start.x - from.x) * ez - (wall.start.z - from.z) * ex) / den;
        const s = ((wall.start.x - from.x) * b.a.z - (wall.start.z - from.z) * b.a.x) / den;
        const face = t - wall.thickness / 2 * len / Math.abs(den);
        if (s < -0.01 || s > 1.01 || face < 1.8 || (best && face >= best.face)) continue;
        best = { wall, face };
    }
    if (!best) return null;
    const lengthB = Math.round(best.face / 0.05) * 0.05, corner = { x: b.origin.x + b.a.x * lengthB, z: b.origin.z + b.a.z * lengthB };
    const d = wallDirection(best.wall), n = { x: -b.a.x, z: -b.a.z };
    const side = d.nx * n.x + d.nz * n.z >= 0 ? 1 : -1;
    const c = { wall: best.wall, side, n, a: { x: -a.a.x, z: -a.a.z }, origin: corner, length: a.length, rotY: Math.atan2(n.x, n.z) };
    return { b: { ...b, length: Math.round(lengthB * 1000) / 1000 }, c };
}

/** Wyspa równoległa do ciągu `run`: tył szafek w odległości `gap` od frontów ciągu, fronty w stronę ściany. */
function islandRun(run, gap, from, length) {
    const n = { x: -run.n.x, z: -run.n.z }, a = { x: -run.a.x, z: -run.a.z }, back = KITCHEN_DEPTH + gap + 0.58;
    const origin = { x: run.origin.x + run.a.x * (from + length) + run.n.x * back, z: run.origin.z + run.a.z * (from + length) + run.n.z * back };
    return { wall: null, n, a, origin, length, rotY: Math.atan2(n.x, n.z) };
}

async function clickKitchen(clientX, clientY) {
    const pick = kitchenPick(clientX, clientY);
    if (!pick) { setTelemetry('Kuchnia: kliknij lico ściany.', true); return; }
    if (!kitchenStart) { kitchenStart = pick; setTelemetry('Kuchnia: kliknij koniec ciągu na tej samej ścianie albo na sąsiedniej (kuchnia w kształcie L albo U). Esc: anuluj.'); return; }
    const isL = pick.wall.id !== kitchenStart.wall.id;
    if (!isL && pick.side !== kitchenStart.side) { setTelemetry('Kuchnia: koniec ciągu musi leżeć po tej samej stronie ściany.', true); return; }
    const runs = isL ? kitchenL(kitchenStart, pick) : { a: kitchenRun(kitchenStart, pick) };
    if (runs.error) { setTelemetry(`Kuchnia: ${runs.error}`, true); return; }
    kitchenStart = null;
    clearPreviews();
    const u = isL ? kitchenU(runs) : null;
    const values = await askValues(isL ? `Kuchnia narożna: ${runs.a.length.toFixed(2)} m + ${runs.b.length.toFixed(2)} m` : 'Zabudowa kuchenna', [
        ...(isL ? [] : [{ id: 'length', label: 'Długość ciągu [m]', value: runs.a.length.toFixed(2), step: 0.05, min: 1 }]),
        ...(u ? [{ id: 'shape', label: 'Układ', value: 'L', options: [['L', 'L (dwie ściany)'], ['U', `U (do ściany naprzeciw, ${u.b.length.toFixed(2)} m)`]] },
            { id: 'lengthC', label: 'U: długość trzeciego ramienia [m]', value: u.c.length.toFixed(2), step: 0.05, min: 0.9 }] : []),
        { id: 'fridge', label: 'Słupek z lodówką', value: 'NONE', options: isL ? [['NONE', 'Bez lodówki'], ['A', 'Na początku (pierwsze kliknięcie)'], ['B', 'Na końcu (L: drugie kliknięcie, U: koniec trzeciego ramienia)']] : [['NONE', 'Bez lodówki'], ['START', 'Z lewej'], ['END', 'Z prawej']] },
        { id: 'sink', label: isL ? 'Zlew (na pierwszej ścianie)' : 'Zlew', value: '1', options: YES_NO },
        { id: 'dishwasher', label: 'Zmywarka przy zlewie', value: '1', options: YES_NO },
        { id: 'hob', label: isL ? 'Płyta grzewcza (na drugiej ścianie)' : 'Płyta grzewcza', value: '1', options: YES_NO },
        { id: 'hood', label: 'Okap nad płytą', value: '1', options: YES_NO },
        { id: 'wallCabinets', label: 'Szafki wiszące', value: '1', options: YES_NO },
        { id: 'upstand', label: 'Listwa przyblatowa', value: '1', options: YES_NO },
        { id: 'backsplash', label: 'Fartuch z płytek nad blatem', value: '1', options: YES_NO },
        { id: 'island', label: 'Wyspa (naprzeciw pierwszego ramienia, nie przy U)', value: 'NONE', options: [['NONE', 'Bez wyspy'], ['PLAIN', 'Szafki i hokery'], ['HOB', 'Z płytą grzewczą (zamiast płyty w ciągu)']] },
        { id: 'islandGap', label: 'Wyspa: przejście od frontów [m]', value: '1.20', step: 0.05, min: 0.9 },
        { id: 'islandLength', label: 'Wyspa: długość [m]', value: Math.min(2.4, Math.max(1.2, runs.a.length - (isL ? 1.8 : 0.6))).toFixed(2), step: 0.05, min: 0.6 },
        { id: 'front', label: 'Kolor frontów', value: lastFront, options: frontOptions() },
        ...handleFields()
    ]);
    if (!values) return;
    const flag = id => values[id] === '1', isU = !!u && values.shape === 'U';
    const islandKind = isU ? 'NONE' : values.island;
    const options = { sink: flag('sink'), dishwasher: flag('dishwasher'), hob: flag('hob') && islandKind !== 'HOB', hood: flag('hood') && islandKind !== 'HOB', wallCabinets: flag('wallCabinets'), fridge: values.fridge };
    if (!isL) runs.a.length = Math.round((values.length || runs.a.length) * 1000) / 1000;
    if (isU) { runs.b = u.b; runs.c = { ...u.c, length: Math.round((values.lengthC || u.c.length) * 1000) / 1000 }; }
    const plan = isU ? planKitchenU(runs.a.length, runs.b.length, runs.c.length, { ...options, fridge: { B: 'C' }[options.fridge] || options.fridge, gapsA: runGaps(runs.a), gapsB: runGaps(runs.b), gapsC: runGaps(runs.c) })
        : isL ? planKitchenL(runs.a.length, runs.b.length, { ...options, gapsA: runGaps(runs.a), gapsB: runGaps(runs.b) }) : planKitchen(runs.a.length, { ...options, gaps: runGaps(runs.a) });
    if (plan.error) { setTelemetry(`Kuchnia: ${plan.error.replace('ściana A', 'pierwsza ściana').replace('ściana B', 'druga ściana').replace('ściana C', 'trzecia ściana')}`, true); return; }
    // Ramiona zaczynające się w narożniku mają listwę i fartuch od lica sąsiedniej ściany.
    const legs = isU ? [[runs.a, plan.a, 0], [runs.b, plan.b, 0.015], [runs.c, plan.c, 0.015]] : isL ? [[runs.a, plan.a, 0], [runs.b, plan.b, 0.015]] : [[runs.a, plan, 0]];
    if (islandKind !== 'NONE') {
        const length = Math.round(values.islandLength * 1000) / 1000, gap = Number(values.islandGap) || 1.2;
        const free = runs.a.length - (isL ? KITCHEN_DEPTH + gap : 0);
        if (length > free + 1e-6) { setTelemetry(`Kuchnia: wyspa nie mieści się naprzeciw ciągu (najwyżej ${free.toFixed(2)} m).`, true); return; }
        const island = planIsland(length, { hob: islandKind === 'HOB' });
        if (island.error) { setTelemetry(`Kuchnia: ${island.error}`, true); return; }
        plan.island = island;
        legs.push([islandRun(runs.a, gap, Math.max(0, Math.min((runs.a.length - length) / 2, free - length)), length), island, 0]);
    }
    rememberFronts(values);
    const items = legs.flatMap(([run, part, from]) => kitchenFurniture(run, part, values.front, flag('upstand') ? from : null));
    items.forEach(f => setFronts(f, values));
    const total = legs.filter(([run]) => run.wall).reduce((sum, [run]) => sum + run.length, 0);
    executeWithUndo(`Zabudowa kuchenna ${total.toFixed(2)} m`, () => {
        getActiveFloor().furnitures.push(...items);
        if (values.backsplash === '1') legs.forEach(([run, part, from]) => { if (part.worktop && run.wall) addBacksplash(run, { u0: from ? from : part.worktop.u0, u1: part.worktop.u1 }); });
    });
    setSelection(items.map(f => ({ type: 'FURNITURE', id: f.id })));
    rebuildEntireScene();
    updateActiveToolSummary();
    showKitchenList(kitchenList(plan), total);
}

const KITCHEN_KINDS = { CABINET: 'Szafka', DRAWERS: 'Szafka z szufladami', SINK: 'Szafka pod zlew', DISHWASHER: 'Zmywarka', HOB: 'Szuflady pod płytą', CORNER: 'Szafka narożna',
    FRIDGE: 'Słupek z lodówką', HOOD: 'Okap', BASE: 'Blenda dolna', WALL: 'Blenda górna', WORKTOP: 'Blat' };

/** Zestawienie wstawionej zabudowy w oknie (z kitchenList). */
function showKitchenList(list, total) {
    const dialog = document.getElementById('cad-values-dialog'), box = document.getElementById('values-dialog-fields');
    document.getElementById('values-dialog-title').textContent = `Wstawiono kuchnię ${total.toFixed(2)} m: zestawienie`;
    box.innerHTML = '';
    let group = '';
    for (const row of list) {
        if (row.group !== group) {
            group = row.group;
            const head = document.createElement('strong');
            head.textContent = group;
            head.style.gridColumn = '1 / -1';
            box.append(head);
        }
        const name = document.createElement('span'), count = document.createElement('span');
        name.textContent = `${KITCHEN_KINDS[row.kind] || row.kind} ${Math.round(row.width * 100)} cm`;
        count.textContent = `${row.count} szt.`;
        box.append(name, count);
    }
    dialog.classList.add('show');
    const close = () => { dialog.classList.remove('show'); ['values-dialog-ok', 'values-dialog-cancel', 'values-dialog-close'].forEach(id => { document.getElementById(id).onclick = null; }); };
    ['values-dialog-ok', 'values-dialog-cancel', 'values-dialog-close'].forEach(id => { document.getElementById(id).onclick = close; });
    setTelemetry('Wstawiono zabudowę kuchenną. Pojedyncze szafki można przesuwać i usuwać, a przycisk „Fronty” zmienia ich kolor i uchwyty.');
}

/** Meble z układu planKitchen: położenie wzdłuż ciągu, tył przy licu ściany. Wyspa (run.wall null) dostaje głębszy blat i hokery,
 * ciąg przy ścianie listwę przyblatową od `upstandFrom` (null: bez listwy). */
function kitchenFurniture(run, plan, front, upstandFrom = null) {
    const r3 = v => Math.round(v * 1000) / 1000;
    const piece = (assetId, u, size, inset = 0) => {
        const cat = CATALOG_ITEMS[assetId];
        return {
            id: nextId('furn'), assetId, wallId: run.wall?.id || null, rotY: run.rotY, hazard: !!cat.hazard, front,
            pos: { x: r3(run.origin.x + run.a.x * u + run.n.x * inset), y: cat.mountY || 0, z: r3(run.origin.z + run.a.z * u + run.n.z * inset) },
            ...(size && { customSize: size })
        };
    };
    const base = { CABINET: 'kitchen_base', DRAWERS: 'kitchen_drawers', SINK: 'kitchen_base', DISHWASHER: 'kitchen_dishwasher', HOB: 'kitchen_drawers', CORNER: 'kitchen_base' };
    const sized = (id, width) => ({ ...CATALOG_ITEMS[id].size, x: width });
    const out = [];
    for (const m of plan.base) {
        const mid = m.u0 + m.width / 2;
        out.push(piece(base[m.kind], mid, sized(base[m.kind], m.width)));
        if (m.kind === 'SINK') out.push(piece('kitchen_sink', mid, null, 0.06));
        if (m.kind === 'HOB') out.push(piece('kitchen_hob', mid, null, 0.05));
    }
    for (const m of plan.tall) out.push(piece('kitchen_fridge', m.u0 + m.width / 2, sized('kitchen_fridge', m.width)));
    for (const m of plan.wall) {
        const id = m.kind === 'HOOD' ? 'kitchen_hood' : 'kitchen_wall';
        out.push(piece(id, m.u0 + m.width / 2, { ...CATALOG_ITEMS[id].size, x: m.width, ...(id === 'kitchen_wall' && { y: 0.72 }) }));
    }
    for (const f of plan.fillers) {
        const filler = piece('kitchen_filler', f.u0 + f.width / 2, f.row === 'WALL' ? { x: f.width, y: 0.72, z: 0.35 } : sized('kitchen_filler', f.width));
        if (f.row === 'WALL') filler.pos.y = CATALOG_ITEMS.kitchen_wall.mountY;
        out.push(filler);
    }
    if (plan.worktop) {
        const top = piece('kitchen_countertop', (plan.worktop.u0 + plan.worktop.u1) / 2, sized('kitchen_countertop', r3(plan.worktop.u1 - plan.worktop.u0)), run.wall ? 0 : -ISLAND_OVERHANG);
        if (!run.wall) top.customSize.z = r3(top.customSize.z + ISLAND_OVERHANG);
        out.push(top);
        if (run.wall && upstandFrom !== null && plan.worktop.u1 - upstandFrom > 0.1) out.push(piece('kitchen_upstand', (upstandFrom + plan.worktop.u1) / 2, sized('kitchen_upstand', r3(plan.worktop.u1 - upstandFrom))));
    }
    if (!run.wall) { // hokery pod nawisem blatu, przodem do wyspy
        const count = Math.floor(run.length / 0.6);
        for (let i = 0; i < count; i++) out.push(piece('bar_stool', (i + 0.5) * run.length / count, null, -0.57));
    }
    return out;
}

const KITCHEN_FRONTS = [['#f1f3f5', 'Biały'], ['#b9c2cb', 'Szary jasny'], ['#868e96', 'Szary'], ['#495057', 'Grafit'], ['#2b3035', 'Antracyt'],
    ['#c89b66', 'Dąb'], ['#8a5a3b', 'Orzech'], ['#3b5d50', 'Butelkowa zieleń'], ['#2b3a55', 'Granat'], ['#d8c3a5', 'Kaszmir']];
let lastFront = '#b9c2cb', lastHandle = 'NONE', lastHandleColor = 'inox';
const handleFields = furn => [
    { id: 'handle', label: 'Uchwyty', value: furn?.handle || lastHandle, options: Object.entries(HANDLES) },
    { id: 'handleColor', label: 'Kolor uchwytów', value: furn?.handleColor || lastHandleColor, options: Object.entries(HANDLE_COLORS).map(([id, [name]]) => [id, name]) }
];
/** Kolor frontów i uchwyty wybrane w oknie, dla mebla i dla kolejnych okien. */
function setFronts(furn, { front, handle, handleColor }) {
    furn.front = front;
    if (hasHandles(furn.assetId)) Object.assign(furn, { handle, handleColor });
}
const rememberFronts = values => { ({ front: lastFront, handle: lastHandle, handleColor: lastHandleColor } = values); };
/** Kolory frontów i własne materiały przeznaczone na fronty. */
const frontOptions = () => [...KITCHEN_FRONTS, ...Object.entries(MATERIALS).filter(([, s]) => s.custom && s.where.includes('fronts')).map(([id, s]) => [id, `${s.name} (własny)`])];
const BACKSPLASH = { y0: 0.9, y1: 1.45, finish: { id: 'tiles', color: '#e9ecef', size: '30x10' } };

/** Fartuch: pole płytek na licu ściany nad blatem (u wzdłuż osi ściany, jak pola narzędzia „Maluj”). */
function addBacksplash(run, worktop) {
    const wall = getActiveFloor().walls.find(w => w.id === run.wall.id), d = wallDirection(wall);
    const axis = u => (run.origin.x + run.a.x * u - wall.start.x) * d.x + (run.origin.z + run.a.z * u - wall.start.z) * d.z;
    const ends = [axis(worktop.u0), axis(worktop.u1)].map(v => Math.round(v * 1000) / 1000);
    (wall.fields ||= []).push({ side: run.side, u0: Math.min(...ends), u1: Math.max(...ends), y0: BACKSPLASH.y0, y1: BACKSPLASH.y1, finish: { ...BACKSPLASH.finish } });
}

/** Materiał frontu w danym kolorze, wspólny dla wszystkich mebli. */
const frontMaterials = new Map();
function frontMaterial(color) {
    if (!frontMaterials.has(color)) {
        const spec = MATERIALS[color]?.custom ? MATERIALS[color] : null;
        const material = spec ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: spec.roughness, metalness: 0, map: imageTexture(spec.image) }) : matte(new THREE.Color(color).getHex(), 0.6);
        material.userData.shared = true;
        frontMaterials.set(color, material);
    }
    return frontMaterials.get(color);
}

/** Konfigurator szafy wnękowej: drzwi i rodzaj każdego segmentu; zmiana liczby segmentów otwiera okno ponownie. */
async function configureWardrobe() {
    const floor = getActiveFloor(), furn = selectedItem?.type === 'FURNITURE' && floor.furnitures.find(f => f.id === selectedItem.id);
    if (!furn || !CATALOG_ITEMS[furn.assetId]?.configurable) { setTelemetry('Zaznacz szafę wnękową.', true); return; }
    const width = (furn.customSize || CATALOG_ITEMS[furn.assetId].size).x;
    let config = readWardrobe(furn.wardrobe, width);
    for (;;) {
        const n = config.inside.length, segment = Math.round(width / n * 100);
        const values = await askValues(`Szafa wnękowa ${Math.round(width * 100)} cm: ${n} × ${segment} cm`, [
            { id: 'doors', label: 'Drzwi', value: config.doors, options: Object.entries(WARDROBE_DOORS) },
            { id: 'count', label: 'Liczba segmentów', value: String(n), options: [1, 2, 3, 4, 5, 6].map(k => [String(k), `${k} (po ${Math.round(width / k * 100)} cm)`]) },
            ...config.inside.map((kind, i) => ({ id: `s${i}`, label: `Segment ${i + 1} od lewej`, value: kind, options: Object.entries(WARDROBE_INSIDE) }))
        ]);
        if (!values) return;
        const inside = config.inside.map((_, i) => values[`s${i}`]), count = Number(values.count);
        config = { doors: values.doors, inside: Array.from({ length: count }, (_, i) => inside[i] || inside[i % inside.length]) };
        if (count === n) break;
    }
    executeWithUndo('Szafa wnękowa', () => { const f = getActiveFloor().furnitures.find(x => x.id === furn.id); if (f) f.wardrobe = config; });
    setTelemetry(`Szafa: ${config.inside.map(k => WARDROBE_INSIDE[k].toLowerCase()).join(' | ')}; drzwi: ${WARDROBE_DOORS[config.doors].toLowerCase()}.`);
}

async function changeKitchenFronts() {
    const floor = getActiveFloor(), chosen = selectionList().filter(i => i.type === 'FURNITURE').map(i => i.id);
    const targets = chosen.length ? floor.furnitures.filter(f => chosen.includes(f.id)) : floor.furnitures.filter(f => f.assetId.startsWith('kitchen_'));
    if (!targets.length) { setTelemetry('Fronty: zaznacz szafki albo wstaw kuchnię na tym piętrze.', true); return; }
    const first = targets.find(f => hasHandles(f.assetId)), handled = first && { ...first, handle: first.handle || 'NONE' };
    const values = await askValues(chosen.length ? `Fronty zaznaczonych mebli (${targets.length})` : `Fronty kuchni na tym piętrze (${targets.length})`,
        [{ id: 'front', label: 'Kolor frontów', value: targets[0].front || lastFront, options: frontOptions() },
            ...(targets.some(f => hasHandles(f.assetId)) ? handleFields(handled) : [])]);
    if (!values) return;
    rememberFronts({ handle: lastHandle, handleColor: lastHandleColor, ...values });
    const ids = new Set(targets.map(f => f.id));
    executeWithUndo('Fronty i uchwyty', () => { getActiveFloor().furnitures.forEach(f => { if (ids.has(f.id)) setFronts(f, values); }); });
    setTelemetry(`Fronty: ${frontOptions().find(f => f[0] === values.front)[1].toLowerCase()}${values.handle ? `, uchwyty: ${HANDLES[values.handle].toLowerCase()}` : ''} (${countOf(targets.length, ['mebel', 'meble', 'mebli'])}).`);
}

// ---- Własne materiały ze zrzutów ekranu ----

const customDefinitions = new Map(); // id -> definicja z obrazem (biblioteka i wczytane projekty)
const WHERE_CHOICES = ['walls', 'floors', 'facade', 'plinth', 'paving', 'fronts'];
const editor = { image: null, rect: null, drag: null, scale: 1, ox: 0, oy: 0, ocrId: 0 };

/** Projekt z definicjami użytych własnych materiałów (żeby plik otworzył się z nimi na innym komputerze). */
function withCustomMaterials(project) {
    const used = usedCustomMaterials(JSON.stringify(project), customDefinitions);
    return used.length ? { ...project, customMaterials: used } : project;
}

function onMaterialsListed(materials) {
    for (const m of materials) if (registerCustomMaterial(m)) customDefinitions.set(m.id, m);
    renderMaterialLibrary(materials);
}

function openMaterialDialog() {
    const where = document.getElementById('material-where');
    if (!where.children.length) where.append(...WHERE_CHOICES.map(place => {
        const label = document.createElement('label'), box = Object.assign(document.createElement('input'), { type: 'checkbox', value: place, checked: ['walls', 'floors'].includes(place) });
        label.append(box, ` ${PLACE_NAMES[place]}`);
        return label;
    }));
    document.getElementById('material-dialog').classList.add('show');
    drawMaterialEditor();
    postToHost({ type: 'LIST_MATERIALS' });
}

function closeMaterialDialog() {
    document.getElementById('material-dialog').classList.remove('show');
}

/** Wczytuje zrzut: obraz do edytora, propozycja prostokąta zdjęcia i odczyt tekstu w C#. */
function loadMaterialImage(blob) {
    const url = URL.createObjectURL(blob), image = new Image();
    image.onload = () => {
        const small = scaledPixels(image, 600), found = findPhotoRect(small.gray, small.width, small.height);
        const k = image.width / small.width;
        showMaterialImage(image, found ? { x0: found.x0 * k, y0: found.y0 * k, x1: found.x1 * k, y1: found.y1 * k } : { x0: image.width * 0.25, y0: image.height * 0.25, x1: image.width * 0.75, y1: image.height * 0.75 });
        materialStatus(found ? 'Zaznaczono zdjęcie produktu. Odczytuję tekst…' : 'Nie znalazłem zdjęcia: zaznacz je prostokątem. Odczytuję tekst…');
        const ocr = scaledCanvas(image, 2400);
        postToHost({ type: 'OCR_IMAGE', requestId: String(++editor.ocrId), dataUrl: ocr.toDataURL('image/png') });
    };
    image.src = url;
}

function scaledCanvas(image, maxSide) {
    const k = Math.min(1, maxSide / Math.max(image.width, image.height)), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * k));
    canvas.height = Math.max(1, Math.round(image.height * k));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
}

function scaledPixels(image, maxSide) {
    const canvas = scaledCanvas(image, maxSide), { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const gray = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0; i < gray.length; i++) gray[i] = Math.round(data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114);
    return { gray, width: canvas.width, height: canvas.height };
}

function onOcrResult(msg) {
    if (msg.requestId !== String(editor.ocrId)) return; // starszy zrzut
    if (msg.error) { materialStatus(`${msg.error} Wpisz dane ręcznie.`); return; }
    const found = parseProductText((msg.lines || []).map(l => l.text));
    const set = (id, value) => { if (value !== null && value !== undefined && !document.getElementById(id).value) document.getElementById(id).value = value; };
    set('material-name', found.name);
    set('material-code', found.code);
    set('material-width', found.widthCm);
    set('material-height', found.heightCm);
    const read = [found.name && 'nazwę', found.code && 'kod', found.widthCm && 'wymiar'].filter(Boolean);
    materialStatus(read.length ? `Odczytano ${read.join(', ')}. Sprawdź pola i prostokąt zdjęcia.` : 'Nie odczytałem nazwy ani wymiaru: wpisz je ręcznie.');
    drawMaterialEditor();
}

const materialStatus = text => { document.getElementById('material-status').textContent = text; };

/** Wycinek zdjęcia jako tekstura (najwyżej 512 px) z fugą na prawej i dolnej krawędzi. */
const materialJoint = () => parseFloat(document.getElementById('material-joint').value) || 0;
const isFullPhoto = () => { const { image, rect: r } = editor; return Math.min(r.x0, r.x1) < 1 && Math.min(r.y0, r.y1) < 1 && Math.max(r.x0, r.x1) > image.width - 1 && Math.max(r.y0, r.y1) > image.height - 1; };

function materialTexture(hasJoint = true) {
    const { image, rect } = editor;
    if (!image || !rect) return null;
    const w = Math.abs(rect.x1 - rect.x0), h = Math.abs(rect.y1 - rect.y0);
    if (w < 8 || h < 8) return null;
    const k = Math.min(1, 512 / Math.max(w, h)), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    ctx.drawImage(image, Math.min(rect.x0, rect.x1), Math.min(rect.y0, rect.y1), w, h, 0, 0, canvas.width, canvas.height);
    const joint = hasJoint ? materialJoint() : 0, size = materialSize(canvas);
    if (joint > 0) {
        ctx.fillStyle = document.getElementById('material-joint-color').value;
        const jx = Math.max(1, Math.round(canvas.width * joint / 1000 / size.width)), jy = Math.max(1, Math.round(canvas.height * joint / 1000 / size.height));
        ctx.fillRect(canvas.width - jx, 0, jx, canvas.height);
        ctx.fillRect(0, canvas.height - jy, canvas.width, jy);
    }
    return canvas;
}

function materialSize(canvas) {
    const cm = id => parseFloat(String(document.getElementById(id).value).replace(',', '.')) || null;
    return textureSize(cm('material-width'), cm('material-height'), { x0: 0, y0: 0, x1: canvas.width, y1: canvas.height });
}

function drawMaterialEditor() {
    const canvas = document.getElementById('material-canvas'), ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const preview = document.getElementById('material-preview'), pctx = preview.getContext('2d');
    pctx.clearRect(0, 0, preview.width, preview.height);
    if (!editor.image) {
        ctx.fillStyle = '#868e96';
        ctx.font = '15px Segoe UI';
        ctx.textAlign = 'center';
        ctx.fillText('Wklej zrzut ekranu strony produktu (Ctrl+V)', canvas.width / 2, canvas.height / 2);
        return;
    }
    const { scale: s, ox, oy, rect } = editor;
    ctx.drawImage(editor.image, ox, oy, editor.image.width * s, editor.image.height * s);
    if (!rect) return;
    const x0 = ox + Math.min(rect.x0, rect.x1) * s, y0 = oy + Math.min(rect.y0, rect.y1) * s, x1 = ox + Math.max(rect.x0, rect.x1) * s, y1 = oy + Math.max(rect.y0, rect.y1) * s;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, canvas.width, y0); ctx.fillRect(0, y1, canvas.width, canvas.height - y1); ctx.fillRect(0, y0, x0, y1 - y0); ctx.fillRect(x1, y0, canvas.width - x1, y1 - y0);
    ctx.strokeStyle = '#4dabf7';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = '#4dabf7';
    for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) ctx.fillRect(x - 5, y - 5, 10, 10);
    const texture = materialTexture();
    if (!texture) return;
    // podgląd: kawałek 1,2 × 1,2 m z powtórzeniami
    const size = materialSize(texture), cell = preview.width / 1.2;
    for (let y = 0; y < 1.2; y += size.height) for (let x = 0; x < 1.2; x += size.width) pctx.drawImage(texture, x * cell, y * cell, size.width * cell, size.height * cell);
}

function materialPointer(e) {
    const canvas = document.getElementById('material-canvas'), box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left - editor.ox) / editor.scale, y: (e.clientY - box.top - editor.oy) / editor.scale };
}

function onMaterialMouseDown(e) {
    if (!editor.image) return;
    const p = materialPointer(e), r = editor.rect, tol = 10 / editor.scale;
    const corners = r ? [['x0', 'y0'], ['x1', 'y0'], ['x0', 'y1'], ['x1', 'y1']] : [];
    const corner = corners.find(([kx, ky]) => Math.abs(p.x - r[kx]) < tol && Math.abs(p.y - r[ky]) < tol);
    const inside = r && p.x > Math.min(r.x0, r.x1) && p.x < Math.max(r.x0, r.x1) && p.y > Math.min(r.y0, r.y1) && p.y < Math.max(r.y0, r.y1);
    if (corner) editor.drag = { corner };
    else if (inside) editor.drag = { move: p, start: { ...r } };
    else { editor.rect = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; editor.drag = { corner: ['x1', 'y1'] }; }
}

function onMaterialMouseMove(e) {
    if (!editor.drag) return;
    const p = materialPointer(e), clamp = (v, max) => Math.max(0, Math.min(max, v)), { width, height } = editor.image;
    if (editor.drag.corner) {
        const [kx, ky] = editor.drag.corner;
        editor.rect[kx] = clamp(p.x, width);
        editor.rect[ky] = clamp(p.y, height);
    } else {
        const { move, start } = editor.drag, dx = p.x - move.x, dy = p.y - move.y;
        editor.rect = { x0: start.x0 + dx, y0: start.y0 + dy, x1: start.x1 + dx, y1: start.y1 + dy };
    }
    drawMaterialEditor();
}

function saveCustomMaterial() {
    const texture = materialTexture();
    if (!texture) { materialStatus('Najpierw wklej zrzut i zaznacz prostokąt zdjęcia.'); return; }
    const where = [...document.querySelectorAll('#material-where input:checked')].map(b => b.value);
    if (!where.length) { materialStatus('Zaznacz, gdzie można użyć materiału.'); return; }
    const { editing } = editor, joint = materialJoint(), size = materialSize(texture), small = texture.getContext('2d').getImageData(0, 0, texture.width, texture.height);
    const name = document.getElementById('material-name').value.trim() || 'Własny materiał';
    const material = {
        id: editing?.id || `u_${Date.now().toString(36)}`, name, code: document.getElementById('material-code').value.trim() || null,
        width: size.width, height: size.height, where, roughness: parseFloat(document.getElementById('material-gloss').value),
        color: averageColor(small.data, texture.width, { x0: 0, y0: 0, x1: texture.width, y1: texture.height }), dataUrl: texture.toDataURL('image/jpeg', 0.85),
        // Czyste zdjęcie bez fugi, żeby dało się ją potem zmienić (tylko w bibliotece)
        ...(joint > 0 && { joint, jointColor: document.getElementById('material-joint-color').value, source: materialTexture(false).toDataURL('image/jpeg', 0.9) })
    };
    const isSamePhoto = editing && editor.image === editor.savedImage && isFullPhoto();
    if (isSamePhoto && !joint && !editing.source) Object.assign(material, { dataUrl: editing.dataUrl, color: editing.color }); // bez kolejnej kompresji
    if (isSamePhoto && joint && editing.source) material.source = editing.source;
    registerCustomMaterial(material);
    customDefinitions.set(material.id, material);
    postToHost({ type: 'SAVE_MATERIAL', material });
    if (editing) refreshCustomMaterial(material.id);
    clearMaterialEditor();
    materialStatus(editing ? `Zmieniono „${name}” wszędzie, gdzie jest użyty.` : `Zapisano „${name}”. Jest w oknie Materiały, w „Maluj” w grupie „Własne”${where.includes('fronts') ? ' i w kolorach frontów kuchni' : ''}.`);
}

const MATERIAL_FIELDS = ['material-name', 'material-code', 'material-width', 'material-height'];

function clearMaterialEditor() {
    editor.image = editor.rect = editor.editing = editor.savedImage = null;
    editor.ocrId++; // spóźniony odczyt tekstu nie może wypełnić pustych pól
    MATERIAL_FIELDS.forEach(id => { document.getElementById(id).value = ''; });
    document.getElementById('material-joint').value = 0;
    syncMaterialEditing();
    drawMaterialEditor();
}

function syncMaterialEditing() {
    document.getElementById('material-save').textContent = editor.editing ? 'Zapisz zmiany' : 'Zapisz w bibliotece';
    document.getElementById('material-new').style.display = editor.editing ? '' : 'none';
}

/** Wczytuje zapisany materiał do edytora; zapis pod tym samym id zmienia go wszędzie, gdzie jest użyty. */
function editCustomMaterial(m) {
    const image = new Image();
    image.onload = () => {
        editor.ocrId++;
        Object.assign(editor, { editing: m, savedImage: image });
        const values = { 'material-name': m.name, 'material-code': m.code || '', 'material-width': Math.round(m.width * 1000) / 10, 'material-height': Math.round(m.height * 1000) / 10, 'material-joint': m.source ? m.joint : 0, 'material-joint-color': m.jointColor || '#d9d9d9' };
        for (const [id, value] of Object.entries(values)) document.getElementById(id).value = value;
        const gloss = document.getElementById('material-gloss');
        gloss.value = [...gloss.options].map(o => o.value).sort((a, b) => Math.abs(a - m.roughness) - Math.abs(b - m.roughness))[0];
        document.querySelectorAll('#material-where input').forEach(box => { box.checked = m.where.includes(box.value); });
        showMaterialImage(image, { x0: 0, y0: 0, x1: image.width, y1: image.height });
        syncMaterialEditing();
        materialStatus(`Edytujesz „${m.name}”. Zmień pola albo wklej nowy zrzut (Ctrl+V).`);
    };
    image.src = m.source || m.dataUrl;
}

/** Po zmianie definicji: nowe tekstury na ścianach i frontach, a projekt, który używa materiału, ma zmianę do zapisania. */
function refreshCustomMaterial(id) {
    const old = [finishMaterials.get(id)?.material, frontMaterials.get(id)].filter(Boolean);
    finishMaterials.delete(id);
    frontMaterials.delete(id);
    if (JSON.stringify(projectData).includes(`"${id}"`)) markDirty();
    rebuildEntireScene();
    old.forEach(material => { material.map?.dispose(); material.dispose(); });
}

function showMaterialImage(image, rect) {
    const canvas = document.getElementById('material-canvas');
    editor.image = image;
    editor.scale = Math.min(canvas.width / image.width, canvas.height / image.height, 1);
    editor.ox = (canvas.width - image.width * editor.scale) / 2;
    editor.oy = (canvas.height - image.height * editor.scale) / 2;
    editor.rect = rect;
    drawMaterialEditor();
}

function renderMaterialLibrary(materials) {
    const box = document.getElementById('material-library');
    box.innerHTML = '';
    if (!materials.length) { box.textContent = 'Biblioteka jest pusta.'; return; }
    for (const m of materials) {
        const item = document.createElement('div'), img = Object.assign(document.createElement('img'), { src: m.dataUrl, alt: '' });
        item.style.cssText = 'width: 96px; font-size: 11px; position: relative;';
        img.style.cssText = 'width: 96px; height: 64px; object-fit: cover; border-radius: 4px; display: block;';
        const caption = document.createElement('div');
        caption.textContent = `${m.name} ${Math.round(m.width * 100)}×${Math.round(m.height * 100)}`;
        caption.title = [m.name, m.code, m.where.map(p => PLACE_NAMES[p]).join(', ')].filter(Boolean).join(' | ');
        caption.style.cssText = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';
        const remove = Object.assign(document.createElement('button'), { textContent: '✕', title: 'Usuń z biblioteki (w projektach, które go używają, zostaje)' });
        remove.style.cssText = 'position: absolute; top: 2px; right: 2px; padding: 0 5px; font-size: 11px;';
        remove.className = 'cad-btn';
        remove.addEventListener('click', () => { if (confirm(`Usunąć „${m.name}” z biblioteki? Projekty, które go używają, zachowają swoją kopię.`)) postToHost({ type: 'DELETE_MATERIAL', id: m.id }); });
        const edit = Object.assign(document.createElement('button'), { textContent: 'Edytuj', title: `Zmień „${m.name}”`, className: 'cad-btn' });
        edit.style.cssText = 'width: 100%; padding: 1px 0; font-size: 11px; justify-content: center;';
        edit.addEventListener('click', () => editCustomMaterial(m));
        item.append(img, caption, edit, remove);
        box.append(item);
    }
}

{
    const canvas = document.getElementById('material-canvas');
    canvas.addEventListener('mousedown', onMaterialMouseDown);
    window.addEventListener('mousemove', e => { if (editor.drag) onMaterialMouseMove(e); });
    window.addEventListener('mouseup', () => { editor.drag = null; });
    document.getElementById('btn-custom-materials').addEventListener('click', openMaterialDialog);
    document.getElementById('btn-facade-details').addEventListener('click', editFacadeDetails);
    document.getElementById('btn-gable-frame').addEventListener('click', editGableFrame);
    document.getElementById('btn-canopy').addEventListener('click', editCanopy);
    document.getElementById('btn-facade-scheme').addEventListener('click', applyFacadeScheme);
    document.getElementById('btn-interior').addEventListener('click', editInterior);
    initSavedViews();
    initVariants();
    initJournal();
    ['material-close', 'material-cancel'].forEach(id => document.getElementById(id).addEventListener('click', closeMaterialDialog));
    document.getElementById('material-save').addEventListener('click', saveCustomMaterial);
    document.getElementById('material-new').addEventListener('click', () => { clearMaterialEditor(); materialStatus('Nowy materiał: wklej zrzut strony produktu (Ctrl+V) albo wybierz plik.'); });
    document.getElementById('material-file').addEventListener('click', () => document.getElementById('material-file-input').click());
    document.getElementById('material-file-input').addEventListener('change', e => { const [file] = e.target.files; if (file) loadMaterialImage(file); e.target.value = ''; });
    ['material-width', 'material-height', 'material-joint', 'material-joint-color'].forEach(id => document.getElementById(id).addEventListener('input', drawMaterialEditor));
    window.addEventListener('paste', e => {
        if (!document.getElementById('material-dialog').classList.contains('show')) return;
        const file = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'))?.getAsFile();
        if (file) { e.preventDefault(); loadMaterialImage(file); }
    });
}

// ---- Płytki w pomieszczeniu ----

/** Materiały, które można położyć jako płytki: na podłodze i na ścianach (katalogowe i własne). */
const tileMaterials = () => Object.entries(MATERIALS).filter(([id, s]) => s.where.includes('floors') && s.where.includes('walls') && (s.sizes || s.custom));

function fillTileOptions() {
    const select = document.getElementById('inp-tile-material'), current = select.value || 'tiles';
    select.innerHTML = '';
    tileMaterials().forEach(([id, s]) => select.add(new Option(s.custom ? `${s.name} (własny)` : s.name, id)));
    select.value = MATERIALS[current] ? current : 'tiles';
    fillTileSizes();
}

function fillTileSizes() {
    const spec = MATERIALS[document.getElementById('inp-tile-material').value], sizes = document.getElementById('inp-tile-size'), current = sizes.value;
    sizes.innerHTML = '';
    (spec?.sizes || []).forEach(s => sizes.add(new Option(/\d/.test(s) ? `${s.replace('x', '×')} cm` : s, s)));
    sizes.disabled = !spec?.sizes;
    document.getElementById('inp-tile-color').disabled = !!spec?.custom;
    for (const k of ['inp-tile-layout', 'inp-tile-joint', 'inp-tile-joint-color']) document.getElementById(k).disabled = !spec?.layouts;
    const layouts = document.getElementById('inp-tile-layout');
    if (!layouts.options.length) Object.entries(LAYOUT_NAMES).forEach(([k, n]) => layouts.add(new Option(n, k)));
    if (spec?.sizes) sizes.value = spec.sizes.includes(current) ? current : spec.size;
}

const tileFinish = () => {
    const id = document.getElementById('inp-tile-material').value || 'tiles', value = k => document.getElementById(k).value;
    return readFinish({ id, color: value('inp-tile-color'), size: value('inp-tile-size'), layout: value('inp-tile-layout'), joint: parseFloat(value('inp-tile-joint')), jointColor: value('inp-tile-joint-color') });
};

/** Odcinki lic ścian zwróconych do pokoju: { wall, side, u0, u1 }. */
function roomWallSpans(floorIdx, key) {
    const out = [];
    for (const wall of projectData.floors[floorIdx].walls) {
        const length = wallDirection(wall).length, { spans } = wallPaint(floorIdx, wall);
        for (const side of [1, -1]) for (const span of spans[side]) {
            if (span.place?.kind !== 'ROOM' || span.place.key !== key) continue;
            const u0 = Math.max(0, span.u0), u1 = Math.min(length, span.u1);
            if (u1 - u0 > 0.02) out.push({ wall, side, u0: Math.round(u0 * 1000) / 1000, u1: Math.round(u1 * 1000) / 1000 });
        }
    }
    return out;
}

function tileTarget(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY), floorIdx = projectData.floors.indexOf(getActiveFloor());
    const place = pt && roomPlace(floorIdx, pt.x, pt.z);
    return place?.kind === 'ROOM' && place.floorIdx === floorIdx ? { floorIdx, room: place.room, key: place.key } : null;
}

const isTilingRoom = () => document.getElementById('inp-tile-click').value === 'ROOM';

/** Odcinki tej samej ściany pokoju co wskazany: leżące w jednej płaszczyźnie i stykające się, choćby ściana była z kilku kawałków. */
function sameWallSpans(floorIdx, key, wall, side, u) {
    const lines = roomWallSpans(floorIdx, key).map(s => {
        const d = wallDirection(s.wall), half = s.wall.thickness / 2, at = v => [s.wall.start.x + d.x * v + d.nx * s.side * half, s.wall.start.z + d.z * v + d.nz * s.side * half];
        return { ...s, n: [d.nx * s.side, d.nz * s.side], a: at(s.u0), b: at(s.u1) };
    });
    const first = lines.find(s => s.wall === wall && s.side === side && u >= s.u0 - 0.3 && u <= s.u1 + 0.3);
    if (!first) return [];
    const isFlush = s => s.n[0] * first.n[0] + s.n[1] * first.n[1] > 0.999 && Math.abs((s.a[0] - first.a[0]) * first.n[0] + (s.a[1] - first.a[1]) * first.n[1]) < 0.02;
    const along = p => p[0] * first.n[1] - p[1] * first.n[0], range = s => [along(s.a), along(s.b)].sort((x, y) => x - y);
    const found = [first], rest = lines.filter(s => s !== first && isFlush(s));
    for (let i = 0; i < found.length; i++) {
        const [from, to] = range(found[i]);
        for (const s of [...rest]) {
            const [a, b] = range(s);
            if (a <= to + 0.05 && b >= from - 0.05) { found.push(s); rest.splice(rest.indexOf(s), 1); }
        }
    }
    return found;
}

/** Ściana pod kursorem na rzucie: najbliższe lico do 25 cm od kliknięcia. */
function planWallAt(floorIdx, x, z) {
    return projectData.floors[floorIdx].walls.map(wall => {
        const d = wallDirection(wall), dx = x - wall.start.x, dz = z - wall.start.z, across = dx * d.nx + dz * d.nz, u = dx * d.x + dz * d.z;
        return { wall, side: across >= 0 ? 1 : -1, u, away: u < 0 || u > d.length ? Infinity : Math.abs(across) - wall.thickness / 2 };
    }).filter(w => w.away < 0.25).sort((a, b) => a.away - b.away)[0] || null;
}

/** Co dostanie płytki po kliknięciu: { floorIdx, room, key, spans, onFloor } albo { error }. */
function tileSpot(clientX, clientY) {
    const isRoom = isTilingRoom(), byFloor = () => {
        const target = tileTarget(clientX, clientY);
        return target ? { ...target, spans: isRoom ? roomWallSpans(target.floorIdx, target.key) : [], onFloor: !isRoom || document.getElementById('inp-tile-floor').checked } : { error: 'Wskaż pokój (obrys z planu albo zamknięty ścianami)' };
    };
    if (isRoom) return byFloor();
    let hit;
    if (isPlanMode()) {
        const pt = getFloorIntersectionXZ(clientX, clientY), floorIdx = projectData.floors.indexOf(getActiveFloor()), near = pt && planWallAt(floorIdx, pt.x, pt.z);
        if (!near) return byFloor();
        const place = wallPaint(floorIdx, near.wall).spans[near.side].find(s => near.u <= s.u1)?.place;
        hit = { ...near, floorIdx, place };
    } else {
        const target = paintTargetAt(clientX, clientY), face = target?.face;
        if (!face) return target?.place === 'floors' ? byFloor() : { error: target?.error || 'Wskaż ścianę albo podłogę w pokoju' };
        hit = { wall: face.wall, side: face.side, u: (Math.max(0, face.span.u0) + Math.min(wallDirection(face.wall).length, face.span.u1)) / 2, floorIdx: face.floorIdx, place: face.span.place };
    }
    if (hit.place?.kind !== 'ROOM') return { error: 'Wskaż ścianę od strony pokoju' };
    const spans = sameWallSpans(hit.floorIdx, hit.place.key, hit.wall, hit.side, hit.u);
    return spans.length ? { floorIdx: hit.floorIdx, room: hit.place.room, key: hit.place.key, spans, onFloor: false } : { error: 'Wskaż bok ściany, nie jej koniec' };
}

// Pas dekoracyjny kładziony razem z płytkami: { finish, y0, height }; ustawienie narzędzia, w projekcie zostaje zwykłe pole ściany
let bandChoice = null;

async function chooseTileBand() {
    const materials = tileMaterials(), now = bandChoice?.finish, sizes = [...new Set(materials.flatMap(([, s]) => s.sizes || []))];
    const values = await askValues('Pas dekoracyjny z płytek', [
        { id: 'id', label: 'Materiał pasa', value: bandChoice ? now.id : 'tiles', options: [['', 'bez pasa'], ...materials.map(([id, s]) => [id, s.custom ? `${s.name} (własny)` : s.name])] },
        { id: 'size', label: 'Rozmiar płytki', value: now?.size || '30x10', options: sizes.map(s => [s, /\d/.test(s) ? `${s.replace('x', '×')} cm` : s]) },
        { id: 'color', label: 'Kolor (materiały z katalogu)', type: 'color', value: now?.color || '#27384f' },
        { id: 'y0', label: 'Dół pasa nad podłogą [m]', value: bandChoice?.y0 ?? 1.2, step: 0.05, min: 0, max: 4 },
        { id: 'height', label: 'Wysokość pasa [m]', value: bandChoice?.height ?? 0.1, step: 0.01, min: 0.01, max: 2 }
    ]);
    if (!values) return;
    const main = tileFinish(), finish = values.id && readFinish({ id: values.id, size: values.size, color: values.color, joint: main?.joint, jointColor: main?.jointColor });
    bandChoice = finish ? { finish, y0: values.y0, height: values.height } : null;
    const error = bandChoice && tileBand(bandChoice, tileHeight()).error;
    syncTileBand();
    setTelemetry(error || (bandChoice ? `Pas dekoracyjny: ${finishName(finish)}. Położy się razem z płytkami po kliknięciu ściany.` : 'Płytki bez pasa dekoracyjnego.'), !!error);
}

function syncTileBand() {
    const m = v => v.toFixed(2).replace('.', ',');
    document.getElementById('btn-tile-band').textContent = bandChoice ? `Pas: ${m(bandChoice.y0)}–${m(bandChoice.y0 + bandChoice.height)} m` : 'Pas dekoracyjny…';
}

const tileHeight = () => Math.max(0, Math.min(4, parseFloat(document.getElementById('inp-tile-height').value) || 0));

// ---- Punkt startu płytek: field.start { u, y } na polu ściany, floorStart { x, z } przy pokoju. Zawsze róg płytki. ----
const TILE_CLICKS = { CORNER: 'róg płytki', CENTER: 'środek płytki' };

/** Miejsce startu pod kursorem: { point (w scenie), label, apply() } albo { error }. */
function tileStartAt(clientX, clientY) {
    const target = paintTargetAt(clientX, clientY), isCenter = document.getElementById('inp-tile-click').value === 'CENTER';
    if (!target || target.error) return { error: target?.error || 'Wskaż płytki na podłodze albo ścianie' };
    const size = tileSize(target.current), cm = v => `${Math.round(v * 100)} cm`;
    if (!size) return { error: 'Tu nie ma płytek. Najpierw je połóż' };
    if (isCenter && target.current.layout === 'HERRINGBONE') return { error: 'W jodełce punktem startu może być tylko róg płytki' };
    const { width, height } = target.current.turn ? { width: size.height, height: size.width } : size, half = isCenter ? [width / 2, height / 2] : [0, 0];
    if (target.face) {
        const { face } = target, { field, wall, side, base } = face;
        if (!field) return { error: 'Punkt startu działa na płytkach położonych narzędziem „Płytki” albo prostokątem w „Maluj”' };
        const at = fieldPoint(face, clientX, clientY);
        if (!at) return { error: 'Wskaż miejsce na ścianie' };
        const middle = (field.u0 + field.u1) / 2, u = Math.abs(at.u - middle) < FIELD_SNAP ? middle : at.u, d = wallDirection(wall), out = side * (wall.thickness / 2 + 0.01);
        const round = v => Math.round(v * 10000) / 10000;
        return {
            point: new THREE.Vector3(wall.start.x + d.x * u + d.nx * out, base + at.y, wall.start.z + d.z * u + d.nz * out),
            label: `${cm(u - field.u0)} od brzegu pola, ${cm(at.y)} nad podłogą`,
            apply: () => { field.source.start = { u: round(u - half[0]), y: round(at.y - half[1]) }; }
        };
    }
    if (target.place !== 'floors' || !target.room) return { error: 'Punkt startu ustawia się w pokoju: na podłodze albo ścianie' };
    const { floorIdx, room } = target.room, { elevationY, walls } = projectData.floors[floorIdx];
    const raw = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -elevationY), raw)) return { error: 'Wskaż miejsce na podłodze' };
    // Dociąganie do ścian, środka pokoju oraz brzegów i środków drzwi
    const xs = room.outline.map(p => p[0]), zs = room.outline.map(p => p[1]), box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const marks = { x: [...xs, (box[0] + box[1]) / 2], z: [...zs, (box[2] + box[3]) / 2] };
    for (const wall of walls) {
        const d = wallDirection(wall), axis = Math.abs(d.z) < 1e-6 ? 'x' : Math.abs(d.x) < 1e-6 ? 'z' : null, reach = wall.thickness / 2 + 0.1;
        for (const op of axis ? (wall.openings || []).filter(o => o.type !== 'WINDOW' || o.sill < 0.05) : []) {
            const c = [wall.start.x + d.x * op.dist, wall.start.z + d.z * op.dist];
            if (![1, -1].some(s => polygonContains(room.outline, c[0] + d.nx * reach * s, c[1] + d.nz * reach * s))) continue;
            const v = axis === 'x' ? c[0] : c[1];
            marks[axis].push(v - op.width / 2, v, v + op.width / 2);
        }
    }
    const snap = (v, list) => { const near = list.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); return Math.abs(near - v) < FIELD_SNAP ? near : Math.round(v * 100) / 100; };
    const x = snap(raw.x, marks.x), z = snap(raw.z, marks.z), round = v => Math.round(v * 10000) / 10000;
    return {
        point: new THREE.Vector3(x, elevationY + 0.02, z), label: `${cm(x - box[0])} od lewej, ${cm(z - box[2])} od góry pokoju`,
        apply() {
            if (!roomEntry(floorIdx, room)?.floors) setRoomFinish(floorIdx, room, 'floors', { ...target.current });
            roomEntry(floorIdx, room).floorStart = { x: round(x - half[0]), z: round(z - half[1]) };
        }
    };
}

function setTileStart(clientX, clientY) {
    const start = tileStartAt(clientX, clientY);
    if (start.error) { setTelemetry(`Punkt startu płytek: ${start.error}.`, true); return; }
    executeWithUndo('Punkt startu płytek', start.apply);
    setTelemetry(`Płytki zaczynają się tutaj (${TILE_CLICKS[document.getElementById('inp-tile-click').value]}): ${start.label}.`);
}

function previewTile(clientX, clientY) {
    const click = TILE_CLICKS[document.getElementById('inp-tile-click').value];
    if (click) {
        const start = tileStartAt(clientX, clientY);
        showFloatingBadge(clientX, clientY, start.error || `Tu ${click}: ${start.label}`);
        if (start.error) return;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), MAT.previewValid);
        dot.position.copy(start.point);
        previewGroup.add(dot);
        return;
    }
    const target = tileSpot(clientX, clientY), finish = tileFinish();
    if (target.error) { showFloatingBadge(clientX, clientY, target.error); return; }
    const height = target.spans.length ? tileHeight() : 0, floor = target.onFloor, base = projectData.floors[target.floorIdx].elevationY;
    if (height) addMeasureLines(target.spans.flatMap(({ wall, side, u0, u1 }) => { // obrys miejsca, które dostanie płytki
        const d = wallDirection(wall), out = side * (wall.thickness / 2 + 0.01), at = (u, y) => ({ x: wall.start.x + d.x * u + d.nx * out, y: base + y, z: wall.start.z + d.z * u + d.nz * out });
        return [[at(u0, 0), at(u1, 0)], [at(u1, 0), at(u1, height)], [at(u1, height), at(u0, height)], [at(u0, height), at(u0, 0)]];
    }), 0x2f9e44);
    showFloatingBadge(clientX, clientY, `${target.room.name || 'Pokój'}: ${finish ? finishName(finish) : 'płytki'} | ${[floor && 'podłoga', height > 0 && `${isTilingRoom() ? 'ściany' : 'ta ściana'} do ${height.toFixed(2)} m`, height > 0 && bandChoice && 'pas'].filter(Boolean).join(' + ') || 'nic nie wybrano'}`);
}

function tileRoom(clientX, clientY) {
    if (TILE_CLICKS[document.getElementById('inp-tile-click').value]) { setTileStart(clientX, clientY); return; }
    const target = tileSpot(clientX, clientY), finish = tileFinish();
    if (target.error) { setTelemetry(`Płytki: ${target.error}.`, true); return; }
    if (!finish) { setTelemetry('Płytki: wybierz materiał.', true); return; }
    const height = target.spans.length ? tileHeight() : 0, { onFloor } = target;
    if (!onFloor && !height) { setTelemetry(isTilingRoom() ? 'Płytki: zaznacz podłogę albo wpisz wysokość na ścianach.' : 'Płytki: wpisz wysokość na ścianie.', true); return; }
    const band = height && bandChoice ? tileBand(bandChoice, height) : null;
    if (band?.error) { setTelemetry(`Płytki: ${band.error}`, true); return; }
    const spans = height ? target.spans : [];
    executeWithUndo(`Płytki: ${target.room.name || 'pokój'}`, () => {
        if (onFloor) setRoomFinish(target.floorIdx, target.room, 'floors', { ...finish });
        for (const { wall, side, u0, u1 } of spans) {
            const holder = projectData.floors[target.floorIdx].walls.find(w => w.id === wall.id);
            // Wcześniejsze płytki od podłogi i ich pas ustępują w całości, także wyższe od nowych
            const isOldTile = f => f.fromBottom || (f.y0 < 1e-3 && !!tileSize(readFinish(f.finish)));
            const covers = f => f.side === side && f.u0 >= u0 - 1e-3 && f.u1 <= u1 + 1e-3 && f.y0 >= -1e-3 && (f.y1 <= height + 1e-3 || isOldTile(f));
            const start = (holder.fields || []).find(f => covers(f) && f.start && !f.fromBottom)?.start; // zmiana płytki nie gubi punktu startu
            holder.fields = [...(holder.fields || []).filter(f => !covers(f)), { side, u0, u1, y0: 0, y1: height, ...(start && { start }), finish: { ...finish } }];
            if (band) holder.fields.push({ side, u0, u1, y0: band.y0, y1: band.y1, fromBottom: true, finish: { ...bandChoice.finish } }); // wzór od dołu pasa, żeby nie przecinać płytek
        }
    });
    const wallArea = spans.reduce((s, x) => s + (x.u1 - x.u0) * height, 0);
    setTelemetry(`Płytki w pokoju ${target.room.name || ''}: ${finishName(finish)}${onFloor ? ', podłoga' : ''}${spans.length ? `, ${countOf(spans.length, ['odcinek', 'odcinki', 'odcinków'])} ścian do ${height.toFixed(2).replace('.', ',')} m (ok. ${wallArea.toFixed(1).replace('.', ',')} m² z otworami)` : ''}. Pojedyncze pola zmienisz narzędziem „Maluj”.`);
}

{
    const syncReach = () => { document.getElementById('box-tile-floor').style.display = isTilingRoom() ? '' : 'none'; };
    document.getElementById('inp-tile-click').addEventListener('change', () => { syncReach(); clearPreviews(); });
    syncReach();
    document.getElementById('inp-tile-material').addEventListener('change', fillTileSizes);
    document.getElementById('btn-tile-band').addEventListener('click', chooseTileBand);
}

// ---- Notatki ----

const isPlanMode = () => is2DOrthoMode && !isWallElevation2DMode;
const noteRows = text => String(text || '').split('|').map(s => s.trim()).filter(Boolean);
const readNoteOptions = () => ({ text: document.getElementById('inp-note-text').value.trim() || 'Notatka', size: Math.max(0.1, Math.min(1, parseFloat(document.getElementById('inp-note-size').value) || 0.25)) });

function loadNoteOptions(note) {
    document.getElementById('inp-note-text').value = note.text;
    document.getElementById('inp-note-size').value = note.size;
    document.getElementById('inp-note-arrow').checked = !!note.arrow;
}

// Strzałka notatki: po wstawieniu tekstu albo zaznaczeniu pola „Strzałka” następny klik wskazuje jej koniec
let noteArrow = null; // { id, isSelected }: notatka czekająca na koniec strzałki
const noteById = id => (getActiveFloor().notes || []).find(n => n.id === id);

function toggleNoteArrow() {
    const isOn = document.getElementById('inp-note-arrow').checked;
    if (selectedItem?.type !== 'NOTE' || activeTool === 'PLACE_NOTE') { if (!isOn) noteArrow = null; return; }
    const { id } = selectedItem;
    if (!isOn) { executeWithUndo('Usuń strzałkę notatki', () => { delete noteById(id).arrow; }); return; }
    selectTool('PLACE_NOTE');
    noteArrow = { id, isSelected: true };
    setTelemetry('Strzałka notatki: kliknij miejsce, które ma wskazywać (Esc: anuluj).');
}

function previewNoteArrow(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY), note = noteById(noteArrow.id), y = getActiveFloor().elevationY + 0.1;
    if (!pt || !note) return;
    addMeasureLines([[{ x: note.x, y, z: note.z }, { x: pt.x, y, z: pt.z }]], 0x5f3dc4);
    showFloatingBadge(clientX, clientY, 'Koniec strzałki');
}

function placeNote(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    if (noteArrow && noteById(noteArrow.id)) {
        const { id, isSelected } = noteArrow;
        noteArrow = null;
        executeWithUndo('Strzałka notatki', () => { noteById(id).arrow = { x: Math.round(pt.x * 100) / 100, z: Math.round(pt.z * 100) / 100 }; });
        clearPreviews();
        if (isSelected) { selectTool('SELECT'); updateActiveToolSummary(); }
        setTelemetry(isSelected ? 'Dodano strzałkę do notatki.' : 'Dodano strzałkę. Kliknij, by wstawić następną notatkę (Esc: zakończ).');
        return;
    }
    const note = { id: nextId('note'), x: Math.round(pt.x * 100) / 100, z: Math.round(pt.z * 100) / 100, ...readNoteOptions() };
    executeWithUndo('Dodaj notatkę', () => { (getActiveFloor().notes ||= []).push(note); });
    if (document.getElementById('inp-note-arrow').checked) {
        noteArrow = { id: note.id };
        setTelemetry('Wstawiono notatkę. Kliknij miejsce, które ma wskazywać strzałka (Esc: bez strzałki).');
        return;
    }
    setTelemetry('Wstawiono notatkę. Zmień jej tekst w pasku opcji albo kliknij, by wstawić następną (Esc: zakończ).');
}

function changeSelectedNote() {
    if (selectedItem?.type !== 'NOTE') return;
    const note = (getActiveFloor().notes || []).find(n => n.id === selectedItem.id), options = readNoteOptions();
    if (!note || (note.text === options.text && note.size === options.size)) return;
    executeWithUndo('Zmień notatkę', () => { Object.assign((getActiveFloor().notes || []).find(n => n.id === note.id), options); });
}

function addNotes(floorIdx, floorGroup) {
    for (const note of projectData.floors[floorIdx].notes || []) {
        const rows = noteRows(note.text);
        if (!rows.length) continue;
        const color = isItemSelected('NOTE', note.id) ? '#1971c2' : '#5f3dc4', label = roomLabelMaterial(rows, false, color), scale = (note.size || 0.25) / 44;
        const sprite = new THREE.Sprite(label.material);
        sprite.scale.set(label.width * scale, label.height * scale, 1);
        sprite.position.set(note.x, 0.12, note.z);
        sprite.renderOrder = 7;
        sprite.userData = { kind: 'NOTE', note };
        noteSprites.push(sprite);
        selectableObjects.push(sprite);
        floorGroup.add(sprite);
        const leader = note.arrow && noteLeader([note.x, note.z], { width: label.width * scale, height: label.height * scale }, [note.arrow.x, note.arrow.z], (note.size || 0.25) * 0.8);
        if (!leader) continue;
        const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true });
        const tip = new THREE.ShapeGeometry(new THREE.Shape(leader.head.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
        for (const geometry of [strokeGeometry([leader.line], (note.size || 0.25) * 0.08), tip]) {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.y = 0.11;
            mesh.renderOrder = 7;
            noteSprites.push(mesh);
            floorGroup.add(mesh);
        }
    }
}

function handleClipboardKey(key) {
    if (key === 'v') { pasteEntries(clipboard, 'Wklej'); return true; }
    if (!selectionList().length) return false;
    const clip = copySelection();
    if (!clip) {
        setTelemetry('Tych elementów nie da się skopiować (dachy, okna dachowe i przekroje kopiuje się osobno).', true);
        return true;
    }
    const note = clip.skipped ? ` Pominięto ${clip.skipped}: dachy, okna dachowe, przekroje oraz otwory i punkty bez swojej ściany.` : '';
    if (key === 'd') { pasteEntries(clip, 'Powiel'); return true; }
    clipboard = clip;
    if (key === 'x') {
        deleteSelectedItem();
        setTelemetry(`Wycięto do schowka ${countOf(clip.entries.length)} (Ctrl+V: wklej).${note}`);
    } else setTelemetry(`Skopiowano do schowka ${countOf(clip.entries.length)} (Ctrl+V: wklej, także na innym piętrze).${note}`);
    return true;
}

function startMovingGroup() {
    if (isSectionView()) {
        setTelemetry('Grupę przesuwa się na planie albo w widoku 3D, nie w przekroju.', true);
        return;
    }
    const items = withoutCovered(selectionList()), fixed = items.filter(i => GROUP_FIXED.has(i.type)).length;
    hideContextMenu();
    const grip = hoverPointer && getFloorIntersectionXZ(hoverPointer.x, hoverPointer.y); // punkt chwytu: kursor w chwili M
    movingObject = { type: 'GROUP', items, basePt: grip ? { x: grip.x, z: grip.z } : null, delta: { x: 0, z: 0 }, quarter: 0 };
    selectTool('MOVE_OBJECT');
    rebuildEntireScene();
    setTelemetry(`Przesuwanie grupy: ${selectionSummary(items, SELECTION_NAMES)}. Przesuń kursor i kliknij nowe miejsce (R: obrót o 90°, Esc: anuluj).${fixed ? ` Dachy i przekroje zostają na miejscu.` : ''}`);
}

function previewGroupMove(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    movingObject.basePt ||= { ...pt };
    const grid = v => Math.round(v / 0.05) * 0.05;
    movingObject.delta = { x: grid(pt.x - movingObject.basePt.x), z: grid(pt.z - movingObject.basePt.z) };
    placeSelectionMarks();
    showFloatingBadge(clientX, clientY, `ΔX ${movingObject.delta.x.toFixed(2)} m, ΔZ ${movingObject.delta.z.toFixed(2)} m${movingObject.quarter ? `, ${movingObject.quarter * 90}°` : ''}`);
}

function commitGroupMove(clientX, clientY) {
    if (!movingObject.basePt) { // pierwszy klik bez ruchu myszy wyznacza punkt chwytu
        previewGroupMove(clientX, clientY);
        return;
    }
    const { items, delta, quarter } = movingObject, pivot = selectionMarks?.pivot || { x: 0, z: 0 };
    let moved = 0;
    if (Math.abs(delta.x) > 0.001 || Math.abs(delta.z) > 0.001 || quarter) {
        executeWithUndo(`Przesuń grupę (${items.length})`, () => {
            moved = moveItems(getActiveFloor(), pavingAreas(), items, { dx: delta.x, dz: delta.z, quarter, c: pivot, pinArrows: items.length === 1 && !movingObject.isPaste }, projectData.chimneys); // sama notatka odsuwa się od miejsca, które wskazuje
        });
    }
    document.getElementById('floating-dim-badge').style.display = 'none';
    selectTool('SELECT'); // przebudowuje scenę; zaznaczenie zostaje, bo identyfikatory się nie zmieniają
    updateActiveToolSummary();
    setTelemetry(moved ? `Przesunięto ${moved} z ${items.length} zaznaczonych elementów.` : 'Grupa została na miejscu.');
}
let movingObject = null;
let lastHoveredWallInfo = null;

const raycaster = new THREE.Raycaster();
raycaster.params.Line.threshold = 0.03; // domyślny 1 m zaznaczałby obiekty, obok których się klika
const mouseNDC = new THREE.Vector2();

function getFloorIntersectionXZ(clientX, clientY, atY = null) {
    mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, activeCamera);

    const floorY = atY ?? getActiveFloor().elevationY;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
    const target = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(plane, target)) {
        return { x: target.x, y: target.y, z: target.z };
    }
    return null;
}

function resolveWallEndpointSnap(rawXZ, anchorStart, shiftHeld) {
    const floor = getActiveFloor();
    let snappedNode = false;
    for (const w of floor.walls) {
        if (dist2D(rawXZ, w.start) < 0.22) return { x: w.start.x, z: w.start.z, snappedNode: true };
        if (dist2D(rawXZ, w.end) < 0.22) return { x: w.end.x, z: w.end.z, snappedNode: true };
    }

    let res = { x: rawXZ.x, z: rawXZ.z };
    if (anchorStart) {
        const dx = res.x - anchorStart.x;
        const dz = res.z - anchorStart.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.05) {
            const deg = Math.atan2(dz, dx) * 180 / Math.PI;
            const snap90 = Math.round(deg / 90) * 90;
            if (shiftHeld) {
                const snap45 = Math.round(deg / 45) * 45 * Math.PI / 180;
                res = { x: anchorStart.x + Math.cos(snap45) * d, z: anchorStart.z + Math.sin(snap45) * d };
            } else if (Math.abs(deg - snap90) < 3.0) {
                const rad = snap90 * Math.PI / 180;
                res = { x: anchorStart.x + Math.cos(rad) * d, z: anchorStart.z + Math.sin(rad) * d };
            }
        }
    }
    res.x = Math.round(res.x / 0.05) * 0.05;
    res.z = Math.round(res.z / 0.05) * 0.05;
    return { ...res, snappedNode };
}

function clearPreviews() {
    retireChildren(previewGroup);
    dimLineHoriz.visible = false;
    dimLineVert.visible = false;
    document.getElementById('floating-dim-badge').style.display = 'none';
}

function showFloatingBadge(clientX, clientY, text) {
    const badge = document.getElementById('floating-dim-badge');
    badge.style.display = 'block';
    badge.style.left = `${clientX + 16}px`;
    badge.style.top = `${clientY - 12}px`;
    badge.textContent = text;
}

// ============================================================================
// 7. VIEWPORT POINTER & KEYBOARD EVENT HANDLERS
// ============================================================================
let isDraggingOrbit = false;
let isDraggingPan = false;
let prevMouse = { x: 0, y: 0 };
let mouseDownPos = { x: 0, y: 0 };
let hasDraggedSinceDown = false;
let pendingClickButton = -1;

canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('mousedown', e => {
    if (isWalkthroughFPP) {
        if (e.button === 0) {
            triggerWalkthroughInteraction(e.clientX, e.clientY);
        }
        if (document.pointerLockElement !== canvas) {
            lockPointer();
        }
        return;
    }

    closeAllDropdownMenus();
    if (highlightedRoom && e.button === 0) {
        highlightedRoom = null;
        rebuildEntireScene();
    }
    prevMouse = { x: e.clientX, y: e.clientY };
    mouseDownPos = { x: e.clientX, y: e.clientY };
    hasDraggedSinceDown = false;
    pendingClickButton = -1;

    // Middle mouse button for Camera Pan
    if (e.button === 1) {
        isDraggingPan = true;
        return;
    }

    // Alt+LMB always orbits/pans
    if (e.button === 0 && e.altKey) {
        if (!is2DOrthoMode && !isWallElevation2DMode) isDraggingOrbit = true;
        else isDraggingPan = true;
        return;
    }

    // Right-Click cancels active wall chain immediately, otherwise orbits on drag or deletes on stationary click
    if (e.button === 2) {
        if (pavingDrag) { cancelPavingDrag(); return; }
        if (pavingDraft.length) {
            if (!CORNER_MODES.includes(pavingMode) && pavingDraft.length >= PAVING_POINTS[pavingMode]) finishPaving();
            else { pavingDraft = []; clearPreviews(); syncPavingUI(); }
            return;
        }
        if (wallDrag) {
            cancelWallDrag();
            return;
        }
        if (activeTool === 'MOVE_OBJECT') {
            cancelMovingObject();
            return;
        }
        if (wallChainStart) {
            wallChainStart = null;
            clearPreviews();
            setTelemetry('Zakończono łańcuch rysowania ścian.');
            return;
        }
        pendingClickButton = 2;
        if (!is2DOrthoMode && !isWallElevation2DMode) isDraggingOrbit = true;
        else isDraggingPan = true;
        return;
    }

    if (e.button === 0) {
        const pavingHandle = pavingHandleAt(e.clientX, e.clientY);
        if (pavingHandle) { startPavingDrag(pavingHandle); return; }
        // In SELECT mode (default), dragging LMB smoothly orbits/pans the camera; clicking without dragging selects
        if (activeTool === 'SELECT') {
            // Zaznaczoną ścianę na rzucie łapie się myszą i przeciąga
            const wall = !e.ctrlKey && !e.metaKey && !e.shiftKey && isPlanMode() ? editedWall() : null;
            if (wall) {
                mouseNDC.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
                raycaster.setFromCamera(mouseNDC, activeCamera);
                const hit = raycaster.intersectObjects(selectableObjects, true)[0], object = hit && pickedObject(hit);
                if (object?.userData.kind === 'WALL' && object.userData.wall.id === wall.id) { startWallDrag('BODY', wall, e); return; }
            }
            pendingClickButton = 0;
            if (e.shiftKey && is2DOrthoMode && !isWallElevation2DMode) { // Shift+przeciąganie na rzucie: prostokąt zaznaczania
                marquee = { x0: e.clientX, y0: e.clientY };
                return;
            }
            if (!is2DOrthoMode && !isWallElevation2DMode) isDraggingOrbit = true;
            else isDraggingPan = true;
            return;
        }
        handleLeftClickToolAction(e.clientX, e.clientY, e.shiftKey);
    }
});

window.addEventListener('mousemove', e => {
    if (isWalkthroughFPP) {
        if (document.pointerLockElement === canvas) {
            fppState.yaw -= e.movementX * 0.0022;
            fppState.pitch = Math.max(-1.42, Math.min(1.42, fppState.pitch - e.movementY * 0.0022));
        }
        return;
    }

    if (pavingDrag) {
        updatePavingDrag(e.clientX, e.clientY, e.shiftKey);
        return;
    }
    if (wallDrag) {
        updateWallDrag(e);
        return;
    }

    if (marquee) {
        if (Math.hypot(e.clientX - marquee.x0, e.clientY - marquee.y0) > 4) hasDraggedSinceDown = true;
        if (hasDraggedSinceDown) drawMarquee(e.clientX, e.clientY);
        return;
    }

    const dx = e.clientX - prevMouse.x;
    const dy = e.clientY - prevMouse.y;
    prevMouse = { x: e.clientX, y: e.clientY };

    if (isDraggingOrbit || isDraggingPan) {
        const distFromDown = Math.hypot(e.clientX - mouseDownPos.x, e.clientY - mouseDownPos.y);
        if (distFromDown > 4) {
            hasDraggedSinceDown = true;
        }
    }

    if (isDraggingOrbit) {
        if (!hasDraggedSinceDown && pendingClickButton !== -1) return;
        camOrbit.yaw -= dx * 0.006;
        camOrbit.pitch = Math.max(0.15, Math.min(1.48, camOrbit.pitch + dy * 0.006));
        updateCameraTransform();
        return;
    }

    if (isDraggingPan) {
        if (!hasDraggedSinceDown && pendingClickButton !== -1) return;
        const panScale = (is2DOrthoMode || isWallElevation2DMode) ? camOrbit.orthoScale * 0.0025 : camOrbit.distance * 0.0015;
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(activeCamera.quaternion);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(activeCamera.quaternion);
        camOrbit.target.addScaledVector(right, -dx * panScale);
        if (isWallElevation2DMode) {
            camOrbit.target.addScaledVector(up, dy * panScale);
        } else {
            const forwardPlanar = new THREE.Vector3(up.x, 0, up.z).normalize();
            camOrbit.target.addScaledVector(forwardPlanar, dy * panScale);
        }
        updateCameraTransform();
        return;
    }

    hoverPointer = { x: e.clientX, y: e.clientY };
    handleToolHoverPreview(e.clientX, e.clientY, e.shiftKey);
});

// Sam Alt puszczony po przeciąganiu przeniósłby fokus na menu okna
window.addEventListener('keyup', e => { if (e.key === 'Alt') e.preventDefault(); });

window.addEventListener('mouseup', e => {
    if (pavingDrag) {
        if (e.button === 0) finishPavingDrag();
        return;
    }
    if (wallDrag) {
        const { kind } = wallDrag;
        if (e.button === 0 && !finishWallDrag() && kind === 'BODY') handleLeftClickToolAction(e.clientX, e.clientY, e.shiftKey);
        return;
    }
    if (marquee && hasDraggedSinceDown) {
        finishMarquee(e.clientX, e.clientY);
        pendingClickButton = -1;
        hasDraggedSinceDown = false;
        return;
    }
    marquee = null; // krótkie Shift+kliknięcie działa jak zwykłe
    if (!isWalkthroughFPP && !hasDraggedSinceDown && pendingClickButton !== -1) {
        if (pendingClickButton === 0 && activeTool === 'SELECT') {
            selectAdditive = e.ctrlKey || e.metaKey || e.shiftKey;
            handleLeftClickToolAction(e.clientX, e.clientY, e.shiftKey);
            selectAdditive = false;
        } else if (pendingClickButton === 2) {
            handleRightClickContextMenu(e.clientX, e.clientY);
        }
    }
    pendingClickButton = -1;
    hasDraggedSinceDown = false;
    isDraggingOrbit = false;
    isDraggingPan = false;
});

canvas.addEventListener('wheel', e => {
    if (isWalkthroughFPP) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.1 : 0.9;
    if (is2DOrthoMode || isWallElevation2DMode) {
        camOrbit.orthoScale = Math.max(1.2, Math.min(zoomLimits.orthoScale, camOrbit.orthoScale * factor));
    } else {
        camOrbit.distance = Math.max(2.0, Math.min(zoomLimits.distance, camOrbit.distance * factor));
    }
    updateCameraTransform();
}, { passive: false });

function handleToolHoverPreview(clientX, clientY, shiftHeld) {
    clearPreviews();
    if (activeTool === 'MAP_PICK') { previewMapPick(clientX, clientY); return; }
    if (activeTool === 'DRAW_KITCHEN') { previewKitchen(clientX, clientY); return; }
    if (activeTool === 'MIRROR_AXIS') { previewMirrorAxis(clientX, clientY, shiftHeld); return; }
    if (activeTool === 'PLACE_NOTE' && noteArrow) { previewNoteArrow(clientX, clientY); return; }
    if (activeTool === 'TILE') { previewTile(clientX, clientY); return; }
    if (activeTool === 'PLACE_CHIMNEY') { showFloatingBadge(clientX, clientY, 'Kliknij środek komina'); return; }
    if (activeTool === 'LEVEL_PICK') { const pt = getFloorIntersectionXZ(clientX, clientY); if (pt) showFloatingBadge(clientX, clientY, `Teren tutaj: ${levelLabel(terrainAt(pt.x, pt.z))} | kliknij, żeby wpisać rzędną`); return; }
    const floor = getActiveFloor();

    const pavingHandle = pavingHandleAt(clientX, clientY);
    canvas.style.cursor = pavingHandle ? 'grab' : 'default';
    if (pavingHandle) {
        showFloatingBadge(clientX, clientY, pavingHandle.isNew ? (isHighPaving(selectedPaving()) ? 'Kliknij: stopnie na tym boku | Przeciągnij: nowy narożnik' : 'Przeciągnij, żeby dodać narożnik') : 'Przeciągnij narożnik');
        return;
    }
    if (activeTool === 'DRAW_PAVING') {
        previewPaving(clientX, clientY, shiftHeld);
        return;
    }

    if (activeTool === 'SELECT' && !isDraggingOrbit && !isDraggingPan) hoverOutline(clientX, clientY);

    if (activeTool === 'PAINT') {
        hoverPaint(clientX, clientY);
        return;
    }

    if (MEASURE_TOOLS.includes(activeTool)) {
        previewMeasure(clientX, clientY, shiftHeld);
        return;
    }

    if (activeTool === 'DRAW_SLAB_OPENING') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const corner = snapToWallFaces(pt, floor.walls);
        const from = slabOpeningStart || { x: corner.x - 0.06, z: corner.z - 0.06 };
        const to = slabOpeningStart ? corner : { x: corner.x + 0.06, z: corner.z + 0.06 };
        const marker = createSlabOpeningMarker({ x0: from.x, z0: from.z, x1: to.x, z1: to.z }, 0x20c997, 0.45);
        marker.position.y = floor.elevationY + 0.01;
        previewGroup.add(marker);
        if (slabOpeningStart) showFloatingBadge(clientX, clientY, `${Math.abs(to.x - from.x).toFixed(2)} × ${Math.abs(to.z - from.z).toFixed(2)} m`);
        return;
    }

    if (activeTool === 'DRAW_BALCONY') {
        previewBalcony(clientX, clientY);
        return;
    }

    if (roofItemTypeOfTool()) {
        previewRoofItem(clientX, clientY);
        return;
    }

    if (activeTool === 'DRAW_STAIRS') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const corner = snapToWallFaces(pt, floor.walls);
        if (!stairStart) {
            const marker = createSlabOpeningMarker({ x0: corner.x - 0.06, z0: corner.z - 0.06, x1: corner.x + 0.06, z1: corner.z + 0.06 }, 0x20c997, 0.45);
            marker.position.y = floor.elevationY + 0.01;
            previewGroup.add(marker);
            return;
        }
        const stair = readNewStair(stairStart, corner);
        if (stair) {
            const ghost = createStair3D(stair, stairHeight(projectData.activeFloorIndex), MAT.previewValid);
            ghost.position.y = floor.elevationY;
            previewGroup.add(ghost);
        }
        showFloatingBadge(clientX, clientY, `${Math.abs(corner.x - stairStart.x).toFixed(2)} × ${Math.abs(corner.z - stairStart.z).toFixed(2)} m${stair ? ` | ${describeStair(stair)}` : ''}`);
        return;
    }

    if (activeTool === 'DRAW_ROOF') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const corner = snapToWallFaces(pt, floor.walls);
        if (document.getElementById('sel-roof-type').value === 'POLY') { showFloatingBadge(clientX, clientY, 'Kliknij: dach wielospadowy nad obrysem ścian tej kondygnacji'); return; }
        const from = roofStart || { x: corner.x - 0.06, z: corner.z - 0.06 };
        const to = roofStart ? corner : { x: corner.x + 0.06, z: corner.z + 0.06 };
        const marker = createSlabOpeningMarker({ x0: from.x, z0: from.z, x1: to.x, z1: to.z }, 0xff922b, 0.35);
        marker.position.y = floor.elevationY + 0.01;
        previewGroup.add(marker);
        if (roofStart) {
            const roof = readRoofOptions(from, to);
            showFloatingBadge(clientX, clientY, `${(roof.x1 - roof.x0).toFixed(2)} × ${(roof.z1 - roof.z0).toFixed(2)} m | ${roof.type === 'GABLE' ? 'kalenica' : 'wierzch'} ${formatElevation(ridgeHeight(roof))}`);
        }
        return;
    }

    if (activeTool === 'DRAW_WALL') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const snapped = resolveWallEndpointSnap(pt, wallChainStart, shiftHeld);

        if (wallChainStart) {
            const len = dist2D(wallChainStart, snapped);
            const wL = document.getElementById('inp-wall-length');
            if (wL) wL.value = len.toFixed(2);
            const thick = parseFloat(document.getElementById('inp-wall-thickness').value) || 0.24;
            const h = parseFloat(document.getElementById('inp-wall-height').value) || floor.defaultHeight;
            if (len >= 0.12) {
                const tempW = { start: wallChainStart, end: snapped, thickness: thick, height: h, openings: [] };
                const dir = normalize2D({ x: snapped.x - wallChainStart.x, z: snapped.z - wallChainStart.z });
                const n = { x: -dir.z, z: dir.x };
                const ht = thick * 0.5;
                const miter = {
                    startLeft: { x: wallChainStart.x + n.x * ht, z: wallChainStart.z + n.z * ht },
                    startRight: { x: wallChainStart.x - n.x * ht, z: wallChainStart.z - n.z * ht },
                    endLeft: { x: snapped.x + n.x * ht, z: snapped.z + n.z * ht },
                    endRight: { x: snapped.x - n.x * ht, z: snapped.z - n.z * ht }
                };
                const mesh = new THREE.Mesh(buildProceduralWallGeometry(tempW, miter), MAT.previewValid);
                mesh.position.y = floor.elevationY;
                previewGroup.add(mesh);
                showFloatingBadge(clientX, clientY, `${len.toFixed(2)} m (${(len * 100).toFixed(0)} cm)`);
                setTelemetry(`Rysowanie ściany: Długość = ${len.toFixed(2)} m | Grubość = ${(thick * 100).toFixed(0)} cm${snapped.snappedNode ? ' [PRZYCIĄGNIĘTO DO WĘZŁA]' : ''}`);
            }
        }
        return;
    }

    if (activeTool === 'MOVE_OBJECT' && movingObject) {
        if (movingObject.type === 'GROUP') {
            previewGroupMove(clientX, clientY);
            return;
        }
        if (movingObject.type === 'PAVING') {
            const moved = movedPaving(clientX, clientY);
            if (!moved) return;
            pavingOverride = moved.area;
            refreshPaving();
            showFloatingBadge(clientX, clientY, `${meters(Math.abs(moved.dx))} × ${meters(Math.abs(moved.dz))}`);
            return;
        }
        if (movingObject.type === 'SECTION') {
            previewSectionLine(clientX, clientY, shiftHeld);
            return;
        }
        if (movingObject.type === 'DIMENSION') {
            const pt = dimensionPointAt(clientX, clientY), { a, b } = flatDimension(movingObject.dimension);
            if (!pt) return;
            movingObject.dimension.offset = dimensionOffset(a, b, pt);
            previewGroup.add(createDimension(movingObject.dimension, true));
            return;
        }
        if (movingObject.type === 'FURNITURE') {
            const snap = computeCabinetSnapping(clientX, clientY, movingObject.furnRef);
            if (!snap) return;
            movingObject.currentSnap = snap;
            const pGroup = createFurniture3DInstance(movingObject.furnRef);
            pGroup.position.copy(snap.pos);
            pGroup.rotation.y = snap.rotY;
            previewGroup.add(pGroup);

            const cat = CATALOG_ITEMS[movingObject.furnRef.assetId] || { name: 'Mebel' };
            setTelemetry(`✥ Przesuwanie: ${cat.name} | ${snap.edgeSnapped ? '[PRZYCIĄGNIĘTO BOK-DO-BOKU]' : snap.wallId ? '[PRZYCIĄGNIĘTO DO ŚCIANY]' : '[WOLNOSTOJĄCY | R = Obróć]'} (Kliknij LPM, aby postawić, Esc = anuluj)`);
            return;
        }

        if (movingObject.type === 'OPENING') {
            mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
            mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
            raycaster.setFromCamera(mouseNDC, activeCamera);
            const hits = raycaster.intersectObjects(wallPickMeshes, false);
            if (hits.length === 0) return;

            const hit = hits[0];
            const { wall, miter } = hit.object.userData;
            const wallLen = dist2D(wall.start, wall.end);
            const op = movingObject.opRef;

            let along = (hit.point.x - wall.start.x) * miter.dir.x + (hit.point.z - wall.start.z) * miter.dir.z;
            if (Math.abs(along - wallLen * 0.5) < 0.14) along = wallLen * 0.5;
            else along = Math.round(along / 0.05) * 0.05;

            const valid = along - op.width * 0.5 >= 0.10 && along + op.width * 0.5 <= wallLen - 0.10;
            const box = new THREE.Mesh(boxGeometry(op.width, op.height, wall.thickness + 0.06), valid ? MAT.previewValid : MAT.previewInvalid);
            box.position.set(
                wall.start.x + miter.dir.x * along,
                getActiveFloor().elevationY + op.sill + op.height * 0.5,
                wall.start.z + miter.dir.z * along
            );
            box.rotation.y = Math.atan2(miter.normal.x, miter.normal.z);
            previewGroup.add(box);

            const leftDist = Math.max(0, along - op.width * 0.5);
            const rightDist = Math.max(0, wallLen - (along + op.width * 0.5));
            showFloatingBadge(clientX, clientY, `L: ${leftDist.toFixed(2)}m | P: ${rightDist.toFixed(2)}m`);
            setTelemetry(`✥ Przesuwanie stolarki (${op.type === 'DOOR' ? 'Drzwi' : 'Okno'}): Od lewej = ${leftDist.toFixed(2)} m | Od prawej = ${rightDist.toFixed(2)} m (LPM = zatwierdź, Esc = anuluj)`);
            movingObject.currentWallId = wall.id;
            movingObject.currentAlong = along;
            movingObject.valid = valid;
            return;
        }

        if (isMepItem(movingObject)) {
            previewMep(clientX, clientY);
            return;
        }

        if (movingObject.type === 'HEATING_FIELD') {
            previewHeating(clientX, clientY);
            return;
        }

        if (movingObject.type === 'WALL') {
            const pt = getFloorIntersectionXZ(clientX, clientY);
            if (!pt) return;
            if (!movingObject.basePt) {
                movingObject.basePt = { ...pt };
            }
            const delta = {
                x: Math.round((pt.x - movingObject.basePt.x) / 0.05) * 0.05,
                z: Math.round((pt.z - movingObject.basePt.z) / 0.05) * 0.05
            };
            movingObject.currentDelta = delta;
            const walls = getActiveFloor().walls, moved = moveWall(walls, movingObject.id, delta);
            const miters = solveWallMiters(moved);
            // Podgląd przesuwanej ściany i tych, które się z nią rozciągną
            moved.forEach((w, i) => {
                if (w.id !== movingObject.id && JSON.stringify([w.start, w.end]) === JSON.stringify([walls[i].start, walls[i].end])) return;
                const mesh = new THREE.Mesh(buildProceduralWallGeometry({ ...w, openings: [] }, miters.get(w.id)), MAT.previewValid);
                mesh.position.y = getActiveFloor().elevationY;
                previewGroup.add(mesh);
            });
            setTelemetry(`✥ Przesuwanie ściany: ΔX = ${delta.x.toFixed(2)} m, ΔZ = ${delta.z.toFixed(2)} m (LPM: zatwierdź, Esc: anuluj)`);
            return;
        }

        if (movingObject.type === 'COLUMN') {
            const pt = getFloorIntersectionXZ(clientX, clientY);
            if (!pt) return;
            const c = movingObject.colRef;
            const snapX = Math.round(pt.x / 0.05) * 0.05;
            const snapZ = Math.round(pt.z / 0.05) * 0.05;
            movingObject.currentColPos = { x: snapX, z: snapZ };
            const previewCol = createColumn3DInstance({ ...c, pos: { x: snapX, z: snapZ } }, getActiveFloor().defaultHeight);
            previewCol.position.set(snapX, getActiveFloor().elevationY, snapZ);
            previewGroup.add(previewCol);
            setTelemetry(`✥ Przesuwanie słupa: X = ${snapX.toFixed(2)} m, Z = ${snapZ.toFixed(2)} m (LPM = postaw, Esc = anuluj)`);
            return;
        }
    }

    if (activeTool === 'PLACE_WINDOW' || activeTool === 'PLACE_DOOR' || activeTool === 'PLACE_GARAGE_DOOR') {
        mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, activeCamera);
        const hits = raycaster.intersectObjects(wallPickMeshes, false);
        if (hits.length === 0) return;

        const hit = hits[0];
        const { wall, miter } = hit.object.userData;
        const wallLen = dist2D(wall.start, wall.end);
        let w, h, sill;
        if (activeTool === 'PLACE_GARAGE_DOOR') {
            w = parseFloat(document.getElementById('inp-garage-width')?.value) || 5.00;
            h = parseFloat(document.getElementById('inp-garage-height')?.value) || 2.15;
            sill = 0.0;
        } else {
            w = parseFloat(document.getElementById('inp-open-width').value) || 1.20;
            h = parseFloat(document.getElementById('inp-open-height').value) || 1.50;
            sill = activeTool === 'PLACE_DOOR' ? 0.0 : readSill();
        }

        let along = (hit.point.x - wall.start.x) * miter.dir.x + (hit.point.z - wall.start.z) * miter.dir.z;
        if (Math.abs(along - wallLen * 0.5) < 0.14) along = wallLen * 0.5;
        else along = Math.round(along / 0.05) * 0.05;

        const valid = along - w * 0.5 >= 0.10 && along + w * 0.5 <= wallLen - 0.10;
        const box = new THREE.Mesh(boxGeometry(w, h, wall.thickness + 0.08), valid ? MAT.previewValid : MAT.previewInvalid);
        box.position.set(
            wall.start.x + miter.dir.x * along,
            floor.elevationY + sill + h * 0.5,
            wall.start.z + miter.dir.z * along
        );
        box.rotation.y = Math.atan2(miter.normal.x, miter.normal.z);
        previewGroup.add(box);

        const leftDist = Math.max(0, along - w * 0.5);
        const rightDist = Math.max(0, wallLen - (along + w * 0.5));
        showFloatingBadge(clientX, clientY, `L: ${leftDist.toFixed(2)}m | P: ${rightDist.toFixed(2)}m`);
        const opLabel = activeTool === 'PLACE_GARAGE_DOOR' ? 'Brama garażowa' : activeTool === 'PLACE_DOOR' ? 'Drzwi' : 'Okno';
        setTelemetry(`${opLabel}: Od lewego narożnika = ${leftDist.toFixed(2)} m | Od prawego = ${rightDist.toFixed(2)} m`);
        return;
    }

    if (activeTool === 'PLACE_FURNITURE') {
        const snap = computeCabinetSnapping(clientX, clientY);
        if (!snap) return;
        const cat = CATALOG_ITEMS[activeCatalogId] || CATALOG_ITEMS.cabinet_base_60;
        const holder = new THREE.Group();
        const model = createCatalogModel(activeCatalogId, PLANTS[activeCatalogId] ? plantSize(activeCatalogId, gardenAge()) : snap.size || cat.size, MAT.previewValid);
        if (model) {
            holder.add(model);
        } else {
            const box = new THREE.Mesh(boxGeometry(cat.size.x, cat.size.y, cat.size.z), MAT.previewValid);
            box.position.set(0, cat.size.y * 0.5, cat.size.z * 0.5);
            holder.add(box);
        }
        holder.position.copy(snap.pos);
        holder.rotation.y = snap.rotY;
        previewGroup.add(holder);

        setTelemetry(`Mebel: ${cat.name} | ${snap.fitted ? `[DOPASOWANO DO OKNA ${Math.round(snap.size.x * 100)}×${Math.round(snap.size.y * 100)} cm]` : snap.edgeSnapped ? '[PRZYCIĄGNIĘTO BOK-DO-BOKU (Edge-to-Edge)]' : snap.wallId ? '[PRZYCIĄGNIĘTO TYŁEM DO ŚCIANY]' : '[WOLNOSTOJĄCY | R = Obróć]'}`);
        return;
    }

    if (activeTool === 'PLACE_MEP') {
        previewMep(clientX, clientY);
        return;
    }

    if (activeTool === 'DRAW_SECTION') {
        previewSectionLine(clientX, clientY, shiftHeld);
        return;
    }

    if (activeTool === 'DRAW_HEATING') {
        previewHeating(clientX, clientY);
        return;
    }

    if (activeTool === 'PLACE_COLUMN') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const colW = parseFloat(document.getElementById('inp-col-width')?.value) || 0.30;
        const colD = parseFloat(document.getElementById('inp-col-depth')?.value) || colW;
        const colH = parseFloat(document.getElementById('inp-col-height')?.value) || floor.defaultHeight;
        const isRound = !!document.getElementById('chk-col-round')?.checked;
        const snapX = Math.round(pt.x / 0.05) * 0.05;
        const snapZ = Math.round(pt.z / 0.05) * 0.05;

        const geom = isRound ? new THREE.CylinderGeometry(colW * 0.5, colW * 0.5, colH, 24) : boxGeometry(colW, colH, colD);
        const mesh = new THREE.Mesh(geom, MAT.previewValid);
        mesh.position.set(snapX, floor.elevationY + colH * 0.5, snapZ);
        previewGroup.add(mesh);
        setTelemetry(`🏛️ Wstawianie słupa: ${Math.round(colW * 100)}×${Math.round(colD * 100)} cm | Poz: X=${snapX.toFixed(2)}m, Z=${snapZ.toFixed(2)}m (LPM = wstaw)`);
        return;
    }
}

function computeCabinetSnapping(clientX, clientY, customFurn = null) {
    const floor = getActiveFloor();
    const assetId = customFurn ? customFurn.assetId : activeCatalogId;
    const cat = CATALOG_ITEMS[assetId] || CATALOG_ITEMS.cabinet_base_60;
    const furnSize = (customFurn && customFurn.customSize) ? customFurn.customSize : cat.size;
    const mountY = floor.elevationY + (cat.mountY || 0);

    mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, activeCamera);

    const wallHits = raycaster.intersectObjects(wallPickMeshes, false);
    if (wallHits.length > 0 && cat.snapWall) {
        const hit = wallHits[0];
        const { wall, miter } = hit.object.userData;
        const faceSign = ((hit.point.x - wall.start.x) * miter.normal.x + (hit.point.z - wall.start.z) * miter.normal.z) >= 0 ? 1 : -1;
        const faceNormal = { x: miter.normal.x * faceSign, z: miter.normal.z * faceSign };
        const rotY = Math.atan2(faceNormal.x, faceNormal.z);
        // Zasłony, rolety i żaluzje dopasowują się do okna, nad którym jest kursor
        if (cat.fitWindow) {
            const along = (hit.point.x - wall.start.x) * miter.dir.x + (hit.point.z - wall.start.z) * miter.dir.z;
            const op = (wall.openings || []).filter(o => o.type === 'WINDOW').find(o => Math.abs(along - o.dist) <= o.width / 2 + 0.3);
            if (op) {
                const fit = fitToWindow(cat.fitWindow, op, wall.height || floor.defaultHeight), face = wall.thickness / 2;
                const pos = new THREE.Vector3(wall.start.x + miter.dir.x * op.dist + faceNormal.x * face, floor.elevationY + fit.mountY, wall.start.z + miter.dir.z * op.dist + faceNormal.z * face);
                return { pos, rotY, wallId: wall.id, edgeSnapped: false, size: { x: round3(fit.width), y: round3(fit.height), z: (customFurn?.customSize || cat.size).z }, fitted: true };
            }
        }
        const tangent = { x: -faceNormal.z, z: faceNormal.x };

        let candidatePos = new THREE.Vector3(hit.point.x, mountY, hit.point.z);
        let edgeSnapped = false;

        // Edge-to-Edge Snapping with neighboring cabinets on the same wall
        for (const other of (floor.furnitures || [])) {
            if (other.wallId !== wall.id) continue;
            if (customFurn && other.id === customFurn.id) continue;
            const otherCat = CATALOG_ITEMS[other.assetId] || CATALOG_ITEMS.cabinet_base_60;
            const otherSize = other.customSize || otherCat.size;
            const dx = candidatePos.x - other.pos.x;
            const dz = candidatePos.z - other.pos.z;
            const alongT = dx * tangent.x + dz * tangent.z;
            const targetDist = (otherSize.x + furnSize.x) * 0.5;

            if (Math.abs(alongT - targetDist) < 0.14) {
                candidatePos.x = other.pos.x + tangent.x * targetDist;
                candidatePos.z = other.pos.z + tangent.z * targetDist;
                edgeSnapped = true;
                break;
            }
            if (Math.abs(alongT + targetDist) < 0.14) {
                candidatePos.x = other.pos.x - tangent.x * targetDist;
                candidatePos.z = other.pos.z - tangent.z * targetDist;
                edgeSnapped = true;
                break;
            }
        }
        return { pos: candidatePos, rotY, wallId: wall.id, edgeSnapped };
    }

    const pt = getFloorIntersectionXZ(clientX, clientY, isGardenAsset(assetId) ? groundLevel(projectData) : null);
    if (!pt) return null;
    const x = Math.round(pt.x / 0.05) * 0.05, z = Math.round(pt.z / 0.05) * 0.05;
    return {
        pos: new THREE.Vector3(x, isGardenAsset(assetId) ? gardenBase(x, z) : mountY, z),
        rotY: freeFurnitureYaw, // przy przesuwaniu zaczyna od zapisanego kąta mebla, R go zmienia
        wallId: null,
        edgeSnapped: false
    };
}

// Elementy osadzone w połaci: gdzie są zapisane, czy się mieszczą i jak się nazywają
const ROOF_ITEMS = {
    ROOF_WINDOW: { list: 'windows', tool: 'PLACE_ROOF_WINDOW', prefix: 'rw', fits: roofWindowFits, name: 'okno dachowe', add: 'Wstaw okno dachowe', move: 'Przesuń okno dachowe' },
    DORMER: { list: 'dormers', tool: 'PLACE_DORMER', prefix: 'do', fits: dormerFits, name: 'lukarna', add: 'Wstaw lukarnę', move: 'Przesuń lukarnę' }
};
const ROOF_ITEM_ERROR = 'Tu się nie zmieści: element musi leżeć w całości na jednej połaci, poza innymi oknami i lukarnami, a lukarna poniżej kalenicy.';
const roofItemTypeOfTool = () => activeTool === 'MOVE_OBJECT'
    ? (ROOF_ITEMS[movingObject?.type] ? movingObject.type : null)
    : Object.keys(ROOF_ITEMS).find(k => ROOF_ITEMS[k].tool === activeTool) || null;

/** Punkt połaci dachu dwuspadowego pod kursorem. */
function roofPointAt(clientX, clientY) {
    if (is2DOrthoMode && !isWallElevation2DMode) {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        const hit = pt && undersideAt(currentRoofFaces, pt.x, pt.z);
        return hit && isPitched(hit.roof) && !hit.roof.parent ? { roofId: hit.roof.id, x: pt.x, z: pt.z } : null;
    }
    if (!roofSolidGroup) return null;
    mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, activeCamera);
    const [hit] = raycaster.intersectObjects(roofSolidGroup.children, true);
    let object = hit?.object;
    while (object && !object.userData.kind) object = object.parent;
    if (object?.userData.kind !== 'ROOF' || !isPitched(object.userData.roof)) return null;
    return { roofId: object.userData.roof.id, x: hit.point.x, z: hit.point.z };
}

/** Okno albo lukarna ustawione pod kursorem, z przyciąganiem do siatki 5 cm i do rzędu sąsiednich okien. */
function resolveRoofItem(clientX, clientY) {
    const type = roofItemTypeOfTool();
    const hit = type && roofPointAt(clientX, clientY);
    if (!hit) return null;
    const roofs = projectData.roofs || [];
    const roof = roofs.find(r => r.id === hit.roofId);
    const { side, along, dist } = locateOnRoof(roof, hit.x, hit.z);
    const grid = v => Math.round(v * 20) / 20;
    const base = activeTool === 'MOVE_OBJECT' ? movingObject.item : type === 'DORMER' ? readDormerOptions() : readRoofWindowOptions();
    const item = { ...base, side, along: grid(along) };
    if (type === 'ROOF_WINDOW') {
        item.dist = grid(dist - item.height * Math.cos(roof.pitch * Math.PI / 180) / 2);
        const row = roofs.flatMap(r => (r.windows || []).filter(w => w.id !== item.id && r.eave === roof.eave && r.pitch === roof.pitch))
            .find(w => Math.abs(w.dist - item.dist) < 0.15);
        if (row) item.dist = row.dist;
    }
    return { type, roof, item, valid: ROOF_ITEMS[type].fits(roofsWithKnees(), roof, item) };
}

function previewRoofItem(clientX, clientY) {
    const target = resolveRoofItem(clientX, clientY);
    if (!target) {
        setTelemetry('Najedź na połać dachu dwuspadowego.');
        return;
    }
    const { type, roof, item, valid } = target;
    const mat = valid ? MAT.previewValid : MAT.previewInvalid;
    const own = type === 'DORMER' ? dormerRoof(roof, item) : null;
    if (is2DOrthoMode && !isWallElevation2DMode) {
        const r = own || (type === 'ROOF_WINDOW' ? roofWindowRect(roof, item) : null);
        if (r) previewGroup.add(createPlanMarker({ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z1 }, valid ? 0x20c997 : 0xfa5252, 0.6));
    } else if (type === 'ROOF_WINDOW') {
        previewGroup.add(createRoofWindow3D(roof, item, mat));
    } else if (own) {
        const faces = roofFaces([roof, own]);
        previewGroup.add(new THREE.Mesh(buildRoofGeometry(faces.filter(f => f.roof === own)), [mat, mat]), createDormerWalls(own, faces, mat));
    }
    const from = roof.ridge === 'X' ? roof.x0 : roof.z0, to = roof.ridge === 'X' ? roof.x1 : roof.z1;
    const left = item.along - item.width / 2 - from, right = to - item.along - item.width / 2;
    showFloatingBadge(clientX, clientY, `Do szczytów: ${left.toFixed(2)} / ${right.toFixed(2)} m${type === 'ROOF_WINDOW' ? ` | dół ${sillAboveFloor(roof, item).toFixed(2)} m nad podłogą` : ''}`);
    setTelemetry(valid ? describeRoofItem(type, roof, item) : ROOF_ITEM_ERROR, !valid);
}

function commitRoofItem(clientX, clientY) {
    const target = resolveRoofItem(clientX, clientY);
    if (!target) return;
    if (!target.valid) {
        setTelemetry(ROOF_ITEM_ERROR, true);
        return;
    }
    const { type, roof, item } = target;
    const { list, prefix, add, move } = ROOF_ITEMS[type];
    const isMove = activeTool === 'MOVE_OBJECT';
    const saved = { ...item, id: item.id || nextId(prefix) };
    movingObject = null;
    clearPreviews();
    if (isMove || type === 'DORMER') selectedItem = { type, id: saved.id };
    executeWithUndo(isMove ? move : add, () => {
        projectData.roofs.forEach(r => { r[list] = (r[list] || []).filter(x => x.id !== saved.id); });
        projectData.roofs.find(r => r.id === roof.id)[list].push(saved);
    });
    // Okna wstawia się zwykle po kilka, więc narzędzie zostaje włączone
    if (isMove || type === 'DORMER') {
        selectTool('SELECT');
        rebuildEntireScene();
    }
    setTelemetry(`${isMove ? 'Przesunięto' : 'Wstawiono'}: ${describeRoofItem(type, roof, saved)}`);
}

const topFloorLevel = () => projectData.floors[projectData.floors.length - 1].elevationY;
const sillAboveFloor = (roof, win) => roofWindowSill(roof, win) - topFloorLevel();

function describeRoofItem(type, roof, item) {
    if (type === 'ROOF_WINDOW') return `Okno dachowe ${Math.round(item.width * 100)}×${Math.round(item.height * 100)} cm, dół ${sillAboveFloor(roof, item).toFixed(2)} m nad podłogą`;
    return `Lukarna ${item.type === 'GABLE' ? 'dwuspadowa' : 'płaska'}, szerokość ${item.width.toFixed(2)} m, ${item.type === 'GABLE' ? 'okap' : 'wierzch'} ${formatElevation(item.top)}`;
}

function selectedRoofItem() {
    const spec = ROOF_ITEMS[selectedItem?.type];
    if (!spec) return null;
    for (const roof of (projectData.roofs || [])) {
        const item = (roof[spec.list] || []).find(x => x.id === selectedItem.id);
        if (item) return { roof, item, type: selectedItem.type };
    }
    return null;
}

const numberFrom = (id, min, max) => Math.max(min, Math.min(max, parseFloat(document.getElementById(id).value.replace(',', '.')) || 0));
const readRoofWindowOptions = () => ({ width: numberFrom('inp-rw-width', 0.4, 2.5), height: numberFrom('inp-rw-height', 0.4, 3) });
const readDormerOptions = () => ({
    type: document.getElementById('sel-dormer-type').value,
    width: numberFrom('inp-dormer-width', 0.6, 15), setback: numberFrom('inp-dormer-setback', 0, 6),
    top: numberFrom('inp-dormer-top', 0, 30), pitch: numberFrom('inp-dormer-pitch', 5, 70)
});

/** Pola okna dachowego i lukarny pokazują zaznaczony element, także po cofnięciu. */
function syncRoofItemUI() {
    const found = selectedRoofItem();
    const sill = document.getElementById('inp-rw-sill');
    if (!sill) return;
    sill.disabled = found?.type !== 'ROOF_WINDOW';
    if (found?.type === 'ROOF_WINDOW') {
        document.getElementById('inp-rw-width').value = found.item.width.toFixed(2);
        document.getElementById('inp-rw-height').value = found.item.height.toFixed(2);
        sill.value = sillAboveFloor(found.roof, found.item).toFixed(2);
    } else if (found) {
        document.getElementById('sel-dormer-type').value = found.item.type;
        for (const key of ['width', 'setback', 'top']) document.getElementById(`inp-dormer-${key}`).value = found.item[key].toFixed(2);
        document.getElementById('inp-dormer-pitch').value = found.item.pitch;
    }
    document.getElementById('inp-dormer-pitch').disabled = document.getElementById('sel-dormer-type').value === 'FLAT';
}

function editSelectedRoofItem(description, type, change) {
    const found = selectedRoofItem();
    if (found?.type === type) {
        const next = { ...found.item, ...change(found) };
        if (ROOF_ITEMS[type].fits(roofsWithKnees(), found.roof, next)) {
            executeWithUndo(description, () => Object.assign(selectedRoofItem().item, next));
            setTelemetry(describeRoofItem(type, found.roof, next));
        } else {
            setTelemetry(ROOF_ITEM_ERROR, true);
        }
    }
    syncRoofItemUI();
}

for (const id of ['inp-rw-width', 'inp-rw-height']) {
    document.getElementById(id)?.addEventListener('change', () => editSelectedRoofItem('Zmień wymiary okna dachowego', 'ROOF_WINDOW', readRoofWindowOptions));
}
document.getElementById('inp-rw-sill')?.addEventListener('change', () => {
    editSelectedRoofItem('Zmień wysokość okna dachowego', 'ROOF_WINDOW', ({ roof }) => ({
        dist: roofWindowDist(roof, numberFrom('inp-rw-sill', 0, 10) + topFloorLevel())
    }));
});
for (const id of ['sel-dormer-type', 'inp-dormer-width', 'inp-dormer-setback', 'inp-dormer-top', 'inp-dormer-pitch']) {
    document.getElementById(id)?.addEventListener('change', () => editSelectedRoofItem('Zmień lukarnę', 'DORMER', readDormerOptions));
}

// ---- Balkon ----
const selectedBalcony = () => selectedItem?.type === 'BALCONY' ? allBalconies(getActiveFloor()).find(b => b.id === selectedItem.id) : null;
const readBalconyOptions = () => ({ rail: document.getElementById('sel-balcony-rail').value, railHeight: numberFrom('inp-balcony-height', 0.3, 2) });
const describeBalcony = b => `Balkon ${(b.x1 - b.x0).toFixed(2)} × ${(b.z1 - b.z0).toFixed(2)} m, ${((b.x1 - b.x0) * (b.z1 - b.z0)).toFixed(1)} m²`;

/** Balkon często leży na ścianach piętra niżej, więc narożniki przyciągają się też do nich. */
function balconyCorner(pt) {
    const idx = projectData.activeFloorIndex;
    return snapToWallFaces(pt, [...projectData.floors[idx].walls, ...(projectData.floors[idx - 1]?.walls || [])]);
}

function balconyFromCorners(a, b) {
    const balcony = { x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z), ...readBalconyOptions() };
    return balcony.x1 - balcony.x0 >= 0.4 && balcony.z1 - balcony.z0 >= 0.4 ? balcony : null;
}

function previewBalcony(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    const floor = getActiveFloor(), corner = balconyCorner(pt);
    const balcony = balconyStart && balconyFromCorners(balconyStart, corner);
    if (balcony) {
        const ghost = createBalcony3D(balcony, floor, slabThickness(projectData.floors, projectData.activeFloorIndex), MAT.previewValid);
        ghost.position.y = floor.elevationY;
        previewGroup.add(ghost);
    } else {
        const marker = createSlabOpeningMarker({ x0: corner.x - 0.06, z0: corner.z - 0.06, x1: corner.x + 0.06, z1: corner.z + 0.06 }, 0x20c997, 0.45);
        marker.position.y = floor.elevationY + 0.01;
        previewGroup.add(marker);
    }
    if (balconyStart) showFloatingBadge(clientX, clientY, `${Math.abs(corner.x - balconyStart.x).toFixed(2)} × ${Math.abs(corner.z - balconyStart.z).toFixed(2)} m`);
}

/** Okno od podłogi, wychodzące na balkon, staje się drzwiami balkonowymi. */
function markBalconyDoors(floor) {
    let count = 0;
    for (const wall of floor.walls) {
        const dir = normalize2D({ x: wall.end.x - wall.start.x, z: wall.end.z - wall.start.z }), normal = { x: -dir.z, z: dir.x };
        for (const op of (wall.openings || [])) {
            if (op.type !== 'WINDOW' || op.sill > 0.05 || op.height < 1.9 || op.width > 3 || op.toRoof || op.knee) continue;
            if (!balconyDirection(wall, op, normal, allBalconies(floor))) continue;
            op.balconyDoor = true;
            count++;
        }
    }
    return count;
}

function commitBalcony(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    const corner = balconyCorner(pt);
    if (!balconyStart) {
        balconyStart = corner;
        return;
    }
    const balcony = balconyFromCorners(balconyStart, corner);
    if (!balcony) return;
    balcony.id = nextId('ba');
    balconyStart = null;
    selectedItem = { type: 'BALCONY', id: balcony.id };
    let doors = 0;
    executeWithUndo('Dodaj balkon', () => {
        const fl = getActiveFloor();
        fl.balconies = [...allBalconies(fl), balcony];
        doors = markBalconyDoors(fl);
    });
    selectTool('SELECT');
    setTelemetry(`Dodano: ${describeBalcony(balcony)}. ${doors ? `Drzwi balkonowe: ${doors}.` : 'Nie ma na niego wyjścia: zaznacz okno przy balkonie i włącz „Drzwi balkonowe”.'}`);
}

function editSelectedBalcony(description) {
    if (selectedBalcony()) executeWithUndo(description, () => Object.assign(selectedBalcony(), readBalconyOptions()));
    syncBalconyUI();
}

function syncBalconyUI() {
    const balcony = selectedBalcony();
    if (balcony) {
        document.getElementById('sel-balcony-rail').value = balcony.rail;
        document.getElementById('inp-balcony-height').value = balcony.railHeight.toFixed(2);
    }
    document.getElementById('inp-balcony-height').disabled = document.getElementById('sel-balcony-rail').value === 'NONE';
}

document.getElementById('sel-balcony-rail')?.addEventListener('change', () => editSelectedBalcony('Zmień balustradę'));
document.getElementById('inp-balcony-height')?.addEventListener('change', () => editSelectedBalcony('Zmień wysokość balustrady'));

// ---- Instalacje: punkty na ścianie, suficie i podłodze, podłogówka, warstwy na planie ----
// Punkty na ścianach są w wall.mep, lampy sufitowe w floor.ceilingLights, pozostałe w floor.mepPoints.
const MEP_PLAN_Y = 19.9; // m, nad ścianami i dachem, tuż pod liniami wymiarowymi
const mepInputs = { elev: document.getElementById('inp-mep-elevation'), w: document.getElementById('inp-mep-width'), h: document.getElementById('inp-mep-height') };
const mountSelect = document.getElementById('sel-mep-mount');
const isMepItem = item => ['MEP', 'CEILING_LIGHT'].includes(item?.type);

/** Wszystkie punkty piętra z aktualnym położeniem. Punkt na ścianie trzyma się jej lica, także gdy ściana się przesunie lub zmieni grubość. */
function floorPoints(floor) {
    const full = mep => {
        const type = typeOf(mep.category), size = mep.size || defaultSize(mep.category, mep.mount);
        if (mep.mount === 'GROUND') { // stoi na terenie albo tarasie, więc idzie za zmianą ich poziomu
            const elev = gardenBase(mep.worldPos.x, mep.worldPos.z) - floor.elevationY;
            return { ...mep, elev, worldPos: { ...mep.worldPos, y: elev }, size };
        }
        return { ...mep, elev: mep.elev ?? mep.worldPos.y, size: type.fullHeight ? { ...size, d: floor.defaultHeight } : size };
    };
    return [
        ...floor.walls.flatMap(wall => (wall.mep || []).map(mep => {
            const at = facePosition(wall, mep.worldPos, mep.normal);
            return { kind: 'MEP', wall, mep: full({ ...mep, mount: 'WALL', worldPos: { x: at.x, y: mep.elev, z: at.z }, normal: { x: at.normal.x, y: 0, z: at.normal.z } }) };
        })),
        ...(floor.ceilingLights || []).map(mep => ({ kind: 'CEILING_LIGHT', wall: null, mep: full({ ...mep, mount: 'CEILING' }) })),
        ...(floor.mepPoints || []).map(mep => ({ kind: 'MEP', wall: null, mep: full(mep) }))
    ];
}

const pointLists = floor => [...floor.walls.map(w => (w.mep ||= [])), (floor.ceilingLights ||= []), (floor.mepPoints ||= [])];
const storedPoint = (floor, id) => pointLists(floor).flat().find(m => m.id === id);
const currentPoint = id => floorPoints(getActiveFloor()).find(p => p.mep.id === id);

function removePoint(floor, id) {
    for (const list of pointLists(floor)) {
        const i = list.findIndex(m => m.id === id);
        if (i >= 0) return list.splice(i, 1)[0];
    }
    return null;
}

const mepCylinder = (r, d) => cachedGeometry(`mep walec ${r} ${d}`, () => new THREE.CylinderGeometry(r, r, d, 20).rotateX(Math.PI / 2));

/** Bryła punktu. Oś Z wychodzi ze ściany, sufitu lub podłogi. */
function createMepFixture(mep, floorIdx, isSelected = false) {
    const { category, mount, worldPos, size: { w, h, d } } = mep, type = typeOf(category);
    const group = new THREE.Group(), solid = new THREE.Group();
    group.position.set(worldPos.x, worldPos.y, worldPos.z);
    if (mount === 'WALL') group.rotation.y = Math.atan2(mep.normal.x, mep.normal.z);
    else group.rotation.x = mount === 'FLOOR' ? -Math.PI / 2 : Math.PI / 2;
    if (mount === 'WALL' && type.fromBottom) solid.position.y = h / 2;
    group.add(solid);
    mepSolids.push(solid);
    if (mount === 'GROUND') return groundFixture(mep, floorIdx, group, solid, isSelected);

    const add = (geometry, mat, x = 0, y = 0, z = 0) => {
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.position.set(x, y, z);
        solid.add(mesh);
        return mesh;
    };
    const bodyMat = { SOCKET_400: MAT.mepRed400, WATER_COLD: MAT.mepBlueCold, WATER_HOT: MAT.mepRedHot, SWITCHBOARD: MAT.mepWhite, RADIATOR: MAT.mepWhite }[category]
        || (type.layer === 'SEWAGE' ? MAT.mepSewage : MAT.mepWhite);

    if (type.isLamp) {
        const bulbMat = MAT.mepEmissiveOn.clone();
        bulbMat.userData = {}; // własny materiał lampy, zwalniany razem z nią
        const lamp = readLamp(mep), { parts, lightZ } = fixtureParts(lamp.fixture, { w, h, d }, lamp), tint = kelvinColor(lamp.kelvin);
        const partMat = { body: MAT.mepWhite, cord: MAT.frameAnthracite, glow: bulbMat };
        for (const p of parts) add(p.shape === 'tube' ? mepCylinder(p.w / 2, p.d) : boxGeometry(p.w, p.h, p.d), partMat[p.mat], p.x, p.y, p.z);
        const light = new THREE.PointLight(tint, 0, mount === 'CEILING' ? 22 : 9, 1);
        light.position.z = lightZ;
        group.add(light); // poza bryłą: światło nie znika, gdy plan ukrywa bryły
        const ref = { light, bulbMat, power: lampPower(lamp.lumen), tint, floorIdx, id: mep.id, on: true };
        setLamp(ref, !lampsOff.has(mep.id));
        lampRefs.set(mep.id, ref);
        return group;
    }
    if (type.keys) {
        addSwitchKeys(solid, mep, floorIdx, type.keys);
    } else {
        add(type.round ? mepCylinder(w / 2, d) : boxGeometry(w, h, d), bodyMat, 0, 0, d / 2);
        const dark = MAT.frameAnthracite, front = d + 0.0015;
        if (category.startsWith('SOCKET') && mount === 'WALL') {
            const twin = category === 'SOCKET_230_DOUBLE';
            for (const x of twin ? [-w / 4, w / 4] : [0]) add(mepCylinder(0.02, 0.003), category === 'SOCKET_400' ? dark : MAT.mepSewage, x, 0, front);
        } else if (category === 'SOCKET_FLOOR' || category === 'FLOOR_DRAIN') add(boxGeometry(w * 0.7, h * 0.7, 0.003), dark, 0, 0, front);
        else if (category === 'LAN') add(boxGeometry(0.022, 0.018, 0.003), dark, 0, 0, front);
        else if (category === 'TV') for (const x of [-0.014, 0.014]) add(mepCylinder(0.007, 0.006), dark, x, 0, front);
        else if (type.layer === 'VENT' && type.round) add(mepCylinder(w * 0.3, 0.012), MAT.mepSewage, 0, 0, d + 0.006);
        else if (category === 'RADIATOR') add(boxGeometry(w - 0.04, 0.004, d - 0.04), MAT.mepSewage, 0, h / 2 + 0.002, d / 2);
        else if (['SWITCHBOARD', 'MANIFOLD', 'RECUPERATOR'].includes(category)) add(boxGeometry(w - 0.06, h - 0.06, 0.003), MAT.mepSewage, 0, 0, front);
        else if (category === 'HEAT_SOURCE') {
            if (mount === 'WALL') add(boxGeometry(w * 0.5, h * 0.12, 0.003), dark, 0, -h * 0.3, front);
            else add(boxGeometry(w * 0.5, 0.003, d * 0.08), dark, 0, -h / 2 - 0.0015, d * 0.75);
        }
    }
    if (isSelected) {
        const lift = 0.02, edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(new THREE.BoxGeometry(w + lift, h + lift, d + lift)), new THREE.LineBasicMaterial({ color: 0x4dabf7 })
        );
        edges.position.z = d / 2;
        solid.add(edges);
    }
    return group;
}

/** Punkt na terenie: słupek, skrzynka albo lampa stojąca pionowo, z bryłami z mep.js. */
function groundFixture(mep, floorIdx, group, solid, isSelected) {
    const { category, size } = mep, type = typeOf(category);
    group.rotation.set(0, 0, 0);
    const bulbMat = type.isLamp ? MAT.mepEmissiveOn.clone() : null;
    if (bulbMat) bulbMat.userData = {}; // własny materiał lampy, zwalniany razem z nią
    const materials = { body: FURNITURE_MATERIALS.dark, metal: FURNITURE_MATERIALS.inox, white: MAT.mepWhite, red: MAT.mepRed400, glow: bulbMat || MAT.mepWhite };
    for (const p of groundParts(category, size) || []) {
        const mesh = new THREE.Mesh(p.shape === 'tube' ? UNIT_TUBE : UNIT_BOX, materials[p.mat] || materials.body);
        mesh.scale.set(p.w, p.h, p.d);
        mesh.position.set(p.x, p.y + p.h / 2, p.z);
        mesh.castShadow = p.mat !== 'glow';
        solid.add(mesh);
    }
    if (isSelected) {
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.w + 0.02, size.d + 0.02, size.h + 0.02)), new THREE.LineBasicMaterial({ color: 0x4dabf7 }));
        edges.position.y = size.d / 2;
        solid.add(edges);
    }
    if (type.isLamp) {
        const light = new THREE.PointLight(0xffe8b5, 0, 8, 1);
        light.position.y = lightHeight(category, size) ?? size.d;
        group.add(light);
        const ref = { light, bulbMat, power: 2, floorIdx, id: mep.id, on: true };
        setLamp(ref, !lampsOff.has(mep.id));
        lampRefs.set(mep.id, ref);
    }
    return group;
}

/** Lampy zgaszone w spacerze. Nie zapisują się w projekcie. */
function setLamp(ref, on) {
    ref.on = on;
    ref.light.intensity = on ? ref.power : 0;
    ref.bulbMat.color.setHex(on ? 0xffffff : 0x212529);
    ref.bulbMat.emissive.setHex(on ? ref.tint ?? 0xffea75 : 0x000000);
    ref.bulbMat.emissiveIntensity = on ? 4 : 0;
    if (on) lampsOff.delete(ref.id); else lampsOff.add(ref.id);
}

/** Oprawa, barwa i jasność zaznaczonej lampy, albo wszystkich takich lamp na kondygnacji. */
async function editLamp() {
    if (!isMepItem(selectedItem)) return;
    const floor = getActiveFloor(), { mep } = currentPoint(selectedItem.id), lamp = readLamp(mep), mount = mep.mount === 'WALL' ? 'WALL' : 'CEILING';
    const values = await askValues(`Oprawa: ${typeOf(mep.category).name}`, [
        { id: 'fixture', label: 'Rodzaj oprawy', value: lamp.fixture, options: Object.entries(FIXTURES).filter(([, f]) => f.mount === mount).map(([id, f]) => [id, f.name]) },
        { id: 'kelvin', label: 'Barwa światła', value: String(lamp.kelvin), options: Object.entries(KELVINS) },
        { id: 'lumen', label: 'Jasność [lm] (0 = typowa dla oprawy)', value: mep.lumen ? lamp.lumen : 0, step: 50, min: 0, max: 5000 },
        { id: 'length', label: 'Długość profilu / taśmy LED [m]', value: lamp.length ?? LED_LENGTH.typical, step: 0.1, min: LED_LENGTH.min, max: LED_LENGTH.max },
        ...(mount === 'CEILING' ? [{ id: 'turn', label: 'Kierunek profilu LED na planie', value: lamp.turn ?? 'X', options: [['X', 'poziomo'], ['Z', 'pionowo']] }] : []),
        { id: 'scope', label: 'Dotyczy', value: 'one', options: [['one', 'tej lampy'], ['all', `wszystkich lamp „${typeOf(mep.category).name}” na kondygnacji`]] }
    ]);
    if (!values) return;
    executeWithUndo('Oprawa lampy', () => {
        const targets = values.scope === 'all' ? pointLists(floor).flat().filter(m => m.category === mep.category) : [storedPoint(floor, mep.id)];
        for (const t of targets.filter(Boolean)) {
            t.fixture = values.fixture;
            t.kelvin = Number(values.kelvin);
            if (values.lumen > 0) t.lumen = values.lumen; else delete t.lumen;
            if (FIXTURES[values.fixture].linear) {
                t.length = values.length > 0 ? values.length : LED_LENGTH.typical;
                t.turn = values.turn || 'X';
            } else { delete t.length; delete t.turn; }
        }
    });
    const set = readLamp({ ...mep, mount, fixture: values.fixture, kelvin: values.kelvin, lumen: values.lumen || undefined });
    setTelemetry(`Oprawa: ${FIXTURES[set.fixture].name}, ${KELVINS[set.kelvin]}, ${set.lumen} lm. Światło widać w spacerze i o zmroku.`);
}

// ---- Sceny światła: zapalone lampy domu albo pokoju (projectData.lightScenes: { id, name, scope?, on }) ----
const allLamps = () => projectData.floors.flatMap((floor, floorIdx) => floorPoints(floor).filter(p => typeOf(p.mep.category).isLamp).map(p => ({ floorIdx, mep: p.mep })));

function setLampsById(changes) {
    for (const { id, on } of changes) {
        const ref = lampRefs.get(id);
        if (ref) setLamp(ref, on); else if (on) lampsOff.delete(id); else lampsOff.add(id);
    }
    isRoomLightingOn = lampRefs.size ? [...lampRefs.values()].some(l => l.on) : isRoomLightingOn;
    switchTilts.forEach(update => update());
    wakeRenderer();
}

async function lightScenes() {
    const scenes = projectData.lightScenes || [], floorIdx = projectData.activeFloorIndex, rooms = getRooms(floorIdx).filter(r => !r.unlisted);
    const roomName = r => [r.number, r.name].filter(Boolean).join(' ') || 'pokój bez nazwy';
    const values = await askValues('Sceny światła', [
        { id: 'action', label: 'Co zrobić', value: scenes.length ? `apply:${scenes[0].id}` : 'save', options: [
            ...scenes.map(sc => [`apply:${sc.id}`, `Włącz scenę „${sc.name}”`]), ['all-on', 'Zapal wszystkie lampy'], ['all-off', 'Zgaś wszystkie lampy'],
            ['save', 'Zapisz obecne światła jako nową scenę'], ...scenes.map(sc => [`delete:${sc.id}`, `Usuń scenę „${sc.name}”`])
        ] },
        { id: 'name', type: 'text', label: 'Nazwa nowej sceny', value: `Scena ${scenes.length + 1}` },
        { id: 'scope', label: 'Zakres nowej sceny', value: 'house', options: [['house', 'cały dom'], ...rooms.map((r, i) => [String(i), `${projectData.floors[floorIdx].name}: ${roomName(r)}`])] }
    ]);
    if (!values) return;
    const lamps = allLamps(), ids = lamps.map(l => l.mep.id), [action, id] = values.action.split(':');
    if (action === 'apply' || action.startsWith('all-')) isSceneSet = action !== 'all-on';
    if (action === 'all-on' || action === 'all-off') { setLampsById(ids.map(x => ({ id: x, on: action === 'all-on' }))); setTelemetry(`Lampy: ${action === 'all-on' ? 'wszystkie zapalone' : 'wszystkie zgaszone'} (${ids.length}).`); return; }
    if (action === 'apply') {
        const scene = scenes.find(sc => sc.id === id), changes = applyScene(scene, ids);
        setLampsById(changes);
        setTelemetry(`Scena „${scene.name}”: zapalone ${changes.filter(c => c.on).length} z ${changes.length} lamp. Światło widać w spacerze i o zmroku.`);
        return;
    }
    if (action === 'delete') { executeWithUndo('Usuń scenę światła', () => { projectData.lightScenes = scenes.filter(sc => sc.id !== id); }); return; }
    const room = values.scope === 'house' ? null : rooms[Number(values.scope)];
    const scope = room ? lamps.filter(l => l.floorIdx === floorIdx && polygonContains(room.outline, l.mep.worldPos.x, l.mep.worldPos.z)).map(l => l.mep.id) : null;
    if (scope && !scope.length) { setTelemetry('W tym pokoju nie ma lamp.', true); return; }
    const name = String(values.name || '').trim() || `Scena ${scenes.length + 1}`;
    executeWithUndo('Zapisz scenę światła', () => {
        (projectData.lightScenes ||= []).push({ id: nextId('sc'), name, ...(scope && { scope }), on: (scope || ids).filter(x => !lampsOff.has(x)) });
    });
    setTelemetry(`Zapisano scenę „${name}”${room ? ` dla pokoju ${roomName(room)}` : ''}: zapalone lampy zapamiętane, reszta zgaszona.`);
}

const MAX_LAMPS = 8;
const lampPos = new THREE.Vector3();
const spareLamps = Array.from({ length: MAX_LAMPS }, () => new THREE.PointLight(0xffffff, 0)); // bez blasku, tylko do stałej liczby świateł
scene.add(...spareLamps);

/**
 * Każda lampa spowalnia rysowanie, więc świeci najwyżej MAX_LAMPS najbliższych zapalonych.
 * Od pierwszej lampy świateł jest zawsze tyle samo, bo zmiana ich liczby wymusza kompilację materiałów, która trwa kilka sekund.
 */
function limitLamps() {
    spareLamps.forEach((light, i) => { light.visible = lampRefs.size > 0 && i >= lampRefs.size; });
    if (lampRefs.size <= MAX_LAMPS) return;
    const from = isWalkthroughFPP ? activeCamera.position : camOrbit.target;
    // Lampa na innym piętrze liczy się jako dalsza, niż wynika z odległości
    const rank = ref => {
        ref.light.getWorldPosition(lampPos);
        return Math.hypot(lampPos.x - from.x, 4 * (lampPos.y - from.y), lampPos.z - from.z) + (ref.on ? 0 : 1000);
    };
    [...lampRefs.values()].map(ref => [rank(ref), ref]).sort((a, b) => a[0] - b[0]).forEach(([, { light }], i) => { light.visible = i < MAX_LAMPS; });
}

/** Klawisze włącznika. Włącznik bez połączeń obsługuje wszystkie lampy piętra, a schodowy działa z każdego miejsca. */
function addSwitchKeys(solid, mep, floorIdx, count) {
    const { w, h } = mep.size;
    const frame = new THREE.Mesh(boxGeometry(w, h, 0.012), MAT.mepWhite);
    frame.position.z = 0.006;
    solid.add(frame);
    for (let key = 0; key < count; key++) {
        const keyW = (w - 0.022) / count, x = (key - (count - 1) / 2) * (keyW + 0.002);
        const rocker = new THREE.Mesh(boxGeometry(keyW, h - 0.022, 0.012), MAT.mepWhite);
        rocker.position.set(x, 0, 0.014);
        // Niewidoczne pole większe od klawisza, żeby dało się w niego trafić
        const hitBox = new THREE.Mesh(boxGeometry(0.32 / count, 0.32, 0.16), new THREE.MeshBasicMaterial({ visible: false }));
        hitBox.position.set((key - (count - 1) / 2) * 0.32 / count, 0, 0.05);
        const linked = () => {
            const links = switchLightMap.get(mep.id) || [];
            return links.length ? links.filter(l => l.key === key).map(l => l.ref) : [...lampRefs.values()].filter(r => r.floorIdx === floorIdx);
        };
        const isLit = () => lampRefs.size ? linked().some(l => l.on) : isRoomLightingOn;
        const tilt = () => { rocker.rotation.x = isLit() ? 0.12 : -0.12; };
        switchTilts.push(tilt);
        const which = count > 1 ? (key ? ' (prawy klawisz)' : ' (lewy klawisz)') : '';
        const interactable = {
            getPrompt: () => `[LPM / E] ${isLit() ? 'Zgaś' : 'Zapal'} światło${which}`,
            interact: () => {
                const on = !isLit(), lamps = linked();
                lamps.forEach(l => setLamp(l, on));
                isRoomLightingOn = lampRefs.size ? [...lampRefs.values()].some(l => l.on) : on;
                switchTilts.forEach(update => update());
                playSwitchClickSound();
                setTelemetry(lamps.length || !lampRefs.size ? `Włącznik${which}: ${on ? 'światło zapalone' : 'światło zgaszone'}. Lampy: ${lamps.length}.` : `Ten klawisz${which} nie ma połączonej lampy. Połączysz go narzędziem „Łącz Obwód”.`);
            }
        };
        for (const mesh of [hitBox, rocker]) {
            mesh.userData.interactable = interactable;
            walkthroughInteractables.push(mesh);
            solid.add(mesh);
        }
    }
}

// ---- Symbole na planie ----

const mepPlanMaterials = new Map();
function mepPlanMaterial(color, opacity = 1) {
    const key = `${color} ${opacity}`;
    if (!mepPlanMaterials.has(key)) {
        const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false });
        material.userData.shared = true;
        mepPlanMaterials.set(key, material);
    }
    return mepPlanMaterials.get(key);
}

/** Łamane [[x, z], ...] jako płaskie paski o stałej grubości. */
function strokeGeometry(lines, width) {
    const pos = [], index = [];
    for (const line of lines) for (let i = 0; i + 1 < line.length; i++) {
        const [[ax, az], [bx, bz]] = [line[i], line[i + 1]], l = Math.hypot(bx - ax, bz - az);
        if (l < 1e-6) continue;
        const ux = (bx - ax) / l * width / 2, uz = (bz - az) / l * width / 2, n = pos.length / 3;
        pos.push(ax - ux - uz, 0, az - uz + ux, ax - ux + uz, 0, az - uz - ux, bx + ux + uz, 0, bz + uz - ux, bx + ux - uz, 0, bz + uz + ux);
        index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setIndex(index);
    return geometry;
}

function createMepSymbol(mep, shift, isSelected) {
    const group = new THREE.Group(), lines = symbolLines(mep.category, mep.mount, mep.size), b = symbolBox(lines);
    const add = (geometry, material, order) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.renderOrder = order;
        group.add(mesh);
        return mesh;
    };
    const color = isSelected ? 0x1971c2 : colorOf(mep.category), margin = 0.025;
    const back = add(cachedGeometry(`mep tło ${b.u1 - b.u0} ${b.v1 - b.v0}`, () => new THREE.PlaneGeometry(b.u1 - b.u0 + 2 * margin, b.v1 - b.v0 + 2 * margin).rotateX(-Math.PI / 2)),
        mepPlanMaterial(isSelected ? 0xa5d8ff : 0xffffff, 0.88), 7);
    back.position.set((b.u0 + b.u1) / 2, 0, (b.v0 + b.v1) / 2 + shift);
    const key = `mep symbol ${mep.category} ${mep.mount} ${mep.size.w} ${mep.size.h} ${mep.size.d}`;
    add(cachedGeometry(key, () => strokeGeometry(lines, 0.02)), mepPlanMaterial(color), 8).position.z = shift;
    if (shift) add(strokeGeometry([[[0, 0], [0, shift + b.v0]]], 0.008), mepPlanMaterial(color), 8);
    group.position.set(mep.worldPos.x, MEP_PLAN_Y, mep.worldPos.z);
    group.rotation.y = mep.mount === 'WALL' ? Math.atan2(mep.normal.x, mep.normal.z) : Math.PI;
    group.userData.growing = !typeOf(mep.category).resizable;
    scaleMepSymbol(group);
    return group;
}

/** Przy oddaleniu symbol rośnie od ściany do pokoju, żeby dało się go rozpoznać. Elementy rysowane w skali zostają. */
function scaleMepSymbol(group) {
    if (group.userData.growing) group.scale.setScalar(Math.max(1, Math.min(1.8, camOrbit.orthoScale / 5.5)));
}

const heatingOf = (floorIdx, rect) => heatingField(rect, getRooms(floorIdx))
    || { room: null, outline: [[rect.x0, rect.z0], [rect.x1, rect.z0], [rect.x1, rect.z1], [rect.x0, rect.z1]], area: (rect.x1 - rect.x0) * (rect.z1 - rect.z0) };

function createHeatingMesh(outline, color, depthTest) {
    const group = new THREE.Group(), shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    const materials = depthTest
        ? [0.16, 0.75].map(opacity => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }))
        : [mepPlanMaterial(color, 0.12), mepPlanMaterial(color, 0.6)];
    const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), materials[0]);
    const pipes = new THREE.Mesh(strokeGeometry([...hatch(outline), [...outline, outline[0]]], 0.014), materials[1]);
    pipes.position.y = 0.002;
    fill.renderOrder = pipes.renderOrder = 5;
    group.add(fill, pipes);
    return group;
}

function addMepFixtures(floor, floorIdx, floorGroup) {
    const isActive = floorIdx === projectData.activeFloorIndex, isMoved = id => activeTool === 'MOVE_OBJECT' && movingObject?.id === id;
    for (const { kind, wall, mep } of floorPoints(floor)) {
        if (isMoved(mep.id)) continue;
        const fixture = createMepFixture(mep, floorIdx, isActive && selectedItem?.id === mep.id);
        fixture.userData = { kind, floorIdx, wall, mep };
        floorGroup.add(fixture);
        if (isActive) selectableObjects.push(fixture);
    }
    for (const field of isWalkthroughFPP ? [] : floor.floorHeating || []) {
        if (isMoved(field.id)) continue;
        const mesh = createHeatingMesh(heatingOf(floorIdx, field).outline, selectedItem?.id === field.id ? 0x1971c2 : colorOf('FLOOR_HEATING'), true);
        mesh.position.y = 0.012;
        mesh.userData = { kind: 'HEATING_FIELD', floorIdx, field };
        floorGroup.add(mesh);
        mepSolids.push(mesh);
        if (isActive) selectableObjects.push(mesh);
    }
    const lamps = floorPoints(floor).filter(p => typeOf(p.mep.category).isLamp);
    for (const link of floor.mepLinks || []) {
        const ref = lampRefs.get(link.lightId);
        if (!ref) continue;
        if (!switchLightMap.has(link.switchId)) switchLightMap.set(link.switchId, []);
        switchLightMap.get(link.switchId).push({ key: link.key || 0, ref });
        const from = floorPoints(floor).find(p => p.mep.id === link.switchId)?.mep.worldPos, to = lamps.find(p => p.mep.id === link.lightId)?.mep.worldPos;
        if (isWalkthroughFPP || !from || !to) continue;
        const top = Math.max(to.y, from.y) - 0.02;
        const wire = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([[from.x, from.y, from.z], [from.x, top, from.z], [to.x, top, to.z], [to.x, to.y, to.z]].map(p => new THREE.Vector3(...p))),
            new THREE.LineBasicMaterial({ color: 0xffd43b })
        );
        floorGroup.add(wire);
        mepWires.push(wire);
    }
}

/** Symbole aktywnego piętra nad rzutem; w 3D wyłączone warstwą, więc nie przeszkadzają we wskazywaniu. */
function addMepPlan() {
    if (isWalkthroughFPP) return;
    const floor = getActiveFloor(), floorIdx = projectData.activeFloorIndex, isMoved = id => activeTool === 'MOVE_OBJECT' && movingObject?.id === id;
    const add = (group, layer, userData) => {
        Object.assign(group.userData, { floorIdx, ...userData });
        buildingGroup.add(group);
        selectableObjects.push(group);
        mepPlanItems.push({ group, layer });
    };
    for (const field of floor.floorHeating || []) {
        if (isMoved(field.id)) continue;
        const group = createHeatingMesh(heatingOf(floorIdx, field).outline, selectedItem?.id === field.id ? 0x1971c2 : colorOf('FLOOR_HEATING'), false);
        group.position.y = MEP_PLAN_Y - 0.1;
        add(group, 'HEATING', { kind: 'HEATING_FIELD', field });
    }
    const points = floorPoints(floor).filter(p => !isMoved(p.mep.id));
    // Odsuwają się od siebie tylko symbole, które są naraz widoczne
    const visible = points.filter(p => mepLayersOn.has(typeOf(p.mep.category).layer));
    const shifts = symbolShifts(visible.map(({ mep }) => ({
        x: mep.worldPos.x, z: mep.worldPos.z, normal: mep.mount === 'WALL' ? mep.normal : null, box: symbolBox(symbolLines(mep.category, mep.mount, mep.size))
    })));
    visible.forEach(({ kind, wall, mep }, i) => add(createMepSymbol(mep, shifts[i], selectedItem?.id === mep.id), typeOf(mep.category).layer, { kind, wall, mep }));
}

// ---- Wstawianie i przesuwanie ----

const roomAt = (floorIdx, x, z) => getRooms(floorIdx).find(r => polygonContains(r.outline, x, z));
const numberIn = (input, min, max, fallback) => {
    const value = parseFloat(input.value);
    return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
};

/** Miejsce pod kursorem dla wybranego rodzaju: { point, wall, problem, warning, label, guides } albo null. */
function computeMepSnap(clientX, clientY) {
    const floor = getActiveFloor(), type = typeOf(activeMepCategory), mount = mountSelect.value;
    const size = defaultSize(activeMepCategory, mount);
    if (type.resizable) { size.w = numberIn(mepInputs.w, 0.1, 4, size.w); size.h = numberIn(mepInputs.h, 0.1, 3, size.h); }
    const point = { category: activeMepCategory, mount, ...(type.resizable && { size }) };
    const pt = getFloorIntersectionXZ(clientX, clientY);
    const snap = { point, size, wall: null, problem: '', warning: '', label: '', guides: [] };

    if (mount === 'GROUND') {
        const ground = getFloorIntersectionXZ(clientX, clientY, groundLevel(projectData));
        if (!ground) return null;
        const x = Math.round(ground.x / 0.05) * 0.05, z = Math.round(ground.z / 0.05) * 0.05, elev = gardenBase(x, z) - floor.elevationY;
        Object.assign(point, { elev, worldPos: { x, y: elev, z }, normal: { x: 0, y: 1, z: 0 } });
        if (houseOnGround().some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) snap.problem = 'to jest w obrysie domu, w środku wybierz podłogę';
        else if (projectData.activeFloorIndex !== Math.max(0, currentPlinth().index)) snap.problem = 'punkty na terenie wstawia się na kondygnacji, która stoi na terenie';
        const house = houseOnGround(), away = house.length ? Math.min(...house.map(r => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)))) : null;
        snap.label = away === null ? MOUNTS.GROUND : `teren, ${meters(away)} od domu`;
        return snap;
    }
    if (mount !== 'WALL') {
        if (!pt) return null;
        const x = Math.round(pt.x / 0.05) * 0.05, z = Math.round(pt.z / 0.05) * 0.05;
        const slope = undersideAt(currentRoofFaces, x, z);
        const elev = mount === 'FLOOR' ? 0 : Math.max(0.5, Math.min(floor.defaultHeight, slope ? slope.y - floor.elevationY : Infinity) - 0.02);
        Object.assign(point, { elev, worldPos: { x, y: elev, z }, normal: { x: 0, y: mount === 'FLOOR' ? 1 : -1, z: 0 } });
        snap.label = MOUNTS[mount];
        return snap;
    }

    let face = null;
    if (is2DOrthoMode) face = pt && nearestFace(floor.walls, pt);
    else {
        const hit = raycaster.intersectObjects(wallPickMeshes, false)[0];
        if (hit) face = facePosition(hit.object.userData.wall, hit.point);
    }
    if (!face) return null;
    const elev = numberIn(mepInputs.elev, 0, floor.defaultHeight, type.elev), { wall, normal, x, z } = face;
    Object.assign(point, { elev, dist: Math.min(face.along, dist2D(wall.start, wall.end) - face.along), worldPos: { x, y: elev, z }, normal: { x: normal.x, y: 0, z: normal.z } });
    snap.wall = wall;

    const top = elev + (type.fromBottom ? size.h : size.h / 2), slope = undersideAt(currentRoofFaces, x, z);
    if (openingUnder(wall, face.along, elev, size, type.fromBottom)) snap.problem = 'w tym miejscu jest okno albo drzwi';
    else if (slope && floor.elevationY + top > slope.y) snap.problem = 'ponad skosem dachu';
    const room = roomAt(projectData.activeFloorIndex, x + normal.x * 0.1, z + normal.z * 0.1);
    if (category230(activeMepCategory) && elev <= 0.85 && (floor.furnitures || []).some(f => f.hazard && dist2D({ x, z }, f.pos) < 0.42)) snap.warning = 'blisko zlewu albo zmywarki';
    const corner = cornerDistance({ x, z, normal, wall }, room?.outline);
    snap.label = `${Math.round(corner.distance * 100)} cm od narożnika, wysokość ${Math.round(elev * 100)} cm`;
    const sign = corner.side === 'prawego' ? 1 : -1, y = floor.elevationY + elev, at = new THREE.Vector3(x, y, z);
    snap.guides = [[at, new THREE.Vector3(x + normal.z * sign * corner.distance, y, z - normal.x * sign * corner.distance)], [at, new THREE.Vector3(x, floor.elevationY, z)]];
    return snap;
}

const category230 = category => ['SOCKET_230', 'SOCKET_230_DOUBLE', 'SOCKET_400'].includes(category);

function previewMep(clientX, clientY) {
    const snap = computeMepSnap(clientX, clientY), floor = getActiveFloor();
    if (movingObject) movingObject.snap = snap;
    if (!snap) return;
    if (snap.wall) lastHoveredWallInfo = { wall: snap.wall, normal: new THREE.Vector3(snap.point.normal.x, 0, snap.point.normal.z) };
    const { mount, worldPos, normal } = snap.point, { w, h } = snap.size, type = typeOf(activeMepCategory);
    const d = type.fullHeight ? floor.defaultHeight : snap.size.d;
    const holder = new THREE.Group();
    const box = new THREE.Mesh(boxGeometry(Math.max(w, 0.1), Math.max(h, 0.1), Math.max(d, 0.04)), snap.problem ? MAT.previewInvalid : MAT.previewValid);
    box.position.set(0, mount === 'WALL' && type.fromBottom ? h / 2 : 0, Math.max(d, 0.04) / 2);
    holder.add(box);
    holder.position.set(worldPos.x, floor.elevationY + worldPos.y, worldPos.z);
    if (mount === 'WALL') holder.rotation.y = Math.atan2(normal.x, normal.z);
    else holder.rotation.x = ['FLOOR', 'GROUND'].includes(mount) ? -Math.PI / 2 : Math.PI / 2;
    previewGroup.add(holder);
    if (is2DOrthoMode) {
        const symbol = createMepSymbol({ ...snap.point, size: snap.size }, 0, false);
        if (snap.problem) symbol.children.forEach(m => { m.material = mepPlanMaterial(0xff6b6b, m.renderOrder === 7 ? 0.5 : 1); });
        previewGroup.add(symbol);
    }
    [dimLineHoriz, dimLineVert].forEach((line, i) => {
        line.visible = !!snap.guides[i];
        if (snap.guides[i]) line.geometry.setFromPoints(snap.guides[i]);
    });
    showFloatingBadge(clientX, clientY, snap.problem ? `Nie można wstawić: ${snap.problem}` : snap.label + (snap.warning ? ` | Uwaga: ${snap.warning}` : ''));
    setTelemetry(`${type.name}: ${snap.problem || snap.label}${snap.warning ? `. Uwaga: ${snap.warning}` : ''} (LPM: ${movingObject ? 'postaw' : 'wstaw'}, Esc: zakończ)`, !!(snap.problem || snap.warning));
}

/** Zapisuje punkt w miejscu wskazanym przez snap i zachowuje identyfikator, żeby połączenia z lampami zostały. */
function storePoint(floor, snap, id) {
    const { mount, ...point } = snap.point;
    if (snap.wall) (floor.walls.find(w => w.id === snap.wall.id).mep ||= []).push({ id, ...point });
    else if (point.category === 'CEILING_LIGHT') (floor.ceilingLights ||= []).push({ id, category: point.category, worldPos: point.worldPos, normal: point.normal });
    else (floor.mepPoints ||= []).push({ id, mount, ...point });
}

function commitMep(clientX, clientY) {
    const snap = computeMepSnap(clientX, clientY);
    if (!snap) return;
    if (snap.problem) {
        setTelemetry(`Nie można wstawić: ${snap.problem}.`, true);
        return;
    }
    const { name, layer } = typeOf(activeMepCategory), id = movingObject?.id;
    executeWithUndo(`${id ? 'Przesuń' : 'Wstaw'}: ${name}`, () => {
        const floor = getActiveFloor();
        if (id) removePoint(floor, id);
        storePoint(floor, snap, id || nextId('mep'));
    });
    showMepLayer(layer);
    if (id) finishMovingMep();
    setTelemetry(`${id ? 'Przesunięto' : 'Wstawiono'}: ${name}, ${snap.label}.`);
}

function finishMovingMep() {
    movingObject = null;
    clearPreviews();
    rebuildEntireScene();
    selectTool('SELECT');
}

function startMovingMep(id) {
    const found = currentPoint(id);
    if (!found) return;
    const { mep } = found;
    movingObject = { type: selectedItem.type, id, snap: null };
    selectTool('MOVE_OBJECT');
    setMepType(mep.category, mep);
    rebuildEntireScene();
    setTelemetry(`Przesuwanie: ${typeOf(mep.category).name}. Wskaż nowe miejsce (LPM: postaw, Esc: anuluj).`);
}

// ---- Podłogówka ----

const rectFrom = (a, b) => ({ x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) });

/** Prostokąt pola: rysowany dwoma narożnikami albo przesuwany. */
function heatingRect(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return null;
    if (movingObject) {
        movingObject.basePt ||= { ...pt };
        const { rect, basePt } = movingObject, dx = pt.x - basePt.x, dz = pt.z - basePt.z;
        return { x0: rect.x0 + dx, z0: rect.z0 + dz, x1: rect.x1 + dx, z1: rect.z1 + dz };
    }
    return rectFrom(heatingStart || { x: pt.x - 0.06, z: pt.z - 0.06 }, heatingStart ? pt : { x: pt.x + 0.06, z: pt.z + 0.06 });
}

function previewHeating(clientX, clientY) {
    const rect = heatingRect(clientX, clientY), floor = getActiveFloor();
    if (!rect) return;
    const field = heatingField(rect, getRooms(projectData.activeFloorIndex));
    const marker = createSlabOpeningMarker(rect, field ? 0xc2255c : 0xff6b6b, field ? 0.08 : 0.25);
    marker.position.y = floor.elevationY + 0.02;
    previewGroup.add(marker);
    if (!field) return;
    const mesh = createHeatingMesh(field.outline, colorOf('FLOOR_HEATING'), !is2DOrthoMode);
    mesh.position.y = is2DOrthoMode ? MEP_PLAN_Y : floor.elevationY + 0.03;
    previewGroup.add(mesh);
    showFloatingBadge(clientX, clientY, `${field.room.name}: ${field.area.toFixed(2).replace('.', ',')} m²`);
}

function commitHeating(clientX, clientY) {
    if (!movingObject && !heatingStart) {
        heatingStart = getFloorIntersectionXZ(clientX, clientY);
        return;
    }
    const rect = heatingRect(clientX, clientY), field = rect && heatingField(rect, getRooms(projectData.activeFloorIndex));
    if (!field) {
        setTelemetry('Pole podłogówki musi zajmować część pokoju. Pokój wymaga zamkniętych ścian.', true);
        return;
    }
    const moved = movingObject?.id, mm = v => Math.round(v * 1000) / 1000;
    const stored = { x0: mm(rect.x0), z0: mm(rect.z0), x1: mm(rect.x1), z1: mm(rect.z1) };
    heatingStart = null;
    clearPreviews();
    executeWithUndo(moved ? 'Przesuń pole podłogówki' : 'Dodaj pole podłogówki', () => {
        const floor = getActiveFloor();
        if (moved) Object.assign(floor.floorHeating.find(f => f.id === moved), stored);
        else (floor.floorHeating ||= []).push({ id: nextId('fh'), ...stored });
    });
    showMepLayer('HEATING');
    if (moved) finishMovingMep();
    setTelemetry(`Ogrzewanie podłogowe: ${field.room.name}, ${field.area.toFixed(2).replace('.', ',')} m².`);
}

// ---- Łączenie włączników z lampami ----

function linkMep(clientX, clientY) {
    mouseNDC.set(clientX / window.innerWidth * 2 - 1, -clientY / window.innerHeight * 2 + 1);
    raycaster.setFromCamera(mouseNDC, activeCamera);
    for (const hit of raycaster.intersectObjects(selectableObjects, true)) {
        let owner = hit.object;
        while (owner && !owner.userData.kind) owner = owner.parent;
        const mep = owner?.userData.mep;
        if (!mep) continue;
        const { keys, isLamp, name } = typeOf(mep.category);
        if (keys) {
            // Ponowne kliknięcie podwójnego włącznika wybiera drugi klawisz
            const key = pendingSwitchId === mep.id ? (pendingSwitchKey + 1) % keys : 0;
            pendingSwitchId = mep.id;
            pendingSwitchKey = key;
            setTelemetry(`${name}${keys > 1 ? `, ${key ? 'prawy' : 'lewy'} klawisz (kliknij ponownie, aby zmienić)` : ''}. Teraz wskaż lampy; wskazanie połączonej lampy ją rozłącza.`);
            return;
        }
        if (isLamp && pendingSwitchId) {
            const switchId = pendingSwitchId, key = pendingSwitchKey, isSame = l => l.switchId === switchId && l.lightId === mep.id && (l.key || 0) === key;
            const isLinked = (getActiveFloor().mepLinks || []).some(isSame);
            executeWithUndo(isLinked ? 'Rozłącz włącznik i lampę' : 'Połącz włącznik z lampą', () => {
                const floor = getActiveFloor();
                floor.mepLinks = isLinked ? floor.mepLinks.filter(l => !isSame(l)) : [...(floor.mepLinks || []), { id: nextId('lnk'), switchId, lightId: mep.id, ...(key && { key }) }];
            });
            setTelemetry(isLinked ? 'Rozłączono włącznik i lampę.' : 'Połączono włącznik z lampą. Wskaż następną lampę albo inny włącznik.');
            return;
        }
        if (isLamp) {
            setTelemetry('Najpierw wskaż włącznik, potem lampę.', true);
            return;
        }
    }
}

// ---- Pasek opcji, menu rodzajów i warstwy ----

/** Ustawia rodzaj i pola paska opcji; `mep` to istniejący punkt, z którego biorą się wartości. */
function setMepType(category, mep = null, elev = null) {
    const type = typeOf(category), mount = mep?.mount || type.mounts[0], size = mep?.size || defaultSize(category, mount);
    activeMepCategory = category;
    mountSelect.replaceChildren(...type.mounts.map(m => new Option(MOUNTS[m], m)));
    mountSelect.value = mount;
    mepInputs.elev.value = (mep?.elev ?? elev ?? type.elev ?? 0).toFixed(2);
    if (size.w) { mepInputs.w.value = size.w.toFixed(2); mepInputs.h.value = size.h.toFixed(2); }
    syncMepOptions();
}

function syncMepOptions() {
    const type = typeOf(activeMepCategory), isField = !!type.isField || selectedItem?.type === 'HEATING_FIELD', isLinking = activeTool === 'LINK_MEP';
    const isEditing = isMepItem(selectedItem) && activeTool === 'SELECT', show = (id, isOn) => { document.getElementById(id).style.display = isOn ? '' : 'none'; };
    const isPoint = !isField && !isLinking;
    show('fld-mep-mount', isPoint && !isEditing && type.mounts.length > 1);
    show('fld-mep-elevation', isPoint && mountSelect.value === 'WALL');
    show('fld-mep-width', isPoint && !!type.resizable);
    show('fld-mep-height', isPoint && !!type.resizable);
    show('btn-mep-lamp', isEditing && !!type.isLamp && mountSelect.value !== 'GROUND');
    document.getElementById('lbl-mep-height').textContent = mountSelect.value === 'WALL' ? 'Wysokość elementu:' : 'Głębokość:';
    document.getElementById('lbl-mep-elevation').textContent = type.fromBottom ? 'Dół nad podłogą:' : 'Nad podłogą:';
    document.getElementById('opt-mep-type-label').textContent = isLinking ? 'Włącznik i lampa' : isField ? typeOf('FLOOR_HEATING').name : type.name;
    const hint = document.getElementById('lbl-mep-hint');
    if (isLinking) hint.textContent = 'Wskaż włącznik, potem lampy. Ponowne wskazanie lampy ją rozłącza';
    else if (isField) hint.textContent = isEditing || selectedItem ? 'Klawisz M: przesuń | Del: usuń' : 'Wskaż dwa przeciwległe narożniki. Pole samo kończy się na ścianach pokoju';
    else hint.textContent = isEditing ? 'Klawisz M: przesuń | Del: usuń' : `Wskaż miejsce: ${MOUNTS[mountSelect.value]} | Klawisz V: widok 2D ściany`;
}

/** Punkty na terenie należą do kondygnacji, która stoi na terenie. */
function toGroundStorey() {
    const index = Math.max(0, currentPlinth().index);
    if (mountSelect.value === 'GROUND' && projectData.activeFloorIndex !== index) switchFloor(index);
}

mountSelect.addEventListener('change', () => {
    toGroundStorey();
    const size = defaultSize(activeMepCategory, mountSelect.value);
    mepInputs.w.value = size.w.toFixed(2);
    mepInputs.h.value = size.h.toFixed(2);
    syncMepOptions();
    mountSelect.blur();
});
for (const [field, min, max] of [['elev', 0, 6], ['w', 0.1, 4], ['h', 0.1, 3]]) mepInputs[field].addEventListener('change', () => {
    const type = typeOf(activeMepCategory), value = numberIn(mepInputs[field], min, max, field === 'elev' ? type.elev : type.size[field]);
    mepInputs[field].value = value.toFixed(2);
    if (!isMepItem(selectedItem) || activeTool !== 'SELECT') return;
    const { id } = selectedItem, { mep, wall } = currentPoint(id), next = { elev: mep.elev, size: { ...mep.size } };
    if (field === 'elev') next.elev = value; else next.size[field] = value;
    const along = wall && facePosition(wall, mep.worldPos, mep.normal).along;
    if (wall && openingUnder(wall, along, next.elev, next.size, type.fromBottom)) {
        setMepType(mep.category, mep);
        setTelemetry('Nie można zmienić: w tym miejscu jest okno albo drzwi.', true);
        return;
    }
    executeWithUndo(field === 'elev' ? 'Zmień wysokość punktu' : 'Zmień wymiary punktu', () => {
        const stored = storedPoint(getActiveFloor(), id);
        if (field === 'elev') { stored.elev = value; stored.worldPos.y = value; } else stored.size = next.size;
    });
});

function chooseMepType(category, elev = null) {
    selectedItem = null;
    setMepType(category, null, elev);
    toGroundStorey();
    showMepLayer(typeOf(category).layer);
    selectTool(typeOf(category).isField ? 'DRAW_HEATING' : 'PLACE_MEP');
    rebuildEntireScene();
}

/** Symbol z planu jako mały rysunek do menu. Ściana jest u góry. */
function symbolSvg(category) {
    const mount = typeOf(category).mounts[0], lines = symbolLines(category, mount), b = symbolBox(lines), side = Math.max(b.u1 - b.u0, b.v1 - b.v0, 0.26) + 0.04;
    const flip = mount === 'WALL' ? 1 : -1, cv = (b.v0 + b.v1) / 2 * flip, cu = (b.u0 + b.u1) / 2;
    const paths = lines.map(l => `<polyline points="${l.map(([u, v]) => `${u.toFixed(3)},${(v * flip).toFixed(3)}`).join(' ')}"/>`).join('');
    const color = `#${colorOf(category).toString(16).padStart(6, '0')}`;
    return `<svg viewBox="${cu - side / 2} ${cv - side / 2} ${side} ${side}" width="26" height="26" fill="none" stroke="${color}" stroke-width="${side / 15}" stroke-linecap="round" aria-hidden="true">${paths}</svg>`;
}

const MEP_PRESETS = { SOCKET_230: [{ name: 'Gniazdo 230 V nad blatem', elev: 1.1 }] };

function buildMepRibbon() {
    const bar = document.getElementById('mep-type-menus'), toggles = document.getElementById('mep-layer-toggles');
    const columns = [0, 1, 2].map(() => Object.assign(document.createElement('div'), { className: 'ribbon-btn-column' }));
    Object.entries(MEP_LAYERS).forEach(([layer, { name, color, icon }], i) => {
        const button = document.createElement('button'), menu = document.createElement('div');
        button.className = 'ribbon-tool-btn lg mep-menu-btn';
        button.title = `Wstaw punkt: ${name}`;
        button.setAttribute('aria-haspopup', 'menu');
        button.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-${icon}"/></svg><span class="ribbon-label">${name} ▾</span>`;
        menu.className = 'dropdown-panel mep-menu';
        menu.setAttribute('role', 'menu');
        const entries = Object.entries(MEP_TYPES).filter(([, t]) => t.layer === layer).flatMap(([category, t]) => [{ category, name: t.name, elev: null }, ...(MEP_PRESETS[category] || []).map(p => ({ category, ...p }))]);
        for (const { category, name: label, elev } of entries) {
            const item = document.createElement('button'), type = typeOf(category);
            const height = type.mounts[0] === 'WALL' ? `${Math.round((elev ?? type.elev) * 100)} cm` : MOUNTS[type.mounts[0]];
            item.className = 'mep-menu-item';
            item.setAttribute('role', 'menuitem');
            item.innerHTML = `${symbolSvg(category)}<span>${label}</span><small>${height}</small>`;
            item.addEventListener('click', () => { closeAllDropdownMenus(); chooseMepType(category, elev); });
            menu.append(item);
        }
        menu.addEventListener('click', e => e.stopPropagation());
        button.addEventListener('click', e => {
            e.stopPropagation();
            const wasOpen = menu.classList.contains('show');
            closeAllDropdownMenus();
            if (wasOpen) return;
            const { left, bottom } = button.getBoundingClientRect();
            menu.style.left = `${Math.max(4, Math.min(left, window.innerWidth - 290))}px`;
            menu.style.top = `${bottom + 4}px`;
            menu.classList.add('show');
        });
        button.dataset.mepLayer = layer;
        bar.append(button);
        document.body.append(menu);

        const toggle = document.createElement('button');
        toggle.className = 'ribbon-tool-btn sm active';
        toggle.dataset.mepToggle = layer;
        toggle.title = `Pokaż / ukryj na planie: ${name}`;
        toggle.setAttribute('aria-pressed', 'true');
        toggle.innerHTML = `<span class="layer-dot" style="background:#${color.toString(16).padStart(6, '0')}"></span><span class="ribbon-label">${name}</span>`;
        toggle.addEventListener('click', () => setMepLayer(layer, !mepLayersOn.has(layer)));
        columns[Math.floor(i / 2)].append(toggle);
    });
    toggles.append(...columns);
}

function setMepLayer(layer, isOn) {
    if (isOn) mepLayersOn.add(layer); else mepLayersOn.delete(layer);
    const toggle = document.querySelector(`[data-mep-toggle="${layer}"]`);
    toggle.classList.toggle('active', isOn);
    toggle.setAttribute('aria-pressed', String(isOn));
    rebuildEntireScene();
}

/** Nowy punkt nie może trafić na ukrytą warstwę, bo na planie nie byłoby go widać. */
const showMepLayer = layer => { if (!mepLayersOn.has(layer)) setMepLayer(layer, true); };

buildMepRibbon();
setMepType('SOCKET_230');

function getMepReport() {
    const report = mepReport(projectData.floors.map((floor, i) => ({
        name: floor.name, rooms: getRooms(i), voids: floor.slabOpenings || [],
        points: floorPoints(floor).map(({ mep, wall }) => ({ ...mep, wall, x: mep.worldPos.x, z: mep.worldPos.z })),
        fields: (floor.floorHeating || []).map(f => heatingOf(i, f))
    })));
    return { ...report, ...outdoorCables() };
}

const CABLE_RESERVE = 1;      // m zapasu na podejście w ścianie i podłączenie
const COMPASS = ['północna', 'północno-wschodnia', 'wschodnia', 'południowo-wschodnia', 'południowa', 'południowo-zachodnia', 'zachodnia', 'północno-zachodnia'];

/**
 * Kable i rury od punktów na terenie do domu: najkrótsza droga do ściany kondygnacji stojącej na terenie.
 * Przepust w fundamencie przypada na instalację i stronę domu, przez którą wychodzą jej przewody.
 */
function outdoorCables() {
    const index = Math.max(0, currentPlinth().index), floor = projectData.floors[index];
    if (!floor?.walls.length) return { cables: [], passages: [] };
    const outline = storeyOutline(floor), inside = (x, z) => outline.rects.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
    const sideName = ([nx, nz]) => {
        const deg = (Math.atan2(nx, -nz) * 180 / Math.PI - sunNorth() + 720) % 360; // kąt od północy zgodnie z zegarem
        return `ściana ${COMPASS[Math.round(deg / 45) % 8]}`;
    };
    const cables = floorPoints(floor).filter(({ mep }) => mep.mount === 'GROUND').map(({ mep }) => {
        const p = [mep.worldPos.x, mep.worldPos.z];
        let best = null;
        for (const e of outline.edges) {
            const a = [e.x0, e.z0], b = [e.x1, e.z1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
            const t = Math.max(0, Math.min(l, (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1])), q = [a[0] + u[0] * t, a[1] + u[1] * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
            if (best && d >= best.d) continue;
            const n = [-u[1], u[0]], out = inside(q[0] + n[0] * 0.05, q[1] + n[1] * 0.05) ? [-n[0], -n[1]] : n;
            best = { d, q, out };
        }
        const { layer, name } = typeOf(mep.category);
        return { mep, name, layer, from: p, to: best.q, distance: best.d, length: best.d + CABLE_RESERVE, side: sideName(best.out) };
    });
    const groups = new Map();
    for (const c of cables) {
        const key = `${c.layer}|${c.side}`;
        groups.set(key, { layer: c.layer, side: c.side, count: (groups.get(key)?.count || 0) + 1 });
    }
    return { cables, passages: [...groups.values()].map(g => ({ ...g, name: MEP_LAYERS[g.layer].name })) };
}

// ---- Słońce: miejsce, data, kierunek północy i godziny słońca w pokojach ----
const SUN_STEP = 1 / 6;      // h, co ile sprawdzany jest cień
const MIN_SUNLIT_GLASS = 0.1; // m² szyby w słońcu, od których pokój liczy się jako nasłoneczniony

const sunPlace = () => projectData.place || DEFAULT_PLACE;
const sunNorth = () => projectData.north ?? 0;
const sunDate = () => projectData.sunDate || `${new Date().getFullYear()}-06-21`;

function syncSunUI() {
    syncHudNavigationUI(); // kompas zależy od kierunku północy
    const times = sunTimes(sunDate(), sunPlace());
    document.getElementById('lbl-sun-times').textContent = times ? `${formatHour(times.rise)} – ${formatHour(times.set)}` : 'bez wschodu i zachodu';
    document.querySelectorAll('.sun-date-input').forEach(input => { if (document.activeElement !== input) input.value = sunDate(); });
    document.querySelectorAll('[data-sun-day]').forEach(btn => btn.classList.toggle('active', sunDate().endsWith(btn.dataset.sunDay)));
}

/** Data jest ustawieniem widoku, jak godzina: zapisuje się w projekcie, ale nie liczy się jako zmiana. */
function setSunDate(date) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date))) return;
    projectData.sunDate = date;
    syncSunUI();
    applyTimeOfDay(projectData.timeOfDayHours);
    if (document.getElementById('cad-sun-dialog').classList.contains('show')) renderSunDialog();
}

document.querySelectorAll('.sun-date-input').forEach(input => input.addEventListener('change', () => setSunDate(input.value)));
document.querySelectorAll('[data-sun-day]').forEach(btn => btn.addEventListener('click', () => setSunDate(`${sunDate().slice(0, 4)}-${btn.dataset.sunDay}`)));

/** Szyby z próbkami i wszystko, co rzuca na nie cień, w gotowym domu ze wszystkimi piętrami i dachem. */
function collectSunModel() {
    const panes = [], blockers = [];
    withWholeHouse(() => {
        const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
        buildingGroup.traverse(mesh => {
            if (!mesh.isMesh) return;
            let owner = mesh;
            while (owner && !owner.userData.kind) owner = owner.parent;
            const kind = owner?.userData.kind;
            if (mesh.material === MAT.windowGlass && ['OPENING', 'ROOF', 'ROOF_WINDOW', 'DORMER'].includes(kind)) {
                const pane = glassPane(mesh, owner.userData);
                if (pane) panes.push(pane);
            } else if (mesh.castShadow && !mesh.userData.isRail && !mesh.userData.letsSunThrough && (!['OPENING', 'ROOF_WINDOW', 'FURNITURE', 'STAIR', 'MEP', 'CEILING_LIGHT'].includes(kind) || GARDEN[owner.userData.furn?.assetId]?.solid || PLANTS[owner.userData.furn?.assetId])) {
                const blocker = new THREE.Mesh(mesh.geometry, solid), plant = PLANTS[owner.userData.furn?.assetId] ? owner.userData.furn.assetId : null;
                blocker.matrixWorld.copy(mesh.matrixWorld);
                blocker.userData.leafless = !!plant && winterShade(plant) < 0.5; // liściaste zimą przepuszczają większość światła
                blockers.push(blocker);
            }
        });
    });
    return { panes, blockers };
}

/**
 * Wykonuje read(), gdy na scenie są wszystkie piętra i dach, po czym przywraca poprzedni widok.
 * isOutside: scena jak w widoku 3D z zewnątrz, bez zaznaczenia, z trawą i słońcem (elewacje i widoki na wydruku).
 */
function withWholeHouse(read, isPlain = false, isOutside = false) {
    const { showRoofMesh } = projectData, wereAllFloorsShown = showAllFloorsInCad, modes = [is2DOrthoMode, isWallElevation2DMode, isWalkthroughFPP], selected = selectedItem;
    projectData.showRoofMesh = true;
    showAllFloorsInCad = true;
    isPlainScene = isPlain;
    if (isOutside) {
        is2DOrthoMode = isWallElevation2DMode = isWalkthroughFPP = false;
        selectedItem = null;
    }
    try {
        rebuildEntireScene();
        if (isOutside) applyTimeOfDay(projectData.timeOfDayHours);
        buildingGroup.updateMatrixWorld(true);
        return read();
    } finally {
        projectData.showRoofMesh = showRoofMesh;
        showAllFloorsInCad = wereAllFloorsShown;
        isPlainScene = false;
        if (isOutside) {
            [is2DOrthoMode, isWallElevation2DMode, isWalkthroughFPP] = modes;
            selectedItem = selected;
        }
        rebuildEntireScene();
        if (isOutside) applyTimeOfDay(projectData.timeOfDayHours);
    }
}

/** Szyba jako próbki z polem powierzchni, z pokojem po jednej stronie; null, gdy nie oświetla żadnego pokoju. */
function glassPane(mesh, { kind, floorIdx, roof, roofItem }) {
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const at = i => new THREE.Vector3().fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    const triangles = [];
    for (let i = 0; i < (index ? index.count : pos.count); i += 3) {
        const [a, b, c] = [at(i), at(i + 1), at(i + 2)], normal = b.clone().sub(a).cross(c.clone().sub(a));
        const area = normal.length() / 2;
        if (area > 1e-6) triangles.push({ a, b, c, area, normal: normal.normalize() });
    }
    const { normal: out } = triangles.reduce((best, t) => t.area > best.area ? t : best);
    const samples = [];
    const split = (a, b, c, area, depth) => {
        if (!depth) { samples.push({ p: a.clone().add(b).add(c).divideScalar(3), area }); return; }
        const ab = a.clone().lerp(b, 0.5), bc = b.clone().lerp(c, 0.5), ca = c.clone().lerp(a, 0.5);
        for (const t of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) split(...t, area / 4, depth - 1);
    };
    triangles.filter(t => t.normal.dot(out) > 0.99).forEach(t => split(t.a, t.b, t.c, t.area, t.area > 0.4 ? 2 : 1));
    const middle = samples.reduce((s, q) => s.addScaledVector(q.p, 1 / samples.length), new THREE.Vector3());

    const isRoofGlass = kind !== 'OPENING' || Math.abs(out.y) > 0.1;
    const roomBehind = direction => sunlitRoom(middle.clone().addScaledVector(direction, -0.5), isRoofGlass ? projectData.floors.length - 1 : floorIdx, isRoofGlass);
    let room;
    if (Math.abs(out.y) > 0.1) {
        if (out.y < 0) out.negate();
        room = roomBehind(out);
    } else if (kind === 'DORMER') {
        const [eave, inner] = [0, 1].map(dist => pointOnRoof(roof, roofItem.side, roofItem.along, dist));
        if (out.x * (eave.x - inner.x) + out.z * (eave.z - inner.z) < 0) out.negate();
        room = roomBehind(out);
    } else {
        const front = roomBehind(out), back = roomBehind(out.clone().negate());
        if (!front === !back) return null; // szyba między pokojami albo bez pokoju
        if (back) out.negate();
        room = front || back;
    }
    return room && { out, samples, room };
}

/** Pokój w tym miejscu. Okno w ścianie należy do jej piętra albo przez pustkę do niższego, okno w dachu do tego, co jest pod nim. */
function sunlitRoom({ x, y, z }, fromFloor, isRoofGlass) {
    for (let i = fromFloor; i >= 0; i--) {
        const floor = projectData.floors[i];
        const isVoid = (floor.slabOpenings || []).some(h => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
        if (floor.elevationY > y || isVoid) continue;
        if (storeyOutline(floor).contains(x, z)) {
            const room = getRooms(i).find(r => !r.unlisted && polygonContains(r.outline, x, z));
            return room ? { floorIdx: i, room } : null;
        }
        if (!isRoofGlass) return null;
    }
    return null;
}

let sunHoursCache = null;

/** Dla każdego pokoju { floorIdx, room, hasWindow, spans } w wybranym dniu. */
function getSunHours() {
    const { floors, roofs } = projectData;
    const model = JSON.stringify([roofs, floors.map(({ blueprint, furnitures, dimensions, ...rest }) => rest), groundLevel(projectData), pavingAreas().filter(a => a.kind === 'COVER' || isFence(a) || isHighPaving(a)), gardenSolids(), gardenAge(), projectData.floors.map(f => (f.furnitures || []).filter(u => PLANTS[u.assetId]).map(u => [u.assetId, u.pos, u.customSize]))]);
    const key = JSON.stringify([sunDate(), sunPlace(), sunNorth()]);
    if (sunHoursCache?.model !== model) sunHoursCache = { model, ...collectSunModel(), results: new Map() };
    const { panes, results } = sunHoursCache, isLeafless = [11, 12, 1, 2, 3].includes(+sunDate().slice(5, 7));
    const blockers = isLeafless ? sunHoursCache.blockers.filter(b => !b.userData.leafless) : sunHoursCache.blockers;
    if (results.has(key)) return results.get(key);

    const ray = new THREE.Raycaster(), hits = [];
    ray.near = 0.02;
    ray.far = 80;
    let last = null; // to, co zasłaniało poprzednią próbkę, zwykle zasłania i następną
    const isShaded = (p, direction) => {
        ray.set(p, direction);
        const test = blocker => { hits.length = 0; ray.intersectObject(blocker, false, hits); return hits.length > 0; };
        if (last && test(last)) return true;
        last = blockers.find(b => b !== last && test(b)) || null;
        return !!last;
    };
    const isSunlit = (own, d) => {
        const direction = new THREE.Vector3(d.x, d.y, d.z);
        let area = 0;
        for (const { out, samples } of own) {
            if (out.dot(direction) < 0.02) continue;
            for (const s of samples) {
                if (!isShaded(s.p, direction)) area += s.area;
                if (area >= MIN_SUNLIT_GLASS) return true;
            }
        }
        return false;
    };
    const rooms = floors.flatMap((floor, floorIdx) => getRooms(floorIdx).filter(r => !r.unlisted).map(room => {
        const own = panes.filter(p => p.room.floorIdx === floorIdx && p.room.room.outline === room.outline);
        return { floorIdx, room, hasWindow: own.length > 0, spans: own.length ? litHours(sunDate(), sunPlace(), sunNorth(), d => isSunlit(own, d), SUN_STEP) : [] };
    }));
    results.set(key, rooms);
    return rooms;
}

const formatDuration = hours => {
    const minutes = Math.round(hours * 60);
    return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
};

function renderSunDialog() {
    const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
    const rooms = getSunHours(), times = sunTimes(sunDate(), sunPlace());
    const { name } = CITIES.find(c => c.lat === sunPlace().lat && c.lon === sunPlace().lon) || {};
    document.getElementById('lbl-sun-place').textContent = `${name || `${sunPlace().lat.toFixed(2)}° N, ${sunPlace().lon.toFixed(2)}° E`}. ${times ? `Wschód ${formatHour(times.rise)}, zachód ${formatHour(times.set)}.` : ''}`;
    document.getElementById('lbl-sun-no-north').style.display = projectData.north === undefined ? '' : 'none';
    const sections = projectData.floors.map((floor, floorIdx) => {
        const section = el('section'), own = rooms.filter(r => r.floorIdx === floorIdx);
        section.append(el('h3', floor.name));
        if (!own.length) section.append(el('p', 'Brak zamkniętych pomieszczeń.'));
        for (const { room, hasWindow, spans } of own) {
            const row = el('div', '', 'sun-row'), button = el('button', room.name, 'stats-room'), bar = el('div', '', 'sun-bar');
            button.title = 'Pokaż na planie';
            button.addEventListener('click', () => {
                document.getElementById('cad-sun-dialog').classList.remove('show');
                showRoomOnPlan(floorIdx, room);
            });
            for (const [from, to] of times ? spans : []) {
                const part = el('span'), day = times.set - times.rise;
                part.style.left = `${(from - times.rise) / day * 100}%`;
                part.style.width = `${(to - from) / day * 100}%`;
                bar.append(part);
            }
            const total = spans.reduce((s, [from, to]) => s + to - from, 0);
            const hours = spans.map(([from, to]) => `${formatHour(from)}–${formatHour(to)}`).join(', ');
            row.append(button, bar, el('span', hours || (hasWindow ? 'bez słońca' : 'bez okien'), 'sun-hours'), el('span', total ? formatDuration(total) : '–', 'sun-total'));
            section.append(row);
        }
        return section;
    });
    document.getElementById('list-sun').replaceChildren(...sections.reverse());
}

document.getElementById('btn-sun-rooms').addEventListener('click', () => {
    closeAllDropdownMenus();
    renderSunDialog();
    syncSunUI();
    document.getElementById('cad-sun-dialog').classList.add('show');
});
['btn-close-sun-dialog', 'btn-done-sun-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => document.getElementById('cad-sun-dialog').classList.remove('show')));

const placeInputs = { lat: document.getElementById('inp-place-lat'), lon: document.getElementById('inp-place-lon'), north: document.getElementById('inp-place-north'), slider: document.getElementById('rng-place-north') };
const citySelect = document.getElementById('sel-place-city');
citySelect.append(new Option('Własne współrzędne', ''), ...CITIES.map(c => new Option(c.name, c.name)));

function syncPlaceDialog() {
    const lat = parseFloat(placeInputs.lat.value), lon = parseFloat(placeInputs.lon.value);
    citySelect.value = CITIES.find(c => c.lat === lat && c.lon === lon)?.name || '';
    document.getElementById('place-north-arrow').setAttribute('transform', `rotate(${parseFloat(placeInputs.north.value) || 0} 60 60)`);
}

function openPlaceDialog() {
    closeAllDropdownMenus();
    placeInputs.lat.value = sunPlace().lat;
    placeInputs.lon.value = sunPlace().lon;
    placeInputs.north.value = placeInputs.slider.value = sunNorth();
    document.getElementById('lbl-place-error').style.display = 'none';
    syncPlaceDialog();
    document.getElementById('cad-place-dialog').classList.add('show');
}

citySelect.addEventListener('change', () => {
    const city = CITIES.find(c => c.name === citySelect.value);
    if (!city) return;
    placeInputs.lat.value = city.lat;
    placeInputs.lon.value = city.lon;
});
['lat', 'lon'].forEach(k => placeInputs[k].addEventListener('input', syncPlaceDialog));
placeInputs.slider.addEventListener('input', () => { placeInputs.north.value = placeInputs.slider.value; syncPlaceDialog(); });
placeInputs.north.addEventListener('input', () => { placeInputs.slider.value = placeInputs.north.value; syncPlaceDialog(); });
['btn-place', 'btn-sun-place'].forEach(id => document.getElementById(id).addEventListener('click', openPlaceDialog));
['btn-close-place-dialog', 'btn-cancel-place-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => document.getElementById('cad-place-dialog').classList.remove('show')));
document.getElementById('btn-save-place-dialog').addEventListener('click', () => {
    const [lat, lon, north] = ['lat', 'lon', 'north'].map(k => parseFloat(placeInputs[k].value));
    const isValid = lat >= 49 && lat <= 55 && lon >= 14 && lon <= 24.5 && Math.abs(north) <= 180;
    document.getElementById('lbl-place-error').style.display = isValid ? 'none' : '';
    if (!isValid) return;
    document.getElementById('cad-place-dialog').classList.remove('show');
    executeWithUndo('Ustaw miejsce i północ', () => Object.assign(projectData, { place: { lat, lon }, north }));
    updateCameraTransform();
    if (document.getElementById('cad-sun-dialog').classList.contains('show')) renderSunDialog();
    setTelemetry(`Słońce liczone dla ${lat.toFixed(2)}°, ${lon.toFixed(2)}°, północ ${north}° od góry rzutu.`);
});

// ---- Przekrój pionowy ----
// Widok przekroju to widok 2D z boku: kamera stoi na linii cięcia, więc wszystko przed nią znika,
// a przecięte bryły dostają wypełnienie policzone z tej samej geometrii, którą rysuje scena.
const CUT_COLORS = {
    WALL: 0x4a4f57, SLAB: 0x646b74, BALCONY: 0x646b74, COLUMN: 0x343a40, STAIR: 0x8a7560, ROOF: 0x7b4a3c, DORMER: 0x4a4f57,
    PLINTH: 0x646b74, FOUNDATION: 0x8d9299, TERRACE: 0x8a8f96, CHIMNEY: 0x7b4a3c, GABLE_FRAME: 0x4a4f57, CANOPY: 0x646b74, OPENING: 0x26292e, ROOF_WINDOW: 0x26292e, GLASS: 0x74c0fc, FURNITURE: 0xd8cfc2
};
const STRUCTURE = ['WALL', 'SLAB', 'BALCONY', 'COLUMN', 'ROOF', 'DORMER', 'ROOF_WINDOW']; // wyznaczają wysokość w świetle
const CUT_DEPTH = 0.002; // m za płaszczyzną cięcia, żeby kamera nie obcięła wypełnienia

const allSections = () => projectData.sections || [];
const viewedSection = () => allSections().find(s => s.id === viewedSectionId) || null;
const isSectionView = () => isWallElevation2DMode && !isWalkthroughFPP && !!viewedSection();
const currentSection = () => selectedItem?.type === 'SECTION' ? allSections().find(s => s.id === selectedItem.id) : isSectionView() ? viewedSection() : null;

/** Narożniki domu na planie, z których bierze się zasięg linii cięcia. */
const housePoints = () => [
    ...projectData.floors.flatMap(f => [...f.walls.flatMap(w => [w.start, w.end]), ...allBalconies(f).flatMap(b => [{ x: b.x0, z: b.z0 }, { x: b.x1, z: b.z1 }])]),
    ...(projectData.roofs || []).flatMap(r => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([x, z]) => ({ x, z }))),
    ...(isOutdoorOn() ? [...getPavingLayout().filter(l => l.parts).flatMap(l => l.pieces), ...coverAreas().map(a => rectLine(coverRect(a)))].flat().map(([x, z]) => ({ x, z })) : [])
];

/** Ustawia obiekt w układzie przekroju: X w prawo, Y w górę, Z do patrzącego. */
function placeOnSection(object, frame, depth = CUT_DEPTH) {
    const { x, z } = fromSection(frame, { u: 0, depth });
    object.position.set(x, 0, z);
    object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
        new THREE.Vector3(frame.right.x, 0, frame.right.z), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-frame.look.x, 0, -frame.look.z)
    ));
    return object;
}

/** Przecięte bryły: [{ owner, kind, floorIdx, color, outline, fills }]. */
function cutHouse(frame) {
    const toPlane = placeOnSection(new THREE.Object3D(), frame, 0);
    toPlane.updateMatrix();
    const inverse = toPlane.matrix.clone().invert(), matrix = new THREE.Matrix4(), box = new THREE.Box3(), v = new THREE.Vector3(), cuts = [];
    buildingGroup.updateMatrixWorld(true);
    const visit = (object, owner) => {
        if (object === roofPlanGroup || object.userData.isPlanMark) return; // znaczniki na rzut wiszą nad domem
        if (object.userData.kind) owner = object;
        const kind = owner?.userData.kind;
        if (object.isMesh && CUT_COLORS[kind] && object.material.visible !== false && object.geometry.attributes.position) {
            const { geometry } = object, { position } = geometry.attributes;
            matrix.multiplyMatrices(inverse, object.matrixWorld);
            if (!geometry.boundingBox) geometry.computeBoundingBox();
            box.copy(geometry.boundingBox).applyMatrix4(matrix);
            if (box.min.z < 0 && box.max.z > 0) {
                const points = new Float64Array(position.count * 3);
                for (let i = 0; i < position.count; i++) {
                    v.fromBufferAttribute(position, i).applyMatrix4(matrix);
                    points.set([v.x, v.y, -v.z], i * 3);
                }
                const outline = outlineOf(cutTriangles(points, geometry.index?.array));
                const color = CUT_COLORS[object.material === MAT.windowGlass ? 'GLASS' : kind === 'DORMER' && object.userData.isRoof ? 'ROOF' : kind];
                if (outline.length) cuts.push({ owner, kind, floorIdx: owner.userData.floorIdx, color, outline, fills: fillOutline(outline) });
            }
        }
        object.children.forEach(child => visit(child, owner));
    };
    visit(buildingGroup, null);
    return cuts;
}

const SECTION_PX = 0.0045; // m na piksel podpisu

/** Napis w układzie przekroju; align: -1 zaczyna się w punkcie, 0 jest na nim wyśrodkowany. */
function sectionText(text, { u, y, align = 0, maxScale = 1.2 }) {
    const label = roomLabelMaterial([text, ''], false), width = label.width * SECTION_PX, height = label.height * SECTION_PX;
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height).translate(-align * width / 2, -height / 4, 0), // drugi wiersz jest pusty
        new THREE.MeshBasicMaterial({ map: label.material.map, transparent: true, depthTest: false, depthWrite: false })
    );
    mesh.position.set(u, y, 0);
    mesh.userData.maxScale = maxScale;
    mesh.renderOrder = 8;
    scaleDimensionCaption(mesh);
    return mesh;
}

/** Odcinki [[{ u, y }, { u, y }], ...] w układzie przekroju. */
function sectionLines(segments, color, { dashed = false, isOnTop = true } = {}) {
    const geometry = new THREE.BufferGeometry().setFromPoints(segments.flat().map(p => new THREE.Vector3(p.u, p.y, 0)));
    const options = { color, depthTest: !isOnTop, transparent: isOnTop };
    const lines = new THREE.LineSegments(geometry, dashed ? new THREE.LineDashedMaterial({ ...options, dashSize: 0.14, gapSize: 0.08 }) : new THREE.LineBasicMaterial(options));
    if (dashed) lines.computeLineDistances();
    lines.renderOrder = isOnTop ? 7 : 0;
    return lines;
}

/** Wypełnienia, wysokości pomieszczeń i poziomy oglądanego przekroju. */
function buildSection() {
    sectionGroup = null;
    sectionOutline = [];
    if (!isSectionView()) return;
    const section = viewedSection(), frame = sectionFrame(section), cuts = cutHouse(frame);
    sectionGroup = placeOnSection(new THREE.Group(), frame);

    // Jedno wypełnienie na obiekt i kolor, żeby przeciętą ścianę dało się zaznaczyć
    const byOwner = new Map();
    for (const cut of cuts) {
        if (!byOwner.has(cut.owner)) byOwner.set(cut.owner, new Map());
        const byColor = byOwner.get(cut.owner);
        if (!byColor.has(cut.color)) byColor.set(cut.color, []);
        byColor.get(cut.color).push(cut);
    }
    for (const [owner, byColor] of byOwner) {
        const group = new THREE.Group(), info = owner.userData;
        const item = info.kind === 'WALL' ? info.wall : info.opening || info.roofItem || info.roof || info.stair || info.balcony || info.column || info.furn;
        const isSelected = !!item && selectedItem?.id === item.id;
        for (const [color, parts] of byColor) {
            const pos = parts.flatMap(p => p.fills).flatMap(f => [f.u0, f.b0, 0, f.u1, f.b1, 0, f.u1, f.t1, 0, f.u0, f.b0, 0, f.u1, f.t1, 0, f.u0, f.t0, 0]);
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            group.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: isSelected ? 0x4dabf7 : color, side: THREE.DoubleSide, toneMapped: false })));
        }
        const outlines = [...byColor.values()].flat().flatMap(p => p.outline);
        const edges = sectionLines(outlines, 0x16191e, { isOnTop: false });
        edges.position.z = CUT_DEPTH / 2;
        group.add(edges);
        sectionOutline.push(...outlines);
        group.userData = { ...info, isCut: true };
        sectionGroup.add(group);
        // Stropu nie da się zaznaczyć, a ściany i meble tylko na aktywnym piętrze
        if (info.kind !== 'SLAB' && (info.floorIdx === undefined || info.floorIdx === projectData.activeFloorIndex)) selectableObjects.push(group);
    }

    addSectionNotes(section, frame, cuts, {
        gap: 0.32,
        text: (text, { width, ...place }) => {
            const fit = width ? Math.min(1.2, width / (roomLabelMaterial([text, ''], false).width * SECTION_PX)) : 1;
            if (fit > 0.5) sectionGroup.add(sectionText(text, width ? { ...place, maxScale: fit } : place));
        },
        lines: (segments, color, options) => sectionGroup.add(sectionLines(segments, color, options)),
        dimension: (a, b) => sectionGroup.add(createDimension({ a, b, offset: 0 }, false, true))
    });
    buildingGroup.add(sectionGroup);
}

/** Nazwy i wysokości pomieszczeń oraz poziomy. out rysuje je w widoku albo na wydruku: { gap, text, lines, dimension }. */
function addSectionNotes(section, frame, cuts, out) {
    const structure = cuts.filter(c => STRUCTURE.includes(c.kind)).flatMap(c => c.fills);
    projectData.floors.forEach((floor, floorIdx) => {
        const slab = cuts.filter(c => c.kind === 'SLAB' && c.floorIdx === floorIdx).flatMap(c => c.fills), y = floor.elevationY;
        for (const room of getRooms(floorIdx)) {
            for (const span of outlineSpans(frame, room.outline)) addRoomHeights(room, roomHeights(structure, span, y, slab), y, structure, out);
        }
    });
    if (hasTerrain(projectData)) addGroundLine(section, frame, out);
    addSectionLevels(section, out, u => { const p = fromSection(frame, { u, y: 0 }); return terrainAt(p.x, p.z); });
}

function addRoomHeights(room, groups, floorY, structure, out) {
    const wide = groups.filter(g => g.u1 - g.u0 >= 0.4);
    if (!wide.length) return;
    if (!room.unlisted) {
        const from = Math.min(...wide.map(g => g.u0)), to = Math.max(...wide.map(g => g.u1));
        out.text(room.name, { u: (from + to) / 2, y: floorY + out.gap * 0.94, width: (to - from) * 0.94 });
    }
    const measured = [];
    const measure = u => {
        const height = clearAbove(structure, u, floorY);
        // Dwa prawie równe wymiary obok siebie tylko by się zasłaniały
        if (height < 0.3 || !Number.isFinite(height) || measured.some(m => Math.abs(m.u - u) < 0.8 && Math.abs(m.height - height) < 0.1)) return;
        measured.push({ u, height });
        out.dimension({ u, y: floorY }, { u, y: floorY + height });
    };
    for (const { u0, u1, low, high, isSloped } of wide) {
        const inset = Math.min(0.35, (u1 - u0) / 3);
        if (!isSloped) {
            measure(u0 + inset);
            continue;
        }
        measure(Math.max(u0 + 0.12, Math.min(u1 - 0.12, high.u)));
        // Najniższe miejsce jest przy samej ścianie
        if (high.h - low.h > 0.3 && Math.abs(high.u - low.u) > 1) measure(Math.max(u0 + 0.12, Math.min(u1 - 0.12, low.u)));
    }
    if (!groups.some(g => g.isSloped && g.low.h < HEADROOM)) return;
    // Na krawędzi okna dachowego wysokość skacze, ale powierzchnia od 1,90 m jest dalej jedna
    const spans = [];
    for (const [a, b] of groups.flatMap(g => g.usable)) {
        if (spans.length && a - spans.at(-1)[1] < 0.01) spans.at(-1)[1] = b; else spans.push([a, b]);
    }
    const y = floorY + HEADROOM;
    for (const [a, b] of spans) {
        out.lines([[{ u: a, y }, { u: b, y }]], 0x1971c2, { dashed: true });
        out.lines([[{ u: a, y: floorY }, { u: a, y }], [{ u: b, y: floorY }, { u: b, y }]], 0x74c0fc, { dashed: true });
        if (b - a > 1.4) out.text(`od 1,90 m: ${formatLength(b - a)}`, { u: (a + b) / 2, y: floorY + out.gap * 1.94, maxScale: 1 });
    }
}

const levelsOf = section => sectionLevels(section, projectData.floors, projectData.roofs || [], hasTerrain(projectData) ? groundLevel(projectData) : null);

/** Linia terenu z kreskami gruntu, przerwana tam, gdzie stoi dom. */
function addGroundLine(section, frame, out) {
    const y = groundLevel(projectData), { index } = currentPlinth();
    const house = projectData.floors.slice(0, index + 1).flatMap(f => storeyOutline(f).rects).map(rectLine)
        .concat(isOutdoorOn() ? getPavingLayout().filter(l => l.parts).flatMap(l => l.pieces) : []).flatMap(r => outlineSpans(frame, r));
    const spans = openSpans(...sectionSpan(section, housePoints(), 0.45), house);
    if (terrain()) { // linia terenu idzie po spadku, próbkowana co 25 cm
        const at = u => { const p = fromSection(frame, { u, y: 0 }); return terrainAt(p.x, p.z); };
        out.lines(spans.flatMap(([a, b]) => { const n = Math.max(1, Math.ceil((b - a) / 0.25)), us = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); return us.slice(1).map((u, i) => [{ u: us[i], y: at(us[i]) }, { u, y: at(u) }]); }), 0x2b2f36);
        out.lines(groundHatch(spans, 0).map(([p, q]) => { const h = at(q.u); return [{ u: p.u, y: p.y + h }, { u: q.u, y: h }]; }), 0x868e96);
        return;
    }
    out.lines(spans.map(([a, b]) => [{ u: a, y }, { u: b, y }]), 0x2b2f36);
    out.lines(groundHatch(spans, y), 0x868e96);
}

function addSectionLevels(section, out, groundAt) {
    const [from, to] = sectionSpan(section, housePoints(), 0.45), slope = terrain() ? [from + 0.45, to - 0.45].map(groundAt) : null;
    // Na spadku poziom terenu podaje się przy obu ścianach skrajnych, a nie w najniższym punkcie domu
    const levels = slope ? sectionLevels(section, projectData.floors, projectData.roofs || [], slope[1]) : levelsOf(section);
    if (slope) out.text(`${formatLevel(slope[0])}  Teren`, { u: from, y: slope[0] - 0.3, align: -1, maxScale: 1.05 });
    const places = spreadLabels(levels.map(l => l.y), out.gap + 0.02);
    levels.forEach(({ y, name }, i) => {
        out.lines([[{ u: to, y }, { u: to + 0.5, y }], [{ u: to + 0.5, y }, { u: to + 0.75, y: places[i] }]], 0x343a40);
        out.text(`${formatLevel(y)}  ${name}`, { u: to + 0.75, y: places[i], align: -1, maxScale: 1.05 });
    });
}

/** Linia cięcia na planie: gruba na końcach, ze strzałkami w stronę, w którą się patrzy. */
function createSectionMark(section, isActive) {
    const group = new THREE.Group(), frame = sectionFrame(section), [from, to] = sectionSpan(section, housePoints(), 0.7);
    const at = (u, depth = 0) => { const { x, z } = fromSection(frame, { u, depth }); return [x, z]; };
    const material = mepPlanMaterial(isActive ? 0x1971c2 : 0xc92a2a), dashes = [];
    for (let u = from + 0.6; u < to - 0.6; u += 0.75) {
        dashes.push([at(u), at(Math.min(u + 0.5, to - 0.6))]);
        if (u + 0.65 < to - 0.6) dashes.push([at(u + 0.6), at(u + 0.65)]);
    }
    const add = (geometry, mat, order = 9) => {
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.renderOrder = order;
        group.add(mesh);
        return mesh;
    };
    add(strokeGeometry(dashes, 0.025), material);
    for (const [end, inner] of [[from, from + 0.6], [to, to - 0.6]]) {
        add(strokeGeometry([[at(end), at(inner)], [at(end), at(end, 0.35)]], 0.06), material);
        const tip = new THREE.Shape([at(end - 0.15, 0.3), at(end + 0.15, 0.3), at(end, 0.65)].map(([x, z]) => new THREE.Vector2(x, -z)));
        add(new THREE.ShapeGeometry(tip).rotateX(-Math.PI / 2), material);
        const label = roomLabelMaterial([section.name, ''], false), height = label.height * 0.008, [x, z] = at(end, -0.35);
        const caption = add(new THREE.PlaneGeometry(label.width * 0.008, height).translate(0, -height / 4, 0).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ map: label.material.map, transparent: true, depthTest: false, depthWrite: false }), 10);
        caption.position.set(x, 0, z);
    }
    add(strokeGeometry([[at(from), at(to)]], 0.16), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    group.position.y = 19.93;
    return group;
}

function addSectionMarks() {
    sectionMarks = null;
    if (isWalkthroughFPP || isSectionView()) return;
    sectionMarks = new THREE.Group();
    buildingGroup.add(sectionMarks);
    for (const section of allSections()) {
        if (movingObject?.id === section.id) continue;
        const group = createSectionMark(section, selectedItem?.id === section.id);
        group.userData = { kind: 'SECTION', section };
        sectionMarks.add(group);
        selectableObjects.push(group);
    }
}

/** Przekrój jest rysunkiem, więc ma jasne tło i równe światło zamiast słońca i lamp. */
function lightSection() {
    const { look, right } = sectionFrame(viewedSection());
    scene.background.setHex(0xf1f3f5);
    sunLight.intensity = 0;
    hemiLight.intensity = 1.5;
    interiorLight.intensity = 0.9;
    interiorSideLight.intensity = 1.1;
    interiorSideLight.position.set(-look.x * 6 - right.x * 3, 5, -look.z * 6 - right.z * 3);
    lampRefs.forEach(ref => { ref.light.intensity = 0; });
}

/** Kamera na linii cięcia, na wprost miejsca, na które patrzy użytkownik. */
function placeSectionCamera() {
    const frame = sectionFrame(viewedSection()), { u, y } = toSection(frame, camOrbit.target), p = fromSection(frame, { u, y });
    camOrbit.target.set(p.x, y, p.z);
    orthoCamera.near = 0;
    orthoCamera.position.copy(camOrbit.target);
    orthoCamera.lookAt(p.x + frame.look.x, y, p.z + frame.look.z);
}

function enterSection(id) {
    viewedSectionId = id;
    elevationWall = null;
    selectedItem = null;
    isWallElevation2DMode = true;
    is2DOrthoMode = false;
    selectTool('SELECT');
    updateCameraTransform();
    resetCameraCenterFit();
    updateActiveToolSummary();
    const { name } = viewedSection();
    setTelemetry(`Przekrój ${name}–${name}. Położenie linii zmienisz suwakiem; miarka i linie wymiarowe działają też tutaj.`);
}

/** Odświeża sam przekrój, bez przebudowy całego domu, np. przy przeciąganiu suwaka. */
function refreshSection() {
    const old = [sectionGroup, dimensionGroup].filter(Boolean);
    selectableObjects = selectableObjects.filter(o => !old.includes(o.parent));
    old.forEach(o => o.removeFromParent());
    retiredObjects.push(...old);
    measureGeometryCache = null;
    buildSection();
    addDimensions();
    updateCameraTransform();
    wakeRenderer();
}

/** Punkt płaszczyzny cięcia pod kursorem. */
function sectionPointAt(clientX, clientY) {
    raycaster.setFromCamera(mouseNDC.set(clientX / window.innerWidth * 2 - 1, 1 - clientY / window.innerHeight * 2), activeCamera);
    const frame = sectionFrame(viewedSection()), { u, y } = toSection(frame, raycaster.ray.origin);
    return fromSection(frame, { u, y });
}

/** Najmniejsza i największa głębokość domu względem linii. */
function sectionDepths(section) {
    const frame = sectionFrame(section), depths = housePoints().map(p => toSection(frame, p).depth);
    return depths.length ? [Math.min(...depths), Math.max(...depths)] : [-5, 5];
}

function previewSectionLine(clientX, clientY, shiftHeld) {
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    if (movingObject) {
        movingObject.section = moveSection(movingObject.section, toSection(sectionFrame(movingObject.section), pt).depth);
        previewGroup.add(createSectionMark(movingObject.section, true));
        return;
    }
    if (!sectionStart) {
        showFloatingBadge(clientX, clientY, 'Wskaż początek linii cięcia');
        return;
    }
    const b = straightEnd(sectionStart, pt, shiftHeld);
    if (dist2D(sectionStart, b) < 0.5) return;
    previewGroup.add(createSectionMark({ name: nextSectionName(allSections()), a: sectionStart, b }, true));
}

function commitSectionLine(clientX, clientY, shiftHeld) {
    if (!ensurePlanView()) return; // to samo miejsce ekranu jest teraz innym punktem domu
    const pt = getFloorIntersectionXZ(clientX, clientY);
    if (!pt) return;
    if (!sectionStart) {
        sectionStart = { x: pt.x, z: pt.z };
        setTelemetry('Wskaż koniec linii. Strzałki pokazują, w którą stronę będzie się patrzeć (Shift: dowolny kąt).');
        return;
    }
    const b = straightEnd(sectionStart, pt, shiftHeld);
    if (dist2D(sectionStart, b) < 0.5) return;
    const section = { id: nextId('sec'), name: nextSectionName(allSections()), a: roundXZ(sectionStart), b: roundXZ(b) };
    sectionStart = null;
    clearPreviews();
    executeWithUndo(`Dodaj przekrój ${section.name}`, () => { (projectData.sections ||= []).push(section); });
    enterSection(section.id);
}

const sectionInputs = { name: document.getElementById('inp-section-name'), slider: document.getElementById('rng-section-depth'), depth: document.getElementById('inp-section-depth') };
let slidSection = null; // przekrój sprzed przeciągania suwaka, potrzebny do cofania

function syncSectionUI() {
    const section = currentSection(), isShown = isSectionView(), picker = document.getElementById('sel-section');
    document.querySelectorAll('[data-section-field]').forEach(e => { e.style.display = section ? '' : 'none'; });
    document.getElementById('lbl-section-hint').textContent = !section ? 'Wskaż dwa punkty na planie. Strzałki pokazują kierunek patrzenia | Shift: dowolny kąt | Esc: zakończ'
        : isShown ? '' : 'M: przesuń | Del: usuń';
    picker.style.display = allSections().length > 1 && section ? '' : 'none';
    picker.replaceChildren(...allSections().map(s => new Option(`Przekrój ${s.name}`, s.id)));
    if (!section) return;
    picker.value = section.id;
    sectionInputs.name.value = section.name;
    document.getElementById('btn-section-view').textContent = isShown ? 'Wróć na plan' : 'Pokaż przekrój';
    if (slidSection) return;
    const [min, max] = sectionDepths(section);
    Object.assign(sectionInputs.slider, { min: 0, max: (max - min).toFixed(2) });
    sectionInputs.slider.value = sectionInputs.depth.value = (-min).toFixed(2);
}

/** Ustawia linię w podanej odległości od bliższej krawędzi domu. */
function setSectionDepth(value) {
    const section = currentSection();
    if (!section || !Number.isFinite(value)) return;
    slidSection ||= structuredClone(section);
    Object.assign(section, moveSection(slidSection, value + sectionDepths(slidSection)[0]));
    sectionInputs.depth.value = value.toFixed(2);
    if (isSectionView()) refreshSection();
}

function commitSectionDepth(value) {
    setSectionDepth(value);
    const before = slidSection, section = currentSection();
    slidSection = null;
    if (!before || !section) {
        syncSectionUI();
        return;
    }
    const { a, b } = section;
    Object.assign(section, before);
    executeWithUndo(`Przesuń przekrój ${section.name}`, () => { Object.assign(allSections().find(s => s.id === before.id), { a, b }); });
}

sectionInputs.slider.addEventListener('input', e => setSectionDepth(parseFloat(e.target.value)));
sectionInputs.slider.addEventListener('change', e => commitSectionDepth(parseFloat(e.target.value)));
sectionInputs.depth.addEventListener('change', e => commitSectionDepth(parseFloat(e.target.value)));
sectionInputs.name.addEventListener('change', e => {
    const section = currentSection(), name = e.target.value.trim();
    if (section && name && name !== section.name) executeWithUndo('Zmień nazwę przekroju', () => { currentSection().name = name; });
    syncSectionUI();
});
document.getElementById('sel-section').addEventListener('change', e => {
    if (isSectionView()) enterSection(e.target.value);
    else {
        selectedItem = { type: 'SECTION', id: e.target.value };
        rebuildEntireScene();
    }
    e.target.blur();
});
document.getElementById('btn-section-flip').addEventListener('click', () => {
    const { id } = currentSection() || {};
    if (!id) return;
    executeWithUndo('Odwróć kierunek przekroju', () => { projectData.sections = allSections().map(s => s.id === id ? flipSection(s) : s); });
    if (isSectionView()) resetCameraCenterFit();
});
document.getElementById('btn-section-view').addEventListener('click', () => {
    const section = currentSection();
    if (isSectionView()) ensurePlanView();
    else if (section) enterSection(section.id);
});
document.getElementById('btn-section-delete').addEventListener('click', () => {
    const section = currentSection();
    if (!section) return;
    selectedItem = { type: 'SECTION', id: section.id };
    requestDeleteSelectedItemWithConfirm();
});
document.getElementById('qs-view-section').addEventListener('click', () => {
    if (isSectionView()) {
        ensurePlanView();
        return;
    }
    const section = currentSection() || viewedSection() || allSections()[0];
    if (section) enterSection(section.id);
    else selectTool('DRAW_SECTION');
});

// ---- Miarka, linie wymiarowe i wymiary pokoju ----
const MEASURE_TOOLS = ['MEASURE', 'DRAW_DIMENSION', 'ROOM_SIZE'];
const SNAP_NAMES = { POINT: 'narożnik', FOOT: 'prostopadle', EDGE: 'krawędź' };
let measurePoints = [];        // wskazane dotąd punkty { x, y, z } bieżącego pomiaru
let pinnedMeasure = null;      // { lines, at, text } gotowy pomiar, widoczny do następnego kliknięcia
let replacedDimension = null;  // id linii wymiarowej, której punkty są wskazywane od nowa
let measureGeometryCache = null;

const allDimensions = floor => floor.dimensions || [];
const dimensionOwner = () => isSectionView() ? viewedSection() : getActiveFloor(); // w przekroju wymiary należą do niego
const selectedDimension = () => selectedItem?.type === 'DIMENSION' ? allDimensions(dimensionOwner()).find(d => d.id === selectedItem.id) : null;

// Wymiar z przekroju ma punkty { u, y }; rysuje się go tak samo jak na planie, tylko w płaszczyźnie cięcia
const flatPoint = p => 'u' in p ? { x: p.u, z: -p.y } : p;
const flatDimension = d => ({ ...d, a: flatPoint(d.a), b: flatPoint(d.b) });

/** Punkt domu jako punkt linii wymiarowej w bieżącym widoku. */
function toDimensionPoint(p) {
    if (!isSectionView()) return roundXZ(p);
    const { u, y } = toSection(sectionFrame(viewedSection()), p);
    return { u: Math.round(u * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
}

const dimensionPointAt = (clientX, clientY) => isSectionView() ? flatPoint(toDimensionPoint(sectionPointAt(clientX, clientY))) : getFloorIntersectionXZ(clientX, clientY);
const measureView = () => is2DOrthoMode ? 'PLAN' : isWallElevation2DMode ? 'WALL' : '3D';
const cameraRight = () => new THREE.Vector3().setFromMatrixColumn(activeCamera.matrixWorld, 0);

/** Punkty i krawędzie, do których przyciąga miarka. Na planie tylko aktywne piętro, bo reszta jest pod spodem albo zasłania rzut. */
function measureGeometry() {
    const view = measureView() === 'PLAN' ? 'PLAN' : '3D';
    if (measureGeometryCache?.view === view) return measureGeometryCache;
    const points = new Map(), segments = new Map(), doubled = new Set();
    const key = v => `${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.z.toFixed(3)}`;
    const add = (a, b, isWall = false) => {
        const ka = key(a), kb = key(b), id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        points.set(ka, a).set(kb, b);
        // Wspólna krawędź dwóch ścian to skos ich połączenia, a nie widoczna linia
        if (isWall && segments.has(id) && Math.abs(a.y - b.y) < 0.001) doubled.add(id);
        segments.set(id, [a, b]);
    };
    const addEdges = (object, isWall) => object.traverse(mesh => {
        if (!mesh.isMesh) return;
        const edges = new THREE.EdgesGeometry(mesh.geometry), pos = edges.attributes.position;
        const at = i => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        for (let i = 0; i < pos.count; i += 2) add(at(i), at(i + 1), isWall);
        edges.dispose();
    });
    const addBox = (object, box) => {
        const corner = i => new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(object.matrixWorld);
        for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) add(corner(i), corner(i | bit));
    };

    buildingGroup.updateMatrixWorld(true);
    buildingGroup.traverse(object => {
        const { kind, floorIdx, furn } = object.userData;
        if (!kind || object.userData.isCut || (view === 'PLAN' && floorIdx !== projectData.activeFloorIndex)) return;
        if (isPavingKind(kind)) return;
        if (['WALL', 'BALCONY', 'STAIR', 'COLUMN', 'ROOF', 'DORMER', 'ROOF_WINDOW'].includes(kind)) addEdges(object, kind === 'WALL');
        else if (kind === 'FURNITURE') {
            // Mebel ma wymiary z katalogu: bez wystających uchwytów i kranów
            const size = furn.customSize || CATALOG_ITEMS[furn.assetId]?.size;
            if (!size) return;
            const height = heightUnderRoof(furn, size, projectData.floors[floorIdx].elevationY);
            addBox(object, new THREE.Box3(new THREE.Vector3(-size.x / 2, 0, 0), new THREE.Vector3(size.x / 2, height, size.z)));
        } else if (kind === 'MEP' || kind === 'CEILING_LIGHT') {
            const { x, y, z } = object.userData.mep.worldPos;
            const p = new THREE.Vector3(x, y + projectData.floors[floorIdx].elevationY, z);
            points.set(key(p), p);
        }
    });
    projectData.floors.forEach((floor, floorIdx) => {
        if (view === 'PLAN' ? floorIdx !== projectData.activeFloorIndex : !showAllFloorsInCad && !isSectionView() && floorIdx > projectData.activeFloorIndex) return;
        for (const { x, z, height } of wallCorners(floor.walls)) {
            const p = new THREE.Vector3(x, floor.elevationY, z);
            points.set(key(p), p);
            segments.set(`${key(p)}|`, [p, new THREE.Vector3(x, floor.elevationY + height, z)]);
        }
        for (const h of slabHoles(floorIdx)) {
            const c = [[h.x0, h.z0], [h.x1, h.z0], [h.x1, h.z1], [h.x0, h.z1]].map(([x, z]) => new THREE.Vector3(x, floor.elevationY, z));
            c.forEach((p, i) => add(p, c[(i + 1) % 4]));
        }
    });
    if (isPavingShown()) {
        const y = groundLevel(projectData);
        for (const item of getPavingLayout()) (item.parts ? raisedEdges(item) : item.outline).forEach(e => add(...e.map(([x, z, h = 0]) => new THREE.Vector3(x, y + h, z))));
    }
    doubled.forEach(id => segments.delete(id));
    if (isSectionView()) { // tylko to, co leży na płaszczyźnie cięcia albo za nią
        const frame = sectionFrame(viewedSection()), depth = p => toSection(frame, p).depth;
        const at = ({ u, y }) => new THREE.Vector3().copy(fromSection(frame, { u, y }));
        const behind = [...segments.values()].flatMap(([a, b]) => {
            const da = depth(a), db = depth(b);
            if (da < -0.001 && db < -0.001) return [];
            if (da >= -0.001 && db >= -0.001) return [[a, b]];
            const cut = new THREE.Vector3().lerpVectors(a, b, da / (da - db));
            return [da < db ? [cut, b] : [a, cut]];
        });
        const cut = sectionOutline.map(([p, q]) => [at(p), at(q)]);
        measureGeometryCache = { view, points: [...cut.flat(), ...[...points.values()].filter(p => depth(p) >= -0.001)], segments: [...cut, ...behind] };
        return measureGeometryCache;
    }
    const { walls } = getActiveFloor();
    const shown = [...points.values()].filter(p => view !== 'PLAN' || !insideWall(walls, p.x, p.z));
    measureGeometryCache = { view, points: shown, segments: [...segments.values()] };
    return measureGeometryCache;
}

/** Położenie punktu na ekranie w pikselach; null za kamerą. */
function projectToScreen(p) {
    const v = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(activeCamera.matrixWorldInverse).applyMatrix4(activeCamera.projectionMatrix);
    if (v.w <= 0.01) return null;
    return { x: (v.x / v.w + 1) * window.innerWidth / 2, y: (1 - v.y / v.w) * window.innerHeight / 2, w: v.w };
}

const visibleHit = () => raycaster.intersectObjects(buildingGroup.children, true)
    .find(h => h.object.isMesh && h.object.visible && [h.object.material].flat().every(m => m.visible));

/** Punkt pod kursorem przyciągnięty do geometrii domu: { p, kind }; kind = null w pustym miejscu. */
function measurePointAt(clientX, clientY, shiftHeld) {
    activeCamera.updateMatrixWorld();
    const view = measureView(), from = measurePoints[0] || null;
    const { points, segments } = measureGeometry();
    let raw = null, feet = [];
    if (view === 'PLAN') raw = getFloorIntersectionXZ(clientX, clientY);
    else {
        mouseNDC.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
        raycaster.setFromCamera(mouseNDC, activeCamera);
        const hit = visibleHit();
        raw = hit ? hit.point : isSectionView() ? sectionPointAt(clientX, clientY) : getFloorIntersectionXZ(clientX, clientY);
        if (hit && from) {
            const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
            const foot = normal.clone().multiplyScalar(hit.point.clone().sub(from).dot(normal));
            if (foot.length() > 0.01) feet = [foot.add(from)];
        }
    }
    // Na planie nie przyciąga wnętrze muru, a w widokach z boku to, co jest za ścianą
    const { walls } = getActiveFloor();
    const isVisible = p => {
        if (view === 'PLAN') return !insideWall(walls, p.x, p.z);
        const s = projectToScreen(p);
        raycaster.setFromCamera(mouseNDC.set(s.x / window.innerWidth * 2 - 1, 1 - s.y / window.innerHeight * 2), activeCamera);
        const hit = visibleHit();
        return !hit || hit.distance > raycaster.ray.direction.dot(new THREE.Vector3().copy(p).sub(raycaster.ray.origin)) - 0.03;
    };
    const found = snapToGeometry({ cursor: { x: clientX, y: clientY }, project: projectToScreen, points, segments, feet, from, isVisible }) || (raw && { p: raw, kind: null });
    if (!found) return null;
    const { x, y, z } = found.p;
    let p = { x, y: view === 'PLAN' ? getActiveFloor().elevationY : y, z };
    if (shiftHeld && from && view !== '3D') {
        p = lockToAxis(from, p, view === 'PLAN' ? [{ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }] : [cameraRight(), { x: 0, y: 1, z: 0 }]);
    }
    return { p, kind: found.kind };
}

const measuredText = (a, b) => measureText(measureBetween(a, b, measureView(), cameraRight()));

/** Odcinki pomiaru z punktami na końcach, widoczne także przez ściany. */
function addMeasureLines(lines, color = 0xe64980) {
    const vertices = lines.flat().map(p => new THREE.Vector3(p.x, p.y, p.z));
    const make = (Type, material) => {
        const object = new Type(new THREE.BufferGeometry().setFromPoints(vertices), material);
        object.renderOrder = 10;
        previewGroup.add(object);
    };
    make(THREE.LineSegments, new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }));
    make(THREE.Points, new THREE.PointsMaterial({ color, size: 7, sizeAttenuation: false, depthTest: false, transparent: true }));
}

/** Gotowy pomiar zostaje na ekranie; napis idzie za kamerą. */
function placeMeasureLabel() {
    const label = document.getElementById('measure-label');
    const s = pinnedMeasure && !isWalkthroughFPP ? projectToScreen(pinnedMeasure.at) : null;
    label.style.display = s ? 'block' : 'none';
    if (!s) return;
    label.textContent = pinnedMeasure.text;
    label.style.left = `${s.x}px`;
    label.style.top = `${s.y}px`;
}

function showPinnedMeasure() {
    if (pinnedMeasure) addMeasureLines(pinnedMeasure.lines);
    placeMeasureLabel();
}

function resetMeasure() {
    measurePoints = [];
    pinnedMeasure = null;
    placeMeasureLabel();
}

function roomSizeAt(clientX, clientY) {
    const pt = getFloorIntersectionXZ(clientX, clientY), floor = getActiveFloor();
    const span = pt && clearSpan(floor.walls, pt.x, pt.z);
    if (!span) return null;
    const y = floor.elevationY, width = span.x1 - span.x0, depth = span.z1 - span.z0;
    const room = getRooms(projectData.activeFloorIndex).find(r => polygonContains(r.outline, pt.x, pt.z));
    const size = `${width.toFixed(2)} × ${depth.toFixed(2)} m`.replaceAll('.', ',');
    return {
        lines: [[{ x: span.x0, y, z: pt.z }, { x: span.x1, y, z: pt.z }], [{ x: pt.x, y, z: span.z0 }, { x: pt.x, y, z: span.z1 }]],
        at: { x: pt.x, y, z: pt.z },
        text: room ? `${room.name}: ${size}, ${formatArea(room.area)}` : size
    };
}

/** Linie wymiarowe leżą na rzucie, więc rysuje się je tylko z góry. Zwraca false, gdy widok dopiero się zmienił. */
function ensurePlanView() {
    if (is2DOrthoMode) return true;
    const wasSection = isSectionView();
    isWallElevation2DMode = false;
    is2DOrthoMode = true;
    updateCameraTransform();
    if (wasSection) resetCameraCenterFit(); // środek przekroju może leżeć daleko od środka planu
    return false;
}

const roundXZ = ({ x, z }) => ({ x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 });

function previewMeasure(clientX, clientY, shiftHeld) {
    showPinnedMeasure();
    if (activeTool === 'ROOM_SIZE') {
        const size = roomSizeAt(clientX, clientY);
        if (!size) return;
        addMeasureLines(size.lines, 0x339af0);
        showFloatingBadge(clientX, clientY, size.text);
        return;
    }
    if (activeTool === 'DRAW_DIMENSION' && !is2DOrthoMode && !isSectionView()) return;
    if (activeTool === 'DRAW_DIMENSION' && measurePoints.length === 2) {
        const pt = dimensionPointAt(clientX, clientY), [a, b] = measurePoints.map(toDimensionPoint);
        if (pt) previewGroup.add(createDimension({ a, b, offset: dimensionOffset(flatPoint(a), flatPoint(b), pt) }, true));
        return;
    }
    const found = measurePointAt(clientX, clientY, shiftHeld);
    if (!found) return;
    const [from] = measurePoints;
    addMeasureLines([[from || found.p, found.p]], found.kind ? 0x2f9e44 : 0xe64980);
    const snap = SNAP_NAMES[found.kind];
    showFloatingBadge(clientX, clientY, [from && measuredText(from, found.p), snap].filter(Boolean).join(' | ') || 'Wskaż punkt');
}

function commitMeasure(clientX, clientY, shiftHeld) {
    if (activeTool === 'ROOM_SIZE') {
        pinnedMeasure = roomSizeAt(clientX, clientY);
        setTelemetry(pinnedMeasure ? `Wymiary w świetle ścian: ${pinnedMeasure.text}` : 'Tu nie da się zmierzyć: wskaż wnętrze pokoju, który z każdej strony ma ścianę.', !pinnedMeasure);
    } else if (activeTool === 'DRAW_DIMENSION' && !isSectionView() && !ensurePlanView()) {
        return; // to samo miejsce ekranu jest teraz innym punktem domu
    } else if (activeTool === 'DRAW_DIMENSION' && measurePoints.length === 2) {
        const pt = dimensionPointAt(clientX, clientY);
        if (!pt) return;
        const [a, b] = measurePoints.map(toDimensionPoint);
        saveDimension({ a, b, offset: dimensionOffset(flatPoint(a), flatPoint(b), pt) });
        return;
    } else {
        const found = measurePointAt(clientX, clientY, shiftHeld);
        if (!found) return;
        const [from] = measurePoints;
        if (from && measureBetween(from, found.p, measureView(), cameraRight()).total < 0.005) return;
        pinnedMeasure = null;
        measurePoints.push(found.p);
        if (from && activeTool === 'MEASURE') {
            const text = measuredText(from, found.p);
            pinnedMeasure = { lines: [[from, found.p]], text, at: { x: (from.x + found.p.x) / 2, y: (from.y + found.p.y) / 2, z: (from.z + found.p.z) / 2 } };
            measurePoints = [];
            setTelemetry(`Zmierzono: ${text}. Kliknij, aby zacząć następny pomiar (Esc: zakończ).`);
        } else if (from) setTelemetry(`Długość ${measuredText(from, found.p)}. Wskaż, gdzie ma przebiegać linia wymiarowa (PPM: od nowa).`);
        else setTelemetry('Wskaż drugi punkt (Shift: tylko w poziomie albo w pionie, PPM: od nowa).');
    }
    clearPreviews();
    showPinnedMeasure();
}

function saveDimension(dimension) {
    const replaced = replacedDimension, id = replaced || nextId('dim');
    measurePoints = [];
    replacedDimension = null;
    clearPreviews();
    if (replaced) selectedItem = { type: 'DIMENSION', id };
    executeWithUndo(replaced ? 'Popraw linię wymiarową' : 'Dodaj linię wymiarową', () => {
        const owner = dimensionOwner();
        owner.dimensions = [...allDimensions(owner).filter(d => d.id !== id), { id, ...dimension }];
    });
    if (!showDimensions) document.getElementById('btn-toggle-dimensions').click();
    if (replaced) selectTool('SELECT');
    setTelemetry(`Linia wymiarowa: ${formatLength(dimensionDrawing(flatDimension(dimension)).length)}. ${replaced ? 'Poprawiono.' : 'Wskaż początek następnej albo naciśnij Esc.'}`);
}

/** Linia wymiarowa nad rzutem albo w płaszczyźnie przekroju (`isLocal`: jako część grupy w jego układzie). */
function createDimension(dimension, isActive = false, isLocal = false) {
    const group = new THREE.Group();
    let color = isActive ? 0x1971c2 : 0x343a40;
    const { length, lines, middle, angle } = dimensionDrawing(flatDimension(dimension));
    if (dimension.color) color = dimension.color;
    const drawn = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(lines.flat().map(p => new THREE.Vector3(p.x, 0, p.z))),
        new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true })
    );
    const label = roomLabelMaterial([formatLength(length).replace(' m', '')], false), PX = 0.0045; // m na piksel: cyfry około 14 cm
    const width = label.width * PX, height = label.height * PX;
    const caption = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0),
        new THREE.MeshBasicMaterial({ map: label.material.map, transparent: true, depthTest: false, depthWrite: false })
    );
    caption.position.set(middle.x, 0, middle.z);
    caption.userData.maxScale = length / width;
    scaleDimensionCaption(caption);
    caption.rotation.set(-Math.PI / 2, 0, angle);
    const pick = new THREE.Mesh(new THREE.PlaneGeometry(length, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
    pick.position.set(middle.x, 0, middle.z);
    pick.rotation.set(-Math.PI / 2, 0, angle);
    drawn.renderOrder = 7;
    caption.renderOrder = 8;
    group.add(drawn, caption, pick);
    if ('u' in dimension.a) {
        group.rotation.x = Math.PI / 2;
        return isLocal ? group : placeOnSection(new THREE.Group().add(group), sectionFrame(viewedSection()));
    }
    group.position.y = 19.95;
    return group;
}

/** Przy oddaleniu napis rośnie, żeby dało się go przeczytać, ale nie wychodzi poza swoją linię. */
function scaleDimensionCaption(caption) {
    const readable = camOrbit.orthoScale / 5.5;
    caption.scale.setScalar(Math.max(1, Math.min(readable, caption.userData.maxScale)));
}

function addDimensions() {
    dimensionGroup = new THREE.Group();
    buildingGroup.add(dimensionGroup);
    if (isWalkthroughFPP) return;
    for (const dimension of allDimensions(dimensionOwner())) {
        if (dimension.id === replacedDimension || movingObject?.id === dimension.id) continue;
        const group = createDimension(dimension, selectedItem?.id === dimension.id);
        group.userData = { kind: 'DIMENSION', dimension };
        dimensionGroup.add(group);
        selectableObjects.push(group);
    }
}

function syncDimensionUI() {
    const dimension = selectedDimension();
    document.getElementById('lbl-dimension-length').textContent = dimension ? `Długość: ${formatLength(dimensionDrawing(flatDimension(dimension)).length)}` : '';
    document.getElementById('inp-dimension-offset').value = (dimension?.offset ?? 0).toFixed(2);
    for (const id of ['fld-dimension-offset', 'btn-dimension-points']) document.getElementById(id).style.display = dimension ? '' : 'none';
}

document.getElementById('inp-dimension-offset').addEventListener('change', e => {
    const offset = parseFloat(e.target.value);
    if (selectedDimension() && Number.isFinite(offset)) executeWithUndo('Odsuń linię wymiarową', () => { selectedDimension().offset = offset; });
    syncDimensionUI();
});
document.getElementById('btn-dimension-points').addEventListener('click', () => {
    const dimension = selectedDimension();
    if (!dimension) return;
    selectTool('DRAW_DIMENSION');
    replacedDimension = dimension.id;
    rebuildEntireScene();
    setTelemetry('Wskaż od nowa początek, koniec i odsunięcie tej linii wymiarowej (Esc: zostaw bez zmian).');
});

// ---- Wydruk do PDF ----
// Rysunki powstają z danych projektu (rzut, instalacje) albo z geometrii sceny (przekrój) jako elementy z drawing.js.
const hexColor = color => `#${color.toString(16).padStart(6, '0')}`;
const PRINT_WALL = '#8d939c', PRINT_PARTITION = '#d3d7dc', BEHIND_COLOR = '#7b828c';
const PRINT_CUTS = new Map([
    ['WALL', '#8d939c'], ['SLAB', '#a9aeb6'], ['COLUMN', '#5c636e'], ['STAIR', '#cbbfae'], ['ROOF', '#b9968a'], ['OPENING', '#41464e'], ['GLASS', '#9fd0f5'], ['FURNITURE', '#ece6dc'], ['TERRACE', '#c6c2ba']
].map(([kind, color]) => [CUT_COLORS[kind], color]));

const printState = { sheets: new Set(), shown: null, scale: 100, format: 'A4', isPortrait: false, furniture: true, chains: true, dimensions: true, marks: true, joinery: true, paving: false, plot: false, footings: false, layers: new Set(Object.keys(MEP_LAYERS)) };
let printSections = new Map(), isPrinting = false;

const rectLine = r => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]];
const storedDimensions = owner => allDimensions(owner).map(flatDimension).map(({ a, b, offset }) => ({ type: 'dimension', a: [a.x, a.z], b: [b.x, b.z], offset }));

/** Symbol otworu zgodny z tym, jak otwiera się jego model. */
function printedOpening(wall, op, miter, floor) {
    const { dir, normal } = miter, hinge = op.flip ? 1 : -1;
    const place = { x: wall.start.x + dir.x * op.dist, z: wall.start.z + dir.z * op.dist, dir, normal, width: op.width, thickness: wall.thickness, hinge };
    if (op.type !== 'WINDOW') return { ...place, kind: op.type, swing: op.type === 'DOOR' ? -1 : insideOf(wall, op, miter) };
    if (op.balconyDoor && !op.knee) {
        const out = balconyDirection(wall, op, normal, allBalconies(floor)) || 1;
        return { ...place, kind: 'BALCONY', swing: -out, moving: op.width - 0.1 >= 1.2 ? hinge : null };
    }
    return { ...place, kind: isTerraceDoor(wall, op) ? 'SLIDING' : 'WINDOW' };
}

function printedFurniture(floor, color) {
    const v = new THREE.Vector3();
    return (floor.furnitures || []).flatMap(furn => {
        // Wyposażenie ogrodu ma własny symbol, czytelniejszy niż obrysy jego brył
        const symbol = isGardenAsset(furn.assetId) && (gardenSymbol(furn.assetId, gardenSize(furn)) || plantSymbol(furn.assetId, gardenSize(furn)));
        if (symbol) {
            const sin = Math.sin(furn.rotY || 0), cos = Math.cos(furn.rotY || 0);
            const lines = symbol.map(line => line.map(([x, z]) => [furn.pos.x + x * cos + z * sin, furn.pos.z - x * sin + z * cos]));
            const isClosed = l => l.length > 3 && Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 1e-6;
            return [{ type: 'area', polygons: lines.filter(isClosed), fill: '#fff', color, width: 0.1 }, { type: 'lines', lines: lines.filter(l => !isClosed(l)), width: 0.08, color }];
        }
        const model = createFurniture3DInstance(furn, floor.elevationY), parts = [];
        model.position.set(furn.pos.x, furn.pos.y, furn.pos.z);
        model.rotation.y = furn.rotY || 0;
        model.updateMatrixWorld(true);
        model.traverse(mesh => {
            const position = mesh.isMesh && mesh.geometry.attributes.position;
            if (!position) return;
            if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
            const { min, max } = mesh.geometry.boundingBox, points = [];
            let top = -Infinity, bottom = Infinity;
            const add = () => {
                v.applyMatrix4(mesh.matrixWorld);
                points.push([v.x, v.z]);
                top = Math.max(top, v.y);
                bottom = Math.min(bottom, v.y);
            };
            // Wczytany model może mieć dziesiątki tysięcy wierzchołków; do obrysu wystarczy wtedy jego prostopadłościan
            if (position.count > 600) for (let i = 0; i < 8; i++) { v.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z); add(); }
            else for (let i = 0; i < position.count; i++) { v.fromBufferAttribute(position, i); add(); }
            parts.push({ points, top, bottom, isGlass: mesh.material === MAT.windowGlass });
        });
        return furnitureItems(parts, color);
    });
}

function printedStair(stair, height, color) {
    const polygons = stairTreads(stair, height).map(t => t.polygon.map(p => [p.x, p.z]));
    const middle = polygon => [0, 1].map(i => polygon.reduce((s, p) => s + p[i], 0) / polygon.length), path = polygons.map(middle);
    const items = [{ type: 'lines', lines: polygons, closed: true, width: 0.13, color }];
    if (path.length < 2) return items;
    const [tip, before] = [path.at(-1), path.at(-2)], l = Math.hypot(tip[0] - before[0], tip[1] - before[1]) || 1;
    const back = [(before[0] - tip[0]) / l * 0.2, (before[1] - tip[1]) / l * 0.2], side = [-back[1] * 0.6, back[0] * 0.6];
    const wing = s => [tip[0] + back[0] + s * side[0], tip[1] + back[1] + s * side[1]];
    return [...items, { type: 'lines', lines: [path, [wing(1), tip, wing(-1)]], width: 0.18, color }];
}

/** Ściany, otwory, schody, balkony i reszta rzutu; tło dla instalacji jest jaśniejsze. */
function printedFloor(floorIdx, isBackground) {
    const floor = projectData.floors[floorIdx], ink = isBackground ? '#8a919b' : '#1b1f27', thin = isBackground ? '#b4bac3' : '#5c636e';
    const miters = solveWallMiters(floor.walls), bearing = [], partitions = [], openings = [], items = [];

    for (const b of allBalconies(floor)) {
        const others = allBalconies(floor).filter(o => o !== b), rail = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] };
        items.push({ type: 'lines', lines: [rectLine(b)], closed: true, width: 0.18, color: ink });
        if (b.rail !== 'NONE') items.push({ type: 'lines', width: 0.13, color: ink, lines: railingEdges(b, floor.walls, others).map(e => {
            const [dx, dz] = rail[e.side].map(s => s * 0.08);
            return [[e.x0 + dx, e.z0 + dz], [e.x1 + dx, e.z1 + dz]];
        }) });
    }
    const voids = (floor.slabOpenings || []).map(rectLine);
    items.push({ type: 'lines', lines: voids, closed: true, width: 0.15, color: thin, dash: [1.6, 1] },
        { type: 'lines', lines: voids.flatMap(([a, b, c, d]) => [[a, c], [b, d]]), width: 0.1, color: thin, dash: [1.6, 1] });
    const stairs = floor.stairs || [], below = projectData.floors[floorIdx - 1];
    const isCovered = s => stairs.some(o => s.x0 < o.x1 && s.x1 > o.x0 && s.z0 < o.z1 && s.z1 > o.z0);
    stairs.forEach(s => items.push(...printedStair(s, stairHeight(floorIdx), thin)));
    (below?.stairs || []).filter(s => !isCovered(s)).forEach(s => items.push(...printedStair(s, stairHeight(floorIdx - 1), thin)));
    if (printState.furniture) items.push(...printedFurniture(floor, isBackground ? '#c5cad1' : '#6b727c').map(i => ({ ...i, layer: 'MEBLE' })));

    for (const wall of floor.walls) {
        const miter = miters.get(wall.id), { openings: shapes } = computeWallShape(wall, miter, floor), cut = (wall.openings || []).filter(o => shapes.has(o.id));
        (wall.thickness >= 0.2 ? bearing : partitions).push(...wallPolygons(wall, miter, cut));
        openings.push(...cut.map(o => printedOpening(wall, o, miter, floor)));
    }
    const round = (floor.columns || []).map(c => {
        const w = (c.width || 0.3) / 2, d = (c.depth || c.width || 0.3) / 2;
        return c.round ? Array.from({ length: 24 }, (_, i) => [c.pos.x + w * Math.cos(i * Math.PI / 12), c.pos.z + w * Math.sin(i * Math.PI / 12)])
            : rectLine({ x0: c.pos.x - w, x1: c.pos.x + w, z0: c.pos.z - d, z1: c.pos.z + d });
    });
    items.push({
        type: 'walls', width: isBackground ? 0.15 : 0.3, color: ink,
        groups: [{ fill: isBackground ? '#dfe2e6' : PRINT_PARTITION, polygons: partitions }, { fill: isBackground ? '#c5cad1' : PRINT_WALL, polygons: [...bearing, ...round] }]
    }, ...openings.flatMap(o => openingItems(o, ink)).map(i => ({ ...i, layer: 'STOLARKA' })));

    // Okna w połaci i lukarny nad tym piętrem, kreską przerywaną, bo leżą nad płaszczyzną rzutu
    const top = projectData.floors[floorIdx + 1]?.elevationY ?? Infinity, isHere = y => y > floor.elevationY && y < top, roofs = roofsWithKnees();
    const overhead = [
        ...roofs.flatMap(r => (r.windows || []).filter(w => isHere(roofWindowSill(r, w))).map(w => roofWindowRect(r, w))), ...expandRoofs(roofs).filter(r => r.parent && isHere(r.eave))
    ].map(rectLine);
    overhead.push(...floorCanopies(floor).map(c => c.corners));
    items.push({ type: 'lines', lines: overhead, closed: true, width: 0.15, color: isBackground ? thin : '#1971c2', dash: [1.4, 0.9] });
    for (const note of floor.notes || []) {
        const rows = noteRows(note.text);
        if (rows.length) items.push({ type: 'text', x: note.x, y: note.z, rows, size: 2.5, color: ink, ...(note.arrow && { arrow: [note.arrow.x, note.arrow.z] }) });
    }
    return { items, openings };
}

const printedRooms = (floorIdx, color) => getRooms(floorIdx).flatMap(room => {
    const place = labelPlace(room.outline, 0.9), words = room.name.split(' ');
    if (!place) return [];
    const isLong = room.name.length > 9 && room.name.length * 0.0013 * printState.scale > place.width && words.length > 1, half = Math.ceil(words.length / 2);
    const name = isLong ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [room.name];
    return [{ type: 'text', x: place.x, y: place.z, rows: [...name, formatArea(room.area)], size: 2.4, bold: true, color, maxWidth: place.width * 0.94 }];
});

function printedSectionMarks() {
    return allSections().flatMap(section => {
        const frame = sectionFrame(section), [from, to] = sectionSpan(section, housePoints(), 0.45);
        const at = (u, depth = 0) => { const { x, z } = fromSection(frame, { u, depth }); return [x, z]; };
        return [
            { type: 'lines', lines: [[at(from), at(to)]], width: 0.13, color: '#c92a2a', dash: [4, 1, 0.4, 1] },
            { type: 'lines', lines: [[from, from + 0.4], [to, to - 0.4]].flatMap(([end, inner]) => [[at(end), at(inner)], [at(end), at(end, 0.4)], [at(end - 0.1, 0.28), at(end, 0.4), at(end + 0.1, 0.28)]]), width: 0.4, color: '#c92a2a' },
            ...[from, to].map(end => { const [x, y] = at(end, -0.25); return { type: 'text', x, y, rows: [section.name], size: 3, bold: true, color: '#c92a2a' }; })
        ];
    });
}

function planDrawing(floorIdx) {
    const floor = projectData.floors[floorIdx], { items, openings } = printedFloor(floorIdx, false);
    items.push(...printedWallLayers(floorIdx));
    if (printState.footings && floorIdx === 0) items.unshift(...printedFootings());
    items.push(...printedRooms(floorIdx, '#1b1f27'));
    const isOnGround = floorIdx === Math.max(0, currentPlinth().index);
    if (isOnGround) items.unshift(...printedTerraces()); // linie wymiarowe stają dalej niż taras
    if (printState.marks) items.push(...printedSectionMarks());
    if (printState.dimensions) items.push(...storedDimensions(floor));
    if (printState.joinery) items.push(...joineryMarks(floorIdx));
    const chains = printState.chains && floor.walls.length ? outerChains(storeyOutline(floor).edges, openings, floor.walls) : [];
    items.push(...chainItems(chains, itemBounds(items)));
    if (printState.paving && isOnGround) items.unshift(...printedPaving());
    const pad = chainPad(chains, 4), plotItems = printState.plot && isOnGround ? printedPlot() : [];
    if (plotItems.length) { // łańcuchy wymiarów mieszczą się między domem a granicą, więc nie potrzebują miejsca za nią
        const house = itemBounds(items), all = itemBounds([...items, ...plotItems]), spare = { top: house.y0 - all.y0, bottom: all.y1 - house.y1, left: house.x0 - all.x0, right: all.x1 - house.x1 };
        for (const side of Object.keys(pad)) pad[side] = Math.max(9, pad[side] - spare[side] * 1000 / printState.scale);
        items.push(...plotItems);
    }
    return { title: `Rzut: ${floor.name} (${formatLevel(floor.elevationY)})`, items, pad, isPlan: true };
}

/** Warstwice i rzędne terenu na arkuszu otoczenia. */
function printedTerrain() {
    const surface = terrain();
    if (!surface) return [];
    const floor = projectData.floors[Math.max(0, currentPlinth().index)], rects = floor?.walls.length ? storeyOutline(floor).rects : [];
    const inHouse = ([x, z]) => rects.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), step = contourStep(surface.range), items = [];
    for (const { y, lines } of surface.contours(step)) {
        const kept = lines.filter(([p, q]) => !inHouse([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]));
        const isMajor = Math.abs(y / (step * 5) - Math.round(y / (step * 5))) < 1e-6;
        if (kept.length) items.push({ type: 'lines', lines: kept, width: isMajor ? 0.25 : 0.13, color: isMajor ? '#7f5539' : '#b08968' });
    }
    for (const level of projectData.outdoor.levels) {
        items.push({ type: 'lines', lines: [[[level.x - 0.2, level.z], [level.x + 0.2, level.z]], [[level.x, level.z - 0.2], [level.x, level.z + 0.2]]], width: 0.2, color: '#7f5539' });
        items.push({ type: 'text', x: level.x + 0.9, y: level.z - 0.35, rows: [levelLabel(level.y)], size: 1.8, color: '#7f5539' });
    }
    return items;
}

/** Czy jest co pokazać na arkuszu otoczenia: działka, nawierzchnie, płot albo ogród. */
const hasSite = () => pavingAreas().length > 0 || !!terrain() || (projectData.floors[Math.max(0, currentPlinth().index)]?.furnitures || []).some(f => isGardenAsset(f.assetId));

/** Arkusz „Otoczenie domu”: obrys domu, nawierzchnie, taras, ogród, płot, granice i legenda z bilansem powierzchni. */
function siteDrawing() {
    const index = Math.max(0, currentPlinth().index), floor = projectData.floors[index], ink = '#1b1f27', green = '#2f9e44';
    const house = floor.walls.length ? storeyOutline(floor).rects.map(rectLine) : [];
    const garden = (floor.furnitures || []).filter(f => isGardenAsset(f.assetId)), plants = garden.filter(f => PLANTS[f.assetId]);
    const items = [...printedPaving(), ...printedTerraces()];
    if (house.length) items.push({ type: 'area', polygons: house, fill: '#d9dce1', color: '#d9dce1', width: 0.05 },
        { type: 'lines', lines: storeyOutline(floor).edges.map(e => [[e.x0, e.z0], [e.x1, e.z1]]), width: 0.35, color: ink });
    items.push(...printedFurniture({ ...floor, furnitures: garden.filter(f => !PLANTS[f.assetId]) }, '#6b727c'), ...printedFurniture({ ...floor, furnitures: plants }, green));
    if (house.length) {
        const xs = house.flat().map(p => p[0]), zs = house.flat().map(p => p[1]);
        items.push({ type: 'text', x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...zs) + Math.max(...zs)) / 2, rows: ['Budynek'], size: 2.6, color: ink });
    }
    items.push(...printedPlot(), ...printedTerrain());

    const swatch = [[[0, 0], [1, 0], [1, 0.6], [0, 0.6], [0, 0]]], legend = [], share = v => `${v.toFixed(1).replace('.', ',')}%`;
    const { house: stats } = getBuildingStats(), balance = stats.plot;
    if (balance) {
        legend.push({ lines: [[[0, 0.3], [1, 0.3]]], color: '#a61e4d', rows: ['Działka', formatArea(balance.area)] });
        legend.push({ lines: swatch, color: ink, rows: ['Zabudowa', `${formatArea(balance.built)}, ${share(balance.builtShare)}`] });
        legend.push({ lines: swatch, color: '#868e96', rows: ['Nawierzchnie utwardzone', `${formatArea(balance.hard)}, ${share(balance.hardShare)}`] });
        legend.push({ lines: swatch, color: green, rows: ['Teren biologicznie czynny', `${formatArea(balance.green)}, ${share(balance.greenShare)}`] });
    } else if (house.length) legend.push({ lines: swatch, color: ink, rows: ['Zabudowa', formatArea(stats.builtArea)] });
    const fences = fenceReport(pavingAreas().filter(isFence));
    if (fences.length) legend.push({ lines: [[[0, 0.3], [1, 0.3]], [[0.1, 0.15], [0.1, 0.45]], [[0.9, 0.15], [0.9, 0.45]]], color: ink, rows: ['Ogrodzenie', [meters(fences.length), fences.gates && `bram ${fences.gates}`, fences.wickets && `furtek ${fences.wickets}`].filter(Boolean).join(', ')] });
    if (terrain()) legend.push({ lines: [[[0, 0.5], [0.3, 0.35], [0.7, 0.4], [1, 0.2]], [[0.5, 0], [0.5, 0.2]], [[0.4, 0.1], [0.6, 0.1]]], color: '#7f5539', rows: ['Warstwice i rzędne terenu', `co ${String(contourStep(terrain().range)).replace('.', ',')} m, od ${levelLabel(terrain().range[0])} do ${levelLabel(terrain().range[1])}`] });
    if (plants.length) legend.push({ lines: [Array.from({ length: 13 }, (_, i) => [0.5 + 0.4 * Math.cos(i * Math.PI / 6), 0.3 + 0.4 * Math.sin(i * Math.PI / 6)])], color: green, rows: ['Rośliny', `${plants.length} szt., wielkość po ${yearsLabel(gardenAge())}`] });
    return { title: `Otoczenie domu`, items, pad: { left: 6, right: 6, top: 6, bottom: 6 }, legend, isPlan: true };
}

/** Punkty instalacji na jaśniejszym rzucie. W legendzie jest liczba punktów i ich najczęstsza wysokość, inne są dopisane przy symbolach. */
function mepDrawing(floorIdx) {
    const floor = projectData.floors[floorIdx], { items } = printedFloor(floorIdx, true), { layers, scale } = printState, legend = [];
    items.push(...printedRooms(floorIdx, '#8a919b'));
    const fields = layers.has('HEATING') ? (floor.floorHeating || []).map(f => heatingOf(floorIdx, f)) : [], heat = hexColor(colorOf('FLOOR_HEATING'));
    if (fields.length) {
        items.push({ type: 'lines', lines: fields.flatMap(f => hatch(f.outline)), width: 0.1, color: heat }, { type: 'lines', lines: fields.map(f => f.outline), closed: true, width: 0.2, color: heat });
    }
    const points = floorPoints(floor).filter(p => layers.has(typeOf(p.mep.category).layer)).map(p => p.mep), byId = new Map(points.map(m => [m.id, m]));
    const wires = (floor.mepLinks || []).map(l => [byId.get(l.switchId), byId.get(l.lightId)]).filter(([a, b]) => a && b).map(ends => ends.map(m => [m.worldPos.x, m.worldPos.z]));
    items.push({ type: 'lines', lines: wires, width: 0.13, color: '#e8a33d', dash: [1.2, 0.8] });
    if (floorIdx === Math.max(0, currentPlinth().index)) for (const c of outdoorCables().cables.filter(c => layers.has(c.layer))) {
        items.push({ type: 'lines', lines: [[c.from, c.to]], width: 0.13, color: hexColor(MEP_LAYERS[c.layer].color), dash: [2, 1] });
    }

    const groups = new Map();
    points.forEach(m => groups.set(m.category, [...(groups.get(m.category) || []), m]));
    const heightOf = m => m.mount === 'WALL' ? Math.round(m.elev * 100) : null, usual = new Map();
    for (const category of Object.keys(MEP_TYPES).filter(c => groups.has(c))) {
        const group = groups.get(category), counts = new Map(), [first] = group, flip = first.mount === 'WALL' ? -1 : 1;
        group.map(heightOf).filter(h => h !== null).forEach(h => counts.set(h, (counts.get(h) || 0) + 1));
        const height = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
        usual.set(category, height);
        legend.push({
            lines: symbolLines(category, first.mount, first.size).map(l => l.map(([u, v]) => [u, v * flip])), color: hexColor(colorOf(category)),
            rows: [typeOf(category).name, `${height === null ? '' : `wysokość ${height} cm, `}${group.length} szt.`]
        });
    }
    if (fields.length) legend.push({ lines: [[[0, 0], [1, 0], [1, 0.6], [0, 0.6], [0, 0]], [[0, 0.2], [1, 0.2]], [[0, 0.4], [1, 0.4]]], color: heat, rows: ['Ogrzewanie podłogowe', formatArea(fields.reduce((s, f) => s + f.area, 0))] });

    const shifts = symbolShifts(points.map(m => ({ x: m.worldPos.x, z: m.worldPos.z, normal: m.mount === 'WALL' ? m.normal : null, box: symbolBox(symbolLines(m.category, m.mount, m.size)) })));
    points.forEach((m, i) => {
        const lines = symbolLines(m.category, m.mount, m.size), b = symbolBox(lines), shift = shifts[i], color = hexColor(colorOf(m.category));
        // W małej skali symbol musi być większy niż w rzeczywistości, żeby dało się go odczytać
        const size = typeOf(m.category).resizable ? 1 : Math.max(1, Math.min(1.8, scale / 90)), [sin, cos] = m.mount === 'WALL' ? [m.normal.x, m.normal.z] : [0, -1];
        const at = ([u, v]) => [m.worldPos.x + size * (u * cos + (v + shift) * sin), m.worldPos.z + size * ((v + shift) * cos - u * sin)];
        items.push({ type: 'area', polygons: [[[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]].map(at)], fill: '#fff', opacity: 0.85 });
        if (shift) items.push({ type: 'lines', lines: [[at([0, -shift]), at([0, b.v0])]], width: 0.1, color });
        items.push({ type: 'lines', lines: lines.map(l => l.map(at)), width: 0.22, color });
        if (heightOf(m) !== null && heightOf(m) !== usual.get(m.category)) {
            const [x, y] = at([0, b.v1 + 0.0011 * scale / size]);
            items.push({ type: 'text', x, y, rows: [String(heightOf(m))], size: 1.7, color });
        }
    });
    return { title: `Instalacje: ${floor.name} (${formatLevel(floor.elevationY)})`, items, pad: { left: 4, right: 4, top: 4, bottom: 4 }, legend, isPlan: true };
}

/** Przecięcie i krawędzie widoczne za nim, policzone z całego domu na scenie. Nie zależą od skali, więc wystarczy raz na otwarcie okna. */
function measureSection(section) {
    if (printSections.has(section.id)) return printSections.get(section.id);
    const frame = sectionFrame(section), triangles = [], edges = new Map(), v = new THREE.Vector3();
    const cuts = withWholeHouse(() => {
        const result = cutHouse(frame);
        const flat = (attribute, i, matrix) => { v.fromBufferAttribute(attribute, i).applyMatrix4(matrix); const p = toSection(frame, v); return [p.u, p.y, p.depth]; };
        const visit = (object, kind) => {
            if (object.userData.isCut || object === roofPlanGroup) return;
            kind = object.userData.kind || kind;
            if (object.isMesh && CUT_COLORS[kind] && object.material !== MAT.windowGlass && object.material.visible !== false && object.geometry.attributes.position) {
                const { attributes: { position }, index } = object.geometry, points = Array.from({ length: position.count }, (_, i) => flat(position, i, object.matrixWorld));
                if (points.some(p => p[2] > 0)) {
                    for (let i = 0; i < (index ? index.count : position.count); i++) triangles.push(...points[index ? index.getX(i) : i]);
                    const lines = new THREE.EdgesGeometry(object.geometry, 20), ends = lines.attributes.position;
                    for (let i = 0; i < ends.count; i += 2) {
                        const pair = [flat(ends, i, object.matrixWorld), flat(ends, i + 1, object.matrixWorld)];
                        edges.set(pair.map(p => p.slice(0, 2).map(c => c.toFixed(3)).join()).sort().join(' ') + pair[0][2].toFixed(2), pair);
                    }
                    lines.dispose();
                }
            }
            object.children.forEach(child => visit(child, kind));
        };
        visit(buildingGroup, null);
        return result.map(({ owner, ...cut }) => cut);
    }, true);
    const [u0, u1] = sectionSpan(section, housePoints(), 1.5), ys = triangles.filter((_, i) => i % 3 === 1);
    const range = ys.reduce((r, y) => [Math.min(r[0], y), Math.max(r[1], y)], [0, 0]);
    const behind = visibleEdges([...edges.values()], depthMap(triangles, { u0, u1, y0: range[0] - 0.1, y1: range[1] + 0.1 }));
    const measured = { frame, cuts, behind };
    printSections.set(section.id, measured);
    return measured;
}

function sectionDrawing(section) {
    const { frame, cuts, behind } = measureSection(section), flip = line => line.map(([u, y]) => [u, -y]), items = [];
    items.push({ type: 'lines', lines: behind.map(flip), width: 0.1, color: BEHIND_COLOR });
    for (const { color, fills, outline } of cuts) {
        const fill = PRINT_CUTS.get(color);
        items.push({ type: 'area', polygons: fills.map(f => [[f.u0, -f.b0], [f.u1, -f.b1], [f.u1, -f.t1], [f.u0, -f.t0]]), fill, color: fill, width: 0.05 });
        items.push({ type: 'lines', lines: outline.map(([p, q]) => [[p.u, -p.y], [q.u, -q.y]]), width: 0.25 });
    }
    const notes = printedNotes(items);
    addSectionNotes(section, frame, cuts, notes);
    if (printState.dimensions) items.push(...storedDimensions(section));
    return { title: `Przekrój ${section.name}–${section.name}`, items, pad: { left: 5, right: notes.labelWidth + 3, top: 5, bottom: 5 } };
}

/** Opisy przekroju lub elewacji na arkuszu (y w górę zamienia się na y w dół kartki). labelWidth to miejsce w mm na opisy poziomów z prawej. */
function printedNotes(items) {
    const notes = {
        labelWidth: 0,
        gap: Math.max(0.32, 0.0031 * printState.scale),
        text: (text, { u, y, align = 0, width = null }) => {
            if (align) notes.labelWidth = Math.max(notes.labelWidth, text.length * 1.3);
            items.push({ type: 'text', x: u, y: -y, rows: [text], size: 2.3, anchor: align ? 'start' : 'middle', shift: [align ? 1 : 0, 0], maxWidth: width });
        },
        lines: (segments, color, { dashed = false } = {}) => items.push({ type: 'lines', lines: segments.map(s => s.map(p => [p.u, -p.y])), width: 0.13, color: hexColor(color), dash: dashed ? [1.2, 0.8] : null }),
        dimension: (a, b) => items.push({ type: 'dimension', a: [a.u, -a.y], b: [b.u, -b.y], offset: 0 })
    };
    return notes;
}

// ---- Elewacje i widoki 3D ----
// Elewacja to przekrój, którego płaszczyzna stoi przed domem: krawędzie liczy depthMap jak w przekroju,
// a kolory wykończeń rysuje karta graficzna kamerą ortogonalną z płaskimi materiałami.

const ELEVATION_KINDS = new Set([...Object.keys(CUT_COLORS).filter(kind => kind !== 'FURNITURE' && kind !== 'FOUNDATION'), 'CLADDING']); // dom bez mebli, ogrodu i instalacji
const ELEVATION_PX = 120; // pikseli na metr w obrazie kolorów
const VIEW_FOV = 35, VIEW_ASPECT = 1.4, VIEW_WIDTH = 1680; // widoki 3D

/** Prostokąt domu na rzucie albo null, gdy nie ma ścian. */
function houseBox() {
    if (!projectData.floors.some(f => f.walls.length)) return null;
    const points = housePoints(), xs = points.map(p => p.x), zs = points.map(p => p.z);
    return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** Siatki brył domu widoczne z zewnątrz: visit(mesh). */
function eachHouseMesh(visit) {
    const walk = (object, kind) => {
        if (object === roofPlanGroup || object.userData.isPlanMark || object.userData.isCut || !object.visible || object.layers.mask === 0) return;
        kind = object.userData.kind || kind;
        if (object.isMesh && ELEVATION_KINDS.has(kind) && object.material.visible !== false && object.geometry.attributes.position) visit(object);
        object.children.forEach(child => walk(child, kind));
    };
    walk(buildingGroup, null);
}

/** Klatka z głównego renderera w podanym rozmiarze. Cel renderowania pominąłby mapowanie tonów, więc obraz bierze się z płótna zaraz po rysowaniu. */
function renderToImage(camera, width, height, type = 'image/png', quality = undefined) {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    try {
        limitLamps();
        renderer.render(scene, camera);
        return canvas.toDataURL(type, quality);
    } finally {
        renderSize = '';
        applyRenderSize();
        wakeRenderer();
    }
}

// ---- Zapisane widoki (projectData.views) i zrzut w wysokiej jakości ----
const round3 = v => Math.round(v * 1000) / 1000;

function currentView() {
    if (isWalkthroughFPP) return { mode: 'WALK', floor: projectData.activeFloorIndex, x: round3(fppState.pos.x), z: round3(fppState.pos.z), yaw: round3(fppState.yaw), pitch: round3(fppState.pitch) };
    if (is2DOrthoMode || isWallElevation2DMode) return null;
    return { mode: 'ORBIT', target: camOrbit.target.toArray().map(round3), distance: round3(camOrbit.distance), yaw: round3(camOrbit.yaw), pitch: round3(camOrbit.pitch) };
}

function showView(view) {
    if (view.mode === 'WALK') {
        const floorIdx = Math.min(projectData.floors.length - 1, Math.max(0, view.floor || 0));
        if (projectData.activeFloorIndex !== floorIdx) { projectData.activeFloorIndex = floorIdx; rebuildEntireScene(); }
        if (!isWalkthroughFPP) toggleWalkthroughFPP();
        fppState.pos.set(view.x, projectData.floors[floorIdx].elevationY, view.z);
        fppState.yaw = view.yaw;
        fppState.pitch = view.pitch;
    } else {
        if (isWalkthroughFPP) toggleWalkthroughFPP();
        is2DOrthoMode = false;
        isWallElevation2DMode = false;
        camOrbit.target.fromArray(view.target);
        Object.assign(camOrbit, { distance: view.distance, yaw: view.yaw, pitch: view.pitch });
        updateCameraTransform();
    }
    wakeRenderer();
}

// ---- Dziennik budowy (journal.js): wpisy z datą i zdjęciami przypięte do pomieszczeń ----
let journalMarksOn = false;  // znaczniki wpisów na rzucie, ustawienie widoku
let photoEntryId = null;     // wpis czekający na zdjęcie z okna wyboru pliku
const journalFilter = { kind: '', floorId: '' };

const todayText = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Miejsca do przypięcia: każde pomieszczenie każdego piętra oraz piętro jako całość. */
function journalPlaces() {
    return projectData.floors.flatMap((floor, i) => {
        const rooms = getRooms(i).filter(r => !r.unlisted), all = rooms.flatMap(r => r.outline);
        const centre = all.length ? { x: all.reduce((s, p) => s + p[0], 0) / all.length, z: all.reduce((s, p) => s + p[1], 0) / all.length } : { x: 0, z: 0 };
        return [
            { key: `${floor.id}|`, label: `${floor.name}: całe piętro`, floorId: floor.id, room: '', ...centre },
            ...rooms.map(r => { const p = labelPlace(r.outline) || { x: r.outline[0][0], z: r.outline[0][1] }; return { key: `${floor.id}|${r.name}`, label: `${floor.name}: ${r.name}`, floorId: floor.id, room: r.name, x: p.x, z: p.z }; })
        ];
    });
}

async function editJournalEntry(entry = null) {
    const places = journalPlaces(), activeFloor = getActiveFloor();
    const values = await askValues(entry ? 'Wpis w dzienniku budowy' : 'Nowy wpis w dzienniku budowy', [
        { id: 'date', label: 'Data (RRRR-MM-DD)', value: entry?.date || todayText(), type: 'text' },
        { id: 'kind', label: 'Rodzaj', value: entry?.kind || 'PROGRESS', options: Object.entries(JOURNAL_KINDS) },
        { id: 'place', label: 'Miejsce', value: entry ? `${entry.floorId}|${entry.room || ''}` : `${activeFloor.id}|`, options: places.map(p => [p.key, p.label]) },
        { id: 'text', label: 'Opis', value: entry?.text || '', type: 'text' }
    ]);
    if (!values) return;
    if (!isValidDate(values.date.trim())) { setTelemetry('Data wpisu w postaci RRRR-MM-DD, np. 2026-12-20.', true); return; }
    const place = places.find(p => p.key === values.place) || places[0];
    const fields = { date: values.date.trim(), kind: values.kind, text: values.text.trim().slice(0, 500), floorId: place.floorId, room: place.room, x: round3(place.x), z: round3(place.z) };
    executeWithUndo(entry ? 'Zmień wpis w dzienniku' : 'Nowy wpis w dzienniku', () => {
        if (entry) Object.assign(projectData.journal.find(e => e.id === entry.id), fields);
        else projectData.journal = [...(projectData.journal || []), { id: nextId('log'), ...fields, photos: [] }];
    });
    renderJournal();
}

function addJournalPhoto(id) {
    photoEntryId = id;
    postToHost({ type: 'OPEN_BLUEPRINT_IMAGE', purpose: 'PHOTO' });
}

/** Zdjęcie z hosta: zmniejszone do MAX_PHOTO i zapisane jako JPEG w wybranym wpisie. */
function onJournalPhoto(dataUrl) {
    const id = photoEntryId;
    photoEntryId = null;
    if (!id || !dataUrl) return;
    const img = new Image();
    img.onload = () => {
        const size = photoSize(img.naturalWidth, img.naturalHeight), canvas = document.createElement('canvas');
        Object.assign(canvas, size);
        canvas.getContext('2d').drawImage(img, 0, 0, size.width, size.height);
        const photo = { dataUrl: canvas.toDataURL('image/jpeg', 0.85) };
        executeWithUndo('Zdjęcie w dzienniku', () => { const e = projectData.journal?.find(x => x.id === id); if (e) e.photos = [...(e.photos || []), photo]; });
        renderJournal();
    };
    img.onerror = () => setTelemetry('Nie udało się odczytać zdjęcia.', true);
    img.src = dataUrl;
}

function showJournalPhoto(dataUrl) {
    const view = document.getElementById('journal-photo-view');
    view.querySelector('img').src = dataUrl;
    view.classList.add('show');
}

function renderJournal() {
    const box = document.getElementById('box-journal');
    if (!box) return;
    const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
    const journal = projectData.journal || [], floorName = id => projectData.floors.find(f => f.id === id)?.name || 'usunięte piętro';
    const kindSel = document.getElementById('sel-journal-kind'), floorSel = document.getElementById('sel-journal-floor');
    kindSel.replaceChildren(new Option('Wszystkie rodzaje', ''), ...Object.entries(JOURNAL_KINDS).map(([k, v]) => new Option(v, k)));
    floorSel.replaceChildren(new Option('Wszystkie piętra', ''), ...projectData.floors.map(f => new Option(f.name, f.id)));
    kindSel.value = journalFilter.kind; floorSel.value = journalFilter.floorId;
    const entries = sortedEntries(journal, { kind: journalFilter.kind || null, floorId: journalFilter.floorId || null }), summary = journalSummary(journal);
    const parts = [el('p', journal.length ? `Wpisów: ${journal.length}${summary.openDefects ? `, otwarte usterki: ${summary.openDefects} (do wpisu „Odbiór” w tym samym miejscu)` : ''}.` : 'Dziennik jest pusty. „Nowy wpis” dodaje wpis z datą, a „Zdjęcie” zdjęcie z dysku.')];
    for (const entry of entries) {
        const card = el('div', '', 'journal-entry'), head = el('div', '', 'journal-head');
        head.append(el('strong', formatDate(entry.date)), el('span', JOURNAL_KINDS[entry.kind] || entry.kind, `journal-kind kind-${entry.kind}`), el('span', `${floorName(entry.floorId)}${entry.room ? `: ${entry.room}` : ''}`));
        const actions = el('div', '', 'journal-actions');
        [['Pokaż', () => showJournalPlace(entry)], ['Zdjęcie', () => addJournalPhoto(entry.id)], ['Edytuj', () => editJournalEntry(entry)], ['Usuń', () => {
            executeWithUndo('Usuń wpis z dziennika', () => { projectData.journal = projectData.journal.filter(e => e.id !== entry.id); });
            renderJournal();
            setTelemetry('Usunięto wpis (Ctrl+Z przywraca).');
        }]].forEach(([text, action]) => { const b = el('button', text, 'cad-btn'); b.addEventListener('click', action); actions.append(b); });
        head.append(actions);
        card.append(head);
        if (entry.text) card.append(el('p', entry.text));
        if (entry.photos?.length) {
            const strip = el('div', '', 'journal-photos');
            entry.photos.forEach((photo, i) => {
                const img = el('img');
                img.src = photo.dataUrl;
                img.alt = `Zdjęcie ${i + 1}`;
                img.title = 'Kliknij, aby powiększyć';
                img.addEventListener('click', () => showJournalPhoto(photo.dataUrl));
                strip.append(img);
            });
            card.append(strip);
        }
        parts.push(card);
    }
    box.replaceChildren(...parts);
}

function showJournalPlace(entry) {
    const floorIdx = projectData.floors.findIndex(f => f.id === entry.floorId);
    if (floorIdx < 0) { setTelemetry('Piętro tego wpisu zostało usunięte.', true); return; }
    const room = entry.room && getRooms(floorIdx).find(r => r.name === entry.room);
    journalMarksOn = true;
    document.getElementById('cad-journal-dialog').classList.remove('show');
    showCheckPlace({ floorIdx, x: entry.x, z: entry.z, outline: room?.outline });
}

/** Znaczniki wpisów aktywnego piętra na rzucie: data najnowszego wpisu w miejscu i liczba wpisów. */
function addJournalMarks(floorIdx, floorGroup) {
    if (!journalMarksOn) return;
    const floorId = projectData.floors[floorIdx].id, groups = new Map();
    for (const e of sortedEntries(projectData.journal || [], { floorId })) {
        const key = `${e.x}|${e.z}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(e);
    }
    const placed = []; // znaczniki blisko siebie układane jeden pod drugim
    for (const list of groups.values()) {
        const first = list[0], label = roomLabelMaterial([`${JOURNAL_KINDS[first.kind] || ''} ${formatDate(first.date)}${list.length > 1 ? ` (+${list.length - 1})` : ''}`], false, first.kind === 'DEFECT' ? '#e03131' : '#0c8599');
        const sprite = new THREE.Sprite(label.material), scale = 0.2 / 44;
        const w = label.width * scale, h = label.height * scale;
        let z = first.z - 0.45;
        while (placed.some(q => Math.abs(q.x - first.x) < (q.w + w) / 2 && Math.abs(q.z - z) < (q.h + h) / 2)) z += h * 1.15;
        placed.push({ x: first.x, z, w, h });
        sprite.scale.set(w, h, 1);
        sprite.position.set(first.x, 0.14, z);
        sprite.renderOrder = 7;
        planOnlyLines.push(sprite);
        floorGroup.add(sprite);
    }
}

function initJournal() {
    document.getElementById('btn-journal').addEventListener('click', () => {
        closeAllDropdownMenus();
        journalMarksOn = true;
        renderJournal();
        rebuildEntireScene();
        document.getElementById('cad-journal-dialog').classList.add('show');
    });
    document.getElementById('btn-journal-add').addEventListener('click', () => editJournalEntry());
    document.getElementById('btn-journal-hide').addEventListener('click', () => { journalMarksOn = false; rebuildEntireScene(); setTelemetry('Ukryto znaczniki dziennika na rzucie.'); });
    document.getElementById('sel-journal-kind').addEventListener('change', e => { journalFilter.kind = e.target.value; renderJournal(); });
    document.getElementById('sel-journal-floor').addEventListener('change', e => { journalFilter.floorId = e.target.value; renderJournal(); });
    ['btn-close-journal-dialog', 'btn-done-journal-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => document.getElementById('cad-journal-dialog').classList.remove('show')));
    document.getElementById('journal-photo-view').addEventListener('click', e => e.currentTarget.classList.remove('show'));
}

// ---- Warianty projektu (variants.js): kopie budynku w jednym pliku, przełączanie z cofaniem ----
function renderVariants() {
    const select = document.getElementById('sel-variant'), list = variantList(projectData), active = activeVariantId(projectData);
    select.replaceChildren(...list.map(v => new Option(v.name, v.id)));
    select.value = active;
    document.getElementById('btn-delete-variant').disabled = list.length < 2;
}

async function addProjectVariant() {
    const values = await askValues('Nowy wariant (kopia bieżącego)', [{ id: 'name', label: 'Nazwa wariantu', value: `Wariant ${variantList(projectData).length + 1}`, type: 'text' }]);
    const name = values?.name?.trim().slice(0, 60);
    if (!name) return;
    executeWithUndo(`Nowy wariant: ${name}`, () => { projectData = addVariant(projectData, name); });
    setTelemetry(`Utworzono wariant „${name}” jako kopię. Zmiany od teraz dotyczą tylko jego.`);
}

function changeVariant(id) {
    const target = variantList(projectData).find(v => v.id === id);
    if (!target || id === activeVariantId(projectData)) return;
    setSelection([]);
    executeWithUndo(`Wariant: ${target.name}`, () => { projectData = switchVariant(projectData, id); });
    setTelemetry(`Bieżący wariant: ${target.name}.`);
}

async function renameProjectVariant() {
    const id = activeVariantId(projectData), current = variantList(projectData).find(v => v.id === id);
    const values = await askValues('Nazwa wariantu', [{ id: 'name', label: 'Nazwa', value: current.name, type: 'text' }]);
    const name = values?.name?.trim().slice(0, 60);
    if (!name || name === current.name) return;
    executeWithUndo('Zmień nazwę wariantu', () => { projectData = renameVariant(projectData, id, name); });
}

async function deleteProjectVariant() {
    const others = variantList(projectData).filter(v => v.id !== activeVariantId(projectData));
    if (!others.length) return;
    const values = await askValues('Usuń wariant (bieżącego nie można)', [{ id: 'id', label: 'Wariant', value: others[0].id, options: others.map(v => [v.id, v.name]) }]);
    if (!values) return;
    const name = others.find(v => v.id === values.id).name;
    executeWithUndo(`Usuń wariant: ${name}`, () => { projectData = removeVariant(projectData, values.id); });
    setTelemetry(`Usunięto wariant „${name}” (Ctrl+Z przywraca).`);
}

/** Statystyki każdego wariantu: scena jest na chwilę przebudowywana dla każdego, potem wraca bieżący. */
function compareVariants() {
    const original = projectData, columns = [];
    try {
        for (const v of variantProjects(original)) {
            projectData = v.project;
            rebuildEntireScene();
            columns.push({ name: v.name + (v.active ? ' (bieżący)' : ''), rows: houseRows(getBuildingStats().house) });
        }
    } finally {
        projectData = original;
        rebuildEntireScene();
    }
    const labels = [...new Set(columns.flatMap(c => c.rows.map(r => r[0])))];
    const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
    const table = el('table'), head = el('tr');
    head.append(el('th', ''), ...columns.map(c => el('th', c.name)));
    table.append(head);
    for (const label of labels) {
        const cells = columns.map(c => { const r = c.rows.find(x => x[0] === label); return r ? `${r[1]} ${r[2]}` : '–'; });
        const row = el('tr'), differs = new Set(cells).size > 1;
        row.append(el('td', label), ...cells.map(text => el('td', text, differs ? 'diff' : '')));
        table.append(row);
    }
    const note = el('p', columns.length < 2 ? 'Projekt ma jeden wariant. Utwórz drugi przyciskiem „Nowy”.' : 'Na żółto wiersze, którymi warianty się różnią.');
    note.style.cssText = 'font-size:12px;color:#adb5bd;margin:8px 6px;';
    document.getElementById('box-variants').replaceChildren(table, note);
    document.getElementById('cad-variants-dialog').classList.add('show');
}

function initVariants() {
    document.getElementById('sel-variant').addEventListener('change', e => changeVariant(e.target.value));
    document.getElementById('btn-add-variant').addEventListener('click', addProjectVariant);
    document.getElementById('btn-rename-variant').addEventListener('click', renameProjectVariant);
    document.getElementById('btn-delete-variant').addEventListener('click', deleteProjectVariant);
    document.getElementById('btn-compare-variants').addEventListener('click', compareVariants);
    ['btn-close-variants-dialog', 'btn-done-variants-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => document.getElementById('cad-variants-dialog').classList.remove('show')));
}

function renderSavedViews() {
    const select = document.getElementById('sel-saved-view'), views = projectData.views || [];
    select.replaceChildren(new Option(views.length ? 'Zapisane widoki…' : 'Brak zapisanych widoków', ''), ...views.map(v => new Option(`${v.name}${v.mode === 'WALK' ? ' (spacer)' : ''}`, v.id)));
    document.getElementById('btn-delete-view').disabled = !views.length;
}

async function saveView() {
    const view = currentView();
    if (!view) { setTelemetry('Widok zapisuje się w 3D albo w spacerze, nie w rzucie ani przekroju.', true); return; }
    const values = await askValues('Zapisz widok', [{ id: 'name', label: 'Nazwa widoku', value: `Widok ${(projectData.views || []).length + 1}`, type: 'text' }]);
    const name = values?.name;
    if (!name?.trim()) return;
    executeWithUndo(`Zapisz widok: ${name.trim()}`, () => { projectData.views = [...(projectData.views || []), { id: `view_${Date.now().toString(36)}`, name: name.trim().slice(0, 60), ...view }]; });
    renderSavedViews();
    setTelemetry(`Dodano widok „${name.trim()}”. Zapisz projekt (Ctrl+S), żeby został na stałe.`);
}

function initSavedViews() {
    const select = document.getElementById('sel-saved-view');
    select.addEventListener('change', () => {
        const view = (projectData.views || []).find(v => v.id === select.value);
        if (view) { showView(view); setTelemetry(`Widok: ${view.name}`); }
    });
    document.getElementById('btn-save-view').addEventListener('click', saveView);
    document.getElementById('btn-delete-view').addEventListener('click', () => {
        const view = (projectData.views || []).find(v => v.id === select.value);
        if (!view) { setTelemetry('Wybierz z listy widok do usunięcia.', true); return; }
        executeWithUndo(`Usuń widok: ${view.name}`, () => { projectData.views = projectData.views.filter(v => v !== view); });
        renderSavedViews();
    });
    document.getElementById('btn-hq-shot').addEventListener('click', highQualityShot);
    document.getElementById('btn-panorama').addEventListener('click', panoramaShot);
    document.getElementById('btn-flythrough').addEventListener('click', flyThrough);
    document.getElementById('btn-light-scenes').addEventListener('click', lightScenes);
    document.getElementById('btn-mep-lamp').addEventListener('click', editLamp);
    document.getElementById('btn-export-dxf').addEventListener('click', exportDxf);
    document.getElementById('btn-export-glb').addEventListener('click', () => exportModel('glb'));
    document.getElementById('btn-export-usdz').addEventListener('click', exportUsdz);
    document.getElementById('btn-export-obj').addEventListener('click', () => exportModel('obj'));
    renderSavedViews();
}

// ---- Eksport: rzut DXF, model GLB i OBJ ----
function exportDxf() {
    const floorIdx = projectData.activeFloorIndex, floor = projectData.floors[floorIdx];
    const text = toDxf(planDrawing(floorIdx).items, { scale: printState.scale });
    postToHost({ type: 'SAVE_FILE', ext: 'dxf', name: `${projectData.name || 'Dom'} ${floor.name}`, text });
}

const toBase64 = buffer => {
    const bytes = new Uint8Array(buffer);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
};

/** Widoczne siatki domu w układzie świata, z kolorem materiału, rodzajem elementu i kondygnacją; siatki z kilkoma materiałami dzielone na grupy. */
function collectModelMeshes() {
    const sheets = [groundBlueprintMesh, raisedBlueprintMesh, siteMapMesh]; // podkłady rysunkowe nie są częścią domu
    const pictures = new Map(), pictureOf = ({ map, userData: { picture } }) => {
        if (!map || !picture) return null;
        if (!pictures.has(picture.key)) {
            const url = picture.url();
            pictures.set(picture.key, /^data:image\/jpeg;base64,/.test(url) ? { key: picture.key, bytes: Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0)) } : null);
        }
        return pictures.get(picture.key);
    };
    const ownerValue = (o, key) => { for (let p = o; p; p = p.parent) if (p.userData?.[key] !== undefined) return p.userData[key]; return null; };
    const out = [], normalMatrix = new THREE.Matrix3(), m = new THREE.Matrix4(), v = new THREE.Vector3();
    const isShown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    buildingGroup.traverse(obj => {
        if (!obj.isMesh || sheets.includes(obj) || !isShown(obj) || !obj.layers.test(perspCamera.layers) || !obj.geometry?.attributes?.position) return;
        const geometry = obj.geometry, pos = geometry.attributes.position, nor = geometry.attributes.normal, index = geometry.index;
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        const groups = Array.isArray(obj.material) && geometry.groups.length ? geometry.groups : [{ start: 0, count: index ? index.count : pos.count, materialIndex: 0 }];
        const instances = obj.isInstancedMesh ? obj.count : 1;
        for (let k = 0; k < instances; k++) {
            if (obj.isInstancedMesh) { obj.getMatrixAt(k, m); m.premultiply(obj.matrixWorld); } else m.copy(obj.matrixWorld);
            normalMatrix.getNormalMatrix(m);
            for (const g of groups) {
                const material = materials[g.materialIndex ?? 0];
                if (!material || material.visible === false || material.opacity === 0) continue;
                const count = Math.min(g.count, (index ? index.count : pos.count) - g.start);
                if (count < 3) continue;
                const positions = new Float32Array(count * 3), normals = nor ? new Float32Array(count * 3) : null;
                const uv = geometry.attributes.uv, texture = uv && pictureOf(material), uvs = texture ? new Float32Array(count * 2) : null;
                for (let i = 0; i < count; i++) {
                    const src = index ? index.getX(g.start + i) : g.start + i;
                    v.fromBufferAttribute(pos, src).applyMatrix4(m).toArray(positions, i * 3);
                    if (uvs) uvs.set([uv.getX(src) * material.map.repeat.x, uv.getY(src) * material.map.repeat.y], i * 2);
                    if (normals) v.fromBufferAttribute(nor, src).applyMatrix3(normalMatrix).normalize().toArray(normals, i * 3);
                }
                const tint = (material.map && material.userData.plainColor) || material.color;
                const color = tint ? [tint.r, tint.g, tint.b].map(c => Math.max(0, Math.min(1, c))) : [0.7, 0.7, 0.7];
                out.push({ name: obj.userData?.kind || obj.name || 'element', kind: ownerValue(obj, 'kind'), storey: ownerValue(obj, 'storey'), positions, normals, ...(texture && { texture, uvs }), color, opacity: material.transparent ? material.opacity : 1 });
            }
        }
    });
    return out;
}

function exportModel(ext) {
    setTelemetry('Przygotowuję model…');
    const meshes = withWholeHouse(() => collectModelMeshes(), false, true), name = projectData.name || 'Dom';
    if (ext === 'glb') postToHost({ type: 'SAVE_FILE', ext, name, base64: toBase64(meshesToGlb(meshes)) });
    else {
        const { obj, mtl } = meshesToObj(meshes, `${name.replace(/[\\/:*?"<>|]/g, '_')}.mtl`);
        postToHost({ type: 'SAVE_FILE', ext, name, text: obj, extra: [{ ext: 'mtl', text: mtl }] });
    }
}

const INSTALLATION_KINDS = ['MEP', 'CEILING_LIGHT', 'HEATING_FIELD'], GHOST_KINDS = { WALL: 0.14, SLAB: 0.3, FLOOR: 0.3, STAIR: 0.3 }; // przezroczyste tło instalacji

/** Model do AR Quick Look na iPhonie: cały dom, kondygnacja bez dachu albo instalacje w przezroczystych ścianach. */
async function exportUsdz() {
    const values = await askValues('Model AR na iPhone (USDZ)', [
        { id: 'part', label: 'Część domu', value: 'house', options: [['house', 'cały dom'], ...projectData.floors.map((f, i) => [String(i), `${f.name} (bez dachu)`])] },
        { id: 'content', label: 'Zawartość', value: 'all', options: [['all', 'dom z meblami i instalacjami'], ['mep', 'instalacje w przezroczystych ścianach']] },
        { id: 'scale', label: 'Skala', value: '1', options: [['1', '1:1 (na budowie)'], ['0.05', 'makieta 1:20'], ['0.02', 'makieta 1:50'], ['0.01', 'makieta 1:100']] }
    ]);
    if (!values) return;
    setTelemetry('Przygotowuję model AR…');
    await new Promise(r => setTimeout(r, 30));
    const storey = values.part === 'house' ? null : Number(values.part), scale = Number(values.scale);
    let meshes = withWholeHouse(() => collectModelMeshes(), false, true);
    if (storey !== null) meshes = meshes.filter(m => m.storey === storey);
    if (values.content === 'mep') {
        if (!meshes.some(m => INSTALLATION_KINDS.includes(m.kind))) { setTelemetry('W tej części domu nie ma punktów instalacji.', true); return; }
        meshes = meshes.filter(m => INSTALLATION_KINDS.includes(m.kind) || GHOST_KINDS[m.kind]).map(m => GHOST_KINDS[m.kind] ? { ...m, texture: null, opacity: Math.min(m.opacity, GHOST_KINDS[m.kind]) } : m);
    }
    if (!meshes.length) { setTelemetry('Ta część domu jest pusta.', true); return; }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const { positions: p } of meshes) for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < min[k]) min[k] = p[i]; if (p[i] > max[k]) max[k] = p[i]; }
    // W skali 1:1 podłoga modelu leży na prawdziwej podłodze (albo na terenie), makieta stoi na stole spodem
    const level = scale < 1 ? min[1] : storey === null ? groundLevel(projectData) : projectData.floors[storey].elevationY;
    const bytes = meshesToUsdz(meshes, { scale, origin: [(min[0] + max[0]) / 2, level, (min[2] + max[2]) / 2] });
    const part = storey === null ? '' : `_${projectData.floors[storey].name}`, what = values.content === 'mep' ? '_instalacje' : '';
    postToHost({ type: 'SAVE_FILE', ext: 'usdz', name: `${projectData.name || 'Dom'}${part}${what}_AR`, base64: toBase64(bytes) });
    setTelemetry(`Model AR gotowy (${(bytes.length / 1e6).toFixed(1).replace('.', ',')} MB). Wyślij plik na iPhone'a i otwórz go w aplikacji Pliki.`);
}

/** Okluzja z głębi sceny (occlusion.js): render rysuje na płótnie szary obraz, przez który mnoży się klatkę zrzutu. */
function occlusionPass(width, height) {
    const target = new THREE.WebGLRenderTarget(width, height, { depthTexture: new THREE.DepthTexture(width, height, THREE.UnsignedIntType) });
    const material = new THREE.ShaderMaterial({
        vertexShader: OCCLUSION_VERTEX, fragmentShader: OCCLUSION_FRAGMENT, depthTest: false, depthWrite: false, toneMapped: false,
        uniforms: {
            tDepth: { value: target.depthTexture }, projection: { value: new THREE.Matrix4() }, unprojection: { value: new THREE.Matrix4() },
            texel: { value: new THREE.Vector2(1 / width, 1 / height) }, kernel: { value: [] }, seed: { value: 0 },
            radius: { value: OCCLUSION.radius }, strength: { value: OCCLUSION.strength }
        }
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), stage = new THREE.Scene(), flat = new THREE.Camera();
    quad.frustumCulled = false;
    stage.add(quad);
    return {
        render(camera, frame) {
            renderer.setRenderTarget(target);
            renderer.render(scene, camera);
            renderer.setRenderTarget(null);
            const { uniforms } = material;
            uniforms.projection.value.copy(camera.projectionMatrix);
            uniforms.unprojection.value.copy(camera.projectionMatrixInverse);
            uniforms.kernel.value = hemisphereKernel(OCCLUSION.samples, frame).map(v => new THREE.Vector3(...v));
            uniforms.seed.value = frame;
            renderer.render(stage, flat);
        },
        dispose() { target.depthTexture.dispose(); target.dispose(); quad.geometry.dispose(); material.dispose(); }
    };
}

// ---- Przelot kamery (flythrough.js): wokół domu albo przez zapisane miejsca ze spaceru, z nagraniem filmu ----
const FILM = { fps: 30, bitrate: 10e6, maxSeconds: 90 };
const FILM_TYPES = [['video/mp4;codecs=avc1.640028', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm', 'webm']];
let flight = null; // { path, isWalk, doors, elapsed, recorder?, finish }

async function flyThrough() {
    const stops = (projectData.views || []).filter(v => v.mode === 'WALK' && projectData.floors[v.floor || 0]);
    const values = await askValues('Przelot kamery', [
        { id: 'kind', label: 'Tor', value: stops.length > 1 ? 'walk' : 'orbit', options: [
            ['orbit', 'Obrót wokół domu (od bieżącego widoku 3D)'], ...(stops.length > 1 ? [['walk', `Przez zapisane miejsca ze spaceru (${stops.length})`]] : [])
        ] },
        { id: 'action', label: 'Co zrobić', value: 'record', options: [['record', 'Nagraj film'], ['preview', 'Tylko pokaż']] },
        { id: 'speed', label: 'Tempo', value: 'normal', options: [['slow', 'wolne'], ['normal', 'zwykłe'], ['fast', 'szybkie']] },
        { id: 'size', label: 'Rozmiar filmu', value: '1920', options: [['1280', '1280 × 720'], ['1920', '1920 × 1080 (Full HD)']] }
    ]);
    if (!values) return;
    const isWalk = values.kind === 'walk', pace = { slow: 0.65, normal: 1, fast: 1.6 }[values.speed];
    const path = isWalk
        ? flightPath(stops.map(v => ({ x: v.x, y: projectData.floors[v.floor || 0].elevationY, z: v.z, yaw: v.yaw, pitch: v.pitch })), { speed: 1.2 * pace, turnSpeed: 0.9 * pace })
        : orbitPath({ target: camOrbit.target.toArray(), distance: camOrbit.distance, yaw: camOrbit.yaw, pitch: camOrbit.pitch }, { duration: 20 / pace });
    if (path.duration > FILM.maxSeconds) { setTelemetry(`Przelot trwałby ${Math.round(path.duration)} s, a film może mieć najwyżej ${FILM.maxSeconds} s. Wybierz szybsze tempo albo usuń część zapisanych widoków.`, true); return; }
    if (selectionList().length) setSelection([]);
    showView(isWalk ? stops[0] : { mode: 'ORBIT', target: camOrbit.target.toArray(), distance: camOrbit.distance, yaw: camOrbit.yaw, pitch: camOrbit.pitch });
    rebuildEntireScene();
    await new Promise(r => setTimeout(r, 400)); // pierwsza klatka po przebudowie trwa dłużej
    startFlight(path, isWalk, values.action === 'record' ? Number(values.size) : 0);
}

/** Drzwi i bramy na torze, z czasem, w którym kamera je mija. */
function doorsOnPath(path) {
    const doors = [], box = new THREE.Box3(), at = new THREE.Vector3();
    for (const state of animatedDoors) {
        if (!state.passage || state.isOpen) continue;
        box.setFromObject(state.passage).getCenter(at);
        for (let t = 0; t <= path.duration; t += 0.1) {
            const p = path.at(t);
            if (Math.hypot(p.x - at.x, p.z - at.z) > 0.7 || at.y < p.y || at.y > p.y + 2.5) continue;
            doors.push({ state, from: t - 2.5 });
            break;
        }
    }
    return doors;
}

function startFlight(path, isWalk, width) {
    flight = { path, isWalk, doors: isWalk ? doorsOnPath(path) : [], elapsed: 0, isCancelled: false };
    if (!width) { setTelemetry(`Przelot: ${Math.round(path.duration)} s. Esc przerywa.`); wakeRenderer(); return; }
    const [mimeType, ext] = FILM_TYPES.find(([type]) => window.MediaRecorder?.isTypeSupported(type)) || [];
    if (!mimeType) { flight = null; setTelemetry('Ten komputer nie ma kodeka do nagrania filmu.', true); return; }
    flight.height = width * 9 / 16;
    renderer.setPixelRatio(1);
    renderer.setSize(width, flight.height, false);
    perspCamera.aspect = 16 / 9;
    perspCamera.updateProjectionMatrix();
    const chunks = [], stream = canvas.captureStream(FILM.fps), recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: FILM.bitrate }), current = flight;
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = () => { current.isCancelled = true; setTelemetry('Nagranie filmu się nie udało.', true); endFlight(); };
    recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        if (current.isCancelled) return;
        const base64 = await new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
            reader.readAsDataURL(new Blob(chunks, { type: ext === 'mp4' ? 'video/mp4' : 'video/webm' })); // bez kodeków w nazwie: mają przecinki
        });
        setTelemetry('Film gotowy. Wybierz miejsce zapisu.');
        postToHost({ type: 'SAVE_FILE', ext, name: `${projectData.name || 'Dom'}_przelot`, base64 });
    };
    flight.recorder = recorder;
    recorder.start(1000);
    setTelemetry(`Nagrywam przelot: ${Math.round(path.duration)} s. Obraz jest na ten czas w proporcji filmu. Esc przerywa.`);
    wakeRenderer();
}

function moveFlight(dt) {
    flight.elapsed += dt;
    const { path, elapsed, isWalk } = flight, at = path.at(Math.min(elapsed, path.duration));
    if (isWalk) {
        for (const door of flight.doors) {
            if (door.isDone || elapsed < door.from) continue;
            door.isDone = true;
            if (!door.state.isOpen) door.state.passage.userData.interactable.interact();
        }
        fppState.pos.set(at.x, at.y, at.z);
        fppState.yaw = at.yaw;
        fppState.pitch = at.pitch;
        updateWalkthroughLight(dt);
        perspCamera.position.set(at.x, at.y + eyeHeightAt(fppState.pos), at.z);
        perspCamera.quaternion.setFromEuler(new THREE.Euler(at.pitch, at.yaw, 0, 'YXZ'));
        perspCamera.updateMatrixWorld();
    } else {
        camOrbit.target.fromArray(at.target);
        Object.assign(camOrbit, { distance: at.distance, yaw: at.yaw, pitch: at.pitch });
        updateCameraTransform();
        if (flight.recorder && perspCamera.aspect !== 16 / 9) { perspCamera.aspect = 16 / 9; perspCamera.updateProjectionMatrix(); }
    }
    wakeRenderer();
}

function endFlight(isCancelled = false) {
    if (!flight) return;
    const { recorder, doors } = flight;
    flight.isCancelled ||= isCancelled;
    flight = null;
    for (const { state, isDone } of doors) if (isDone && state.isOpen) state.passage.userData.interactable.interact();
    if (recorder) {
        if (recorder.state !== 'inactive') recorder.stop();
        renderSize = '';
        perspCamera.aspect = window.innerWidth / window.innerHeight;
        perspCamera.updateProjectionMatrix();
        applyRenderSize();
    }
    walkSolids = null;
    setTelemetry(isCancelled ? 'Przelot przerwany.' : recorder ? 'Zapisuję film…' : 'Koniec przelotu.');
    wakeRenderer();
}
window.addEventListener('keydown', e => {
    if (!flight) return;
    e.preventDefault();
    e.stopImmediatePropagation(); // w trakcie przelotu klawisze nie ruszają projektu
    if (e.key === 'Escape') endFlight(true);
}, true);

/** Obraz w podwójnej rozdzielczości z dokładniejszą mapą cieni, zmniejszony do zadanego rozmiaru (wygładzone krawędzie). */
async function highQualityShot() {
    if (is2DOrthoMode || isWallElevation2DMode) { setTelemetry('Zrzut HQ robi się w widoku 3D albo w spacerze.', true); return; }
    const screen = [window.innerWidth, window.innerHeight].map(v => Math.round(v * (window.devicePixelRatio || 1)));
    const values = await askValues('Zrzut w wysokiej jakości', [
        { id: 'frames', label: 'Jakość', value: '16', options: [['1', 'jedna klatka (szybko)'], ['16', '16 klatek: gładkie krawędzie i miękkie cienie'], ['32', '32 klatki (wolniej)']] },
        { id: 'occlusion', label: 'Przyciemnione kąty i styki (tylko wiele klatek)', value: 'yes', options: [['yes', 'tak'], ['no', 'nie']] },
        { id: 'size', label: 'Rozmiar', value: '1920', options: [['1920', '1920 × 1080 (Full HD)'], ['2560', '2560 × 1440'], ['3840', '3840 × 2160 (4K)'], ['screen', `jak ekran (${screen[0]} × ${screen[1]})`]] }
    ]);
    if (!values) return;
    const hasOcclusion = values.occlusion === 'yes' && Number(values.frames) > 1;
    const [width, height] = values.size === 'screen' ? screen : [Number(values.size), Math.round(Number(values.size) * 9 / 16)];
    const limit = Math.min(renderer.capabilities.maxTextureSize, 8192), scale = Math.max(1, Math.min(2, limit / width, limit / height));
    setTelemetry('Liczę zrzut w wysokiej jakości…');
    await new Promise(r => setTimeout(r, 30));
    const camera = activeCamera, aspect = camera.aspect, shadow = sunLight.shadow, oldSize = shadow.mapSize.x, frames = Number(values.frames) || 1;
    const setShadow = size => { shadow.mapSize.set(size, size); shadow.map?.dispose(); shadow.map = null; invalidateShadows(); };
    const sunAt = sunLight.position.clone(), reach = sunAt.distanceTo(sunLight.target.position) * 0.012; // tarcza słońca ~0,7° daje półcień
    const fullW = Math.round(width * scale), fullH = Math.round(height * scale);
    let big, occlusion = null;
    try {
        if (hasOcclusion) occlusion = occlusionPass(width, height);
        setShadow(Math.min(8192, renderer.capabilities.maxTextureSize, 4096));
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(1);
        renderer.setSize(fullW, fullH, false);
        limitLamps();
        big = document.createElement('canvas');
        big.width = width; big.height = height;
        const ctx = big.getContext('2d', { willReadFrequently: frames > 1 });
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const sum = frames > 1 ? new Float32Array(width * height * 4) : null;
        for (let i = 0; i < frames; i++) {
            if (frames > 1) {
                // Przesunięcie kamery o ułamek piksela (sekwencja Haltona) i słońca w obrębie jego tarczy
                const halton = (n, b) => { let f = 1, r = 0; for (; n > 0; n = Math.floor(n / b)) { f /= b; r += f * (n % b); } return r; };
                camera.setViewOffset(fullW, fullH, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, fullW, fullH);
                const angle = i * 2.399963, radius = reach * Math.sqrt((i + 0.5) / frames);
                sunLight.position.set(sunAt.x + Math.cos(angle) * radius, sunAt.y, sunAt.z + Math.sin(angle) * radius);
                invalidateShadows();
            }
            renderer.render(scene, camera);
            ctx.drawImage(canvas, 0, 0, width, height); // czytane zaraz po render, jak w renderToImage
            if (!sum) break;
            if (occlusion) {
                occlusion.render(camera, i);
                ctx.globalCompositeOperation = 'multiply';
                ctx.drawImage(canvas, 0, 0, width, height);
                ctx.globalCompositeOperation = 'source-over';
            }
            const data = ctx.getImageData(0, 0, width, height).data;
            for (let k = 0; k < data.length; k++) sum[k] += data[k];
            if (i % 4 === 3) { setTelemetry(`Liczę zrzut w wysokiej jakości… klatka ${i + 1} z ${frames}`); await new Promise(r => setTimeout(r, 0)); }
        }
        if (sum) {
            const image = ctx.createImageData(width, height);
            for (let k = 0; k < sum.length; k++) image.data[k] = sum[k] / frames;
            ctx.putImageData(image, 0, 0);
        }
    } finally {
        occlusion?.dispose();
        camera.clearViewOffset();
        sunLight.position.copy(sunAt);
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        setShadow(oldSize);
        renderSize = '';
        applyRenderSize();
        wakeRenderer();
    }
    postToHost({ type: 'SAVE_IMAGE', name: `${projectData.name || 'Dom'}_widok`, dataUrl: big.toDataURL('image/png') });
}

/** Panorama 360° z miejsca kamery (najlepiej ze spaceru): sześć widoków sześcianu złożonych w obraz 2:1 do przeglądarek panoram. */
async function panoramaShot() {
    if (is2DOrthoMode || isWallElevation2DMode) { setTelemetry('Panoramę robi się w spacerze albo w widoku 3D.', true); return; }
    const values = await askValues('Panorama 360°', [
        { id: 'width', label: 'Szerokość obrazu', value: '4096', options: [['4096', '4096 × 2048'], ['6144', '6144 × 3072'], ['8192', '8192 × 4096 (wolno)']] }
    ]);
    if (!values) return;
    const width = Number(values.width), size = Math.min(renderer.capabilities.maxTextureSize, Math.round(width / 3));
    setTelemetry('Liczę panoramę 360°…');
    await new Promise(r => setTimeout(r, 30));
    const from = new THREE.Vector3(), direction = new THREE.Vector3();
    activeCamera.getWorldPosition(from);
    activeCamera.getWorldDirection(direction);
    const yaw = Math.atan2(-direction.x, -direction.z), cube = new THREE.PerspectiveCamera(90, 1, 0.05, activeCamera.far), faces = [];
    const face = document.createElement('canvas');
    face.width = face.height = size;
    const ctx = face.getContext('2d', { willReadFrequently: true });
    try {
        renderer.setPixelRatio(1);
        renderer.setSize(size, size, false);
        limitLamps();
        for (const { f, up } of CUBE_FACES) {
            cube.position.copy(from);
            cube.up.set(...up);
            cube.lookAt(from.x + f[0], from.y + f[1], from.z + f[2]);
            cube.updateMatrixWorld();
            renderer.render(scene, cube);
            ctx.drawImage(canvas, 0, 0);
            faces.push(ctx.getImageData(0, 0, size, size).data);
        }
    } finally {
        renderSize = '';
        applyRenderSize();
        wakeRenderer();
    }
    const out = document.createElement('canvas');
    out.width = width; out.height = width / 2;
    out.getContext('2d').putImageData(new ImageData(equirect(faces, size, width, yaw), width, width / 2), 0, 0);
    postToHost({ type: 'SAVE_IMAGE', name: `${projectData.name || 'Dom'}_panorama_360`, dataUrl: out.toDataURL('image/png') }); // host zapisuje tylko PNG
    setTelemetry('Panorama 360° gotowa: obraz 2:1 otworzysz w każdej przeglądarce panoram (np. w aplikacji zdjęć albo na stronie z widokiem 360°).');
}

/** Krawędzie i obraz kolorów czterech elewacji. Dom jest liczony raz dla wszystkich, bo każda przebudowa sceny trwa. */
function measureElevations(sides) {
    if (printSections.has('elevations')) return printSections.get('elevations');
    const meshes = [], v = new THREE.Vector3(), place = new THREE.Matrix4();
    const collect = (geometry, matrix, lines) => {
        const { attributes: { position }, index } = geometry, world = new Float32Array(position.count * 3);
        for (let i = 0; i < position.count; i++) v.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(world, i * 3);
        const order = index ? Array.from({ length: index.count }, (_, i) => index.getX(i)) : null;
        const ends = lines.attributes.position, edges = new Float32Array(ends.count * 3);
        for (let i = 0; i < ends.count; i++) v.fromBufferAttribute(ends, i).applyMatrix4(matrix).toArray(edges, i * 3);
        meshes.push({ world, order, count: index ? index.count : position.count, edges });
    };
    reliefInPlain = true; // okładziny, gzymsy i detale dają kreski na elewacji
    try {
        withWholeHouse(() => eachHouseMesh(mesh => {
            const lines = new THREE.EdgesGeometry(mesh.geometry, 20);
            if (mesh.isInstancedMesh) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, place); collect(mesh.geometry, place.premultiply(mesh.matrixWorld), lines); }
            else collect(mesh.geometry, mesh.matrixWorld, lines);
            lines.dispose();
        }), true, true);
    } finally {
        reliefInPlain = false;
    }

    const measured = new Map();
    for (const side of sides) {
        const frame = sectionFrame(side.section), triangles = [], found = new Map();
        const flat = (array, i) => { const p = toSection(frame, { x: array[i * 3], y: array[i * 3 + 1], z: array[i * 3 + 2] }); return [p.u, p.y, p.depth]; };
        for (const { world, order, count, edges } of meshes) {
            const points = Array.from({ length: world.length / 3 }, (_, i) => flat(world, i));
            for (let i = 0; i < count; i++) triangles.push(...points[order ? order[i] : i]);
            for (let i = 0; i < edges.length / 3; i += 2) {
                const pair = [flat(edges, i), flat(edges, i + 1)];
                found.set(pair.map(p => p.slice(0, 2).map(c => c.toFixed(3)).join()).sort().join(' ') + pair[0][2].toFixed(2), pair);
            }
        }
        if (!triangles.length) continue;
        const box = { u0: Infinity, u1: -Infinity, y0: Infinity, y1: -Infinity };
        for (let i = 0; i < triangles.length; i += 3) {
            box.u0 = Math.min(box.u0, triangles[i]); box.u1 = Math.max(box.u1, triangles[i]);
            box.y0 = Math.min(box.y0, triangles[i + 1]); box.y1 = Math.max(box.y1, triangles[i + 1]);
        }
        const lines = visibleEdges([...found.values()], depthMap(triangles, { u0: box.u0 - 0.1, u1: box.u1 + 0.1, y0: box.y0 - 0.1, y1: box.y1 + 0.1 }));
        measured.set(side.id, { frame, box, lines });
    }
    withWholeHouse(() => { for (const side of sides) if (measured.has(side.id)) measured.get(side.id).image = elevationImage(measured.get(side.id)); }, false, true);
    printSections.set('elevations', measured);
    return measured;
}

/** Dom w płaskich kolorach wykończeń, widziany prostopadle do elewacji; obraz obejmuje dokładnie box. */
function elevationImage({ frame, box: { u0, u1, y0, y1 } }) {
    const ppm = Math.min(ELEVATION_PX, 4096 / Math.max(u1 - u0, y1 - y0)), middle = fromSection(frame, { u: (u0 + u1) / 2, depth: -1 }), y = (y0 + y1) / 2;
    const camera = new THREE.OrthographicCamera(-(u1 - u0) / 2, (u1 - u0) / 2, (y1 - y0) / 2, -(y1 - y0) / 2, 0.01, 500);
    camera.position.set(middle.x, y, middle.z);
    camera.lookAt(middle.x + frame.look.x, y, middle.z + frame.look.z);
    camera.updateMatrixWorld();

    const flat = new Map(), glass = new THREE.MeshBasicMaterial({ color: 0xcfdde6, side: THREE.DoubleSide, toneMapped: false });
    const flatOf = material => {
        if (material === MAT.windowGlass) return glass;
        if (!flat.has(material)) flat.set(material, new THREE.MeshBasicMaterial({ color: material.color ? material.color.clone() : 0xdddddd, map: material.map || null, side: THREE.DoubleSide, toneMapped: false }));
        return flat.get(material);
    };
    const shown = new Set(), changed = [], hidden = scene.children.filter(c => c !== buildingGroup && c.visible), background = scene.background.clone();
    eachHouseMesh(mesh => shown.add(mesh));
    buildingGroup.traverse(o => {
        if (!o.material) return;
        changed.push([o, o.material, o.visible]);
        if (shown.has(o)) o.material = Array.isArray(o.material) ? o.material.map(flatOf) : flatOf(o.material);
        else o.visible = false;
    });
    hidden.forEach(c => { c.visible = false; });
    scene.background.setHex(0xffffff);
    try {
        return renderToImage(camera, Math.max(1, Math.round((u1 - u0) * ppm)), Math.max(1, Math.round((y1 - y0) * ppm)));
    } finally {
        changed.forEach(([o, material, visible]) => { o.material = material; o.visible = visible; });
        hidden.forEach(c => { c.visible = true; });
        scene.background.copy(background);
        [glass, ...flat.values()].forEach(m => m.dispose());
    }
}

/** Poziom terenu przy ścianie najbliższej patrzącemu, w miejscu u elewacji. */
function elevationGround(frame) {
    const fronts = houseOnGround().map(r => {
        const points = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([x, z]) => toSection(frame, { x, z }));
        return { u0: Math.min(...points.map(p => p.u)), u1: Math.max(...points.map(p => p.u)), depth: Math.min(...points.map(p => p.depth)) };
    });
    const depthAt = u => {
        const covering = fronts.filter(f => u >= f.u0 && u <= f.u1);
        if (covering.length) return Math.min(...covering.map(f => f.depth));
        const nearest = fronts.reduce((best, f) => { const d = Math.max(f.u0 - u, u - f.u1); return !best || d < best.d ? { d, f } : best; }, null);
        return nearest ? nearest.f.depth : 0;
    };
    return u => { const p = fromSection(frame, { u, depth: depthAt(u) - 0.05 }); return terrainAt(p.x, p.z); };
}

function elevationDrawing(side) {
    const measured = measureElevations(elevationSides(houseBox(), projectData.north ?? null, elevationOffset())).get(side.id), items = [], ink = '#1b1f27';
    if (!measured) return { title: side.title, items, pad: { left: 5, right: 5, top: 5, bottom: 5 } };
    const { frame, box, lines, image } = measured, groundAt = elevationGround(frame);
    items.push({ type: 'image', x: box.u0, y: -box.y1, width: box.u1 - box.u0, height: box.y1 - box.y0, href: image, opacity: 0.55 });
    items.push({ type: 'lines', lines: lines.map(line => line.map(([u, y]) => [u, -y])), width: 0.15, color: ink });

    // Grunt zasłania to, co jest pod linią terenu, i ma kreski jak w przekroju
    const from = box.u0 - 0.8, to = box.u1 + 0.8, n = Math.max(1, Math.ceil((to - from) / 0.25));
    const ground = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n).map(u => [u, -groundAt(u)]);
    const bottom = -Math.min(box.y0, ...ground.map(p => -p[1])) + 0.15;
    items.push({ type: 'area', polygons: [[...ground, [to, bottom], [from, bottom]]], fill: '#fff' });
    items.push({ type: 'lines', lines: [ground], width: 0.5, color: ink });
    items.push({ type: 'lines', lines: groundHatch([[from, to]], 0).map(([p, q]) => { const h = groundAt(q.u); return [[p.u, -(p.y + h)], [q.u, -h]]; }), width: 0.13, color: '#868e96' });

    const notes = printedNotes(items);
    addSectionLevels(side.section, notes, groundAt);
    const left = box.u0 - 1.1;
    items.push({ type: 'dimension', a: [left, -groundAt(box.u0)], b: [left, -box.y1], offset: 0 });
    return { title: side.title, items, pad: { left: 6, right: notes.labelWidth + 3, top: 5, bottom: 5 } };
}

/** Cztery widoki z narożników z całym domem, terenem i ogrodem, w słońcu z bieżącej daty i godziny. */
function measureViews() {
    if (printSections.has('views')) return printSections.get('views');
    const views = withWholeHouse(() => {
        const box = new THREE.Box3();
        eachHouseMesh(mesh => box.expandByObject(mesh));
        if (box.isEmpty()) return [];
        const extras = [raisedBlueprintMesh, groundBlueprintMesh, gridHelper].filter(o => o?.visible), background = scene.background.clone();
        extras.forEach(o => { o.visible = false; });
        if (!sky.layers.mask) scene.background.setHex(0xdfe8f0); // bez trawy i nieba tło jest jasne jak na rysunku
        try {
            return cornerViews({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z }, { y0: box.min.y, y1: box.max.y, north: projectData.north ?? null, fov: VIEW_FOV, aspect: VIEW_ASPECT }).map(view => {
                const camera = new THREE.PerspectiveCamera(view.fov, view.aspect, 0.1, 600);
                camera.position.set(view.position.x, view.position.y, view.position.z);
                camera.lookAt(view.target.x, view.target.y, view.target.z);
                camera.updateMatrixWorld();
                renderer.shadowMap.needsUpdate = true;
                return { title: view.title, aspect: view.aspect, href: renderToImage(camera, VIEW_WIDTH, Math.round(VIEW_WIDTH / view.aspect), 'image/jpeg', 0.92) };
            });
        } finally {
            extras.forEach(o => { o.visible = true; });
            scene.background.copy(background);
        }
    }, false, true);
    printSections.set('views', views);
    return views;
}

function viewsDrawing() {
    const [, month, day] = sunDate().split('-');
    return {
        title: `Widoki domu, słońce ${day}.${month} godz. ${formatHour(projectData.timeOfDayHours)}`, items: [], pad: { left: 0, right: 0, top: 0, bottom: 0 },
        pictures: measureViews().map(v => ({ href: v.href, aspect: v.aspect, caption: v.title }))
    };
}

// ---- Zestawienia: stolarka i karta wykończeń pomieszczeń ----
const allJoinery = () => projectData.floors.flatMap(floor => floor.walls.flatMap(wall => (wall.openings || []).map(o => ({ ...o, floor: floor.name }))));
const projectJoinery = () => joinerySchedule(allJoinery());

/** Symbole stolarki na rzucie, po stronie wnętrza domu (ściany działowe: po lewej stronie ściany). */
function joineryMarks(floorIdx) {
    const floor = projectData.floors[floorIdx], { marks } = projectJoinery(), outline = storeyOutline(floor);
    return floor.walls.flatMap(wall => {
        const d = wallDirection(wall), reach = wall.thickness / 2 + 0.32;
        return (wall.openings || []).filter(o => marks.has(o.id)).map(o => {
            const cx = wall.start.x + d.x * o.dist, cz = wall.start.z + d.z * o.dist;
            const side = outline.contains(cx + d.nx * reach, cz + d.nz * reach) ? 1 : -1;
            return { type: 'text', x: cx + d.nx * reach * side, y: cz + d.nz * reach * side, rows: [marks.get(o.id)], size: 2, bold: true, color: '#1b1f27', layer: 'STOLARKA' };
        });
    });
}

function joineryDrawing() {
    const { rows } = projectJoinery(), count = rows.reduce((s, r) => s + r.count, 0);
    return { title: `Zestawienie stolarki (${count} szt.)`, items: [], pad: { left: 0, right: 0, top: 0, bottom: 0 }, tables: [
        { title: 'Okna, drzwi i bramy (wymiary otworu w świetle muru)', columns: JOINERY_COLUMNS, rows: rows.length ? joineryTableRows(rows) : [['–', 'brak stolarki', '', '', '', '']] }
    ] };
}

function finishesDrawing() {
    const rows = projectData.floors.flatMap((floor, floorIdx) => getRooms(floorIdx).filter(r => !r.unlisted).map(room => {
        const set = roomInterior(floorIdx, room);
        const ceiling = set.drop > 0 ? `podwieszany −${Math.round(set.drop * 100)} cm${set.led ? ', wnęka LED' : ''}` : 'strop';
        const trims = [set.base > 0 && `przypodł. ${Math.round(set.base * 100)} cm`, set.crown > 0 && `sufit. ${Math.round(set.crown * 100)} cm`].filter(Boolean).join(', ') || '–';
        return [floor.name, room.number || '', room.name || 'pokój', formatArea(room.area), finishName(roomFinish(floorIdx, room, 'floors')), finishName(roomFinish(floorIdx, room, 'walls')), ceiling, trims];
    }));
    return { title: 'Karta wykończeń pomieszczeń', items: [], pad: { left: 0, right: 0, top: 0, bottom: 0 }, tables: [{
        title: 'Pomieszczenia', rows,
        columns: [{ name: 'Kondygnacja', width: 1.5 }, { name: 'Nr', width: 0.6 }, { name: 'Nazwa', width: 1.8 }, { name: 'Pow.', width: 1.1 }, { name: 'Podłoga', width: 3 }, { name: 'Ściany', width: 3 }, { name: 'Sufit', width: 1.9 }, { name: 'Listwy', width: 1.9 }]
    }] };
}

// ---- Ściana kuchni: widok z wymiarami szafek ----
const KITCHEN_MARKS = { kitchen_base: 'D', kitchen_drawers: 'S', kitchen_dishwasher: 'ZM', kitchen_fridge: 'L', kitchen_wall: 'G', kitchen_hood: 'OKAP', kitchen_filler: '' };

/** Lica ścian z zabudową kuchenną: meble kuchenne przypięte do ściany, pogrupowane po ścianie i stronie. */
function kitchenWalls() {
    return projectData.floors.flatMap(floor => {
        const groups = new Map();
        for (const f of floor.furnitures || []) {
            const wall = f.wallId && /^kitchen_/.test(f.assetId) && floor.walls.find(w => w.id === f.wallId);
            if (!wall) continue;
            const key = `${wall.id}:${Math.round(((f.rotY || 0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) * 100)}`;
            if (!groups.has(key)) groups.set(key, { floor, wall, rotY: f.rotY || 0, pieces: [] });
            groups.get(key).pieces.push(f);
        }
        return [...groups.values()].filter(g => g.pieces.some(f => /^kitchen_(base|drawers|dishwasher|fridge)$/.test(f.assetId)));
    }).map((g, i) => ({ ...g, key: `kitchen:${g.floor.id}:${g.wall.id}:${Math.round(g.rotY * 100)}`, number: i + 1 }));
}

/** Widok ściany kuchni z przodu (patrząc na ścianę): fronty, okna, łańcuchy wymiarów szafek dolnych i wiszących, wysokości. */
function kitchenWallDrawing({ floor, wall, rotY, pieces, number }) {
    const n = { x: Math.sin(rotY), z: Math.cos(rotY) }, a = { x: n.z, z: -n.x };
    const u = p => p.x * a.x + p.z * a.z, r3 = v => Math.round(v * 1000) / 1000;
    const boxes = pieces.map(f => {
        const size = f.customSize || CATALOG_ITEMS[f.assetId]?.size || { x: 0.6, y: 0.86, z: 0.6 }, c = u(f.pos);
        return { f, u0: r3(c - size.x / 2), u1: r3(c + size.x / 2), y0: f.pos.y || 0, y1: (f.pos.y || 0) + size.y };
    });
    const u0 = Math.min(...boxes.map(b => b.u0)), u1 = Math.max(...boxes.map(b => b.u1));
    const height = wall.height || floor.defaultHeight || 2.6, d = wallDirection(wall);
    const ink = '#1b1f27', thin = '#5c636e', items = [];
    const rect = (x0, x1, y0, y1) => [[[x0, -y0], [x1, -y0]], [[x1, -y0], [x1, -y1]], [[x1, -y1], [x0, -y1]], [[x0, -y1], [x0, -y0]]];
    const from = u0 - 0.3, to = u1 + 0.3;
    items.push({ type: 'lines', lines: [[[from, 0], [to, 0]]], width: 0.5, color: ink });
    items.push({ type: 'lines', lines: [[[from, -height], [to, -height]], [[from, 0], [from, -height]], [[to, 0], [to, -height]]], width: 0.13, color: thin, dash: [2, 1] });
    for (const op of wall.openings || []) { // okna i drzwi w ścianie za zabudową
        const c = u({ x: wall.start.x + d.x * op.dist, z: wall.start.z + d.z * op.dist });
        const o0 = Math.max(from, c - op.width / 2), o1 = Math.min(to, c + op.width / 2);
        if (o1 - o0 > 0.05) items.push({ type: 'lines', lines: rect(o0, o1, op.sill || 0, Math.min(height, (op.sill || 0) + op.height)), width: 0.25, color: '#4f7cac' });
    }
    const order = id => (/countertop|upstand|sink|hob/.test(id) ? 1 : 0); // blat i urządzenia w blacie na wierzchu
    for (const b of [...boxes].sort((p, q) => order(p.f.assetId) - order(q.f.assetId))) {
        const id = b.f.assetId, lines = rect(b.u0, b.u1, b.y0, b.y1);
        if (/^kitchen_(base|drawers|dishwasher|fridge)$/.test(id)) lines.push([[b.u0, -0.1], [b.u1, -0.1]]); // cokół
        if (id === 'kitchen_drawers') for (const k of [1, 2]) lines.push([[b.u0, -(0.1 + k * 0.76 / 3)], [b.u1, -(0.1 + k * 0.76 / 3)]]);
        if (id === 'kitchen_fridge') lines.push([[b.u0, -(0.1 + (b.y1 - 0.1) / 2)], [b.u1, -(0.1 + (b.y1 - 0.1) / 2)]]);
        items.push({ type: 'lines', lines, width: /countertop|upstand/.test(id) ? 0.35 : 0.25, color: ink });
        const handles = frontHandles(id, { x: b.u1 - b.u0, y: b.y1 - b.y0, z: (b.f.customSize || CATALOG_ITEMS[id]?.size)?.z || 0.6 }, b.f.handle), mid = (b.u0 + b.u1) / 2;
        if (handles.length) items.push({ type: 'lines', lines: handles.flatMap(([p]) => rect(mid + p.x - p.w / 2, mid + p.x + p.w / 2, b.y0 + p.y, b.y0 + p.y + p.h)), width: 0.13, color: ink });
        const mark = KITCHEN_MARKS[id];
        if (mark && b.u1 - b.u0 >= 0.25) items.push({ type: 'text', x: (b.u0 + b.u1) / 2, y: -(b.y0 + b.y1) / 2, rows: [mark], size: 2.2, color: thin, maxWidth: b.u1 - b.u0 - 0.04 });
    }
    // Łańcuchy: szafki dolne i słupki pod podłogą, wiszące nad nimi, długość całkowita najniżej.
    const chain = (list, y, offsetMm) => {
        const edges = [...new Set(list.flatMap(b => [b.u0, b.u1]))].sort((p, q) => p - q);
        for (let i = 1; i < edges.length; i++) if (edges[i] - edges[i - 1] > 0.005) items.push({ type: 'dimension', a: [edges[i - 1], y], b: [edges[i], y], offsetMm });
    };
    const lower = boxes.filter(b => /^kitchen_(base|drawers|dishwasher|fridge|filler)$/.test(b.f.assetId) && b.y0 < 0.05);
    const upper = boxes.filter(b => /^kitchen_(wall|hood|filler)$/.test(b.f.assetId) && b.y0 > 1);
    chain(lower, 0, 7);
    items.push({ type: 'dimension', a: [u0, 0], b: [u1, 0], offsetMm: 14 });
    if (upper.length) chain(upper, -Math.max(...upper.map(b => b.y1)), -7);
    const ys = [...new Set([0, ...boxes.filter(b => !/^kitchen_(sink|hob|upstand)$/.test(b.f.assetId)).flatMap(b => [b.y0, b.y1]).map(r3)])].sort((p, q) => p - q);
    for (let i = 1; i < ys.length; i++) if (ys[i] - ys[i - 1] > 0.015) items.push({ type: 'dimension', a: [u1, -ys[i - 1]], b: [u1, -ys[i]], offsetMm: 8 });
    const span = u1 - u0;
    return {
        title: `Ściana kuchni ${number}: ${floor.name}, ${span.toFixed(2).replace('.', ',')} m`, items, scale: span <= 5.5 ? 25 : 50,
        pad: { left: 8, right: 22, top: 14, bottom: 22 },
        legend: [['D', 'szafka dolna'], ['S', 'szafka z szufladami'], ['ZM', 'zmywarka'], ['L', 'słupek z lodówką'], ['G', 'szafka wisząca'], ['OKAP', 'okap']]
            .map(([mark, text]) => ({ lines: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]], color: thin, rows: [`${mark}: ${text}`] }))
    };
}

/** Rysunki, które można wydrukować: rzut każdego piętra, instalacje tam, gdzie są, przekroje, cztery elewacje i widoki 3D. */
const printChoices = () => [
    ...(hasSite() ? [{ id: 'site', name: 'Otoczenie domu', file: 'otoczenie', make: siteDrawing }] : []),
    ...projectData.floors.map((f, i) => ({ id: `plan:${f.id}`, name: `Rzut: ${f.name}`, file: f.name, make: () => planDrawing(i) })),
    ...projectData.floors.map((f, i) => ({ id: `mep:${f.id}`, name: `Instalacje: ${f.name}`, file: `${f.name} instalacje`, hasPoints: floorPoints(f).length + (f.floorHeating || []).length > 0, make: () => mepDrawing(i) })).filter(c => c.hasPoints),
    ...allSections().map(s => ({ id: `section:${s.id}`, name: `Przekrój ${s.name}–${s.name}`, file: `przekrój ${s.name}`, make: () => sectionDrawing(s) })),
    ...(houseBox() ? [
        ...elevationSides(houseBox(), projectData.north ?? null, elevationOffset()).map(side => ({ id: `elevation:${side.id}`, name: side.title, file: side.file, make: () => elevationDrawing(side) })),
        { id: 'views', name: 'Widoki 3D', file: 'widoki 3D', make: viewsDrawing }
    ] : []),
    ...(allJoinery().length ? [{ id: 'joinery', name: 'Zestawienie stolarki', file: 'zestawienie stolarki', make: joineryDrawing }] : []),
    ...(projectData.floors.some(f => f.walls.length) ? [{ id: 'foundations', name: 'Fundamenty i nadproża', file: 'fundamenty i nadproża', make: foundationDrawing }] : []),
    ...(projectData.floors.some((f, i) => getRooms(i).length) ? [{ id: 'finishes', name: 'Karta wykończeń', file: 'karta wykończeń', make: finishesDrawing }] : []),
    ...kitchenWalls().map(g => ({ id: g.key, name: `Ściana kuchni ${g.number}: ${g.floor.name}`, file: `ściana kuchni ${g.number}`, make: () => kitchenWallDrawing(g) }))
];

const printSheet = (drawing, id, sheet = '') => buildSheet(drawing, {
    ...printState, scale: drawing.scale || printState.scale, id, sheet, project: projectData.name || 'Nowy projekt', date: new Date().toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    north: drawing.isPlan ? projectData.north ?? null : null
});

const printElement = id => document.getElementById(id);

function renderPrintDialog() {
    const choices = printChoices(), { sheets, scale, format, isPortrait } = printState;
    if (!choices.some(c => c.id === printState.shown)) printState.shown = [...sheets][0] || choices[0].id;
    const list = printElement('list-print-sheets'), focused = document.activeElement?.dataset?.printFocus;
    list.replaceChildren(...choices.map(({ id, name }) => {
        const row = document.createElement('div'), box = document.createElement('input'), show = document.createElement('button');
        row.className = `print-choice${id === printState.shown ? ' shown' : ''}`;
        Object.assign(box, { type: 'checkbox', checked: sheets.has(id) });
        box.setAttribute('aria-label', `Drukuj: ${name}`);
        box.dataset.printFocus = `box ${id}`;
        box.addEventListener('change', () => {
            if (box.checked) { sheets.add(id); printState.shown = id; } else sheets.delete(id);
            renderPrintDialog();
        });
        Object.assign(show, { type: 'button', textContent: name, title: 'Pokaż podgląd' });
        show.dataset.printFocus = `show ${id}`;
        show.addEventListener('click', () => { printState.shown = id; renderPrintDialog(); });
        row.append(box, show);
        return row;
    }));
    if (focused) [...list.querySelectorAll('[data-print-focus]')].find(e => e.dataset.printFocus === focused)?.focus();

    printElement('sel-print-scale').value = String(scale);
    printElement('sel-print-format').value = format;
    printElement('sel-print-orientation').value = isPortrait ? 'PORTRAIT' : 'LANDSCAPE';
    document.querySelectorAll('[data-print-option]').forEach(box => { box.checked = printState[box.dataset.printOption]; });
    printElement('box-print-layers').style.display = choices.some(c => c.id.startsWith('mep:') && (sheets.has(c.id) || c.id === printState.shown)) ? '' : 'none';

    const drawings = choices.filter(c => sheets.has(c.id) || c.id === printState.shown).map(c => ({ ...c, drawing: c.make() }));
    const shown = drawings.find(c => c.id === printState.shown), printed = drawings.filter(c => sheets.has(c.id));
    const shownIndex = printed.indexOf(shown);
    printElement('box-print-preview').innerHTML = printSheet(shown.drawing, 'podglad', printed.length > 1 && shownIndex >= 0 ? `${shownIndex + 1}/${printed.length}` : '').svg;

    // Arkusz z obrazami nie ma skali, więc zawsze się mieści
    const measured = printed.filter(c => !isPictureSheet(c.drawing)).map(c => ({ name: c.name, bounds: itemBounds(c.drawing.items), pad: c.drawing.pad, hasLegend: !!c.drawing.legend?.length, scale: c.drawing.scale }));
    const tooBig = measured.filter(m => !fitsSheet(m, { ...printState, scale: m.scale || printState.scale })), status = printElement('box-print-fit');
    status.replaceChildren();
    status.classList.toggle('error', tooBig.length > 0);
    if (!printed.length) status.textContent = 'Zaznacz co najmniej jeden rysunek.';
    else if (!tooBig.length) status.textContent = printed.length === 1 ? 'Rysunek mieści się na kartce.' : `Wszystkie rysunki mieszczą się na kartkach (${printed.length}).`;
    else {
        const suggestions = suggestSheets(measured.filter(m => !m.scale), printState);
        status.append(`W skali 1:${scale} na ${format} nie mieści się: ${tooBig.map(m => m.name).join(', ')}.`, ...suggestions.map(s => {
            const button = document.createElement('button');
            button.className = 'cad-btn';
            button.textContent = `Ustaw 1:${s.scale}, ${s.format}, ${s.isPortrait ? 'pionowo' : 'poziomo'}`;
            button.addEventListener('click', () => { Object.assign(printState, s); renderPrintDialog(); });
            return button;
        }));
        if (!suggestions.length) status.append(' Dom jest za duży nawet na A3 w skali 1:200.');
    }
    const isPlanShown = printed.some(c => c.drawing.isPlan);
    printElement('lbl-print-north').style.display = isPlanShown && projectData.north === undefined ? '' : 'none';
    printElement('btn-save-pdf').disabled = isPrinting || !printed.length || tooBig.length > 0;
}

function openPrintDialog() {
    closeAllDropdownMenus();
    selectTool('SELECT');
    printSections = new Map();
    const current = isSectionView() ? `section:${viewedSectionId}` : `plan:${getActiveFloor().id}`, known = new Set(printChoices().map(c => c.id));
    printState.sheets = new Set([...printState.sheets].filter(id => known.has(id)));
    if (!printState.sheets.size) printState.sheets.add(current);
    printState.shown = printState.sheets.has(current) ? current : [...printState.sheets][0];
    printElement('lbl-print-status').textContent = '';
    renderPrintDialog();
    printElement('cad-print-dialog').classList.add('show');
}

/** Arkusze trafiają do osobnego elementu, który jako jedyny jest widoczny w druku; resztę robi PrintToPdfAsync w programie. */
function savePdf() {
    const choices = printChoices().filter(c => printState.sheets.has(c.id)), sheets = choices.map((c, i) => printSheet(c.make(), `arkusz${i}`, choices.length > 1 ? `${i + 1}/${choices.length}` : ''));
    if (isPrinting || !sheets.length || sheets.some(s => !s.fits)) return;
    const [{ width, height }] = sheets, name = projectData.name || 'Dom';
    const root = document.createElement('div'), style = document.createElement('style');
    root.id = 'print-root';
    // Kartka niższa o ułamek milimetra, żeby zaokrąglenie nie dodało pustej strony
    style.textContent = `@page { size: ${width}mm ${height}mm; margin: 0; } #print-root > div { width: ${width}mm; height: ${height - 0.2}mm; overflow: hidden; }`;
    root.append(style, ...sheets.map(({ svg }) => Object.assign(document.createElement('div'), { innerHTML: svg })));
    document.body.append(root);
    isPrinting = true;
    printElement('btn-save-pdf').disabled = true;
    printElement('lbl-print-status').classList.remove('error');
    printElement('lbl-print-status').textContent = 'Zapisywanie…';
    postToHost({ type: 'PRINT_PDF', name: `${name} ${choices.length === 1 ? choices[0].file : 'rysunki'} 1-${printState.scale}`, width, height });
}

function finishPdf({ filePath, error }) {
    printElement('print-root')?.remove();
    isPrinting = false;
    const text = error || (filePath ? `Zapisano: ${filePath}` : 'Anulowano zapis.');
    printElement('lbl-print-status').textContent = text;
    printElement('lbl-print-status').classList.toggle('error', !!error);
    printElement('btn-save-pdf').disabled = false;
    setTelemetry(filePath ? `Zapisano wydruk: ${filePath}` : text, !!error);
    wakeRenderer();
}

function initPrintDialog() {
    const close = () => printElement('cad-print-dialog').classList.remove('show');
    ['btn-print', 'btn-print-section'].forEach(id => printElement(id).addEventListener('click', openPrintDialog));
    ['btn-close-print-dialog', 'btn-done-print-dialog'].forEach(id => printElement(id).addEventListener('click', close));
    printElement('btn-save-pdf').addEventListener('click', savePdf);
    printElement('sel-print-scale').append(...SCALES.map(s => new Option(`1:${s}`, s)));
    printElement('sel-print-format').append(...Object.keys(FORMATS).map(f => new Option(f, f)));
    printElement('sel-print-scale').addEventListener('change', e => { printState.scale = Number(e.target.value); renderPrintDialog(); });
    printElement('sel-print-format').addEventListener('change', e => { printState.format = e.target.value; renderPrintDialog(); });
    printElement('sel-print-orientation').addEventListener('change', e => { printState.isPortrait = e.target.value === 'PORTRAIT'; renderPrintDialog(); });
    document.querySelectorAll('[data-print-option]').forEach(box => box.addEventListener('change', () => { printState[box.dataset.printOption] = box.checked; renderPrintDialog(); }));
    printElement('box-print-preview').addEventListener('click', e => {
        const box = e.currentTarget, before = box.querySelector('svg').getBoundingClientRect();
        const [u, v] = [(e.clientX - before.left) / before.width, (e.clientY - before.top) / before.height];
        if (!box.classList.toggle('zoomed')) return;
        const after = box.querySelector('svg').getBoundingClientRect(); // kliknięte miejsce trafia na środek podglądu
        box.scrollTo(u * after.width - box.clientWidth / 2, v * after.height - box.clientHeight / 2);
    });
    for (const [layer, { name }] of Object.entries(MEP_LAYERS)) {
        const label = document.createElement('label'), box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
        box.addEventListener('change', () => { if (box.checked) printState.layers.add(layer); else printState.layers.delete(layer); renderPrintDialog(); });
        label.append(box, ` ${name}`);
        printElement('list-print-layers').append(label);
    }
}
initPrintDialog();

// ---- Materiały i kolory: narzędzie „Maluj” i okno „Materiały” ----
const paint = { finish: { ...DEFAULT_FINISHES.facade }, scope: 'SIDE', reach: 'WALL', start: null }; // finish = null przywraca ustawienie domyślne
const FIELD_SNAP = 0.08, WALL_TOP = 50; // m; pole dociągnięte do góry ściany sięga dalej niż jej wierzch, także pod skosem

const setOrDelete = (object, key, value) => { if (value) object[key] = value; else delete object[key]; };
const setHouseFinish = (place, finish) => setOrDelete(projectData.finishes ||= {}, place, finish);

function setRoomFinish(floorIdx, room, place, finish) {
    const finishes = projectData.floors[floorIdx].finishes ||= {}, rooms = finishes.rooms ||= [];
    let entry = roomEntry(floorIdx, room);
    if (!entry) {
        const { x, z } = labelPlace(room.outline);
        rooms.push(entry = { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000 });
    }
    setOrDelete(entry, place, finish);
    if (!entry.floors) delete entry.floorStart;
    finishes.rooms = rooms.filter(r => r.floors || r.walls || r.interior);
}

/** Usuwa wykończenia pojedynczych stron ścian w danym pokoju albo na elewacji piętra; prostokąty zostają. */
function clearSideFinishes(key, floorIdx) {
    projectData.floors.forEach((floor, i) => {
        if (key === 'elewacja' && i !== floorIdx) return;
        for (const wall of floor.walls.filter(w => w.finishes?.length)) {
            const { spans } = wallPaint(i, wall), own = [...spans[1], ...spans[-1]].filter(s => s.own && s.place?.key === key).map(s => s.own);
            wall.finishes = wall.finishes.filter(f => !own.includes(f));
        }
    });
}

/** To, co jest pod kursorem: { place, label, current, apply(zakres, wykończenie), face? } albo { error }. */
function paintTargetAt(clientX, clientY) {
    mouseNDC.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(mouseNDC, activeCamera);
    for (const hit of raycaster.intersectObjects(buildingGroup.children, true)) {
        if (!hit.object.isMesh || ![hit.object.material].flat().every(m => m.visible)) continue;
        let owner = hit.object;
        while (owner && !owner.userData.kind) owner = owner.parent;
        const info = owner?.userData, normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (info?.kind === 'WALL') {
            if (Math.abs(normal.y) > 0.7) return { error: is2DOrthoMode ? 'Ściany maluje się w widoku 3D albo w elewacji ściany' : 'Wskaż bok ściany' };
            const { wall, miter, floorIdx } = info, floor = projectData.floors[floorIdx];
            return wallTarget({ wall, miter, floorIdx, holder: wall, base: floor.elevationY, shape: computeWallShape(wall, miter, floor), paint: wallPaint(floorIdx, wall) }, hit.point);
        }
        if (info?.kind === 'DORMER' && !hit.object.userData.isRoof) {
            const { front } = hit.object.userData, dormer = info.roofItem;
            if (!front) return hit.object.parent === owner ? dormerTarget(dormer) : { error: 'Okno lukarny ma kolor ram całego domu' };
            const miter = solveWallMiters([front.wall]).get(front.wall.id);
            return wallTarget({ wall: front.wall, miter, holder: dormer, base: front.base, shape: computeWallShape(front.wall, miter, { elevationY: front.base }, currentRoofFaces, true), paint: front.paint }, hit.point);
        }
        if (info?.kind === 'SLAB' || info?.kind === 'FLOOR') {
            if (normal.y < -0.5) return { error: 'Sufity są zawsze białe' };
            if (normal.y < 0.5 && info.floorIdx === currentPlinth().index && currentPlinth().height) return plinthTarget();
            return normal.y > 0.5 ? floorTarget(info.floorIdx, hit.point) : bandTarget(info.floorIdx, hit.point) || facadeTarget(Math.max(0, info.floorIdx - 1));
        }
        if (info?.kind === 'ROOF' || info?.kind === 'DORMER') {
            if (hit.face.materialIndex === 1) return { place: 'trim', label: PLACE_NAMES.trim, current: houseFinish('trim'), apply: (scope, finish) => setHouseFinish('trim', finish) };
            const isDormer = info.kind === 'DORMER', item = isDormer ? info.roofItem : info.roof;
            return {
                place: 'roof', label: isDormer ? 'Dach lukarny' : 'Dach', current: roofFinish(isDormer ? { parent: info.roof, dormer: item } : item),
                apply: (scope, finish) => {
                    const roof = projectData.roofs.find(r => r.id === info.roof.id), target = isDormer ? roof.dormers.find(d => d.id === item.id) : roof;
                    setOrDelete(target, isDormer ? 'roofFinish' : 'finish', scope === 'HOUSE' ? null : finish);
                    if (scope === 'HOUSE') setHouseFinish('roof', finish);
                }
            };
        }
        if (info?.kind === 'GABLE_FRAME' || info?.kind === 'CANOPY') {
            const isFrame = info.kind === 'GABLE_FRAME', holder = isFrame ? info.frame : info.opening.canopy;
            if (paint.finish && MATERIALS[paint.finish.id].relief) return { error: `Okładziny z bryłą nie pasują na ${isFrame ? 'ramę szczytu' : 'daszek'}` };
            return { place: 'facade', label: isFrame ? 'Rama szczytu' : 'Daszek', current: isFrame ? frameFinish(holder) : canopyFinish(holder), apply: (scope, finish) => setOrDelete(holder, 'finish', finish) };
        }
        if (info?.kind === 'PLOT') return { error: 'Granicy nie można pomalować' };
        if (isPavingKind(info?.kind)) {
            if (hit.object.userData.isRail) return { error: 'Balustrada ma kolor ram okien. Zmienisz go w oknie materiałów' };
            if (hit.object.userData.isKerb) return { place: 'kerb', label: PLACE_NAMES.kerb, current: houseFinish('kerb'), apply: (scope, finish) => setHouseFinish('kerb', finish) };
            const { area } = info;
            return { place: pavingPlace(area), label: pavingName(area), current: pavingFinish(area), apply: (scope, finish) => { pavingAreas().find(a => a.id === area.id).finish = finish || { ...DEFAULT_FINISHES[pavingPlace(area)] }; } };
        }
        if (info?.kind === 'PLINTH') return hit.object.material === MAT.concreteColumn ? { error: 'Tego elementu nie można pomalować' } : plinthTarget();
        if (info?.kind === 'OPENING') return openingTarget(info.opening);
        if (info?.kind === 'ROOF_WINDOW') {
            return {
                place: 'frames', label: 'Rama okna dachowego', current: readFinish(info.roofItem.finish, 'frames') || houseFinish('frames'),
                apply: (scope, finish) => { setOrDelete(info.roofItem, 'finish', scope === 'HOUSE' ? null : finish); if (scope === 'HOUSE') setHouseFinish('frames', finish); }
            };
        }
        if (info?.kind === 'COLUMN') return columnTarget(info.column, info.floorIdx);
        if (['BALCONY', 'STAIR'].includes(info?.kind)) return { error: 'Tego elementu nie można pomalować' };
    }
    return null;
}

const plinthTarget = () => ({ place: 'plinth', label: PLACE_NAMES.plinth, current: houseFinish('plinth'), apply: (scope, finish) => setHouseFinish('plinth', finish) });

const facadeTarget = floorIdx => ({
    place: facadePlace(floorIdx), label: `${isInGround(floorIdx) ? PLACE_NAMES.plinth : 'Elewacja'}: ${projectData.floors[floorIdx].name}`, current: facadeFinish(floorIdx),
    apply(scope, finish) {
        if (scope === 'HOUSE') setHouseFinish(facadePlace(floorIdx), finish);
        setOrDelete(projectData.floors[floorIdx].finishes ||= {}, 'facade', scope === 'HOUSE' ? null : finish);
    }
});

/** Zakresy: ten słup, słupy piętra, słupy w całym domu. */
function columnTarget(column, floorIdx) {
    const isRelief = column.round && MATERIALS[paint.finish?.id]?.relief;
    if (isRelief) return { error: 'Lamele, blacha i płyty nie pasują na okrągły słup' };
    return {
        place: paint.finish && !readFinish(paint.finish, 'facade') ? 'walls' : 'facade', label: 'Słup', current: columnFinish(column), column, floorIdx,
        apply(scope, finish) {
            const floors = scope === 'HOUSE' ? projectData.floors : [projectData.floors[floorIdx]], relief = finish && MATERIALS[finish.id].relief;
            const chosen = scope === 'SIDE' ? [column] : floors.flatMap(f => f.columns || []).filter(c => !(relief && c.round));
            chosen.forEach(c => setOrDelete(c, 'finish', finish));
        }
    };
}

const dormerTarget = dormer => ({
    place: 'facade', label: 'Ściana lukarny', current: dormerFinish(dormer),
    apply(scope, finish) {
        if (scope === 'HOUSE') setHouseFinish('facade', finish);
        setOrDelete(dormer, 'finish', scope === 'HOUSE' ? null : finish);
    }
});

function openingTarget(opening) {
    const place = OPENING_PLACES[opening.type], all = floors => floors.flatMap(f => f.walls).flatMap(w => w.openings || []).filter(o => o.type === opening.type);
    return {
        place, label: { WINDOW: 'Rama okna', DOOR: 'Skrzydło drzwi', GARAGE_DOOR: 'Brama garażowa' }[opening.type], current: openingFinish(opening),
        apply(scope, finish) {
            const floor = projectData.floors.find(f => f.walls.some(w => w.openings?.includes(opening)));
            if (scope === 'HOUSE' && place !== 'gates') { // bramy nie mają ustawienia wspólnego dla domu
                setHouseFinish(place, finish);
                delete opening.finish;
            } else (scope === 'HOUSE' ? all(projectData.floors) : scope === 'ROOM' ? all([floor]) : [opening]).forEach(op => setOrDelete(op, 'finish', finish));
        }
    };
}

function floorTarget(floorIdx, point) {
    const place = roomPlace(floorIdx, point.x, point.z);
    return {
        place: 'floors', label: place ? `Podłoga: ${place.room.name}` : 'Podłoga w całym domu', current: place ? roomFinish(place.floorIdx, place.room, 'floors') : houseFinish('floors'), room: place,
        apply(scope, finish) {
            if (place) setRoomFinish(place.floorIdx, place.room, 'floors', scope === 'HOUSE' ? null : finish);
            if (scope === 'HOUSE' || !place) setHouseFinish('floors', finish);
        }
    };
}

/** Krawędź stropu na elewacji maluje się razem ze ścianą, do której należy; null, gdy nie ma przy niej ściany. */
function bandTarget(floorIdx, point) {
    const along = (c, p) => c.nx ? p.z : p.x, across = (c, p) => c.nx ? p.x : p.z, corner = c => ({ x: c.x0, z: c.z0 }), end = c => ({ x: c.x1, z: c.z1 });
    const cell = (slabBands(floorIdx) || []).find(c => c.face && Math.abs(across(c, point) - across(c, corner(c))) < 0.01
        && along(c, point) >= Math.min(along(c, corner(c)), along(c, end(c))) - 1e-3 && along(c, point) <= Math.max(along(c, corner(c)), along(c, end(c))) + 1e-3);
    if (!cell) return null;
    const { wall, miter, floorIdx: at, paint } = cell.face, floor = projectData.floors[at];
    return wallTarget({ wall, miter, floorIdx: at, holder: wall, base: floor.elevationY, shape: computeWallShape(wall, miter, floor), paint }, point);
}

/** Początek i koniec lica od strony side, w metrach od początku osi ściany. */
function faceEnds({ wall, miter, side }) {
    const d = wallDirection(wall), line = side === 1 ? [miter.startLeft, miter.endLeft] : [miter.startRight, miter.endRight];
    return line.map(q => (q.x - wall.start.x) * d.x + (q.z - wall.start.z) * d.z).sort((a, b) => a - b);
}
const outerSpans = face => face.paint.spans[face.side].filter(s => s.place?.kind === 'FACADE');
const outerBands = (floorIdx, wall, side) => wallBands(floorIdx, wall, side).filter(c => isFloorShown(c.floorIdx));
/** Góra lica od podłogi piętra, razem z pasem stropu, który do niego należy. */
const faceTop = face => Math.max(...face.shape.top.flatMap(t => [...t.front, ...t.back]), ...face.bands.filter(c => !c.face.rank).map(c => c.y1));

/**
 * Cała ściana domu, do której należy lico: odcinki w tej samej linii na wszystkich widocznych piętrach.
 * [{ face, sign, shift }] jak w planeFaces, a w face to samo, czego używa wallTarget. Nic z tego nie jest zapisywane.
 */
function wallPlane({ wall, side, floorIdx }) {
    const key = `${wall.id}|${side}`;
    if (planeCache.has(key)) return planeCache.get(key);
    const lazy = (object, name, make) => Object.defineProperty(object, name, { enumerable: true, configurable: true, get() { const value = make(); Object.defineProperty(object, name, { value, enumerable: true, writable: true }); return value; } });
    const faces = projectData.floors.flatMap((floor, idx) => {
        if (!isFloorShown(idx) || (isInGround(idx) && idx !== floorIdx)) return [];
        const miters = solveWallMiters(floor.walls);
        return floor.walls.filter(w => miters.has(w.id)).flatMap(w => [1, -1].map(s => {
            const d = wallDirection(w), full = { wall: w, holder: w, miter: miters.get(w.id), side: s, floorIdx: idx, base: floor.elevationY };
            // Podział na materiały i kształt liczą się dopiero dla ścian z tej samej płaszczyzny
            lazy(full, 'paint', () => wallPaint(idx, w));
            lazy(full, 'shape', () => computeWallShape(w, full.miter, floor));
            lazy(full, 'bands', () => outerBands(idx, w, s));
            const [from, to] = faceEnds(full), face = { full, start: w.start, dir: { x: d.x, z: d.z }, normal: { x: d.nx * s, z: d.nz * s }, half: w.thickness / 2, from, to, y0: floor.elevationY };
            lazy(face, 'y1', () => floor.elevationY + faceTop(full));
            lazy(face, 'ranges', () => outerSpans(full).map(sp => [sp.u0, sp.u1]));
            return face;
        }));
    });
    const target = faces.find(f => f.full.wall === wall && f.full.side === side), plane = target ? planeFaces(target, faces) : [];
    planeCache.set(key, plane);
    return plane;
}

/** Początek rytmu okładziny z bryłą dla lica: wspólny punkt { s, y } całej ściany w układzie tego lica. */
const originFor = ({ face, sign, shift }, s, y) => {
    const round = v => Math.round(v * 1e4) / 1e4;
    return { u: round((s - shift) * sign), y: round(y - face.y0), ...(sign < 0 && { reversed: true }) };
};

function wallTarget(face, point) {
    const { wall, holder, floorIdx } = face, d = wallDirection(wall), across = (point.x - wall.start.x) * d.nx + (point.z - wall.start.z) * d.nz, side = across >= 0 ? 1 : -1;
    const u = (point.x - wall.start.x) * d.x + (point.z - wall.start.z) * d.z, y = Math.max(0, point.y - face.base), span = face.paint.spans[side].find(s => u <= s.u1);
    const field = face.paint.fields[side].findLast(f => u >= f.u0 && u <= f.u1 && y >= f.y0 && y <= f.y1), { place } = span;
    Object.assign(face, { side, span, field, bands: holder === wall && place?.kind === 'FACADE' ? outerBands(floorIdx, wall, side) : [] });
    if (!place) return { error: 'Wskaż bok ściany' };
    const isOutside = place.kind === 'FACADE' || place.kind === 'DORMER';
    const label = field ? 'Prostokąt na ścianie' : place.kind === 'ROOM' ? `Ściana: ${place.room.name}`
        : place.kind === 'DORMER' ? 'Ściana lukarny' : isOutside ? `Elewacja: ${projectData.floors[floorIdx].name}` : 'Ściana w środku';
    // „Cała ściana”: te same odcinki na wszystkich piętrach; prostokąt narysowany przez kilka ścian ma wspólny group
    const isWhole = paint.reach === 'WALL' && holder === wall && place.kind === 'FACADE' && !isWallElevation2DMode && ['SIDE', 'FIELD'].includes(paint.scope);
    const plane = isWhole ? wallPlane(face) : [];
    if (plane.length > 1) {
        face.plane = plane;
        const group = field?.group, parts = plane.flatMap(({ face: { full } }) => field
            ? full.paint.fields[full.side].filter(f => group && f.group === group).map(f => ({ face: full, field: f }))
            : [{ face: full, spans: outerSpans(full) }]);
        const storeys = [...new Set(plane.map(m => m.face.full.floorIdx))].sort((a, b) => a - b).map(i => projectData.floors[i].name);
        if (!field || parts.length > 1) return {
            place: 'facade', label: field ? 'Prostokąt na całej ścianie' : `Cała ściana: ${storeys.join(', ')}`, current: (field || span).finish, face, parts,
            apply(scope, finish) {
                if (field) {
                    for (const { face: { holder: owner }, field: { source } } of parts) if (finish) source.finish = { ...finish }; else owner.fields = owner.fields.filter(f => f !== source);
                    return;
                }
                const extent = plane.flatMap(({ face: f, sign, shift }) => [f.from, f.to].map(v => shift + sign * v)), s = Math.min(...extent), y = Math.min(...plane.map(m => m.face.y0));
                for (const member of plane) {
                    const { wall: w, side: at, paint: own } = member.face.full, { length } = wallDirection(w);
                    for (const sp of own.spans[at].filter(q => q.place?.kind === 'FACADE')) {
                        if (sp.own) w.finishes = w.finishes.filter(f => f !== sp.own);
                        const u0 = Math.max(0, sp.u0), u1 = Math.min(length, sp.u1);
                        if (finish && u1 > u0) (w.finishes ||= []).push({ side: at, at: Math.round((u0 + u1) * 500) / 1000, finish: { ...finish }, ...(MATERIALS[finish.id].relief && { origin: originFor(member, s, y) }) });
                    }
                }
            }
        };
    }
    return {
        place: isOutside ? 'facade' : 'walls', label, current: (field || span).finish, face, parts: [{ face, field, spans: [span] }],
        apply(scope, finish) {
            if (scope === 'SIDE' && field) {
                if (finish) field.source.finish = finish; else holder.fields = holder.fields.filter(f => f !== field.source);
                return;
            }
            if (place.kind === 'DORMER') { dormerTarget(place.dormer).apply(scope, finish); return; }
            if (span.own) wall.finishes = wall.finishes.filter(f => f !== span.own);
            if (scope === 'ROOM' && place.kind !== 'INNER') {
                clearSideFinishes(place.key, floorIdx);
                if (isOutside) facadeTarget(floorIdx).apply(scope, finish); else setRoomFinish(place.floorIdx, place.room, 'walls', finish);
            } else if (scope === 'HOUSE' || holder !== wall) { // wnętrze lukarny nie ma własnego ustawienia
                if (isOutside) facadeTarget(floorIdx).apply('HOUSE', finish); else setHouseFinish('walls', finish);
                if (place.room) setRoomFinish(place.floorIdx, place.room, 'walls', null);
            } else if (finish) (wall.finishes ||= []).push({ side, at: Math.round(Math.max(0, Math.min(d.length, u)) * 1000) / 1000, finish });
        }
    };
}

/** Punkt kursora na płaszczyźnie lica, dociągnięty do krawędzi okien, pól i końców ściany. */
function fieldPoint(face, clientX, clientY) {
    const { wall, side, base } = face, d = wallDirection(wall), normal = new THREE.Vector3(d.nx * side, 0, d.nz * side);
    const on = new THREE.Vector3(wall.start.x, base, wall.start.z).addScaledVector(normal, wall.thickness / 2), p = new THREE.Vector3();
    mouseNDC.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(mouseNDC, activeCamera);
    if (!raycaster.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, on), p)) return null;
    const u = (p.x - wall.start.x) * d.x + (p.z - wall.start.z) * d.z, y = p.y - base, us = [], ys = [], ends = [], levels = [];
    // Przy całej ścianie przyciągają okna, prostokąty i krawędzie wszystkich jej części, w układzie wskazanego lica
    for (const { face: f, sign, shift } of face.plane ? face.plane.map(m => ({ ...m, face: m.face.full })) : [{ face, sign: 1, shift: 0 }]) {
        const top = faceTop(f), lift = f.base - base, own = f.paint.fields[f.side], openings = [...f.shape.openings.values()].filter(Boolean), edges = faceEnds(f);
        ends.push(...edges.map(v => shift + sign * v));
        levels.push(lift, lift + top);
        us.push(...[...edges, ...f.paint.spans[f.side].flatMap(s => [s.u0, s.u1]).filter(Number.isFinite), ...openings.flatMap(o => o.map(q => q.u)), ...own.flatMap(q => [q.u0, q.u1])].map(v => shift + sign * v));
        ys.push(...[0, top, ...openings.flatMap(o => o.map(q => Math.min(q.y, top))), ...own.flatMap(q => [q.y0, Math.min(q.y1, top)])].map(v => v + lift));
    }
    const bottom = Math.min(...levels), top = Math.max(...levels);
    const snap = (v, marks) => { const [near] = marks.sort((a, b) => Math.abs(a - v) - Math.abs(b - v)); return Math.abs(near - v) < FIELD_SNAP ? near : Math.round(v * 100) / 100; };
    return {
        u: Math.max(Math.min(...ends), Math.min(Math.max(...ends), snap(u, us))),
        y: Math.max(bottom, Math.min(top, snap(y, ys))), top
    };
}

const fieldBetween = (face, a, b) => {
    const y1 = Math.max(a.y, b.y);
    return { side: face.side, u0: Math.min(a.u, b.u), u1: Math.max(a.u, b.u), y0: Math.min(a.y, b.y), y1: y1 > a.top - 1e-6 ? WALL_TOP : y1 };
};

/** Prostokąt między dwoma punktami jako pola na kolejnych ścianach: [{ face, field }]. */
function fieldPieces(face, a, b) {
    if (!face.plane) return [{ face, field: fieldBetween(face, a, b) }];
    const rect = { s0: Math.min(a.u, b.u), s1: Math.max(a.u, b.u), y0: Math.min(a.y, b.y) + face.base, y1: Math.max(a.y, b.y) + face.base };
    return splitAcross(rect, face.plane).map(({ face: part, y1, ...rest }) => ({
        face: part.full, field: { side: part.full.side, ...rest, y1: Number.isFinite(y1) ? y1 : WALL_TOP },
        origin: originFor(face.plane.find(m => m.face === part), rect.s0, rect.y0)
    }));
}

/** Podgląd: wybrany materiał na wskazanym miejscu, tuż nad jego powierzchnią. */
function previewPaint(target, pieces = null) {
    const finish = paint.finish || target.current, material = finish && finishMaterial(finish), lift = 0.006, polygons = [];
    for (const { face, field, spans } of pieces || target.parts || []) {
        const { wall, miter, shape, side, base } = face, d = wallDirection(wall), own = face.paint.fields;
        const fields = pieces ? { ...own, [side]: [...own[side], { ...field, finish }] } : own, chosen = pieces ? fields[side].at(-1) : field;
        for (const p of wallPieces(wall, miter, shape, { ...face.paint, fields })) {
            if (p.side !== side || (chosen ? p.field !== chosen : p.field || !spans.includes(p.span))) continue;
            polygons.push({ points: p.points.map(q => ({ x: q.x + d.nx * side * lift, y: q.y + base, z: q.z + d.nz * side * lift })), uv: p.uv, material });
        }
        for (const cell of face.bands) {
            for (const p of bandPieces(cell, { ...face.paint, fields })) {
                if (chosen ? p.field !== chosen : p.field || !spans.includes(p.span)) continue;
                polygons.push({ points: p.points.map(q => ({ x: q.x + d.nx * side * lift, y: q.y, z: q.z + d.nz * side * lift })), uv: p.uv, material });
            }
        }
    }
    if (target.room) {
        const { floorIdx, room } = target.room, { elevationY } = projectData.floors[floorIdx], pattern = floorPattern(floorIdx, room);
        for (const t of THREE.ShapeUtils.triangulateShape(room.outline.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
            const points = t.map(i => room.outline[i]);
            polygons.push({ points: points.map(([x, z]) => ({ x, y: elevationY + lift, z })), uv: points.map(pattern), material });
        }
    }
    if (target.column) {
        const { pos, ...column } = target.column, floor = projectData.floors[target.floorIdx];
        const group = createColumn3DInstance({ ...column, width: (column.width || 0.3) + lift * 2, depth: (column.depth || column.width || 0.3) + lift * 2, finish: paint.finish }, floor.defaultHeight);
        group.position.set(pos.x, floor.elevationY, pos.z);
        previewGroup.add(group);
        return;
    }
    if (!polygons.length) return;
    const mesh = groupedMesh(polygons);
    mesh.receiveShadow = true;
    previewGroup.add(mesh);
}

const isFaceAlive = face => (projectData.floors.some(f => f.walls.includes(face.holder)) || (projectData.roofs || []).some(r => r.dormers?.includes(face.holder)))
    && (face.plane || []).every(m => projectData.floors[m.face.full.floorIdx]?.walls.includes(m.face.full.wall));

function paintError(target) {
    if (target.error) return target.error;
    if (paint.finish && !readFinish(paint.finish, target.place)) return `${MATERIALS[paint.finish.id].name} nie pasuje w tym miejscu (${PLACE_NAMES[target.place].toLowerCase()})`;
    return paint.scope === 'FIELD' && !target.face ? 'Prostokąt można narysować tylko na ścianie' : '';
}

function hoverPaint(clientX, clientY) {
    if (paint.start && !isFaceAlive(paint.start.target.face)) paint.start = null; // ściana zniknęła albo zmianę cofnięto
    if (paint.start) {
        const { target, from } = paint.start, to = fieldPoint(target.face, clientX, clientY);
        if (!to) return;
        if (Math.abs(to.u - from.u) > 0.02 && Math.abs(to.y - from.y) > 0.02) previewPaint(target, fieldPieces(target.face, from, to));
        showFloatingBadge(clientX, clientY, `${formatLength(Math.abs(to.u - from.u))} × ${formatLength(Math.abs(to.y - from.y))}`);
        return;
    }
    const target = paintTargetAt(clientX, clientY);
    if (!target) return;
    const error = paintError(target);
    if (!error && paint.scope !== 'FIELD') previewPaint(target);
    if (!error && paint.scope === 'FIELD') {
        const at = fieldPoint(target.face, clientX, clientY);
        if (at) previewPaint(target, fieldPieces(target.face, { u: at.u - 0.04, y: at.y - 0.04, top: at.top }, { u: at.u + 0.04, y: at.y + 0.04, top: at.top }));
    }
    showFloatingBadge(clientX, clientY, error || `${target.label} | teraz: ${target.current ? finishName(target.current) : 'surowy beton'}`);
}

function commitPaint(clientX, clientY, shiftHeld) {
    if (paint.start && isFaceAlive(paint.start.target.face)) {
        const { target, from } = paint.start, to = fieldPoint(target.face, clientX, clientY);
        const pieces = to && Math.abs(to.u - from.u) >= 0.05 && Math.abs(to.y - from.y) >= 0.05 ? fieldPieces(target.face, from, to) : [];
        if (!pieces.length) { setTelemetry('Prostokąt jest za mały. Wskaż przeciwległy narożnik.', true); return; }
        paint.start = null;
        clearPreviews();
        executeWithUndo('Pomaluj prostokąt na ścianie', () => {
            const group = pieces.length > 1 ? nextId('pr') : null;
            for (const { face: { holder }, field, origin } of pieces) {
                const covers = f => f.side === field.side && f.u0 >= field.u0 - 1e-3 && f.u1 <= field.u1 + 1e-3 && f.y0 >= field.y0 - 1e-3 && f.y1 <= field.y1 + 1e-3;
                holder.fields = [...(holder.fields || []).filter(f => !covers(f)), { ...field, ...(group && { group, origin }), finish: { ...paint.finish } }];
            }
        });
        setTelemetry(`Prostokąt: ${finishName(paint.finish)}. Aby go usunąć, wybierz „Przywróć domyślny” i kliknij go z zakresem „Tylko to miejsce”.`);
        return;
    }
    paint.start = null;
    const target = paintTargetAt(clientX, clientY);
    if (!target) return;
    if (shiftHeld && target.current) {
        paint.finish = { ...target.current };
        syncPaintOptions();
        setTelemetry(`Pobrano materiał: ${finishName(target.current)}`);
        return;
    }
    const error = paintError(target);
    if (error) { setTelemetry(error, true); return; }
    if (paint.scope === 'FIELD') {
        if (!paint.finish) { setTelemetry('Wybierz materiał prostokąta', true); return; }
        const from = fieldPoint(target.face, clientX, clientY);
        if (from) paint.start = { target, from };
        setTelemetry('Prostokąt: wskaż przeciwległy narożnik (Esc: zakończ). Przyciąga do krawędzi okien, drzwi i końców ściany.');
        return;
    }
    clearPreviews();
    executeWithUndo(`Zmień materiał: ${target.label}`, () => target.apply(paint.scope, paint.finish && { ...paint.finish }));
    setTelemetry(`${target.label}: ${paint.finish ? finishName(paint.finish) : 'materiał domyślny'}${paint.scope === 'HOUSE' ? ' w całym domu. Inne miejsca z własnym materiałem zostały bez zmian' : ''}`);
}

/** Lista materiałów, rozmiar, obrót i kolor. place ogranicza listę, emptyLabel dodaje wybór „bez własnego materiału”. */
function finishControls({ value, place = null, emptyLabel = '', label, onChange }) {
    const box = Object.assign(document.createElement('div'), { className: 'finish-controls' }), select = document.createElement('select');
    select.setAttribute('aria-label', `Materiał: ${label}`);
    if (emptyLabel) select.append(new Option(emptyLabel, ''));
    const groups = new Map();
    for (const [id, spec] of Object.entries(MATERIALS)) {
        if (place && !spec.where.includes(place)) continue;
        if (!groups.has(spec.group)) groups.set(spec.group, Object.assign(document.createElement('optgroup'), { label: spec.group }));
        groups.get(spec.group).append(new Option(spec.name, id));
    }
    select.append(...groups.values());
    select.value = value?.id || '';
    select.addEventListener('change', () => onChange(select.value ? readFinish({ id: select.value }) : null));
    const swatch = Object.assign(document.createElement('span'), { className: 'finish-swatch' });
    box.append(swatch, select);
    if (!value) { swatch.classList.add('empty'); return box; }

    const spec = MATERIALS[value.id], image = patternCanvas(value, 64, 256);
    swatch.style.background = spec.custom ? `center / cover url(${spec.image})` : image ? `url(${image.toDataURL()})` : value.color;
    if (spec.custom) return box; // kolor i rozmiar wynikają ze zdjęcia
    if (spec.sizes) {
        const size = document.createElement('select');
        size.setAttribute('aria-label', `Rozmiar: ${label}`);
        size.append(...spec.sizes.map(s => new Option(/\d/.test(s) ? `${s.replace('x', '×').replace('.', ',')} cm` : s, s)));
        size.value = value.size;
        size.addEventListener('change', () => onChange({ ...value, size: size.value }));
        box.append(size);
    }
    const color = Object.assign(document.createElement('input'), { type: 'color', value: value.color, title: 'Kolor' });
    color.setAttribute('aria-label', `Kolor: ${label}`);
    color.setAttribute('list', 'finish-colors');
    color.addEventListener('change', () => onChange({ ...value, color: color.value }));
    box.append(color);
    if (spec.pattern || spec.relief) {
        const caption = spec.relief ? 'Poziomo' : 'Obróć';
        const turn = Object.assign(document.createElement('label'), { className: 'finish-turn', title: spec.relief ? 'Lamele, rąbki i dłuższy bok płyt poziomo' : 'Obróć wzór o 90°' }), check = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !!value.turn });
        check.setAttribute('aria-label', `${caption}: ${label}`);
        check.addEventListener('change', () => onChange(readFinish({ ...value, turn: check.checked })));
        turn.append(check, caption);
        box.append(turn);
    }
    if (spec.layouts) {
        const layout = document.createElement('select'), change = more => onChange(readFinish({ ...value, ...more }));
        layout.append(...spec.layouts.map(id => new Option(LAYOUT_NAMES[id], id)));
        layout.value = value.layout || 'GRID';
        layout.title = 'Układ płytek';
        layout.setAttribute('aria-label', `Układ: ${label}`);
        layout.addEventListener('change', () => change({ layout: layout.value }));
        const joint = Object.assign(document.createElement('input'), { type: 'number', min: 0, max: 10, step: 0.5, value: value.joint ?? 2, title: 'Szerokość fugi [mm]' });
        joint.setAttribute('aria-label', `Fuga w milimetrach: ${label}`);
        joint.addEventListener('change', () => change({ joint: parseFloat(joint.value) }));
        const jointColor = Object.assign(document.createElement('input'), { type: 'color', value: value.jointColor || '#d9d9d9', title: 'Kolor fugi' });
        jointColor.setAttribute('aria-label', `Kolor fugi: ${label}`);
        jointColor.addEventListener('change', () => change({ jointColor: jointColor.value }));
        const field = Object.assign(document.createElement('span'), { className: 'finish-turn' });
        field.append('fuga', joint, 'mm', jointColor);
        box.append(layout, field);
    }
    return box;
}

function syncPaintOptions() {
    document.getElementById('box-paint-finish').replaceChildren(finishControls({
        value: paint.finish, emptyLabel: 'Przywróć domyślny', label: 'malowanie',
        onChange: finish => { paint.finish = finish; syncPaintOptions(); }
    }));
    document.getElementById('sel-paint-scope').value = paint.scope;
    document.getElementById('sel-paint-reach').value = paint.reach;
    document.getElementById('box-paint-reach').style.display = ['SIDE', 'FIELD'].includes(paint.scope) ? '' : 'none';
}

function renderMaterialsDialog() {
    const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { textContent: text, className }), box = document.getElementById('box-materials');
    const focused = document.activeElement?.getAttribute('aria-label'), scroll = box.scrollTop;
    const controls = (place, own, label, save, emptyLabel) => finishControls({
        value: readFinish(own, place), place, emptyLabel, label,
        onChange: finish => { executeWithUndo(`Zmień materiał: ${label}`, () => save(finish)); renderMaterialsDialog(); }
    });
    const house = el('div', '', 'materials-house');
    for (const place of Object.keys(PLACE_NAMES).filter(p => p !== 'gates' && p !== 'paving' && !p.startsWith('fence') && (p !== 'plinth' || currentPlinth().height) && (p !== 'kerb' || pavingAreas().some(a => a.kerb)))) {
        house.append(el('span', PLACE_NAMES[place]), controls(place, houseFinish(place), PLACE_NAMES[place], finish => setHouseFinish(place, finish)));
    }
    const floors = projectData.floors.flatMap((floor, floorIdx) => {
        const grid = el('div', '', 'materials-floor'), rooms = getRooms(floorIdx);
        grid.append(el('span', 'Elewacja'), controls('facade', floor.finishes?.facade, `elewacja, ${floor.name}`, finish => facadeTarget(floorIdx).apply('ROOM', finish), 'Jak cały dom'), el('span'));
        if (rooms.length) grid.append(el('b'), el('b', 'Podłoga'), el('b', 'Ściany'));
        for (const room of rooms) {
            const entry = roomEntry(floorIdx, room);
            grid.append(el('span', [room.number, room.name].filter(Boolean).join(' ')));
            for (const [place, name] of [['floors', 'podłoga'], ['walls', 'ściany']]) {
                grid.append(controls(place, entry?.[place], `${name}, ${room.number || ''} ${room.name} (${floor.name})`, finish => setRoomFinish(floorIdx, room, place, finish), 'Jak cały dom'));
            }
        }
        return [el('h3', floor.name), grid];
    });
    box.replaceChildren(el('h3', 'Cały dom'), house, ...floors);
    box.scrollTop = scroll;
    if (focused) [...box.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === focused)?.focus({ preventScroll: true });
}

function initMaterials() {
    const dialog = document.getElementById('cad-materials-dialog');
    document.getElementById('finish-colors').append(...COLORS.map(([name, value]) => new Option(name, value)));
    document.getElementById('sel-paint-scope').addEventListener('change', e => { paint.scope = e.target.value; paint.start = null; clearPreviews(); syncPaintOptions(); });
    document.getElementById('sel-paint-reach').addEventListener('change', e => { paint.reach = e.target.value; paint.start = null; clearPreviews(); });
    document.getElementById('btn-materials').addEventListener('click', () => {
        closeAllDropdownMenus();
        renderMaterialsDialog();
        dialog.classList.add('show');
    });
    ['btn-close-materials-dialog', 'btn-done-materials-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => dialog.classList.remove('show')));
    syncPaintOptions();
}
initMaterials();

// ---- Otoczenie domu: teren ----
function syncOutdoorUI() {
    const input = document.getElementById('inp-ground'), { height } = currentPlinth();
    if (document.activeElement !== input) input.value = String(Math.round(-groundLevel(projectData) * 100));
    input.disabled = !!terrain(); // z rzędnymi poziom przy domu wynika z terenu
    input.title = terrain() ? 'Wynika z rzędnych terenu: najniższe miejsce terenu przy ścianach parteru. Zmienisz je przyciskiem „Rzędne”.' : 'Wysokość cokołu: od terenu do podłogi parteru (±0,00)';
    document.getElementById('btn-terrain-levels').classList.toggle('active', !!terrain());
    document.getElementById('btn-toggle-grass').classList.toggle('active', isGrassOn());
    document.getElementById('btn-plinth-finish').disabled = !height;
    document.getElementById('btn-toggle-outdoor').classList.toggle('active', isOutdoorOn());
    document.getElementById('btn-plot-distances').classList.toggle('active', showPlotDistances);
}

document.getElementById('inp-ground').addEventListener('change', () => {
    if (!document.getElementById('inp-ground').value) { syncOutdoorUI(); return; }
    const ground = -Math.round(numberFrom('inp-ground', 0, 150)) / 100;
    document.getElementById('inp-ground').value = String(Math.round(-ground * 100));
    if (hasTerrain(projectData) && ground === groundLevel(projectData)) return;
    executeWithUndo('Poziom terenu', () => { projectData.outdoor = { ...projectData.outdoor, ground: ground || 0 }; });
    setTelemetry(`Teren: ${formatLevel(ground)} m względem podłogi parteru.${-ground > MAX_STEP ? ` Przy drzwiach potrzebne są stopnie (przycisk „Schody”): w spacerze wejście wyższe niż ${MAX_STEP * 100} cm zatrzymuje.` : ''}`);
});
document.getElementById('btn-toggle-grass').addEventListener('click', () => {
    projectData.showGrass = !isGrassOn();
    syncOutdoorUI();
    updateViewDependentVisibility();
});
document.getElementById('btn-toggle-outdoor').addEventListener('click', () => {
    projectData.showOutdoor = !isOutdoorOn();
    if (selectedPaving()) selectedItem = null;
    measureGeometryCache = null;
    rebuildEntireScene();
    updateActiveToolSummary();
});
document.querySelectorAll('[data-paving-mode]').forEach(b => b.addEventListener('click', () => startPavingTool(b.dataset.pavingMode)));
document.getElementById('btn-house-strip').addEventListener('click', addHouseStrip);
['btn-plot-dialog', 'btn-paving-plot'].forEach(id => document.getElementById(id).addEventListener('click', openPlotDialog));
['btn-close-plot-dialog', 'btn-done-plot-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => document.getElementById('cad-plot-dialog').classList.remove('show')));
document.getElementById('btn-plot-distances').addEventListener('click', () => {
    showPlotDistances = !showPlotDistances;
    syncOutdoorUI();
    updateViewDependentVisibility();
    wakeRenderer();
});
document.getElementById('btn-move-house').addEventListener('click', () => {
    const [dx, dz, deg] = ['x', 'z', 'deg'].map(k => document.getElementById(`inp-house-${k}`).valueAsNumber || 0);
    if (!dx && !dz && !deg) return;
    moveHouseOnPlot(dx, dz, deg);
    ['x', 'z', 'deg'].forEach(k => { document.getElementById(`inp-house-${k}`).value = '0'; });
    renderPlotDialog();
});
for (const [id, key, name] of [['inp-plot-built', 'built', 'Największa zabudowa'], ['inp-plot-green', 'green', 'Najmniejszy teren zielony']]) {
    document.getElementById(id).addEventListener('change', e => {
        const value = e.target.valueAsNumber, { [key]: _, ...rest } = currentPlot().limits || {};
        changePlot(name, () => ({ limits: value > 0 && value <= 100 ? { ...rest, [key]: value } : rest }));
        renderPlotDialog();
    });
}
document.getElementById('btn-paving-done').addEventListener('click', finishPaving);
document.getElementById('btn-paving-top').addEventListener('click', () => {
    const { id } = selectedPaving();
    executeWithUndo('Nawierzchnia na wierzch', () => { const areas = pavingAreas(); projectData.outdoor.areas = [...areas.filter(a => a.id !== id), areas.find(a => a.id === id)]; });
    rebuildEntireScene();
});
document.getElementById('inp-paving-width').addEventListener('change', () => {
    const isStrip = selectedPaving()?.kind === 'STRIP', width = Math.round(numberFrom('inp-paving-width', isStrip ? 0.1 : 0.2, isStrip ? 5 : 15) * 1000) / 1000;
    changePaving(isStrip ? 'Szerokość opaski' : 'Szerokość ścieżki', { width });
});
document.getElementById('inp-paving-round').addEventListener('change', () => changePaving('Zaokrąglenie nawierzchni', { round: numberFrom('inp-paving-round', 0, 30) }));
document.getElementById('chk-paving-kerb').addEventListener('change', e => changePaving('Krawężnik', { kerb: e.target.checked }));
document.getElementById('chk-paving-raised').addEventListener('change', e => changePaving(e.target.checked ? 'Podnieś nawierzchnię' : 'Połóż nawierzchnię na terenie',
    e.target.checked ? { level: groundFloorLevel(), round: 0 } : { level: undefined }));
document.getElementById('inp-paving-drop').addEventListener('change', () => {
    const highest = (groundFloorLevel() - groundLevel(projectData)) * 100 - 3;
    changePaving('Wysokość tarasu', { level: Math.round((groundFloorLevel() - numberFrom('inp-paving-drop', 0, highest) / 100) * 1000) / 1000 });
});
document.getElementById('inp-paving-tread').addEventListener('change', () => changePaving('Głębokość stopni', { tread: Math.round(numberFrom('inp-paving-tread', 20, 100)) / 100 }));
document.getElementById('sel-paving-rail').addEventListener('change', e => changePaving('Balustrada', { rail: e.target.value || undefined }));
document.getElementById('sel-cover-roof').addEventListener('change', e => changePaving('Rodzaj zadaszenia', { roof: e.target.value }));
document.getElementById('inp-cover-height').addEventListener('change', () => changePaving('Wysokość zadaszenia', { height: Math.round(numberFrom('inp-cover-height', 1.8, 6) * 100) / 100 }));
document.getElementById('btn-plinth-finish').addEventListener('click', () => document.getElementById('btn-materials').click());

// ---- Okno kolankowe i drzwi balkonowe ----
const selectedOpening = () => selectedItem?.type === 'OPENING'
    ? getActiveFloor().walls.find(w => w.id === selectedItem.wallId)?.openings?.find(o => o.id === selectedItem.id) : null;

function syncOpeningOptions() {
    const op = selectedOpening();
    if (op && op.type !== 'GARAGE_DOOR') {
        for (const key of ['width', 'height', 'sill']) document.getElementById(`inp-open-${key}`).value = op[key].toFixed(2);
        document.getElementById('chk-open-to-roof').checked = !!op.toRoof;
        document.getElementById('inp-open-low').value = (op.lowHeight || 0).toFixed(2);
        document.getElementById('chk-open-balcony').checked = !!op.balconyDoor;
        document.getElementById('chk-open-knee').checked = !!op.knee;
        if (op.knee) document.getElementById('inp-open-knee').value = op.knee.toFixed(2);
    }
    const isWindow = op ? op.type === 'WINDOW' : activeTool === 'PLACE_WINDOW';
    const knee = document.getElementById('chk-open-knee').checked, balcony = document.getElementById('chk-open-balcony').checked;
    document.getElementById('chk-open-knee').disabled = !isWindow || balcony;
    document.getElementById('chk-open-balcony').disabled = !isWindow || knee;
    document.getElementById('chk-open-to-roof').disabled = !isWindow || knee || balcony;
    document.getElementById('inp-open-knee').disabled = !isWindow || !knee;
    document.getElementById('inp-open-low').disabled = !op || !isWindow || knee || balcony || !!op.toRoof;
}

const KNEE_ERROR = 'Okno kolankowe pasuje tylko do ściany pod okapem dachu dwuspadowego, w miejscu, gdzie połać nad nią jest wolna.';

/** Okno zamienione na kolankowe: szczyt w miejscu załamania dachu, height to wysokość części pionowej. null, gdy się nie mieści. */
function fitKneeOpening(wall, op, floor, change = {}) {
    const next = { ...op, knee: numberFrom('inp-open-knee', 0.4, 3), ...change };
    const found = kneeWindow(projectData.roofs || [], wall, next);
    if (!found) return null;
    const top = found.top - floor.elevationY;
    if (change.sill === undefined) next.height = Math.min(next.height, top);
    next.sill = change.sill ?? top - next.height;
    next.height = top - next.sill;
    if (next.height < 0.3) return null;

    // Okno dachowe narysowane wcześniej tuż nad ścianą staje się częścią okna kolankowego
    const absorbed = (found.roof.windows || []).filter(w => w.side === found.window.side && Math.abs(w.along - found.window.along) < (w.width + next.width) / 2 && w.dist < 0.8);
    if (absorbed.length === 1 && !op.knee) {
        next.knee = absorbed[0].height;
        document.getElementById('inp-open-knee').value = next.knee.toFixed(2);
    }
    const roofs = roofsWithKnees().map(r => ({ ...r, windows: (r.windows || []).filter(w => !absorbed.includes(w)) }));
    const roof = roofs.find(r => r.id === found.roof.id);
    if (!kneeWindowFits(roofs, { roof, window: { ...found.window, height: next.knee } })) return null;
    return { opening: next, absorbed: absorbed.map(w => w.id) };
}

/** Usuwa okna dachowe, które weszły w skład okna kolankowego. */
function dropRoofWindows(ids) {
    if (ids.length) projectData.roofs.forEach(r => { r.windows = (r.windows || []).filter(w => !ids.includes(w.id)); });
}

function editKneeOpening(description, change = {}) {
    const op = selectedOpening();
    const wall = op && getActiveFloor().walls.find(w => w.id === selectedItem.wallId);
    const fitted = op && fitKneeOpening(wall, op, getActiveFloor(), change);
    if (op && !fitted) setTelemetry(KNEE_ERROR, true);
    if (fitted) {
        executeWithUndo(description, () => {
            dropRoofWindows(fitted.absorbed);
            Object.assign(selectedOpening(), fitted.opening, { toRoof: false });
            delete selectedOpening().kneeToFit;
        });
        const { width, height, knee } = fitted.opening, cm = v => Math.round(v * 100);
        setTelemetry(`Okno kolankowe: w ścianie ${cm(width)}×${cm(height)} cm, w połaci ${cm(width)}×${cm(knee)} cm${fitted.absorbed.length ? '. Połączono z oknem dachowym nad nim' : ''}`);
    }
    syncOpeningOptions();
}

/**
 * Okna odczytane z rzutu poddasza czekają w floor.plannedRoofWindows, aż powstanie nad nimi dach.
 * Wywoływać wewnątrz executeWithUndo. Zwraca liczbę wstawionych okien dachowych i kolankowych.
 */
function placePlannedWindows() {
    let count = 0;
    const roofs = projectData.roofs || [];
    for (const floor of projectData.floors) {
        for (const wall of floor.walls) {
            for (const op of (wall.openings || []).filter(o => o.kneeToFit)) {
                // Rzut nie podaje parapetu: wynika z wysokości okna i miejsca, w którym ściana spotyka dach
                const found = op.knee && kneeWindow(roofs, wall, op);
                const sill = found ? found.top - floor.elevationY - op.height : -1;
                if (sill < 0) continue;
                op.sill = Math.round(sill * 1000) / 1000;
                delete op.kneeToFit;
                count++;
            }
        }
    }
    currentKnees = collectKneeWindows();
    for (const floor of projectData.floors) {
        floor.plannedRoofWindows = (floor.plannedRoofWindows || []).filter(plan => {
            const found = roofWindowFromPlan(roofs, plan);
            if (!found) return true;
            const { roof, window } = found, rect = roofWindowRect(roof, window);
            // Okno z wcześniejszego importu tego samego rzutu już tu jest
            const isPlaced = (roof.windows || []).some(w => {
                const r = roofWindowRect(roof, w);
                return r.x0 < rect.x1 && rect.x0 < r.x1 && r.z0 < rect.z1 && rect.z0 < r.z1;
            });
            if (isPlaced) return false;
            if (!roofWindowFits(roofsWithKnees(), roof, window)) return true;
            roof.windows = [...(roof.windows || []), { id: nextId('rw'), ...window }];
            count++;
            return false;
        });
    }
    return count;
}

const plannedRoofWindowCount = () => projectData.floors.reduce((n, f) => n + (f.plannedRoofWindows || []).length, 0);

document.getElementById('chk-open-knee')?.addEventListener('change', e => {
    if (!selectedOpening()) {
        syncOpeningOptions();
    } else if (e.target.checked) {
        editKneeOpening('Zmień na okno kolankowe', { height: 1.35 });
    } else {
        executeWithUndo('Wyłącz okno kolankowe', () => { delete selectedOpening().knee; });
    }
});
document.getElementById('inp-open-low')?.addEventListener('change', () => {
    if (selectedOpening()) executeWithUndo('Zmień niższy bok okna', () => { selectedOpening().lowHeight = numberFrom('inp-open-low', 0, 5); });
});
document.getElementById('inp-open-knee')?.addEventListener('change', () => {
    if (selectedOpening()?.knee) editKneeOpening('Zmień część okna w połaci');
});
document.getElementById('chk-open-balcony')?.addEventListener('change', e => {
    if (!selectedOpening()) {
        if (e.target.checked) {
            document.getElementById('inp-open-sill').value = '0.00';
            document.getElementById('inp-open-height').value = '2.40';
        }
        syncOpeningOptions();
        return;
    }
    executeWithUndo(e.target.checked ? 'Zmień na drzwi balkonowe' : 'Zmień na okno', () => {
        const op = selectedOpening();
        op.balconyDoor = e.target.checked;
        if (e.target.checked) Object.assign(op, { sill: 0, height: Math.max(op.height, 2), toRoof: false });
    });
});

function startRoofItemTool(toolName) {
    selectedItem = null;
    const hasGable = (projectData.roofs || []).some(isPitched);
    if (hasGable) {
        // Dach musi być widoczny, żeby dało się w niego kliknąć
        projectData.showRoofMesh = true;
        if (!showAllFloorsInCad) projectData.activeFloorIndex = projectData.floors.length - 1;
    }
    if (toolName === 'PLACE_DORMER') document.getElementById('inp-dormer-top').value = (topFloorLevel() + 3).toFixed(2);
    rebuildEntireScene();
    if (!hasGable) setTelemetry('Najpierw dodaj dach dwuspadowy przyciskiem „Dach”.', true);
    else if (toolName === 'PLACE_DORMER') setTelemetry('Narzędzie: Lukarna (LPM: wskaż miejsce na połaci, Esc: zakończ). Odsunięcie 0 stawia ją na ścianie zewnętrznej.');
    else setTelemetry('Narzędzie: Okno dachowe (LPM: wstaw na połaci, Esc: zakończ). Kolejne okna wyrównują się do tego samego rzędu.');
}

function handleLeftClickToolAction(clientX, clientY, shiftHeld) {
    const floor = getActiveFloor();

    if (activeTool === 'MAP_PICK') {
        commitMapPick(clientX, clientY);
        return;
    }
    if (activeTool === 'LEVEL_PICK') {
        commitLevelPick(clientX, clientY);
        return;
    }

    if (activeTool === 'PAINT') {
        commitPaint(clientX, clientY, shiftHeld);
        return;
    }

    if (MEASURE_TOOLS.includes(activeTool)) {
        commitMeasure(clientX, clientY, shiftHeld);
        return;
    }

    if (activeTool === 'DRAW_WALL') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const snapped = resolveWallEndpointSnap(pt, wallChainStart, shiftHeld);
        if (!wallChainStart) {
            wallChainStart = { x: snapped.x, z: snapped.z };
        } else if (dist2D(wallChainStart, snapped) >= 0.15) {
            const thick = parseFloat(document.getElementById('inp-wall-thickness').value) || 0.24;
            const h = parseFloat(document.getElementById('inp-wall-height').value) || floor.defaultHeight;
            const startPt = { ...wallChainStart };
            const endPt = { x: snapped.x, z: snapped.z };
            const assembly = chosenAssembly(thick);
            executeWithUndo('Dodaj ścianę', () => {
                getActiveFloor().walls.push({
                    id: nextId('w'),
                    start: startPt,
                    end: endPt,
                    thickness: thick,
                    height: h,
                    ...(assembly && { assembly }),
                    openings: [],
                    mep: []
                });
            });
            wallChainStart = snapped.snappedNode ? null : endPt;
            clearPreviews();
        }
        return;
    }

    if (activeTool === 'DRAW_SLAB_OPENING') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const corner = snapToWallFaces(pt, floor.walls);
        if (!slabOpeningStart) {
            slabOpeningStart = corner;
            return;
        }
        const hole = {
            id: nextId('so'),
            x0: Math.min(slabOpeningStart.x, corner.x), z0: Math.min(slabOpeningStart.z, corner.z),
            x1: Math.max(slabOpeningStart.x, corner.x), z1: Math.max(slabOpeningStart.z, corner.z)
        };
        if (hole.x1 - hole.x0 < 0.2 || hole.z1 - hole.z0 < 0.2) return;
        slabOpeningStart = null;
        clearPreviews();
        executeWithUndo('Wytnij otwór w stropie', () => {
            const fl = getActiveFloor();
            fl.slabOpenings = [...(fl.slabOpenings || []), hole];
        });
        setTelemetry(`Wycięto otwór w stropie: ${(hole.x1 - hole.x0).toFixed(2)} × ${(hole.z1 - hole.z0).toFixed(2)} m (${floor.name})`);
        return;
    }

    if (activeTool === 'MIRROR_AXIS') {
        clickMirrorAxis(clientX, clientY, shiftHeld);
        return;
    }
    if (activeTool === 'PLACE_NOTE') {
        placeNote(clientX, clientY);
        return;
    }
    if (activeTool === 'PLACE_CHIMNEY') {
        placeChimney(clientX, clientY);
        return;
    }
    if (activeTool === 'TILE') {
        tileRoom(clientX, clientY);
        return;
    }
    if (activeTool === 'DRAW_KITCHEN') {
        clickKitchen(clientX, clientY);
        return;
    }
    if (activeTool === 'DRAW_BALCONY') {
        commitBalcony(clientX, clientY);
        return;
    }

    if (roofItemTypeOfTool()) {
        commitRoofItem(clientX, clientY);
        return;
    }

    if (activeTool === 'DRAW_STAIRS') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const corner = snapToWallFaces(pt, floor.walls);
        if (!stairStart) {
            stairStart = corner;
            return;
        }
        const stair = readNewStair(stairStart, corner);
        if (!stair) return;
        stair.id = nextId('st');
        stairStart = null;
        selectedItem = { type: 'STAIR', id: stair.id };
        executeWithUndo('Wstaw schody', () => {
            const fl = getActiveFloor();
            fl.stairs = [...(fl.stairs || []), stair];
        });
        selectTool('SELECT');
        loadStairOptions(stair);
        setTelemetry(`Wstawiono schody: ${describeStair(stair)}. Otwór w stropie nad nimi powstaje sam.`);
        return;
    }

    if (activeTool === 'DRAW_ROOF') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const corner = snapToWallFaces(pt, floor.walls);
        const isPoly = document.getElementById('sel-roof-type').value === 'POLY';
        if (!roofStart && !isPoly) {
            roofStart = corner;
            return;
        }
        let roof;
        if (isPoly) {
            // Dach nad obrysem aktywnej kondygnacji: prostokąty jej stropu bez otworów
            // Przy ścianach pod kątem strop jest schodkowy, więc dach dostaje obrys z lic ścian zewnętrznych.
            const isAngled = floor.walls.some(w => Math.abs(w.start.x - w.end.x) > 1e-3 && Math.abs(w.start.z - w.end.z) > 1e-3);
            const loops = isAngled ? outerOutlines(floor.walls) : [];
            const inside = poly => poly.reduce((hit, p, i) => { const q = poly[(i + 1) % poly.length]; return (p.z > corner.z) !== (q.z > corner.z) && corner.x < p.x + (q.x - p.x) * (corner.z - p.z) / (q.z - p.z) ? !hit : hit; }, false);
            const outline = loops.length === 1 ? loops[0] : loops.find(inside) || null;
            if (isAngled && !loops.length) { setTelemetry('Dach z obrysu: ściany zewnętrzne muszą tworzyć zamknięte pętle połączone końcami.', true); return; }
            if (isAngled && !outline) { setTelemetry('Dach z obrysu: kliknij wewnątrz budynku, nad którym ma stanąć dach.', true); return; }
            const rects = outline ? [] : floorFootprint(floor.walls).rects.map(r => ({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }));
            if (!outline && !rects.length) { setTelemetry('Dach z obrysu: ta kondygnacja nie ma zamkniętych ścian.', true); return; }
            const xs = outline ? outline.map(p => p.x) : rects.flatMap(r => [r.x0, r.x1]), zs = outline ? outline.map(p => p.z) : rects.flatMap(r => [r.z0, r.z1]);
            roof = { id: nextId('roof'), ...readRoofOptions({ x: Math.min(...xs), z: Math.min(...zs) }, { x: Math.max(...xs), z: Math.max(...zs) }), type: 'POLY', ridge: 'X', rects, ...(outline && { outline }) };
        } else {
            roof = { id: nextId('roof'), ...readRoofOptions(roofStart, corner) };
        }
        if (roof.x1 - roof.x0 < 0.5 || roof.z1 - roof.z0 < 0.5) return;
        roofStart = null;
        selectedItem = { type: 'ROOF', id: roof.id };
        let planned = 0;
        executeWithUndo('Dodaj dach', () => {
            projectData.roofs = [...(projectData.roofs || []), roof];
            projectData.showRoofMesh = true;
            planned = placePlannedWindows();
        });
        selectTool('SELECT');
        loadRoofOptions(roof);
        setTelemetry(`Dodano dach ${roofTypeName(roof)}: ${(roof.x1 - roof.x0).toFixed(2)} × ${(roof.z1 - roof.z0).toFixed(2)} m, ${isPitched(roof) ? 'kalenica' : 'wierzch'} ${formatElevation(ridgeHeight(roof))}. ${planned ? `Wstawiono okna odczytane z rzutu: ${planned}. ` : ''}Parametry zmienisz w pasku opcji.`);
        return;
    }

    if (activeTool === 'DRAW_PAVING') {
        commitPavingPoint(clientX, clientY, shiftHeld);
        return;
    }

    if (activeTool === 'MOVE_OBJECT') {
        commitMovingObject(clientX, clientY);
        return;
    }

    if (activeTool === 'PLACE_COLUMN') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        const colW = parseFloat(document.getElementById('inp-col-width')?.value) || 0.30;
        const colD = parseFloat(document.getElementById('inp-col-depth')?.value) || colW;
        const colH = parseFloat(document.getElementById('inp-col-height')?.value) || floor.defaultHeight;
        const isRound = !!document.getElementById('chk-col-round')?.checked;
        const snapX = Math.round(pt.x / 0.05) * 0.05;
        const snapZ = Math.round(pt.z / 0.05) * 0.05;

        executeWithUndo('Wstaw słup konstrukcyjny', () => {
            const fl = getActiveFloor();
            if (!fl.columns) fl.columns = [];
            fl.columns.push({
                id: nextId('col'),
                pos: { x: snapX, z: snapZ },
                width: colW,
                depth: colD,
                height: colH,
                round: isRound
            });
        });
        return;
    }

    if (activeTool === 'PLACE_WINDOW' || activeTool === 'PLACE_DOOR' || activeTool === 'PLACE_GARAGE_DOOR') {
        mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, activeCamera);
        const hits = raycaster.intersectObjects(wallPickMeshes, false);
        if (hits.length === 0) return;
        const hit = hits[0];
        const { wall, miter } = hit.object.userData;
        const wallLen = dist2D(wall.start, wall.end);
        let w, h, sill, opType, opColor;
        if (activeTool === 'PLACE_GARAGE_DOOR') {
            w = parseFloat(document.getElementById('inp-garage-width')?.value) || 5.00;
            h = parseFloat(document.getElementById('inp-garage-height')?.value) || 2.15;
            sill = 0.0;
            opType = 'GARAGE_DOOR';
            opColor = document.getElementById('sel-garage-color')?.value || 'anthracite';
        } else {
            w = parseFloat(document.getElementById('inp-open-width').value) || 1.20;
            h = parseFloat(document.getElementById('inp-open-height').value) || 1.50;
            sill = activeTool === 'PLACE_DOOR' ? 0.0 : readSill();
            opType = activeTool === 'PLACE_DOOR' ? 'DOOR' : 'WINDOW';
            opColor = 'anthracite';
        }

        let along = (hit.point.x - wall.start.x) * miter.dir.x + (hit.point.z - wall.start.z) * miter.dir.z;
        if (Math.abs(along - wallLen * 0.5) < 0.14) along = wallLen * 0.5;
        else along = Math.round(along / 0.05) * 0.05;

        if (along - w * 0.5 < 0.10 || along + w * 0.5 > wallLen - 0.10) return;
        const toRoof = opType === 'WINDOW' && document.getElementById('chk-open-to-roof').checked;
        const probe = { id: 'probe', dist: along, width: w, height: h, sill, toRoof };
        if (!computeWallShape({ ...wall, openings: [probe] }, miter, floor).openings.get('probe')) {
            setTelemetry('W tym miejscu otwór wystawałby w całości ponad dach. Obniż parapet albo wybierz wyższy fragment ściany.', true);
            return;
        }

        let placed = {
            id: nextId('op'), type: opType, dist: along, width: w, height: h, sill, color: opColor, flip: false,
            ...(toRoof && { toRoof }),
            ...(opType === 'WINDOW' && document.getElementById('chk-open-balcony').checked && { balconyDoor: true })
        }, absorbed = [];
        if (opType === 'WINDOW' && document.getElementById('chk-open-knee').checked) {
            const fitted = fitKneeOpening(wall, placed, floor);
            if (!fitted) {
                setTelemetry(KNEE_ERROR, true);
                return;
            }
            ({ opening: placed, absorbed } = fitted);
        }

        const actionName = opType === 'GARAGE_DOOR' ? 'Wstaw bramę garażową' : opType === 'DOOR' ? 'Wstaw drzwi' : 'Wstaw okno';
        executeWithUndo(actionName, () => {
            const targetW = getActiveFloor().walls.find(x => x.id === wall.id);
            if (targetW) {
                dropRoofWindows(absorbed);
                targetW.openings.push(placed);
            }
        });
        return;
    }

    if (activeTool === 'PLACE_FURNITURE') {
        const snap = computeCabinetSnapping(clientX, clientY);
        if (!snap) return;
        const cat = CATALOG_ITEMS[activeCatalogId] || CATALOG_ITEMS.cabinet_base_60, supply = deviceSupply(activeCatalogId, snap.pos, snap.rotY, cat.size);
        executeWithUndo(`Wstaw: ${cat.name}`, () => {
            getActiveFloor().furnitures.push({
                id: nextId('furn'),
                assetId: activeCatalogId,
                pos: { x: snap.pos.x, y: snap.pos.y - getActiveFloor().elevationY, z: snap.pos.z },
                rotY: snap.rotY,
                wallId: snap.wallId,
                hazard: cat.hazard,
                ...(snap.size && { customSize: snap.size })
            });
            if (supply) (getActiveFloor().mepPoints ||= []).push(supply);
        });
        if (supply) { showMepLayer('POWER'); setTelemetry(`Wstawiono: ${cat.name} razem z punktem „${typeOf(supply.category).name}” za nim. Można go przesunąć albo usunąć.`); }
        return;
    }

    if (activeTool === 'PLACE_MEP') {
        commitMep(clientX, clientY);
        return;
    }

    if (activeTool === 'DRAW_SECTION') {
        commitSectionLine(clientX, clientY, shiftHeld);
        return;
    }

    if (activeTool === 'DRAW_HEATING') {
        commitHeating(clientX, clientY);
        return;
    }

    if (activeTool === 'LINK_MEP') {
        linkMep(clientX, clientY);
        return;
    }

    if (activeTool === 'CALIBRATE') {
        const pt = getFloorIntersectionXZ(clientX, clientY);
        if (!pt) return;
        if (!calibrationPtA) {
            calibrationPtA = pt;
            setTelemetry('Kalibracja Rzutu 2D: Kliknij drugi punkt na linii wymiarowej rzutu.');
        } else {
            calibrationPtB = pt;
            const d = dist2D(calibrationPtA, calibrationPtB);
            setTelemetry(`Zmierzono odcinek (${d.toFixed(2)} jedn.). Wpisz wymiar rzeczywisty (m) po lewej i kliknij "Zatwierdź Skalę".`);
        }
        return;
    }

    if (activeTool === 'SELECT') {
        mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(mouseNDC, activeCamera);
        const hits = raycaster.intersectObjects(selectableObjects, true).filter(h => h.object.userData.kind !== 'NOTE' || isPlanMode());
        if (hits.length > 0) {
            const curr = pickedObject(hits[0]);
            if (curr) {
                handleSelectionByObject(curr, selectAdditive);
                return;
            }
        }
        if (selectAdditive) return; // Ctrl/Shift w puste miejsce nie gubi zaznaczenia
        setSelection([]);
        rebuildEntireScene();
        updateActiveToolSummary();
    }
}

/** Obiekt trafiony kliknięciem. Na rzucie ściana zasłania swoje okna i drzwi, więc w ich miejscu liczy się otwór. */
function pickedObject(hit) {
    let object = hit.object;
    while (object && !object.userData.kind) object = object.parent;
    if (object?.userData.kind !== 'WALL' || !is2DOrthoMode || isWallElevation2DMode) return object;
    const { wall } = object.userData, length = dist2D(wall.start, wall.end);
    const along = ((hit.point.x - wall.start.x) * (wall.end.x - wall.start.x) + (hit.point.z - wall.start.z) * (wall.end.z - wall.start.z)) / length;
    const opening = (wall.openings || []).find(o => Math.abs(along - o.dist) <= o.width / 2);
    return selectableObjects.find(o => opening && o.userData.kind === 'OPENING' && o.userData.opening?.id === opening.id) || object;
}

function handleSelectionByObject(curr, additive = false) {
    const { kind, wall, opening, furn, mep } = curr.userData;
    if (additive) {
        const item = objectItem(curr);
        if (!item) return;
        setSelection(toggleItem(selectionList(), item));
        rebuildEntireScene();
        updateActiveToolSummary();
        const list = selectionList();
        setTelemetry(list.length ? `${selectionSummary(list, SELECTION_NAMES)} (Ctrl/Shift+klik: dodaj lub ujmij, Delete: usuń, Esc: odznacz)` : 'Brak zaznaczenia');
        return;
    }
    selectedItems = [];
    if (kind === 'WALL') {
        selectedItem = { type: 'WALL', id: wall.id };
        const wThick = document.getElementById('inp-wall-thickness');
        const wH = document.getElementById('inp-wall-height');
        const wL = document.getElementById('inp-wall-length');
        if (wThick) wThick.value = wall.thickness;
        document.getElementById('sel-wall-assembly').value = wallAssembly(wall) || '';
        if (wH) wH.value = wall.height;
        const curLen = dist2D(wall.start, wall.end);
        if (wL) wL.value = curLen.toFixed(2);
        setTelemetry(`Zaznaczono ścianę [${wall.id}] | Długość: ${curLen.toFixed(2)} m | Grubość: ${(wall.thickness * 100).toFixed(0)} cm (na rzucie przeciągnij ścianę albo jej koniec)`);
    } else if (kind === 'OPENING') {
        selectedItem = { type: 'OPENING', id: opening.id, wallId: wall.id, opening };
        if (opening.type === 'GARAGE_DOOR') {
            const gw = document.getElementById('inp-garage-width');
            const gh = document.getElementById('inp-garage-height');
            const gc = document.getElementById('sel-garage-color');
            if (gw) gw.value = opening.width;
            if (gh) gh.value = opening.height;
            if (gc && opening.color) gc.value = opening.color;
            setTelemetry(`Zaznaczono bramę garażową [${opening.id}] | Wymiar: ${(opening.width * 100).toFixed(0)}×${(opening.height * 100).toFixed(0)} cm (Wymiary możesz edytować w pasku opcji lub Delete)`);
        } else {
            const wInput = document.getElementById('inp-open-width');
            const hInput = document.getElementById('inp-open-height');
            const sInput = document.getElementById('inp-open-sill');
            if (wInput) wInput.value = opening.width;
            if (hInput) hInput.value = opening.height;
            if (sInput) sInput.value = opening.sill;
            setTelemetry(`Zaznaczono stolarkę (${opening.type === 'DOOR' ? 'Drzwi' : opening.balconyDoor ? 'Drzwi balkonowe' : opening.knee ? 'Okno kolankowe' : 'Okno'}) [${opening.id}] | Wymiar: ${(opening.width * 100).toFixed(0)}×${(opening.height * 100).toFixed(0)} cm (Wymiary możesz edytować w pasku opcji lub Delete)`);
        }
    } else if (kind === 'FURNITURE') {
        selectedItem = { type: 'FURNITURE', id: furn.id };
        const cat = CATALOG_ITEMS[furn.assetId] || { name: furn.assetId, size: { x: 0.6, y: 0.85, z: 0.6 } };
        const size = furn.customSize || cat.size;
        const nameEl = document.getElementById('opt-furn-name');
        const wEl = document.getElementById('inp-furn-dim-x');
        const zEl = document.getElementById('inp-furn-dim-z');
        const yEl = document.getElementById('inp-furn-dim-y');
        const rotEl = document.getElementById('inp-furn-rot');
        if (nameEl) nameEl.textContent = cat.name;
        if (wEl) wEl.value = size.x.toFixed(2);
        if (zEl) zEl.value = size.z.toFixed(2);
        if (yEl) yEl.value = size.y.toFixed(2);
        if (rotEl) rotEl.value = String(Math.round(((furn.rotY || 0) * 180 / Math.PI) % 360));
        document.getElementById('btn-furn-configure').style.display = cat.configurable ? '' : 'none';
        setTelemetry(`Zaznaczono mebel: ${cat.name} [${furn.id}] | Wymiary: ${(size.x * 100).toFixed(0)}×${(size.z * 100).toFixed(0)}×${(size.y * 100).toFixed(0)} cm (Wymiary możesz edytować w pasku opcji lub Delete)`);
    } else if (kind === 'MEP' || kind === 'CEILING_LIGHT') {
        selectedItem = { type: kind, id: mep.id };
        setMepType(mep.category, mep);
        setTelemetry(`Zaznaczono: ${typeOf(mep.category).name} (M: przesuń, Delete: usuń)`);
    } else if (kind === 'HEATING_FIELD') {
        selectedItem = { type: kind, id: curr.userData.field.id };
        activeMepCategory = 'FLOOR_HEATING';
        setTelemetry('Zaznaczono: ogrzewanie podłogowe (M: przesuń, Delete: usuń)');
    } else if (kind === 'SLAB_OPENING') {
        const h = curr.userData.slabOpening;
        selectedItem = { type: 'SLAB_OPENING', id: h.id };
        setTelemetry(`Zaznaczono otwór w stropie | Wymiary: ${(h.x1 - h.x0).toFixed(2)} × ${(h.z1 - h.z0).toFixed(2)} m (Delete: usuń)`);
    } else if (ROOF_ITEMS[kind]) {
        const { roofItem, roof } = curr.userData;
        selectedItem = { type: kind, id: roofItem.id };
        setTelemetry(`Zaznaczono: ${describeRoofItem(kind, roof, roofItem)}`);
    } else if (kind === 'BALCONY') {
        const { balcony } = curr.userData;
        selectedItem = { type: 'BALCONY', id: balcony.id };
        setTelemetry(`Zaznaczono: ${describeBalcony(balcony)} (Delete: usuń)`);
    } else if (isPavingKind(kind)) {
        const { area } = curr.userData, item = pavingItem(area.id);
        selectedItem = { type: 'PAVING', id: area.id };
        pavingCorner = null;
        setTelemetry(isPlotArea(area) ? `Zaznaczono: ${pavingName(area).toLowerCase()} | ${plotSummary()}` : `Zaznaczono: ${pavingName(area).toLowerCase()} | ${finishName(pavingFinish(area))} | ${formatArea(item?.size || 0)}${area.kind === 'AREA' && isHighPaving(area) ? ' | Stopnie: kliknij jasny punkt na boku' : ''}`);
    } else if (kind === 'SECTION') {
        const { section } = curr.userData;
        selectedItem = { type: 'SECTION', id: section.id };
        setTelemetry(`Zaznaczono przekrój ${section.name} (M: przesuń, Delete: usuń). „Pokaż przekrój” otwiera widok.`);
    } else if (kind === 'NOTE') {
        const { note } = curr.userData;
        selectedItem = { type: 'NOTE', id: note.id };
        loadNoteOptions(note);
        setTelemetry(`Zaznaczono notatkę „${note.text}” (pasek opcji: tekst i wielkość, M: przesuń, Delete: usuń)`);
    } else if (kind === 'DIMENSION') {
        const { dimension } = curr.userData;
        selectedItem = { type: 'DIMENSION', id: dimension.id };
        setTelemetry(`Zaznaczono linię wymiarową: ${formatLength(dimensionDrawing(flatDimension(dimension)).length)} (M: przesuń, Delete: usuń)`);
    } else if (kind === 'STAIR') {
        const { stair } = curr.userData;
        selectedItem = { type: 'STAIR', id: stair.id };
        loadStairOptions(stair);
        setTelemetry(`Zaznaczono schody | ${describeStair(stair)} (Delete: usuń)`);
    } else if (kind === 'CHIMNEY') {
        const { chimney } = curr.userData;
        selectedItem = { type: 'CHIMNEY', id: chimney.id };
        setTelemetry(`Zaznaczono komin ${chimney.width.toFixed(2)} × ${chimney.depth.toFixed(2)} m, czapa na ${formatElevation(chimneyTopOf(chimney))} (M: przesuń, Delete: usuń)`);
    } else if (kind === 'ROOF' || kind === 'GABLE_FRAME') {
        const { roof } = curr.userData;
        selectedItem = { type: 'ROOF', id: roof.id };
        loadRoofOptions(roof);
        setTelemetry(`Zaznaczono dach ${roofTypeName(roof)} | ${(roof.x1 - roof.x0).toFixed(2)} × ${(roof.z1 - roof.z0).toFixed(2)} m, ${isPitched(roof) ? 'kalenica' : 'wierzch'} ${formatElevation(ridgeHeight(roof))} (Delete: usuń)`);
    } else if (kind === 'COLUMN') {
        const col = curr.userData.column;
        selectedItem = { type: 'COLUMN', id: col.id };
        const wInp = document.getElementById('inp-col-width');
        const dInp = document.getElementById('inp-col-depth');
        const hInp = document.getElementById('inp-col-height');
        const rInp = document.getElementById('chk-col-round');
        if (wInp) wInp.value = (col.width || 0.30).toFixed(2);
        if (dInp) dInp.value = (col.depth || col.width || 0.30).toFixed(2);
        if (hInp) hInp.value = (col.height || 2.75).toFixed(2);
        if (rInp) rInp.checked = !!col.round;
        setTelemetry(`Zaznaczono słup konstrukcyjny [${col.id}] | Wymiary: ${Math.round((col.width || 0.3)*100)}×${Math.round((col.depth || col.width || 0.3)*100)} cm, H=${(col.height || 2.75).toFixed(2)}m (M: przesuń, Delete: usuń)`);
    }
    rebuildEntireScene();
    updateActiveToolSummary();
}

function handleRightClickContextMenu(clientX, clientY) {
    if (isWalkthroughFPP) return;
    if (MEASURE_TOOLS.includes(activeTool)) {
        resetMeasure();
        clearPreviews();
        return;
    }

    mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, activeCamera);
    const hits = raycaster.intersectObjects(selectableObjects, true).filter(h => h.object.userData.kind !== 'NOTE' || isPlanMode());

    if (hits.length > 0) {
        const curr = pickedObject(hits[0]);
        if (curr) {
            handleSelectionByObject(curr);
        }
    }

    if (!selectedItem) {
        hideContextMenu();
        return;
    }

    const menu = document.getElementById('cad-context-menu');
    if (!menu) return;

    const titleEl = document.getElementById('ctx-header-title');
    let itemTitle = selectedItem.type;
    if (selectedItem.type === 'WALL') itemTitle = '🧱 ŚCIANA';
    else if (selectedItem.type === 'OPENING') itemTitle = '🪟 STOLARKA';
    else if (selectedItem.type === 'FURNITURE') {
        const f = getActiveFloor().furnitures?.find(x => x.id === selectedItem.id);
        const cat = f ? CATALOG_ITEMS[f.assetId] : null;
        itemTitle = cat ? `🛋️ ${cat.name.toUpperCase()}` : '🛋️ MEBEL';
    } else if (selectedItem.type === 'MEP' || selectedItem.type === 'CEILING_LIGHT') {
        itemTitle = typeOf(activeMepCategory).name.toUpperCase();
    } else if (selectedItem.type === 'HEATING_FIELD') {
        itemTitle = 'OGRZEWANIE PODŁOGOWE';
    } else if (selectedItem.type === 'COLUMN') {
        itemTitle = '🏛️ SŁUP / PODPORA';
    } else if (selectedItem.type === 'SLAB_OPENING') {
        itemTitle = 'OTWÓR W STROPIE';
    } else if (selectedItem.type === 'ROOF') {
        itemTitle = 'DACH';
    } else if (selectedItem.type === 'STAIR') {
        itemTitle = 'SCHODY';
    } else if (selectedItem.type === 'BALCONY') {
        itemTitle = 'BALKON';
    } else if (selectedItem.type === 'DIMENSION') {
        itemTitle = 'LINIA WYMIAROWA';
    } else if (selectedItem.type === 'PAVING') {
        itemTitle = pavingName(selectedPaving()).toUpperCase();
    } else if (selectedItem.type === 'SECTION') {
        itemTitle = 'PRZEKRÓJ';
    } else if (ROOF_ITEMS[selectedItem.type]) {
        itemTitle = ROOF_ITEMS[selectedItem.type].name.toUpperCase();
    }
    if (titleEl) titleEl.textContent = itemTitle;

    const rotItem = document.getElementById('ctx-action-rotate');
    if (rotItem) rotItem.style.display = selectedItem.type === 'FURNITURE' ? 'flex' : 'none';

    const voidRail = document.getElementById('ctx-action-void-rail');
    if (voidRail) voidRail.style.display = selectedItem.type === 'SLAB_OPENING' ? 'flex' : 'none';

    const moveItem = document.getElementById('ctx-action-move');
    if (moveItem) moveItem.style.display = ['SLAB_OPENING', 'ROOF', 'STAIR', 'BALCONY'].includes(selectedItem.type) || selectedPaving()?.kind === 'STRIP' ? 'none' : 'flex';

    // Constrain position to viewport
    const menuWidth = 195;
    const menuHeight = 185;
    const posX = Math.min(clientX, window.innerWidth - menuWidth - 8);
    const posY = Math.min(clientY, window.innerHeight - menuHeight - 8);

    menu.style.left = `${posX}px`;
    menu.style.top = `${posY}px`;
    menu.style.display = 'flex';
}

function hideContextMenu() {
    const menu = document.getElementById('cad-context-menu');
    if (menu) menu.style.display = 'none';
}

function startMovingSelectedItem() {
    if (!selectedItem) return;
    if (selectionList().length > 1 || selectedItem.type === 'NOTE' || selectedItem.type === 'CHIMNEY') { startMovingGroup(); return; }
    const item = selectedItem;
    const floor = getActiveFloor();
    hideContextMenu();
    if (item.type === 'PAVING') { startMovingPaving(); return; }
    if (item.type === 'SECTION' || (isSectionView() && item.type !== 'DIMENSION')) ensurePlanView(); // z boku nie widać położenia na planie
    if (item.type === 'SECTION') {
        movingObject = { type: 'SECTION', id: item.id, section: { ...allSections().find(s => s.id === item.id) } };
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry('Przesuwanie linii przekroju. Kliknij LPM w nowym miejscu (Esc: anuluj).');
        return;
    }

    if (item.type === 'FURNITURE') {
        const furn = floor.furnitures?.find(x => x.id === item.id);
        if (!furn) return;
        const cat = CATALOG_ITEMS[furn.assetId] || { name: 'Mebel', size: { x: 0.6, y: 0.85, z: 0.6 } };
        movingObject = {
            type: 'FURNITURE',
            id: furn.id,
            furnRef: furn,
            origPos: { ...furn.pos },
            origRotY: furn.rotY || 0,
            origWallId: furn.wallId || null,
            currentSnap: null
        };
        activeCatalogId = furn.assetId;
        freeFurnitureYaw = furn.rotY || 0;
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry(`✥ Przesuwanie mebla: "${cat.name}". Kliknij LPM w nowym miejscu (R = obróć o 45°, Esc = anuluj).`);
    } else if (item.type === 'OPENING') {
        const w = floor.walls.find(x => x.id === item.wallId);
        const op = w?.openings?.find(x => x.id === item.id);
        if (!op) return;
        movingObject = {
            type: 'OPENING',
            id: op.id,
            opRef: op,
            origWallId: item.wallId,
            origDist: op.dist,
            currentWallId: item.wallId,
            currentAlong: op.dist,
            valid: true
        };
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry(`✥ Przesuwanie stolarki (${op.type === 'DOOR' ? 'Drzwi' : 'Okno'}). Najedź na ścianę i kliknij LPM, aby zatwierdzić (Esc = anuluj).`);
    } else if (isMepItem(item)) {
        startMovingMep(item.id);
    } else if (item.type === 'HEATING_FIELD') {
        const field = floor.floorHeating?.find(f => f.id === item.id);
        if (!field) return;
        movingObject = { type: item.type, id: item.id, rect: { ...field }, basePt: null };
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry('Przesuwanie pola podłogówki (LPM: postaw, Esc: anuluj).');
    } else if (item.type === 'WALL') {
        const w = floor.walls.find(x => x.id === item.id);
        if (!w) return;
        movingObject = {
            type: 'WALL',
            id: w.id,
            wallRef: w,
            origStart: { ...w.start },
            origEnd: { ...w.end },
            basePt: null,
            currentDelta: null
        };
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry(`✥ Przesuwanie ściany. Przesuń kursor i kliknij LPM, aby zatwierdzić nowe położenie (Esc = anuluj).`);
    } else if (ROOF_ITEMS[item.type]) {
        const found = selectedRoofItem();
        if (!found) return;
        movingObject = { type: item.type, id: item.id, item: { ...found.item } };
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry(`✥ Przesuwanie: ${ROOF_ITEMS[item.type].name}. Kliknij LPM w nowym miejscu na połaci (Esc = anuluj).`);
    } else if (item.type === 'DIMENSION') {
        const dimension = selectedDimension();
        if (!dimension) return;
        if (!isSectionView()) ensurePlanView();
        movingObject = { type: 'DIMENSION', id: item.id, dimension: { ...dimension } };
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry('✥ Przesuwanie linii wymiarowej. Kliknij LPM tam, gdzie ma przebiegać (Esc = anuluj).');
    } else if (item.type === 'COLUMN') {
        const c = floor.columns?.find(x => x.id === item.id);
        if (!c) return;
        movingObject = {
            type: 'COLUMN',
            id: c.id,
            colRef: c,
            origPos: { ...c.pos },
            currentColPos: { ...c.pos }
        };
        selectTool('MOVE_OBJECT');
        rebuildEntireScene();
        setTelemetry(`✥ Przesuwanie słupa. Kliknij LPM w nowym miejscu na rzucie (Esc = anuluj).`);
    }
}

function cancelMovingObject() {
    if (!movingObject) return;
    movingObject = null;
    pavingOverride = null;
    clearPreviews();
    rebuildEntireScene();
    selectTool('SELECT');
    setTelemetry('Anulowano przesuwanie obiektu.');
}

function commitMovingObject(clientX, clientY) {
    if (!movingObject) return;
    const fl = getActiveFloor();

    if (movingObject.type === 'GROUP') {
        commitGroupMove(clientX, clientY);
        return;
    }
    if (isMepItem(movingObject)) {
        commitMep(clientX, clientY);
        return;
    }
    if (movingObject.type === 'HEATING_FIELD') {
        commitHeating(clientX, clientY);
        return;
    }
    if (movingObject.type === 'PAVING') {
        const moved = movedPaving(clientX, clientY), { id } = movingObject;
        if (!moved) return;
        movingObject = pavingOverride = null;
        clearPreviews();
        executeWithUndo(`Przesuń: ${pavingName(moved.area).toLowerCase()}`, () => {
            pavingAreas().forEach(a => { if (a.kind === 'LIMIT' && moved.area.kind === 'PLOT') a.points = movePoints(a.points, moved); });
            pavingAreas().find(a => a.id === id).points = moved.area.points;
        });
        selectTool('SELECT');
        rebuildEntireScene();
        setTelemetry(isPlotArea(moved.area) ? plotSummary() : 'Przesunięto nawierzchnię.');
        return;
    }
    if (movingObject.type === 'SECTION') {
        const { id, section: { a, b } } = movingObject;
        movingObject = null;
        clearPreviews();
        executeWithUndo('Przesuń linię przekroju', () => { Object.assign(allSections().find(s => s.id === id), { a, b }); });
        selectTool('SELECT');
        setTelemetry('Przesunięto linię przekroju.');
        return;
    }
    if (movingObject.type === 'DIMENSION') {
        const { id, dimension } = movingObject, { a, b } = flatDimension(dimension), pt = dimensionPointAt(clientX, clientY);
        if (!pt) return;
        movingObject = null;
        clearPreviews();
        executeWithUndo('Przesuń linię wymiarową', () => { allDimensions(dimensionOwner()).find(d => d.id === id).offset = dimensionOffset(a, b, pt); });
        selectTool('SELECT');
        setTelemetry('Przesunięto linię wymiarową.');
        return;
    }

    if (movingObject.type === 'FURNITURE') {
        const snap = movingObject.currentSnap || computeCabinetSnapping(clientX, clientY, movingObject.furnRef);
        if (!snap) return;
        const furnId = movingObject.id;
        const newPos = { x: snap.pos.x, y: snap.pos.y - fl.elevationY, z: snap.pos.z };
        const newRotY = snap.rotY;
        const newWallId = snap.wallId;

        executeWithUndo(`Przesuń mebel [${furnId}]`, () => {
            const f = fl.furnitures?.find(x => x.id === furnId);
            if (f) {
                f.pos = { ...newPos };
                f.rotY = newRotY;
                f.wallId = newWallId;
                if (snap.size) f.customSize = snap.size;
            }
        });
        setTelemetry(`Przesunięto mebel na nową pozycję.`);
        movingObject = null;
        clearPreviews();
        rebuildEntireScene();
        selectTool('SELECT');
        return;
    }

    if (movingObject.type === 'OPENING') {
        if (!movingObject.valid || !movingObject.currentWallId) {
            setTelemetry('Nieprawidłowa pozycja otworu na ścianie (zbyt blisko narożnika).', true);
            return;
        }
        const opId = movingObject.id;
        const oldWallId = movingObject.origWallId;
        const newWallId = movingObject.currentWallId;
        const newDist = movingObject.currentAlong;

        executeWithUndo(`Przesuń otwór [${opId}]`, () => {
            const oldW = fl.walls.find(x => x.id === oldWallId);
            const opIdx = oldW?.openings?.findIndex(x => x.id === opId);
            if (opIdx !== undefined && opIdx >= 0) {
                const [op] = oldW.openings.splice(opIdx, 1);
                op.dist = newDist;
                const newW = fl.walls.find(x => x.id === newWallId);
                if (newW) {
                    if (!newW.openings) newW.openings = [];
                    newW.openings.push(op);
                }
            }
        });
        const isKnee = !!movingObject.opRef.knee;
        movingObject = null;
        clearPreviews();
        rebuildEntireScene();
        selectTool('SELECT');
        if (isKnee && !currentKnees.has(opId)) setTelemetry(`${KNEE_ERROR} Tutaj zostało zwykłym oknem.`, true);
        else setTelemetry('Przesunięto otwór na nową pozycję.');
        return;
    }

    if (movingObject.type === 'WALL') {
        const delta = movingObject.currentDelta;
        if (!delta || (Math.abs(delta.x) < 0.01 && Math.abs(delta.z) < 0.01)) {
            movingObject = null;
            clearPreviews();
            rebuildEntireScene();
            selectTool('SELECT');
            return;
        }
        const wallId = movingObject.id;
        executeWithUndo(`Przesuń ścianę [${wallId}]`, () => { fl.walls = moveWall(fl.walls, wallId, delta); });
        setTelemetry(`Przesunięto ścianę.`);
        movingObject = null;
        clearPreviews();
        rebuildEntireScene();
        selectTool('SELECT');
        return;
    }

    if (movingObject.type === 'COLUMN') {
        const pt = movingObject.currentColPos;
        if (!pt) return;
        const colId = movingObject.id;
        executeWithUndo(`Przesuń słup [${colId}]`, () => {
            const c = fl.columns?.find(x => x.id === colId);
            if (c) {
                c.pos.x = Math.round(pt.x / 0.05) * 0.05;
                c.pos.z = Math.round(pt.z / 0.05) * 0.05;
            }
        });
        setTelemetry(`Przesunięto słup konstrukcyjny.`);
        movingObject = null;
        clearPreviews();
        rebuildEntireScene();
        selectTool('SELECT');
        return;
    }
}

function requestDeleteSelectedItemWithConfirm() {
    if (!selectedItem) {
        setTelemetry('Brak zaznaczonego obiektu do usunięcia.', true);
        return;
    }
    const dialog = document.getElementById('cad-confirm-dialog');
    const msgEl = document.getElementById('confirm-dialog-msg');
    if (selectionList().length > 1) {
        const list = selectionList(), parts = selectionSummary(list, SELECTION_NAMES).replace(/^Zaznaczono \d+: /, '');
        if (msgEl) msgEl.textContent = `Czy na pewno chcesz usunąć zaznaczone elementy (${list.length}): ${parts}?`;
        if (dialog) dialog.classList.add('show');
        return;
    }
    let itemLabel = selectedItem.type;
    if (selectedItem.type === 'WALL') itemLabel = 'Ściana';
    else if (selectedItem.type === 'OPENING') itemLabel = 'Stolarka otworowa (Okno / Drzwi)';
    else if (selectedItem.type === 'FURNITURE') {
        const f = getActiveFloor().furnitures?.find(x => x.id === selectedItem.id);
        const cat = f ? CATALOG_ITEMS[f.assetId] : null;
        itemLabel = cat ? `Mebel: "${cat.name}"` : 'Mebel';
    } else if (selectedItem.type === 'MEP' || selectedItem.type === 'CEILING_LIGHT') {
        itemLabel = typeOf(currentPoint(selectedItem.id)?.mep.category).name;
    } else if (selectedItem.type === 'HEATING_FIELD') {
        itemLabel = 'Ogrzewanie podłogowe';
    } else if (selectedItem.type === 'COLUMN') {
        itemLabel = 'Słup konstrukcyjny / podpora';
    } else if (selectedItem.type === 'SLAB_OPENING') {
        itemLabel = 'Otwór w stropie';
    } else if (selectedItem.type === 'ROOF') {
        itemLabel = 'Dach';
    } else if (selectedItem.type === 'STAIR') {
        itemLabel = 'Schody';
    } else if (selectedItem.type === 'BALCONY') {
        itemLabel = 'Balkon';
    } else if (selectedItem.type === 'DIMENSION') {
        itemLabel = 'Linia wymiarowa';
    } else if (selectedItem.type === 'PAVING') {
        itemLabel = pavingName(selectedPaving());
    } else if (selectedItem.type === 'SECTION') {
        itemLabel = `Przekrój ${currentSection()?.name} razem z jego wymiarami`;
    } else if (ROOF_ITEMS[selectedItem.type]) {
        itemLabel = selectedItem.type === 'DORMER' ? 'Lukarna' : 'Okno dachowe';
    }
    if (msgEl) msgEl.textContent = `Czy na pewno chcesz usunąć obiekt: ${itemLabel} (ID: ${selectedItem.id})?`;
    if (dialog) dialog.classList.add('show');
}

/** Usuwa jeden element z danych piętra albo projektu. */
function removeItem(fl, item) {
    if (item.type === 'WALL') {
        fl.walls = fl.walls.filter(w => w.id !== item.id);
    } else if (item.type === 'OPENING') {
        const w = fl.walls.find(x => x.id === item.wallId);
        if (w) w.openings = w.openings.filter(o => o.id !== item.id);
    } else if (item.type === 'COLUMN') {
        fl.columns = (fl.columns || []).filter(c => c.id !== item.id);
    } else if (item.type === 'SLAB_OPENING') {
        fl.slabOpenings = (fl.slabOpenings || []).filter(h => h.id !== item.id);
    } else if (ROOF_ITEMS[item.type]) {
        const { list } = ROOF_ITEMS[item.type];
        projectData.roofs.forEach(r => { r[list] = (r[list] || []).filter(x => x.id !== item.id); });
    } else if (item.type === 'BALCONY') {
        fl.balconies = allBalconies(fl).filter(b => b.id !== item.id);
    } else if (item.type === 'DIMENSION') {
        const owner = dimensionOwner();
        owner.dimensions = allDimensions(owner).filter(d => d.id !== item.id);
    } else if (item.type === 'PAVING') {
        projectData.outdoor.areas = pavingAreas().filter(a => a.id !== item.id);
    } else if (item.type === 'SECTION') {
        projectData.sections = allSections().filter(s => s.id !== item.id);
    } else if (item.type === 'STAIR') {
        fl.stairs = (fl.stairs || []).filter(s => s.id !== item.id);
    } else if (item.type === 'ROOF') {
        projectData.roofs = (projectData.roofs || []).filter(r => r.id !== item.id);
    } else if (item.type === 'CHIMNEY') {
        projectData.chimneys = (projectData.chimneys || []).filter(c => c.id !== item.id);
    } else if (item.type === 'FURNITURE') {
        fl.furnitures = fl.furnitures.filter(f => f.id !== item.id);
    } else if (isMepItem(item)) {
        removePoint(fl, item.id);
        fl.mepLinks = (fl.mepLinks || []).filter(l => l.switchId !== item.id && l.lightId !== item.id);
    } else if (item.type === 'HEATING_FIELD') {
        fl.floorHeating = (fl.floorHeating || []).filter(f => f.id !== item.id);
    } else if (item.type === 'NOTE') {
        fl.notes = (fl.notes || []).filter(n => n.id !== item.id);
    }
}

function deleteSelectedItem() {
    if (!selectedItem) {
        setTelemetry('Brak zaznaczonego obiektu. Kliknij obiekt narzędziem „Wybierz”.', true);
        return;
    }
    const items = withoutCovered(selectionList());
    setSelection([]);
    const what = items.length > 1 ? selectionSummary(items, SELECTION_NAMES).replace('Zaznaczono', 'Usuń') : `Usuń zaznaczony obiekt (${items[0].type})`;
    executeWithUndo(what, () => {
        const fl = getActiveFloor();
        items.forEach(item => removeItem(fl, item));
    });
    rebuildEntireScene();
    updateActiveToolSummary();
    setTelemetry(items.length > 1 ? `Usunięto ${countOf(items.length)}.` : `Usunięto obiekt [${items[0].id}].`);
}

// ============================================================================
// 8. CAMERA MODES (3D Orbit, 2D Ortho, 2D Wall Elevation & Walkthrough FPP)
// ============================================================================
function updateCameraTransform() {
    updateViewDependentVisibility();
    if (isWalkthroughFPP) return;
    queueMicrotask(scalePavingHandles); // po ustawieniu kamery
    if (builtSectionId !== (isSectionView() ? viewedSectionId : null)) { // przekrój pokazuje cały dom i własne wypełnienia
        rebuildEntireScene();
        updateActiveToolSummary();
    }
    const aspect = window.innerWidth / window.innerHeight;

    if (is2DOrthoMode) {
        activeCamera = orthoCamera;
        orthoCamera.left = -camOrbit.orthoScale * aspect;
        orthoCamera.right = camOrbit.orthoScale * aspect;
        orthoCamera.top = camOrbit.orthoScale;
        orthoCamera.bottom = -camOrbit.orthoScale;
        orthoCamera.near = 0.1;
        orthoCamera.updateProjectionMatrix();
        orthoCamera.position.set(camOrbit.target.x, 30, camOrbit.target.z);
        orthoCamera.lookAt(camOrbit.target.x, 0, camOrbit.target.z);
    } else if (isWallElevation2DMode) {
        activeCamera = orthoCamera;
        orthoCamera.left = -camOrbit.orthoScale * aspect;
        orthoCamera.right = camOrbit.orthoScale * aspect;
        orthoCamera.top = camOrbit.orthoScale;
        orthoCamera.bottom = -camOrbit.orthoScale;
        orthoCamera.near = 0.05;
        if (isSectionView()) placeSectionCamera();
        else {
            orthoCamera.position.copy(camOrbit.target).addScaledVector(elevationNormal, 1.4);
            orthoCamera.lookAt(camOrbit.target);
        }
        orthoCamera.updateProjectionMatrix();
    } else {
        activeCamera = perspCamera;
        perspCamera.fov = 58;
        perspCamera.updateProjectionMatrix();
        const x = camOrbit.target.x + camOrbit.distance * Math.cos(camOrbit.pitch) * Math.sin(camOrbit.yaw);
        const y = camOrbit.target.y + camOrbit.distance * Math.sin(camOrbit.pitch);
        const z = camOrbit.target.z + camOrbit.distance * Math.cos(camOrbit.pitch) * Math.cos(camOrbit.yaw);
        perspCamera.position.set(x, y, z);
        perspCamera.lookAt(camOrbit.target);
    }

    activeCamera.updateMatrixWorld();
    placeMeasureLabel();
    for (const group of [dimensionGroup, sectionGroup, plotMarks]) group?.traverse(o => { if (o.userData.maxScale) scaleDimensionCaption(o); });
    mepPlanItems.forEach(({ group }) => scaleMepSymbol(group));
    syncHudNavigationUI();
}

function syncHudNavigationUI() {
    const compassDial = document.getElementById('compass-dial');
    if (compassDial) {
        const deg = (is2DOrthoMode ? 0 : (camOrbit.yaw * 180) / Math.PI) + sunNorth();
        compassDial.style.transform = `rotate(${deg.toFixed(1)}deg)`;
        compassDial.querySelectorAll('.compass-dir-btn').forEach(btn => {
            if (btn.classList.contains('dir-n') || btn.classList.contains('dir-s')) {
                btn.style.transform = `translateX(-50%) rotate(${(-deg).toFixed(1)}deg)`;
            } else {
                btn.style.transform = `translateY(-50%) rotate(${(-deg).toFixed(1)}deg)`;
            }
        });
    }

    const centerBtn = document.getElementById('compass-center-btn');
    if (centerBtn) {
        centerBtn.textContent = (is2DOrthoMode || isWallElevation2DMode) ? '2D' : '3D';
    }

    const camBtn = document.getElementById('btn-toggle-cam');
    if (camBtn) {
        if (isSectionView()) setButtonLabel(camBtn, 'Widok Przekrój');
        else if (isWallElevation2DMode) setButtonLabel(camBtn, 'Widok 2D Ściana');
        else if (is2DOrthoMode) setButtonLabel(camBtn, 'Widok 2D Rzut');
        else setButtonLabel(camBtn, 'Widok 3D Orbit');
    }

    document.getElementById('qs-view-top')?.classList.toggle('active', is2DOrthoMode);
    document.getElementById('qs-view-wall')?.classList.toggle('active', isWallElevation2DMode && !isSectionView());
    document.getElementById('qs-view-section').classList.toggle('active', isSectionView());
    document.getElementById('qs-view-iso')?.classList.toggle('active', !is2DOrthoMode && !isWallElevation2DMode);
}

function enterWallElevation2D() {
    const floor = getActiveFloor();
    const w = lastHoveredWallInfo?.wall || floor.walls[0];
    if (!w) return;
    const dir = normalize2D({ x: w.end.x - w.start.x, z: w.end.z - w.start.z });
    const n = lastHoveredWallInfo?.normal || new THREE.Vector3(-dir.z, 0, dir.x);
    const midX = (w.start.x + w.end.x) * 0.5;
    const midZ = (w.start.z + w.end.z) * 0.5;
    const midY = floor.elevationY + w.height * 0.5;

    elevationWall = w;
    viewedSectionId = null;
    isWallElevation2DMode = true;
    is2DOrthoMode = false;
    camOrbit.orthoScale = 2.2;
    camOrbit.target.set(midX, midY, midZ);
    elevationNormal.set(n.x, 0, n.z).normalize();
    updateCameraTransform();
    setTelemetry('Widok 2D Rozwinięcia Ściany (Brak przesłaniania) | Kliknij "3D" na kompasie lub "Widok: 2D Ściana", aby wrócić do 3D Orbit.');
}

function closeAllDropdownMenus() {
    document.querySelectorAll('.dropdown-panel.show').forEach(panel => panel.classList.remove('show'));
    document.querySelectorAll('[data-dropdown-toggle].open').forEach(btn => btn.classList.remove('open'));
}

// Top Bar Dropdown Toggle Logic
document.querySelectorAll('[data-dropdown-toggle]').forEach(toggleBtn => {
    toggleBtn.addEventListener('click', e => {
        e.stopPropagation();
        const menuId = toggleBtn.dataset.dropdownToggle;
        const menuEl = document.getElementById(menuId);
        if (!menuEl) return;
        const isAlreadyOpen = menuEl.classList.contains('show');
        closeAllDropdownMenus();
        if (!isAlreadyOpen) {
            menuEl.classList.add('show');
            toggleBtn.classList.add('open');
        }
    });
});

// Prevent clicks inside dropdown panels from immediately closing the panel when adjusting numeric inputs/sliders
document.querySelectorAll('.dropdown-panel').forEach(panel => {
    panel.addEventListener('click', e => {
        e.stopPropagation();
    });
});

window.addEventListener('click', () => {
    closeAllDropdownMenus();
});

/** Przeglądarka odmawia, gdy okno nie jest na wierzchu; kursor blokuje wtedy następne kliknięcie w widok. */
function lockPointer() {
    Promise.resolve(canvas.requestPointerLock()).catch(err => logToHost('DEBUG', 'WALK', `Kursor nie został zablokowany: ${err.message}`));
}

function toggleWalkthroughFPP() {
    isWalkthroughFPP = !isWalkthroughFPP;
    resetMeasure();
    clearPreviews();
    closeAllDropdownMenus();

    const hudEl = document.getElementById('walkthrough-hud');
    if (hudEl) hudEl.style.display = isWalkthroughFPP ? 'flex' : 'none';

    const bottomLeftHud = document.getElementById('bottom-left-hud');
    if (bottomLeftHud) bottomLeftHud.style.display = isWalkthroughFPP ? 'none' : 'flex';

    const viewToolbar = document.getElementById('view-toolbar');
    if (viewToolbar) viewToolbar.style.display = isWalkthroughFPP ? 'none' : '';

    [['btn-mode-project', !isWalkthroughFPP], ['btn-walkthrough', isWalkthroughFPP]].forEach(([id, isOn]) => {
        const btn = document.getElementById(id);
        btn?.classList.toggle('active', isOn);
        btn?.setAttribute('aria-pressed', String(isOn));
    });

    if (isWalkthroughFPP) {
        if (!isSceneSet) lampsOff.clear();
        isRoomLightingOn = !isSceneSet || allLamps().some(l => !lampsOff.has(l.mep.id));
        activeCamera = perspCamera;
        perspCamera.fov = 70; // 20mm Full-Frame architectural wide angle
        perspCamera.updateProjectionMatrix();
        standBeforeHouse();
        lockPointer();
        setTelemetry(`TRYB SPACERU FPP | Ruch: WASD + Shift | Interakcja (Włączniki / Drzwi / Szafki): LPM lub E | Piętro: klawisze ${projectData.floors.map((f, i) => `[${i + 1}] ${f.name}`).join(' / ')} | Wyjście: Tab`);
    } else {
        if (document.pointerLockElement) document.exitPointerLock();
        isRoomLightingOn = true;
        if (!isSceneSet) lampsOff.clear();
        interiorLight.intensity = interiorSideLight.intensity = 0;
        applyTimeOfDay(projectData.timeOfDayHours);
        updateCameraTransform();
    }
    rebuildEntireScene();
    updateActiveToolSummary();
}

function triggerWalkthroughInteraction(clientX = null, clientY = null) {
    let ndc;
    if (clientX !== null && clientY !== null && document.pointerLockElement !== canvas) {
        ndc = new THREE.Vector2(
            (clientX / window.innerWidth) * 2 - 1,
            -(clientY / window.innerHeight) * 2 + 1
        );
    } else {
        ndc = new THREE.Vector2(0, 0);
    }
    perspCamera.updateMatrixWorld();
    raycaster.setFromCamera(ndc, perspCamera);
    const hits = raycaster.intersectObjects(walkthroughInteractables, true);
    if (hits.length > 0 && hits[0].distance <= 3.8) {
        let obj = hits[0].object;
        while (obj && !obj.userData.interactable) obj = obj.parent;
        if (obj && obj.userData.interactable) {
            obj.userData.interactable.interact();
            walkSolids = null;
        }
    }
}

// ============================================================================
// 9. SUN TIME-OF-DAY & REALTIME RENDER LOOP
// ============================================================================
function applyTimeOfDay(hours) {
    projectData.timeOfDayHours = hours;
    const hInt = Math.floor(hours);
    const mInt = Math.floor((hours - hInt) * 60);
    document.getElementById('lbl-time').textContent = `${String(hInt).padStart(2, '0')}:${String(mInt).padStart(2, '0')}`;
    const slider = document.getElementById('inp-time-of-day');
    if (slider && parseFloat(slider.value) !== hours) slider.value = String(hours);

    const position = sunPosition(sunDate(), hours, sunPlace());
    paintSky(position.altitude, sunDirection(position, sunNorth()));
    if (position.altitude > -0.833) {
        // Tuż przy horyzoncie światło musi iść choć trochę z góry
        const { x, y, z } = sunDirection({ ...position, altitude: Math.max(0.5, position.altitude) }, sunNorth());
        sunLight.position.set(x * 32, y * 32, z * 32);
        const warmFactor = Math.max(0, Math.min(1, position.altitude / 26));
        daylight = 0.15 + 0.85 * warmFactor;
        sunLight.color.setRGB(1.0, 0.68 + 0.29 * warmFactor, 0.42 + 0.50 * warmFactor);
        sunLight.intensity = 0.5 + 1.9 * warmFactor;
        hemiLight.intensity = 0.10 + 0.22 * warmFactor; // resztę światła z góry daje mapa otoczenia
        scene.background.setRGB(0.08 + 0.08 * warmFactor, 0.10 + 0.12 * warmFactor, 0.14 + 0.18 * warmFactor);
    } else {
        daylight = 0;
        sunLight.position.set(-8, 12, -8);
        sunLight.color.setHex(0x4c6ef5);
        sunLight.intensity = 0.12;
        hemiLight.intensity = 0.08;
        scene.background.setHex(0x090b10);
    }
    bakeEnvironment();
    if (isSectionView()) lightSection();
    else if (!isWalkthroughFPP) {
        interiorLight.intensity = interiorSideLight.intensity = 0;
        interiorSideLight.position.set(6, 4, 3);
    }
    invalidateShadows();
}

let lastFrameTime = performance.now();

/** Czy na balkonie można stanąć w tym miejscu: balustrada zatrzymuje pół kroku przed sobą. */
function isOnBalcony(balcony, floor, x, z) {
    if (x < balcony.x0 || x > balcony.x1 || z < balcony.z0 || z > balcony.z1) return false;
    if (balcony.rail === 'NONE') return true;
    const others = allBalconies(floor).filter(b => b.id !== balcony.id), gap = 0.3;
    return !railingEdges(balcony, floor.walls, others)
        .some(e => x > e.x0 - gap && x < e.x1 + gap && z > e.z0 - gap && z < e.z1 + gap);
}

/** Wewnątrz cokołu i piwnicy nie ma gruntu, po którym dałoby się przejść. */
function isUnderHouse(x, z) {
    const { index, height } = currentPlinth();
    return (index > 0 || height > 0) && projectData.floors.slice(0, index + 1).some(f => storeyOutline(f).contains(x, z));
}

/** Najwyższe podłoże (teren, strop, stopień), na które można wejść z wysokości y. -Infinity, gdy żadnego nie ma. */
function groundHeightAt(x, z, y) {
    const levels = isUnderHouse(x, z) ? [] : [gardenBase(x, z)]; // pod tarasem nie ma gruntu, po którym dałoby się przejść
    projectData.floors.forEach((floor, i) => {
        if (getFootprint(floor.id, floor.walls, slabHoles(i)).contains(x, z) || onSpiralSlab(i, x, z)) levels.push(floor.elevationY);
        if (allBalconies(floor).some(b => isOnBalcony(b, floor, x, z))) levels.push(floor.elevationY);
        for (const stair of (floor.stairs || [])) {
            const tread = treadHeightAt(stairTreads(stair, stairHeight(i)), x, z);
            if (tread !== null) levels.push(floor.elevationY + tread);
        }
    });
    return Math.max(...levels.filter(l => l <= y + MAX_STEP));
}

/** Przeszkody całego budynku: ściany, słupy i zamknięte otwory. Meble nie zatrzymują. */
function getWalkSolids() {
    walkSolids ??= [...frameSolids(), ...outdoorSolids(), ...fenceSolids(), ...gardenSolids(), ...railSolids(), ...projectData.floors.flatMap(floor => [
        ...wallSolids(floor.walls, floor.elevationY, op => openPassages.get(op.id)?.() || null),
        ...(floor.columns || []).map(c => boxSolid(c.pos.x, c.pos.z, c.width || 0.3, c.depth || c.width || 0.3, floor.elevationY, floor.elevationY + (c.height || 2.75), THREE.MathUtils.degToRad(c.rotY || 0)))
    ])];
    return walkSolids;
}

/** Balustrady tarasów i słupy zadaszeń. */
function outdoorSolids() {
    if (!isOutdoorOn()) return [];
    const ground = groundLevel(projectData), house = houseOnGround(), layout = getPavingLayout();
    const rails = layout.flatMap(item => railRuns(item, layout, house, ground)).map(({ a, b, ya, yb }) => boxSolid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2,
        Math.hypot(b[0] - a[0], b[1] - a[1]), 0.06, ground + Math.min(ya, yb), ground + Math.max(ya, yb) + RULES.railHeight, Math.atan2(a[1] - b[1], b[0] - a[0])));
    const posts = coverAreas().flatMap(area => {
        const r = coverRect(area), top = ground + coverBase(r) + area.height;
        return coverPosts(r, house).map(([x, z]) => boxSolid(x, z, 0.12, 0.12, ground, top));
    });
    return [...rails, ...posts];
}

/** Stawia człowieka w wolnym miejscu piętra, twarzą w najdłuższą stronę. */
function standOnFloor(floorIdx) {
    const floor = projectData.floors[floorIdx];
    const furniture = (floor.furnitures || []).filter(f => f.pos.y < 1.5).map(f => {
        const size = f.customSize || CATALOG_ITEMS[f.assetId]?.size || { x: 0.6, y: 0.85, z: 0.6 }, angle = f.rotY || 0, base = floor.elevationY + f.pos.y;
        return boxSolid(f.pos.x + Math.sin(angle) * size.z / 2, f.pos.z + Math.cos(angle) * size.z / 2, size.x, size.z, base, base + size.y, angle);
    });
    const footprint = floorFootprint(floor.walls, [...slabHoles(floorIdx), ...(floor.stairs || [])]);
    const place = startPlace(footprint, getWalkSolids(), floor.elevationY, furniture) || { x: 0, z: 0, yaw: 0 };
    fppState.pos.set(place.x, floor.elevationY, place.z);
    fppState.yaw = place.yaw;
    fppState.pitch = 0;
}

/** Wejścia do domu od najważniejszego: drzwi z daszkiem albo do wiatrołapu, potem szersze; na końcu okna tarasowe i bramy. */
function houseEntrances() {
    const floorIdx = Math.max(0, currentPlinth().index), house = houseOnGround();
    return projectData.floors[floorIdx].walls.flatMap(wall => (wall.openings || []).flatMap(op => {
        const place = op.type !== 'WINDOW' || isTerraceDoor(wall, op) ? outsideOfOpening(wall, op, house) : null;
        if (!place) return [];
        const { p, dir } = place, inside = roomPlace(floorIdx, p[0] - dir[0] * (wall.thickness + 0.3), p[1] - dir[1] * (wall.thickness + 0.3))?.room?.name || '';
        const isHall = /wiatro|hol|hall|przedpok|korytarz|sie[nń]|wej[sś]/i.test(inside);
        return [{ ...place, rank: op.type === 'DOOR' ? 10 + (op.canopy ? 4 : 0) + (isHall ? 4 : 0) + op.width : op.type === 'WINDOW' ? 5 : 0 }];
    })).sort((a, b) => b.rank - a.rank);
}

/** Spacer zaczyna się na dworze, przed wejściem. Bez wejścia z wolnym miejscem przed nim: wewnątrz piętra. */
function standBeforeHouse() {
    const level = projectData.floors[Math.max(0, currentPlinth().index)].elevationY;
    const place = outsidePlace(houseEntrances(), getWalkSolids(), (x, z) => groundHeightAt(x, z, level));
    if (!place) { standOnFloor(projectData.activeFloorIndex); return; }
    fppState.pos.set(place.x, place.y, place.z);
    fppState.yaw = place.yaw;
    fppState.pitch = 0;
}

/** Wysokość oczu: pod skosem człowiek się schyla, zamiast wystawić głowę nad dach. */
function eyeHeightAt({ x, y, z }) {
    const slope = undersideAt(currentRoofFaces, x, z);
    if (!slope || slope.y < y + 0.5) return fppState.eyeHeight;
    return Math.min(fppState.eyeHeight, slope.y - y - 0.12);
}

/** Czy osoba jest w obrysie piętra, na którym stoi (także na schodach i w pustce). */
function isIndoors({ x, y, z }) {
    return projectData.floors.some(floor => y > floor.elevationY - 0.5 && y < floor.elevationY + floor.defaultHeight
        && storeyOutline(floor).contains(x, z));
}

/** Światło w spacerze zależy od pory dnia, lamp i tego, czy osoba jest w środku. Zmienia się płynnie. */
function updateWalkthroughLight(dt) {
    const lamps = isRoomLightingOn && lampRefs.size > 0 ? 1 : 0;
    // Zgaszenie włącznikiem przyciemnia wnętrze także w dzień
    const day = daylight * (isRoomLightingOn ? 1 : 0.45);
    const indoors = isIndoors(fppState.pos) ? 1 : 0;
    const targets = [
        [hemiLight, 0.05 + 0.22 * day + 0.15 * lamps + (1 - indoors) * 0.2 * (1 - daylight)], // na dworze po zmroku świeci jeszcze niebo
        [sunLight, daylight > 0 ? 0.3 + 1.5 * daylight : 0.12],
        [interiorLight, indoors * (0.08 + 0.50 * day + 0.25 * lamps)],
        [interiorSideLight, indoors * (0.05 + 0.60 * day + 0.10 * lamps)]
    ];
    for (const [light, target] of targets) {
        if (light.intensity === target) continue;
        const next = light.intensity + (target - light.intensity) * Math.min(1, dt * 6);
        light.intensity = Math.abs(next - target) < 0.001 ? target : next;
        wakeRenderer();
    }
}

/** Prowadzi kamerę po stropach i stopniach. Z krawędzi wysokiego stropu nie da się spaść. */
function followGround(previous, dt) {
    const { pos } = fppState;
    const ground = groundHeightAt(pos.x, pos.z, pos.y);
    if (!Number.isFinite(ground)) { // np. bok cokołu wyższego niż krok
        if (Number.isFinite(groundHeightAt(previous.x, previous.z, previous.y))) pos.copy(previous);
        return;
    }
    if (ground < pos.y - MAX_STEP) {
        const wasSupported = groundHeightAt(previous.x, previous.z, previous.y) >= previous.y - MAX_STEP;
        if (wasSupported) pos.copy(previous);
        return;
    }
    pos.y += (ground - pos.y) * Math.min(1, dt * 12);
}

function animate(now) {
    requestAnimationFrame(animate);
    const frameMs = now - lastFrameTime, dt = Math.min(0.05, frameMs * 0.001);
    lastFrameTime = now;
    if (Object.values(fppState.keys).some(Boolean)) wakeRenderer();
    if (performance.now() > awakeUntil) {
        rest();
        return;
    }

    // Smoothly animate hinged doors and cabinet fronts
    for (const d of animatedDoors) {
        const target = d.apply ? (d.isOpen ? 1 : 0) : d.targetAngle, value = d.apply ? d.value : d.hinge.rotation.y;
        if (value === target) continue;
        const next = value + (target - value) * Math.min(1, dt * (d.apply ? 4 : 8));
        const settled = Math.abs(next - target) < 0.001 ? target : next;
        if (d.apply) { d.value = settled; d.apply(settled); } else d.hinge.rotation.y = settled;
        invalidateShadows();
    }

    if (flight) moveFlight(Math.min(0.25, frameMs * 0.001));
    else if (isWalkthroughFPP) {
        updateWalkthroughLight(dt);

        const speed = (fppState.keys.shift ? 4.8 : 3.1) * dt;
        const fwd = new THREE.Vector3(-Math.sin(fppState.yaw), 0, -Math.cos(fppState.yaw));
        const right = new THREE.Vector3(Math.cos(fppState.yaw), 0, -Math.sin(fppState.yaw));

        const previous = fppState.pos.clone();
        if (fppState.keys.w) fppState.pos.addScaledVector(fwd, speed);
        if (fppState.keys.s) fppState.pos.addScaledVector(fwd, -speed);
        if (fppState.keys.d) fppState.pos.addScaledVector(right, speed);
        if (fppState.keys.a) fppState.pos.addScaledVector(right, -speed);

        const { x, z } = movePerson(getWalkSolids(), previous, fppState.pos.x - previous.x, fppState.pos.z - previous.z);
        fppState.pos.set(x, previous.y, z);
        followGround(previous, dt);
        perspCamera.position.set(fppState.pos.x, fppState.pos.y + eyeHeightAt(fppState.pos), fppState.pos.z);
        const euler = new THREE.Euler(fppState.pitch, fppState.yaw, 0, 'YXZ');
        perspCamera.quaternion.setFromEuler(euler);
        perspCamera.updateMatrixWorld();

        // Center-screen hover prompt check
        raycaster.setFromCamera(new THREE.Vector2(0, 0), perspCamera);
        const hits = raycaster.intersectObjects(walkthroughInteractables, true);
        const promptEl = document.getElementById('interaction-prompt');
        if (hits.length > 0 && hits[0].distance <= 3.8) {
            let obj = hits[0].object;
            while (obj && !obj.userData.interactable) obj = obj.parent;
            if (obj && obj.userData.interactable) {
                promptEl.textContent = obj.userData.interactable.getPrompt();
                promptEl.style.display = 'block';
            } else promptEl.style.display = 'none';
        } else {
            promptEl.style.display = 'none';
        }
    }

    if (!isResting) {
        if (renderQuality === 'AUTO') motionScale.frame(frameMs, maxRatio(renderQuality, window.devicePixelRatio));
    } else {
        isResting = false;
        motionScale.pause();
    }
    if (!flight?.recorder) applyRenderSize(true);
    limitLamps();
    renderer.render(scene, activeCamera);
    updateWallOverlay();
    if (flight && flight.elapsed >= flight.path.duration) endFlight();
    disposeRetired();
    countFrame(now);
}

let isResting = false;

/** Ostatnia klatka po ruchu ma pełną rozdzielczość, potem obraz stoi. */
function rest() {
    if (isResting) return;
    isResting = true;
    applyRenderSize();
    limitLamps();
    renderer.render(scene, activeCamera);
    showFrameStats('w spoczynku');
}

const frameCounter = document.getElementById('lbl-frame-counter');
let countedFrames = 0, countedSince = 0;

function countFrame(now) {
    if (frameCounter.hidden) return;
    if (!countedFrames || now - countedSince > 2000) { countedFrames = 0; countedSince = now; }
    countedFrames++;
    if (now - countedSince < 500) return;
    showFrameStats(`${Math.round((countedFrames - 1) * 1000 / (now - countedSince))} klatek/s`);
    countedFrames = 0;
}

function showFrameStats(speed) {
    const { width, height } = renderer.domElement;
    frameCounter.textContent = `${speed} | ${width}×${height} px | ${renderer.info.render.calls} elementów`;
}

function setFrameCounter(isOn) {
    frameCounter.hidden = !isOn;
    countedFrames = 0;
    localStorage.setItem(COUNTER_KEY, isOn ? '1' : '');
}

const qualitySelect = document.getElementById('sel-render-quality'), counterCheck = document.getElementById('chk-frame-counter');
qualitySelect.value = renderQuality;
qualitySelect.addEventListener('change', () => {
    renderQuality = qualitySelect.value;
    localStorage.setItem(QUALITY_KEY, renderQuality);
    motionScale.reset();
    applyRenderSize();
});
counterCheck.checked = localStorage.getItem(COUNTER_KEY) === '1';
counterCheck.addEventListener('change', () => setFrameCounter(counterCheck.checked));
frameCounter.hidden = !counterCheck.checked;

// ============================================================================
// 10. TOP NAVIGATION BAR DROPDOWNS, BOTTOM-LEFT HUD & C# HOST BRIDGE
// ============================================================================
function setTelemetry(msg, isWarning = false) {
    const el = document.getElementById('telemetry-text');
    el.textContent = msg;
    el.className = isWarning ? 'warning' : '';
}

// Zmienia sam podpis przycisku; textContent na całym przycisku skasowałby ikonę SVG
function setButtonLabel(btn, text) {
    const label = btn?.querySelector('.ribbon-label');
    if (label) label.textContent = text;
}

function updateUndoRedoUI() {
    document.getElementById('btn-undo').disabled = commandHistory.undoStack.length === 0;
    document.getElementById('btn-redo').disabled = commandHistory.redoStack.length === 0;
}

function updateActiveToolSummary() {
    const summaryEl = document.getElementById('lbl-active-tool-summary');
    if (!summaryEl) return;

    const catWalls = document.getElementById('cat-btn-walls');
    const catOpenings = document.getElementById('cat-btn-openings');
    const catFurniture = document.getElementById('cat-btn-furniture');
    const catMep = document.getElementById('cat-btn-mep');

    if (catWalls) catWalls.classList.toggle('cat-active', activeTool === 'DRAW_WALL' || activeTool === 'CALIBRATE');
    if (catOpenings) catOpenings.classList.toggle('cat-active', activeTool === 'PLACE_WINDOW' || activeTool === 'PLACE_DOOR');
    if (catFurniture) catFurniture.classList.toggle('cat-active', activeTool === 'PLACE_FURNITURE');
    if (catMep) catMep.classList.toggle('cat-active', activeTool === 'PLACE_MEP' || activeTool === 'LINK_MEP');

    document.getElementById('tool-column')?.classList.toggle('active', activeTool === 'PLACE_COLUMN');
    document.getElementById('tool-garage-door')?.classList.toggle('active', activeTool === 'PLACE_GARAGE_DOOR');

    // Update Revit Options Bar visibility & content
    const optWall = document.getElementById('opt-wall');
    const optOpening = document.getElementById('opt-opening');
    const optGarageDoor = document.getElementById('opt-garage-door');
    const optColumn = document.getElementById('opt-column');
    const optFurniture = document.getElementById('opt-furniture');
    const optMep = document.getElementById('opt-mep');
    const optCalibrate = document.getElementById('opt-calibrate');
    const optSelect = document.getElementById('opt-select');

    const sel = selectionList().length > 1 ? null : selectedItem; // przy wielu zaznaczonych pasek pokazuje samo zaznaczenie
    const isWallActive = activeTool === 'DRAW_WALL' || sel?.type === 'WALL';
    const isGarageDoorActive = activeTool === 'PLACE_GARAGE_DOOR' || (sel?.type === 'OPENING' && sel?.opening?.type === 'GARAGE_DOOR');
    const isOpeningActive = (activeTool === 'PLACE_WINDOW' || activeTool === 'PLACE_DOOR' || sel?.type === 'OPENING') && !isGarageDoorActive;
    const isColumnActive = activeTool === 'PLACE_COLUMN' || sel?.type === 'COLUMN';
    const isFurnitureActive = sel?.type === 'FURNITURE';
    const isMepActive = ['PLACE_MEP', 'LINK_MEP', 'DRAW_HEATING'].includes(activeTool) || isMepItem(sel) || sel?.type === 'HEATING_FIELD';
    const isCalibrateActive = activeTool === 'CALIBRATE';
    const isRoofActive = activeTool === 'DRAW_ROOF' || sel?.type === 'ROOF';
    const isStairActive = activeTool === 'DRAW_STAIRS' || sel?.type === 'STAIR';
    const isRoofWindowActive = activeTool === 'PLACE_ROOF_WINDOW' || sel?.type === 'ROOF_WINDOW';
    const isDormerActive = activeTool === 'PLACE_DORMER' || sel?.type === 'DORMER';
    const isBalconyActive = activeTool === 'DRAW_BALCONY' || sel?.type === 'BALCONY';
    const isMeasureActive = activeTool === 'MEASURE' || activeTool === 'ROOM_SIZE';
    const isDimensionActive = activeTool === 'DRAW_DIMENSION' || sel?.type === 'DIMENSION';
    const isNoteActive = activeTool === 'PLACE_NOTE' || sel?.type === 'NOTE';
    const isKitchenActive = activeTool === 'DRAW_KITCHEN';
    const isTileActive = activeTool === 'TILE';
    const isSectionActive = activeTool === 'DRAW_SECTION' || sel?.type === 'SECTION' || (isSectionView() && !sel && activeTool === 'SELECT');
    const isPaintActive = activeTool === 'PAINT';
    const isPavingActive = activeTool === 'DRAW_PAVING' || sel?.type === 'PAVING';
    const isSelectActive = !isPavingActive && !isPaintActive && !isSectionActive && !isMeasureActive && !isDimensionActive && !isNoteActive && !isKitchenActive && !isTileActive && !isWallActive && !isOpeningActive && !isGarageDoorActive && !isColumnActive && !isFurnitureActive && !isMepActive && !isCalibrateActive && !isRoofActive && !isStairActive && !isRoofWindowActive && !isDormerActive && !isBalconyActive;

    if (optWall) optWall.classList.toggle('active', isWallActive);
    if (optOpening) optOpening.classList.toggle('active', isOpeningActive);
    if (optGarageDoor) optGarageDoor.classList.toggle('active', isGarageDoorActive);
    if (optColumn) optColumn.classList.toggle('active', isColumnActive);
    if (optFurniture) optFurniture.classList.toggle('active', isFurnitureActive);
    if (optMep) {
        optMep.classList.toggle('active', isMepActive);
        if (isMepActive) syncMepOptions();
        const menuLayer = ['PLACE_MEP', 'DRAW_HEATING'].includes(activeTool) ? typeOf(activeMepCategory).layer : null;
        document.querySelectorAll('.mep-menu-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.mepLayer === menuLayer));
    }
    document.getElementById('opt-roof-window')?.classList.toggle('active', isRoofWindowActive);
    document.getElementById('opt-dormer')?.classList.toggle('active', isDormerActive);
    document.getElementById('opt-balcony')?.classList.toggle('active', isBalconyActive);
    document.getElementById('opt-measure').classList.toggle('active', isMeasureActive);
    document.getElementById('opt-dimension').classList.toggle('active', isDimensionActive);
    document.getElementById('opt-note').classList.toggle('active', isNoteActive);
    document.getElementById('opt-kitchen').classList.toggle('active', isKitchenActive);
    document.getElementById('opt-tile').classList.toggle('active', isTileActive);
    if (isTileActive) fillTileOptions();
    document.getElementById('opt-section').classList.toggle('active', isSectionActive);
    document.getElementById('opt-paint').classList.toggle('active', isPaintActive);
    if (isSectionActive) syncSectionUI();
    syncPavingUI();
    document.getElementById('opt-stairs')?.classList.toggle('active', isStairActive);
    document.getElementById('opt-roof')?.classList.toggle('active', isRoofActive);
    document.getElementById('btn-gable-frame').style.display = sel?.type === 'ROOF' && selectedRoof()?.type === 'GABLE' ? '' : 'none';
    document.getElementById('btn-canopy').style.display = sel?.type === 'OPENING' && sel.opening?.type === 'DOOR' ? '' : 'none';
    if (optCalibrate) optCalibrate.classList.toggle('active', isCalibrateActive);
    if (optSelect) {
        optSelect.classList.toggle('active', isSelectActive);
        const selInfo = document.getElementById('opt-selection-info');
        if (selInfo) {
            const list = selectionList();
            if (list.length > 1) {
                selInfo.innerHTML = '';
                selInfo.append(selectionSummary(list, SELECTION_NAMES) + ' ');
                countByType(list).forEach(({ type }) => {
                    const chip = document.createElement('button');
                    chip.className = 'sel-chip';
                    chip.textContent = `${(SELECTION_NAMES[type] || [type, type, type])[2]} ✕`;
                    chip.title = 'Ujmij ten rodzaj z zaznaczenia';
                    chip.addEventListener('click', () => { setSelection(list.filter(i => i.type !== type)); rebuildEntireScene(); updateActiveToolSummary(); });
                    selInfo.append(chip);
                });
            } else selInfo.textContent = selectedItem ? `Zaznaczono: ${(selectedPaving() ? pavingName(selectedPaving()).toLowerCase() : SELECTION_LABELS[selectedItem.type]) || selectedItem.type} [${selectedItem.id.slice(0, 8)}]` : 'Brak zaznaczenia';
        }
    }

    if (isWalkthroughFPP) {
        summaryEl.textContent = 'Spacer 3D FPP';
        return;
    }

    switch (activeTool) {
        case 'DRAW_WALL': {
            const th = Math.round((parseFloat(document.getElementById('inp-wall-thickness')?.value) || 0.24) * 100);
            summaryEl.textContent = `Ściana (${th} cm)`;
            break;
        }
        case 'CALIBRATE':
            summaryEl.textContent = 'Kalibracja Rzutu 2D';
            break;
        case 'LEVEL_PICK':
            summaryEl.textContent = 'Rzędne terenu';
            break;
        case 'MIRROR_AXIS':
            summaryEl.textContent = 'Lustro względem osi: wskaż dwa punkty';
            break;
        case 'MAP_PICK':
            summaryEl.textContent = mapPick.kind === 'SCALE' ? 'Skala mapy' : 'Przesuwanie mapy';
            break;
        case 'PLACE_COLUMN': {
            const cw = Math.round((parseFloat(document.getElementById('inp-col-width')?.value) || 0.3) * 100);
            const cd = Math.round((parseFloat(document.getElementById('inp-col-depth')?.value) || 0.3) * 100);
            summaryEl.textContent = `Słup (${cw}×${cd} cm)`;
            break;
        }
        case 'PLACE_WINDOW': {
            const w = Math.round((parseFloat(document.getElementById('inp-open-width')?.value) || 1.2) * 100);
            const h = Math.round((parseFloat(document.getElementById('inp-open-height')?.value) || 1.5) * 100);
            summaryEl.textContent = `Okno (${w}×${h} cm)`;
            break;
        }
        case 'PLACE_DOOR': {
            const w = Math.round((parseFloat(document.getElementById('inp-open-width')?.value) || 0.9) * 100);
            const h = Math.round((parseFloat(document.getElementById('inp-open-height')?.value) || 2.05) * 100);
            summaryEl.textContent = `Drzwi (${w}×${h} cm)`;
            break;
        }
        case 'PLACE_GARAGE_DOOR': {
            const gw = Math.round((parseFloat(document.getElementById('inp-garage-width')?.value) || 5.0) * 100);
            const gh = Math.round((parseFloat(document.getElementById('inp-garage-height')?.value) || 2.15) * 100);
            summaryEl.textContent = `Brama (${gw}×${gh} cm)`;
            break;
        }
        case 'PLACE_FURNITURE': {
            const cat = CATALOG_ITEMS[activeCatalogId] || CATALOG_ITEMS.cabinet_base_60;
            summaryEl.textContent = cat.name;
            break;
        }
        case 'PLACE_MEP': {
            summaryEl.textContent = typeOf(activeMepCategory).name;
            break;
        }
        case 'DRAW_HEATING':
            summaryEl.textContent = 'Ogrzewanie podłogowe';
            break;
        case 'LINK_MEP':
            summaryEl.textContent = 'Łączenie Włącznik → Lampa';
            break;
        case 'PLACE_ROOF_WINDOW':
            summaryEl.textContent = 'Okno dachowe';
            break;
        case 'PLACE_DORMER':
            summaryEl.textContent = 'Lukarna';
            break;
        case 'PAINT':
            summaryEl.textContent = 'Malowanie';
            break;
        case 'MEASURE':
            summaryEl.textContent = 'Miarka';
            break;
        case 'DRAW_DIMENSION':
            summaryEl.textContent = 'Linia wymiarowa';
            break;
        case 'DRAW_SECTION':
            summaryEl.textContent = 'Linia przekroju';
            break;
        case 'ROOM_SIZE':
            summaryEl.textContent = 'Wymiary pokoju';
            break;
        case 'DRAW_BALCONY':
            summaryEl.textContent = 'Balkon';
            break;
        case 'DRAW_STAIRS':
            summaryEl.textContent = 'Schody';
            break;
        case 'DRAW_ROOF':
            summaryEl.textContent = 'Dach';
            break;
        case 'DRAW_SLAB_OPENING':
            summaryEl.textContent = 'Otwór w stropie';
            break;
        case 'DRAW_PAVING':
            summaryEl.textContent = { PATH: 'Ścieżka', TERRACE: 'Taras', STEPS: 'Schody do drzwi', RAMP: 'Pochylnia', COVER: 'Zadaszenie', PLOT: 'Granice działki', LIMIT: 'Linia zabudowy', FENCE: 'Ogrodzenie', GATE: GATE_TYPES[gateKind].name, HEDGE: PLANTS[hedgeAsset].name }[pavingMode] || 'Nawierzchnia';
            break;
        case 'MOVE_OBJECT':
            summaryEl.textContent = 'Przesuwanie Obiektu';
            break;
        case 'SELECT':
            summaryEl.textContent = selectedItem ? `Zaznaczono: ${(selectedPaving() ? pavingName(selectedPaving()).toLowerCase() : SELECTION_LABELS[selectedItem.type]) || selectedItem.type}` : isSectionView() ? `Przekrój ${viewedSection().name}` : 'Wybierz / Nawiguj';
            break;
        default:
            summaryEl.textContent = activeTool;
    }
}

// Okno i drzwi dzielą pola wymiarów w pasku opcji, więc każde narzędzie ustawia własne wartości początkowe
const readSill = () => {
    const sill = parseFloat(document.getElementById('inp-open-sill').value);
    return Number.isFinite(sill) ? sill : 0.85;
};

const OPENING_DEFAULTS = {
    PLACE_WINDOW: { width: '1.20', height: '1.50', sill: '0.85' },
    PLACE_DOOR: { width: '0.90', height: '2.05', sill: '0.00' }
};

function applyOpeningDefaults(toolName) {
    const defaults = OPENING_DEFAULTS[toolName];
    if (!defaults) return;
    document.getElementById('inp-open-width').value = defaults.width;
    document.getElementById('inp-open-height').value = defaults.height;
    document.getElementById('inp-open-sill').value = defaults.sill;
    for (const id of ['chk-open-to-roof', 'chk-open-knee', 'chk-open-balcony']) document.getElementById(id).checked = false;
}

const SELECTION_LABELS = { SLAB_OPENING: 'otwór w stropie', ROOF: 'dach', STAIR: 'schody', ROOF_WINDOW: 'okno dachowe', DORMER: 'lukarna', BALCONY: 'balkon', DIMENSION: 'linia wymiarowa', SECTION: 'przekrój', PAVING: 'nawierzchnia', MEP: 'punkt instalacji', CEILING_LIGHT: 'lampa sufitowa', HEATING_FIELD: 'ogrzewanie podłogowe' };

const ROOF_FIELDS = {
    pitch: { id: 'inp-roof-pitch', min: 5, max: 75, digits: 0 },
    eave: { id: 'inp-roof-eave', min: -5, max: 30, digits: 2 },
    overhang: { id: 'inp-roof-overhang', min: 0, max: 2, digits: 2 },
    thickness: { id: 'inp-roof-thickness', min: 0.05, max: 0.8, digits: 2 }
};

const selectedRoof = () => selectedItem?.type === 'ROOF' ? (projectData.roofs || []).find(r => r.id === selectedItem.id) : null;

function readRoofOptions(a, b) {
    const value = key => {
        const { id, min, max } = ROOF_FIELDS[key];
        return Math.max(min, Math.min(max, parseFloat(document.getElementById(id).value) || 0));
    };
    const roof = {
        type: document.getElementById('sel-roof-type').value,
        x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z),
        pitch: value('pitch'), eave: value('eave'), overhang: value('overhang'), thickness: value('thickness')
    };
    const ridge = document.getElementById('sel-roof-ridge').value;
    roof.ridge = ridge === 'AUTO' ? autoRidge(roof, projectData.roofs || []) : ridge;
    return roof;
}

function loadRoofOptions(roof) {
    document.getElementById('sel-roof-type').value = roof.type;
    document.getElementById('sel-roof-ridge').value = roof.ridge;
    for (const [key, { id, digits }] of Object.entries(ROOF_FIELDS)) document.getElementById(id).value = roof[key].toFixed(digits);
    syncRoofUI();
}

/** Nowy dach przejmuje parametry ostatniego; pierwszy dostaje wysokość z aktywnego piętra. */
function applyRoofDefaults() {
    const floor = getActiveFloor();
    const last = (projectData.roofs || []).filter(isPitched).pop();
    const isUpper = projectData.activeFloorIndex > 0;
    loadRoofOptions(last || { type: 'GABLE', ridge: 'X', pitch: 45, eave: floor.elevationY + (isUpper ? 1.7 : floor.defaultHeight + 0.3), overhang: 0.5, thickness: 0.3 });
    document.getElementById('sel-roof-ridge').value = 'AUTO';
}

const ROOF_TYPE_NAMES = { GABLE: 'dwuspadowy', HIP: 'kopertowy', HALF_HIP: 'naczółkowy', POLY: 'wielospadowy', FLAT: 'płaski' };
const roofTypeName = roof => ROOF_TYPE_NAMES[roof.type] || 'płaski';

function syncRoofUI() {
    const roof = selectedRoof();
    const isFlat = document.getElementById('sel-roof-type')?.value === 'FLAT';
    for (const id of ['sel-roof-ridge', 'inp-roof-pitch']) {
        const field = document.getElementById(id);
        if (field) field.disabled = isFlat || (id === 'sel-roof-ridge' && document.getElementById('sel-roof-type')?.value === 'POLY');
    }
    const info = document.getElementById('lbl-roof-ridge');
    if (info) info.textContent = roof ? `${isPitched(roof) ? 'Kalenica' : 'Wierzch'}: ${formatElevation(ridgeHeight(roof))}` : 'Wskaż dwa przeciwległe narożniki';
    const btn = document.getElementById('btn-toggle-roof');
    if (btn) {
        btn.disabled = !(projectData.roofs || []).length;
        btn.classList.toggle('active', !!projectData.showRoofMesh && !btn.disabled);
    }
}

function editSelectedRoof(description, change) {
    const roof = selectedRoof();
    if (roof) {
        executeWithUndo(description, () => change(selectedRoof()));
        loadRoofOptions(selectedRoof());
    }
    updateActiveToolSummary();
}

for (const [key, { id, min, max, digits }] of Object.entries(ROOF_FIELDS)) {
    document.getElementById(id)?.addEventListener('change', e => {
        const val = Math.max(min, Math.min(max, parseFloat(e.target.value) || 0));
        e.target.value = val.toFixed(digits);
        editSelectedRoof('Zmień parametry dachu', roof => { roof[key] = val; });
    });
}
document.getElementById('sel-roof-type')?.addEventListener('change', e => {
    const floor = getActiveFloor();
    const isNew = !selectedRoof();
    if (isNew && e.target.value === 'FLAT') {
        document.getElementById('inp-roof-eave').value = (floor.elevationY + floor.defaultHeight + parseFloat(document.getElementById('inp-roof-thickness').value)).toFixed(2);
        document.getElementById('inp-roof-overhang').value = '0.00';
    }
    editSelectedRoof('Zmień rodzaj dachu', roof => {
        // Wielospadowy bez obrysu stoi na swoim prostokącie
        if (e.target.value === 'POLY' && !roof.rects?.length) roof.rects = [{ x0: roof.x0, z0: roof.z0, x1: roof.x1, z1: roof.z1 }];
        roof.type = e.target.value;
    });
    syncRoofUI();
});
document.getElementById('sel-roof-ridge')?.addEventListener('change', e => {
    editSelectedRoof('Zmień kierunek kalenicy', roof => {
        roof.ridge = e.target.value === 'AUTO' ? autoRidge(roof, projectData.roofs || []) : e.target.value;
    });
});
document.getElementById('btn-toggle-roof')?.addEventListener('click', () => {
    projectData.showRoofMesh = !projectData.showRoofMesh;
    if (selectedItem?.type === 'ROOF' || ROOF_ITEMS[selectedItem?.type]) selectedItem = null;
    rebuildEntireScene();
    updateActiveToolSummary();
});

const selectedStair = () => selectedItem?.type === 'STAIR' ? (getActiveFloor().stairs || []).find(s => s.id === selectedItem.id) : null;

// Kształt w pasku opcji: WINDERS i LANDING to dwa warianty biegu 'U'
const stairShapeProps = (option, risers) => option === 'STRAIGHT' || option === 'SPIRAL'
    ? { shape: option, winders: 0 }
    : option.startsWith('L_') ? { shape: 'L', winders: option === 'L_WINDERS' ? 3 : 0 }
    : { shape: 'U', winders: option === 'WINDERS' ? defaultWinders(risers) : 0 };
const stairShapeOption = stair => stair.shape === 'STRAIGHT' || stair.shape === 'SPIRAL' ? stair.shape
    : stair.shape === 'L' ? (stair.winders ? 'L_WINDERS' : 'L_LANDING') : stair.winders ? 'WINDERS' : 'LANDING';

const readRisers = () => Math.max(3, Math.min(40, Math.round(parseFloat(document.getElementById('inp-stair-risers').value) || 18)));

function readNewStair(a, b) {
    if (Math.abs(a.x - b.x) < 0.6 || Math.abs(a.z - b.z) < 0.6) return null;
    const risers = readRisers();
    const props = stairShapeProps(document.getElementById('sel-stair-shape').value, risers);
    const entry = document.getElementById('sel-stair-entry').value;
    const stair = {
        ...stairFromCorners(a, b, props.shape), ...props, risers,
        turn: document.getElementById('sel-stair-turn').value,
        open: document.getElementById('chk-stair-open').checked,
        rail: document.getElementById('chk-stair-rail').checked
    };
    return entry === 'AUTO' ? stair : { ...stair, entry };
}

function describeStair(stair) {
    const height = stairHeight(projectData.activeFloorIndex);
    const rise = height / stair.risers, { going } = stairLayout(stair);
    const step = 2 * rise + going; // wygoda chodu: 2h + s powinno dać 60–65 cm
    const isComfortable = rise <= 0.19 && step >= 0.59 && step <= 0.66;
    return `${stair.risers} × ${(rise * 100).toFixed(1)} cm, stopień ${(going * 100).toFixed(0)} cm, 2h+s = ${(step * 100).toFixed(0)} cm${isComfortable ? '' : ' (niewygodne)'}`;
}

function loadStairOptions(stair) {
    document.getElementById('sel-stair-shape').value = stairShapeOption(stair);
    document.getElementById('chk-stair-rail').checked = stair.rail !== false;
    document.getElementById('sel-stair-entry').value = stair.entry;
    document.getElementById('sel-stair-turn').value = stair.turn;
    document.getElementById('inp-stair-risers').value = stair.risers;
    document.getElementById('chk-stair-open').checked = !!stair.open;
    syncStairUI();
}

function syncStairUI() {
    const stair = selectedStair();
    const turn = document.getElementById('sel-stair-turn');
    if (turn) turn.disabled = document.getElementById('sel-stair-shape').value === 'STRAIGHT';
    const info = document.getElementById('lbl-stair-info');
    if (info) info.textContent = stair ? describeStair(stair) : 'Pierwszy narożnik wskaż od strony wejścia';
}

function editSelectedStair(description, change) {
    if (selectedStair()) {
        executeWithUndo(description, () => change(selectedStair()));
        loadStairOptions(selectedStair());
    }
    syncStairUI();
}

document.getElementById('sel-stair-shape')?.addEventListener('change', e => {
    editSelectedStair('Zmień rodzaj schodów', s => { Object.assign(s, stairShapeProps(e.target.value, s.risers)); });
});
document.getElementById('sel-stair-entry')?.addEventListener('change', e => {
    editSelectedStair('Zmień wejście na schody', s => {
        if (e.target.value === 'AUTO') return;
        s.entry = e.target.value;
        delete s.turnDepth; // głębokość nawrotu z rysunku dotyczyła poprzedniego ustawienia
    });
});
document.getElementById('sel-stair-turn')?.addEventListener('change', e => {
    editSelectedStair('Zmień kierunek skrętu schodów', s => { s.turn = e.target.value; });
});
document.getElementById('inp-stair-risers')?.addEventListener('change', e => {
    e.target.value = readRisers();
    editSelectedStair('Zmień liczbę stopni', s => {
        s.risers = readRisers();
        if (s.shape === 'U' && s.winders) s.winders = Math.min(defaultWinders(s.risers), s.risers - 3) || 1;
    });
});
document.getElementById('chk-stair-open')?.addEventListener('change', e => {
    editSelectedStair('Zmień wykończenie schodów', s => { s.open = e.target.checked; });
});
document.getElementById('chk-stair-rail')?.addEventListener('change', e => {
    editSelectedStair('Balustrada schodów', s => { s.rail = e.target.checked; });
});

function selectTool(toolName) {
    // Ponowne kliknięcie aktywnego narzędzia nie kasuje wymiarów wpisanych przez użytkownika
    if (toolName !== activeTool) applyOpeningDefaults(toolName);
    if (activeTool === 'MOVE_OBJECT' && toolName !== 'MOVE_OBJECT' && movingObject) {
        movingObject = null;
        pavingOverride = null;
        rebuildEntireScene();
    }
    activeTool = toolName;
    pavingDraft = [];
    if (toolName === 'PLACE_NOTE') ensurePlanView(); // notatki widać tylko na planie
    kitchenStart = null;
    mirrorPick = null;
    noteArrow = null;
    if (isSectionView() && !['SELECT', 'MEASURE', 'DRAW_DIMENSION', 'MOVE_OBJECT'].includes(toolName)) ensurePlanView(); // rysuje się na planie
    wallChainStart = null;
    slabOpeningStart = null;
    roofStart = null;
    stairStart = null;
    balconyStart = null;
    pendingSwitchId = null;
    heatingStart = null;
    sectionStart = null;
    paint.start = null;
    resetMeasure();
    if (replacedDimension) { // przerwana poprawka: linia wraca na plan
        replacedDimension = null;
        rebuildEntireScene();
    }
    clearPreviews();
    document.querySelectorAll('[data-tool]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tool === toolName);
    });

    if (toolName === 'SELECT') {
        setTelemetry('Gotowy | Tryb: Wybierz i Nawiguj 3D (Przeciągnij LPM = Obrót kamery, Kliknij LPM = Zaznacz obiekt)');
    } else if (toolName === 'DRAW_WALL') {
        setTelemetry('Narzędzie: Rysowanie Ścian (LPM: postaw narożnik, PPM/Esc: zakończ łańcuch, Shift: kąt 45°)');
    } else if (toolName === 'PLACE_ROOF_WINDOW' || toolName === 'PLACE_DORMER') {
        startRoofItemTool(toolName);
    } else if (toolName === 'MEASURE') {
        selectedItem = null;
        setTelemetry('Miarka: wskaż dwa punkty na rzucie, w 3D albo w widoku ściany (Shift: tylko w poziomie albo w pionie, Esc: zakończ). Pomiar nie zapisuje się w projekcie.');
    } else if (toolName === 'DRAW_DIMENSION') {
        selectedItem = null;
        if (!isSectionView()) ensurePlanView();
        setTelemetry('Linia wymiarowa: wskaż początek, koniec i miejsce, w którym ma przebiegać linia (Shift: tylko w poziomie albo w pionie, Esc: zakończ).');
    } else if (toolName === 'DRAW_SECTION') {
        selectedItem = null;
        ensurePlanView();
        setTelemetry('Przekrój: wskaż na planie początek i koniec linii cięcia (Shift: dowolny kąt, Esc: zakończ).');
    } else if (toolName === 'ROOM_SIZE') {
        selectedItem = null;
        setTelemetry('Wymiary pokoju: wskaż miejsce w pokoju. Szerokość i długość liczą się od ściany do ściany przez to miejsce.');
    } else if (toolName === 'PAINT') {
        if (selectedItem) { selectedItem = null; rebuildEntireScene(); } // zaznaczona ściana ma kolor zaznaczenia
        setTelemetry('Malowanie: kliknij ścianę, podłogę, dach, okno albo drzwi (Shift + kliknięcie: pobierz materiał, Esc: zakończ).');
    } else if (toolName === 'DRAW_PAVING') {
        setTelemetry(DOOR_MODES.includes(pavingMode) ? `${DOOR_HINTS[pavingMode]} na planie albo w 3D (Esc: zakończ).`
            : ['TERRACE', 'COVER'].includes(pavingMode) ? `${pavingMode === 'COVER' ? 'Zadaszenie' : 'Taras'}: wskaż dwa przeciwległe narożniki (Esc: zakończ).`
            : pavingMode === 'RECT' ? 'Nawierzchnia: wskaż dwa przeciwległe narożniki prostokąta (Esc: zakończ).'
            : pavingMode === 'PLOT' ? 'Granice działki: wskaż kolejne narożniki, Enter zamyka obrys. Dokładne długości boków wpiszesz potem w oknie „Działka” (Esc: zakończ).'
            : pavingMode === 'LIMIT' ? 'Linia zabudowy: wskaż jej punkty od granicy do granicy, Enter kończy (Esc: zakończ).'
            : pavingMode === 'HEDGE' ? `${PLANTS[hedgeAsset].name}: wskaż kolejne punkty środka, Enter kończy (Shift: dowolny kąt, Esc: zakończ).`
            : pavingMode === 'FENCE' ? 'Ogrodzenie: wskaż kolejne punkty, Enter kończy, kliknięcie pierwszego punktu zamyka obwód (Shift: dowolny kąt, Esc: zakończ).'
            : pavingMode === 'GATE' ? `${GATE_TYPES[gateKind].name}: kliknij płot po tej stronie, w którą ma się otwierać; kliknięcie istniejącej bramy ją usuwa (Esc: zakończ).`
            : pavingMode === 'PATH' ? 'Ścieżka: wskaż kolejne punkty jej środka, Enter albo prawy przycisk kończy (Shift: dowolny kąt, Esc: zakończ).'
            : 'Nawierzchnia: wskaż kolejne narożniki, Enter albo prawy przycisk zamyka pole (Shift: dowolny kąt, Esc: zakończ).');
    } else if (toolName === 'DRAW_BALCONY') {
        selectedItem = null;
        syncBalconyUI();
        setTelemetry(`Narzędzie: Balkon (LPM: dwa przeciwległe narożniki płyty, Esc: zakończ) | Piętro: ${getActiveFloor().name}`);
    } else if (toolName === 'DRAW_STAIRS') {
        selectedItem = null;
        document.getElementById('inp-stair-risers').value = defaultRisers(stairHeight(projectData.activeFloorIndex));
        document.getElementById('sel-stair-entry').value = 'AUTO';
        syncStairUI();
        setTelemetry('Narzędzie: Schody (LPM: narożnik, od którego się wchodzi, potem przeciwległy; Esc: zakończ). Prowadzą na następne piętro.');
    } else if (toolName === 'DRAW_ROOF') {
        selectedItem = null;
        applyRoofDefaults();
        setTelemetry('Narzędzie: Dach (LPM: dwa przeciwległe narożniki zewnętrznych ścian, Esc: zakończ). Stykające się dachy łączą się same.');
    } else if (toolName === 'LINK_MEP') {
        selectedItem = null;
        showMepLayer('POWER');
        setTelemetry('Łączenie obwodu: wskaż włącznik, potem lampy (Esc: zakończ).');
    } else if (toolName === 'DRAW_HEATING') {
        setTelemetry('Ogrzewanie podłogowe: wskaż dwa przeciwległe narożniki. Pole samo kończy się na ścianach pokoju (Esc: zakończ).');
    } else if (toolName === 'DRAW_SLAB_OPENING') {
        setTelemetry(`Narzędzie: Otwór w stropie (LPM: dwa przeciwległe narożniki, Esc: zakończ) | Piętro: ${getActiveFloor().name}`);
    } else if (toolName === 'PLACE_COLUMN') {
        setTelemetry('Narzędzie: Wstawianie Słupa / Podpory (LPM: postaw słup, Esc: zakończ)');
    } else if (toolName === 'PLACE_GARAGE_DOOR') {
        setTelemetry('Narzędzie: Wstawianie Bramy Garażowej (LPM: osadź na ścianie, Esc: zakończ)');
    } else if (toolName === 'MOVE_OBJECT') {
        setTelemetry('Tryb: Przesuwanie Obiektu (LPM: zatwierdź nowe położenie, Esc: anuluj, R: obróć mebel)');
    }

    syncOpeningOptions();
    updateActiveToolSummary();
}

document.querySelectorAll('[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => {
        selectTool(btn.dataset.tool);
        closeAllDropdownMenus();
    });
});

document.getElementById('btn-undo').addEventListener('click', () => commandHistory.undo());
document.getElementById('btn-redo').addEventListener('click', () => commandHistory.redo());
document.getElementById('btn-delete-selected').addEventListener('click', requestDeleteSelectedItemWithConfirm);

const formatElevation = y => `${y >= 0 ? '+' : '−'}${Math.abs(y).toFixed(2)} m`;

function switchFloor(idx) {
    if (idx < 0 || idx >= projectData.floors.length) return;
    projectData.activeFloorIndex = idx;
    selectedItem = null;
    selectTool('SELECT');
    if (!isSectionView()) camOrbit.target.y = getActiveFloor().elevationY + 0.8;
    updateCameraTransform();
    rebuildEntireScene();
}

let floorUiKey = '';

/** Lista pięter na wstążce i w oknie „Kondygnacje” odwzorowuje projectData (także po cofnięciu i wczytaniu). */
function syncFloorUI() {
    const { floors } = projectData;
    if (!floors[projectData.activeFloorIndex]) projectData.activeFloorIndex = 0;
    const key = JSON.stringify([projectData.activeFloorIndex, floors.map(f => [f.id, f.name, f.elevationY, f.defaultHeight, f.walls.length])]);
    if (key === floorUiKey) return;
    floorUiKey = key;

    const label = f => `${f.name} (${formatElevation(f.elevationY)})`;
    const sel = document.getElementById('sel-active-floor');
    if (sel) {
        sel.replaceChildren(...floors.map((f, i) => new Option(label(f), String(i))).reverse());
        sel.value = String(projectData.activeFloorIndex);
    }
    const qatFloorName = document.getElementById('qat-floor-name');
    if (qatFloorName) qatFloorName.textContent = label(getActiveFloor());
    renderFloorsDialog();
}

function renderFloorsDialog() {
    const list = document.getElementById('list-floors');
    if (!list) return;
    const { floors } = projectData;
    const rows = floors.map((floor, i) => {
        const row = document.createElement('div');
        row.className = 'floor-row' + (i === projectData.activeFloorIndex ? ' active' : '');
        const edit = (description, apply) => executeWithUndo(description, () => {
            apply(projectData.floors.find(f => f.id === floor.id));
            sortFloors(projectData);
        });

        const name = document.createElement('input');
        Object.assign(name, { type: 'text', value: floor.name, maxLength: 40 });
        name.setAttribute('aria-label', 'Nazwa piętra');
        name.addEventListener('change', () => {
            const value = name.value.trim();
            if (value) edit('Zmień nazwę piętra', f => { f.name = value; });
            else name.value = floor.name;
        });

        const numberInput = (value, min, max, ariaLabel, onChange) => {
            const inp = document.createElement('input');
            Object.assign(inp, { type: 'number', step: '0.01', min, max, value: value.toFixed(2) });
            inp.setAttribute('aria-label', `${ariaLabel}: ${floor.name}`);
            inp.addEventListener('change', () => {
                const v = parseFloat(inp.value);
                const clamped = Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : value;
                inp.value = clamped.toFixed(2);
                if (clamped !== value) onChange(clamped);
            });
            return inp;
        };
        const elevation = numberInput(floor.elevationY, -10, 40, 'Poziom podłogi', v => edit('Zmień poziom piętra', f => { f.elevationY = v; }));
        const height = numberInput(floor.defaultHeight, 1, 6, 'Wysokość ścian', v => edit('Zmień wysokość piętra', f => {
            // Ściany i słupy z własną wysokością zostają bez zmian
            [...f.walls, ...(f.columns || [])].forEach(o => {
                if (Math.abs((o.height ?? f.defaultHeight) - f.defaultHeight) < 1e-3) o.height = v;
            });
            f.defaultHeight = v;
        }));

        const walls = document.createElement('span');
        walls.className = 'floor-walls';
        walls.textContent = floor.walls.length;

        const remove = document.createElement('button');
        remove.className = 'cad-btn floor-remove';
        remove.textContent = 'Usuń';
        remove.disabled = floors.length === 1;
        remove.title = remove.disabled ? 'Projekt musi mieć co najmniej jedno piętro' : `Usuń piętro „${floor.name}” ze wszystkimi elementami`;
        remove.addEventListener('click', () => {
            selectedItem = null;
            executeWithUndo(`Usuń piętro „${floor.name}”`, () => {
                const active = getActiveFloor();
                projectData.floors = projectData.floors.filter(f => f.id !== floor.id);
                projectData.activeFloorIndex = Math.max(0, projectData.floors.indexOf(active));
                sortFloors(projectData);
            });
            setTelemetry(`Usunięto piętro „${floor.name}”. Przycisk Cofnij przywraca je razem z zawartością.`);
        });

        row.append(name, elevation, height, walls, remove);
        return row;
    });
    list.replaceChildren(...rows.reverse());
}

/** Dodaje piętro nad ostatnim; wołać wewnątrz executeWithUndo. */
function appendFloor(props = {}) {
    const floors = projectData.floors;
    const names = new Set(floors.map(f => f.name));
    let n = Math.max(1, floors.filter(f => f.elevationY >= 0).length);
    while (names.has(`Piętro ${n}`)) n++;
    const floor = createFloor({ id: nextId('floor'), name: `Piętro ${n}`, elevationY: nextFloorElevation(floors), ...props });
    floors.push(floor);
    projectData.activeFloorIndex = floors.length - 1;
    return floor;
}

function addFloorFromDialog() {
    const below = projectData.floors[projectData.floors.length - 1];
    const copyWalls = !!document.getElementById('chk-floor-copy-walls')?.checked;
    selectedItem = null;
    let added;
    executeWithUndo('Dodaj piętro', () => {
        added = appendFloor({
            height: below.defaultHeight,
            walls: !copyWalls ? [] : outerWalls(below.walls).map(w => ({
                id: nextId('w'), start: { ...w.start }, end: { ...w.end }, thickness: w.thickness,
                height: below.defaultHeight, openings: [], mep: []
            }))
        });
    });
    switchFloor(projectData.activeFloorIndex);
    setTelemetry(`Dodano: ${added.name} na poziomie ${formatElevation(added.elevationY)}${copyWalls ? `, ściany zewnętrzne: ${added.walls.length}` : ''}.`);
}

document.getElementById('sel-active-floor')?.addEventListener('change', e => {
    switchFloor(parseInt(e.target.value, 10));
    e.target.blur(); // skróty klawiszowe nie działają, gdy fokus jest na liście
});
document.getElementById('btn-manage-floors')?.addEventListener('click', () => {
    closeAllDropdownMenus();
    document.getElementById('cad-floors-dialog')?.classList.add('show');
});
document.getElementById('btn-add-floor')?.addEventListener('click', addFloorFromDialog);
document.getElementById('btn-stats').addEventListener('click', () => {
    closeAllDropdownMenus();
    renderStatsDialog();
    document.getElementById('cad-stats-dialog').classList.add('show');
});
['btn-close-stats-dialog', 'btn-done-stats-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => {
    document.getElementById('cad-stats-dialog').classList.remove('show');
}));
document.getElementById('btn-export-stats').addEventListener('click', () => {
    const name = projectData.name || 'Nowy projekt';
    postToHost({ type: 'EXPORT_CSV', name, content: statsToCsv(getBuildingStats(), name, getMepReport(), getMaterialReport()) });
});
document.getElementById('btn-rooms').addEventListener('click', () => {
    closeAllDropdownMenus();
    renderRoomsDialog();
    document.getElementById('cad-rooms-dialog').classList.add('show');
});
['btn-close-rooms-dialog', 'btn-done-rooms-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => {
    document.getElementById('cad-rooms-dialog').classList.remove('show');
}));
['btn-close-floors-dialog', 'btn-done-floors-dialog'].forEach(id => document.getElementById(id)?.addEventListener('click', () => {
    document.getElementById('cad-floors-dialog')?.classList.remove('show');
}));

function syncAllFloorsButtonUI() {
    const allFloorsBtn = document.getElementById('btn-toggle-all-floors');
    if (allFloorsBtn) {
        setButtonLabel(allFloorsBtn, showAllFloorsInCad ? 'Piętra: Wszystkie' : 'Piętra: Tylko akt.');
        allFloorsBtn.classList.toggle('active', showAllFloorsInCad);
    }
    document.getElementById('qs-full-house')?.classList.toggle('active', showAllFloorsInCad);
}

document.getElementById('btn-toggle-all-floors')?.addEventListener('click', () => {
    showAllFloorsInCad = !showAllFloorsInCad;
    syncAllFloorsButtonUI();
    rebuildEntireScene();
});

document.getElementById('btn-toggle-cam').addEventListener('click', () => {
    if (isWallElevation2DMode) {
        isWallElevation2DMode = false;
        is2DOrthoMode = false;
    } else {
        is2DOrthoMode = !is2DOrthoMode;
    }
    updateCameraTransform();
});

// ============================================================================
// 11. BOTTOM-LEFT HUD & VIEW TOOLBAR: COMPASS, CAMERA PAN/ZOOM/FIT
// ============================================================================
function panCameraByScreenOffset(stepRight, stepUp) {
    const panAmount = (is2DOrthoMode || isWallElevation2DMode) ? camOrbit.orthoScale * 0.18 : camOrbit.distance * 0.10;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(activeCamera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(activeCamera.quaternion);
    camOrbit.target.addScaledVector(right, stepRight * panAmount);
    if (isWallElevation2DMode) {
        camOrbit.target.addScaledVector(up, stepUp * panAmount);
    } else {
        const forwardPlanar = new THREE.Vector3(up.x, 0, up.z).normalize();
        camOrbit.target.addScaledVector(forwardPlanar, stepUp * panAmount);
    }
    updateCameraTransform();
}

function zoomCameraByFactor(factor) {
    if (is2DOrthoMode || isWallElevation2DMode) {
        camOrbit.orthoScale = Math.max(1.2, Math.min(zoomLimits.orthoScale, camOrbit.orthoScale * factor));
    } else {
        camOrbit.distance = Math.max(2.0, Math.min(zoomLimits.distance, camOrbit.distance * factor));
    }
    updateCameraTransform();
}

// Narożniki bryły do wykadrowania: oglądana ściana (elewacja) albo ściany i słupy aktywnej kondygnacji
function getFitCorners(floor) {
    if (isSectionView()) {
        const section = viewedSection(), frame = sectionFrame(section), [from, to] = sectionSpan(section, housePoints(), 0.45);
        const levels = levelsOf(section).map(l => l.y), top = projectData.floors.at(-1);
        const y0 = levels[0] - 0.4, y1 = Math.max(levels.at(-1), top.elevationY + top.defaultHeight) + 0.3, u1 = to + 3.4; // miejsce na opisy poziomów
        const at = (u, y) => new THREE.Vector3().copy(fromSection(frame, { u, y }));
        return { corners: [at(from, y0), at(u1, y0), at(from, y1), at(u1, y1)], center: at((from + u1) / 2, (y0 + y1) / 2) };
    }
    const walls = isWallElevation2DMode && elevationWall ? [elevationWall] : floor.walls;
    const columns = isWallElevation2DMode ? [] : (floor.columns || []);
    const points = [...walls.flatMap(w => [w.start, w.end]), ...columns.map(c => c.pos)];
    if (points.length === 0) return null;

    const height = Math.max(...walls.map(w => w.height), ...columns.map(c => c.height || floor.defaultHeight));
    const box = new THREE.Box3();
    points.forEach(p => {
        box.expandByPoint(new THREE.Vector3(p.x, floor.elevationY, p.z));
        box.expandByPoint(new THREE.Vector3(p.x, floor.elevationY + height, p.z));
    });
    if (is2DOrthoMode && !isWallElevation2DMode) { // razem z końcami linii cięcia
        for (const section of allSections()) {
            const frame = sectionFrame(section);
            for (const u of sectionSpan(section, housePoints(), 0.8)) box.expandByPoint(new THREE.Vector3().copy(fromSection(frame, { u, y: floor.elevationY })));
        }
    }
    if (isPavingShown()) {
        const y = groundLevel(projectData);
        for (const { outline } of getPavingLayout()) outline.forEach(([p]) => box.expandByPoint(new THREE.Vector3(p[0], y, p[1])));
    }
    const corners = [];
    for (const x of [box.min.x, box.max.x]) {
        for (const y of [box.min.y, box.max.y]) {
            for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));
        }
    }
    return { corners, center: box.getCenter(new THREE.Vector3()) };
}

function resetCameraCenterFit() {
    const floor = getActiveFloor();
    const fit = getFitCorners(floor);
    if (!fit) {
        camOrbit.target.set(0, floor.elevationY + 0.9, 0);
        if (is2DOrthoMode || isWallElevation2DMode) camOrbit.orthoScale = 5.5;
        else camOrbit.distance = 10.5;
        updateCameraTransform();
        return;
    }

    camOrbit.target.copy(fit.center);
    updateCameraTransform();

    // Część połowy ekranu wolna od wstążki (góra) i pasków (dół)
    const ribbonHeight = document.getElementById('cad-ribbon-container')?.offsetHeight || 0;
    const freeTop = Math.max(0.2, 1 - (2 * ribbonHeight) / window.innerHeight) * 0.94;
    const freeBottom = Math.max(0.2, 1 - (2 * 90) / window.innerHeight) * 0.94;
    const freeSide = 0.92;
    const aspect = window.innerWidth / window.innerHeight;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(activeCamera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(activeCamera.quaternion);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(activeCamera.quaternion);
    // Wymagana połowa wysokości kadru na głębokości danego narożnika
    const halfHeightFor = p => {
        const y = p.dot(up);
        return Math.max(Math.abs(p.dot(right)) / (aspect * freeSide), y > 0 ? y / freeTop : -y / freeBottom);
    };
    const offsets = fit.corners.map(c => c.clone().sub(fit.center));

    if (is2DOrthoMode || isWallElevation2DMode) {
        camOrbit.orthoScale = Math.max(1.2, ...offsets.map(halfHeightFor));
        zoomLimits.orthoScale = Math.max(35, camOrbit.orthoScale * 1.5);
    } else {
        const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2));
        camOrbit.distance = Math.max(2.0, ...offsets.map(p => halfHeightFor(p) / tanHalfFov - p.dot(forward)));
        zoomLimits.distance = Math.max(45, camOrbit.distance * 1.5);
    }
    updateCameraTransform();
    setTelemetry('Dopasowano widok kamery do budynku.');
}

// Cardinal Directions on Compass (N, E, S, W)
document.querySelectorAll('[data-compass-dir]').forEach(btn => {
    btn.addEventListener('click', e => {
        e.stopPropagation();
        const dir = btn.dataset.compassDir;
        isWallElevation2DMode = false;
        is2DOrthoMode = false;
        if (camOrbit.pitch < 0.25 || camOrbit.pitch > 1.2) camOrbit.pitch = 0.55;
        camOrbit.yaw = { N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 }[dir] - sunNorth() * Math.PI / 180;
        updateCameraTransform();
        setTelemetry(`Kompas: Ustawiono widok z kierunku ${dir} (3D Orbit).`);
    });
});

// Compass Center Button (2D / 3D Toggle)
document.getElementById('compass-center-btn')?.addEventListener('click', e => {
    e.stopPropagation();
    if (isWallElevation2DMode || is2DOrthoMode) {
        isWallElevation2DMode = false;
        is2DOrthoMode = false;
        if (camOrbit.pitch > 1.35) camOrbit.pitch = 0.68;
        setTelemetry('Widok: 3D Orbit (Perspektywa)');
    } else {
        is2DOrthoMode = true;
        isWallElevation2DMode = false;
        setTelemetry('Widok: 2D Rzut z góry (Ortogonalny CAD)');
    }
    updateCameraTransform();
});

// Orbit & Pitch Step Buttons around Compass
document.getElementById('nav-orbit-left')?.addEventListener('click', () => {
    is2DOrthoMode = false;
    isWallElevation2DMode = false;
    camOrbit.yaw -= Math.PI / 8;
    updateCameraTransform();
});
document.getElementById('nav-orbit-right')?.addEventListener('click', () => {
    is2DOrthoMode = false;
    isWallElevation2DMode = false;
    camOrbit.yaw += Math.PI / 8;
    updateCameraTransform();
});
document.getElementById('nav-tilt-up')?.addEventListener('click', () => {
    is2DOrthoMode = false;
    isWallElevation2DMode = false;
    camOrbit.pitch = Math.min(1.46, camOrbit.pitch + 0.14);
    updateCameraTransform();
});
document.getElementById('nav-tilt-down')?.addEventListener('click', () => {
    is2DOrthoMode = false;
    isWallElevation2DMode = false;
    camOrbit.pitch = Math.max(0.18, camOrbit.pitch - 0.14);
    updateCameraTransform();
});

// Pan D-Pad Buttons
document.getElementById('nav-pan-up')?.addEventListener('click', () => panCameraByScreenOffset(0, 1));
document.getElementById('nav-pan-down')?.addEventListener('click', () => panCameraByScreenOffset(0, -1));
document.getElementById('nav-pan-left')?.addEventListener('click', () => panCameraByScreenOffset(-1, 0));
document.getElementById('nav-pan-right')?.addEventListener('click', () => panCameraByScreenOffset(1, 0));
document.getElementById('nav-pan-reset')?.addEventListener('click', resetCameraCenterFit);

// Zoom Buttons
document.getElementById('nav-zoom-in')?.addEventListener('click', () => zoomCameraByFactor(0.84));
document.getElementById('nav-zoom-out')?.addEventListener('click', () => zoomCameraByFactor(1.19));
document.getElementById('nav-zoom-fit')?.addEventListener('click', resetCameraCenterFit);

// Dolny pasek widoku
document.getElementById('btn-toggle-grid')?.addEventListener('click', e => {
    gridHelper.visible = !gridHelper.visible;
    e.currentTarget.classList.toggle('active', gridHelper.visible);
});
document.getElementById('btn-toggle-rooms').addEventListener('click', e => {
    showRoomLabels = !showRoomLabels;
    e.currentTarget.classList.toggle('active', showRoomLabels);
    updateViewDependentVisibility();
});
document.getElementById('btn-toggle-dimensions').addEventListener('click', e => {
    showDimensions = !showDimensions;
    e.currentTarget.classList.toggle('active', showDimensions);
    updateViewDependentVisibility();
});
document.getElementById('btn-toggle-view-toolbar')?.addEventListener('click', () => {
    document.getElementById('view-toolbar')?.classList.toggle('collapsed');
});
document.getElementById('qs-view-iso')?.addEventListener('click', () => {
    is2DOrthoMode = false;
    isWallElevation2DMode = false;
    camOrbit.yaw = Math.PI * 0.25;
    camOrbit.pitch = 0.68;
    resetCameraCenterFit();
    setTelemetry('Widok: Izometria 3D (Domyślny kąt kamery)');
});
document.getElementById('qs-view-top')?.addEventListener('click', () => {
    isWallElevation2DMode = false;
    is2DOrthoMode = !is2DOrthoMode;
    updateCameraTransform();
    setTelemetry(is2DOrthoMode ? 'Widok: 2D Rzut z góry (Ortogonalny)' : 'Widok: 3D Orbit');
});
document.getElementById('qs-view-wall')?.addEventListener('click', enterWallElevation2D);
document.getElementById('qs-full-house')?.addEventListener('click', () => {
    const turnOn = !showAllFloorsInCad;
    showAllFloorsInCad = turnOn;
    syncAllFloorsButtonUI();
    rebuildEntireScene();
    setTelemetry(turnOn ? 'Widok wszystkich kondygnacji budynku' : 'Widok aktywnej kondygnacji');
});

// Collapse/Expand Bottom-Left HUD Body
document.getElementById('btn-toggle-hud-body')?.addEventListener('click', e => {
    e.stopPropagation();
    const body = document.getElementById('hud-body-content');
    if (!body) return;
    const isCollapsed = body.classList.toggle('collapsed');
    e.currentTarget.textContent = isCollapsed ? '+' : '−';
});

document.getElementById('btn-walkthrough').addEventListener('click', () => {
    if (!isWalkthroughFPP) toggleWalkthroughFPP();
});
document.getElementById('btn-mode-project')?.addEventListener('click', () => {
    if (isWalkthroughFPP) toggleWalkthroughFPP();
});
document.getElementById('btn-start-fpp-side').addEventListener('click', toggleWalkthroughFPP);
document.getElementById('inp-time-of-day').addEventListener('input', e => applyTimeOfDay(parseFloat(e.target.value)));

document.querySelectorAll('.time-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const t = parseFloat(btn.dataset.time) || 14.5;
        applyTimeOfDay(t);
    });
});

document.getElementById('btn-wall-24').addEventListener('click', () => {
    document.getElementById('inp-wall-thickness').value = '0.24';
    selectTool('DRAW_WALL');
    closeAllDropdownMenus();
});
document.getElementById('btn-wall-12').addEventListener('click', () => {
    document.getElementById('inp-wall-thickness').value = '0.12';
    selectTool('DRAW_WALL');
    closeAllDropdownMenus();
});

// Live update selected wall dimensions or active tool badge when inputs change
document.getElementById('inp-wall-thickness').addEventListener('change', e => {
    const val = Math.max(0.06, Math.min(0.80, parseFloat(e.target.value) || 0.24));
    e.target.value = String(val);
    if (Math.abs(assemblyThickness(document.getElementById('sel-wall-assembly').value) - val) > 0.005) document.getElementById('sel-wall-assembly').value = '';
    if (selectedItem?.type === 'WALL') {
        executeWithUndo('Zmień grubość ściany', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.id);
            if (w) {
                w.thickness = val;
                if (!wallAssembly(w)) delete w.assembly; // typ o innej grubości przestaje pasować
            }
        });
    }
    updateActiveToolSummary();
});

document.getElementById('sel-wall-assembly').append(...Object.entries(ASSEMBLIES).filter(([, a]) => a.kind === 'WALL' || a.kind === 'INNER')
    .map(([id, a]) => Object.assign(document.createElement('option'), { value: id, textContent: `${a.kind === 'WALL' ? 'Zewnętrzna: ' : ''}${a.name} (${(assemblyThickness(id) * 100).toFixed(1).replace('.', ',').replace(',0', '')} cm)` })));
document.getElementById('sel-wall-assembly').addEventListener('change', e => {
    const id = e.target.value, thickness = Math.round(assemblyThickness(id) * 1000) / 1000;
    if (!id) {
        if (selectedItem?.type === 'WALL') executeWithUndo('Ściana bez typu przegrody', () => { delete getActiveFloor().walls.find(x => x.id === selectedItem.id)?.assembly; });
        return;
    }
    document.getElementById('inp-wall-thickness').value = String(thickness);
    if (selectedItem?.type === 'WALL') {
        executeWithUndo('Typ przegrody ściany', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.id);
            if (w) Object.assign(w, { assembly: id, thickness });
        });
    }
    updateActiveToolSummary();
});

document.getElementById('inp-wall-height').addEventListener('change', e => {
    const val = Math.max(0.80, Math.min(5.00, parseFloat(e.target.value) || 2.75));
    e.target.value = String(val);
    if (selectedItem?.type === 'WALL') {
        executeWithUndo('Zmień wysokość ściany', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.id);
            if (w) w.height = val;
        });
    }
    updateActiveToolSummary();
});

document.getElementById('inp-wall-length')?.addEventListener('change', e => {
    const val = Math.max(0.20, Math.min(60.00, parseFloat(e.target.value) || 4.0));
    e.target.value = val.toFixed(2);
    if (selectedItem?.type === 'WALL') applyWallValue(selectedItem.id, 'LENGTH', val);
});

document.getElementById('inp-open-width').addEventListener('change', e => {
    const val = Math.max(0.40, Math.min(12.00, parseFloat(e.target.value) || 0.90));
    e.target.value = val.toFixed(2);
    if (selectedOpening()?.knee) {
        editKneeOpening('Zmień szerokość okna kolankowego', { width: val });
    } else if (selectedItem?.type === 'OPENING') {
        executeWithUndo('Zmień szerokość otworu', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.wallId);
            const op = w?.openings?.find(x => x.id === selectedItem.id);
            if (op) op.width = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

document.getElementById('inp-open-height').addEventListener('change', e => {
    const val = Math.max(0.40, Math.min(8.00, parseFloat(e.target.value) || 1.50));
    e.target.value = val.toFixed(2);
    if (selectedOpening()?.knee) {
        editKneeOpening('Zmień wysokość okna kolankowego', { height: val });
    } else if (selectedItem?.type === 'OPENING') {
        executeWithUndo('Zmień wysokość otworu', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.wallId);
            const op = w?.openings?.find(x => x.id === selectedItem.id);
            if (op) op.height = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

document.getElementById('inp-open-sill')?.addEventListener('change', e => {
    const val = Math.max(0.00, Math.min(2.50, parseFloat(e.target.value) || 0.00));
    e.target.value = val.toFixed(2);
    if (selectedOpening()?.knee) {
        editKneeOpening('Zmień parapet okna kolankowego', { sill: val });
    } else if (selectedItem?.type === 'OPENING') {
        executeWithUndo('Zmień wysokość parapetu', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.wallId);
            const op = w?.openings?.find(x => x.id === selectedItem.id);
            if (op) op.sill = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

// Live update selected column dimensions or profile when inputs change
document.getElementById('chk-open-to-roof')?.addEventListener('change', e => {
    if (selectedItem?.type !== 'OPENING') return;
    executeWithUndo('Zmień wysokość okna do dachu', () => {
        const w = getActiveFloor().walls.find(x => x.id === selectedItem.wallId);
        const op = w?.openings?.find(x => x.id === selectedItem.id);
        if (op) op.toRoof = e.target.checked;
    });
    rebuildEntireScene();
    updateActiveToolSummary();
});

document.getElementById('inp-col-width')?.addEventListener('change', e => {
    const val = Math.max(0.10, Math.min(2.50, parseFloat(e.target.value) || 0.30));
    e.target.value = val.toFixed(2);
    if (selectedItem?.type === 'COLUMN') {
        executeWithUndo('Zmień szerokość słupa', () => {
            const c = (getActiveFloor().columns || []).find(x => x.id === selectedItem.id);
            if (c) c.width = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

document.getElementById('inp-col-depth')?.addEventListener('change', e => {
    const val = Math.max(0.10, Math.min(2.50, parseFloat(e.target.value) || 0.30));
    e.target.value = val.toFixed(2);
    if (selectedItem?.type === 'COLUMN') {
        executeWithUndo('Zmień głębokość słupa', () => {
            const c = (getActiveFloor().columns || []).find(x => x.id === selectedItem.id);
            if (c) c.depth = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

document.getElementById('inp-col-height')?.addEventListener('change', e => {
    const val = Math.max(0.50, Math.min(6.00, parseFloat(e.target.value) || 2.75));
    e.target.value = val.toFixed(2);
    if (selectedItem?.type === 'COLUMN') {
        executeWithUndo('Zmień wysokość słupa', () => {
            const c = (getActiveFloor().columns || []).find(x => x.id === selectedItem.id);
            if (c) c.height = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

document.getElementById('chk-col-round')?.addEventListener('change', e => {
    const val = !!e.target.checked;
    if (selectedItem?.type === 'COLUMN') {
        executeWithUndo('Zmień profil słupa', () => {
            const c = (getActiveFloor().columns || []).find(x => x.id === selectedItem.id);
            if (c) c.round = val;
        });
        rebuildEntireScene();
    }
});

document.getElementById('tool-column')?.addEventListener('click', () => {
    selectTool('PLACE_COLUMN');
    closeAllDropdownMenus();
});

document.getElementById('inp-garage-width')?.addEventListener('change', e => {
    const val = Math.max(1.80, Math.min(8.00, parseFloat(e.target.value) || 5.00));
    e.target.value = val.toFixed(2);
    if (selectedItem?.type === 'OPENING' && selectedItem?.opening?.type === 'GARAGE_DOOR') {
        executeWithUndo('Zmień szerokość bramy', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.wallId);
            const op = w?.openings?.find(x => x.id === selectedItem.id);
            if (op) op.width = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

document.getElementById('inp-garage-height')?.addEventListener('change', e => {
    const val = Math.max(1.80, Math.min(4.00, parseFloat(e.target.value) || 2.15));
    e.target.value = val.toFixed(2);
    if (selectedItem?.type === 'OPENING' && selectedItem?.opening?.type === 'GARAGE_DOOR') {
        executeWithUndo('Zmień wysokość bramy', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.wallId);
            const op = w?.openings?.find(x => x.id === selectedItem.id);
            if (op) op.height = val;
        });
        rebuildEntireScene();
    }
    updateActiveToolSummary();
});

document.getElementById('sel-garage-color')?.addEventListener('change', e => {
    const val = e.target.value || 'anthracite';
    if (selectedItem?.type === 'OPENING' && selectedItem?.opening?.type === 'GARAGE_DOOR') {
        executeWithUndo('Zmień wykończenie bramy', () => {
            const w = getActiveFloor().walls.find(x => x.id === selectedItem.wallId);
            const op = w?.openings?.find(x => x.id === selectedItem.id);
            if (op) { op.color = val; delete op.finish; }
        });
        rebuildEntireScene();
    }
});

// Live editing of selected furniture dimensions and rotation
function updateSelectedFurnitureProperty(prop, value) {
    if (selectedItem?.type !== 'FURNITURE') return;
    executeWithUndo(`Edycja mebla (${prop})`, () => {
        const furn = getActiveFloor().furnitures?.find(x => x.id === selectedItem.id);
        if (!furn) return;
        const cat = CATALOG_ITEMS[furn.assetId] || { size: { x: 0.6, y: 0.85, z: 0.6 } };
        if (!furn.customSize) {
            furn.customSize = { ...cat.size };
        }
        if (prop === 'x' || prop === 'y' || prop === 'z') {
            furn.customSize[prop] = value;
        } else if (prop === 'rotY') {
            furn.rotY = value;
        }
    });
    rebuildEntireScene();
}

document.getElementById('inp-furn-dim-x')?.addEventListener('change', e => {
    const v = Math.max(0.15, Math.min(6.00, parseFloat(e.target.value) || 0.60));
    e.target.value = v.toFixed(2);
    updateSelectedFurnitureProperty('x', v);
});
document.getElementById('inp-furn-dim-z')?.addEventListener('change', e => {
    const v = Math.max(0.15, Math.min(4.00, parseFloat(e.target.value) || 0.60));
    e.target.value = v.toFixed(2);
    updateSelectedFurnitureProperty('z', v);
});
document.getElementById('inp-furn-dim-y')?.addEventListener('change', e => {
    const v = Math.max(0.15, Math.min(4.00, parseFloat(e.target.value) || 0.85));
    e.target.value = v.toFixed(2);
    updateSelectedFurnitureProperty('y', v);
});
document.getElementById('inp-furn-rot')?.addEventListener('change', e => {
    const deg = parseFloat(e.target.value) || 0;
    const rad = (deg * Math.PI) / 180;
    updateSelectedFurnitureProperty('rotY', rad);
});

document.getElementById('btn-preset-win').addEventListener('click', () => {
    applyOpeningDefaults('PLACE_WINDOW');
    selectTool('PLACE_WINDOW');
    closeAllDropdownMenus();
});
document.getElementById('btn-preset-door').addEventListener('click', () => {
    applyOpeningDefaults('PLACE_DOOR');
    selectTool('PLACE_DOOR');
    closeAllDropdownMenus();
});

document.querySelectorAll('.catalog-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        activeCatalogId = btn.dataset.catalog;
        document.querySelectorAll('.catalog-btn').forEach(b => b.classList.toggle('active', b === btn));
        selectTool('PLACE_FURNITURE');
        closeAllDropdownMenus();
    });
});

document.getElementById('btn-wall-elevation-2d').addEventListener('click', () => {
    enterWallElevation2D();
    closeAllDropdownMenus();
});
document.getElementById('btn-wall-elevation-2d-env')?.addEventListener('click', () => {
    enterWallElevation2D();
    closeAllDropdownMenus();
});

document.getElementById('btn-confirm-scale').addEventListener('click', () => {
    if (!calibrationPtA || !calibrationPtB) return;
    const span = dist2D(calibrationPtA, calibrationPtB);
    const realM = parseFloat(document.getElementById('inp-calibrate-meters').value) || 5.0;
    if (span > 0.01 && realM > 0.05) {
        executeWithUndo('Kalibracja skali rzutu 2D', () => {
            getActiveFloor().blueprint.metersPerPixel *= (realM / span);
        });
        calibrationPtA = null;
        calibrationPtB = null;
        setTelemetry(`Skalibrowano rzut 2D (1 jednostka = 1 metr).`);
        closeAllDropdownMenus();
    }
});

// Keyboard Shortcuts
window.addEventListener('keydown', e => {
    // Zapis / wczytanie projektu działa globalnie (także w polach tekstowych i w trybie spaceru)
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const projectBtnId = e.shiftKey ? { s: 'btn-save-as' }[e.key.toLowerCase()] : { s: 'btn-save', o: 'btn-load' }[e.key.toLowerCase()];
        if (projectBtnId) {
            e.preventDefault();
            if (!e.repeat) {
                // blur() zatwierdza wartość wpisywaną właśnie w polu (zdarzenie 'change')
                document.activeElement?.blur();
                document.getElementById(projectBtnId).click();
            }
            return;
        }
    }

    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && ['c', 'x', 'v', 'd'].includes(e.key.toLowerCase()) && !isWalkthroughFPP) {
        if (['SELECT', 'MOVE_OBJECT'].includes(activeTool) || e.key.toLowerCase() === 'v') {
            e.preventDefault();
            if (activeTool === 'MOVE_OBJECT') selectTool('SELECT');
            handleClipboardKey(e.key.toLowerCase());
        }
        return; // nie przełącza widoku ściany (V)
    }

    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'a' && !isWalkthroughFPP) {
        e.preventDefault();
        if (activeTool !== 'SELECT') selectTool('SELECT');
        const items = selectAllOnFloor();
        setSelection(items);
        rebuildEntireScene();
        updateActiveToolSummary();
        setTelemetry(items.length ? `${selectionSummary(items, SELECTION_NAMES)} na piętrze ${getActiveFloor().name} (Delete: usuń, Esc: odznacz)` : 'Na tym piętrze nie ma czego zaznaczyć.');
        return;
    }

    if (e.key === 'Tab') {
        e.preventDefault();
        toggleWalkthroughFPP();
        return;
    }

    if (isWalkthroughFPP) {
        const k = e.key.toLowerCase();
        if (k === 'w') fppState.keys.w = true;
        if (k === 's') fppState.keys.s = true;
        if (k === 'a') fppState.keys.a = true;
        if (k === 'd') fppState.keys.d = true;
        if (e.key === 'Shift') fppState.keys.shift = true;
        if (k === 'e') triggerWalkthroughInteraction();
        const floorIdx = parseInt(k, 10) - 1, floorByKey = projectData.floors[floorIdx];
        if (floorByKey) {
            // Gdy w tym miejscu jest ściana albo nie ma podłogi (pustka, schody, ogród), start jest w wolnym miejscu piętra
            const { x, z } = fppState.pos, level = floorByKey.elevationY;
            const free = movePerson(getWalkSolids(), { x, y: level, z }, 0, 0);
            if (Math.abs(groundHeightAt(x, z, level) - level) > 0.02 || Math.hypot(free.x - x, free.z - z) > 1e-3) standOnFloor(floorIdx);
            else fppState.pos.y = level;
        }
        return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); commandHistory.undo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); commandHistory.redo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        document.getElementById('cad-new-project-dialog')?.classList.add('show');
    }
    if (e.key.toLowerCase() === 'm' && selectedItem && activeTool === 'SELECT') {
        startMovingSelectedItem();
        return;
    }
    if (e.key.toLowerCase() === 'r') {
        if (activeTool === 'MOVE_OBJECT' && movingObject?.type === 'GROUP') {
            movingObject.quarter = (movingObject.quarter + 1) % 4;
            placeSelectionMarks();
            setTelemetry(`Obrót grupy o ${movingObject.quarter * 90}° wokół środka zaznaczenia (LPM: postaw, Esc: anuluj).`);
            return;
        }
        if (activeTool === 'MOVE_OBJECT' && movingObject?.type === 'FURNITURE') {
            freeFurnitureYaw = (freeFurnitureYaw + Math.PI / 4) % (Math.PI * 2);
            movingObject.currentSnap = null; // kliknięcie bez ruchu myszy też weźmie nowy kąt
            if (hoverPointer) handleToolHoverPreview(hoverPointer.x, hoverPointer.y, false);
            setTelemetry(`Obrót mebla o 45° (${Math.round((freeFurnitureYaw * 180 / Math.PI) % 360)}°)`);
            return;
        }
        freeFurnitureYaw = (freeFurnitureYaw + Math.PI / 4) % (Math.PI * 2);
    }
    if (e.key.toLowerCase() === 'v') { enterWallElevation2D(); }
    if (activeTool === 'DRAW_PAVING' && pavingDraft.length && ['Enter', 'Backspace', 'Escape'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'Enter') finishPaving();
        else {
            pavingDraft = e.key === 'Backspace' ? pavingDraft.slice(0, -1) : [];
            clearPreviews();
            syncPavingUI();
        }
        return;
    }
    if (e.key === 'Escape') {
        if (pavingDrag) {
            cancelPavingDrag();
            return;
        }
        if (wallDrag) {
            cancelWallDrag();
            return;
        }
        if (activeTool === 'MOVE_OBJECT') {
            cancelMovingObject();
            return;
        }
        wallChainStart = null;
        clearPreviews();
        closeAllDropdownMenus();
        const hadSelection = selectionList().length > 0 && activeTool === 'SELECT' && !document.querySelector('.cad-dialog.show, .show[id^="cad-"]');
        selectTool('SELECT');
        if (hadSelection) { setSelection([]); rebuildEntireScene(); updateActiveToolSummary(); }
        hideContextMenu();
        document.getElementById('cad-confirm-dialog')?.classList.remove('show');
        document.getElementById('cad-new-project-dialog')?.classList.remove('show');
        document.getElementById('cad-custom-furniture-dialog')?.classList.remove('show');
        document.getElementById('cad-floors-dialog')?.classList.remove('show');
        document.getElementById('cad-rooms-dialog').classList.remove('show');
        document.getElementById('cad-stats-dialog').classList.remove('show');
        document.getElementById('cad-sun-dialog').classList.remove('show');
        document.getElementById('cad-place-dialog').classList.remove('show');
        document.getElementById('cad-backups-dialog').classList.remove('show');
        document.getElementById('cad-print-dialog').classList.remove('show');
        document.getElementById('cad-materials-dialog').classList.remove('show');
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
        if (pavingDrag || removePavingCorner()) return;
        requestDeleteSelectedItemWithConfirm();
    }
});

window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'w') fppState.keys.w = false;
    if (k === 's') fppState.keys.s = false;
    if (k === 'a') fppState.keys.a = false;
    if (k === 'd') fppState.keys.d = false;
    if (e.key === 'Shift') fppState.keys.shift = false;
});

window.addEventListener('resize', () => {
    motionScale.reset();
    applyRenderSize();
    perspCamera.aspect = window.innerWidth / window.innerHeight;
    perspCamera.updateProjectionMatrix();
    updateCameraTransform();
});

// Native C# Host Bridge (Save/Load JSON, Load Blueprint PNG/JPG, Import .GLB/.GLTF)
function postToHost(msg) {
    if (window.chrome && window.chrome.webview) {
        window.chrome.webview.postMessage(msg);
    }
}

document.getElementById('btn-save').addEventListener('click', () => {
    closeAllDropdownMenus();
    saveProject();
});
document.getElementById('btn-save-as').addEventListener('click', () => {
    closeAllDropdownMenus();
    saveProject(true);
});
document.getElementById('btn-load').addEventListener('click', async () => {
    closeAllDropdownMenus();
    if (await confirmLosingChanges('Wczytanie innego projektu')) postToHost({ type: 'LOAD_PROJECT_JSON' });
});

// Numery wersji projektu: bieżącej i tej z ostatniego potwierdzonego zapisu
let projectRevision = 0;
let savedRevision = 0;
let projectPath = null;    // plik, na którym pracujemy; null: nowy projekt, kopia albo odzyskany autozapis, więc zapis pyta o miejsce
let pendingSave = null; // { revision, finish } do odpowiedzi hosta na SAVE_PROJECT_JSON

const isProjectDirty = () => projectRevision !== savedRevision;
const projectNameFromPath = path => path.split(/[\\/]/).pop().replace(/\.json$/i, '');

/** Wywołaj po każdej zmianie projektu, która nie przechodzi przez executeWithUndo. */
function markDirty() {
    projectRevision++;
    syncProjectTitle();
}

function markClean(revision = projectRevision) {
    savedRevision = revision;
    syncProjectTitle();
}

function syncProjectTitle() {
    const isDirty = isProjectDirty(), label = document.getElementById('lbl-project-name');
    label.textContent = `${projectData.name || 'Nowy projekt'}${isDirty ? ' *' : ''}`;
    document.getElementById('btn-save').title = projectPath ? `Zapisz (Ctrl+S): ${projectPath}` : 'Zapisz projekt (Ctrl+S)';
    syncAutosaveHint();
    postToHost({ type: 'PROJECT_STATE', hasUnsavedChanges: isDirty });
    if (isDirty) autosaveTimer ??= setTimeout(autosave, AUTOSAVE_DELAY_MS);
    else clearAutosave();
}

function syncAutosaveHint() {
    document.getElementById('lbl-project-name').title = !isProjectDirty() ? ''
        : `Projekt ma niezapisane zmiany.${lastAutosave ? ` Ostatni autozapis: ${lastAutosave.toLocaleTimeString('pl-PL')}` : ''}`;
}

// Autozapis trafia do folderu danych programu, nigdy do pliku użytkownika. Obrazy podkładów idą do hosta tylko raz.
const AUTOSAVE_DELAY_MS = 15000;
let autosaveTimer = null;
let lastAutosave = null;       // godzina ostatniego potwierdzonego autozapisu
let autosaveFailed = false;
const autosavedImages = new Set();

function autosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    if (!isProjectDirty()) return;
    const payload = snapshots.pack(withCustomMaterials(projectData));
    const newImages = SnapshotStore.imageIds(payload).filter(id => !autosavedImages.has(id));
    newImages.forEach(id => autosavedImages.add(id));
    postToHost({
        type: 'AUTOSAVE_PROJECT', name: projectData.name || 'Nowy projekt', payload,
        images: newImages.map(id => ({ id, data: snapshots.images.get(id) }))
    });
}

function clearAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    lastAutosave = null;
    autosavedImages.clear();
    postToHost({ type: 'AUTOSAVE_CLEAR' });
}

function onAutosaved(ok) {
    if (ok) {
        if (isProjectDirty()) lastAutosave = new Date();
        autosaveFailed = false;
        syncAutosaveHint();
        return;
    }
    autosavedImages.clear(); // następna próba wyśle wszystko od nowa
    if (isProjectDirty()) autosaveTimer ??= setTimeout(autosave, AUTOSAVE_DELAY_MS);
    if (!autosaveFailed) setTelemetry('Autozapis nie działa. Zapisz projekt ręcznie, szczegóły są w logach.', true);
    autosaveFailed = true;
}

const formatDateTime = iso => new Date(iso).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' });

/** Zastępuje cały projekt. unsaved: treści nie ma w żadnym pliku użytkownika (autozapis, kopia). */
function replaceProject(loaded, name, unsaved) {
    // Biblioteka ma pierwszeństwo przed kopią z pliku, bo materiał mógł być w niej potem zmieniony
    (loaded.customMaterials || []).forEach(m => { if (!customDefinitions.has(m.id) && registerCustomMaterial(m)) customDefinitions.set(m.id, m); });
    delete loaded.customMaterials; // w pamięci żyją w katalogu MATERIALS, do pliku trafiają przy zapisie
    projectData = { ...loaded, name };
    selectedItem = null;
    highlightedRoom = null;
    markClean();
    if (unsaved) markDirty();
    rebuildEntireScene();
    selectTool('SELECT'); // narzędzie i zaznaczenie mogły dotyczyć poprzedniego projektu
}

/** Pytanie po awarii. Escape zostawia autozapis do następnego uruchomienia. */
async function offerRecovery({ id, name, time }) {
    const dialog = document.getElementById('recovery-dialog');
    if (dialog.open || isProjectDirty()) return;
    document.getElementById('recovery-dialog-msg').textContent =
        `Program przerwał pracę, zanim projekt „${name || 'Nowy projekt'}” został zapisany. Autozapis pochodzi z: ${formatDateTime(time)}.`;
    dialog.returnValue = '';
    dialog.showModal();
    const choice = await new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true }));
    if (choice === 'recover') postToHost({ type: 'RECOVER_AUTOSAVE', id });
    else if (choice === 'discard') postToHost({ type: 'DISCARD_AUTOSAVE', id });
}

function recoverProject({ name, payload, images }) {
    resetHistory();
    projectPath = null;
    for (const [id, data] of Object.entries(images)) snapshots.addImage(data, id);
    replaceProject(snapshots.unpack(payload), name, true);
    autosave(); // stary autozapis znika dopiero po nowym
    resetCameraCenterFit();
    setTelemetry(`Odzyskano projekt „${name}”. Zapisz go do pliku.`);
}

function renderBackups({ ok, items }) {
    const box = document.getElementById('list-backups');
    if (!ok || !items.length) {
        const info = document.createElement('p');
        info.textContent = ok ? 'Nie ma jeszcze kopii. Pierwsza powstanie, gdy zapiszesz projekt do pliku, który już istnieje.' : 'Nie udało się odczytać kopii. Szczegóły są w logach.';
        box.replaceChildren(info);
        return;
    }
    box.replaceChildren(...items.map(({ id, name, sourcePath, time, sizeMb }) => {
        const row = document.createElement('div'), text = document.createElement('div');
        const title = document.createElement('strong'), details = document.createElement('small'), open = document.createElement('button');
        row.className = 'backup-row';
        title.textContent = name;
        details.textContent = `Wersja z: ${formatDateTime(time)}, ${sizeMb.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} MB`;
        row.title = sourcePath;
        open.className = 'cad-btn';
        open.textContent = 'Otwórz';
        open.setAttribute('aria-label', `Otwórz kopię ${name} z ${formatDateTime(time)}`);
        open.addEventListener('click', async () => {
            if (!await confirmLosingChanges('Otwarcie kopii')) return;
            document.getElementById('cad-backups-dialog').classList.remove('show');
            postToHost({ type: 'OPEN_BACKUP', id });
        });
        text.append(title, details);
        row.append(text, open);
        return row;
    }));
}

/** Lista ostatnio używanych projektów pod strzałką obok „Wczytaj”. */
function renderRecent({ items }) {
    const box = document.getElementById('list-recent'), empty = document.createElement('div');
    empty.className = 'recent-empty';
    empty.textContent = 'Tu pojawią się projekty, które otworzysz albo zapiszesz.';
    box.replaceChildren(...(items.length ? items.map(({ path, name, folder, time, exists }) => {
        const btn = document.createElement('button'), title = document.createElement('strong'), details = document.createElement('small');
        const isCurrent = path.toLowerCase() === projectPath?.toLowerCase();
        btn.className = 'recent-item';
        btn.disabled = isCurrent || !exists;
        btn.title = path;
        title.textContent = name;
        details.textContent = `${isCurrent ? 'otwarty teraz' : exists ? formatDateTime(time) : 'brak pliku'} · ${folder}`;
        btn.append(title, details);
        btn.addEventListener('click', async () => {
            closeAllDropdownMenus();
            if (await confirmLosingChanges('Wczytanie innego projektu')) postToHost({ type: 'OPEN_RECENT', path });
        });
        return btn;
    }) : [empty]));
}

document.getElementById('btn-recent').addEventListener('click', e => {
    const { left, bottom } = e.currentTarget.getBoundingClientRect();
    Object.assign(document.getElementById('menu-recent').style, { left: `${Math.round(left - 30)}px`, top: `${Math.round(bottom + 6)}px` });
    postToHost({ type: 'LIST_RECENT' });
});
document.getElementById('btn-recent-other').addEventListener('click', () => document.getElementById('btn-load').click());

document.getElementById('btn-backups').addEventListener('click', () => {
    closeAllDropdownMenus();
    document.getElementById('list-backups').replaceChildren();
    document.getElementById('cad-backups-dialog').classList.add('show');
    postToHost({ type: 'LIST_BACKUPS' });
});
['btn-close-backups-dialog', 'btn-done-backups-dialog'].forEach(id => document.getElementById(id).addEventListener('click', () => {
    document.getElementById('cad-backups-dialog').classList.remove('show');
}));
document.querySelectorAll('#recovery-dialog button[value]').forEach(btn => {
    btn.addEventListener('click', () => document.getElementById('recovery-dialog').close(btn.value));
});
document.getElementById('recovery-dialog').addEventListener('keydown', e => e.stopPropagation());

/** Zapis do pliku, na którym pracujemy; bez pliku albo z asNew przez okno „Zapisz jako”. Wynik true dopiero po potwierdzeniu, że plik powstał. */
function saveProject(asNew = false) {
    if (pendingSave || !window.chrome?.webview) return Promise.resolve(false);
    return new Promise(resolve => {
        pendingSave = { revision: projectRevision, finish: isSaved => { pendingSave = null; resolve(isSaved); } };
        postToHost({ type: 'SAVE_PROJECT_JSON', ...(!asNew && projectPath && { path: projectPath }), name: projectData.name || 'Nowy projekt', payload: JSON.stringify(withCustomMaterials(projectData), null, 2) });
    });
}

/** Pyta o niezapisane zmiany. true: można porzucić bieżący projekt, false: czynność przerwana. */
async function confirmLosingChanges(action) {
    const dialog = document.getElementById('unsaved-dialog');
    if (dialog.open || pendingSave) return false;
    if (!isProjectDirty()) return true;
    if (document.pointerLockElement) document.exitPointerLock();
    document.getElementById('unsaved-dialog-msg').textContent = `Projekt „${projectData.name || 'Nowy projekt'}” ma niezapisane zmiany. ${action} je skasuje.`;
    dialog.returnValue = '';
    dialog.showModal();
    const choice = await new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true }));
    return choice === 'save' ? saveProject() : choice === 'discard';
}

document.querySelectorAll('#unsaved-dialog button[value]').forEach(btn => {
    btn.addEventListener('click', () => document.getElementById('unsaved-dialog').close(btn.value));
});
// Skróty programu (Delete, Tab, Ctrl+Z…) nie działają pod otwartym pytaniem
document.getElementById('unsaved-dialog').addEventListener('keydown', e => e.stopPropagation());

// Odświeżenie strony (F5) też skasowałoby projekt
window.addEventListener('beforeunload', e => { if (isProjectDirty()) e.preventDefault(); });
function requestOpenBlueprint() {
    closeAllDropdownMenus();
    if (window.chrome && window.chrome.webview) {
        postToHost({ type: 'OPEN_BLUEPRINT_IMAGE' });
    } else {
        const inp = document.getElementById('inp-blueprint-file-fallback');
        if (inp) {
            inp.value = '';
            inp.click();
        }
    }
}

document.getElementById('btn-load-blueprint').addEventListener('click', requestOpenBlueprint);
document.getElementById('btn-load-blueprint-wallmenu')?.addEventListener('click', requestOpenBlueprint);

// ============================================================================
// CAD PARSE PROGRESS MODAL HANDLERS
// ============================================================================
function showCadProgressModal(fileName, isPdf) {
    const dialog = document.getElementById('cad-progress-dialog');
    if (!dialog) return;
    dialog.style.display = 'flex';
    dialog.classList.add('show');

    const fnEl = document.getElementById('cad-progress-filename');
    const phaseEl = document.getElementById('cad-progress-phase');
    const pctEl = document.getElementById('cad-progress-percent');
    const barEl = document.getElementById('cad-progress-bar-fill');
    const detailEl = document.getElementById('cad-progress-detail');
    const spinnerEl = document.getElementById('cad-progress-spinner');
    const footerEl = document.getElementById('cad-progress-footer');
    const titleEl = document.getElementById('cad-progress-title');

    if (fnEl) fnEl.textContent = fileName || 'Plik rzutu';
    if (phaseEl) {
        phaseEl.textContent = isPdf ? 'Wczytywanie rzutu PDF CAD...' : 'Wczytywanie obrazu...';
        phaseEl.style.color = '#64b5f6';
    }
    if (pctEl) {
        pctEl.textContent = '0%';
        pctEl.style.color = '#40c057';
    }
    if (barEl) {
        barEl.style.background = 'linear-gradient(90deg, #1971c2, #22b8cf, #40c057)';
        barEl.style.width = '0%';
    }
    if (detailEl) {
        detailEl.textContent = 'Inicjalizacja modułu analizy wektorowej...';
        detailEl.style.color = '#8b949e';
    }
    if (spinnerEl) spinnerEl.style.display = 'inline-block';
    if (footerEl) footerEl.style.display = 'none';
    if (titleEl) titleEl.textContent = isPdf ? 'Analiza Wektorowa Rzutu CAD (Auto-BIM)' : 'Wczytywanie Rzutu';
}

function updateCadProgressModal(percent, phase, detail) {
    const pct = Math.max(0, Math.min(100, Math.round(percent || 0)));
    const phaseEl = document.getElementById('cad-progress-phase');
    const pctEl = document.getElementById('cad-progress-percent');
    const barEl = document.getElementById('cad-progress-bar-fill');
    const detailEl = document.getElementById('cad-progress-detail');

    if (phaseEl && phase) phaseEl.textContent = phase;
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (barEl) barEl.style.width = `${pct}%`;
    if (detailEl && detail) detailEl.textContent = detail;
}

function hideCadProgressModal() {
    const dialog = document.getElementById('cad-progress-dialog');
    if (dialog) {
        dialog.classList.remove('show');
        dialog.style.display = 'none';
    }
}

function showCadProgressError(errorMessage) {
    const dialog = document.getElementById('cad-progress-dialog');
    if (dialog) {
        dialog.style.display = 'flex';
        dialog.classList.add('show');
    }
    const phaseEl = document.getElementById('cad-progress-phase');
    const pctEl = document.getElementById('cad-progress-percent');
    const barEl = document.getElementById('cad-progress-bar-fill');
    const detailEl = document.getElementById('cad-progress-detail');
    const spinnerEl = document.getElementById('cad-progress-spinner');
    const footerEl = document.getElementById('cad-progress-footer');

    if (phaseEl) {
        phaseEl.textContent = 'Błąd przetwarzania rzutu';
        phaseEl.style.color = '#ff6b6b';
    }
    if (pctEl) {
        pctEl.textContent = 'BŁĄD';
        pctEl.style.color = '#ff6b6b';
    }
    if (barEl) {
        barEl.style.background = '#fa5252';
        barEl.style.width = '100%';
    }
    if (detailEl) {
        detailEl.textContent = errorMessage || 'Wystąpił nieoczekiwany błąd podczas przetwarzania pliku.';
        detailEl.style.color = '#ff8787';
    }
    if (spinnerEl) spinnerEl.style.display = 'none';
    if (footerEl) footerEl.style.display = 'flex';

    setTelemetry(`❌ Błąd analizy rzutu: ${errorMessage}`, true);
}

let isBlueprintParsingActive = false;

document.getElementById('btn-close-cad-progress')?.addEventListener('click', () => {
    isBlueprintParsingActive = false;
    hideCadProgressModal();
});
document.getElementById('btn-close-progress-modal')?.addEventListener('click', () => {
    isBlueprintParsingActive = false;
    hideCadProgressModal();
});
document.getElementById('btn-open-logs')?.addEventListener('click', () => {
    closeAllDropdownMenus();
    postToHost({ type: 'OPEN_LOGS_FOLDER' });
});

document.getElementById('inp-blueprint-file-fallback')?.addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPdf = /\.(pdf|dxf)$/i.test(file.name);
    if (isPdf) {
        isBlueprintParsingActive = true;
        showCadProgressModal(file.name, true);
    }
    const reader = new FileReader();
    reader.onload = evt => {
        const dataUrl = evt.target.result;
        if (isPdf) {
            postToHost({ type: 'PARSE_BLUEPRINT_PDF_DATA', fileName: file.name, dataUrl });
        } else {
            const img = new Image();
            img.onload = () => {
                const fl = getActiveFloor();
                fl.blueprint.dataUrl = dataUrl;
                fl.blueprint.widthPx = img.width;
                fl.blueprint.heightPx = img.height;
                markDirty();
                rebuildEntireScene();
                selectTool('CALIBRATE');
                setTelemetry(`Wgrano rzut: ${file.name} (${img.width}×${img.height} px). Kliknij 2 punkty wymiarowe na rzucie, aby skalibrować skalę!`);
            };
            img.src = dataUrl;
        }
    };
    reader.readAsDataURL(file);
});
document.getElementById('btn-import-glb').addEventListener('click', () => {
    closeAllDropdownMenus();
    postToHost({ type: 'IMPORT_GLTF_MODEL' });
});
document.getElementById('btn-import-glb-furnmenu')?.addEventListener('click', () => {
    closeAllDropdownMenus();
    postToHost({ type: 'IMPORT_GLTF_MODEL' });
});

if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener('message', async event => {
        const msg = event.data;
        if (!msg || !msg.type) return;

        if (msg.type === 'BLUEPRINT_PARSE_STARTED') {
            isBlueprintParsingActive = true;
            logToHost('INFO', 'JS', `Rozpoczęto wczytywanie rzutu: ${msg.fileName} (isPdf=${msg.isPdf})`);
            showCadProgressModal(msg.fileName, msg.isPdf);
        } else if (msg.type === 'BLUEPRINT_PARSE_PROGRESS') {
            if (!isBlueprintParsingActive) return;
            updateCadProgressModal(msg.percent, msg.phase, msg.detail);
        } else if (msg.type === 'BLUEPRINT_PARSE_ERROR') {
            isBlueprintParsingActive = false;
            logToHost('ERROR', 'JS', `Otrzymano BLUEPRINT_PARSE_ERROR: ${msg.message}`);
            showCadProgressError(msg.message);
        } else if (msg.type === 'HOST_ERROR') {
            isBlueprintParsingActive = false;
            logToHost('ERROR', 'JS', `Otrzymano HOST_ERROR: ${msg.message}`);
            pendingSave?.finish(false);
            setTelemetry(`Błąd hosta: ${msg.message}`, true);
            showCadProgressError(msg.message);
        } else if (msg.type === 'PROJECT_SAVED') {
            projectData.name = projectNameFromPath(msg.filePath);
            projectPath = msg.filePath;
            markClean(pendingSave?.revision);
            setTelemetry(msg.warning || `Zapisano projekt BIM do pliku: ${msg.filePath}`, !!msg.warning);
            pendingSave?.finish(true);
        } else if (msg.type === 'FILE_SAVED') {
            if (!msg.cancelled) setTelemetry(msg.error || `Wyeksportowano: ${msg.filePath}`, !!msg.error);
        } else if (msg.type === 'IMAGE_SAVED') {
            if (!msg.cancelled) setTelemetry(msg.error || `Zapisano zrzut: ${msg.filePath}`, !!msg.error);
        } else if (msg.type === 'CSV_EXPORTED') {
            setTelemetry(msg.error || `Zapisano statystyki: ${msg.filePath}`, !!msg.error);
            const status = document.getElementById('lbl-stats-status');
            status.textContent = msg.error || `Zapisano: ${msg.filePath}`;
            status.classList.toggle('error', !!msg.error);
        } else if (msg.type === 'PDF_SAVED') {
            finishPdf(msg);
        } else if (msg.type === 'PROJECT_SAVE_CANCELLED') {
            setTelemetry('Anulowano zapis projektu.');
            pendingSave?.finish(false);
        } else if (msg.type === 'CLOSE_REQUESTED') {
            postToHost({ type: 'CLOSE_PROMPT_SHOWN' });
            if (await confirmLosingChanges('Zamknięcie programu')) postToHost({ type: 'CLOSE_WINDOW' });
        } else if (msg.type === 'PROJECT_LOADED') {
            let loaded = null;
            try { loaded = JSON.parse(msg.payload); } catch { /* komunikat niżej */ }
            if (!Array.isArray(loaded?.floors) || loaded.floors.length === 0) {
                setTelemetry(`To nie jest plik projektu: ${msg.filePath}. Bieżący projekt został bez zmian.`, true);
                return;
            }
            resetHistory();
            projectPath = msg.backupTime ? null : msg.filePath;
            replaceProject(loaded, projectNameFromPath(msg.filePath), !!msg.backupTime);
            setTelemetry(msg.backupTime
                ? `Otwarto kopię z: ${formatDateTime(msg.backupTime)}. Aby do niej wrócić na stałe, zapisz projekt.`
                : `Wczytano projekt BIM: ${msg.filePath}`);
            if (!msg.backupTime) postToHost({ type: 'PROJECT_OPENED', path: msg.filePath });
        } else if (msg.type === 'PROJECT_AUTOSAVED') {
            onAutosaved(msg.ok);
        } else if (msg.type === 'RECOVERY_FOUND') {
            offerRecovery(msg);
        } else if (msg.type === 'PROJECT_RECOVERED') {
            recoverProject(msg);
        } else if (msg.type === 'RECENT_LISTED') {
            renderRecent(msg);
        } else if (msg.type === 'BACKUPS_LISTED') {
            renderBackups(msg);
        } else if (msg.type === 'MATERIALS_LISTED') {
            onMaterialsListed(msg.materials || []);
        } else if (msg.type === 'OCR_RESULT') {
            onOcrResult(msg);
        } else if (msg.type === 'BLUEPRINT_IMAGE_LOADED' && msg.purpose === 'PHOTO') {
            onJournalPhoto(msg.dataUrl);
        } else if (msg.type === 'BLUEPRINT_IMAGE_LOADED' && msg.purpose === 'MAP') {
            loadSiteMap(msg.dataUrl, msg.fileName);
        } else if (msg.type === 'BLUEPRINT_IMAGE_LOADED') {
            isBlueprintParsingActive = false;
            hideCadProgressModal();
            const img = new Image();
            img.onload = () => {
                const fl = getActiveFloor();
                fl.blueprint.dataUrl = msg.dataUrl;
                fl.blueprint.widthPx = img.width;
                fl.blueprint.heightPx = img.height;
                markDirty();
                rebuildEntireScene();
                selectTool('CALIBRATE');
                setTelemetry(`Wgrano rzut: ${msg.fileName} (${img.width}×${img.height} px). Kliknij 2 punkty wymiarowe na rzucie, aby skalibrować skalę!`);
            };
            img.src = msg.dataUrl;
        } else if (msg.type === 'BLUEPRINT_PDF_CAD_PARSED') {
            isBlueprintParsingActive = false;
            const tStart = performance.now();
            logToHost('INFO', 'JS', `Odebrano BLUEPRINT_PDF_CAD_PARSED dla '${msg.fileName}' (payloadUrl=${msg.payloadUrl || 'inline'})`);
            try {
                if (msg.payloadUrl) {
                    updateCadProgressModal(100, 'Pobieranie geometrii CAD...', 'Ładowanie modelu wektorowego do widoku Auto-BIM...');
                    const response = await fetch(msg.payloadUrl, { cache: 'no-store' });
                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status} podczas pobierania geometrii CAD`);
                    }
                    const payload = await response.json();
                    currentPdfCadData = payload.pdfData;
                    currentPdfSvgDataUrl = payload.dataUrl;
                    currentPdfFileName = payload.fileName || msg.fileName;
                } else {
                    currentPdfCadData = msg.pdfData;
                    currentPdfSvgDataUrl = msg.dataUrl;
                    currentPdfFileName = msg.fileName;
                }

                const layersCount = (currentPdfCadData?.layers || currentPdfCadData?.Layers || []).length;
                logToHost('INFO', 'JS', `Załadowano payload Auto-BIM w ${(performance.now() - tStart).toFixed(0)} ms (warstw: ${layersCount}). Otwieranie okna Auto-BIM...`);

                hideCadProgressModal();
                openAutoBimModal();
                logToHost('INFO', 'JS', `Otwarto okno Auto-BIM pomyślnie w ${(performance.now() - tStart).toFixed(0)} ms.`);
            } catch (err) {
                const errText = err && err.stack ? `${err.message}\n${err.stack}` : String(err);
                console.error('Błąd otwarcia widoku Auto-BIM:', err);
                logToHost('ERROR', 'JS', `Błąd podczas otwierania Auto-BIM: ${errText}`);
                showCadProgressError(`Błąd otwarcia widoku Auto-BIM: ${err.message || err}`);
            }
        } else if (msg.type === 'GLTF_MODEL_LOADED') {
            const binary = Uint8Array.from(atob(msg.base64Data), c => c.charCodeAt(0));
            gltfLoader.parse(binary.buffer, '', gltf => {
                const model = gltf.scene;
                // Normalize Pivot to Bottom-Back-Center (X = Center, Y = MinY, Z = MinZ)
                const box = new THREE.Box3().setFromObject(model);
                const size = new THREE.Vector3();
                const center = new THREE.Vector3();
                box.getSize(size);
                box.getCenter(center);

                model.position.set(-center.x, -box.min.y, -box.min.z);
                model.traverse(node => {
                    if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
                });

                const normalizedGroup = new THREE.Group();
                normalizedGroup.add(model);

                const customId = `custom_glb_${Date.now()}`;
                normalizedGroup.traverse(node => [node.geometry, node.material].flat().forEach(resource => { if (resource) resource.userData.shared = true; }));
                customGltfCache.set(customId, normalizedGroup);
                CATALOG_ITEMS[customId] = {
                    name: msg.fileName,
                    size: { x: Math.max(0.2, size.x), y: Math.max(0.2, size.y), z: Math.max(0.2, size.z) },
                    mountY: 0.0,
                    snapWall: true,
                    hazard: false,
                    hasDoor: false
                };
                activeCatalogId = customId;
                selectTool('PLACE_FURNITURE');
                setTelemetry(`Zaimportowano i znormalizowano model 3D: ${msg.fileName} (${(size.x * 100).toFixed(0)}×${(size.y * 100).toFixed(0)}×${(size.z * 100).toFixed(0)} cm). Kliknij LPM na ścianie/podłodze!`);
            });
        }
    });
}

// ============================================================================
// 11. AUTODESK REVIT / AUTOCAD RIBBON & QAT INTERFACE CONTROLLER
// ============================================================================
function initRibbonUI() {
    document.querySelectorAll('.ribbon-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.dataset.tab;
            switchRibbonTab(tabId);
        });
    });

    document.getElementById('btn-toggle-ribbon-min')?.addEventListener('click', () => {
        const ribbonContainer = document.getElementById('cad-ribbon-container');
        if (!ribbonContainer) return;
        ribbonContainer.classList.toggle('minimized');
        closeRibbonGroups();
        fitRibbon();
    });

    document.getElementById('btn-toggle-cam-qat')?.addEventListener('click', () => {
        document.getElementById('btn-toggle-cam')?.click();
    });

    document.getElementById('btn-save-ribbon')?.addEventListener('click', () => {
        document.getElementById('btn-save')?.click();
    });

    document.getElementById('btn-save-as-ribbon').addEventListener('click', () => document.getElementById('btn-save-as').click());

    document.getElementById('btn-load-ribbon')?.addEventListener('click', () => {
        document.getElementById('btn-load')?.click();
    });
}

// ---- Dopasowanie wstążki do szerokości okna ----
// Gdy zakładka się nie mieści, przyciski robią się węższe (.tight), a potem kolejne grupy zwijają się do jednego przycisku
// z rozwijaną zawartością: najpierw te z najmniejszym data-collapse, na końcu grupy bez niego, od prawej. Elementy zostają te same.
function initRibbonGroups() {
    const body = document.getElementById('cad-ribbon-body');
    for (const panel of body.querySelectorAll('.ribbon-panel')) {
        const footer = panel.querySelector('.ribbon-panel-footer').textContent.trim(), name = panel.dataset.name || footer[0] + footer.slice(1).toLowerCase();
        const icon = panel.dataset.icon || panel.querySelector('use')?.getAttribute('href').slice(1) || 'i-box';
        const button = Object.assign(document.createElement('button'), { type: 'button', className: 'ribbon-tool-btn lg ribbon-group-btn', title: `Pokaż narzędzia: ${name}` });
        button.setAttribute('aria-haspopup', 'true');
        button.setAttribute('aria-expanded', 'false');
        button.innerHTML = '<svg class="ico" aria-hidden="true"><use/></svg><span class="ribbon-label"></span>';
        button.querySelector('use').setAttribute('href', `#${icon}`);
        button.querySelector('.ribbon-label').textContent = `${name} ▾`;
        button.addEventListener('click', () => {
            const wasOpen = panel.classList.contains('open');
            closeRibbonGroups();
            closeAllDropdownMenus();
            if (wasOpen) return;
            const content = panel.querySelector('.ribbon-panel-content'), { left, bottom } = button.getBoundingClientRect();
            content.style.left = '0'; // pełna szerokość do pomiaru
            panel.classList.add('open');
            button.setAttribute('aria-expanded', 'true');
            content.style.left = `${Math.max(6, Math.min(left, window.innerWidth - content.offsetWidth - 6))}px`;
            content.style.top = `${bottom + 4}px`;
        });
        panel.prepend(button);
        // Wybór narzędzia zamyka grupę; ustawienia (pola, lista z przyciskami, przełączniki warstw) zostawiają ją otwartą
        panel.querySelector('.ribbon-panel-content').addEventListener('click', e => {
            const tool = e.target.closest('button');
            if (tool && !tool.closest('.ribbon-inputs-column') && !tool.matches('[aria-pressed], .mep-menu-btn')) closeRibbonGroups();
        });
    }
    document.addEventListener('pointerdown', e => { if (!e.target.closest?.('.ribbon-panel.open, .mep-menu')) closeRibbonGroups(); }, true);
    document.addEventListener('click', e => { if (e.target.closest?.('.mep-menu-item')) closeRibbonGroups(); }, true);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') closeRibbonGroups(); });
    window.addEventListener('resize', closeRibbonGroups);
    new ResizeObserver(() => requestAnimationFrame(fitRibbon)).observe(body);
    // Podpisy i listy zmieniają się w trakcie pracy (piętra, warianty, godzina), a z nimi szerokość grup
    let waiting = false;
    new MutationObserver(changes => {
        if (waiting || changes.every(c => (c.target.nodeType === 1 ? c.target : c.target.parentElement)?.closest('.ribbon-panel.open, .ribbon-tab-panel:not(.active)'))) return;
        waiting = true;
        requestAnimationFrame(() => { waiting = false; fitRibbon(); });
    }).observe(body, { childList: true, characterData: true, subtree: true });
    fitRibbon();
}

function closeRibbonGroups() {
    for (const panel of document.querySelectorAll('.ribbon-panel.open')) {
        panel.classList.remove('open');
        panel.querySelector('.ribbon-group-btn').setAttribute('aria-expanded', 'false');
    }
}

function fitRibbon() {
    const body = document.getElementById('cad-ribbon-body'), tab = body.querySelector('.ribbon-tab-panel.active');
    if (!tab || body.closest('.minimized')) return;
    const panels = [...tab.querySelectorAll('.ribbon-panel')], order = p => Number(p.dataset.collapse) || Infinity;
    const queue = panels.map((panel, i) => ({ panel, i })).sort((a, b) => (order(a.panel) === order(b.panel) ? b.i - a.i : order(a.panel) - order(b.panel)));
    const isTooWide = () => body.scrollWidth > body.clientWidth;
    body.classList.remove('tight');
    panels.forEach(p => p.classList.remove('collapsed'));
    if (isTooWide()) body.classList.add('tight');
    for (const { panel } of queue) {
        if (!isTooWide()) break;
        panel.classList.add('collapsed');
    }
    panels.filter(p => !p.classList.contains('collapsed')).forEach(p => p.classList.remove('open'));
}

function switchRibbonTab(tabId) {
    closeRibbonGroups();
    document.querySelectorAll('.ribbon-tab-btn').forEach(btn => {
        const isActive = btn.dataset.tab === tabId;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    document.querySelectorAll('.ribbon-tab-panel').forEach(panel => {
        panel.classList.toggle('active', panel.id === tabId);
    });
    const ribbonContainer = document.getElementById('cad-ribbon-container');
    if (ribbonContainer?.classList.contains('minimized')) {
        ribbonContainer.classList.remove('minimized');
    }
    fitRibbon();
}

// ============================================================================
// 12. ADVANCED CAD ENHANCEMENTS: CONTEXT MENU, MODALS & PROJECT WIZARD
// ============================================================================
function initContextMenuAndModals() {
    // 1. Right-Click Context Menu Actions & Toolbar Actions
    document.getElementById('ctx-action-move')?.addEventListener('click', () => {
        hideContextMenu();
        startMovingSelectedItem();
    });

    document.getElementById('btn-kitchen-front')?.addEventListener('click', changeKitchenFronts);
    document.getElementById('btn-furn-configure').addEventListener('click', configureWardrobe);
    document.getElementById('btn-mirror-x')?.addEventListener('click', () => mirrorSelection('X'));
    document.getElementById('btn-mirror-z')?.addEventListener('click', () => mirrorSelection('Z'));
    document.getElementById('btn-mirror-axis').addEventListener('click', startMirrorAxis);
    document.getElementById('btn-rotate-angle')?.addEventListener('click', rotateSelectionByAngle);
    document.getElementById('btn-array')?.addEventListener('click', arraySelection);
    document.getElementById('btn-align')?.addEventListener('click', alignSelection);
    document.getElementById('inp-note-text')?.addEventListener('change', changeSelectedNote);
    document.getElementById('inp-note-size')?.addEventListener('change', changeSelectedNote);
    document.getElementById('inp-note-arrow').addEventListener('change', toggleNoteArrow);
    document.getElementById('btn-move-selected')?.addEventListener('click', () => {
        startMovingSelectedItem();
    });

    document.getElementById('ctx-action-delete')?.addEventListener('click', () => {
        hideContextMenu();
        requestDeleteSelectedItemWithConfirm();
    });

    document.getElementById('ctx-action-void-rail')?.addEventListener('click', () => {
        hideContextMenu();
        if (selectedItem?.type !== 'SLAB_OPENING') return;
        const id = selectedItem.id;
        executeWithUndo('Balustrada wokół otworu', () => { const h = getActiveFloor().slabOpenings?.find(x => x.id === id); if (h) h.rail = h.rail === false; });
    });
    document.getElementById('ctx-action-rotate')?.addEventListener('click', () => {
        if (selectedItem?.type === 'FURNITURE') {
            executeWithUndo('Obrót mebla o 45°', () => {
                const furn = getActiveFloor().furnitures?.find(x => x.id === selectedItem.id);
                if (furn) {
                    furn.rotY = ((furn.rotY || 0) + Math.PI / 4) % (Math.PI * 2);
                }
            });
            rebuildEntireScene();
            updateActiveToolSummary();
            const furn = getActiveFloor().furnitures?.find(x => x.id === selectedItem.id);
            const rotEl = document.getElementById('inp-furn-rot');
            if (rotEl && furn) rotEl.value = String(Math.round(((furn.rotY || 0) * 180 / Math.PI) % 360));
        }
        hideContextMenu();
    });

    document.getElementById('ctx-action-props')?.addEventListener('click', () => {
        hideContextMenu();
        if (selectedItem?.type === 'WALL') {
            switchRibbonTab('tab-architecture');
            const inpL = document.getElementById('inp-wall-length');
            if (inpL) {
                setTimeout(() => { inpL.focus(); inpL.select(); }, 60);
            }
        } else if (selectedItem?.type === 'OPENING') {
            switchRibbonTab('tab-architecture');
        } else if (selectedItem?.type === 'FURNITURE') {
            switchRibbonTab('tab-interior');
        }
        setTelemetry(`Właściwości obiektu aktywne w pasku opcji pod wstęgą (wpisz długość ściany lub przeciągnij uchwyty).`);
    });

    document.getElementById('ctx-action-deselect')?.addEventListener('click', () => {
        selectedItem = null;
        hideContextMenu();
        rebuildEntireScene();
        updateActiveToolSummary();
    });

    // Dismiss context menu on click outside
    window.addEventListener('click', e => {
        if (!e.target.closest('#cad-context-menu')) {
            hideContextMenu();
        }
    });

    // 2. Delete Confirmation Modal Dialog
    const confirmDialog = document.getElementById('cad-confirm-dialog');
    document.getElementById('confirm-dialog-ok')?.addEventListener('click', () => {
        deleteSelectedItem();
        confirmDialog?.classList.remove('show');
    });

    document.getElementById('confirm-dialog-cancel')?.addEventListener('click', () => {
        confirmDialog?.classList.remove('show');
    });

    document.getElementById('confirm-dialog-close-btn')?.addEventListener('click', () => {
        confirmDialog?.classList.remove('show');
    });

    // 3. New Project Wizard Dialog
    const newProjDialog = document.getElementById('cad-new-project-dialog');
    let selectedNewProjTemplate = 'blank';

    const openNewProjectModal = () => {
        hideContextMenu();
        newProjDialog?.classList.add('show');
    };

    document.getElementById('btn-new-project')?.addEventListener('click', openNewProjectModal);
    document.getElementById('btn-new-ribbon')?.addEventListener('click', openNewProjectModal);

    document.getElementById('btn-close-new-project-modal')?.addEventListener('click', () => {
        newProjDialog?.classList.remove('show');
    });
    document.getElementById('btn-cancel-new-project')?.addEventListener('click', () => {
        newProjDialog?.classList.remove('show');
    });

    document.querySelectorAll('#cad-new-project-dialog .template-card').forEach(card => {
        card.addEventListener('click', () => {
            document.querySelectorAll('#cad-new-project-dialog .template-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            selectedNewProjTemplate = card.dataset.template || 'blank';
        });
    });

    document.getElementById('btn-submit-new-project')?.addEventListener('click', async () => {
        if (!await confirmLosingChanges('Utworzenie nowego projektu')) return;
        const name = document.getElementById('inp-new-proj-name')?.value.trim() || 'Nowy_Projekt_1';
        const wallH = Math.max(2.0, Math.min(4.5, parseFloat(document.getElementById('inp-new-proj-height')?.value) || 2.75));
        const numFloors = parseInt(document.getElementById('sel-new-proj-floors')?.value, 10) || 1;

        createNewProject(selectedNewProjTemplate, name, wallH, numFloors);
        newProjDialog?.classList.remove('show');
    });

    // 4. Custom Furniture Creator Dialog
    const customFurnDialog = document.getElementById('cad-custom-furniture-dialog');
    
    const catalogDialog = document.getElementById('cad-furniture-catalog-dialog');
    document.getElementById('btn-furniture-catalog').addEventListener('click', () => {
        hideContextMenu();
        renderFurnitureCatalog(item => {
            activeCatalogId = item;
            document.querySelectorAll('.catalog-btn').forEach(b => b.classList.remove('active'));
            catalogDialog.classList.remove('show');
            selectTool('PLACE_FURNITURE');
        });
        catalogDialog.classList.add('show');
    });
    [['btn-garden-catalog', 'GARDEN'], ['btn-plants-catalog', 'PLANTS']].forEach(([id, kind]) => document.getElementById(id).addEventListener('click', () => {
        hideContextMenu();
        renderFurnitureCatalog(item => {
            catalogDialog.classList.remove('show');
            if (PLANTS[item]?.group === 'HEDGE') { hedgeAsset = item; startPavingTool('HEDGE'); return; } // żywopłot rysuje się łamaną
            activeCatalogId = item;
            const terrainIdx = Math.max(0, currentPlinth().index); // ogród należy do kondygnacji stojącej na terenie
            if (projectData.activeFloorIndex !== terrainIdx) switchFloor(terrainIdx);
            selectTool('PLACE_FURNITURE');
        }, kind);
        catalogDialog.classList.add('show');
    }));
    document.getElementById('inp-garden-age').addEventListener('input', e => {
        projectData.gardenAge = +e.target.value;
        rebuildEntireScene();
        invalidateShadows();
    });
    document.getElementById('btn-close-furniture-catalog').addEventListener('click', () => catalogDialog.classList.remove('show'));
    catalogDialog.addEventListener('click', e => { if (e.target === catalogDialog) catalogDialog.classList.remove('show'); });

    document.getElementById('btn-create-custom-furniture')?.addEventListener('click', () => {
        hideContextMenu();
        customFurnDialog?.classList.add('show');
    });

    document.getElementById('btn-close-custom-furn-modal')?.addEventListener('click', () => {
        customFurnDialog?.classList.remove('show');
    });
    document.getElementById('btn-cancel-custom-furn')?.addEventListener('click', () => {
        customFurnDialog?.classList.remove('show');
    });

    document.getElementById('btn-submit-custom-furn')?.addEventListener('click', () => {
        const name = document.getElementById('inp-custom-furn-name')?.value.trim() || 'Szafka_Custom';
        const type = document.getElementById('sel-custom-furn-type')?.value || 'base';
        const w = Math.max(0.20, Math.min(6.00, parseFloat(document.getElementById('inp-custom-furn-w')?.value) || 1.20));
        const d = Math.max(0.20, Math.min(3.00, parseFloat(document.getElementById('inp-custom-furn-d')?.value) || 0.60));
        const h = Math.max(0.20, Math.min(3.20, parseFloat(document.getElementById('inp-custom-furn-h')?.value) || 0.85));
        const mat = document.getElementById('sel-custom-furn-mat')?.value || 'wood';

        const customId = `custom_furn_${Date.now()}`;
        let mountY = 0.0;
        let snapWall = true;
        if (type === 'wall') mountY = 1.45;
        if (type === 'free') snapWall = false;

        CATALOG_ITEMS[customId] = {
            name: name,
            size: { x: w, y: h, z: d },
            mountY: mountY,
            customMat: mat,
            snapWall: snapWall,
            hazard: false,
            hasDoor: false
        };

        activeCatalogId = customId;
        document.querySelectorAll('.catalog-btn').forEach(b => b.classList.remove('active'));
        selectTool('PLACE_FURNITURE');
        customFurnDialog?.classList.remove('show');
        setTelemetry(`Zaprojektowano mebel autorski: "${name}" (${(w * 100).toFixed(0)}×${(d * 100).toFixed(0)}×${(h * 100).toFixed(0)} cm). Kliknij na rzucie lub ścianie, aby go wstawić!`);
    });
}

/** Miniatury modeli z katalogu: { assetId: adres obrazka }. Rysowane raz, przy pierwszym otwarciu katalogu. */
function renderFurnitureThumbnails(items) {
    const thumbs = {};
    const small = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    small.setSize(220, 150);
    const stage = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 220 / 150, 0.05, 50);
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(2, 4, 3);
    stage.add(new THREE.HemisphereLight(0xffffff, 0x8090a0, 2.2), sun);
    for (const [id, entry] of Object.entries(items)) {
        const model = createCatalogModel(id, entry.size), { x, y, z } = entry.size;
        stage.add(model);
        const target = new THREE.Vector3(0, y / 2, z / 2), away = Math.hypot(x, y, z) * 1.8;
        camera.position.set(target.x + away * 0.5, target.y + away * 0.42, target.z + away * 0.75);
        camera.lookAt(target);
        small.render(stage, camera);
        thumbs[id] = small.domElement.toDataURL('image/png');
        stage.remove(model);
    }
    small.dispose();
    small.forceContextLoss();
    return thumbs;
}

const CATALOGS = {
    FURNITURE: { title: 'Katalog mebli', items: FURNITURE, groups: FURNITURE_GROUPS },
    GARDEN: { title: 'Wyposażenie ogrodu', items: GARDEN, groups: GARDEN_GROUPS },
    PLANTS: { title: 'Rośliny', items: plantCatalog(10), groups: PLANT_GROUPS, caption: e => `${meters(e.planted.height)} przy sadzeniu, dorosłe ${meters(e.mature.height)}` }
};
let shownCatalog = null, catalogPick = null;
const catalogThumbs = {};
function renderFurnitureCatalog(onPick, kind = 'FURNITURE') {
    catalogPick = onPick;
    const { title, items, groups, caption } = CATALOGS[kind];
    document.getElementById('lbl-furniture-catalog').textContent = title;
    if (shownCatalog === kind) return;
    shownCatalog = kind;
    const body = document.getElementById('box-furniture-catalog'), thumbs = catalogThumbs[kind] ||= renderFurnitureThumbnails(items);
    body.replaceChildren();
    for (const [group, heading_] of Object.entries(groups)) {
        const heading = document.createElement('h3'), grid = document.createElement('div');
        heading.textContent = heading_;
        grid.className = 'furniture-grid';
        for (const [id, entry] of Object.entries(items).filter(([, e]) => e.group === group)) {
            const card = document.createElement('button'), img = document.createElement('img'), name = document.createElement('span'), size = document.createElement('small');
            card.className = 'furniture-card';
            card.dataset.furniture = id;
            Object.assign(img, { src: thumbs[id], alt: '' });
            name.textContent = entry.name;
            size.textContent = caption ? caption(entry) : `${[entry.size.x, entry.size.z, entry.size.y].map(v => Math.round(v * 100)).join(' × ')} cm`;
            card.append(img, name, size);
            card.addEventListener('click', () => catalogPick(id));
            grid.appendChild(card);
        }
        body.append(heading, grid);
    }
}

function createNewProject(template, projectName, wallHeight, numFloors) {
    resetHistory();
    projectPath = null;
    selectedItem = null;

    let floors = [];
    const floor0 = createFloor({ id: 'floor_0', name: 'Parter', height: wallHeight });
    const upperElevation = wallHeight + STOREY_GAP;
    const createUpperFloor = (walls = []) => createFloor({ id: 'floor_1', name: 'Piętro 1', elevationY: upperElevation, height: wallHeight, walls });

    if (template === 'starter') {
        const starter = createStarterProject();
        floors = numFloors === 1 ? [starter.floors[0]] : starter.floors;
        floors.forEach((fl, idx) => {
            fl.defaultHeight = wallHeight;
            fl.elevationY = idx * upperElevation;
            fl.walls.forEach(w => { w.height = wallHeight; });
        });
    } else if (template === 'perimeter') {
        floor0.walls = [
            { id: 'w_p1', start: { x: -4.0, z: -5.0 }, end: { x: 4.0, z: -5.0 }, thickness: 0.24, height: wallHeight, openings: [], mep: [] },
            { id: 'w_p2', start: { x: 4.0, z: -5.0 }, end: { x: 4.0, z: 5.0 }, thickness: 0.24, height: wallHeight, openings: [], mep: [] },
            { id: 'w_p3', start: { x: 4.0, z: 5.0 }, end: { x: -4.0, z: 5.0 }, thickness: 0.24, height: wallHeight, openings: [], mep: [] },
            { id: 'w_p4', start: { x: -4.0, z: 5.0 }, end: { x: -4.0, z: -5.0 }, thickness: 0.24, height: wallHeight, openings: [], mep: [] }
        ];
        floor0.ceilingLights = [
            { id: 'cl_1', category: 'CEILING_LIGHT', worldPos: { x: 0, y: wallHeight - 0.05, z: 0 }, normal: { x: 0, y: -1, z: 0 } }
        ];
        floors = [floor0];
        if (numFloors >= 2) {
            floors.push(createUpperFloor(floor0.walls.map(w => ({ ...structuredClone(w), id: `${w.id}_f1` }))));
        }
    } else { // blank
        floors = [floor0];
        if (numFloors >= 2) {
            floors.push(createUpperFloor());
        }
    }

    projectData = {
        schemaVersion: '5.0.0',
        name: projectName,
        timeOfDayHours: 14.5,
        activeFloorIndex: 0,
        showRoofMesh: false,
        floors: floors
    };
    markClean();

    resetCameraCenterFit();
    rebuildEntireScene();
    selectTool('SELECT');
    syncAllFloorsButtonUI();
    setTelemetry(`Utworzono nowy projekt BIM: "${projectName}" (${floors.length} kondygnacje, wys. ${wallHeight.toFixed(2)} m).`);
}

// ============================================================================
// 13. AUTO-BIM: UNIVERSAL CAD VECTOR PDF IMPORTER (WALLS & OPENINGS)
// ============================================================================
let currentPdfCadData = null;
let currentPdfSvgDataUrl = null;
let currentPdfFileName = null;
let currentGeneratedBimWalls = [];
let currentGeneratedBimColumns = [];
let currentBimScaleFactor = null;
let currentBimBaseScale100 = 1 / 236.2205;
// Piętro docelowe importu: target to indeks piętra albo 'new', dx/dz to przesunięcie rzutu w metrach
let bimTarget = { target: 0, reference: null, dx: 0, dz: 0, manual: false };
let bimStairs = { stairs: [], partial: false };
let bimPlot = null;            // działka odczytana z rzutu
let bimPreviewState = {
    zoom: 1.0,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    initialPanX: 0,
    initialPanY: 0,
    fitMode: 'building'
};

function selectBimTargetFloor(target) {
    const { floors } = projectData;
    const isNew = target === 'new';
    const withWalls = list => list.find(f => f.walls.length > 0) || null;
    const below = floors.slice(0, isNew ? floors.length : target).reverse();
    const above = isNew ? [] : floors.slice(target + 1);
    bimTarget = { target, reference: withWalls(below) || withWalls(above), dx: 0, dz: 0, manual: false };
    document.getElementById('inp-bim-floor-elevation').value = (isNew ? nextFloorElevation(floors) : floors[target].elevationY).toFixed(2);
}

function populateBimTargetFloor() {
    const { floors } = projectData;
    const sel = document.getElementById('sel-bim-target-floor');
    sel.replaceChildren(
        ...floors.map((f, i) => new Option(f.walls.length ? `${f.name} (zastąp ściany: ${f.walls.length})` : `${f.name} (puste)`, String(i))),
        new Option('Nowe piętro', 'new')
    );
    const target = guessFloorFromFileName(currentPdfFileName || '', floors, projectData.activeFloorIndex);
    sel.value = String(target);
    selectBimTargetFloor(target);
}

/** Dopasowuje rzut do sąsiedniego piętra, dopóki użytkownik nie wpisze własnego przesunięcia. */
/** Schody z rzutu: kompletne rysuje się na piętrze, na które prowadzą, więc należą do piętra niżej. */
function updateBimStairs(params) {
    bimStairs = { stairs: [], partial: false };
    try {
        bimStairs = recognizeStairs(params);
    } catch (err) {
        logToHost('ERROR', 'JS', `Błąd w recognizeStairs: ${err && err.stack ? err.stack : err}`);
    }
    const row = document.getElementById('row-bim-stairs');
    const { stairs, partial } = bimStairs;
    row.style.display = stairs.length || partial ? '' : 'none';
    document.getElementById('chk-bim-stairs').disabled = !stairs.length;
    document.getElementById('lbl-bim-stairs').textContent = stairs.length
        ? `Wstaw schody z rzutu: ${stairs.map(s => `${s.shape === 'STRAIGHT' ? 'proste' : s.winders ? 'dwubiegowe zabiegowe' : 'dwubiegowe ze spocznikiem'}, ${s.risers} podniesień${s.uncertain ? ' (sprawdź kierunek)' : ''}`).join('; ')}`
        : 'Schody są tu przecięte. Wczytają się z rzutu wyższego piętra.';
}

/** Granice i linia zabudowy z rzutu. */
function updateBimPlot(params, walls) {
    bimPlot = null;
    try {
        bimPlot = recognizePlot({ ...params, walls });
    } catch (err) {
        logToHost('ERROR', 'JS', `Błąd w recognizePlot: ${err && err.stack ? err.stack : err}`);
    }
    document.getElementById('row-bim-plot').style.display = bimPlot ? '' : 'none';
    if (!bimPlot) return;
    const area = polygonArea(bimPlot.plot.map(([x, z]) => ({ x, z })));
    document.getElementById('lbl-bim-plot').textContent = `Wczytaj granice działki (${formatArea(area)}, boków: ${bimPlot.plot.length})${bimPlot.limit ? ' i linię zabudowy' : ''}${currentPlot() ? '. Zastąpią obecne' : ''}`;
}

/** Zapisuje działkę z rzutu zamiast obecnej. Wpisane procenty zostają, a boki przy drodze też, gdy jest ich tyle samo. */
function importPlot(dx, dz) {
    const old = currentPlot(), mm = v => Math.round(v * 1000) / 1000, toPoints = list => list.map(([x, z]) => ({ x: mm(x + dx), z: mm(z + dz) }));
    const isSame = old?.points.length === bimPlot.plot.length;
    const plot = { id: nextId('pav'), kind: 'PLOT', fromPlan: true, points: toPoints(bimPlot.plot).map((p, i) => (isSame ? old.points[i].road : bimPlot.road.includes(i)) ? { ...p, road: true } : p), ...(old?.limits && { limits: old.limits }) };
    const limit = bimPlot.limit && { id: nextId('pav'), kind: 'LIMIT', fromPlan: true, points: toPoints(bimPlot.limit) };
    projectData.outdoor = { ...projectData.outdoor, areas: [...pavingAreas().filter(a => a.kind !== 'PLOT' && !(a.kind === 'LIMIT' && limit)), plot, ...(limit ? [limit] : [])] };
}

function updateBimRoofWindows({ roofWindows, walls }) {
    const knees = walls.flatMap(w => w.openings).filter(op => op.knee && op.type === 'WINDOW').length;
    const sizes = [...new Set(roofWindows.map(w => `${Math.round(w.width * 100)}x${Math.round(w.height * 100)}`))].join(', ');
    document.getElementById('row-bim-roof-windows').style.display = roofWindows.length || knees ? '' : 'none';
    document.getElementById('lbl-bim-roof-windows').textContent = [
        roofWindows.length && `Wstaw okna dachowe z rzutu: ${roofWindows.length} (${sizes})`,
        knees && `${roofWindows.length ? 'połącz' : 'Połącz'} z dachem okna kolankowe: ${knees}`
    ].filter(Boolean).join('; ') + '. Pojawią się, gdy nad nimi będzie dach.';
}

function updateBimAlignment() {
    const row = document.getElementById('row-bim-offset');
    const info = document.getElementById('lbl-bim-align');
    const { reference } = bimTarget;
    row.style.display = info.style.display = reference ? '' : 'none';
    if (!reference) return;

    if (bimTarget.manual) {
        info.textContent = `Przesunięcie ręczne względem piętra „${reference.name}” (niebieska linia przerywana).`;
        info.classList.remove('warning');
        return;
    }
    const walls = currentGeneratedBimWalls.map(w => ({ start: { x: w.x1, z: w.z1 }, end: { x: w.x2, z: w.z2 }, thickness: w.thickness }));
    const { dx, dz, confident } = alignToFloor(walls, reference.walls);
    Object.assign(bimTarget, { dx, dz });
    document.getElementById('inp-bim-offset-x').value = dx.toFixed(2);
    document.getElementById('inp-bim-offset-z').value = dz.toFixed(2);
    info.textContent = confident
        ? `Ściany dopasowane do piętra „${reference.name}” (niebieska linia przerywana).`
        : `Nie udało się dopasować ścian do piętra „${reference.name}”. Sprawdź niebieską linię na podglądzie i w razie potrzeby wpisz przesunięcie.`;
    info.classList.toggle('warning', !confident);
}

function recomputeBuildingBoundsFromWallLayer() {
    if (!currentPdfCadData) return;
    const selWallTag = document.getElementById('sel-bim-wall-layer')?.value;
    const layers = currentPdfCadData.layers || currentPdfCadData.Layers || [];
    const wallLayer = layers.find(l => (l.tag || l.Tag) === selWallTag);
    if (!wallLayer) return;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    (wallLayer.segments || wallLayer.Segments || []).forEach(s => {
        const x1 = s.x1 !== undefined ? s.x1 : s.X1;
        const y1 = s.y1 !== undefined ? s.y1 : s.Y1;
        const x2 = s.x2 !== undefined ? s.x2 : s.X2;
        const y2 = s.y2 !== undefined ? s.y2 : s.Y2;
        minX = Math.min(minX, x1, x2);
        maxX = Math.max(maxX, x1, x2);
        minY = Math.min(minY, y1, y2);
        maxY = Math.max(maxY, y1, y2);
    });

    if (minX < maxX && minY < maxY) {
        currentPdfCadData.buildingMinX = minX;
        currentPdfCadData.buildingMaxX = maxX;
        currentPdfCadData.buildingMinY = minY;
        currentPdfCadData.buildingMaxY = maxY;
        currentPdfCadData.buildingCenterX = (minX + maxX) * 0.5;
        currentPdfCadData.buildingCenterY = (minY + maxY) * 0.5;
    }
}

function refreshBimDimensionsPreview(updateInput = true) {
    if (!currentPdfCadData) return;
    const bldgMinX = currentPdfCadData.buildingMinX ?? currentPdfCadData.BuildingMinX ?? (currentPdfCadData.boundsMinX || 0);
    const bldgMaxX = currentPdfCadData.buildingMaxX ?? currentPdfCadData.BuildingMaxX ?? (currentPdfCadData.boundsMaxX || 1000);
    const bldgMinY = currentPdfCadData.buildingMinY ?? currentPdfCadData.BuildingMinY ?? (currentPdfCadData.boundsMinY || 0);
    const bldgMaxY = currentPdfCadData.buildingMaxY ?? currentPdfCadData.BuildingMaxY ?? (currentPdfCadData.boundsMaxY || 1000);

    const bSpanX = Math.max(1, bldgMaxX - bldgMinX);
    const bSpanY = Math.max(1, bldgMaxY - bldgMinY);
    const sf = currentBimScaleFactor || (1 / 236.2205);

    const widthM = bSpanX * sf;
    const depthM = bSpanY * sf;

    const lblDims = document.getElementById('lbl-bim-dimensions-preview');
    if (lblDims) {
        lblDims.textContent = `${widthM.toFixed(2)} m × ${depthM.toFixed(2)} m`;
    }
    if (updateInput) {
        const inpWidth = document.getElementById('inp-bim-calibrate-width');
        if (inpWidth) inpWidth.value = widthM.toFixed(2);
    }
}

function getBimCanvasTransform() {
    if (!currentPdfCadData) return null;
    const canvas = document.getElementById('canvas-bim-preview');
    if (!canvas) return null;
    const cw = canvas.width;
    const ch = canvas.height;
    if (cw <= 0 || ch <= 0) return null;

    const bxMin = currentPdfCadData.boundsMinX ?? currentPdfCadData.BoundsMinX ?? 0;
    const bxMax = currentPdfCadData.boundsMaxX ?? currentPdfCadData.BoundsMaxX ?? 1000;
    const byMin = currentPdfCadData.boundsMinY ?? currentPdfCadData.BoundsMinY ?? 0;
    const byMax = currentPdfCadData.boundsMaxY ?? currentPdfCadData.BoundsMaxY ?? 1000;

    const bldgMinX = currentPdfCadData.buildingMinX ?? currentPdfCadData.BuildingMinX ?? bxMin;
    const bldgMaxX = currentPdfCadData.buildingMaxX ?? currentPdfCadData.BuildingMaxX ?? bxMax;
    const bldgMinY = currentPdfCadData.buildingMinY ?? currentPdfCadData.BuildingMinY ?? byMin;
    const bldgMaxY = currentPdfCadData.buildingMaxY ?? currentPdfCadData.BuildingMaxY ?? byMax;

    let spanX, spanY, cx0, cy0;
    if (bimPreviewState.fitMode === 'all') {
        spanX = Math.max(10, bxMax - bxMin);
        spanY = Math.max(10, byMax - byMin);
        cx0 = (bxMin + bxMax) * 0.5;
        cy0 = (byMin + byMax) * 0.5;
    } else {
        spanX = Math.max(10, bldgMaxX - bldgMinX);
        spanY = Math.max(10, bldgMaxY - bldgMinY);
        cx0 = (bldgMinX + bldgMaxX) * 0.5;
        cy0 = (bldgMinY + bldgMaxY) * 0.5;
    }

    const pad = 36;
    const baseScale = Math.min((cw - pad * 2) / spanX, (ch - pad * 2) / spanY);

    return { cw, ch, cx0, cy0, baseScale, bldgMinX, bldgMaxX, bldgMinY, bldgMaxY, bxMin, bxMax, byMin, byMax };
}

function initAutoBimModal() {
    const modal = document.getElementById('cad-auto-bim-dialog');
    if (!modal) return;

    document.getElementById('btn-close-auto-bim-modal')?.addEventListener('click', () => {
        modal.classList.remove('show');
    });

    document.getElementById('btn-cancel-auto-bim')?.addEventListener('click', () => {
        modal.classList.remove('show');
    });

    // Dynamic preview refresh on any setting change
    document.getElementById('sel-bim-wall-layer')?.addEventListener('change', () => {
        recomputeBuildingBoundsFromWallLayer();
        refreshBimDimensionsPreview();
        updateBimPreview();
    });
    document.getElementById('sel-bim-win-layer')?.addEventListener('change', updateBimPreview);
    document.getElementById('sel-bim-door-layer')?.addEventListener('change', updateBimPreview);
    document.getElementById('sel-bim-furniture-layer').addEventListener('change', updateBimPreview);
    document.getElementById('chk-bim-furniture').addEventListener('change', updateBimPreview);
    document.getElementById('inp-bim-wall-height')?.addEventListener('input', updateBimPreview);
    document.getElementById('sel-bim-wall-thickness')?.addEventListener('change', updateBimPreview);

    // Piętro docelowe i przesunięcie względem sąsiedniego piętra
    document.getElementById('sel-bim-target-floor')?.addEventListener('change', e => {
        selectBimTargetFloor(e.target.value === 'new' ? 'new' : parseInt(e.target.value, 10));
        updateBimPreview();
    });
    [['inp-bim-offset-x', 'dx'], ['inp-bim-offset-z', 'dz']].forEach(([id, key]) => {
        document.getElementById(id)?.addEventListener('input', e => {
            const v = parseFloat(e.target.value);
            if (!Number.isFinite(v)) return;
            bimTarget[key] = v;
            bimTarget.manual = true;
            updateBimPreview();
        });
    });

    // Scale selector dropdown
    const selScale = document.getElementById('sel-bim-scale');
    selScale?.addEventListener('change', () => {
        const val = selScale.value;
        if (val !== 'custom') {
            const parts = val.split(':');
            const ratio = parseFloat(parts[1]) || 100;
            currentBimScaleFactor = currentBimBaseScale100 * (ratio / 100);
            refreshBimDimensionsPreview(true);
            updateBimPreview();
        }
    });

    // Known width calibration input
    const inpWidth = document.getElementById('inp-bim-calibrate-width');
    inpWidth?.addEventListener('input', () => {
        const targetW = parseFloat(inpWidth.value);
        if (targetW > 0.5 && targetW < 500 && currentPdfCadData) {
            const bldgMinX = currentPdfCadData.buildingMinX ?? currentPdfCadData.BuildingMinX ?? (currentPdfCadData.boundsMinX || 0);
            const bldgMaxX = currentPdfCadData.buildingMaxX ?? currentPdfCadData.BuildingMaxX ?? (currentPdfCadData.boundsMaxX || 1000);
            const bSpanX = Math.max(1, bldgMaxX - bldgMinX);
            currentBimScaleFactor = targetW / bSpanX;
            if (selScale) selScale.value = 'custom';
            refreshBimDimensionsPreview(false);
            updateBimPreview();
        }
    });

    // Zoom & pan buttons
    document.getElementById('btn-bim-zoom-in')?.addEventListener('click', () => {
        bimPreviewState.zoom = Math.min(50, bimPreviewState.zoom * 1.25);
        updateBimPreview();
    });
    document.getElementById('btn-bim-zoom-out')?.addEventListener('click', () => {
        bimPreviewState.zoom = Math.max(0.08, bimPreviewState.zoom / 1.25);
        updateBimPreview();
    });
    document.getElementById('btn-bim-fit-building')?.addEventListener('click', () => {
        bimPreviewState.fitMode = 'building';
        bimPreviewState.zoom = 1.0;
        bimPreviewState.panX = 0;
        bimPreviewState.panY = 0;
        updateBimPreview();
    });
    document.getElementById('btn-bim-fit-all')?.addEventListener('click', () => {
        bimPreviewState.fitMode = 'all';
        bimPreviewState.zoom = 1.0;
        bimPreviewState.panX = 0;
        bimPreviewState.panY = 0;
        updateBimPreview();
    });

    // Canvas Mouse Interaction (Pan & Wheel Zoom)
    const canvas = document.getElementById('canvas-bim-preview');
    const container = document.getElementById('bim-preview-container');
    if (canvas) {
        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            const t = getBimCanvasTransform();
            if (!t) return;

            // CAD coordinate under mouse cursor before zoom
            const cadX = t.cx0 + (mx - t.cw * 0.5 - bimPreviewState.panX) / (t.baseScale * bimPreviewState.zoom);
            const cadY = t.cy0 - (my - t.ch * 0.5 - bimPreviewState.panY) / (t.baseScale * bimPreviewState.zoom);

            const zoomMult = e.deltaY < 0 ? 1.20 : 0.8333;
            const newZoom = Math.min(50, Math.max(0.08, bimPreviewState.zoom * zoomMult));

            // Adjust pan so (cadX, cadY) stays under cursor
            bimPreviewState.panX = mx - t.cw * 0.5 - (cadX - t.cx0) * t.baseScale * newZoom;
            bimPreviewState.panY = my - t.ch * 0.5 + (cadY - t.cy0) * t.baseScale * newZoom;
            bimPreviewState.zoom = newZoom;

            updateBimPreview();
        }, { passive: false });

        canvas.addEventListener('mousedown', (e) => {
            if (e.button === 0 || e.button === 1) { // Left or Middle click
                bimPreviewState.isDragging = true;
                bimPreviewState.dragStartX = e.clientX;
                bimPreviewState.dragStartY = e.clientY;
                bimPreviewState.initialPanX = bimPreviewState.panX;
                bimPreviewState.initialPanY = bimPreviewState.panY;
                canvas.style.cursor = 'grabbing';
            }
        });

        canvas.addEventListener('mousemove', (e) => {
            const rect = canvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            if (bimPreviewState.isDragging) {
                bimPreviewState.panX = bimPreviewState.initialPanX + (e.clientX - bimPreviewState.dragStartX);
                bimPreviewState.panY = bimPreviewState.initialPanY + (e.clientY - bimPreviewState.dragStartY);
                updateBimPreview();
            }

            const t = getBimCanvasTransform();
            if (t) {
                const cadX = t.cx0 + (mx - t.cw * 0.5 - bimPreviewState.panX) / (t.baseScale * bimPreviewState.zoom);
                const cadY = t.cy0 - (my - t.ch * 0.5 - bimPreviewState.panY) / (t.baseScale * bimPreviewState.zoom);
                const sf = currentBimScaleFactor || (1 / 236.2205);
                const relX = (cadX - t.bldgMinX) * sf;
                const relY = (cadY - t.bldgMinY) * sf;
                const lblCursor = document.getElementById('lbl-bim-cursor-pos');
                if (lblCursor) {
                    lblCursor.textContent = `X: ${relX.toFixed(2)} m, Y: ${relY.toFixed(2)} m`;
                }
            }
        });

        window.addEventListener('mouseup', () => {
            if (bimPreviewState.isDragging) {
                bimPreviewState.isDragging = false;
                if (canvas) canvas.style.cursor = 'grab';
            }
        });
    }

    if (container && !window._bimResizeObserver) {
        window._bimResizeObserver = new ResizeObserver(() => {
            if (modal.classList.contains('show') && canvas) {
                canvas.width = container.clientWidth;
                canvas.height = container.clientHeight;
                updateBimPreview();
            }
        });
        window._bimResizeObserver.observe(container);
    }

    // Confirmation: Generate 3D BIM Model
    document.getElementById('btn-submit-auto-bim')?.addEventListener('click', () => {
        if (!currentPdfCadData || currentGeneratedBimWalls.length === 0) {
            setTelemetry('Brak wykrytych ścian do wygenerowania!', true);
            return;
        }

        const wallHeight = Math.max(1.8, Math.min(6.0, parseFloat(document.getElementById('inp-bim-wall-height')?.value) || 2.75));
        const { target, dx, dz } = bimTarget;
        const elevationInput = parseFloat(document.getElementById('inp-bim-floor-elevation')?.value);
        const sFactor = currentBimScaleFactor || currentPdfCadData.scaleFactor || currentPdfCadData.ScaleFactor || (1 / 236.2205);

        // Podkład SVG w tym samym położeniu co ściany
        const attachBlueprint = fl => {
            if (!currentPdfSvgDataUrl) return;
            const bxMin = currentPdfCadData.boundsMinX ?? currentPdfCadData.BoundsMinX ?? 0;
            const bxMax = currentPdfCadData.boundsMaxX ?? currentPdfCadData.BoundsMaxX ?? 1000;
            const byMin = currentPdfCadData.boundsMinY ?? currentPdfCadData.BoundsMinY ?? 0;
            const byMax = currentPdfCadData.boundsMaxY ?? currentPdfCadData.BoundsMaxY ?? 1000;

            const w = Math.max(100, bxMax - bxMin);
            const h = Math.max(100, byMax - byMin);
            const pad = Math.max(w, h) * 0.05;
            const vw = w + pad * 2;
            const vh = h + pad * 2;

            const cxSheet = (bxMin + bxMax) * 0.5;
            const cySheet = (byMin + byMax) * 0.5;
            const cxBldg = currentPdfCadData.buildingCenterX ?? currentPdfCadData.BuildingCenterX ?? cxSheet;
            const cyBldg = currentPdfCadData.buildingCenterY ?? currentPdfCadData.BuildingCenterY ?? cySheet;

            fl.blueprint.dataUrl = currentPdfSvgDataUrl;
            fl.blueprint.widthPx = vw;
            fl.blueprint.heightPx = vh;
            fl.blueprint.metersPerPixel = sFactor;
            fl.blueprint.offsetX = (cxSheet - cxBldg) * sFactor + dx;
            fl.blueprint.offsetZ = -(cySheet - cyBldg) * sFactor + dz;
            fl.blueprint.visible = true;
        };

        // Ściany i otwory na wybranym piętrze, z możliwością cofnięcia
        let placedWindows = 0, loosePoints = [], lostFinishes = 0;
        selectedItem = null;
        executeWithUndo(`Import Rzutu PDF Auto-BIM (${currentPdfFileName || 'PDF'})`, () => {
            if (target === 'new') {
                const isAttic = /poddasz|attic|dachgeschoss/i.test(currentPdfFileName || '') && !projectData.floors.some(f => f.name === 'Poddasze');
                appendFloor(isAttic ? { name: 'Poddasze' } : {});
            } else {
                projectData.activeFloorIndex = target;
            }
            const fl = getActiveFloor();
            if (Number.isFinite(elevationInput)) fl.elevationY = elevationInput;
            sortFloors(projectData);
            attachBlueprint(fl);
            fl.defaultHeight = wallHeight;
            const useRoofWindows = document.getElementById('chk-bim-roof-windows').checked;
            fl.plannedRoofWindows = useRoofWindows ? currentBimRoofWindows.map(w => ({
                ...w, x0: w.x0 + dx, x1: w.x1 + dx, z0: w.z0 + dz, z1: w.z1 + dz
            })) : [];
            clearStarterContent(fl);
            const oldWalls = fl.walls;
            fl.walls = currentGeneratedBimWalls.map(w => ({
                id: nextId('w'),
                start: { x: Math.round((w.x1 + dx) * 1000) / 1000, z: Math.round((w.z1 + dz) * 1000) / 1000 },
                end: { x: Math.round((w.x2 + dx) * 1000) / 1000, z: Math.round((w.z2 + dz) * 1000) / 1000 },
                thickness: w.thickness || 0.24,
                height: wallHeight,
                openings: (w.openings || []).filter(op => op.type !== 'SKIP').map(op => ({
                    id: nextId('op'),
                    type: op.type || 'WINDOW',
                    dist: Math.round(op.dist * 100) / 100,
                    width: Math.round(op.width * 100) / 100,
                    height: Math.round((op.height || (op.type === 'GARAGE_DOOR' ? 2.15 : op.type === 'DOOR' ? 2.05 : 1.40)) * 100) / 100,
                    sill: op.sill !== undefined ? op.sill : (op.type === 'GARAGE_DOOR' || op.type === 'DOOR' ? 0.0 : 0.85),
                    color: op.color || 'anthracite',
                    flip: false,
                    ...(op.type === 'WINDOW' && op.lowHeight && { lowHeight: op.lowHeight }),
                    ...(op.type === 'WINDOW' && op.knee && useRoofWindows && { knee: op.knee, kneeToFit: true })
                })),
                mep: []
            }));
            const oldColumns = fl.columns || [], paintedAt = p => oldColumns.find(c => c.finish && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 0.5)?.finish;
            fl.columns = (currentGeneratedBimColumns || []).map(col => ({
                id: nextId('col'),
                pos: { x: Math.round((col.pos.x + dx) * 1000) / 1000, z: Math.round((col.pos.z + dz) * 1000) / 1000 },
                width: col.width || 0.30,
                depth: col.depth || col.width || 0.30,
                height: wallHeight,
                round: !!col.round
            }));
            fl.columns.forEach(c => setOrDelete(c, 'finish', paintedAt(c.pos)));
            if (bimStairs.stairs.length && document.getElementById('chk-bim-stairs').checked) {
                const base = projectData.floors[projectData.activeFloorIndex - 1] || fl;
                const shift = v => Math.round(v * 1000) / 1000;
                const added = bimStairs.stairs.map(({ uncertain, ...s }) => ({
                    ...s, id: nextId('st'), open: false,
                    x0: shift(s.x0 + dx), x1: shift(s.x1 + dx), z0: shift(s.z0 + dz), z1: shift(s.z1 + dz)
                }));
                // Ponowny import tego samego rzutu zastępuje schody w tym miejscu
                const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
                base.stairs = [...(base.stairs || []).filter(s => !added.some(a => overlaps(a, s))), ...added];
            }
            if (bimPlot && document.getElementById('chk-bim-plot').checked) importPlot(dx, dz);
            // Ponowny import wymienia meble z rzutu, a wstawione ręcznie zostawia
            const furniture = furnitureToImport(), mm = v => Math.round(v * 1000) / 1000;
            if (furniture.length) {
                fl.furnitures = [...(fl.furnitures || []).filter(f => !f.fromPlan), ...furniture.map(i => ({
                    id: nextId('furn'), assetId: i.kind, fromPlan: true,
                    pos: { x: mm(i.x + dx), y: i.mountY, z: mm(i.z + dz) },
                    rotY: Math.atan2(i.nx, i.nz), wallId: null, hazard: !!CATALOG_ITEMS[i.kind].hazard,
                    customSize: { x: mm(i.width), y: i.height, z: mm(i.depth) }
                }))];
            }
            // Nowe ściany unieważniają stare obrysy, a nazwy nadane przez użytkownika zostają
            const point = ([x, z]) => [mm(x + dx), mm(z + dz)];
            const rooms = currentBimRooms.map(r => ({ id: nextId('room'), fromPlan: true, ...r, outline: r.outline.map(point) }));
            fl.rooms = [...keepRenamed(rooms, fl.rooms), ...(fl.rooms || []).filter(r => !r.fromPlan)];
            markBalconyDoors(fl);
            loosePoints = reattachPoints(oldWalls, fl.walls);
            lostFinishes = carryFinishes(oldWalls, fl.walls);
            fl.mepPoints = [...(fl.mepPoints || []), ...loosePoints];
            placedWindows = placePlannedWindows();
        });

        modal.classList.remove('show');
        resetCameraCenterFit();
        rebuildEntireScene();
        selectTool('SELECT');

        const fl = getActiveFloor();
        let totalOps = 0;
        fl.walls.forEach(w => totalOps += (w.openings || []).length);
        const colCnt = (fl.columns || []).length;
        setTelemetry(`✅ ${fl.name}: wygenerowano model 3D BIM ze skalą 1:${Math.round(100 * sFactor / currentBimBaseScale100)}: ${fl.walls.length} ścian, ${colCnt} słupów, ${totalOps} otworów stolarki, ${furnitureToImport().length} mebli, ${currentBimRooms.length} pomieszczeń! (Wysokość: ${wallHeight.toFixed(2)} m)${placedWindows ? ` | Okna w połaci: ${placedWindows}` : ''}${plannedRoofWindowCount() ? ` | Okna dachowe czekające na dach: ${plannedRoofWindowCount()}` : ''}${loosePoints.length ? ` | Punkty instalacji bez ściany, do przesunięcia: ${loosePoints.length}` : ''}${lostFinishes ? ` | Materiały bez ściany, do pomalowania od nowa: ${lostFinishes}` : ''}`);
    });
}

function openAutoBimModal() {
    if (!currentPdfCadData) return;
    const modal = document.getElementById('cad-auto-bim-dialog');
    if (!modal) return;

    const fnEl = document.getElementById('lbl-bim-filename');
    if (fnEl) fnEl.textContent = currentPdfFileName ? `[${currentPdfFileName}]` : '';

    const selWall = document.getElementById('sel-bim-wall-layer');
    const selWin = document.getElementById('sel-bim-win-layer');
    const selDoor = document.getElementById('sel-bim-door-layer');

    const recWall = currentPdfCadData.recommendedWallLayer || currentPdfCadData.RecommendedWallLayer || '';
    const recWin = currentPdfCadData.recommendedWindowLayer || currentPdfCadData.RecommendedWindowLayer || '';
    const recDoor = currentPdfCadData.recommendedDoorLayer || currentPdfCadData.RecommendedDoorLayer || '';

    const layers = currentPdfCadData.layers || currentPdfCadData.Layers || [];

    const populateSelect = (selectEl, recommendedTag) => {
        if (!selectEl) return;
        selectEl.innerHTML = '';
        layers.forEach(l => {
            const tag = l.tag || l.Tag || '';
            const name = l.name || l.Name || tag;
            const segCnt = l.segmentCount || l.SegmentCount || 0;
            const opt = document.createElement('option');
            opt.value = tag;
            const isRec = tag === recommendedTag ? ' ★ (Zalecana)' : '';
            opt.textContent = `${name} [${segCnt} linii]${isRec}`;
            selectEl.appendChild(opt);
        });
        if (recommendedTag) selectEl.value = recommendedTag;
    };

    populateSelect(selWall, recWall);
    populateSelect(selWin, recWin);
    populateSelect(selDoor, recDoor);
    const selFurniture = document.getElementById('sel-bim-furniture-layer'), furnitureLayer = findFurnitureLayer(layers);
    populateSelect(selFurniture, furnitureLayer ? furnitureLayer.tag || furnitureLayer.Tag : '');
    selFurniture.prepend(new Option('Brak, nie importuj mebli', ''));
    if (!furnitureLayer) selFurniture.value = '';

    // Initialize Scale & Dimensions
    const detScale = currentPdfCadData.detectedScale || currentPdfCadData.DetectedScale || '1:100';
    const detRatio = currentPdfCadData.detectedScaleRatio || currentPdfCadData.DetectedScaleRatio || 100;
    const sf = currentPdfCadData.scaleFactor || currentPdfCadData.ScaleFactor || (1 / 236.2205);
    currentBimScaleFactor = sf;
    currentBimBaseScale100 = sf / (detRatio / 100);

    const selScale = document.getElementById('sel-bim-scale');
    if (selScale) {
        let matched = false;
        for (let i = 0; i < selScale.options.length; i++) {
            if (selScale.options[i].value === detScale) {
                selScale.selectedIndex = i;
                matched = true;
                break;
            }
        }
        if (!matched) selScale.value = '1:100';
    }

    populateBimTargetFloor();
    bimOpeningEdits.clear();
    bimFurnitureEdits.clear();
    bimRecognitionCache = { key: '', data: null, result: null };
    refreshBimDimensionsPreview();

    // Reset Zoom / Pan state to Building Fit
    bimPreviewState.zoom = 1.0;
    bimPreviewState.panX = 0;
    bimPreviewState.panY = 0;
    bimPreviewState.fitMode = 'building';

    // Show modal & resize preview canvas
    modal.classList.add('show');
    const container = document.getElementById('bim-preview-container');
    const canvas = document.getElementById('canvas-bim-preview');
    if (container && canvas) {
        canvas.width = container.clientWidth || 800;
        canvas.height = container.clientHeight || 550;
    }

    updateBimPreview();
}

function updateBimPreview() {
    if (!currentPdfCadData) return;
    const canvas = document.getElementById('canvas-bim-preview');
    if (!canvas) return;
    const container = document.getElementById('bim-preview-container');
    if (container && (canvas.width !== container.clientWidth || canvas.height !== container.clientHeight)) {
        canvas.width = container.clientWidth || 800;
        canvas.height = container.clientHeight || 550;
    }

    const t = getBimCanvasTransform();
    if (!t) return;
    const { cw, ch, cx0, cy0, baseScale } = t;

    const ctx = canvas.getContext('2d');
    const zoom = bimPreviewState.zoom;
    const panX = bimPreviewState.panX;
    const panY = bimPreviewState.panY;

    // Update zoom readout badge
    const lblZoom = document.getElementById('lbl-bim-zoom-pct');
    if (lblZoom) lblZoom.textContent = `${Math.round(zoom * 100)}%`;

    const toCanvasX = x => cw * 0.5 + panX + (x - cx0) * baseScale * zoom;
    const toCanvasY = y => ch * 0.5 + panY - (y - cy0) * baseScale * zoom;

    const recWall = currentPdfCadData.recommendedWallLayer || currentPdfCadData.RecommendedWallLayer || '';
    const recWin = currentPdfCadData.recommendedWindowLayer || currentPdfCadData.RecommendedWindowLayer || '';
    const recDoor = currentPdfCadData.recommendedDoorLayer || currentPdfCadData.RecommendedDoorLayer || '';

    const selWallTag = document.getElementById('sel-bim-wall-layer')?.value || recWall;
    const selWinTag = document.getElementById('sel-bim-win-layer')?.value || recWin;
    const selDoorTag = document.getElementById('sel-bim-door-layer')?.value || recDoor;
    const wallHeight = Math.max(1.8, Math.min(6.0, parseFloat(document.getElementById('inp-bim-wall-height')?.value) || 2.75));
    const forcedThick = document.getElementById('sel-bim-wall-thickness')?.value || 'auto';

    const layers = currentPdfCadData.layers || currentPdfCadData.Layers || [];
    const wallLayer = layers.find(l => (l.tag || l.Tag) === selWallTag);
    const winLayer = layers.find(l => (l.tag || l.Tag) === selWinTag);
    const doorLayer = layers.find(l => (l.tag || l.Tag) === selDoorTag);

    // Clear Canvas with CAD dark background
    ctx.fillStyle = '#0f1319';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle CAD Grid
    const gridCadStep = 100;
    const minCadX = cx0 - (cw * 0.5 + panX) / (baseScale * zoom);
    const maxCadX = cx0 + (cw * 0.5 - panX) / (baseScale * zoom);
    const minCadY = cy0 - (ch * 0.5 - panY) / (baseScale * zoom);
    const maxCadY = cy0 + (ch * 0.5 + panY) / (baseScale * zoom);

    ctx.strokeStyle = '#181e29';
    ctx.lineWidth = 1.0;
    const firstGx = Math.floor(minCadX / gridCadStep) * gridCadStep;
    const lastGx = Math.ceil(maxCadX / gridCadStep) * gridCadStep;
    ctx.beginPath();
    for (let gx = firstGx; gx <= lastGx; gx += gridCadStep) {
        const sx = toCanvasX(gx);
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, ch);
    }
    const firstGy = Math.floor(minCadY / gridCadStep) * gridCadStep;
    const lastGy = Math.ceil(maxCadY / gridCadStep) * gridCadStep;
    for (let gy = firstGy; gy <= lastGy; gy += gridCadStep) {
        const sy = toCanvasY(gy);
        ctx.moveTo(0, sy);
        ctx.lineTo(cw, sy);
    }
    ctx.stroke();

    // 1. Draw Background CAD Layers in Muted Charcoal
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#273142';
    layers.forEach(l => {
        const tag = l.tag || l.Tag;
        if (tag === selWallTag || tag === selWinTag || tag === selDoorTag) return;
        const segs = l.segments || l.Segments || [];
        ctx.beginPath();
        segs.forEach(s => {
            const x1 = s.x1 !== undefined ? s.x1 : s.X1;
            const y1 = s.y1 !== undefined ? s.y1 : s.Y1;
            const x2 = s.x2 !== undefined ? s.x2 : s.X2;
            const y2 = s.y2 !== undefined ? s.y2 : s.Y2;
            ctx.moveTo(toCanvasX(x1), toCanvasY(y1));
            ctx.lineTo(toCanvasX(x2), toCanvasY(y2));
        });
        ctx.stroke();
    });

    // 2. Draw Window Layer in Cyan
    if (winLayer) {
        ctx.strokeStyle = '#22b8cf';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        (winLayer.segments || winLayer.Segments || []).forEach(s => {
            const x1 = s.x1 !== undefined ? s.x1 : s.X1;
            const y1 = s.y1 !== undefined ? s.y1 : s.Y1;
            const x2 = s.x2 !== undefined ? s.x2 : s.X2;
            const y2 = s.y2 !== undefined ? s.y2 : s.Y2;
            ctx.moveTo(toCanvasX(x1), toCanvasY(y1));
            ctx.lineTo(toCanvasX(x2), toCanvasY(y2));
        });
        ctx.stroke();
    }

    // 3. Draw Door Layer in Orange
    if (doorLayer) {
        ctx.strokeStyle = '#fd7e14';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        (doorLayer.segments || doorLayer.Segments || []).forEach(s => {
            const x1 = s.x1 !== undefined ? s.x1 : s.X1;
            const y1 = s.y1 !== undefined ? s.y1 : s.Y1;
            const x2 = s.x2 !== undefined ? s.x2 : s.X2;
            const y2 = s.y2 !== undefined ? s.y2 : s.Y2;
            ctx.moveTo(toCanvasX(x1), toCanvasY(y1));
            ctx.lineTo(toCanvasX(x2), toCanvasY(y2));
        });
        ctx.stroke();
    }

    // 4. Draw Raw Wall Layer in Gray
    if (wallLayer) {
        ctx.strokeStyle = '#5c6370';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        (wallLayer.segments || wallLayer.Segments || []).forEach(s => {
            const x1 = s.x1 !== undefined ? s.x1 : s.X1;
            const y1 = s.y1 !== undefined ? s.y1 : s.Y1;
            const x2 = s.x2 !== undefined ? s.x2 : s.X2;
            const y2 = s.y2 !== undefined ? s.y2 : s.Y2;
            ctx.moveTo(toCanvasX(x1), toCanvasY(y1));
            ctx.lineTo(toCanvasX(x2), toCanvasY(y2));
        });
        ctx.stroke();
    }

    // 5. Reconstruct Walls & Openings centered around building center
    const cxBldg = currentPdfCadData.buildingCenterX ?? currentPdfCadData.BuildingCenterX ?? ((t.bldgMinX + t.bldgMaxX) * 0.5);
    const cyBldg = currentPdfCadData.buildingCenterY ?? currentPdfCadData.BuildingCenterY ?? ((t.bldgMinY + t.bldgMaxY) * 0.5);
    const sFactor = currentBimScaleFactor || currentPdfCadData.scaleFactor || currentPdfCadData.ScaleFactor || (1 / 236.2205);

    const bimData = getBimRecognition({
        layers, wallLayer, windowLayer: winLayer, doorLayer,
        scale: sFactor, cx: cxBldg, cy: cyBldg, wallHeight, forcedThickness: forcedThick
    }, [selWallTag, selWinTag, selDoorTag]);
    const furnitureTag = document.getElementById('sel-bim-furniture-layer').value;
    currentBimFurniture = getBimFurniture({
        layer: layers.find(l => furnitureTag && (l.tag || l.Tag) === furnitureTag), scale: sFactor, cx: cxBldg, cy: cyBldg, walls: bimData.walls || []
    }, furnitureTag);
    currentGeneratedBimWalls = bimData.walls || [];
    currentGeneratedBimColumns = bimData.columns || [];
    currentBimRoofWindows = bimData.roofWindows || [];
    currentBimRooms = bimData.rooms || [];

    // 5b. Obrys sąsiedniego piętra, do którego dopasowany jest rzut
    updateBimAlignment();
    if (bimTarget.reference) {
        ctx.strokeStyle = '#4dabf7';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        outerWalls(bimTarget.reference.walls).forEach(w => {
            const point = p => [
                toCanvasX(cxBldg + (p.x - bimTarget.dx) / sFactor),
                toCanvasY(cyBldg - (p.z - bimTarget.dz) / sFactor)
            ];
            ctx.moveTo(...point(w.start));
            ctx.lineTo(...point(w.end));
        });
        ctx.stroke();
        ctx.setLineDash([]);
    }

    // 6. Draw Reconstructed Walls in Bright Emerald Green with Opening Highlights
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#40c057';
    currentGeneratedBimWalls.forEach(w => {
        const wx1 = cxBldg + (w.x1 / sFactor);
        const wy1 = cyBldg - (w.z1 / sFactor);
        const wx2 = cxBldg + (w.x2 / sFactor);
        const wy2 = cyBldg - (w.z2 / sFactor);

        ctx.beginPath();
        ctx.moveTo(toCanvasX(wx1), toCanvasY(wy1));
        ctx.lineTo(toCanvasX(wx2), toCanvasY(wy2));
        ctx.stroke();

        const wallLen = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
        if (wallLen > 1e-4 && w.openings) {
            const dirX = (w.x2 - w.x1) / wallLen;
            const dirZ = (w.z2 - w.z1) / wallLen;

            w.openings.forEach(op => {
                const pointAt = d => [
                    toCanvasX(cxBldg + (w.x1 + dirX * d) / sFactor),
                    toCanvasY(cyBldg - (w.z1 + dirZ * d) / sFactor)
                ];
                const focused = bimFocusedOpening === op.editKey;
                ctx.strokeStyle = op.uncertain ? '#ff5c5c' : BIM_OPENING_COLORS[op.type];
                ctx.lineWidth = focused ? 10 : 5;
                ctx.setLineDash(op.uncertain || op.type === 'SKIP' ? [6, 4] : []);
                ctx.beginPath();
                ctx.moveTo(...pointAt(op.dist - op.width * 0.5));
                ctx.lineTo(...pointAt(op.dist + op.width * 0.5));
                ctx.stroke();
                ctx.setLineDash([]);

                // Numer z listy otworów, odsunięty w poprzek ściany
                const [mx, my] = pointAt(op.dist);
                const nx = mx - (w.type === 'V' ? 18 : 0), ny = my - (w.type === 'V' ? 0 : 18);
                ctx.fillStyle = focused ? '#ffffff' : '#0f1319';
                ctx.beginPath();
                ctx.arc(nx, ny, 9, 0, Math.PI * 2);
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.fillStyle = focused ? '#0f1319' : '#ffffff';
                ctx.font = '600 10px "Segoe UI", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(op.no, nx, ny);
            });
            ctx.strokeStyle = '#40c057';
            ctx.lineWidth = 3.5;
        }
    });

    // 6a. Okna dachowe odczytane z rzutu
    ctx.strokeStyle = BIM_OPENING_COLORS.WINDOW;
    ctx.fillStyle = 'rgba(59, 201, 219, 0.22)';
    ctx.lineWidth = 2;
    currentBimRoofWindows.forEach(r => {
        const left = toCanvasX(cxBldg + r.x0 / sFactor), top = toCanvasY(cyBldg - r.z0 / sFactor);
        const box = [left, top, toCanvasX(cxBldg + r.x1 / sFactor) - left, toCanvasY(cyBldg - r.z1 / sFactor) - top];
        ctx.fillRect(...box);
        ctx.strokeRect(...box);
    });

    // 6a'. Meble: obrys, numer z listy i kreska od strony przodu
    if (document.getElementById('chk-bim-furniture').checked) {
        ctx.font = '600 10px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        currentBimFurniture.forEach(item => {
            const focused = bimFocusedFurniture === item.editKey, { x1, x2, z1, z2 } = item.box;
            const left = toCanvasX(cxBldg + x1 / sFactor), top = toCanvasY(cyBldg - z1 / sFactor);
            const w = toCanvasX(cxBldg + x2 / sFactor) - left, h = toCanvasY(cyBldg - z2 / sFactor) - top, mx = left + w / 2, my = top + h / 2;
            ctx.strokeStyle = item.kind === 'SKIP' ? '#868e96' : item.uncertain ? '#ff5c5c' : '#b197fc';
            ctx.fillStyle = focused ? 'rgba(177, 151, 252, 0.6)' : item.kind === 'SKIP' ? 'rgba(134, 142, 150, 0.12)' : 'rgba(177, 151, 252, 0.2)';
            ctx.lineWidth = focused ? 3 : 1.5;
            ctx.setLineDash(item.kind === 'SKIP' ? [5, 4] : []);
            ctx.fillRect(left, top, w, h);
            ctx.strokeRect(left, top, w, h);
            ctx.setLineDash([]);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(mx + item.nx * w * 0.5 - item.nz * w * 0.25, my + item.nz * h * 0.5 - item.nx * h * 0.25);
            ctx.lineTo(mx + item.nx * w * 0.5 + item.nz * w * 0.25, my + item.nz * h * 0.5 + item.nx * h * 0.25);
            ctx.stroke();
            if (Math.max(Math.abs(w), Math.abs(h)) > 14) {
                ctx.fillStyle = '#ffffff';
                ctx.fillText(item.no, mx, my);
            }
        });
    }

    // 6a''. Nazwy i powierzchnie pomieszczeń
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    currentBimRooms.forEach(r => {
        const place = labelPlace(r.outline, 0.9);
        const x = toCanvasX(cxBldg + place.x / sFactor), y = toCanvasY(cyBldg - place.z / sFactor);
        [r.name || 'Bez opisu', formatArea(r.area)].forEach((line, i) => {
            ctx.font = `${i ? 400 : 600} 11px "Segoe UI", sans-serif`;
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(15, 19, 25, 0.9)';
            ctx.strokeText(line, x, y + i * 14 - 7);
            ctx.fillStyle = r.uncertain ? '#ff8787' : '#ffe066';
            ctx.fillText(line, x, y + i * 14 - 7);
        });
    });

    // 6b. Draw Reconstructed Columns in Golden Amber with 'X' Cross
    currentGeneratedBimColumns.forEach(c => {
        const colCadX = cxBldg + (c.pos.x / sFactor);
        const colCadY = cyBldg - (c.pos.z / sFactor);
        const cadW = (c.width || 0.3) / sFactor;
        const cadD = (c.depth || c.width || 0.3) / sFactor;

        const left = toCanvasX(colCadX - cadW * 0.5);
        const top = toCanvasY(colCadY + cadD * 0.5);
        const right = toCanvasX(colCadX + cadW * 0.5);
        const bottom = toCanvasY(colCadY - cadD * 0.5);
        const boxW = right - left;
        const boxH = bottom - top;

        ctx.fillStyle = 'rgba(252, 196, 25, 0.28)';
        ctx.fillRect(left, top, boxW, boxH);
        ctx.strokeStyle = '#fcc419';
        ctx.lineWidth = 2.0;
        ctx.strokeRect(left, top, boxW, boxH);

        // 'X' cross
        ctx.beginPath();
        ctx.moveTo(left, top);
        ctx.lineTo(right, bottom);
        ctx.moveTo(left, bottom);
        ctx.lineTo(right, top);
        ctx.stroke();
    });

    // Update Counts
    let totalWins = 0;
    let totalDoors = 0;
    let totalGarage = 0;
    currentGeneratedBimWalls.forEach(w => {
        (w.openings || []).forEach(op => {
            if (op.type === 'SKIP') return;
            if (op.type === 'GARAGE_DOOR') totalGarage++;
            else if (op.type === 'DOOR') totalDoors++;
            else totalWins++;
        });
    });

    const lblWall = document.getElementById('lbl-bim-wall-cnt');
    const lblCol = document.getElementById('lbl-bim-col-cnt');
    const lblWin = document.getElementById('lbl-bim-win-cnt');
    const lblDoor = document.getElementById('lbl-bim-door-cnt');
    const lblGarage = document.getElementById('lbl-bim-garage-cnt');
    if (lblWall) lblWall.textContent = String(currentGeneratedBimWalls.length);
    if (lblCol) lblCol.textContent = String(currentGeneratedBimColumns.length);
    if (lblWin) lblWin.textContent = String(totalWins);
    if (lblDoor) lblDoor.textContent = String(totalDoors);
    if (lblGarage) lblGarage.textContent = String(totalGarage);
    document.getElementById('lbl-bim-room-cnt').textContent = String(currentBimRooms.length);
    document.getElementById('lbl-bim-furniture-cnt').textContent = String(furnitureToImport().length);
}

// Wynik rozpoznawania zależy tylko od ustawień okna, więc przesuwanie i zoom podglądu go nie przeliczają
let currentBimRoofWindows = [];
let currentBimRooms = [];
let bimRecognitionCache = { key: '', data: null, result: null };
// Poprawki użytkownika z listy otworów; klucz to położenie otworu, dzięki czemu przeżywają zmianę ustawień
let bimOpeningEdits = new Map();
let bimFocusedOpening = null;
let currentBimFurniture = [], bimFurnitureCache = { key: '', walls: null, items: [] }, bimFurnitureEdits = new Map(), bimFocusedFurniture = null;

const BIM_OPENING_COLORS = { WINDOW: '#3bc9db', DOOR: '#ff922b', GARAGE_DOOR: '#cc5de8', SKIP: '#6b7280' };

function getBimRecognition(params, tags) {
    const key = JSON.stringify([tags, params.scale, params.cx, params.cy, params.wallHeight, params.forcedThickness]);
    if (bimRecognitionCache.data === currentPdfCadData && bimRecognitionCache.key === key) return bimRecognitionCache.result;

    let result = { walls: [], columns: [], roofWindows: [], warnings: [] };
    try {
        result = recognizePlan(params);
    } catch (err) {
        result.warnings.push('Rozpoznawanie rzutu nie powiodło się. Szczegóły są w logu aplikacji.');
        logToHost('ERROR', 'JS', `Błąd w recognizePlan: ${err && err.stack ? err.stack : err}`);
    }
    try {
        const walls = result.walls.map(w => ({ start: { x: w.x1, z: w.z1 }, end: { x: w.x2, z: w.z2 }, thickness: w.thickness }));
        const { rooms, warnings } = recognizeRooms({ ...params, walls });
        result.rooms = rooms;
        result.warnings.push(...warnings);
    } catch (err) {
        result.warnings.push('Nie udało się odczytać pomieszczeń. Szczegóły są w logu aplikacji.');
        logToHost('ERROR', 'JS', `Błąd w recognizeRooms: ${err && err.stack ? err.stack : err}`);
    }
    result.walls.forEach(w => w.openings.forEach(op => {
        const n = Math.hypot(w.x2 - w.x1, w.z2 - w.z1) || 1;
        const x = w.x1 + (w.x2 - w.x1) * op.dist / n, z = w.z1 + (w.z2 - w.z1) * op.dist / n;
        op.editKey = `${w.type}:${x.toFixed(1)}:${z.toFixed(1)}`;
        Object.assign(op, bimOpeningEdits.get(op.editKey));
    }));
    bimRecognitionCache = { key, data: currentPdfCadData, result };
    renderBimOpeningList(result);
    updateBimStairs(params);
    updateBimPlot(params, result.walls);
    updateBimRoofWindows(result);
    return result;
}

/** Meble z wybranej warstwy. Zależą też od ścian, bo do nich stoją tyłem. */
function getBimFurniture(params, tag) {
    const key = JSON.stringify([tag, params.scale, params.cx, params.cy]);
    if (bimFurnitureCache.walls === params.walls && bimFurnitureCache.key === key) return bimFurnitureCache.items;
    let items = [];
    try {
        items = recognizeFurniture(params);
    } catch (err) {
        logToHost('ERROR', 'JS', `Błąd w recognizeFurniture: ${err && err.stack ? err.stack : err}`);
        setTelemetry('Nie udało się odczytać mebli z rzutu. Szczegóły są w logu aplikacji.', true);
    }
    items.forEach((item, i) => {
        item.no = i + 1;
        item.editKey = `${item.kind}:${item.x.toFixed(1)}:${item.z.toFixed(1)}`;
        if (item.kind === 'UNKNOWN') item.kind = 'SKIP'; // bryły nieustalone czekają na decyzję użytkownika
        Object.assign(item, bimFurnitureEdits.get(item.editKey));
    });
    bimFurnitureCache = { key, walls: params.walls, items };
    renderBimFurnitureList(items);
    return items;
}

const furnitureToImport = () => document.getElementById('chk-bim-furniture').checked ? currentBimFurniture.filter(i => i.kind !== 'SKIP') : [];

function renderBimFurnitureList(items) {
    const list = document.getElementById('list-bim-furniture');
    list.textContent = '';
    document.getElementById('box-bim-furniture').classList.toggle('empty', items.length === 0);
    items.slice().sort((a, b) => Number(b.uncertain) - Number(a.uncertain)).forEach(item => {
        const row = document.createElement('div');
        row.className = 'bim-opening-row' + (item.uncertain ? ' uncertain' : '');
        if (item.label) row.title = `Opis na rysunku: ${item.label}`;
        const no = document.createElement('span');
        no.className = 'bim-opening-no';
        no.textContent = item.uncertain ? `${item.no} ?` : item.no;

        const type = document.createElement('select');
        type.setAttribute('aria-label', `Rodzaj mebla ${item.no}`);
        type.add(new Option(item.uncertain ? `Pomiń (${item.label ? item.label.toLowerCase() : 'nieustalone'})` : 'Pomiń', 'SKIP'));
        for (const [group, title] of Object.entries(FURNITURE_GROUPS)) {
            const options = document.createElement('optgroup');
            options.label = title;
            Object.entries(FURNITURE).filter(([, e]) => e.group === group).forEach(([id, e]) => options.append(new Option(e.name, id)));
            if (group === 'KITCHEN') options.append(new Option('Lodówka', 'appliance_fridge_60'));
            type.append(options);
        }
        type.value = item.kind;

        const size = document.createElement('span');
        size.className = 'bim-opening-width';
        size.textContent = `${item.width.toFixed(2)}×${item.depth.toFixed(2)}`;
        const height = document.createElement('input');
        Object.assign(height, { type: 'number', step: '0.05', min: 0.02, max: 3.5, value: item.height.toFixed(2), className: 'assumed' });
        height.setAttribute('aria-label', `Wysokość mebla ${item.no}`);

        const edit = change => {
            Object.assign(item, change);
            bimFurnitureEdits.set(item.editKey, { ...bimFurnitureEdits.get(item.editKey), ...change });
            height.value = item.height.toFixed(2);
            height.disabled = item.kind === 'SKIP';
            updateBimPreview();
        };
        height.disabled = item.kind === 'SKIP';
        type.addEventListener('change', () => {
            const entry = CATALOG_ITEMS[type.value];
            edit({ kind: type.value, uncertain: false, ...(entry && { height: entry.size.y, mountY: entry.mountY }) });
        });
        height.addEventListener('change', () => {
            const v = parseFloat(height.value);
            edit({ height: Number.isFinite(v) ? Math.max(0.02, Math.min(3.5, v)) : item.height });
        });
        const focus = on => () => { bimFocusedFurniture = on ? item.editKey : null; updateBimPreview(); };
        row.addEventListener('mouseenter', focus(true));
        row.addEventListener('mouseleave', focus(false));
        row.append(no, type, size, height);
        list.appendChild(row);
    });
}

function renderBimOpeningList(result) {
    const list = document.getElementById('list-bim-openings');
    const warn = document.getElementById('lbl-bim-warnings');
    if (warn) {
        warn.textContent = result.warnings.join(' ');
        warn.style.display = result.warnings.length ? 'block' : 'none';
    }
    if (!list) return;
    list.textContent = '';

    // Numeracja zgodna z podglądem, a otwory do sprawdzenia na początku listy
    const openings = result.walls.flatMap(w => w.openings);
    openings.forEach((op, i) => { op.no = i + 1; });
    openings.slice().sort((a, b) => Number(b.uncertain) - Number(a.uncertain)).forEach(op => {
        const row = document.createElement('div');
        row.className = 'bim-opening-row' + (op.uncertain ? ' uncertain' : '');
        row.title = [op.label && `Opis na rysunku: ${op.label}`, op.note].filter(Boolean).join('. ');

        const no = document.createElement('span');
        no.className = 'bim-opening-no';
        no.textContent = op.uncertain ? `${op.no} ?` : op.no;

        const type = document.createElement('select');
        type.setAttribute('aria-label', `Typ otworu ${op.no}`);
        [['WINDOW', 'Okno'], ['DOOR', 'Drzwi'], ['GARAGE_DOOR', 'Brama'], ['SKIP', 'Pomiń']].forEach(([value, label]) => type.add(new Option(label, value)));
        type.value = op.type;

        const width = document.createElement('span');
        width.className = 'bim-opening-width';
        width.textContent = op.width.toFixed(2);

        const numberInput = (field, min, max, label) => {
            const inp = document.createElement('input');
            Object.assign(inp, { type: 'number', step: '0.05', min, max, value: op[field].toFixed(2) });
            inp.setAttribute('aria-label', `${label} otworu ${op.no}`);
            inp.addEventListener('change', () => {
                const v = parseFloat(inp.value);
                edit({ [field]: Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : op[field] });
            });
            return inp;
        };
        const height = numberInput('height', 0.4, 3.5, 'Wysokość');
        const sill = numberInput('sill', 0, 2.5, 'Parapet');
        if (!op.label) height.classList.add('assumed');

        const edit = change => {
            Object.assign(op, change);
            bimOpeningEdits.set(op.editKey, { ...bimOpeningEdits.get(op.editKey), ...change });
            height.value = op.height.toFixed(2);
            sill.value = op.sill.toFixed(2);
            sill.disabled = op.type !== 'WINDOW';
            updateBimPreview();
        };
        type.addEventListener('change', () => edit({
            type: type.value, uncertain: false, ...(type.value === 'WINDOW' ? {} : { sill: 0 })
        }));
        sill.disabled = op.type !== 'WINDOW';

        const focus = on => () => { bimFocusedOpening = on ? op.editKey : null; updateBimPreview(); };
        row.addEventListener('mouseenter', focus(true));
        row.addEventListener('mouseleave', focus(false));
        row.append(no, type, width, height, sill);
        list.appendChild(row);
    });
}

// Initialize Scene & Start Render Loop
initRibbonUI();
initRibbonGroups();
initContextMenuAndModals();
initAutoBimModal();
applyTimeOfDay(projectData.timeOfDayHours);
selectTool('SELECT');
syncAllFloorsButtonUI();
updateCameraTransform();
rebuildEntireScene();
syncProjectTitle();
postToHost({ type: 'APP_READY' });
postToHost({ type: 'LIST_MATERIALS' });
requestAnimationFrame(animate);
