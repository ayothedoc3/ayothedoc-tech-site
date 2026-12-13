// SPDX-License-Identifier: Apache-2.0
import { shiftDate } from "./dates.js";
/** Same stand-in pool as the website demo, so replacement stays recognisable. */
const FAKE_NAMES = ["Alex Rivera", "Jordan Blake", "Sam Okafor", "Maria Santos", "Chen Wei", "Amara Diallo"];
const FAKE_STREETS = ["48 Elm Street", "12 Rowan Avenue", "301 Cedar Road", "7 Marlow Lane"];
function seedOf(value) {
    let sum = 0;
    for (const char of value)
        sum += char.charCodeAt(0);
    return Math.abs(sum);
}
function pick(items, seed) {
    const item = items[seed % items.length];
    if (item === undefined)
        throw new Error("empty surrogate list");
    return item;
}
/**
 * Deterministic stand-ins for the replace mode. They are not format-preserving
 * encryption, not a secret mapping, and not a certified date-shift policy.
 * The same input always produces the same stand-in, including across notes,
 * because there is no local secret.
 */
export function surrogate(label, original) {
    const seed = seedOf(original);
    switch (label) {
        case "NAME":
            return pick(FAKE_NAMES, seed);
        case "ADDRESS":
            return pick(FAKE_STREETS, seed);
        case "EMAIL":
            return "patient@example.com";
        case "PHONE": {
            const last = String(1000 + (seed % 9000)).padStart(4, "0");
            const digits = original.replace(/\D/g, "");
            if (digits.startsWith("234") || /^0[1-9]/.test(digits))
                return `0803 555 ${last}`;
            return `(555) 010-${last}`;
        }
        case "SSN":
            return `900-${String(10 + (seed % 90)).padStart(2, "0")}-${String(1000 + (seed % 9000)).padStart(4, "0")}`;
        case "DATE":
            return shiftDate(original);
        case "ZIP":
            return String(90000 + (seed % 10000)).padStart(5, "0");
        default:
            return String(seed % 1000000).padStart(6, "0");
    }
}
/** Non-cryptographic token, kept from the website demo. Not an HMAC. */
export function djb2(value) {
    let hash = 5381;
    for (let i = 0; i < value.length; i++)
        hash = (hash * 33) ^ value.charCodeAt(i);
    return (hash >>> 0).toString(16).padStart(8, "0");
}
