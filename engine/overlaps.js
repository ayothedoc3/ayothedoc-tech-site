// SPDX-License-Identifier: Apache-2.0
/**
 * When two detections cover the same characters, keep one.
 * Earlier start wins; a longer span wins on a tie; a more specific label
 * wins when the spans are identical. Structured IDs outrank a phone-shaped
 * reading of the same digits.
 */
const PRIORITY = {
    EMAIL: 100,
    SSN: 90,
    MRN: 80,
    ID: 80,
    PHONE: 70,
    DATE: 60,
    ZIP: 60,
    ADDRESS: 40,
    NAME: 30,
};
export function resolveOverlaps(entities) {
    const sorted = entities
        .filter((entity) => entity.start >= 0 && entity.end > entity.start)
        .sort((a, b) => {
        if (a.start !== b.start)
            return a.start - b.start;
        const lengthDelta = b.end - b.start - (a.end - a.start);
        if (lengthDelta !== 0)
            return lengthDelta;
        return PRIORITY[b.label] - PRIORITY[a.label];
    });
    const kept = [];
    for (const entity of sorted) {
        const overlaps = kept.some((earlier) => entity.start < earlier.end && entity.end > earlier.start);
        if (!overlaps)
            kept.push(entity);
    }
    return kept.sort((a, b) => a.start - b.start || a.end - b.end);
}
