/**
 * @title Tests for ciao_playground.js
 *
 * Run them with `node ciao_playground.test.mjs` from this directory. They
 * exercise the parts that do not need a browser: the encoding and reading of
 * playground URLs, the names of files and modules, the writing of those names
 * into queries, and the scanning of the attributes and the text of a code
 * block.
 *
 * `ciao_playground.js` cannot be imported outside a browser, so each test
 * takes the functions it needs out of the file itself, by name or by region,
 * and runs them with the little of the browser they use stubbed. That means
 * they test the code that ships, not a copy of it, but also that renaming one
 * of those functions breaks them with "not found".
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const SRC = join(dirname(fileURLToPath(import.meta.url)), 'ciao_playground.js');
const src = readFileSync(SRC, 'utf8');

// (read rather than imported: before node 22, a .js file is only taken as
// a module where a package.json says so, and this directory has none)
const { file_ext_def, file_ext_is_doc } =
  load(readFileSync(join(dirname(SRC), 'file_exts.js'), 'utf8').replace(/^export /gm, ''),
       {}, ['file_ext_def', 'file_ext_is_doc']);

/* Source of a function or method: from the line that starts it down to the
   first line holding only its closing brace, at the indentation of its start
   (the layout of the file), so that braces in strings, regexps or comments
   do not matter */
const src_lines = src.split('\n');
const re_quote = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function block(start_re, indent, what) {
  const i = src_lines.findIndex((l) => start_re.test(l));
  if (i < 0) throw new Error('not found: ' + what);
  const close = new RegExp('^' + indent + '}\\s*$');
  let j = i + 1;
  while (j < src_lines.length && !close.test(src_lines[j])) j++;
  return src_lines.slice(i, j + 1).join('\n');
}

/* Source of the function called `name` */
function fun(name) { return block(new RegExp('^(async )?function ' + re_quote(name) + '\\('), '', name); }

/* Source of the class method called `name`, as an object method (`name(...) {...}`) */
function method(name) { return block(new RegExp('^  (async )?' + re_quote(name) + '\\([^)]*\\) \\{'), '  ', name); }

/* Evaluate `code` with `env` in scope and return what it exports */
function load(code, env, exports) {
  const f = new Function(...Object.keys(env), code + '\n return {' + exports.join(',') + '};');
  return f(...Object.keys(env).map((k) => env[k]));
}

let n = 0, bad = 0;
function eq(what, got, want) {
  n++;
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) { bad++; console.log('FAIL ' + what + '\n  got  ' + g + '\n  want ' + w); }
  else console.log('ok   ' + what);
}
function section(title) { console.log('\n--- ' + title + ' ---'); }

// ===========================================================================
// * URLs, names, and the queries they go into

const url_names = ['uri_encode', 'norm_ext', 'get_file_extension', 'file_basename', 'file_stem',
                   'escape_quoted', 'quote_atom', 'quote_string', 'unquote_atom', 'decl_mod_name',
                   'code_query', 'playground_URL', 'code_to_URL', 'code_from_URL', 'session_to_URL',
                   'view_from_URL', 'view_query', 'attrs_view_query'];
const U = load(url_names.map(fun).join('\n\n'),
               { file_ext_def,
                 layout_modif_list: ['E', 'T', 'P', 'Pt', 'Pw'].map((k) => ({ k: k })), // (as in ui_aux.js)
                 urlPREFIX: 'https://ciao-lang.org',
                 FullCellData: class { constructor(d) { Object.assign(this, d); this.attrs = d.attrs ?? {}; } } },
               url_names);

function at(u) { // the stubbed current document URL
  const p = new URL(u);
  globalThis.document = { URL: u, location: { search: p.search, hash: p.hash } };
}

const CODE = "app([],Y,Y).\napp([X|Xs],Y,[X|Zs]) :- app(Xs,Y,Zs).\n% don't try: a*b!\n";
const PG = 'https://ciao-lang.org/playground/';

section('encoding the code into a URL (as prologrun.sty and pg_code_url/4)');
eq('the unreserved set is left alone', U.uri_encode('aZ09-._~'), 'aZ09-._~');
eq("!'()* are encoded", U.uri_encode("!'()*"), '%21%27%28%29%2A');
eq('nothing else survives', /^[A-Za-z0-9\-._~%]*$/.test(U.uri_encode(CODE)) ? 'clean' : 'dirty', 'clean');
eq('round trip through URLSearchParams',
   new URLSearchParams('code=' + U.uri_encode(CODE)).get('code'), CODE);
eq('a space is %20, not + as form encoding would', U.uri_encode('a b'), 'a%20b');
eq('utf-8 safe', decodeURIComponent(U.uri_encode('á€😀')), 'á€😀');

section('the URLs the playground generates');
at(PG);
for (const [what, url] of [['playground_URL', U.playground_URL(CODE, '.pl')],
                           ['code_to_URL', U.code_to_URL(CODE, '.pl')]]) {
  eq(what + ': no literal parens', /[()]/.test(url) ? 'parens' : 'none', 'none');
  const p = new URLSearchParams(url.split('?')[1]);
  eq(what + ': the code decodes back', p.get('code'), CODE);
  eq(what + ': the mode decodes back', p.get('ext'), '.pl');
}
at(PG);
eq('a plain URL gets ?code=', U.code_to_URL('p.', '.pl'), PG + '?code=p.&ext=.pl');
at(PG + '?code=old.&ext=.md');
eq('a stale code= is replaced, not appended', U.code_to_URL('new.', '.pl'), PG + '?code=new.&ext=.pl');
at(PG + '?debug=1');
eq('another parameter is kept, with & and not a second ?',
   U.code_to_URL('p.', '.pl'), PG + '?debug=1&code=p.&ext=.pl');
at(PG + '#https://github.com/ciao-lang/lpdoc/blob/master/examples/f.md');
eq('a link in the hash is shared as it is',
   U.code_to_URL('p.', '.md'), PG + '#https://github.com/ciao-lang/lpdoc/blob/master/examples/f.md');
at(PG);
eq('Share sends the name of the file',
   U.code_to_URL('p.', '.pl', 'append.pl'), PG + '?code=p.&ext=.pl&filename=append.pl');
eq('code with no name sends none', U.code_to_URL('p.', '.pl', undefined), PG + '?code=p.&ext=.pl');
eq('the name is encoded like the code',
   U.code_to_URL('p.', '.pl', "it's (mine).pl").split('&filename=')[1], 'it%27s%20%28mine%29.pl');
at(PG + '?code=old.&ext=.md&filename=old.pl');
eq('a stale filename= is replaced', U.code_to_URL('p.', '.pl', 'new.pl'), PG + '?code=p.&ext=.pl&filename=new.pl');
at(PG + '?code=old.&file=old.pl');
eq('a stale file= is dropped too', U.code_to_URL('p.', '.pl', undefined), PG + '?code=p.&ext=.pl');
eq('a URL for a runnable block carries both',
   U.playground_URL('p.', '.md', 'notes.md'),
   'https://ciao-lang.org/playground/index.html?code=p.&ext=.md&filename=notes.md');
eq('the mode is normalized on the way out', U.code_query('p.', 'md', undefined), 'code=p.&ext=.md');

section('the URLs the playground reads');
at(PG + '?code=p.&ext=md');   eq("ext=md is read as '.md'", U.code_from_URL().ext, '.md');
at(PG + '?code=p.&ext=.md');  eq("ext=.md is read as '.md'", U.code_from_URL().ext, '.md');
at(PG + '?code=p.');          eq("no ext defaults to '.pl'", U.code_from_URL().ext, '.pl');
at(PG + '?code=p.&ext=.zip'); eq("an unknown ext falls back to '.pl'", U.code_from_URL().ext, '.pl');
at(PG + '?ext=.pl');          eq('no code= is not a code URL', U.code_from_URL(), null);
at(PG + '?code=p.&filename=append.pl');
eq('filename= is read', U.code_from_URL().attrs.filename, 'append.pl');
at(PG + '?code=p.&filename=notebook.md');
eq('a .md file name opens in .md mode', U.code_from_URL().ext, '.md');
at(PG + '?code=p.&filename=notebook.md&ext=.pl');
eq('an explicit ext= wins over the file name', U.code_from_URL().ext, '.pl');
at(PG + '?code=p.&filename=Makefile');
eq('a name with no extension still opens as code', U.code_from_URL().ext, '.pl');
at(PG + '?code=p.&file=append.pl');
eq('the old file= spelling is accepted', U.code_from_URL().attrs.filename, 'append.pl');
at(PG + '?code=p.&filename=new.pl&file=old.pl');
eq('filename= wins over file=', U.code_from_URL().attrs.filename, 'new.pl');
at(PG + '?code=p.');
eq('no name given', JSON.stringify(U.code_from_URL().attrs), '{}');
at(PG + '?' + U.code_query('app([],Y,Y).\n', '.md', 'my file (1).md'));
eq('round trip: the code', U.code_from_URL().focus, 'app([],Y,Y).\n');
eq('round trip: the name', U.code_from_URL().attrs.filename, 'my file (1).md');
eq('round trip: the mode', U.code_from_URL().ext, '.md');

section('how the playground is shown, in its URL');
at('https://ciao-lang.org/playground/?code=p.&layout=E,Pt&presentation=no&menus=hidden&slides=yes&page=3');
eq('the panes, presentation mode, the menus and the slide are read',
   U.view_from_URL(), { layout: ['E', 'Pt'], presentation: false, menus_hidden: true, slides: 3 });
at('https://ciao-lang.org/playground/?code=p.');
eq('what is not given is null', U.view_from_URL(), { layout: null, presentation: null, menus_hidden: null, slides: null });
at('https://ciao-lang.org/playground/?layout=E,X,Pw&slides=yes');
eq('unknown panes are left out, and slide mode starts at the first slide',
   [U.view_from_URL().layout, U.view_from_URL().slides], [['E', 'Pw'], 1]);
at('https://ciao-lang.org/playground/?layout=Q&presentation=maybe');
eq('nothing usable is as not given', [U.view_from_URL().layout, U.view_from_URL().presentation], [null, null]);
const view_pg = (keys, doc) => ({ vis: { get: () => ({ enabled_modif: (k) => keys.includes(k) }) }, preview_doc: doc });
eq('a link gives the panes shown', U.view_query(view_pg(['E', 'T'], null)), 'layout=E,T');
eq('and the slide, if the preview is in slide mode',
   U.view_query(view_pg(['E', 'Pt'], { enabled: true, curr_slide: 2 })), 'layout=E,Pt&slides=yes&page=3');
eq('but not if it is not', U.view_query(view_pg(['E', 'Pt'], { enabled: false, curr_slide: 2 })), 'layout=E,Pt');
at('https://ciao-lang.org/playground/?code=x&layout=E&menus=hidden&page=2');
eq('sharing replaces how it was shown with how it is now',
   U.code_to_URL('p.', '.pl', undefined, 'layout=E,T'), 'https://ciao-lang.org/playground/?code=p.&ext=.pl&layout=E,T');
eq('a cell opens the playground as its attributes say, in the order of the URL',
   U.playground_URL('p.', '.md', 'nb.md', U.attrs_view_query({ menus: 'hidden', filename: 'nb.md', layout: 'E,Pw' })),
   PG + 'index.html?code=p.&ext=.md&filename=nb.md&layout=E%2CPw&menus=hidden');
eq('and as usual if they say nothing about it',
   U.playground_URL('p.', '.pl', undefined, U.attrs_view_query({ filename: 'a.pl' })), PG + 'index.html?code=p.&ext=.pl');
eq('the playground reads what a cell writes',
   (at(PG + 'index.html?code=p.&' + U.attrs_view_query({ layout: 'E,Pw', presentation: 'no', slides: 'yes', page: '2' })),
    U.view_from_URL()),
   { layout: ['E', 'Pw'], presentation: false, menus_hidden: null, slides: 2 });
eq('a cell can give the theme, last',
   U.attrs_view_query({ theme: 'dark', layout: 'E', filename: 'a.pl' }), 'layout=E&theme=dark');
at(PG + '?code=x&theme=dark&layout=E');
eq('sharing leaves out the theme, the reader\'s own one rules',
   U.code_to_URL('p.', '.pl', undefined, 'layout=E'), PG + '?code=p.&ext=.pl&layout=E');

section('the theme of the playground a cell opens');
{
  const open_from = (attrs, theme) => {
    let url = null;
    const env = { playground_URL: U.playground_URL, attrs_view_query: U.attrs_view_query,
                  window: { open: (u) => { url = u; } } };
    if (theme !== undefined) env.theme_get_value = () => theme; // (from lpdoc.js)
    const L = load('const methods = {' + method('load_in_playground') + '};', env, ['methods']).methods;
    L.load_in_playground.call({ cell_data: { attrs: attrs, ext: '.pl', text: 'p.', attr_ext: () => null },
                                file_cells: () => [], complete_code: () => 'p.' });
    return url;
  };
  eq('the theme chosen in the document', open_from({}, 'dark'), PG + 'index.html?code=p.&ext=.pl&theme=dark');
  eq('none if it follows the system', open_from({}, 'system'), PG + 'index.html?code=p.&ext=.pl');
  eq('the one of the block wins', open_from({ theme: 'light' }, 'dark'), PG + 'index.html?code=p.&ext=.pl&theme=light');
  eq('without lpdoc.js, none', open_from({}), PG + 'index.html?code=p.&ext=.pl');
  const attrs = {};
  open_from(attrs, 'dark');
  eq('the attributes of the block are left as they are', attrs, {});
}

section('session links');
at(PG + '?code=old.&ext=.md');
eq('a session link drops a stale code=', U.session_to_URL('abc'), PG + '?session=abc');
at(PG + '#https://github.com/x/y/blob/m/f.md');
eq('a session link drops the hash', U.session_to_URL('abc'), PG + '?session=abc');
at(PG + '?session=old');
eq('a session link replaces the session', U.session_to_URL('abc'), PG + '?session=abc');
at(PG + '?theme=dark&layout=E');
eq('a session link leaves out the theme', U.session_to_URL('abc'), PG + '?layout=E&session=abc');

section('the module a piece of code declares');
eq('a plain module declaration', U.decl_mod_name(':- module(foo, _, []).\np.'), 'foo');
eq('without blanks', U.decl_mod_name(':-module(foo,_,[]).'), 'foo');
eq('with blanks everywhere', U.decl_mod_name(':-  module( foo , _, []).'), 'foo');
eq('an anonymous module declares no name', U.decl_mod_name(':- module(_, _, []).'), null);
eq('no declaration at all', U.decl_mod_name('p(a).\n'), null);
eq('use_module is not a module declaration',
   U.decl_mod_name(':- use_module(library(lists)).\np.'), null);
eq('a quoted name', U.decl_mod_name(":- module('My File', _, [])."), 'My File');
eq('a doubled quote in a quoted name', U.decl_mod_name(":- module('it''s', _, [])."), "it's");
eq('a backslash-escaped quote, the other spelling',
   U.decl_mod_name(":- module('it\\'s', _, [])."), "it's");
eq('a graphic atom is a module name too', U.decl_mod_name(':- module(+, _, []).'), '+');
eq('a longer graphic atom', U.decl_mod_name(':- module(=.., _, []).'), '=..');
eq('the bracket atoms', U.decl_mod_name(':- module([], _, []).'), '[]');
eq('the solo atoms', U.decl_mod_name(':- module(;, _, []).'), ';');
eq('a dot right before the comma is an atom', U.decl_mod_name(':- module(., _, []).'), '.');
eq('a dot before a layout character ends the term instead',
   U.decl_mod_name(':- module(. , _, []).'), null);
eq('a graphic run that opens a comment is not an atom',
   U.decl_mod_name(':- module(/*, _, []).'), null);

section('the name of the file');
eq('the stem of a path', U.file_stem('examples/lists/append.pl'), 'append');
eq('the stem of a name that needs quotes', U.file_stem('My File.pl'), 'My File');
eq('a name without extension', U.file_stem('Makefile'), 'Makefile');
eq('a dotfile has no stem', U.file_stem('.gitignore'), '');
eq('the last component of a path', U.file_basename('a/b/c.pl'), 'c.pl');

section('writing a name into a query');
eq('a plain name is quoted all the same', U.quote_atom('foo'), "'foo'");
eq('a quote is doubled, as writeq does', U.quote_atom("it's"), "'it''s'");
eq('a backslash is escaped', U.quote_atom('a\\b'), "'a\\\\b'");
eq('a newline and a tab are escaped', U.quote_atom('a\nb\tc'), "'a\\nb\\tc'");
eq('a path with blanks', U.quote_atom('/My File.pl'), "'/My File.pl'");
eq('a double quote needs nothing in an atom', U.quote_atom('a"b'), "'a\"b'");
eq('but it is doubled in a string', U.quote_string('a"b'), '"a""b"');
eq('and a quote needs nothing in a string', U.quote_string("it's"), '"it\'s"');
eq('both spellings of an escaped quote are undone',
   U.unquote_atom("it''s and it\\'s"), "it's and it's");

// ===========================================================================
// * The attributes and the text of a code block
//
// (the whole region is taken, since the cell kinds are data, not functions)

const from = src.indexOf('const cell_data_def = [];');
const to = src.lastIndexOf('}', src.indexOf('// * Set up mathjax')) + 1;
const C = load(['norm_ext', 'get_file_extension', 'editor_lines', 'shift_msg_lines', 'lines_for_cell', 'relabel_lines_in_text'].map(fun).join('\n') + '\n' + src.slice(from, to),
               { file_ext_def, file_ext_is_doc, btn: () => null, elem_cn: () => null,
                 load_code: 'load_code', run_tests: 'run_tests', run_exfilter: 'run_exfilter',
                 run_exfilter_exercise: 'run_exfilter_exercise', run_lptp_cell: 'run_lptp_cell' },
               ['scan_attrs', 'attr_time_limit', 'scan_dyncell', 'editor_lines', 'shift_msg_lines', 'lines_for_cell', 'relabel_lines_in_text',
                'FullCellData']);

const PROG = 'app([],Y,Y).\n';
const HINT = '%! \\begin{hint}\np(a).\n%! \\end{hint}\n%! \\begin{solution}\np(a).\n%! \\end{solution}\n';
const FOCUS = 'pre.\n%! \\begin{focus}\nfoo.\n%! \\end{focus}\npost.\n';
const cell = (attr, text) => C.scan_dyncell('ciao', attr, text ?? PROG);

section('scanning the attributes of a block');
eq('no attributes', C.scan_attrs(''), { words: [], opts: {} });
eq('undefined attributes', C.scan_attrs(undefined), { words: [], opts: {} });
eq('one word', C.scan_attrs('runnable'), { words: ['runnable'], opts: {} });
eq('a word and two options', C.scan_attrs('runnable filename=append.pl ext=.md'),
   { words: ['runnable', 'filename=append.pl', 'ext=.md'], opts: { filename: 'append.pl', ext: '.md' } });
eq('extra blanks', C.scan_attrs('  runnable   ext=md  '), { words: ['runnable', 'ext=md'], opts: { ext: 'md' } });
eq('the first of a repeated option wins, as attr_value/3 and URLSearchParams.get do',
   C.scan_attrs('f=a f=b').opts, { f: 'a' });
eq('a value may hold =', C.scan_attrs('q=a=b').opts, { q: 'a=b' });
eq('a leading = is not an option', C.scan_attrs('=x').opts, {});
eq('the time limit of the queries of a cell, in seconds (0 for none)',
   ['runnable timeout=600', 'runnable timeout=0', 'runnable timeout=1.5'].map((a) => C.attr_time_limit(C.scan_attrs(a).opts)),
   [600, 0, 1.5]);
eq('none if not given, or not a number (then the one chosen in the playground applies)',
   ['runnable', 'runnable timeout=', 'runnable timeout=10s', 'runnable timeout=-1'].map((a) => C.attr_time_limit(C.scan_attrs(a).opts)),
   [null, null, null, null]);
eq('an empty value is kept', C.scan_attrs('filename=').opts, { filename: '' });
eq('a path as a value', C.scan_attrs('filename=examples/append.pl').opts, { filename: 'examples/append.pl' });

section('the cell a block becomes');
eq('a plain runnable block', cell('runnable').kind, 'code');
eq('with no options', cell('runnable').attrs, {});
eq('filename= does not change its kind', cell('runnable filename=append.pl').kind, 'code');
eq('filename= is kept', cell('runnable filename=append.pl').attrs, { filename: 'append.pl' });
eq('ext= is kept', cell('runnable ext=.md').attrs, { ext: '.md' });
eq('the options do not change the extension of the cell itself', cell('runnable ext=.md').ext, '.pl');
eq('js {exec} is recognized by its attribute', C.scan_dyncell('js', 'exec', 'pg.foo();').kind, 'jseval');
eq('and still is with another attribute next to it',
   C.scan_dyncell('js', 'exec filename=x.js', 'pg.foo();').kind, 'jseval');
eq('js without exec is not a jseval block', C.scan_dyncell('js', 'runnable', 'pg.foo();').kind, 'code');
eq('exec in another language is not either', C.scan_dyncell('ciao', 'exec', PROG).kind, 'code');
eq('an exercise is still recognized', cell('runnable', HINT).kind, 'exercise_runtests');
eq('and keeps its options', cell('runnable filename=e.pl', HINT).attrs, { filename: 'e.pl' });
const EXB = '%! \\begin{hint}\np(0).\n%! \\end{hint}\n\n:- test p(X) => (X = 1).\n\n%! \\begin{solution}\np(1).\n%! \\end{solution}\n\nq.\n';
const exb = cell('runnable', EXB);
eq('code between the hint and the solution (e.g., tests) still makes an exercise',
   [exb.kind, exb.focus, exb.solution], ['exercise_runtests', 'p(0).', 'p(1).']);
eq('that code goes with the rest of the cell, before what follows the solution',
   exb.postamble, ':- test p(X) => (X = 1).\n\nq.');
eq('the program its link loads is the one lpdoc links to in pdf (as in autodoc_runnable.test.pl)',
   exb.complete_code('p(0).', true), 'p(0).\n\n% << end of focused code, next is postamble >>\n\n:- test p(X) => (X = 1).\n\nq.\n');
const EXA = '%! \\begin{code}\np(a).\n%! \\end{code}\n%! \\begin{opts}\nV = shfr\n%! \\end{opts}\nr.\n%! \\begin{solution}\np(b).\n%! \\end{solution}\nq.\n';
eq('likewise in an analysis exercise', [cell('runnable', EXA).kind, cell('runnable', EXA).postamble],
   ['exercise_exfilter', 'r.\n\nq.']);
eq('a block that starts with ?- is a query', cell('runnable', '?- app(X,Y,[1,2]).').kind, 'query');
eq('after blank lines as well, as lpdoc does', cell('runnable', '\n  ?- p(X).\n').kind, 'query');
eq('blanks and tabs before it too', cell('runnable', ' \t?- p(X).\n').kind, 'query');
eq('but only layout characters: a no-break space is not one',
   cell('runnable', '\u00a0?- p(X).\n').kind, 'code');
eq('nor is a byte order mark', cell('runnable', '\ufeff?- p(X).\n').kind, 'code');
eq('a ?- in a comment does not make the block a query',
   cell('runnable', 'p(a). % ?- p(X).\n').kind, 'code');
eq('nor does one on a later line', cell('runnable', 'p(a).\n?- p(X).\n').kind, 'code');
eq('and the code before it is not lost',
   cell('runnable', '% Try: ?- app(X,Y,[1,2]).\napp([],Y,Y).\n').focus,
   '% Try: ?- app(X,Y,[1,2]).\napp([],Y,Y).\n');
eq('a focus block is still split', cell('runnable', FOCUS).focus, 'foo.');
eq('a block keeps its own text', cell('runnable', PROG).text, PROG);
eq('markers and all', cell('runnable', FOCUS).text, FOCUS);
const MINI = '%! \\begin{miniplayground}\napp([],Y,Y).\n%! \\end{miniplayground}\n';
eq('a mini playground is a playground, not a cell of the page',
   [cell('runnable', MINI).kind, cell('runnable', MINI).is_R(), cell('runnable', MINI).focus], ['full', false, 'app([],Y,Y).']);
eq('with a process of its own, while the other cells share that of the page',
   [MINI, PROG, FOCUS, HINT, '?- p(X).'].map((t) => cell('runnable', t).has_own_process()), [true, false, false, false, false]);
eq('a mini playground has the Examples menu only if its block asks for it (as the front page of the website)',
   ['runnable', 'runnable examples', 'examples runnable filename=a.pl'].map((a) => cell(a, MINI).mini_menu_cfg().has_examples_button),
   [false, true, true]);
eq('and the debug button likewise',
   ['runnable', 'runnable debug', 'runnable examples debug'].map((a) => cell(a, MINI).mini_menu_cfg()),
   [{ has_examples_button: false, has_debug_button: false }, { has_examples_button: false, has_debug_button: true },
    { has_examples_button: true, has_debug_button: true }]);

section('hidden code, and repeated blocks (as in autodoc_runnable.test.pl)');
// (the kind of cell, the code shown, and the program its link loads)
const split = (text) => { const c = cell('runnable', text); return [c.kind, c.focus, c.complete_code(c.focus, true)]; };
eq('hidden code at the start is loaded before the code shown',
   split('%! \\begin{hide}\n:- module(_, _).\n%! \\end{hide}\n\np(a).\n'),
   ['code', 'p(a).', ':- module(_, _).\n\n% << end of preamble, next is focused code >>\n\np(a).\n']);
eq('hidden code at the end is loaded after it',
   split('p(X) :- q(X).\n\n%! \\begin{hide}\nq(a).\n%! \\end{hide}\n'),
   ['code', 'p(X) :- q(X).', 'p(X) :- q(X).\n\n% << end of focused code, next is postamble >>\n\nq(a).\n']);
eq('code can be hidden at both ends',
   split('%! \\begin{hide}\n:- module(_, [p/1]).\n%! \\end{hide}\np(X) :- q(X).\n%! \\begin{hide}\nq(a).\n%! \\end{hide}\n'),
   ['code', 'p(X) :- q(X).', ':- module(_, [p/1]).\n\n% << end of preamble, next is focused code >>\n\np(X) :- q(X).\n\n% << end of focused code, next is postamble >>\n\nq(a).\n']);
eq('several hide blocks with only blank lines between them are hidden together, a blank line apart',
   split('%! \\begin{hide}\n:- module(_, _).\n%! \\end{hide}\n\n%! \\begin{hide}\n% Title\n%! \\end{hide}\np.\n'),
   ['code', 'p.', ':- module(_, _).\n\n% Title\n\n% << end of preamble, next is focused code >>\n\np.\n']);
const MIDDLE = 'a.\n%! \\begin{hide}\nb.\n%! \\end{hide}\nc.\n';
eq('a hide block between code that is shown is not supported: the cell is shown whole',
   [cell('runnable', MIDDLE).focus, cell('runnable', MIDDLE).preamble], [MIDDLE, '']);
const MIDDLE2 = '%! \\begin{hide}\na.\n%! \\end{hide}\nb.\n%! \\begin{hide}\nc.\n%! \\end{hide}\nd.\n';
eq('also when another one is at the start',
   [cell('runnable', MIDDLE2).focus, cell('runnable', MIDDLE2).preamble], [MIDDLE2, '']);
eq('a focus block decides the cell: hide blocks outside it are hidden with the rest',
   split('%! \\begin{hide}\n:- module(_, _).\n%! \\end{hide}\n%! \\begin{focus}\np.\n%! \\end{focus}\n'),
   ['code', 'p.', '%! \\begin{hide}\n:- module(_, _).\n%! \\end{hide}\n\n% << end of preamble, next is focused code >>\n\np.\n']);
eq('but one inside it is shown',
   cell('runnable', '%! \\begin{focus}\np.\n%! \\begin{hide}\nq.\n%! \\end{hide}\n%! \\end{focus}\n').focus,
   'p.\n%! \\begin{hide}\nq.\n%! \\end{hide}');
eq('only the first focus block is used; the others are loaded with the rest',
   split('a.\n%! \\begin{focus}\nb.\n%! \\end{focus}\nc.\n%! \\begin{focus}\nd.\n%! \\end{focus}\ne.\n'),
   ['code', 'b.', 'a.\n\n% << end of preamble, next is focused code >>\n\nb.\n\n% << end of focused code, next is postamble >>\n\nc.\n%! \\begin{focus}\nd.\n%! \\end{focus}\ne.\n']);
eq('likewise the first hint of an exercise',
   split('%! \\begin{hint}\np(0).\n%! \\end{hint}\n%! \\begin{hint}\np(2).\n%! \\end{hint}\n%! \\begin{solution}\np(1).\n%! \\end{solution}\n'),
   ['exercise_runtests', 'p(0).', 'p(0).\n\n% << end of focused code, next is postamble >>\n\n%! \\begin{hint}\np(2).\n%! \\end{hint}\n']);
const ALL_HIDDEN = '%! \\begin{hide}\n:- module(_, _).\nq(a).\n%! \\end{hide}\n';
eq('a cell with all its code hidden shows nothing, not even an empty editor',
   cell('runnable', ALL_HIDDEN).shows_nothing(), true);
eq('but loads it, by itself (see PGSet.autoload)',
   [cell('runnable', ALL_HIDDEN).autoload_action(), cell('runnable', ALL_HIDDEN).preamble],
   ['load_code', ':- module(_, _).\nq(a).']);
eq('nor does one whose focus block is empty',
   cell('runnable', 'a.\n%! \\begin{focus}\n%! \\end{focus}\n').shows_nothing(), true);
eq('a cell with nothing to load either is an empty editor', cell('runnable', '\n\n').shows_nothing(), false);
eq('so is an exercise with an empty hint, where the student writes',
   cell('runnable', '%! \\begin{hint}\n%! \\end{hint}\nr.\n%! \\begin{solution}\np(1).\n%! \\end{solution}\n').shows_nothing(), false);
eq('a document is shown whole, also with only hide markers',
   cell('runnable ext=.md', ALL_HIDDEN).shows_nothing(), false);
eq('neither code that is shown nor a query show nothing',
   [cell('runnable', PROG).shows_nothing(), cell('runnable', '?- p(X).\n').shows_nothing()], [false, false]);

section('the mode of the link of a block');
eq('no attributes give none', cell('runnable').attr_ext(), null);
eq('ext= gives it', cell('runnable ext=.md').attr_ext(), '.md');
eq('without the dot, as in prologrun.sty', cell('runnable ext=md').attr_ext(), '.md');
eq('the file name gives it', cell('runnable filename=notes.md').attr_ext(), '.md');
eq('ext= wins over the file name', cell('runnable filename=notes.md ext=.pl').attr_ext(), '.pl');
eq('a name with no extension gives none', cell('runnable filename=Makefile').attr_ext(), null);
eq('an unknown extension is read as code', cell('runnable filename=x.zip').attr_ext(), '.pl');


section('a cell with nothing to run only loads');
const EX = (tests) => '%! \\begin{hint}\np(a).\n%! \\end{hint}\n' +
                      '%! \\begin{solution}\np(a).\n%! \\end{solution}\n' + tests;
eq('a plain code block has no tests', cell('runnable', PROG).has_tests(), false);
eq('and therefore only loads', cell('runnable', PROG).loads_only(), true);
eq(':- test is a test', cell('runnable', EX(':- test p(X) => (X = a).\n')).has_tests(), true);
eq(':- texec too', cell('runnable', EX(':- texec p(X).\n')).has_tests(), true);
eq('without blanks', cell('runnable', EX(':-test p(X).\n')).has_tests(), true);
eq('one in a comment is not', cell('runnable', EX('% :- test p(X).\n')).has_tests(), false);
eq('nor is another kind of assertion', cell('runnable', EX(':- pred p(X).\n')).has_tests(), false);
eq('an exercise with tests does not just load',
   cell('runnable', EX(':- test p(X) => (X = a).\n')).loads_only(), false);
eq('and keeps the button that runs them',
   cell('runnable', EX(':- test p(X) => (X = a).\n')).get_code_action().label, 'Run tests and load');
eq('an exercise without tests only loads', cell('runnable', EX('')).loads_only(), true);
eq('so its button loads', cell('runnable', EX('')).get_code_action().label, 'Load');
eq('and runs load_code, not the tests', cell('runnable', EX('')).get_code_action().action, 'load_code');
eq('a code block WITH tests has something to run',
   cell('runnable', ':- test p(X) => (X = a).\np(a).\n').loads_only(), false);
eq('so it gets the tests button',
   cell('runnable', ':- test p(X) => (X = a).\np(a).\n').get_code_action().label, 'Run tests and load');
eq('and the question mark, not the play mark',
   cell('runnable', ':- test p(X) => (X = a).\np(a).\n').get_status_text('unknown'), '?');
eq('a focus block with tests outside the focus counts too',
   cell('runnable', ':- test p(X).\n%! \\begin{focus}\np(a).\n%! \\end{focus}\n').loads_only(), false);
eq('a cell that only loads shows a play mark',
   cell('runnable', PROG).get_status_text('unknown'), '&#9654;');
eq('an exercise with tests still shows the thinking face',
   cell('runnable', EX(':- test p(X).\n')).get_status_text('unknown'), '&#129300; ?');
eq('once run, both show the same marks',
   [cell('runnable', PROG).get_status_text('checked'), cell('runnable', PROG).get_status_text('failed')],
   ['&#10004;', '&#10008;']);


section('cells loaded with the page (autoload)');
eq('autoload is one of the words of the block', cell('runnable autoload').has_attr_word('autoload'), true);
eq('and not there unless given', cell('runnable').has_attr_word('autoload'), false);
eq('it is not an option', cell('runnable autoload filename=a.pl').attrs, { filename: 'a.pl' });
eq('a code block loads', cell('runnable autoload', PROG).autoload_action(), 'load_code');
eq('one with tests runs them, as its button does',
   cell('runnable autoload', ':- test p(X) => (X = a).\np(a).\n').autoload_action(), 'run_tests');
eq('an exercise does not (its button gives in an answer)',
   cell('runnable autoload', EX('')).autoload_action(), null);
eq('nor one with tests', cell('runnable autoload', EX(':- test p(X).\n')).autoload_action(), null);
eq('nor a query', cell('runnable autoload', '?- p(X).').autoload_action(), null);
eq('autorun is one of the words too', cell('runnable autorun', '?- p(X).').has_attr_word('autorun'), true);
{
  const A = load('const methods = {' + method('autoload') + '};', {}, ['methods']).methods;
  const ran = [], warned = [];
  const saved_warn = console.warn;
  console.warn = (m) => warned.push(m);
  const mk = (name, words, action, file, query = false, nothing = false) => {
    const c = { cell_data: { modname: name, has_attr_word: (w) => words.includes(w), autoload_action: () => action,
                             is_query: () => query, shows_nothing: () => nothing },
                with_response: async (a, o) => { ran.push([name, a, o]); },
                toplevel: { treat_enter: async () => { ran.push([name, 'query']); } } };
    c.file_cells = () => file ?? [c];
    return c;
  };
  const p1 = mk('code_3', ['runnable', 'autoload'], 'load_code');
  const v1 = [];                               // (a file in two pieces, both marked)
  const f1 = mk('code_4', ['runnable', 'autoload'], 'load_code', v1);
  const f2 = mk('code_5', ['runnable', 'autoload'], 'load_code', v1);
  v1.push(f1, f2);
  const v2 = mk('code_6', ['runnable', 'autoload'], 'load_code');  // (its next version)
  const cells = [mk('code_0', ['runnable'], 'load_code'),
                 mk('code_1', ['runnable', 'autoload'], 'run_tests'),
                 mk('code_2', ['runnable', 'autoload'], null),
                 p1,
                 mk('code_7', ['runnable', 'autorun'], null, undefined, true),
                 f1, f2, v2,
                 mk('code_8', ['runnable'], null, undefined, true),
                 mk('code_9', ['runnable', 'autorun'], 'load_code'),
                 mk('code_10', ['runnable', 'autoload'], null, undefined, true),
                 mk('code_11', ['runnable'], 'load_code', undefined, false, true)];
  await A.autoload.call({ cells });
  console.warn = saved_warn;
  eq('the marked cells run in the order of the page, code quietly, queries as their button',
     ran, [['code_1', 'run_tests', { quiet: true }], ['code_3', 'load_code', { quiet: true }],
           ['code_7', 'query'], ['code_4', 'load_code', { quiet: true }], ['code_6', 'load_code', { quiet: true }],
           ['code_11', 'load_code', { quiet: true }]]);
  eq('a cell that shows nothing is loaded without autoload', ran.some((r) => r[0] === 'code_11'), true);
  eq('a file in pieces is loaded once', ran.filter((r) => r[0] === 'code_5'), []);
  eq('a query not marked autorun is not run', ran.filter((r) => r[0] === 'code_8'), []);
  eq('a cell where a word does not apply is skipped with a warning naming it',
     ['code_2', 'code_9', 'code_10'].map((n) => warned.filter((w) => w.includes(n + ':')).length), [1, 1, 1]);
  eq('autorun on code points to autoload', warned.some((w) => w.includes('code_9') && w.includes('autoload')), true);
  eq('and autoload on a query to autorun', warned.some((w) => w.includes('code_10') && w.includes('autorun')), true);
}

section('the program a cell loads, and where its editor code starts in it');
const PRE = ':- module(_,_,[assertions]).\n\n:- test p(S) => (S=a).\n\n% a comment that ends the preamble';
const EXC = PRE + '\n%! \\begin{hint}\np(a).\n%! \\end{hint}\n%! \\begin{solution}\np(a).\n%! \\end{solution}\n';
const ex = cell('runnable', EXC);
eq('the editor code is on a line of its own, not after a comment',
   ex.complete_code('p(a).', false).split('\n').includes('p(a).'), true);
eq('so it is not commented out', /% a comment that ends the preamble p\(a\)/.test(ex.complete_code('p(a).', false)), false);
eq('it starts right after the preamble', ex.focus_line_offset(), 5);
eq('which is where the loaded file has it',
   ex.complete_code('p(a).', false).split('\n')[ex.focus_line_offset()], 'p(a).');
eq('a cell with no preamble loads its code as it is, from line 1',
   cell('runnable', PROG).complete_code(PROG.trim(), false).split('\n')[0], 'app([],Y,Y).');
eq('and has no offset', cell('runnable', PROG).focus_line_offset(), 0);

section('lines of the loaded file as lines of the editor');
// (an editor of 3 lines after 5 lines of preamble: file lines 6-8)
eq('a line of the editor code', C.editor_lines(7, 7, 5, 3), [2, 2]);
eq('one in the preamble is not shown', C.editor_lines(2, 3, 5, 3), null);
eq('nor one in the postamble', C.editor_lines(9, 10, 5, 3), null);
eq('a range across the start is cut to the editor', C.editor_lines(4, 7, 5, 3), [1, 2]);
eq('and across the end', C.editor_lines(7, 12, 5, 3), [2, 3]);
eq('with nothing hidden, lines stay as they are', C.editor_lines(4, 6, 0, Infinity), [4, 6]);

{
  const T = load(fun('trim_msg_lines'), {}, ['trim_msg_lines']);
  const TXT = 'a(1).\n\n% a comment\n  %% another\nb(2\nc(3).\n';
  eq('the lines of a message lose those at its start that are blank or comments',
     T.trim_msg_lines(TXT, 2, 6), [5, 6]);
  eq('a range that starts with code is kept', T.trim_msg_lines(TXT, 1, 6), [1, 6]);
  eq('and one that is all layout too, as there is nothing better', T.trim_msg_lines(TXT, 2, 4), [2, 4]);
  eq('a one-line range is kept', T.trim_msg_lines(TXT, 3, 3), [3, 3]);
}

section('messages marked on the lines of the editor');
const MS = { errors: [{lines: '6-7', msg: 'in the code'}, {lines: '2-2', msg: 'in the preamble'},
                      {lines: '4-6', msg: 'across'}, {lines: '12-12', msg: 'in the postamble'},
                      {msg: 'no lines'}],
             warnings: [{lines: '8-8', msg: 'last line'}] };
eq('with nothing hidden they are as they were', C.shift_msg_lines(MS, 0, Infinity), MS);
eq('otherwise they move up, and those in hidden code go',
   C.shift_msg_lines(MS, 5, 3).errors.map((e) => e.lines + ' ' + e.msg),
   ['1-2 in the code', '1-1 across', 'undefined no lines']);
eq('warnings too', C.shift_msg_lines(MS, 5, 3).warnings.map((e) => e.lines), ['3-3']);
eq('or they are kept, without lines and marked as hidden (for a mini playground, which has no other place for them)',
   C.shift_msg_lines(MS, 5, 3, true).errors.map((e) => [e.lines, e.msg, e.hidden ?? false]),
   [['1-2', 'in the code', false], [undefined, 'in the preamble', true], ['1-1', 'across', false],
    [undefined, 'in the postamble', true], [undefined, 'no lines', false]]);
eq('the messages themselves are not changed', MS.errors[0].lines, '6-7');

section('messages printed with the lines of the editor');
const OUT = ['{Reading /code_5.pl',
             'WARNING: (lns 7-7) [Y] - singleton variables in q/2',
             'ERROR: (lns 2-2) something in the preamble',
             'ERROR: (lns 9-9) something in the postamble',
             '}',
             '{Compiling /tmp/ciaotest/code_5_wrp_auto.pl',
             'WARNING: (lns 7-7) about another file',
             '}',
             'WARNING: (lns 7-7) outside any group'].join('\n');
// (one cell, whose program takes lines 1-9: 5 hidden, 3 in its editor, 1 hidden)
const in_cell = (layout) => (l0, l1) => C.lines_for_cell(l0, l1, layout, 'me');
const ONE = [{cell: 'me', first: 1, last: 9, offset: 5, n: 3, base: 0}];
const shown = C.relabel_lines_in_text(OUT, '/code_5.pl', in_cell(ONE)).split('\n');
eq('a message about the code of the cell gets its editor line', shown[1],
   'WARNING: (lns 2-2) [Y] - singleton variables in q/2');
eq('one in the preamble keeps its line and says it is hidden', shown[2],
   'ERROR: (lns 2-2, hidden code) something in the preamble');
eq('so does one in the postamble', shown[3], 'ERROR: (lns 9-9, hidden code) something in the postamble');
eq('a message about another file is left as it is', shown[6], 'WARNING: (lns 7-7) about another file');
eq('and so is one outside any group', shown[8], 'WARNING: (lns 7-7) outside any group');
eq('the group lines themselves too', [shown[0], shown[4]], ['{Reading /code_5.pl', '}']);
const NESTED = ['{Reading /code_5.pl', '{ERROR: a message', 'of two lines', '}',
                'WARNING: (lns 7-7) after it', '}'].join('\n');
eq('a message group inside the file group does not end it',
   C.relabel_lines_in_text(NESTED, '/code_5.pl', in_cell(ONE)).split('\n')[4], 'WARNING: (lns 2-2) after it');
eq('a one-line message is not taken for a group',
   C.relabel_lines_in_text('{Reading /code_5.pl\n{ERROR: x}\nERROR: (lns 6-6) y\n}', '/code_5.pl', in_cell(ONE)).split('\n')[2],
   'ERROR: (lns 1-1) y');
eq('with nothing hidden the text is unchanged',
   C.relabel_lines_in_text(OUT, '/code_5.pl', in_cell([{cell: 'me', first: 1, last: Infinity, offset: 0, n: Infinity, base: 0}])), OUT);


section('the output of a cell, according to what the cell is');
const M = load(['editor_lines', 'lines_for_cell', 'relabel_lines_in_text', 'has_module_decl', 'trim_msg_lines'].map(fun).join('\n') +
               '\nconst methods = {' + ['shows_part', 'editor_span', 'editor_lines_in_output', 'file_cells', 'file_layout', 'file_code'].map(method).join(',\n') + '};',
               {}, ['methods']).methods;
const no_editor = () => { throw new Error('there is no editor'); };
const attempt = (f) => { try { return f(); } catch (e) { return 'threw: ' + e.message; } };
const query_cell = { ...M, is_R: true, curr_file_path: () => '/code_1.pl', get_editor_value: no_editor,
                     cell_data: { has_code: () => false, focus_line_offset: () => 0 } };
const code_cell = { ...M, is_R: true, curr_file_path: () => '/code_5.pl', get_editor_value: () => 'a\nb\nc',
                    complete_code: () => 'h1\nh2\nh3\nh4\nh5\na\nb\nc\n',
                    cell_data: { has_code: () => true, focus_line_offset: () => 5, attrs: {} } };
const playground = { ...M, is_R: false, get_editor_value: no_editor, cell_data: { has_hidden_code: () => false } };
const ERR = '{ERROR: user:p/0 - existence error: procedure:user:p/0 does not exist}\n';
eq('a query cell, which has no editor, prints its output as it is',
   attempt(() => query_cell.editor_lines_in_output(ERR)), ERR);
eq('and has nothing hidden', attempt(() => query_cell.editor_span()), { offset: 0, n: null }); // (Infinity, in JSON)
eq('a code cell prints the lines of its editor',
   code_cell.editor_lines_in_output('{Reading /code_5.pl\nWARNING: (lns 7-7) x\n}'),
   '{Reading /code_5.pl\nWARNING: (lns 2-2) x\n}');
eq('the full playground prints its output as it is', playground.editor_lines_in_output(ERR), ERR);


section('the file and module of a cell, and of the full playground');
const N = load(['get_file_extension', 'file_basename', 'file_stem', 'unquote_atom', 'decl_mod_name', 'has_module_decl'].map(fun).join('\n') +
               '\nconst methods = {' + ['curr_file_stem', 'editor_program', 'curr_mod_name', 'cell_decl_mod', 'file_cells', 'file_code'].map(method).join(',\n') + '};',
               {}, ['methods']).methods;
const cell_with = (code, i) => ({ ...N, is_R: true, complete_code: () => code,
                                  cell_data: { has_code: () => true, modname: 'code_' + i, attrs: {} } });
eq('a cell that declares a module is named after it',
   cell_with(':- module(test, _).\np(a).\n', 7).curr_file_stem(), 'test');
eq('and that is its module', cell_with(':- module(test, _).\np(a).\n', 7).curr_mod_name(), 'test');
eq('also when the declaration is in its hidden part',
   cell_with(':- module(lists2, _, [assertions]).\n\n% hidden\np(a).\n', 3).curr_file_stem(), 'lists2');
eq('a quoted name works too', cell_with(":- module('my mod', _).\n", 2).curr_file_stem(), 'my mod');
eq('an anonymous module keeps the name of the cell', cell_with(':- module(_, _).\np.\n', 4).curr_file_stem(), 'code_4');
eq('and so does code with no declaration', cell_with('p.\n', 5).curr_mod_name(), 'code_5');
const query_cell2 = { ...N, is_R: true, complete_code: no_editor,
                      cell_data: { has_code: () => false, modname: 'code_1', attrs: {} } };
eq('a cell without code keeps its name, without looking for code', attempt(() => query_cell2.curr_file_stem()), 'code_1');
const pg_named = (code, filename) => ({ ...N, is_R: false, get_editor_value: () => code,
                                        cell_data: { attrs: filename === undefined ? {} : { filename }, has_hidden_code: () => false } });
eq('the full playground still takes the name it came with first',
   pg_named(':- module(foo, _).\n', 'append.pl').curr_file_stem(), 'append');
eq('and its module from the declaration', pg_named(':- module(foo, _).\n', 'append.pl').curr_mod_name(), 'foo');
eq('and draft when there is neither', pg_named('p.\n').curr_file_stem(), 'draft');


section('a file made of several cells');
const G = load(['get_file_extension', 'file_basename', 'file_stem', 'unquote_atom', 'decl_mod_name', 'has_module_decl', 'with_module_decl',
                'editor_lines', 'shift_msg_lines', 'lines_for_cell', 'relabel_lines_in_text', 'parse_error_msg',
                'trim_msg_lines', 'trim_msgs_lines'].map(fun).join('\n') +
               '\nconst methods = {' + ['file_cells', 'file_code', 'file_layout', 'shows_part', 'editor_span', 'curr_file_stem',
                                        'cell_decl_mod', 'mark_errs', 'editor_lines_in_output', 'upload_code_to_worker'].map(method).join(',\n') + '};',
               {}, ['methods']).methods;
const doc = { cells: [], written: async () => {} };
const mk = (name, program, opts = {}) => {
  const c = { ...G, is_R: true, pgset: doc, status: null, marks: null, shown: null, pgCfg: { amend_on_save: true },
    cell_data: { has_code: () => opts.query !== true, attrs: name === undefined ? {} : { filename: name },
                 attr_ext: () => null, ext: '.pl', focus_line_offset: () => opts.hidden ?? 0,
                 custom_has_errs: () => false, modname: 'code_' + doc.cells.length },
    complete_code: () => program,
    get_editor_value: () => program.split('\n').slice(opts.hidden ?? 0, -1).join('\n'),
    set_code_status(st) { this.status = st; },
    toplevel_el: {}, toplevel: { update_dimensions: () => {} },
    curr_file_path() { return '/' + this.curr_file_stem() + '.pl'; } };
  c.editor = { set_markers: (f, m) => { c.marks = m; } };
  doc.cells.push(c);
  return c;
};
const A = mk('app.pl', ':- module(app, [app/3, len/2]).\napp([], Y, Y).\n');
const Q = mk(undefined, '?- app:len([a], N).\n', { query: true });
const B = mk('app.pl', 'len([], 0).\nlen([_|T], N) :- len(T, N0), N is N0+1.\n');
const Z = mk(undefined, 'z.\n');
const D = mk('app.pl', '%% hidden line\nfoo(X, Y) :- true.\n', { hidden: 1 });
const V2 = mk('app.pl', ':- module(app, [app/3]).\napp(_, _, _).\n');
const O = mk('other.pl', 'o.\n');
const names = (cs) => cs.map((c) => doc.cells.indexOf(c));
eq('the first piece of a file is with the pieces after it', names(A.file_cells()), [0, 2, 4]);
eq('so is any of them, skipping the cells in between', names(B.file_cells()), [0, 2, 4]);
eq('a cell that declares the module again starts a new version', names(V2.file_cells()), [5]);
eq('another file name is another file', names(O.file_cells()), [6]);
eq('and a cell with no name is a file by itself', names(Z.file_cells()), [3]);
eq('an anonymous module declaration also starts a version',
   (() => { const d2 = { cells: [] }; const save = doc.cells; doc.cells = d2.cells;
            const x = mk('f.pl', ':- module(_, _).\na.\n'), y = mk('f.pl', ':- module(_, _).\nb.\n');
            const r = names(y.file_cells()); doc.cells = save; return r; })(), [1]);
eq('the program of the file is its pieces in order',
   B.file_code(), A.complete_code() + B.complete_code() + D.complete_code());
eq('every piece is named after the file', [A, B, D].map((c) => c.curr_file_stem()), ['app', 'app', 'app']);
eq('where each piece is in the file',
   B.file_layout().map((p) => [p.first, p.last, p.offset, p.n]), [[1, 2, 0, 2], [3, 4, 2, 2], [5, 6, 5, 1]]);
const L = B.file_layout();
eq('each piece numbers its lines after those of the pieces before it', L.map((p) => p.base), [0, 2, 4]);
eq('a line of the piece itself, as its editor numbers it', C.lines_for_cell(4, 4, L, B), 'lns 4-4');
eq('a line of another piece says so', C.lines_for_cell(6, 6, L, B), 'lns 5-5, another cell');
eq('a hidden line of another piece is hidden code', C.lines_for_cell(5, 5, L, B), 'lns 5-5, hidden code');
const ERR2 = '{Reading /app.pl\nWARNING: (lns 6-6) [Y] - singleton variables in foo/2\n}\n';
eq('in the output of a piece, the message about another reads so',
   B.editor_lines_in_output(ERR2).split('\n')[1], 'WARNING: (lns 5-5, another cell) [Y] - singleton variables in foo/2');
B.mark_errs('', ERR2, false);
eq('loading one piece marks every piece of the file', [A.status, B.status, D.status], ['checked', 'checked', 'failed']);
eq('and each gets the marks for its own lines', [A.marks.warnings.length, B.marks.warnings.length, D.marks.warnings.map((w) => w.lines)],
   [0, 0, ['1-1']]);
eq('the cells of the other version are not touched', V2.status, null);
eq('the piece that ran shows its output, where the message is printed', B.toplevel_el.className, '');
B.mark_errs('', '', true);
eq('an exception fails the piece that ran, and the others are not shown as loaded',
   [A.status, B.status, D.status], ['unknown', 'failed', 'unknown']);
B.mark_errs('', '{Reading /app.pl\nERROR: (lns 40-40) beyond every piece\n}\n', false);
eq('an error on no piece fails the one that ran, and the file did not load',
   [A.status, B.status, D.status], ['unknown', 'failed', 'unknown']);
B.mark_errs('', '', false);
eq('with no errors anywhere all pieces pass', [A.status, B.status, D.status], ['checked', 'checked', 'checked']);
eq('and the output stays hidden', B.toplevel_el.className, 'comint-echo-hidden');
Q.toplevel_el.className = 'shown';
eq('a query cell that runs a query marking errors is left alone',
   attempt(() => { Q.mark_errs('', '', false); return Q.toplevel_el.className; }), 'shown');
B.mark_errs('', '{Reading /app.pl\nFAILED: (lns 4-4) p/1.\n}\n', false);
eq('a failed test is not a file that did not load: the others stay loaded',
   [A.status, B.status, D.status], ['checked', 'failed', 'checked']);
{
  // (Ciao gives the syntax error in the first clause of the second piece the
  // lines from the end of the clause before, here the comment of the first)
  const save = doc.cells;
  doc.cells = [];
  const P1 = mk('f.pl', ':- module(f, [a/1]).\n\na(1).\n% end of piece 1\n');
  const P2 = mk('f.pl', 'a(2\n\na(3).\n');
  const P3 = mk('f.pl', 'a(4).\n');
  const SYN = '{Reading /f.pl\nERROR: (lns 4-7) syntax error: , or ) expected in arguments\na( 2\n** here **\na( 3 ) .\n}\n{Compilation aborted}\n';
  eq('the message is about the piece where the clause is, read from there',
     P3.editor_lines_in_output(SYN).split('\n')[1], 'ERROR: (lns 5-7, another cell) syntax error: , or ) expected in arguments');
  P3.mark_errs('', SYN, false);
  eq('only that piece fails; with the file not loaded, the others are not shown as loaded',
     [P1.status, P2.status, P3.status], ['unknown', 'failed', 'unknown']);
  eq('and only that piece is marked', [P1.marks.errors.length, P2.marks.errors.map((e) => e.lines), P3.marks.errors.length],
     [0, ['1-3'], 0]);
  eq('its output is shown, where the message is printed', P3.toplevel_el.className, '');
  const NL = load('const methods = {' + method('number_lines') + '};', {}, ['methods']).methods;
  const first = [];
  for (const c of doc.cells) c.editor.set_first_line = (n) => first.push(n);
  doc.cells.push({ editor: null, cell_data: { has_code: () => false } }); // (a query cell)
  NL.number_lines.call({ cells: doc.cells });
  eq('the editors of the pieces are numbered one after the other', first, [1, 5, 8]);
  doc.cells = save;
}
{
  const save = doc.cells;
  doc.cells = [];
  mk('h.pl', ':- module(h, [a/1]).\na(1).\n');
  const H2 = mk('h.pl', 'b(X).\n', { hidden: 1 });
  H2.editor = null; // (it shows nothing, see shows_nothing)
  const H3 = mk('h.pl', 'a(2).\n');
  eq('a piece that shows nothing takes no lines of the numbering',
     H3.file_layout().map((p) => [p.base, p.n]), [[0, 2], [2, 0], [2, 1]]);
  eq('and all its lines are hidden code', C.lines_for_cell(3, 3, H3.file_layout(), H3), 'lns 3-3, hidden code');
  H3.mark_errs('', '{Reading /h.pl\nWARNING: (lns 3-3) [X] - singleton variables in b/1\n}\n', false);
  eq('a message about it fails it, with no editor to mark', [H2.status, H3.status], ['failed', 'checked']);
  doc.cells = save;
}
let written = null;
Q.cproc = { check_not_running: () => true, w: { writeFile: async (f, c) => { written = [f, c]; } } };
B.cproc = Q.cproc;
await Q.upload_code_to_worker().catch((e) => { written = 'threw: ' + e.message; });
eq('nor does it upload code of its own, having none', written, null);
await B.upload_code_to_worker();
eq('a piece uploads the program of its whole file', written, ['/app.pl', B.file_code()]);
Z.cproc = Q.cproc;
await Z.upload_code_to_worker();
eq('code with no module declaration is given one, on its first line',
   written, ['/code_3.pl', ':- module(_,_). z.\n']);
mk('p.pl', '%% hidden line\np(a).\n', { hidden: 1 });
const P2 = mk('p.pl', 'p(b).\n');
P2.cproc = Q.cproc;
await P2.upload_code_to_worker();
eq('for a file of pieces, in front of the first one, before its hidden part',
   written, ['/p.pl', ':- module(_,_). %% hidden line\np(a).\np(b).\n']);


section('the New button');
{
  const SPLASH = { '.pl': '% Write your Prolog code here\n', '.md': '\\title A document\n' };
  let asked = 0, answer = true;
  const NC = load(fun('new_code'), {
    get_splash_code_for_ext: (cfg, ext) => ({ focus: SPLASH[ext] }),
    confirm: () => { asked++; return answer; } }, ['new_code']);
  const pg_with = (text, ext) => {
    const pg = { pgCfg: {}, cell_data: { ext: ext }, set: null, get_editor_value: () => text };
    pg.set_code_and_process = async (code) => { pg.set = code; };
    return pg;
  };
  let pg = pg_with('', '.pl');
  await NC.new_code(pg, '.md');
  eq('an empty editor gets the splash code of the kind chosen, as an edit that can be undone',
     pg.set, { str: SPLASH['.md'], ext: '.md', undoable: true });
  eq('without asking', asked, 0);
  pg = pg_with(SPLASH['.pl'], '.pl');
  await NC.new_code(pg, '.pl');
  eq('the splash code as given is emptied without asking', [pg.set.str, asked], ['', 0]);
  pg = pg_with('p(a).\n', '.pl');
  await NC.new_code(pg, '.pl');
  eq('other code is emptied after asking', [pg.set, asked], [{ str: '', ext: '.pl', undoable: true }, 1]);
  answer = false;
  pg = pg_with('p(a).\n', '.pl');
  await NC.new_code(pg, '.pl');
  eq('and left as it is if the answer is no', [pg.set, asked], [null, 2]);
  pg = pg_with(SPLASH['.pl'] + 'p(a).\n', '.pl');
  await NC.new_code(pg, '.pl');
  eq('the splash code with something added is code to lose', asked, 3);
}

section('the panes for the mode of the code');
{
  // (a class, for the private method that set_code_and_process calls)
  const { T } = load('class T { #cancel_autosave() {}\n' + method('set_code_and_process') + '\n' + method('proc_ready') + '\n' + method('mode_layout') + '\n}',
                     { process_code: async (pg) => { pg.processed = true; } }, ['T']);
  const pg_in = (ext) => {
    const pg = new T();
    Object.assign(pg, {
      is_R: false, layout: ['E', 'T', 'Pt'], processed: false,
      pgCfg: { window_layout: ['E', 'T'], doc_window_layout: ['E', 'Pt'] },
      cell_data: { ext: ext, is_doc() { return this.ext === '.md'; } },
      set_editor_value(code) { this.cell_data.ext = code.ext; },
      set_def_auto_action() {}, pers_save() {}, update_inner_layout() {},
      set_window_layout(modifs) { this.layout = modifs; },
      menu: { update_buttons() {}, update_layout_sel_button_marks() {} } });
    return pg;
  };
  eq('code is shown with the toplevel', pg_in('.pl').mode_layout(), ['E', 'T']);
  eq('a document with its preview, and no toplevel', pg_in('.md').mode_layout(), ['E', 'Pt']);
  let pg = pg_in('.pl');
  await pg.set_code_and_process({ str: '', ext: '.md' });
  eq('new code gets the panes of its mode before it is processed', [pg.layout, pg.processed], [['E', 'Pt'], true]);
  pg = pg_in('.pl');
  await pg.set_code_and_process({ str: '', ext: '.pl' });
  eq('also in the same mode, so that what was open for the code before is closed', pg.layout, ['E', 'T']);
  pg = pg_in('.pl');
  pg.is_R = true;
  await pg.set_code_and_process({ str: '', ext: '.pl' });
  eq('a cell of a page has no panes to change', pg.layout, ['E', 'T', 'Pt']);

  const full = (ext, muted) => {
    const c = { ...G, is_R: false, shown: false, cproc: { muted: muted },
      cell_data: { ext: ext, is_doc() { return this.ext === '.md'; }, has_hidden_code: () => false },
      get_editor_value: () => '\\title T\n\n@include{missing.lpdoc}\n',
      curr_file_path: () => '/draft' + ext, editor: { set_markers() {} },
      show_toplevel(m) { this.shown = m; }, update_inner_layout() {} };
    return c;
  };
  const LPERR = '{In /draft.md\nERROR (autodoc): Could not include file missing.lpdoc\n}\n';
  let c = full('.md', false);
  c.mark_errs('', LPERR, false);
  eq('the errors of a document open the toplevel, where lpdoc prints them', c.shown, true);
  c = full('.md', true);
  c.mark_errs('', LPERR, false);
  eq('but not on the fly', c.shown, false);
  c = full('.md', false);
  c.mark_errs('', '{In /draft.md\nWARNING (autodoc): (lns 3-3) Unknown command\n}\n', false);
  eq('nor for a warning, marked in the editor', c.shown, false);
  c = full('.pl', false);
  c.mark_errs('', LPERR, false);
  eq('code is left to what was done (load_code opens the toplevel itself)', c.shown, false);
}

section('messages with no lines, in the full playground');
{
  const full = (muted) => {
    const c = { ...G, is_R: false, lineless: null, cproc: { muted: muted },
      cell_data: { ext: '.md', is_doc: () => true, has_hidden_code: () => false },
      get_editor_value: () => '\\title T\n', curr_file_path: () => '/draft.md',
      editor: { set_markers(file, msgs, lineless) { c.lineless = lineless; } },
      show_toplevel() {}, update_inner_layout() {} };
    return c;
  };
  let c = full(true);
  c.mark_errs('', '{ERROR (autodoc_parse): Could not read m.lpdoc}\n', false);
  eq('on the fly, a new one is marked where the cursor is, what was just typed', c.lineless, 'cursor');
  c = full(false);
  c.mark_errs('', '{ERROR (autodoc_parse): Could not read m.lpdoc}\n', false);
  eq('else on the first line, as about the whole file', c.lineless, 'top');
  const PE = load(fun('parse_error_msg'), {}, ['parse_error_msg']);
  eq('a message alone in its braces is read whole, with no newline before the brace',
     PE.parse_error_msg('{ERROR (autodoc_parse): Could not read m.lpdoc}\n').errors.map((e) => e.msg), ['Could not read m.lpdoc']);
  eq('or with one', PE.parse_error_msg('{ERROR: Could not read m.lpdoc\n}\n').errors.map((e) => e.msg), ['Could not read m.lpdoc']);
  const D = load(fun('gen_doc'), { quote_atom: (a) => "'" + a + "'" }, ['gen_doc']);
  const qs = [];
  await D.gen_doc({ curr_file_name: () => 'draft.md', curr_file_stem: () => 'draft', cell_data: { is_doc: () => true },
                    set_auto_action() {}, toplevel: { do_query: async (q, opts) => { qs.push([q.replace(/\(.*/, ''), opts.no_treat_outerr === true]); } } });
  const marking = ['doc_cmd', 'use_module']; // (the queries of gen_doc that mark errors, see special_query in ciao-prolog.js)
  eq('only the messages of generating a document are marked, so that marks are not taken away and put back',
     qs.filter(([q, quiet]) => marking.includes(q) && !quiet).map(([q]) => q), ['doc_cmd']);
  eq('(which is the last query)', qs[qs.length - 1][1], false);
  eq('a program of the same name is left alone: lpdoc documents the file named, draft.md',
     qs.map(([q]) => q), ['doc_cmd', 'doc_cmd']);
}

section('a mini playground with code outside its markers, which is hidden');
{
  const HID = ':- module(qs, [qsort/2]).\n%! \\begin{miniplayground}\nqsort([], []).\nqsort(X, Y) :- foo(X, Y).\n' +
              '%! \\end{miniplayground}\nfoo(X, X).\n';
  const SHOWN = 'qsort([], []).\nqsort(X, Y) :- foo(X, Y).';
  eq('the code outside the markers is hidden code', [cell('runnable', HID).has_hidden_code(), cell('runnable', MINI).has_hidden_code()],
     [true, false]);
  eq('the playground itself has none (it shows all it loads)', new C.FullCellData({ focus: SHOWN, ext: '.pl' }).has_hidden_code(), false);
  const H = load(['get_file_extension', 'file_basename', 'file_stem', 'unquote_atom', 'decl_mod_name', 'has_module_decl', 'with_module_decl',
                  'editor_lines', 'shift_msg_lines', 'lines_for_cell', 'relabel_lines_in_text', 'parse_error_msg',
                  'trim_msg_lines', 'trim_msgs_lines'].map(fun).join('\n') +
                 '\nconst methods = {' + ['complete_code', 'editor_program', 'curr_file_stem', 'curr_file_name', 'curr_file_path',
                                          'curr_mod_name', 'file_cells', 'file_code', 'file_layout', 'shows_part', 'editor_span',
                                          'mark_errs', 'mark_srcdbg_info', 'editor_lines_in_output'].map(method).join(',\n') + '};',
                 {}, ['methods']).methods;
  const mini = (text, code) => {
    const c = { ...H, is_R: false, marks: null, dbg: undefined, cproc: { muted: true }, pgCfg: { amend_on_save: true },
      cell_data: cell('runnable', text), get_editor_value: () => code };
    c.editor = { set_markers(file, msgs) { c.marks = msgs; },
                 mark_srcdbg_info(cl, info) { c.dbg = [info.ln0, info.ln1]; }, unmark_srcdbg_info() { c.dbg = null; } };
    return c;
  };
  const m = mini(HID, SHOWN);
  eq('it is loaded around the code of the editor',
     m.file_code(), ':- module(qs, [qsort/2]).\n' + SHOWN + '\nfoo(X, X).\n');
  eq('so the module it declares names the file and the module', [m.curr_file_path(), m.curr_mod_name()], ['/qs.pl', 'qs']);
  eq('and the code of the editor starts after it', m.editor_span(), { offset: 1, n: 2 });
  m.mark_errs('', '{In /qs.pl\nWARNING: (lns 3-3) [Y] - singleton variables in qsort/2\n}\n' +
                  '{In /qs.pl\nERROR: (lns 4-4) something in the hidden code\n}\n', false);
  eq('a message on the code of the editor is marked on its line', m.marks.warnings.map((w) => w.lines), ['2-2']);
  eq('one on the hidden code is marked as one without lines, saying it is hidden',
     m.marks.errors.map((e) => [e.lines, e.hidden]), [[undefined, true]]);
  eq('the output gives the lines of the editor too',
     m.editor_lines_in_output('{In /qs.pl\nWARNING: (lns 3-3) x\nERROR: (lns 4-4) y\n}').split('\n').slice(1, 3),
     ['WARNING: (lns 2-2) x', 'ERROR: (lns 4-4, hidden code) y']);
  m.mark_srcdbg_info({ port: '  Call: ', pred: 'foo', src: '/qs.pl', ln0: 3, ln1: 3, num: 1 });
  eq('the debugger marks a goal on the line of the editor it is on', m.dbg, [2, 2]);
  m.mark_srcdbg_info({ port: '  Call: ', pred: 'foo', src: '/qs.pl', ln0: 4, ln1: 4, num: 1 });
  eq('and nothing for one in the hidden code', m.dbg, null);
  const plain = mini(MINI, 'app([],Y,Y).');
  eq('with nothing hidden, the program is the code of the editor, as in the playground',
     [plain.file_code(), plain.editor_span(), plain.curr_file_path()], [':- module(_,_). app([],Y,Y).', { offset: 0, n: null }, '/draft.pl']);
  plain.mark_srcdbg_info({ port: '  Exit: ', pred: 'app', src: '/draft.pl', ln0: 1, ln1: 1, num: 1 });
  eq('and the debugger marks the lines it gives', plain.dbg, [1, 1]);
  const { T } = load('class T { #cancel_autosave() {}\n' + method('set_code_and_process') + '\n' + method('proc_ready') + '\n}',
                     { process_code: async () => {} }, ['T']);
  const pg = Object.assign(new T(), { is_R: false, cell_data: cell('runnable', HID),
    set_editor_value() {}, set_def_auto_action() {}, pers_save() {}, update_inner_layout() {}, set_window_layout() {},
    mode_layout() { return []; }, menu: { update_buttons() {}, update_layout_sel_button_marks() {} } });
  await pg.set_code_and_process({ str: 'p.', ext: '.pl' });
  eq('code put in the editor (e.g., an example) is a whole program: the hidden code goes',
     [pg.cell_data.has_hidden_code(), pg.cell_data.preamble, pg.cell_data.postamble], [false, '', '']);
}

section('mini playgrounds start when first used, and at most three run at once');
{
  const S = load('const methods = {' + method('use_mini') + '};', {}, ['methods']).methods;
  const P = load('const methods = {' + ['start', 'proc_ready', 'say_lazy', 'is_idle_mini', 'stop_mini'].map(method).join(',\n') + '};',
                 { QueryState: { READY: 0, RUNNING: 1, VALIDATING: 2, DBGTRACE: 3 } }, ['methods']).methods;
  const set = { ...S, minis_used: [], max_minis: 3 };
  const log = [];
  const mk_mini = (name) => {
    const pg = { ...P, lazy_proc: true, proc_start: null, debugging: false, pgset: set, out: '',
      cell_data: { start: async () => { log.push('start ' + name); } },
      toplevel: { display(t) { pg.out += t; }, reveal_end() {}, set_note(t) { pg.out = '{' + t + '}'; } } };
    pg.cproc = { w: null, state: null,
      async ensure_started() { if (this.w !== null) return; this.w = {}; await null; log.push('boot ' + name); this.state = 0; },
      shutdown() { this.w = null; log.push('stop ' + name); },
      update_state(s) { this.state = s; } };
    return pg;
  };
  const [m1, m2, m3, m4] = ['m1', 'm2', 'm3', 'm4'].map(mk_mini);
  const running = () => [m1, m2, m3, m4].filter((x) => x.proc_start !== null).length;
  await m1.start();
  eq('a mini playground does not start with the page', [log, running()], [[], 0]);
  m1.say_lazy();
  eq('and says so in its toplevel', m1.out, '{Starts when used}');
  await Promise.all([m1.proc_ready(), m1.proc_ready()]);
  eq('but when first used (once, if used again while it boots)', log, ['boot m1']);
  m1.out = '?- ';
  m1.say_lazy();
  eq('(a note that does not replace its output if it was used as the page started)', m1.out, '?- ');
  await m2.proc_ready(); await m3.proc_ready();
  eq('three may run at once', [log, running()], [['boot m1', 'boot m2', 'boot m3'], 3]);
  log.length = 0;
  await m1.proc_ready(); await m4.proc_ready();
  eq('a fourth one stops the one used least recently', [log, m2.proc_start, m2.cproc.state], [['stop m2', 'boot m4'], null, null]);
  eq('which says so in its toplevel', m2.out.includes('Stopped'), true);
  log.length = 0;
  await m2.proc_ready();
  eq('and starts again when used', log, ['stop m3', 'boot m2']);
  log.length = 0;
  m2.cproc.state = 1; // (running a query)
  m4.debugging = true;
  await m3.proc_ready();
  eq('one running a query, or with its debugger on, is not stopped', log, ['stop m1', 'boot m3']);
  log.length = 0;
  m3.cproc.state = 2; // (waiting for more solutions)
  await m1.proc_ready();
  eq('if none is idle, none is stopped, and one more runs', [log, running()], [['boot m1'], 4]);
  eq('one still booting is not idle', { ...P, proc_start: Promise.resolve(), cproc: { state: null }, debugging: false }.is_idle_mini(),
     false);
  const page = { ...P, lazy_proc: false, pgset: null, cell_data: { start: async () => { log.push('start page cell'); } } };
  log.length = 0;
  await page.proc_ready(); await page.start();
  eq('the other cells of a page start with it, as before', log, ['start page cell']);
  const m5 = mk_mini('m5');
  let fail = true;
  const boot = m5.cproc.ensure_started;
  m5.cproc.ensure_started = async function () { if (fail) { await null; throw new Error('404'); } return boot.call(this); };
  set.max_minis = 10;
  log.length = 0;
  let failed = null;
  await m5.proc_ready().catch((e) => { failed = e.message; });
  await null;
  eq('a mini playground whose start fails fails what used it', [failed, m5.proc_start], ['404', null]);
  fail = false;
  await m5.proc_ready();
  eq('and starts when used again', log, ['boot m5']);
}

section('the page says what Ciao is loading, if it takes a while');
{
  let now = 0;
  const timers = new Map(); // id -> [when, f]
  let next_id = 1;
  const wait = (ms) => {
    const until = now + ms;
    for (;;) {
      const due = [...timers].filter(([, [t]]) => t <= until).sort((a, b) => a[1][0] - b[1][0]);
      if (due.length === 0) break;
      const [id, [t, f]] = due[0];
      timers.delete(id);
      now = t;
      f();
    }
    now = until;
  };
  const env = {
    setTimeout: (f, ms) => { timers.set(next_id, [now + ms, f]); return next_id++; },
    clearTimeout: (id) => { timers.delete(id); },
    elem_cn: (kind, cn) => {
      const el = { className: cn, style: { display: '' }, dataset: {}, textContent: '', children: [], parent: null, on: {},
                   appendChild(e) { e.parent = this; this.children.push(e); },
                   insertBefore(e, ref) { e.parent = this; this.children.splice(this.children.indexOf(ref), 0, e); },
                   remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1); },
                   addEventListener(ev, f) { this.on[ev] = f; },
                   querySelector(sel) { return this.children.find((c) => c.className.split(' ').includes(sel.slice(1))) ?? null; } };
      return el;
    },
    document: { body: { appendChild(e) { env.box = e; } }, head: { appendChild(e) { env.styles.push(e.textContent); } },
                querySelector(sel) { return sel === '.pg-page-status' ? env.lpdoc_box : null; } },
    lpdoc_box: null, // (the box that lpdoc.js made as it loaded the playground, if any)
    page_status_css: src.match(/^const page_status_css = `([^`]*)`;$/m)[1],
    page_status_slow_note: src.match(/^const page_status_slow_note = '([^']*)';$/m)[1],
    performance: { now: () => now },
    styles: [],
  };
  const { PageStatus } = load(block(/^class PageStatus \{/, '', 'PageStatus'), env, ['PageStatus']);
  const ps = new PageStatus();
  const box = () => { // (what it says it is loading: its last line)
    const e = env.box?.children.at(-1);
    return (e === undefined || e.style.display === 'none') ? null : e.textContent;
  };
  const [a, b] = [{}, {}];
  ps.loading(a, 'Ciao'); wait(300); ps.loading(a, null); wait(1000);
  eq('a quick load is not shown', box(), null);
  ps.loading(a, 'Ciao'); wait(600);
  eq('a slow one is, after half a second', box(), 'Loading Ciao …');
  ps.loading(a, null); wait(100);
  ps.loading(b, 'Ciao'); wait(400);
  eq('and another one right after it is shown as the same', box(), 'Loading Ciao …');
  ps.loading(a, 'ciaopp');
  eq('loads at once are named together', box(), 'Loading Ciao, ciaopp …');
  ps.loading(b, null);
  eq('and what ends is no longer named', box(), 'Loading ciaopp …');
  ps.loading(a, null); wait(200);
  eq('it is still shown a little after all end', box(), 'Loading ciaopp …');
  wait(200);
  eq('and then hidden', box(), null);
  const classes = [...block(/^class PageStatus \{/, '', 'PageStatus').matchAll(/'(pg-page-status[-a-z ]*)'/g)]
    .flatMap((m) => m[1].split(' '));
  eq('it brings its own style, with a rule for each of its classes (a document keeps the lpdoc.css it was made with)',
     [env.styles, classes.filter((c) => !env.page_status_css.includes('.' + c + ' {'))], [[env.page_status_css], []]);
  const errors = () => env.box.children.slice(0, -1).map((e) => e.textContent);
  ps.error('Could not copy the link'); ps.error('MathJax could not be loaded'); ps.error('Could not copy the link');
  ps.loading(a, 'Ciao'); wait(600);
  eq('what went wrong is said above, once', [errors(), box()],
     [['Could not copy the link', 'MathJax could not be loaded'], 'Loading Ciao …']);
  ps.loading(a, null); wait(1000);
  eq('and stays when the load ends', [errors().length, box()], [2, null]);
  env.box.children[0].on.click();
  eq('until clicked', errors(), ['MathJax could not be loaded']);
  new PageStatus().error('Could not copy the link');
  eq('(with no empty line of what is loading under it, if nothing was loaded before)', [errors(), box()],
     [['Could not copy the link'], null]);
  env.lpdoc_box = env.elem_cn('div', 'pg-page-status');
  const lpdoc_line = env.elem_cn('div', 'pg-page-status-msg');
  lpdoc_line.textContent = 'Loading page components …';
  env.lpdoc_box.appendChild(lpdoc_line);
  const ps3 = new PageStatus();
  ps3.loading('page', 'page components');
  eq('the box that lpdoc.js shows as it loads the playground is taken over at once', lpdoc_line.textContent,
     'Loading page components …');
  ps3.loading('page', null); ps3.loading(a, 'Ciao');
  eq('to say what is loaded next', lpdoc_line.textContent, 'Loading Ciao …');
  ps3.loading(a, null); wait(400);
  eq('until it is hidden', lpdoc_line.style.display, 'none');
  env.lpdoc_box = null;
  const lpdoc_src = readFileSync(join(dirname(SRC), '../../lpdoc/etc/lpdoc.js'), 'utf8');
  eq('(lpdoc.js gives its box the same style)', lpdoc_src.match(/^var lpdoc_page_status_css = `([^`]*)`;$/m)?.[1] === env.page_status_css,
     true);
  const note = env.page_status_slow_note;
  const ps4 = new PageStatus();
  ps4.loading(a, 'Ciao'); wait(600);
  eq('a load shown for a while', box(), 'Loading Ciao …');
  wait(4800);
  eq('(not yet 5 s after it appeared)', box(), 'Loading Ciao …');
  wait(200);
  eq('says, 5 s after it appeared, that it can take a while on slow connections', box(), 'Loading Ciao …' + note);
  ps4.loading(b, 'ciaopp');
  eq('also as what is loaded changes', box(), 'Loading Ciao, ciaopp …' + note);
  ps4.loading(a, null); ps4.loading(b, null); wait(400);
  ps4.loading(a, 'Ciao'); wait(600);
  eq('but not a load shown again after it was hidden, until 5 s more', box(), 'Loading Ciao …');
  ps4.loading(a, null); wait(400);
  env.lpdoc_box = env.elem_cn('div', 'pg-page-status');
  const lpdoc_line2 = env.elem_cn('div', 'pg-page-status-msg');
  lpdoc_line2.textContent = 'Loading page components …';
  lpdoc_line2.dataset.since = String(now - 4000); // (as lpdoc.js leaves it)
  env.lpdoc_box.appendChild(lpdoc_line2);
  const ps5 = new PageStatus();
  ps5.loading('page', 'page components'); wait(1000);
  eq('the 5 s count from when lpdoc.js showed the box', lpdoc_line2.textContent, 'Loading page components …' + note);
  env.lpdoc_box = null;
  eq('(lpdoc.js says the same)', lpdoc_src.match(/^var lpdoc_page_status_slow_note = '([^']*)';$/m)?.[1], note);
  const said = [];
  const C = load('const methods = {' + method('loading') + '};', { page_status: { loading(who, what) { said.push(what); } } },
                 ['methods']).methods;
  const tl = (clean) => ({ ...C, needs_clean_output: clean, out: '?- ', set_note(t) { this.out = '{' + t + '}'; } });
  const [fresh, used] = [tl(true), tl(false)];
  fresh.loading('Ciao'); used.loading('Ciao');
  eq('a toplevel with no output yet says it too', [fresh.out, used.out, said], ['{Loading Ciao ...}', '?- ', ['Ciao', 'Ciao']]);
  const errs = [];
  const F = load('const methods = {' + method('load_failed') + '};', { page_status: { error(t) { errs.push(t); } } },
                 ['methods']).methods;
  const tl2 = (clean, out) => {
    const t = { ...F, needs_clean_output: clean, out: out, set_note(x) { t.out = '{' + x + '}'; },
                display(x) { t.out += x; }, reveal_end() {} };
    t.editor = { get_value: () => t.out };
    return t;
  };
  const [fresh2, at_prompt, after_query] = [tl2(true, '{...}'), tl2(false, '?- '), tl2(false, '?- analyze.\n')];
  fresh2.load_failed('Ciao', new Error('Failed to fetch'));
  at_prompt.load_failed('Ciao', new Error('Failed to fetch'));
  after_query.load_failed('ciaopp', new Error('Failed to fetch'));
  eq('what could not be loaded is said in the page, and in place of the output or after it, on a line of its own',
     [errs, fresh2.out, at_prompt.out, after_query.out],
     [['Could not load Ciao: Failed to fetch', 'Could not load Ciao: Failed to fetch', 'Could not load ciaopp: Failed to fetch'],
      '{Could not load Ciao: Failed to fetch}', '?- \n{Could not load Ciao: Failed to fetch}\n\n',
      '?- analyze.\n{Could not load ciaopp: Failed to fetch}\n\n']);
}

section('a request to the Ciao worker that fails is a promise rejected (ciao-worker.js)');
{
  const w_lines = readFileSync(join(dirname(SRC), '../../ciaowasm/src/ciao-worker.js'), 'utf8').split('\n');
  const from = w_lines.findIndex((l) => /^class CiaoPromiseProxy \{/.test(l));
  const to = w_lines.findIndex((l, i) => i > from && /^\}\s*$/.test(l));
  const { CiaoPromiseProxy } = load(w_lines.slice(from, to + 1).join('\n'), {}, ['CiaoPromiseProxy']);
  const run = async (p) => p; // (as LLCiaoW.#run, an async function that returns the proxy)
  const [ok, bad, late] = [new CiaoPromiseProxy(), new CiaoPromiseProxy(), new CiaoPromiseProxy()];
  const got = [];
  const r1 = run(ok).then((v) => got.push(['value', v]));
  const r2 = run(bad).then((v) => got.push(['value', v]), (e) => got.push(['error', e.message]));
  bad.setError(new Error('404'));
  ok.setValue(42);
  late.setError(new Error('before then'));
  const r3 = run(late).catch((e) => got.push(['error', e.message]));
  await Promise.all([r1, r2, r3]);
  eq('its value, or its error, also if it failed before it was awaited',
     got.sort(), [['error', '404'], ['error', 'before then'], ['value', 42]]);
}

section('the keys of the commands, in each set of key bindings');
{
  const from = src.indexOf('const command_keys = {');
  const ck = src.slice(from, src.indexOf('\n};', from) + 3);
  let in_use = 'emacs';
  const K = load(ck + '\n' + ['system_name', 'keys_of', 'key_label', 'shown_key', 'title_with_key'].map(fun).join('\n'),
                 { key_bindings_in_use: () => in_use, navigator: { platform: 'MacIntel' } },
                 ['command_keys', 'system_name', 'keys_of', 'key_label', 'shown_key', 'title_with_key']);
  eq('the keys of the system are named after it',
     [['MacIntel', ''], ['Win32', ''], ['Linux x86_64', 'Mozilla/5.0 (X11; Linux x86_64)'],
      ['Linux x86_64', 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)'], ['Linux armv8l', 'Mozilla/5.0 (Linux; Android 14)'],
      ['iPad', ''], ['', '']].map(([p, ua]) => K.system_name(p, ua)),
     ['macOS', 'Windows', 'GNU/Linux', 'ChromeOS', 'Android', 'iOS', 'System']);
  eq('an Emacs key is shown as in Emacs, a shifted letter in capitals',
     ['C-c S-d', 'C-x C-s', 'M-g g', 'C-c i S-g'].map((k) => K.key_label(k, 'emacs')), ['C-c D', 'C-x C-s', 'M-g g', 'C-c i G']);
  eq('a key of the system as on a Mac', ['Mod-S-RET', 'Mod-s', 'C-g', 'Mod-M-f', 'ESC'].map((k) => K.key_label(k, 'system', true)),
     ['⇧⌘↩', '⌘S', '⌃G', '⌥⌘F', 'Esc']);
  eq('and elsewhere', ['Mod-S-RET', 'Mod-h', 'C-g', 'ESC'].map((k) => K.key_label(k, 'system', false)),
     ['Ctrl+Shift+Enter', 'Ctrl+H', 'Ctrl+G', 'Esc']);
  eq('a key of the platform in the Emacs set is shown as such', K.key_label('Mod-S-z', 'emacs', true), '⇧⌘Z');
  eq('a command has its keys in each set', K.keys_of('load'), { emacs: 'C-c l', system: 'Mod-RET' });
  eq('a key alone is of the Emacs set only (as those of LPTP)', K.keys_of('C-c i s'), { emacs: 'C-c i s', system: null });
  eq('every command says its key, or none, in both sets',
     Object.values(K.command_keys).every((c) => 'emacs' in c && 'system' in c), true);
  const clashes = (set) => { const ks = Object.values(K.command_keys).map((c) => c[set]).filter((k) => k !== null);
                             return ks.filter((k, i) => ks.indexOf(k) !== i); };
  eq('no two commands share a key in a set', [clashes('emacs'), clashes('system')], [[], []]);
  // (the names that tr_key in editor_mo.js knows: a capital letter is S- and the letter)
  const key_name = /^((C|M|S|Mod)-)*([a-z0-9]|[-=[\]\\;',./`<>_@%]|SPC|RET|LFD|ESC|DEL|BS|TAB|INS|HOME|END|PGUP|PGDN|LEFT|RIGHT|UP|DOWN|F[0-9]+)$/;
  eq('every key is written with names that the editor knows',
     Object.values(K.command_keys).flatMap((c) => [c.emacs, c.system]).filter((k) => k !== null)
       .flatMap((k) => k.split(' ')).filter((part) => !key_name.test(part)), []);
  eq('a title gives the key of the set in use', K.title_with_key('Load code', 'load'), 'Load code (C-c l)');
  in_use = 'system';
  eq('which changes with it', K.title_with_key('Load code', 'load'), 'Load code (⌘↩)');
  eq('and says none if there is none', [K.title_with_key('Other area', 'other_area'), K.shown_key('C-c i s')],
     ['Other area', null]);
}

section('help from the manuals (pg_doc.js)');
{
  // (a module of its own, read and loaded as the rest)
  const doc_src = readFileSync(join(dirname(SRC), 'pg_doc.js'), 'utf8').replace(/^export /gm, '');
  const D = load(doc_src, { urlPREFIX: '', fetch: null, DOMParser: null },
                 ['index_entries', 'entries_for', 'completions', 'head_args', 'call_snippet', 'call_arity', 'first_sentence',
                  'code_blocks', 'code_at']);
  const manuals = [{ dir: 'ciao.html', index: { manual: 'ciao', fields: ['name', 'arity', 'kind', 'module', 'url', 'head', 'from'], entries: [
    ['append', 3, 'pred', 'classic_predicates', 'classic_predicates.html#append/3', null, 'lists'],
    ['append', 3, 'pred', 'lists', 'lists.html#append/3', 'append(Xs,Ys,Zs)', null],
    ['append', 2, 'pred', 'llists', 'llists.html#append/2', null, null],
    ['lists', null, 'lib', 'lists', 'lists.html', null, null],
    ['apply', 2, 'pred', 'hiord', 'hiord.html#apply/2', 'apply(G,Args)', null]] } },
                   { dir: 'lpdoc.html', index: { manual: 'lpdoc_ref_man', fields: ['name', 'arity', 'kind', 'module', 'url'], entries: [
    ['doc', 2, 'decl', 'doccomments', 'doccomments.html#doc/2']] } }];
  const es = D.index_entries(manuals, '/ciao/build/doc');
  eq('the entries of the indices of the manuals, with their URLs made absolute, from the directory of each',
     [es.length, es[1].url, es[1].manual, es[5].url], [6, '/ciao/build/doc/ciao.html/lists.html#append/3', 'ciao',
                                                       '/ciao/build/doc/lpdoc.html/doccomments.html#doc/2']);
  eq('which also names the manual (not its main module)', es[5].manual, 'lpdoc');
  eq('a field that a manual does not give is null', [es[5].head, es[5].from], [null, null]);
  eq('the entries for a name and arity, where it is defined before where it is reexported',
     D.entries_for(es, 'append', 3).map((e) => e.module), ['lists', 'classic_predicates']);
  eq('and of any arity', D.entries_for(es, 'append', null).map((e) => e.module), ['lists', 'llists', 'classic_predicates']);
  const cs = D.completions(es, 'ap');
  eq('completions: one for each name and arity of code, the best, with where else it is',
     cs.map((c) => [c.name, c.arity, c.module, c.also]),
     [['append', 3, 'lists', ['classic_predicates']], ['append', 2, 'llists', []], ['apply', 2, 'hiord', []]]);
  eq('not libraries, which are not names in the code', D.completions(es, 'lis'), []);
  eq('the arguments of a head', [D.head_args('append(Xs,Ys,Zs)'), D.head_args('f(g(A,B),[C,D])'), D.head_args('true')],
     [['Xs', 'Ys', 'Zs'], ['g(A,B)', '[C,D]'], []]);
  eq('what is inserted: the call, with its arguments to fill in',
     D.call_snippet('append', 3, 'append(Xs,Ys,Zs)'), 'append(${1:Xs}, ${2:Ys}, ${3:Zs})');
  eq('numbered if the head is not known, or does not agree with the arity',
     [D.call_snippet('foo', 2, null), D.call_snippet('foo', 2, 'foo(X)')], ['foo(${1}, ${2})', 'foo(${1}, ${2})']);
  eq('just the name for an atom', [D.call_snippet('nl', 0, null), D.call_snippet('lists', null, null)], ['nl', 'lists']);
  eq('a $ or a } in an argument is escaped', D.call_snippet('f', 1, 'f($X})'), 'f(${1:\\$X\\}})');
  eq('the arity of a call, from the text after the name',
     ['(A, f(B, C), [D, E])', '(X)', '()', ' :- true', '(A, "a,b", \'c,d\', 0\',)', '(A, B'].map(D.call_arity),
     [3, 1, 0, 0, 4, null]);
  eq('the first sentence of a text', [D.first_sentence('Zs is Ys appended to Xs.  More here.'), D.first_sentence('No end')],
     ['Zs is Ys appended to Xs.', 'No end']);
  eq('a dot that does not end a sentence (e.g., in a number) is not its end',
     D.first_sentence('It is 3.14 or so. Then more.'), 'It is 3.14 or so.');
  const DOC = ['\\title T', '', '```ciao {runnable}', 'p :- append(X, Y, Z).', '```', '', 'Text with append.', '',
               '~~~', '```ciao', 'shown(as, text).', '```', '~~~', '', '```js', 'f();', '```', '', '```prolog', 'q.'];
  eq('the blocks of Ciao code in a document: ``` ciao or prolog, with attributes or not, one not closed yet to the end',
     D.code_blocks(DOC), [{ first: 4, last: 4 }, { first: 20, last: 20 }]);
  eq('not those shown as text in a ~~~ block, nor those of other languages',
     [D.code_at(DOC, 11), D.code_at(DOC, 16)], [null, null]);
  eq('in a block, the code of all of them is given (for the names in it)', D.code_at(DOC, 4), 'p :- append(X, Y, Z).\nq.');
  eq('not in the text, nor on a fence', [D.code_at(DOC, 7), D.code_at(DOC, 3)], [null, null]);
  const DOC2 = ['Text.', '\\begin{codeblock}{ciao}{runnable}', 'p :- q.', '\\end{codeblock}', '',
                '@begin{codeblock}{c}', 'f();', '@end{codeblock}', '',
                '~~~', '\\begin{codeblock}{ciao}', 'shown.', '\\end{codeblock}', '~~~', '',
                '  @begin{codeblock}{prolog}', '  r.'];
  eq('also those written as a codeblock environment, with \\ or @ (indented or not), one not closed yet to the end',
     D.code_blocks(DOC2), [{ first: 3, last: 3 }, { first: 17, last: 17 }]);
}

section('what a query of a page sees: the nearest version above it of each file');
{
  const { query_scope_plan } = load(fun('query_scope_plan'), {}, ['query_scope_plan']);
  const v = (pos, file, n, current = true) => ({ pos, file, n, current });
  const plan = (loaded, qpos) => query_scope_plan(loaded, qpos)?.map((x) => [x.pos, x.reload]) ?? null;
  eq('loaded in the order of the page: nothing to do', plan([v(0, '/a.pl', 1), v(2, '/b.pl', 2)], 3), null);
  eq('nothing loaded above the query: nothing to do', plan([v(2, '/b.pl', 1)], 1), null);
  eq('a cell below was loaded after the one above: the one above is imported again',
     plan([v(0, '/a.pl', 1), v(2, '/b.pl', 2)], 1), [[0, false]]);
  eq('and then that is right as it is', plan([v(0, '/a.pl', 3), v(2, '/b.pl', 2)], 1), null);
  eq('those above, imported out of the order of the page: again, in its order',
     plan([v(0, '/a.pl', 2), v(1, '/b.pl', 1)], 2), [[0, false], [1, false]]);
  eq('a later version of the file is in the process: the one above is loaded again',
     plan([v(0, '/app.pl', 1, false), v(2, '/app.pl', 2)], 1), [[0, true]]);
  eq('below both versions, the later one is seen', plan([v(0, '/app.pl', 1, false), v(2, '/app.pl', 2)], 3), null);
  eq('of the versions above, only the nearest one',
     plan([v(0, '/app.pl', 3), v(1, '/app.pl', 2, false), v(3, '/b.pl', 1)], 2), [[1, true]]);
}

section('moving between cells with the arrows');
{
  const M = load(fun('is_seen') + '\nconst methods = {' + method('move_to_cell') + ',\n' + method('arrows_target') + '};',
                 {}, ['methods']).methods;
  let focused = null;
  const editor = (c, lines) => ({ get_position: () => ({ col: c.at?.[0] ?? 1, row: c.at?.[1] ?? 1 }),
                                  get_line_count: () => lines.length, get_line_length: (r) => lines[r - 1].length,
                                  set_position: (col, row) => { c.at = [col, row]; }, to_last_row: () => {}, reveal_line: () => {},
                                  set_focus: () => { focused = c.name; } });
  const cell = (name, lines, seen = true, query = false) => {
    const c = { name: name, at: null, cell_data: { is_query: () => query } };
    const ed = editor(c, lines);
    const el = { checkVisibility: () => seen, scrollIntoView: () => {} };
    if (query) Object.assign(c, { editor: null, toplevel: { editor: ed, prompt: '?- ' }, toplevel_el: el });
    else Object.assign(c, { editor: ed, editor_el: el, toplevel: null });
    c.arrows_target = M.arrows_target;
    return c;
  };
  const A = cell('A', ['p(X) :-', '    q(X).']);
  const H = cell('H', ['h.'], false);            // (e.g., on another slide)
  const N = { arrows_target: () => null };       // (nothing to edit)
  const B = cell('B', ['r.', 's.']);
  const set = { cells: [A, H, N, B] };
  A.at = [7, 2];
  eq('down from the last line: to the first line of the next cell seen, the column within it',
     [M.move_to_cell.call(set, A, 1), focused, B.at], [true, 'B', [3, 1]]);
  B.at = [2, 1];
  eq('up from the first line: to the last line of the one before, at the same column',
     [M.move_to_cell.call(set, B, -1), focused, A.at], [true, 'A', [2, 2]]);
  focused = null;
  eq('none above the first, nor below the last',
     [M.move_to_cell.call(set, A, -1), M.move_to_cell.call(set, B, 1), focused], [false, false, null]);
  const Q = cell('Q', ['?- p(X,', '     Y).', '', 'X = a ?'], true, true);
  set.cells = [A, Q, B];
  A.at = [1, 2];
  B.at = [6, 1];
  eq('into a query: from above to its first line, not in the prompt; from below to the last line of its answers',
     [M.move_to_cell.call(set, A, 1), Q.at, M.move_to_cell.call(set, B, -1), Q.at], [true, [4, 1], true, [6, 4]]);
}

console.log('\n' + (n - bad) + '/' + n + ' passed');
process.exit(bad ? 1 : 0);
