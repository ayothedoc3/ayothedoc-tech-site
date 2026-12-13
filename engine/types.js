// SPDX-License-Identifier: Apache-2.0
/** Identifier kinds this package can label. The set matches the website demo. */
export const PHI_LABELS = [
    "NAME",
    "DATE",
    "PHONE",
    "EMAIL",
    "ADDRESS",
    "MRN",
    "ID",
    "SSN",
    "ZIP",
];
export function isPhiLabel(value) {
    return PHI_LABELS.includes(value);
}
