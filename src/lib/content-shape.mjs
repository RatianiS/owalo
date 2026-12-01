// The shape of the shop's text about one product, and the check every text passes before it is stored in
// the database — whoever wrote it: `npm run content:set` (scripts/set-content.mjs) or the admin panel
// (src/lib/admin/content.ts).
//
// Plain JavaScript on purpose: the scripts run on Node as they are, without TypeScript, and the site imports
// the very same file (its types are in content-shape.d.mts). The shape itself is `ProductContent` in
// src/lib/content.ts — an entry of src/data/product-content.json.

const LOCALES = ["ka", "en"];

/** The sides a dimension can name; each in inches, as Owala gives them. */
const AXES = ["width", "height", "depth", "length", "diameter"];

/** The longest a text of each kind may be, in characters. */
const LIMITS = { tagline: 200, description: 2500, line: 600, label: 120, answer: 1500 };

/** As many entries as a list may have. */
const MAX_ENTRIES = 40;

const FIELDS = ["tagline", "description", "features", "dimensions", "specs", "care", "notes", "faq"];

class Problem extends Error {
  constructor(path, problem) {
    super(`${path}: ${problem}`);
    this.path = path;
    this.problem = problem;
  }
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** A text in both languages, trimmed: `{ ka, en }`, neither empty. */
function bilingual(value, path, max) {
  if (value === undefined) throw new Problem(path, "missing");
  if (!isObject(value)) throw new Problem(path, "type");
  for (const key of Object.keys(value)) if (!LOCALES.includes(key)) throw new Problem(`${path}.${key}`, "unknown");
  const text = {};
  for (const locale of LOCALES) {
    if (typeof value[locale] !== "string") throw new Problem(`${path}.${locale}`, value[locale] === undefined ? "missing" : "type");
    text[locale] = value[locale].replace(/[ \t]+/g, " ").trim();
    if (!text[locale]) throw new Problem(`${path}.${locale}`, "empty");
    if (text[locale].length > max) throw new Problem(`${path}.${locale}`, "tooLong");
  }
  return text;
}

/** A list, each entry cleaned by `entry`; a list that is missing is an empty one. */
function list(value, path, entry) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Problem(path, "type");
  if (value.length > MAX_ENTRIES) throw new Problem(path, "tooLong");
  return value.map((item, index) => entry(item, `${path}[${index}]`));
}

/** An object of exactly the named keys. */
function only(value, path, keys) {
  if (!isObject(value)) throw new Problem(path, "type");
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw new Problem(`${path}.${key}`, "unknown");
  return value;
}

function dimension(value, path) {
  const given = only(value, path, ["label", ...AXES]);
  const clean = { label: bilingual(given.label, `${path}.label`, LIMITS.label) };
  for (const axis of AXES) {
    if (given[axis] === undefined) continue;
    if (typeof given[axis] !== "number" || !Number.isFinite(given[axis]) || given[axis] <= 0 || given[axis] > 1000) throw new Problem(`${path}.${axis}`, "type");
    clean[axis] = given[axis];
  }
  // A dimension that measures nothing is a label without a meaning.
  if (Object.keys(clean).length === 1) throw new Problem(path, "noSide");
  return clean;
}

/**
 * A product's text, checked and tidied: every text trimmed, the fields in their usual order, the lists a
 * product need not have left out where they are empty. Returns `{ content }` — or `{ error }`, naming the
 * first thing that is wrong and where.
 *
 * @param {unknown} value
 */
export function cleanContent(value) {
  try {
    const given = only(value, "text", FIELDS);
    const content = {
      tagline: bilingual(given.tagline, "tagline", LIMITS.tagline),
      description: bilingual(given.description, "description", LIMITS.description),
      // Always there, if only as an empty list: a special edition has no features of its own — its models have.
      features: list(given.features, "features", (item, path) => bilingual(item, path, LIMITS.line)),
    };

    const dimensions = list(given.dimensions, "dimensions", dimension);
    const specs = list(given.specs, "specs", (item, path) => {
      const row = only(item, path, ["name", "value"]);
      return { name: bilingual(row.name, `${path}.name`, LIMITS.label), value: bilingual(row.value, `${path}.value`, LIMITS.line) };
    });
    const care = list(given.care, "care", (item, path) => bilingual(item, path, LIMITS.line));
    const notes = list(given.notes, "notes", (item, path) => bilingual(item, path, LIMITS.line));
    const faq = list(given.faq, "faq", (item, path) => {
      const entry = only(item, path, ["question", "answer"]);
      return { question: bilingual(entry.question, `${path}.question`, LIMITS.line), answer: bilingual(entry.answer, `${path}.answer`, LIMITS.answer) };
    });

    if (dimensions.length > 0) content.dimensions = dimensions;
    if (specs.length > 0) content.specs = specs;
    if (care.length > 0) content.care = care;
    if (notes.length > 0) content.notes = notes;
    if (faq.length > 0) content.faq = faq;
    return { content };
  } catch (error) {
    if (error instanceof Problem) return { error: { path: error.path, problem: error.problem } };
    throw error;
  }
}

const PROBLEMS = {
  missing: "is missing",
  type: "is not of the kind it has to be",
  empty: "is empty",
  tooLong: "is too long",
  unknown: "is no field of a product's text",
  noSide: "names no side: give at least one of width, height, depth, length, diameter (in inches)",
};

/** A problem in words, for the terminal: "features[2].en is empty". */
export function describeProblem({ path, problem }) {
  return `${path} ${PROBLEMS[problem] ?? problem}`;
}

/** A product's handle as the catalogue writes them. */
export function isHandle(value) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,80}$/.test(value);
}
