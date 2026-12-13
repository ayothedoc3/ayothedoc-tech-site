// SPDX-License-Identifier: Apache-2.0
import { parseDate } from "./dates.js";
import { resolveOverlaps } from "./overlaps.js";
const STOP = new Set([
    "a", "an", "the", "and", "or", "of", "for", "to", "in", "on", "at", "by", "with", "from",
    "after", "before", "during", "without", "was", "were", "is", "are", "be", "been", "being",
    "has", "have", "had", "having", "his", "her", "their", "she", "he", "they", "them", "this",
    "that", "these", "those", "not", "no", "nil", "none", "known", "unknown", "number",
    "patient", "stable", "improved", "unwell", "reviewed", "admitted", "discharged", "booked",
    "scheduled", "given", "started", "continued", "stopped", "prescribed", "diagnosis", "history",
    "presenting", "complaint", "examination", "assessment", "plan", "impression", "recommendation",
    "fever", "cough", "pain", "headache", "malaria", "diabetes", "hypertension", "clinic",
    "hospital", "ward", "medical", "general", "outpatient", "emergency", "department", "unit",
    "bed", "today", "yesterday", "tomorrow", "morning", "evening", "night", "year", "years",
    "old", "day", "days", "week", "weeks", "month", "months", "male", "female", "adult", "child",
    "infant", "type", "chronic", "acute", "severe", "mild", "moderate", "left", "right",
    "bilateral", "new", "case", "note", "summary", "report", "above", "below", "normal",
    "abnormal", "positive", "negative", "oral", "daily", "weekly", "bd", "tds", "prn", "nocte",
    "phone", "email", "address", "date", "birth", "dob", "mrn", "ssn", "nhis", "nin", "bvn",
    "fax", "mobile", "gsm", "whatsapp", "tel", "sex", "gender", "postal", "postcode", "zip",
    "occupation", "married", "single", "nigerian", "nigeria", "university", "teaching", "centre",
    "center", "federal", "national", "state", "specialist", "laboratory", "pharmacy", "radiology",
    "records", "asked", "about", "discharge", "told", "wait", "slept", "output", "round",
    "folder", "card", "file", "age", "member", "insurance", "record",
]);
const HONORIFICS = [
    "Professor", "Doctor", "Alhaja", "Alhaji", "Mallam", "Pastor", "Chief", "Hajia",
    "Nurse", "Miss", "Prof", "Dame", "Engr", "Barr", "Mrs", "Sir", "Dr", "Mr", "Ms",
];
const COLON_LABELS = [
    "Patient's name", "Next of kin", "House officer", "Patient name", "Consultant",
    "Registrar", "Informant", "Physician", "Attending", "Guardian", "Relative",
    "Daughter", "Husband", "Midwife", "Mother", "Father", "Surgeon", "Provider",
    "Patient", "Officer", "Doctor", "Member", "Child", "Nurse", "Wife", "Name", "NOK", "Son", "Pt",
];
const PHRASE_LABELS = [
    "Under the care of", "Admitted under", "Reviewed by", "Referred by", "Clerked by",
    "Signed by", "Seen by",
];
const MRN_LABELS = [
    "Medical Record Number", "Medical Record No", "Hospital Number", "Medical Record",
    "Folder Number", "Hospital No", "Record No", "Folder No", "File No", "Card No",
    "Unit No", "Hosp No", "Folder", "Card", "File", "MRN",
];
const ID_LABELS = [
    "National Identification Number", "Insurance ID", "NHIS Number", "Member ID",
    "Policy No", "Policy ID", "Account No", "NIN Number", "NHIS No", "NHIS ID",
    "Member No", "NIN No", "Account", "Policy", "NHIS", "Acct", "BVN", "NIN", "NPI", "DEA",
];
const PHONE_LABELS = ["WhatsApp", "Telephone", "Mobile", "Phone", "Cell", "Fax", "GSM", "Tel"];
const ZIP_LABELS = ["Postal Code", "Post code", "Postcode", "Zip Code", "ZIP", "Zip"];
const LONG_SUFFIXES = [
    "Street", "Avenue", "Road", "Close", "Crescent", "Lane", "Drive", "Boulevard",
    "Layout", "Estate", "Terrace", "Way",
];
const SHORT_SUFFIXES = ["St", "Ave", "Rd", "Ln", "Blvd", "Cres"];
const MONTH_NAMES = [
    "September", "January", "February", "October", "November", "December", "August",
    "March", "April", "June", "July", "Sept", "Jan", "Feb", "Mar", "Apr", "May",
    "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const NAME_TOKEN = String.raw `(?:[A-Z][A-Za-z'’.-]*[A-Za-z]|[A-Z]\.?)`;
const NAME_SEQ = `${NAME_TOKEN}(?:[ \\t]+${NAME_TOKEN}){0,3}`;
const ORDINAL = String.raw `(?:[sS][tT]|[nN][dD]|[rR][dD]|[tT][hH])`;
function ciCore(word) {
    let out = "";
    for (const char of word) {
        if (char === "'")
            out += "['’]";
        else if (/[A-Za-z]/.test(char))
            out += `[${char.toUpperCase()}${char.toLowerCase()}]`;
        else
            out += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    return out;
}
function ciToken(word) {
    const bare = word.replace(/\./g, "");
    const core = ciCore(bare);
    if (/^no$/i.test(bare))
        return `${core}(?:\\.(?=[ \\t:#.-])|\\b)`;
    return `${core}\\b`;
}
function ciPhrase(phrase) {
    return phrase.split(/\s+/).map(ciToken).join("[ \\t]+");
}
function longestFirst(phrases) {
    return phrases
        .slice()
        .sort((a, b) => b.length - a.length)
        .map(ciPhrase)
        .join("|");
}
function collect(text, expression, label, group, normalise) {
    const flags = expression.flags.includes("g") ? expression.flags : `${expression.flags}g`;
    const copy = new RegExp(expression.source, flags);
    const entities = [];
    for (const match of text.matchAll(copy)) {
        const index = match.index;
        if (index === undefined)
            continue;
        const full = match[0];
        const raw = group > 0 ? match[group] : full;
        if (raw === undefined)
            continue;
        const found = normalise(raw);
        if (!found)
            continue;
        const rawOffset = group > 0 ? full.indexOf(raw) : 0;
        if (rawOffset < 0)
            continue;
        const start = index + rawOffset + found.offset;
        const end = start + found.value.length;
        if (text.slice(start, end) !== found.value)
            continue;
        entities.push({ start, end, label, text: found.value });
    }
    return entities;
}
function locate(raw, value) {
    const offset = raw.indexOf(value);
    if (offset < 0 || !value)
        return null;
    return { value, offset };
}
function digitCount(value) {
    return value.replace(/\D/g, "").length;
}
function matchEmails(text) {
    return collect(text, /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "EMAIL", 0, (raw) => locate(raw, raw));
}
function matchSsns(text) {
    return collect(text, /\b\d{3}-\d{2}-\d{4}\b/g, "SSN", 0, (raw) => locate(raw, raw));
}
function tidyPhone(raw) {
    const value = raw.trim().replace(/[.,;]+$/g, "");
    const digits = digitCount(value);
    if (digits < 10 || digits > 15)
        return null;
    if (parseDate(value))
        return null;
    return locate(raw, value);
}
function matchPhones(text) {
    const patterns = [
        { expression: /\+234[ \t.-]?(?:\(0\)[ \t.-]?)?0?[789]\d{2}[ \t.-]?\d{3}[ \t.-]?\d{4}\b/g, group: 0 },
        { expression: /\b0[789]\d{2}[ \t.-]?\d{3}[ \t.-]?\d{4}\b/g, group: 0 },
        { expression: /\b020[ \t.-]?\d{4}[ \t.-]?\d{4}\b/g, group: 0 },
        { expression: /(?:\+?1[ \t.-])?(?:\(\d{3}\)[ \t.-]?|\b\d{3}[ \t.-])\d{3}[ \t.-]\d{4}\b/g, group: 0 },
        {
            expression: new RegExp(`${labelHead(PHONE_LABELS)}[ \\t]*[:#.-]?[ \\t]*(\\+?\\(?\\d[\\d \\t().-]{8,20}\\d)`, "g"),
            group: 1,
        },
    ];
    return patterns.flatMap((pattern) => collect(text, pattern.expression, "PHONE", pattern.group, tidyPhone));
}
function labelHead(labels) {
    return `\\b(?:${longestFirst(labels)})`;
}
function clipIdentifier(raw) {
    const parts = raw.trim().split(/[ \t]+/);
    const kept = [];
    for (const part of parts) {
        const bare = part.replace(/[.,;:]+$/g, "");
        if (!bare)
            continue;
        if (!/\d/.test(bare)) {
            if (kept.length === 0)
                return null;
            break;
        }
        kept.push(bare);
    }
    return kept.join(" ") || null;
}
function tidyIdentifier(raw, minDigits) {
    const clipped = clipIdentifier(raw);
    if (!clipped)
        return null;
    if (digitCount(clipped) < minDigits)
        return null;
    if (/^(?:19|20)\d{2}$/.test(clipped))
        return null;
    if (!/[A-Za-z]/.test(clipped) && parseDate(clipped))
        return null;
    return locate(raw, clipped);
}
function matchLabeledIds(text, labels, label, minDigits) {
    const expression = new RegExp(`${labelHead(labels)}[ \\t]*[:#.-]?[ \\t]*([A-Za-z0-9](?:[A-Za-z0-9/-]|[ \\t](?=[A-Za-z0-9])){3,})`, "g");
    return collect(text, expression, label, 1, (raw) => tidyIdentifier(raw, minDigits));
}
function matchDates(text) {
    const month = [...MONTH_NAMES].sort((a, b) => b.length - a.length).map(ciCore).join("|");
    const patterns = [
        /\b\d{4}-\d{2}-\d{2}\b/g,
        /\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/g,
        new RegExp(String.raw `\b\d{1,2}(?:${ORDINAL})?[ \t]+(?:${month})\.?[ \t]*,?[ \t]+\d{4}\b`, "g"),
        new RegExp(String.raw `\b(?:${month})\.?[ \t]+\d{1,2}(?:${ORDINAL})?,?[ \t]+\d{4}\b`, "g"),
    ];
    return patterns.flatMap((expression) => collect(text, expression, "DATE", 0, (raw) => (parseDate(raw) ? locate(raw, raw) : null)));
}
function matchZips(text) {
    const labeled = new RegExp(`${labelHead(ZIP_LABELS)}[ \\t]*[:#.-]?[ \\t]*(\\d{6}|\\d{5}-\\d{4}|\\d{5})\\b`, "g");
    return [
        ...collect(text, labeled, "ZIP", 1, (raw) => locate(raw, raw)),
        ...collect(text, /\b\d{5}-\d{4}\b/g, "ZIP", 0, (raw) => locate(raw, raw)),
    ];
}
const SUFFIX_ALT = (() => {
    const parts = new Set();
    for (const suffix of LONG_SUFFIXES) {
        parts.add(suffix);
        parts.add(suffix.toUpperCase());
    }
    for (const suffix of SHORT_SUFFIXES)
        parts.add(suffix);
    return [...parts].sort((a, b) => b.length - a.length).join("|");
})();
const BAD_ADDRESS_START = /^(?:She|He|The|Patient|Her|His|Next|Phone|Tel|Mobile|Email|DOB|This|That|There|They|Please|Reviewed|Admitted|Discharged|Started|Given|With|And|But|For|Was|Has|Had|On|At|In|A)$/i;
function bareNumberSuffix(value) {
    return new RegExp(String.raw `^\d{1,5}[A-Za-z]?\s+(?:${SUFFIX_ALT})\.?$`, "i").test(value);
}
function acceptableAddress(value) {
    if (value.length < 8)
        return false;
    if (/^(?:n\/?a|nil|none|not stated|unknown|same|not available|—|-)$/i.test(value))
        return false;
    const hasStreet = new RegExp(String.raw `\b(?:${SUFFIX_ALT})\b`).test(value);
    return /\d/.test(value) || hasStreet || value.includes(",");
}
function tidyAddress(raw) {
    // Shrink a window over the source. Rebuilding the address with normalised
    // commas made "Road,Akure" unfindable, so the span is always a raw slice.
    let start = 0;
    let end = raw.length;
    const slice = () => raw.slice(start, end);
    const trimEdges = () => {
        while (start < end && /[ \t]/.test(raw.charAt(start)))
            start += 1;
        while (end > start && /[ \t]/.test(raw.charAt(end - 1)))
            end -= 1;
    };
    trimEdges();
    const doubleSpace = slice().search(/\s{2,}/);
    if (doubleSpace !== -1)
        end = start + doubleSpace;
    trimEdges();
    const field = slice().search(/\s+(?=(?:Phone|Tel|Telephone|Mobile|Email|E-mail|DOB|Sex|Gender|NHIS|NIN|MRN|WhatsApp|GSM|Date of birth)\b)/i);
    if (field !== -1)
        end = start + field;
    trimEdges();
    // A sentence boundary ends the address: a full stop followed by whitespace
    // and a capitalised word that starts the next sentence or clause
    // ("... Ikeja. Seen on ..."). Abbreviations such as "No." and "St." are
    // not boundaries.
    for (const boundary of slice().matchAll(/\.[ \t]+(?=[A-Z])/g)) {
        const at = boundary.index;
        const before = slice().slice(0, at + 1);
        if (/(?:^|[\s,(])(?:No|Nos|St|Ave|Rd|Dr|Blk|Apt|Mt)\.$/i.test(before))
            continue;
        end = start + at;
        break;
    }
    trimEdges();
    // A date later in the same span belongs to the date rule, not the address
    // ("Address: 5 Broad Street, Lagos, 03/11/2026"). A leading house number is
    // never a date because dates need a separator or a month name.
    const monthAlt = [...MONTH_NAMES].sort((a, b) => b.length - a.length).map(ciCore).join("|");
    const dateInSpan = new RegExp(String.raw `\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}(?:${ORDINAL})?[ \t]+(?:${monthAlt})\b|(?:${monthAlt})\.?[ \t]+\d{1,2}(?:${ORDINAL})?\b)`).exec(slice());
    if (dateInSpan && dateInSpan.index > 0)
        end = start + dateInSpan.index;
    trimEdges();
    // A month name after a comma is read as the start of a month-first date
    // ("5 Broad Street, Lagos, November 3, 2026"), whose day and year fall
    // outside the address match.
    const trailingMonth = new RegExp(`,[ \\t]*(?:${monthAlt})\\.?$`).exec(slice());
    if (trailingMonth && trailingMonth.index > 0)
        end = start + trailingMonth.index;
    trimEdges();
    while (end > start && /[.,;]/.test(raw.charAt(end - 1)))
        end -= 1;
    trimEdges();
    for (;;) {
        const current = slice();
        const comma = current.lastIndexOf(",");
        if (comma < 0)
            break;
        const firstWord = current.slice(comma + 1).trim().split(/\s+/)[0] ?? "";
        if (!firstWord || !BAD_ADDRESS_START.test(firstWord))
            break;
        end = start + comma;
        trimEdges();
        while (end > start && /[.,;]/.test(raw.charAt(end - 1)))
            end -= 1;
        trimEdges();
    }
    const value = slice();
    if (!acceptableAddress(value) || bareNumberSuffix(value))
        return null;
    return { value, offset: start };
}
function matchAddresses(text) {
    const word = String.raw `[A-Z][A-Za-z'’.-]*`;
    const prefix = ["No", "Plot", "Block", "Blk", "Flat"].map(ciCore).join("|");
    const inline = new RegExp(String.raw `\b(?:(?:${prefix})\.?[ \t]+)?\d{1,5}[A-Za-z]?(?:[ \t]*,[ \t]*|[ \t]+)(?:${word}[ \t]+){0,6}(?:${SUFFIX_ALT})\b(?:[ \t]*,[ \t]*${word}(?:[ \t]+${word}){0,2}){0,3}`, "g");
    const labeled = new RegExp(`${labelHead(["Address"])}[ \\t]*[:\\-][ \\t]*([^\\n]+)`, "g");
    return [
        ...collect(text, labeled, "ADDRESS", 1, tidyAddress),
        ...collect(text, inline, "ADDRESS", 0, tidyAddress),
    ];
}
const HONORIFIC_ALT = longestFirst(HONORIFICS);
const honorificPrefix = new RegExp(`^(?:(?:${HONORIFIC_ALT})\\.?[ \\t]+)`);
function isInitial(token) {
    return /^[A-Z]\.?$/.test(token);
}
function plausibleName(span) {
    const honorific = span.match(honorificPrefix)?.[0] ?? "";
    const tokens = span.slice(honorific.length).split(/[ \t]+/).filter(Boolean);
    const only = tokens[0];
    if (!only || tokens.some((token) => !isInitial(token) && STOP.has(token.replace(/[.,;:]+$/g, "").toLowerCase())))
        return false;
    if (tokens.length >= 2)
        return true;
    if (honorific)
        return (only.match(/[A-Za-z]/g) ?? []).length >= 2;
    return /^[A-Z]{3,}$/.test(only);
}
function clipName(raw) {
    const lead = raw.search(/\S/);
    if (lead < 0)
        return null;
    const body = raw.slice(lead).replace(/[ \t]+$/g, "");
    const honorific = body.match(honorificPrefix)?.[0] ?? "";
    let index = honorific.length;
    let kept = 0;
    let end = honorific.length;
    while (kept < 4 && index < body.length) {
        const gap = /^[ \t]+/.exec(body.slice(index));
        const gapLength = gap?.[0].length ?? 0;
        if (kept > 0 && gapLength === 0)
            break;
        const start = index + gapLength;
        const token = /^\S+/.exec(body.slice(start))?.[0];
        if (!token)
            break;
        const initial = isInitial(token);
        const core = initial ? token.replace(/[,;:]+$/g, "") : token.replace(/[.,;:]+$/g, "");
        if (!core || (!initial && STOP.has(core.toLowerCase())))
            break;
        kept += 1;
        end = start + core.length;
        index = start + token.length;
    }
    if (kept === 0)
        return null;
    const name = body.slice(0, end);
    if (!plausibleName(name) || raw.slice(lead, lead + name.length) !== name)
        return null;
    return { value: name, offset: lead };
}
function matchNames(text) {
    const colon = longestFirst(COLON_LABELS);
    const phrase = longestFirst(PHRASE_LABELS);
    const labeled = new RegExp(`\\b(?:(?:${colon})[ \\t]*[:\\-][ \\t]*|(?:${phrase})[ \\t]*[:\\-]?[ \\t]+)((?:(?:${HONORIFIC_ALT})\\.?[ \\t]+)?${NAME_SEQ})`, "g");
    const titled = new RegExp(`\\b((?:${HONORIFIC_ALT})\\.?[ \\t]+${NAME_SEQ})`, "g");
    return [
        ...collect(text, labeled, "NAME", 1, clipName),
        ...collect(text, titled, "NAME", 1, clipName),
    ];
}
export function detectEntities(text) {
    return resolveOverlaps([
        ...matchEmails(text),
        ...matchSsns(text),
        ...matchLabeledIds(text, MRN_LABELS, "MRN", 4),
        ...matchLabeledIds(text, ID_LABELS, "ID", 4),
        ...matchPhones(text),
        ...matchDates(text),
        ...matchZips(text),
        ...matchAddresses(text),
        ...matchNames(text),
    ]);
}
