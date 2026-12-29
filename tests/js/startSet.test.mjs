import test from "node:test";
import assert from "node:assert/strict";
import { createStartSet } from "../../resources/js/utils/startSet.mjs";

function competition(id, discipline, code = `TEST-${id}`) {
    return {
        id,
        configuration_snapshot: {
            code,
            discipline,
        },
    };
}

function fixture() {
    return [
        ...Array.from({ length: 6 }, (_, i) =>
            competition(i + 1, "rifle")
        ),
        ...Array.from({ length: 4 }, (_, i) =>
            competition(i + 11, "pistol")
        ),
        ...Array.from({ length: 4 }, (_, i) =>
            competition(i + 21, "shotgun")
        ),
    ];
}

test("losuje dokładnie 4 karabinowe, 2 pistoletowe i 2 strzelbowe", () => {
    const competitions = fixture();
    const result = createStartSet(competitions, [], () => 0.5);

    assert.equal(result.error, null);
    assert.equal(result.ids.length, 8);
    assert.equal(new Set(result.ids.map(String)).size, 8);

    const selected = competitions.filter(item =>
        result.ids.includes(item.id)
    );

    assert.equal(
        selected.filter(item => item.configuration_snapshot.discipline === "rifle").length,
        4
    );
    assert.equal(
        selected.filter(item => item.configuration_snapshot.discipline === "pistol").length,
        2
    );
    assert.equal(
        selected.filter(item => item.configuration_snapshot.discipline === "shotgun").length,
        2
    );
});

test("nie losuje konkurencji DEMO", () => {
    const competitions = [
        ...fixture(),
        competition(90, "rifle", "DEMO-K10"),
        competition(91, "pistol", "DEMO-P10"),
        competition(92, "shotgun", "DEMO-POPER"),
    ];

    const result = createStartSet(competitions, [], () => 0.5);

    assert.equal(result.error, null);
    assert.equal(result.ids.includes(90), false);
    assert.equal(result.ids.includes(91), false);
    assert.equal(result.ids.includes(92), false);
});

test("pomija konkurencje, na które zawodnik jest już zapisany", () => {
    const competitions = fixture();
    const existing = [1, 2, 11, 21];

    const result = createStartSet(competitions, existing, () => 0.5);

    assert.equal(result.error, null);
    assert.equal(result.ids.length, 8);

    for (const id of existing) {
        assert.equal(result.ids.includes(id), false);
    }
});

test("zwraca czytelny błąd, gdy brakuje konkurencji w kategorii", () => {
    const competitions = [
        ...Array.from({ length: 3 }, (_, i) =>
            competition(i + 1, "rifle")
        ),
        ...Array.from({ length: 3 }, (_, i) =>
            competition(i + 11, "pistol")
        ),
        ...Array.from({ length: 3 }, (_, i) =>
            competition(i + 21, "shotgun")
        ),
    ];

    const result = createStartSet(competitions);

    assert.deepEqual(result.ids, []);
    assert.match(result.error, /karabinowych/);
});

test("odczytuje kategorię ze snapshotu zawodów", () => {
    const competitions = fixture().map(item => ({
        id: item.id,
        configuration_snapshot: item.configuration_snapshot,
    }));

    const result = createStartSet(competitions, [], () => 0.5);

    assert.equal(result.error, null);
    assert.equal(result.ids.length, 8);
});