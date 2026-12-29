export function createStartSet(competitions, existingIds = [], random = Math.random) {
    const existing = new Set([...existingIds].map(String));

    const available = competitions.filter(item => {
        const snapshot = item.configuration_snapshot || {};
        const code = snapshot.code || item.competition?.code || "";
        const discipline = snapshot.discipline || item.competition?.discipline;

        return (
            !/^DEMO[-_]/i.test(code) &&
            !existing.has(String(item.id)) &&
            ["rifle", "pistol", "shotgun"].includes(discipline)
        );
    });

    const requirements = [
        { discipline: "rifle", count: 4, label: "karabinowych" },
        { discipline: "pistol", count: 2, label: "pistoletowych" },
        { discipline: "shotgun", count: 2, label: "strzelbowych" },
    ];

    const shuffle = values => {
        const result = [...values];

        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }

        return result;
    };

    const chosen = [];

    for (const requirement of requirements) {
        const candidates = shuffle(
            available.filter(item => {
                const snapshot = item.configuration_snapshot || {};
                return (
                    (snapshot.discipline || item.competition?.discipline) ===
                    requirement.discipline
                );
            })
        );

        if (candidates.length < requirement.count) {
            return {
                ids: [],
                error:
                    `Za mało dostępnych konkurencji ${requirement.label}. ` +
                    `Potrzeba ${requirement.count}, dostępne: ${candidates.length}. ` +
                    `Sprawdź przypisanie konkurencji do zawodów i ich kategorie.`,
            };
        }

        chosen.push(...candidates.slice(0, requirement.count));
    }

    return {
        ids: chosen.map(item => item.id),
        error: null,
    };
}