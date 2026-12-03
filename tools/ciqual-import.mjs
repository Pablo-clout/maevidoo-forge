#!/usr/bin/env node
// Writes the food table the nutrition API reads (backend/src/main/resources/nutrition/ciqual-2025.csv)
// from the Ciqual 2025 workbook published by Anses (tools/data/ciqual-2025.xlsx, licence Etalab 2.0).
//
//   node tools/ciqual-import.mjs
//
// Node built-ins only: an .xlsx is a zip of XML files, read here through its central directory
// and zlib.inflateRawSync. One line per food of the first sheet, in the workbook's order: code, name
// (line breaks replaced by a space) and the 8 values per 100 g the API uses. A value keeps its Ciqual
// marker (`-` no value, `traces`, `< x`); only the decimal comma becomes a point. Run twice, it writes
// the same bytes (no date, no machine detail in the output).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'tools/data/ciqual-2025.xlsx');
const TARGET = join(ROOT, 'backend/src/main/resources/nutrition/ciqual-2025.csv');

/** Columns kept, by their letter in the sheet, in the order of the CSV header. */
const COLUMNS = [
  ['code', 'G'],            // alim_code
  ['name', 'H'],            // alim_nom_fr
  ['energyKcal', 'K'],      // Energie, Règlement UE N° 1169/2011 (kcal/100 g)
  ['protein', 'O'],         // Protéines, N x facteur de Jones (g/100 g)
  ['carbohydrates', 'Q'],   // Glucides (g/100 g)
  ['sugars', 'S'],          // Sucres (g/100 g)
  ['fat', 'R'],             // Lipides (g/100 g)
  ['saturatedFat', 'AF'],   // AG saturés (g/100 g)
  ['fibre', 'AA'],          // Fibres alimentaires (g/100 g)
  ['salt', 'AX'],           // Sel chlorure de sodium (g/100 g)
];
/** Header cell expected above each kept column (folded start), so that a moved column fails loudly. */
const EXPECTED_HEADERS = {
  G: 'alim_code', H: 'alim_nom_fr', K: 'energie, reglement ue n° 1169 2011 (kcal 100 g)',
  O: 'proteines, n x facteur de jones', Q: 'glucides', S: 'sucres', R: 'lipides', AF: 'ag satures',
  AA: 'fibres alimentaires', AX: 'sel chlorure de sodium',
};
const CODE = /^\d+$/;
const VALUE = /^(-|traces|< \d+(\.\d+)?|\d+(\.\d+)?)$/;

// ---- zip ----------------------------------------------------------------------------------------

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const STORED = 0;
const DEFLATED = 8;

/** The entries of a zip file, by name: a function that returns the uncompressed bytes of one. */
function readZip(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 22 - 0xffff); i--) {
    if (buffer.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('not a zip file (no end of central directory)');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (buffer.readUInt32LE(offset) !== CENTRAL_SIGNATURE) throw new Error('broken zip central directory');
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    entries.set(name, { method, compressedSize, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return (name) => {
    const entry = entries.get(name);
    if (!entry) throw new Error(`missing in the workbook: ${name}`);
    const local = entry.localOffset;
    if (buffer.readUInt32LE(local) !== LOCAL_SIGNATURE) throw new Error(`broken zip entry: ${name}`);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const data = buffer.subarray(start, start + entry.compressedSize);
    if (entry.method === STORED) return data;
    if (entry.method === DEFLATED) return inflateRawSync(data);
    throw new Error(`unsupported zip compression ${entry.method}: ${name}`);
  };
}

// ---- xml ----------------------------------------------------------------------------------------

const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

function decode(text) {
  return text
    .replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (_, e) =>
      e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e])
    // OOXML escapes some characters as _xHHHH_ (a carriage return is _x000D_).
    .replace(/_x([0-9a-fA-F]{4})_/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

/** The text of the <t> runs of an XML fragment, phonetic runs left out. */
function runs(xml) {
  const text = [];
  for (const m of xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g)) {
    text.push(decode(m[1] ?? ''));
  }
  return text.join('');
}

function attribute(attributes, name) {
  const m = attributes.match(new RegExp(`\\b${name}="([^"]*)"`));
  return m ? decode(m[1]) : null;
}

/** Path of the first sheet of the workbook, through workbook.xml and its relationships. */
function firstSheetPath(entry) {
  const workbook = entry('xl/workbook.xml').toString('utf8');
  const sheet = workbook.match(/<sheet\b([^>]*)\/?>/);
  if (!sheet) throw new Error('no sheet in the workbook');
  const id = attribute(sheet[1], 'r:id');
  const rels = entry('xl/_rels/workbook.xml.rels').toString('utf8');
  for (const m of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    if (attribute(m[1], 'Id') === id) {
      const target = attribute(m[1], 'Target');
      return target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    }
  }
  throw new Error(`no relationship ${id} for the first sheet`);
}

/** Rows of a sheet: for each row, a map column letter → cell text. */
function readRows(sheetXml, sharedStrings) {
  const rows = [];
  for (const row of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = new Map();
    for (const cell of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attribute(cell[1], 'r');
      const type = attribute(cell[1], 't');
      const body = cell[2] ?? '';
      let text;
      if (type === 'inlineStr') {
        text = runs(body);
      } else {
        const v = body.match(/<v>([\s\S]*?)<\/v>/);
        if (!v) continue;
        text = type === 's' ? sharedStrings[Number(v[1])] : decode(v[1]);
      }
      cells.set(ref.replace(/\d+$/, ''), text);
    }
    rows.push(cells);
  }
  return rows;
}

// ---- table --------------------------------------------------------------------------------------

function fold(text) {
  return text.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** A value as written in the CSV: spaces reduced, decimal comma → point; anything unexpected stops the import. */
function value(raw, where) {
  const text = (raw ?? '').replace(/\s+/g, ' ').trim().replace(/(\d),(\d)/g, '$1.$2').replace(/^<(?=\d)/, '< ');
  if (!VALUE.test(text)) throw new Error(`unexpected value ${JSON.stringify(raw)} at ${where}`);
  return text;
}

function csvField(text) {
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function main() {
  const entry = readZip(readFileSync(SOURCE));
  const sharedStrings = [...entry('xl/sharedStrings.xml').toString('utf8').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)]
    .map((m) => runs(m[1]));
  const [header, ...foods] = readRows(entry(firstSheetPath(entry)).toString('utf8'), sharedStrings);

  for (const [, letter] of COLUMNS) {
    const found = fold(header.get(letter) ?? '');
    if (!found.startsWith(EXPECTED_HEADERS[letter])) {
      throw new Error(`column ${letter}: expected "${EXPECTED_HEADERS[letter]}…", found "${found}"`);
    }
  }

  const lines = [COLUMNS.map(([name]) => name).join(',')];
  const codes = new Set();
  for (const [index, cells] of foods.entries()) {
    const where = `row ${index + 2}`;
    const code = (cells.get('G') ?? '').trim();
    if (!CODE.test(code)) throw new Error(`unexpected food code ${JSON.stringify(code)} at ${where}`);
    if (codes.has(code)) throw new Error(`food code ${code} twice (${where})`);
    codes.add(code);
    const name = (cells.get('H') ?? '').replace(/\r\n|\r|\n/g, ' ').trim();
    if (!name) throw new Error(`food ${code} has no name (${where})`);
    const values = COLUMNS.slice(2).map(([field, letter]) => value(cells.get(letter), `${where}, ${field}`));
    lines.push([code, name, ...values].map(csvField).join(','));
  }

  mkdirSync(dirname(TARGET), { recursive: true });
  writeFileSync(TARGET, lines.join('\n') + '\n', 'utf8');
  console.log(`${relative(ROOT, TARGET)}: ${codes.size} foods`);
}

main();
