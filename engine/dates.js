// SPDX-License-Identifier: Apache-2.0
const MONTHS = [
    ["september", 9],
    ["january", 1],
    ["february", 2],
    ["october", 10],
    ["november", 11],
    ["december", 12],
    ["august", 8],
    ["march", 3],
    ["april", 4],
    ["june", 6],
    ["july", 7],
    ["sept", 9],
    ["jan", 1],
    ["feb", 2],
    ["mar", 3],
    ["apr", 4],
    ["may", 5],
    ["jun", 6],
    ["jul", 7],
    ["aug", 8],
    ["sep", 9],
    ["oct", 10],
    ["nov", 11],
    ["dec", 12],
];
const ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function monthNumber(token) {
    const key = token.toLowerCase().replace(/\./g, "");
    for (const [name, value] of MONTHS) {
        if (key === name)
            return value;
    }
    return null;
}
/** Two-digit years use a fixed pivot so surrogate output does not depend on today's date. */
function expandYear(year) {
    if (year >= 100)
        return year;
    return year >= 50 ? 1900 + year : 2000 + year;
}
function isReal(year, month, day) {
    if (year < 1900 || year > 2100)
        return false;
    if (month < 1 || month > 12 || day < 1)
        return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
/**
 * Parse a single calendar date. Ambiguous numeric dates (both fields <= 12)
 * are read as day/month/year, which is the usual order in Nigerian notes.
 * A value such as 03/14/1968 is still read as month/day/year because 14 is
 * not a month.
 */
export function parseDate(value) {
    const text = value.trim();
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (iso?.[1] && iso[2] && iso[3]) {
        const year = Number(iso[1]);
        const month = Number(iso[2]);
        const day = Number(iso[3]);
        if (!isReal(year, month, day))
            return null;
        return { year, month, day, order: "ymd", style: "iso" };
    }
    const numeric = /^(\d{1,2})([./-])(\d{1,2})\2(\d{2}|\d{4})$/.exec(text);
    if (numeric?.[1] && numeric[2] && numeric[3] && numeric[4]) {
        const first = Number(numeric[1]);
        const second = Number(numeric[3]);
        const year = expandYear(Number(numeric[4]));
        let month;
        let day;
        let order;
        if (first > 12 && second <= 12) {
            day = first;
            month = second;
            order = "dmy";
        }
        else if (second > 12 && first <= 12) {
            month = first;
            day = second;
            order = "mdy";
        }
        else if (first <= 12 && second <= 12) {
            day = first;
            month = second;
            order = "dmy";
        }
        else {
            return null;
        }
        if (!isReal(year, month, day))
            return null;
        const style = numeric[2] === "." ? "dot" : numeric[2] === "-" ? "dash" : "slash";
        return { year, month, day, order, style };
    }
    const monthFirst = /^([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(text);
    if (monthFirst?.[1] && monthFirst[2] && monthFirst[3]) {
        const month = monthNumber(monthFirst[1]);
        const day = Number(monthFirst[2]);
        const year = Number(monthFirst[3]);
        if (month == null || !isReal(year, month, day))
            return null;
        return { year, month, day, order: "mdy", style: "month" };
    }
    const dayFirst = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?,?\s+(\d{4})$/i.exec(text);
    if (dayFirst?.[1] && dayFirst[2] && dayFirst[3]) {
        const day = Number(dayFirst[1]);
        const month = monthNumber(dayFirst[2]);
        const year = Number(dayFirst[3]);
        if (month == null || !isReal(year, month, day))
            return null;
        return { year, month, day, order: "dmy", style: "month" };
    }
    return null;
}
/**
 * Move a parsed date forward 17 days. This is a visible demo shift, not a
 * keyed Safe Harbor offset. Unparseable values become a fixed stand-in.
 */
export function shiftDate(value) {
    const parsed = parseDate(value);
    if (!parsed)
        return "01 Jan 2000";
    const shifted = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
    shifted.setUTCDate(shifted.getUTCDate() + 17);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth() + 1;
    const day = shifted.getUTCDate();
    const pad = (n) => String(n).padStart(2, "0");
    if (parsed.style === "iso")
        return `${year}-${pad(month)}-${pad(day)}`;
    const abbr = ABBR[month - 1];
    if (parsed.style === "month") {
        if (abbr === undefined)
            return "01 Jan 2000";
        return `${day} ${abbr} ${year}`;
    }
    const sep = parsed.style === "dot" ? "." : parsed.style === "dash" ? "-" : "/";
    const fields = parsed.order === "mdy" ? [month, day, year] : [day, month, year];
    return fields.map((part, index) => (index === 2 ? String(part) : pad(part))).join(sep);
}
