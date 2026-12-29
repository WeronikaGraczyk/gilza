export function parsePzssQrPayload(raw) {
    if (typeof raw !== "string" || !raw.trim().startsWith("[")) {
        return null;
    }

    let values;

    try {
        values = JSON.parse(raw.trim());
    } catch {
        return null;
    }

    if (!Array.isArray(values) || values.length < 7) {
        return null;
    }

    const firstName = String(values[0] ?? "").trim();
    const lastName = String(values[1] ?? "").trim();
    const licenseNumber = String(values[2] ?? "").trim();

    if (!firstName || !lastName || !licenseNumber) {
        return null;
    }

    return {
        first_name: firstName,
        last_name: lastName,
        license_number: licenseNumber,
        numeric_license_number: String(values[3] ?? "").trim(),
        card_uid: String(values[4] ?? "").trim(),
        club_name: String(values[5] ?? "").trim(),
        pzss_club_id: String(values[6] ?? "").trim(),
    };
}

function normalize(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

export function matchesPzssAthlete(athlete, qr) {
    const licenseMatches =
        normalize(athlete.license_number) === normalize(qr.license_number);

    const numericMatches =
        Boolean(qr.numeric_license_number) &&
        normalize(athlete.numeric_license_number) ===
            normalize(qr.numeric_license_number);

    const uidMatches =
        Boolean(qr.card_uid) &&
        normalize(athlete.card_uid) === normalize(qr.card_uid);

    return licenseMatches || numericMatches || uidMatches;
}

export function normalizePzssClubName(value) {
    return normalize(value);
}