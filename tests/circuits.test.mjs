import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCircuits, circuitCells, CIRCUIT_COLUMNS } from '../StandaloneApp/wwwroot/circuits.js';

const points = (category, count, room, floor = 0, prefix = category) =>
    Array.from({ length: count }, (_, i) => ({ id: `${prefix}_${i + 1}`, category, floor, room }));
const byKind = (plan, kind) => plan.circuits.filter(c => c.kind === kind);

test('obwody: limity gniazd i lamp oraz osobne kondygnacje', () => {
    const plan = planCircuits({ points: [...points('SOCKET_230', 14, 'Salon'), ...points('SOCKET_230', 2, 'Pokój', 1, 'g'), ...points('CEILING_LIGHT', 13, 'Hol')] });
    assert.deepEqual(byKind(plan, 'SOCKET').map(c => [c.id, c.floor, c.points.length]), [['G1', 0, 7], ['G2', 0, 7], ['G3', 1, 2]]);
    assert.deepEqual(byKind(plan, 'LIGHT').map(c => c.points.length), [7, 6]);
    assert.equal(plan.circuits[0].cable, '3×1,5');
    assert.equal(byKind(plan, 'SOCKET')[0].breaker, 'B16');
});

test('obwody: kuchnia, łazienka i gniazda zewnętrzne osobno', () => {
    const plan = planCircuits({ points: [...points('SOCKET_230', 8, 'Kuchnia', 0, 'k'), ...points('SOCKET_230', 1, 'Łazienka', 0, 'l'), ...points('SOCKET_230', 1, 'Salon', 0, 's'), ...points('SOCKET_OUTDOOR', 1, '', 0, 'z')] });
    const sets = byKind(plan, 'SOCKET').map(c => [...new Set(c.points.map(id => id[0]))].join(''));
    assert.deepEqual(sets.sort(), ['k', 'k', 'l', 's', 'z']);
});

test('obwody: włącznik idzie z lampą, a ręczny wybór wygrywa', () => {
    const plan = planCircuits({
        points: [...points('CEILING_LIGHT', 12, 'A', 0, 'a'), ...points('CEILING_LIGHT', 1, 'B', 0, 'b'), { id: 'w', category: 'SWITCH_SINGLE', floor: 0, room: 'A' },
            { id: 'r', category: 'SOCKET_230', floor: 0, room: 'A', circuit: 'G9' }],
        links: [{ switchId: 'w', lightId: 'b_1' }]
    });
    const withSwitch = plan.circuits.find(c => c.points.includes('w'));
    assert.ok(withSwitch.points.includes('b_1'));
    assert.deepEqual(plan.circuits.find(c => c.id === 'G9').points, ['r']);
});

test('obwody: ręczny numer nieistniejącego obwodu nie jest nadpisywany', () => {
    const plan = planCircuits({ points: [{ id: 'r', category: 'SOCKET_230', floor: 0, room: 'A', circuit: 'O1' }, { id: 'w', category: 'SWITCH_SINGLE', floor: 1, room: 'B' }] });
    assert.deepEqual(plan.circuits.map(c => c.points).flat().sort(), ['r', 'w']);
    assert.equal(new Set(plan.circuits.map(c => c.id)).size, plan.circuits.length);
});

test('obwody: przewody niskoprądowe, pominięte i nieznane punkty', () => {
    const plan = planCircuits({ points: [{ id: '1', category: 'LAN' }, { id: '2', category: 'CAMERA' }, { id: '3', category: 'TV' }, { id: '4', category: 'WATER_COLD' }, { id: '5', category: 'SWITCHBOARD' }, { id: '6', category: 'COŚ' }] });
    assert.deepEqual(plan.low.map(l => l.cable), ['U/UTP kat. 6', 'U/UTP kat. 6', 'RG-6']);
    assert.deepEqual(plan.unassigned, ['6']);
    assert.equal(plan.circuits.length, 0);
    assert.equal(plan.board.modules, 0);
});

test('obwody: moduły rozdzielnicy i fazy', () => {
    const devices = ['HOB', 'OVEN', 'DISHWASHER', 'WASHER'].map((kind, i) => ({ id: `d${i}`, kind, floor: 0, room: '' }));
    const plan = planCircuits({ devices });
    // główny 3 + ogranicznik 4 + 1 różnicówka 4 + płyta 3P 3 + trzy 1P
    assert.equal(plan.board.modules, 17);
    assert.equal(plan.board.rows, 2);
    assert.equal(plan.circuits.find(c => c.phases === 3).phase, '3F');
    assert.deepEqual(plan.circuits.filter(c => c.phases === 1).map(c => c.phase).sort(), ['L1', 'L2', 'L3']);
    assert.equal(circuitCells(plan.circuits[0]).length, CIRCUIT_COLUMNS.length);
});

test('obwody: kolejność wejścia nie ma znaczenia, argumenty bez zmian', () => {
    const input = { points: [...points('SOCKET_230', 3, 'B'), ...points('CEILING_LIGHT', 2, 'A'), { id: 'e', category: 'EV_CHARGER' }], devices: [{ id: 'p', kind: 'WASHER' }] };
    const copy = JSON.stringify(input), plan = planCircuits(input);
    assert.equal(JSON.stringify(input), copy);
    assert.deepEqual(planCircuits({ points: [...input.points].reverse(), devices: input.devices }), plan);
});

test('nowe łączniki, czujnik i sterowniki idą z oświetleniem, a gniazdo z USB z gniazdami', () => {
    const kinds = ['SWITCH_CROSS', 'DIMMER', 'MOTION_SENSOR', 'BLIND_SWITCH', 'THERMOSTAT'];
    const plan = planCircuits({ points: [{ id: 'l', category: 'CEILING_LIGHT', floor: 0, room: 'A' }, ...kinds.map(category => ({ id: category, category, floor: 0, room: 'A' })), { id: 'u', category: 'SOCKET_USB', floor: 0, room: 'A' }] });
    assert.deepEqual(plan.unassigned, []);
    assert.deepEqual([...byKind(plan, 'LIGHT')[0].points].sort(), ['l', ...kinds].sort());
    assert.deepEqual(byKind(plan, 'SOCKET')[0].points, ['u']);
});

test('obwody: oprawy na elewacji są na zewnątrz, a czujnik zmierzchu należy do ich obwodu', () => {
    const home = points('CEILING_LIGHT', 2, 'Salon'), facade = points('FACADE_LIGHT', 3, ''), sensor = points('DUSK_SENSOR', 1, '');
    const plain = planCircuits({ points: [...home, ...facade] }), withSensor = planCircuits({ points: [...home, ...facade, ...sensor] });
    const outside = plan => byKind(plan, 'LIGHT').find(c => c.points.includes('FACADE_LIGHT_1'));
    assert.deepEqual(outside(plain).points, facade.map(p => p.id));
    assert.doesNotMatch(outside(plain).name, /czujnik/);
    assert.ok(outside(withSensor).points.includes('DUSK_SENSOR_1'));
    assert.match(outside(withSensor).name, /czujnik zmierzchu/);
    assert.equal(outside(withSensor).power, outside(plain).power); // czujnik nie dodaje mocy
    assert.equal(withSensor.circuits.length, plain.circuits.length);
    assert.equal(planCircuits({ points: sensor }).circuits.length, 1); // sam czujnik też ma zasilanie
});
