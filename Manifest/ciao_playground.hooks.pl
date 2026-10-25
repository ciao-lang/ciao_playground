:- module(_, [], [ciaobld(bundlehooks)]).

:- use_module(ciaobld(third_party_custom)).

% :- compilation_fact(use_codemirror). % base for editor component
:- compilation_fact(use_yjs). % collaborative edition

% (hook)
'$builder_hook'(custom_run(fetch_externals, [])) :- !,
    third_party_custom_install(ciao_playground).

% (also dependencies of ciaowasm, but needed here by prepare_build_bin)
m_bundle_foreign_dep(ciao_playground, cmd, 'node', 'Node (http://nodejs.org)').
m_bundle_foreign_dep(ciao_playground, cmd, 'npm', 'NPM (http://www.npmjs.com)').
% (bundler)
m_bundle_foreign_dep(ciao_playground, npm, 'esbuild', 'ESBuild (https://esbuild.github.io/)').

% (split.js for resizable splits)
m_bundle_foreign_dep(ciao_playground, npm, 'split.js', 'Split.js https://split.js.org/').
% (editor component)
:- if(defined(use_codemirror)).
m_bundle_foreign_dep(ciao_playground, npm, '@codemirror/state', 'CodeMirror6 (state)').
m_bundle_foreign_dep(ciao_playground, npm, '@codemirror/view', 'CodeMirror6 (view)').
m_bundle_foreign_dep(ciao_playground, npm, '@codemirror/commands', 'CodeMirror6 (commands)').
m_bundle_foreign_dep(ciao_playground, npm, '@codemirror/language', 'CodeMirror6 (language)').
m_bundle_foreign_dep(ciao_playground, npm, '@codemirror/autocomplete', 'CodeMirror6 (autocomplete)').
m_bundle_foreign_dep(ciao_playground, npm, '@codemirror/search', 'CodeMirror6 (search)').
m_bundle_foreign_dep(ciao_playground, npm, '@lezer/highlight', 'Lezer (for CodeMirror6)').
m_bundle_foreign_dep(ciao_playground, npm, '@lezer/generator', 'Lezer (generator)'). % (dev dependency)
% (optional for default emacs bindings)
%% TODO: not very useful?
%% m_bundle_foreign_dep(ciao_playground, npm, '@replit/codemirror-emacs', 'Emacs bindings for CodeMirror6').
:- else. % monaco
m_bundle_foreign_dep(ciao_playground, npm, 'monaco-editor@0.38', 'https://microsoft.github.io/monaco-editor/index.html').
:- endif.
% (optional for sharing)
:- if(defined(use_yjs)).
%m_bundle_foreign_dep(ciao_playground, npm, 'y-webrtc', 'WebRTC connector for Yjs').
m_bundle_foreign_dep(ciao_playground, npm, 'y-websocket', 'Websocket connector for Yjs').
m_bundle_foreign_dep(ciao_playground, npm, '@y/websocket-server', 'Websocket server for Yjs (development)').
:- if(defined(use_codemirror)).
m_bundle_foreign_dep(ciao_playground, npm, 'y-codemirror.next', 'Y.Text bindings for CodeMirror6').
:- else. % monaco
m_bundle_foreign_dep(ciao_playground, npm, 'y-monaco', 'Y.Text bindings for Monaco').
:- endif.
:- endif.
% (optional extension) MathJax 4, with the font Fira Math (sans-serif), as
% lpdoc's html (see its mathjax_font setting)
m_bundle_foreign_dep(ciao_playground, npm, 'mathjax@4', 'https://www.mathjax.org').
m_bundle_foreign_dep(ciao_playground, npm, '@mathjax/mathjax-fira-font@4', 'https://www.mathjax.org').

bundle_alias(Bundle) := ~atom_concat('--alias:@', ~atom_concat(Bundle, ~atom_concat('=', ~bundle_path(Bundle, '.')))).

:- if(defined(use_codemirror)).
editor_alias := '--alias:EDITOR=./cm/editor_cm.js'. % codemirror6 version
:- else. % monaco
editor_alias := '--alias:EDITOR=./mo/editor_mo.js'. % monaco version
:- endif.
:- if(defined(use_yjs)).
:- if(defined(use_codemirror)).
collab_alias := '--alias:COLLAB=./cm/collab_cm.js'. % codemirror6 version
:- else. % monaco
collab_alias := '--alias:COLLAB=./mo/collab_mo.js'. % monaco version
:- endif.
:- else. % no collab
collab_alias := '--alias:COLLAB=./collab_none.js'. % both, disabled
:- endif.

% ---------------------------------------------------------------------------
% Call esbuild

:- use_module(ciaobld(grade_wasm), [build_js/3]). % TODO: avoid direct use!

% TODO: move to builder?

'$builder_hook'(prepare_build_bin) :-
    third_party_custom_ensure(ciao_playground),
    generate_grammar,
    build_ciao_playground_js.

build_ciao_playground_js :-
    build_js(ciao_playground, 'src/ciao_playground.js', [
        '--external:fs/promises', % for ciao-ll.js
        ~bundle_alias(core),
        ~bundle_alias(ciaowasm),
        ~editor_alias,
        ~collab_alias]).

% ---------------------------------------------------------------------------

:- use_module(ciaobld(third_party_custom), [third_party_custom_path/2]).
:- use_module(library(process)).
:- use_module(library(pathnames)).
:- use_module(library(bundle/bundle_paths), [bundle_path/3]).

:- if(defined(use_codemirror)).
% Generate lezer (codemirror) grammar for syntax highlight, etc.
generate_grammar :-
    NodePath = ~third_party_custom_path(node_modules),
    Gen = ~path_concat(NodePath, '.bin/lezer-generator'),
    SrcDir = ~bundle_path(ciao_playground, 'src/cm'),
    process_call(Gen, ['ciao-prolog.grammar', '-o', 'ciao-prolog.grammar.js'], [cwd(SrcDir)]),
    process_call(Gen, ['ciao-toplevel.grammar', '-o', 'ciao-toplevel.grammar.js'], [cwd(SrcDir)]).
:- else.
generate_grammar.
:- endif.

% ---------------------------------------------------------------------------
% Prepare site/ for distribution (or file serving)

:- use_module(ciaobld(site_aux)).

% (hook)
'$builder_hook'(custom_run(dist, [])) :- !,
    site_build.

site_build :-
    % TODO: explain: this is similar to linking an executable!
    %   (it puts all resources together)
    site_copy_files,
    site_link_builddoc, % TODO: also done in ciao-serve, needed?
    site_doc_index,
    site_link_npm_node_modules.

:- use_module(ciaobld(config_common), [site_root_dir/1]).
:- use_module(library(bundle/bundle_paths), [bundle_path/4]).
:- use_module(library(pathnames), [path_concat/3]).
:- use_module(library(system), [directory_files/2]).
:- use_module(library(stream_utils), [file_to_string/2, string_to_file/2]).
:- use_module(library(sort), [sort/2]).
:- use_module(library(aggregates), [findall/3]).

% What the manuals of the site define, for the completion of names and
% the help in some of the editors: a list with the index.json of each
% of them (written by lpdoc, see write_json_index/1 in
% autodoc_html.pl), as {"dir": Dir, "index": Index}, with the
% directory of the manual (named after its output, not after its main
% module, as the index), as /playground/doc_index.json. The manuals
% included are all those generated, as for the help of the Emacs mode.
site_doc_index :-
    DocDir = ~bundle_path(core, builddir, 'doc'),
    ( file_exists(DocDir) -> directory_files(DocDir, Fs0) ; Fs0 = [] ),
    sort(Fs0, Fs),
    findall(Text, manual_index(DocDir, Fs, Text), Texts),
    json_array(Texts, Index),
    path_concat(~site_root_dir, 'playground/doc_index.json', File),
    string_to_file(Index, File).

manual_index(DocDir, Fs, Text) :-
    member(F, Fs),
    atom_concat(_, '.html', F),
    path_concat(DocDir, F, Dir),
    path_concat(Dir, 'index.json', File),
    file_exists(File),
    file_to_string(File, Index),
    atom_codes(F, FS),
    append("{\"dir\":\""||FS, "\",\"index\":"||Index1, Text),
    append(Index, "}", Index1).

json_array(Texts, "["||Index) :- json_items(Texts, Index).

json_items([], "]").
json_items([T], Index) :- !, append(T, "]", Index).
json_items([T|Ts], Index) :- append(T, ","||Index0, Index), json_items(Ts, Index0).

site_copy_files :-
    site_glob_cp(lpdoc, 'etc', '*.css', '/css'), % (for lpdoc.css) % TODO: better way?
    site_glob_cp(lpdoc, 'etc', '*.js', '/js'), % (for lpdoc.js) % TODO: better way?
    % (copy build/js)
    site_glob_cp(ciao_playground, builddir, 'js', 'ciao_playground.js', '/playground/js'),
    site_glob_cp(ciao_playground, builddir, 'js', 'ciao_playground.js.map', '/playground/js'),
    % (copy rest of sources)
    site_glob_cp(ciao_playground, 'src', '*.html', '/playground'),
    site_glob_cp(ciao_playground, 'src/mo', 'ciao-language.js', '/playground/js/syntax'), % TODO: only for Monaco, not codemirror
    site_glob_cp(ciao_playground, 'src/mo', 'ciao-toplevel-language.js', '/playground/js/syntax'), % TODO: only for Monaco, not codemirror
    site_glob_cp(ciao_playground, 'src/mo', 'lpdoc-markdown-language.js', '/playground/js/syntax'), % TODO: only for Monaco, not codemirror
    site_glob_cp(ciao_playground, 'src/css', '*.css', '/playground/css'),
    site_glob_cp(ciao_playground, 'src/images', '*.png', '/playground/images'),
    site_glob_cp(ciao_playground, 'src/images', '*.svg', '/playground/images'),
    site_glob_cp(core, 'library/menu/etc', '*.css', '/playground/css'), % (for ciao_menu.css)
    % (part of the manual)
    site_glob_cp(ciao_playground, 'examples', '*.tex', '/playground/examples'),
    site_glob_cp(ciao_playground, 'examples', '*.sty', '/playground/examples'),
    site_glob_cp(ciao_playground, 'examples', '*.png', '/playground/examples'),
    site_glob_cp(ciao_playground, 'examples', '*.pdf', '/playground/examples'),
    site_glob_cp(ciao_playground, 'examples', '*.docx', '/playground/examples'),
    site_glob_cp(ciao_playground, 'examples', '*.md', '/playground/examples'),
    site_glob_cp(ciao_playground, 'examples', '*.lpdoc', '/playground/examples').

% ---------------------------------------------------------------------------
% (helper for other playgrounds)

:- use_module(library(bundle/bundle_paths), [bundle_path/3]).
:- use_module(engine(internals), ['$bundle_id'/1]).
:- use_module(library(system), [file_exists/1]).
:- use_module(library(streams), [display/1, nl/0]).

% (hook)
% List bundles that have a playground/ directory
'$builder_hook'(custom_run(list_playgrounds, [])) :- !,
    ( % (failure-driven loop)
      '$bundle_id'(Bndl),
        bundle_path(Bndl, 'playground', PG),
        file_exists(PG),
        display(Bndl), nl,
        fail
    ; true
    ).

% (hook)
% Site copy playground/ directory
'$builder_hook'(custom_run(dist_playground, [Bndl])) :- !,
    site_glob_cp(Bndl, 'playground', '*.html', '/playground'),
    site_glob_cp(Bndl, 'playground', '*.js', '/playground/js').


% ---------------------------------------------------------------------------
% Tests

% (hook)
% The tests of the JavaScript of the playground (they only need node,
% not the bundle built)
'$builder_hook'(test) :- !,
    check_node_version(14),
    process_call(path(node), ['ciao_playground.test.mjs'],
                 [cwd(~bundle_path(ciao_playground, 'src')), status(0)]).

:- use_module(engine(messages_basic), [message/2]).
:- use_module(library(lists), [append/3, member/2]).

% The code tested is kept to the syntax of node 14, the one in the CI
% image (e.g., it has ?? and ?., but not ||=); an older one would only
% report a syntax error in it
check_node_version(Min) :-
    process_call(path(node), ['--version'], [stdout(string(Out)), status(0)]),
    ( Out = [0'v|Cs], append(Ds, [0'.|_], Cs), number_codes(Major, Ds), Major >= Min ->
        true
    ; ( append(Version, [0'\n], Out) -> true ; Version = Out ),
      message(error, ['node ', $$(Version), ' is too old for the tests of the playground: ',
                      'they need version ', Min, ' or newer']),
      fail
    ).
