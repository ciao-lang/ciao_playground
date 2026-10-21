/**
 * @title Help from the manuals
 *
 * Completion of the names that the manuals define, and their
 * documentation, as the help of the Emacs mode does from the Info
 * manuals. The manuals of the site are indexed in
 * /playground/doc_index.json, which is generated when the site is put
 * together, from the index.json files that lpdoc writes in the
 * directory of each HTML manual (see site_doc_index in
 * ciao_playground.hooks.pl, and write_json_index/1 in lpdoc's
 * autodoc_html.pl). The documentation of an entry is read from its
 * manual page.
 */

/* global urlPREFIX */

// ---------------------------------------------------------------------------
// * The index

let index_promise = null;

/** The definitions in the manuals of the site (see index_entries), read
 *  once, when first needed; none if there is no index */
export function doc_index() {
  if (index_promise === null) {
    index_promise = fetch(urlPREFIX + '/playground/doc_index.json')
      .then((r) => r.ok ? r.json() : [])
      .then((manuals) => index_entries(manuals, urlPREFIX + '/ciao/build/doc'))
      .catch(() => []);
  }
  return index_promise;
}

/** The entries of the indices `manuals` of some manuals, each as
 *  {dir, index}, with the directory of the manual, as objects {name,
 *  arity, kind, module, url, head, from, manual}, with absolute URL,
 *  given the URL `base` of the directory of the manuals, and the manual
 *  named after its directory (e.g., lpdoc for lpdoc.html) */
export function index_entries(manuals, base) {
  const out = [];
  for (const { dir, index } of manuals) {
    const at = {};
    index.fields.forEach((f, i) => { at[f] = i; });
    const manual = dir.replace(/\.html$/, '');
    for (const e of index.entries) {
      out.push({ name: e[at.name], arity: e[at.arity] ?? null, kind: e[at.kind],
                 module: e[at.module], url: base + '/' + dir + '/' + e[at.url], head: e[at.head] ?? null,
                 from: e[at.from] ?? null, manual: manual });
    }
  }
  return out;
}

/** The kinds of definitions that are completed as names in the code */
export const code_kinds = ['pred', 'prop', 'regtype', 'decl'];

/** Before `b` in `entries_for`: those documented where they are
 *  defined, then those whose head is known, then in the order of the
 *  index */
function better(a, b) {
  if ((a.from === null) !== (b.from === null)) return a.from === null ? -1 : 1;
  if ((a.head === null) !== (b.head === null)) return a.head !== null ? -1 : 1;
  return 0;
}

/** The entries of `entries` for `name` and `arity` (all arities if it
 *  is null), the best first (see better) */
export function entries_for(entries, name, arity) {
  return entries.filter((e) => e.name === name && (arity === null || e.arity === arity))
    .map((e, i) => [e, i]).sort(([a, i], [b, j]) => better(a, b) || i - j).map(([e]) => e);
}

/** The definitions of code among `entries` whose name starts with
 *  `prefix`, one for each name, arity and kind (the best, see
 *  better), with the modules of the others in `also` */
export function completions(entries, prefix) {
  const by = new Map();
  for (const e of entries) {
    if (!code_kinds.includes(e.kind) || !e.name.startsWith(prefix)) continue;
    const k = e.name + '/' + e.arity + ' ' + e.kind;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(e);
  }
  return [...by.values()].map((es) => {
    const sorted = es.map((e, i) => [e, i]).sort(([a, i], [b, j]) => better(a, b) || i - j).map(([e]) => e);
    return { ...sorted[0], also: [...new Set(sorted.slice(1).map((e) => e.module))] };
  });
}

// ---------------------------------------------------------------------------
// * Heads and calls

/** The arguments in the head `head` of a definition, such as
 *  "append(Xs,Ys,Zs)", split at the commas of the top level; [] if it has
 *  none */
export function head_args(head) {
  const open = head.indexOf('(');
  if (open < 0 || !head.endsWith(')')) return [];
  const args = [];
  let depth = 0, start = open + 1;
  for (let i = start; i < head.length - 1; i++) {
    const c = head[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === ',' && depth === 0) { args.push(head.slice(start, i).trim()); start = i + 1; }
  }
  args.push(head.slice(start, head.length - 1).trim());
  return args;
}

/** What to insert for a definition, as a snippet: its name with the
 *  arguments of its head as placeholders, e.g.,
 *  append(${1:Xs}, ${2:Ys}, ${3:Zs}) (with numbered ones if the head is
 *  not known) */
export function call_snippet(name, arity, head) {
  if (arity === null || arity === 0) return name;
  let args = (head === null) ? [] : head_args(head);
  if (args.length !== arity) args = Array.from({ length: arity }, () => '');
  const esc = (s) => s.replace(/[$}\\]/g, (c) => '\\' + c);
  return name + '(' + args.map((a, i) => '${' + (i + 1) + (a === '' ? '' : ':' + esc(a)) + '}').join(', ') + ')';
}

/** The arity of a call to a name, given the `text` that follows the
 *  name: the number of its arguments if a parenthesis opens right
 *  after it, else 0; null if the call is not closed in the text */
export function call_arity(text) {
  if (!text.startsWith('(')) return 0;
  let depth = 0, args = 1, quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote !== null) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === "'" || c === '"' || c === '`') {
      if (c === "'" && i > 0 && text[i - 1] === '0') { i++; continue; } // (a character code, 0'c)
      quote = c;
    } else if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      depth--;
      if (depth === 0) return (i === 1) ? 0 : args;
    } else if (c === ',' && depth === 1) args++;
  }
  return null;
}

// ---------------------------------------------------------------------------
// * The documentation of an entry

const pages = new Map(); // (the manual pages read, by URL)

/** The manual page at `url` (without its fragment), parsed */
function page(url) {
  if (!pages.has(url)) {
    pages.set(url, fetch(url).then((r) => r.ok ? r.text() : '')
      .then((text) => new DOMParser().parseFromString(text, 'text/html'))
      .catch(() => null));
  }
  return pages.get(url);
}

/** The documentation of the entry `entry` in its manual page: the
 *  element with all of it (`block`, null if not found), the usages
 *  (`usages`, their heads), and the first sentence of its text (`text`).
 *  The links in the block are made absolute. */
export async function entry_doc(entry) {
  const [url, id] = entry.url.split('#');
  const doc = await page(url);
  if (doc === null) return { block: null, usages: [], text: '' };
  let block;
  if (id === undefined) { // (a library or a file: its page)
    block = doc.querySelector('.lpdoc-main') ?? doc.body;
  } else {
    const anchor = doc.getElementById(decodeURIComponent(id));
    block = anchor?.closest('.lpdoc-defname')?.parentElement ?? null;
  }
  if (block === null) return { block: null, usages: [], text: '' };
  block = block.cloneNode(true);
  const base = new URL(url, document.baseURI); // (url is relative if urlPREFIX is '')
  for (const a of block.querySelectorAll('a[href]')) {
    a.setAttribute('href', new URL(a.getAttribute('href'), base).href);
    a.setAttribute('target', '_blank');
  }
  const usages = (id === undefined) ? [] // (those of a library are those of its predicates)
        : [...block.querySelectorAll('.lpdoc-usage-decl')].map((u) => (u.querySelector('tt') ?? u).textContent.trim()) // (not an ISO mark beside it)
          .filter((u, i, us) => u !== '' && us.indexOf(u) === i);
  // (the first paragraph of text: not the header of a usage)
  const p = [...block.querySelectorAll('p')].filter((x) => x.querySelector('.lpdoc-usage-header, .lpdoc-usage-decl') === null)
        .map((x) => x.textContent.trim()).find((t) => t !== '') ?? '';
  return { block: block, usages: usages, text: first_sentence(p) };
}

/** The first sentence of `text` (all of it if it has only one) */
export function first_sentence(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  const m = t.match(/^.*?[.!?](?=\s|$)/);
  return m === null ? t : m[0];
}

// ---------------------------------------------------------------------------
// * Code in documents

/** The blocks of Ciao code in the lines `lines` of a document
 *  (lpdoc's Markdown), as {first, last}, the numbers (from 1) of
 *  their first and last lines, without the fences. I.e., those fenced with
 *  ``` and ciao or prolog as the language (e.g., ```ciao {runnable}), or
 *  written as an environment with it (\begin{codeblock}{ciao} ...
 *  \end{codeblock}, also with @). If not closed yet (i.e., while being
 *  written) it goes to the end. The lines of a block fenced with ~~~
 *  are its text, as in the examples of the manuals. */
export function code_blocks(lines) {
  const blocks = [];
  let open = null; // ({ends, ciao, first}), ends(line) if line closes it
  const ciao = (lang) => /^(ciao|prolog|ciao_runnable)$/.test(lang);
  lines.forEach((line, i) => {
    if (open === null) {
      const f = line.match(/^\s*(```|~~~)\s*([\w-]*)/);
      const e = line.match(/^\s*[@\\]begin\{codeblock\}(?:\{([\w-]*)\})?/);
      if (f !== null) open = { ends: (l) => l.trim() === f[1], ciao: ciao(f[2]), first: i + 2 };
      else if (e !== null) open = { ends: (l) => /^\s*[@\\]end\{codeblock\}/.test(l), ciao: ciao(e[1] ?? ''), first: i + 2 };
    } else if (open.ends(line)) {
      if (open.ciao && i >= open.first) blocks.push({ first: open.first, last: i });
      open = null;
    }
  });
  if (open !== null && open.ciao && lines.length >= open.first) blocks.push({ first: open.first, last: lines.length });
  return blocks;
}

/** If the line `n` of a document is in one of its blocks of Ciao code
 *  (see code_blocks), the text of all of them; null if not */
export function code_at(lines, n) {
  const blocks = code_blocks(lines);
  if (!blocks.some((b) => b.first <= n && n <= b.last)) return null;
  return blocks.map((b) => lines.slice(b.first - 1, b.last).join('\n')).join('\n');
}
