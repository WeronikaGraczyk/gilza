import test from "node:test";
import assert from "node:assert/strict";

import {
    parsePzssQrPayload,
    matchesPzssAthlete,
    normalizePzssClubName,
} from "../../resources/js/utils/pzssQr.mjs";

const sample =
    '["Weronika","GRACZYK","L-106490","106490","656cbce8-6d50-4927-8c68-8bd5e64321f2","GILZA Pleszew","142"]';

test("rozpoznaje siedem pól z kodu QR PZSS", () => {
    const result = parsePzssQrPayload(sample);

    assert.equal(result.first_name, "Weronika");
    assert.equal(result.last_name, "GRACZYK");
    assert.equal(result.license_number, "L-106490");
    assert.equal(result.numeric_license_number, "106490");
    assert.equal(
        result.card_uid,
        "656cbce8-6d50-4927-8c68-8bd5e64321f2"
    );
    assert.equal(result.club_name, "GILZA Pleszew");
    assert.equal(result.pzss_club_id, "142");
});

test("odrzuca zwykły tekst i niepoprawny JSON", () => {
    assert.equal(parsePzssQrPayload("Weronika Graczyk"), null);
    assert.equal(parsePzssQrPayload('["Weronika",'), null);
    assert.equal(parsePzssQrPayload('["Weronika","GRACZYK"]'), null);
});

test("dopasowuje licencję niezależnie od łącznika", () => {
    assert.equal(
        matchesPzssAthlete(
            { license_number: "L106490" },
            { license_number: "L-106490" }
        ),
        true
    );
});

test("dopasowuje zawodnika po numerze numerycznym lub UID", () => {
    const qr = {
        license_number: "L-106490",
        numeric_license_number: "106490",
        card_uid: "656cbce8-6d50-4927-8c68-8bd5e64321f2",
    };

    assert.equal(
        matchesPzssAthlete(
            { license_number: "inna", numeric_license_number: "106490" },
            qr
        ),
        true
    );

    assert.equal(
        matchesPzssAthlete(
            { license_number: "inna", card_uid: qr.card_uid },
            qr
        ),
        true
    );
});

test("porównuje nazwy klubów bez uwzględniania wielkości liter", () => {
    assert.equal(
        normalizePzssClubName("GILZA Pleszew"),
        normalizePzssClubName("Gilza Pleszew")
    );
});