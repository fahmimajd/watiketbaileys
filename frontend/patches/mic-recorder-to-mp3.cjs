const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");

assert.equal(require("mic-recorder-to-mp3/package.json").version, "2.2.2", "Review the recorder patch before upgrading");
const file = require.resolve("mic-recorder-to-mp3");
const source = readFileSync(file, "utf8");
const names = "Lame|Presets|GainAnalysis|QuantizePVT|Quantize|Takehiro|Reservoir|MPEGMode|BitStream";
const assignment = `(${names}) = \\1_1;$`;

// Vite wraps the UMD bundle in strict mode, where implicit globals throw.
const matches = [...source.matchAll(new RegExp(`^(?:var )?${assignment}`, "gm"))];
assert.equal(new Set(matches.map(match => match[1])).size, 9, "Unexpected encoder bindings");
const patched = source.replace(new RegExp(`^${assignment}`, "gm"), "var $1 = $1_1;");
if (source !== patched) writeFileSync(file, patched);
