// SPDX-License-Identifier: Apache-2.0
import { detectEntities } from "./detect.js";
import { resolveOverlaps } from "./overlaps.js";
import { djb2, surrogate } from "./surrogate.js";
function render(method, entity) {
    switch (method) {
        case "mask":
            return `[${entity.label}]`;
        case "replace":
            return surrogate(entity.label, entity.text);
        case "hash":
            return `${entity.label.toLowerCase()}_${djb2(entity.text).slice(0, 6)}`;
        default: {
            const unreachable = method;
            return unreachable;
        }
    }
}
/**
 * Rewrite `text`, leaving non-matching characters untouched.
 * Pass `entities` to redact a combined rule + model span list. Overlaps are
 * resolved again so a caller's list cannot splice the string twice.
 */
export function deidentify(text, method, entities) {
    const spans = resolveOverlaps(entities ?? detectEntities(text));
    let out = "";
    let cursor = 0;
    for (const entity of spans) {
        if (entity.start < cursor || entity.start > text.length)
            continue;
        const end = Math.min(entity.end, text.length);
        out += text.slice(cursor, entity.start);
        out += render(method, entity);
        cursor = end;
    }
    out += text.slice(cursor);
    return out;
}
