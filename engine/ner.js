// SPDX-License-Identifier: Apache-2.0
var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
const NER_TO_PHI = {
    PER: "NAME",
    LOC: "ADDRESS",
};
function locate(text, word, cursor) {
    if (!word)
        return -1;
    let index = text.indexOf(word, cursor);
    if (index === -1)
        index = text.indexOf(word);
    if (index !== -1)
        return index;
    const haystack = text.toLowerCase();
    const needle = word.toLowerCase();
    index = haystack.indexOf(needle, cursor);
    if (index === -1)
        index = haystack.indexOf(needle);
    return index;
}
export function mergeTokenEntities(raw, text) {
    const groups = [];
    let current = null;
    for (const token of raw) {
        if ((token.score ?? 1) < 0.5) {
            current = null;
            continue;
        }
        const tag = token.entity ?? "";
        const type = tag.slice(2);
        const word = String(token.word ?? "");
        const isSubword = word.startsWith("##");
        if (current && (isSubword || (tag.startsWith("I") && current.type === type))) {
            current.tokens.push(word);
        }
        else {
            current = { type, tokens: [word] };
            groups.push(current);
        }
    }
    const entities = [];
    let cursor = 0;
    for (const group of groups) {
        const label = NER_TO_PHI[group.type];
        if (!label)
            continue;
        let word = "";
        for (const token of group.tokens) {
            if (token.startsWith("##"))
                word += token.slice(2);
            else
                word += (word ? " " : "") + token;
        }
        const start = locate(text, word, cursor);
        if (start < 0)
            continue;
        const surface = text.slice(start, start + word.length);
        entities.push({ start, end: start + word.length, label, text: surface });
        cursor = start + word.length;
    }
    return entities;
}
/**
 * Load Xenova/bert-base-NER with transformers.js, if that package is installed.
 * The model runs locally after the weights download. This function does not
 * upload the note. Prefer the regex engine when no network and no extra
 * dependency are acceptable. The English CoNLL model misses many Nigerian
 * names and can mark ordinary clinical words.
 */
export async function loadBrowserNameModel() {
    const specifier = "@huggingface/transformers";
    const transformers = (await import(__rewriteRelativeImportExtension(specifier)));
    transformers.env.allowLocalModels = false;
    const pipe = await transformers.pipeline("token-classification", "Xenova/bert-base-NER", { dtype: "q8" });
    return {
        async detect(text) {
            const raw = await pipe(text);
            return mergeTokenEntities(Array.isArray(raw) ? raw : [], text);
        },
    };
}
