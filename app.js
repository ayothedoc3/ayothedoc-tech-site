import { NIGERIAN_SAMPLE, SAMPLE_NOTE, detectEntities, deidentify, mergeTokenEntities, resolveOverlaps } from "./engine/index.js"

const $ = (s) => document.querySelector(s)
const input = $("#input"), output = $("#output"), counts = $("#counts"), modelStatus = $("#model-status")
const methodButtons = [...document.querySelectorAll("[data-method]")]
let method = "mask"
let pipe = null
let pendingModel = []
let timer = 0

function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") }

function render() {
  const text = input.value
  const entities = resolveOverlaps([...detectEntities(text), ...pendingModel])
  // Build the output piece by piece so rewritten spans can be highlighted.
  let html = "", cursor = 0
  for (const e of entities) {
    if (e.start < cursor || e.start > text.length) continue
    const end = Math.min(e.end, text.length)
    const repl = deidentify(e.text, method, [{ ...e, start: 0, end: e.text.length }])
    html += esc(text.slice(cursor, e.start)) + "<mark>" + esc(repl) + "</mark>"
    cursor = end
  }
  html += esc(text.slice(cursor))
  output.innerHTML = html || " "
  const tally = new Map()
  for (const e of entities) tally.set(e.label, (tally.get(e.label) ?? 0) + 1)
  const chips = [...tally.entries()].map(([l, n]) => '<span class="chip">' + l + " " + n + "</span>").join("")
  const noun = entities.length === 1 ? "identifier" : "identifiers"
  counts.innerHTML = "<strong>" + entities.length + " " + noun + " marked.</strong> " + (chips || "No identifiers detected by the rules.")
  output.dataset.plain = deidentify(text, method, entities)
}

async function runModel() {
  if (!pipe) { pendingModel = []; render(); return }
  const text = input.value
  try {
    const raw = await pipe(text)
    if (input.value !== text) return
    pendingModel = mergeTokenEntities(Array.isArray(raw) ? raw : [], text)
  } catch (error) {
    pendingModel = []
    modelStatus.textContent = "Model error: " + String(error?.message || error).slice(0, 180)
  }
  render()
}

input.addEventListener("input", () => {
  pendingModel = []
  render()
  if (!pipe) return
  clearTimeout(timer)
  timer = setTimeout(runModel, 400)
})

for (const b of methodButtons) {
  b.addEventListener("click", () => {
    method = b.dataset.method
    for (const o of methodButtons) o.setAttribute("aria-pressed", String(o === b))
    render()
  })
}

function load(text) { input.value = text; pendingModel = []; render(); if (pipe) runModel() }
$("#sample").addEventListener("click", () => load(NIGERIAN_SAMPLE))
$("#us-sample").addEventListener("click", () => load(SAMPLE_NOTE))
$("#clear").addEventListener("click", () => { input.value = ""; pendingModel = []; render() })
$("#copy").addEventListener("click", async (ev) => {
  try { await navigator.clipboard.writeText(output.dataset.plain ?? output.textContent); ev.target.textContent = "Copied"; setTimeout(() => (ev.target.textContent = "Copy output"), 1500) } catch { /* clipboard may be blocked */ }
})

$("#model").addEventListener("click", async () => {
  if (pipe) return
  modelStatus.textContent = "Loading the name model. This downloads library and weights; it does not upload the note."
  try {
    const tf = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1")
    tf.env.allowLocalModels = false
    pipe = await tf.pipeline("token-classification", "Xenova/bert-base-NER", { dtype: "q8" })
    modelStatus.textContent = "Local name model is on. It can both find names and mark the wrong words."
    await runModel()
  } catch (error) {
    modelStatus.textContent = "Model unavailable: " + String(error?.message || error).slice(0, 180)
  }
})

input.value = NIGERIAN_SAMPLE
render()
