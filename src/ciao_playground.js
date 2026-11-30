/**
 * @title The Ciao Prolog playground
 * 
 * This file implements several components for editing Prolog files
 * and executing them interactively using Ciao toplevel processes.
 * The editor component is based on the Monaco editor. The Ciao
 * toplevel makes use of CiaoWasm to run locally in the browser.
 *
 * @author The Ciao Development Team
 */

/* (must be loaded from lpdoc.js) */

/* --------------------------------------------------------------------------- */
// * Playground defaults

import { splash_code_pl, splash_code_md } from './splash.js';
import { example_list } from './examples.js';

const playgroundCfg_defaults = {
  title: "Prolog playground",
  with_header: true,
  with_github_stars: true,
  has_new_button: true,
  has_ext_mode_button: true,
  has_file_button: true,
  //
  has_load_button: true,
  has_doc_button: true,
  has_debug_button: true,
  has_toggle_presentation_button: true,
  has_toggle_on_the_fly_button: true,
  has_hide_top_button: true,
  has_run_tests_button: true,
  has_acheck_button: true,
  has_spec_button: true,
  has_browse_analysis_opts_button: true,
  has_lptp_button: false,
  //
  has_collab_button: true,
  has_share_button: true,
  //
  has_layout_button: true,
  has_edit_button: true,
  has_examples_button: true,
  window_layout: ['E','T'],
  doc_window_layout: ['E','Pt'], // (for a document, see mode_layout)
  //
  storage_key: 'code', // key for local storage of draft program
  //
  splash_dialog: true,
  // a dictionary for each accepted file ext, or just a string (legacy)
  // Note: we use those keys to enable/disable each particular new button
  splash_code: {
    '.pl': splash_code_pl, 
    '.md': splash_code_md,
    '.lpdoc': splash_code_md // TODO: just testing so that .lpdoc files can also be opened
  }, 
  example_list: example_list,
  // Delay for saving when content changes (milliseconds)
  // (do not set too low if files are large)
  autosave_delay: 200,
  // Amend code (add module, etc.)
  amend_on_save: true,
  // Auto-* actions (on start and restart)
  auto_action: null, // This set later depending on whether .md, .pl, etc.
  // Do auto-* actions on the fly (as document changes)
  on_the_fly: false,
  // Keep worker alive (only when window.lpdocCfg?.mode=='runnable' at this moment)
  runnable_keep_alive: true
};

// TODO: make it nicer
// (Config for miniplayground)
var miniPlaygroundCfg = {
  with_header: false,
  has_new_button: false,
  has_edit_button: false,
  has_examples_button: false, // (unless asked for, see mini_menu_cfg)
  has_ext_mode_button: false,
  has_file_button: false,
  //
  has_load_button: false,
  has_doc_button: false,
  has_debug_button: false, // (unless asked for, see mini_menu_cfg)
  has_toggle_presentation_button: false,
  has_toggle_on_the_fly_button: false,
  has_hide_top_button: false,
  has_run_tests_button: false,
  has_acheck_button: false,
  has_spec_button: false,
  has_browse_analysis_opts_button: false,
  //
  has_collab_button: false,
  has_share_button: false,
  //
  has_layout_button: false,
  on_the_fly: true,
  storage_key: null // (program is never stored)
};

/* --------------------------------------------------------------------------- */
// * File extensions 

import { file_ext_def, file_ext_is_doc } from './file_exts.js';

/* Get an array of active file extensions in this playground */
function get_allowed_file_exts(pgCfg) {
  if (typeof pgCfg.splash_code === 'string') { // legacy
    return ['.pl'];
  } else { // get extensions from splash code
    return Object.keys(pgCfg.splash_code);
  }
}

/* Get splash code for the given extension */
function get_splash_code_for_ext(pgCfg, ext) {
  let str;
  if (typeof pgCfg.splash_code === 'string') { // legacy
    str = pgCfg.splash_code;
  } else {
    str = pgCfg.splash_code[ext];
  }
  return new FullCellData({focus:str, ext:ext, origin:'splash'});
}

/* Default file extension for splash code */
function splash_default_ext(pgCfg) {
  return get_allowed_file_exts(pgCfg)[0];
}

// ---------------------------------------------------------------------------
// * LPTP extension

import { setup_lptp_buttons,  run_lptp_cell } from './pg_lptp.js';
import { doc_index, completions, entries_for, call_snippet, call_arity, entry_doc, code_at } from './pg_doc.js';

/* --------------------------------------------------------------------------- */

// window.lpdocCfg.mode (usually set from lpdoc):
//   'raw': do not setup pgset (custom setups)
//   'runnable': setup runnable code blocks in a LPdoc document
//   'playground': setup a playground
if (window.lpdocCfg?.mode === undefined) {
  throw('ERROR: loading ciao_playground.js without window.lpdocCfg');
}

// ===========================================================================
// * Dynamically load dependencies

// Ciao menu html library
import { Menu } from '@core/library/menu/etc/ciao_menu.js';

// Ciao engine and interface (ciaowasm)
import { QueryState, ToplevelProc } from '@ciaowasm/src/ciao-prolog.js';

globalThis.ToplevelProc = ToplevelProc; // TODO: required by multi.html; remove once we turn this into a module!

// Default timeout of the tests: 10 s (the standard Ciao default, 10 min, is longer than query_timeout);
// a page whose toplevelCfg gives its own special_query (e.g., s(CASP)'s) may have no tests
globalThis.toplevelCfg.special_query.run_tests_in_module?.on_init.push(
  'set_prolog_flag(unittest_default_timeout, 10000)');

// ---------------------------------------------------------------------------
// * Editor component

// (EDITOR defined in ciao_playground.hooks.pl)
import { create_pg_editor, editor_update_theme, use_key_bindings, key_bindings_in_use, set_doc_help } from 'EDITOR';

// (COLLAB defined in ciao_playground.hooks.pl)
import { can_do_collab } from 'COLLAB';

// ---------------------------------------------------------------------------
// * UI - Main playground cell class

import Split from 'split.js'; // (external)
import { Layout, layout_modif_list, Vis } from './ui_aux.js';

/** A playground cell with an IDE layout */
class PGCell {
  constructor(cproc) {
    this.pgCfg = Object.assign({...playgroundCfg_defaults}, globalPlaygroundCfg); // TODO: allow as param? get from cell_data?
    this.editor = null;
    this.toplevel = null;
    this.previewEd = null; // TODO: extend to multiple editor buffers
    // Autosave
    this.autosave_timer = null; // timer
    this.autosave_redo = false; // needs redo
    //
    this.debugging = false; // TODO: fixme
    this.cproc = cproc; // a ToplevelProc
    this.lazy_proc = false; // its process starts when first used (see PGSet.use_mini)
    this.proc_start = null; // (if lazy_proc: the start of its process, while it runs)
    //
    this.vis = new Vis(); // visibility state
  }

  /** Show what the cell can show before its process is started */
  async show() {
    await this.cell_data.show(this);
  }

  /** Start cell (if needed) */
  async start() {
    if (this.lazy_proc) return; // (when first used, see proc_ready)
    await this.cell_data.start(this);
  }

  /** Wait until the process of the cell can take a query: a mini
   *  playground of a document starts it when first used, and again if it
   *  was stopped (see PGSet.use_mini) */
  async proc_ready() {
    if (this.lazy_proc) await this.pgset.use_mini(this);
  }

  /** Say in the toplevel of a mini playground that it starts when used
   *  (unless it was used already) */
  say_lazy() {
    if (this.proc_start === null) this.toplevel.set_note('Starts when used');
  }

  /** A mini playground can be stopped to make room for others if it would
   *  lose nothing but its process: it is not booting, running a query,
   *  waiting for more solutions, or in the debugger, and its debugger is
   *  off */
  is_idle_mini() {
    return this.proc_start !== null && this.cproc.state === QueryState.READY && !this.debugging;
  }

  /** Stop the process of a mini playground (see PGSet.use_mini) */
  stop_mini() {
    this.cproc.shutdown();
    this.cproc.update_state(null); // (no query until it starts again)
    this.proc_start = null;
    this.toplevel.display('\n{Stopped, as other mini playgrounds were used: it starts again when used.}\n');
    this.toplevel.reveal_end();
  }

  /** Executed by ToplevelProc on (re)start */
  // TODO: one cproc may have several pg attached! (just read/write to the top one)
  async on_cproc_start() {
    this.#cancel_autosave();
    if (this.is_R) {
      // (nothing is loaded in a new process)
      if (this.pgset !== null) await this.pgset.reset_all_code();
    } else {
      await process_code(this); 
    }
  }

  /** Set code and process */
  async set_code_and_process(code) {
    if (!this.is_R) { // (a whole program, e.g., an example: nothing hidden goes with it)
      this.cell_data.preamble = '';
      this.cell_data.postamble = '';
    }
    this.set_editor_value(code);
    this.set_def_auto_action();
    this.menu.update_buttons(this); // (just in case ext changes)
    this.pers_save();
    this.#cancel_autosave();
    if (!this.is_R) { // TODO: treat is_R == true case
      // (new code, so the panes of its mode, even if it is the same)
      this.set_window_layout(this.mode_layout());
      this.update_inner_layout();
      this.menu.update_layout_sel_button_marks(this);
      await this.proc_ready();
      await process_code(this);
    }
  }

  set_def_auto_action() {
    this.set_auto_action(this.cell_data.file_def().action);
  }

  /** Set/get auto action */
  set_auto_action(action) {
    // TODO: set a field in the PGCell instead
    this.pgCfg.auto_action = action;
  }
  get_auto_action() {
    // TODO: set a field in the PGCell instead
    return this.pgCfg.auto_action;
  }

  /* ---------------------------------------------------------------------- */

  /** Encode cell_data as a URL (session, value, etc.) */
  get_URL() {
    let url;
    // TODO: sharing session as URL when collab is enabled is a good idea?
    const id = this.cell_data.get_session();
    if (id !== null) {
      url = session_to_URL(id);
    } else {
      const value = this.get_editor_value();
      const ext = this.cell_data.ext;
      url = code_to_URL(value, ext, this.cell_data.attrs.filename, view_query(this));
    }
    return url;
  }

  /* ---------------------------------------------------------------------- */
  /** Set up layout */
  async setup(base_el, cell_data, pgset) {
    this.pgset = pgset;
    this.cell_data = cell_data;
    //
    this.is_R = this.cell_data.is_R();
    if (this.is_R) {
      base_el.classList.add("lpdoc-runnable-container");
      base_el.replaceChildren();
      this.cell_el = base_el;
    }
    //
    this.cell_data.custom_pg_setup(this, base_el);
    // Configurable layout (also from the URL, see view_from_URL)
    this.url_view = this.is_R ? null : view_from_URL();
    if (!this.is_R) {
      this.splits = [];
      this.vis.set('layout', Layout.create(this.url_view.layout ?? this.mode_layout()));
      this.pending_slides = this.url_view.slides; // (for the first preview, see show_lpdoc_html)
    }
    // Header
    this.header_el = null;
    if (!this.is_R && this.pgCfg.with_header) {
      this.header_el = create_header(this.pgCfg);
      base_el.appendChild(this.header_el);
    }
    // Menu
    this.menu = new PGMenu();
    this.menu.setup(this, base_el);
    // (the header and the menus can be hidden, see toggle_top, also in
    // presentation mode: a tab brings back what was hidden)
    this.show_top_el = null;
    if (!this.is_R && (this.pgCfg.has_hide_top_button || this.pgCfg.has_toggle_presentation_button)) {
      this.show_top_el = btn('show-top-button', '', '', () => {
        if (this.vis.get('presentation') === true) this.toggle_presentation();
        else this.toggle_top();
      });
      this.show_top_el.appendChild(get_icon('show_top'));
      base_el.appendChild(this.show_top_el);
    }
    if (!this.is_R && this.pgCfg.has_hide_top_button) { // (the URL wins, but is not remembered)
      this.vis.set('top_hidden', this.url_view.menus_hidden ?? pers_get_top_hidden(this.pgCfg));
    }
    // Editor
    if (this.cell_data.origin === undefined) this.cell_data.origin = 'runnable'; // TODO: fill origin, right? needed? 
    if (this.cell_data.shows_nothing()) {
      this.editor_el = null; // (loaded by itself, see PGSet.autoload)
      base_el.classList.add('lpdoc-runnable-nothing-shown');
    } else if (this.cell_data.has_code()) {
      this.#setup_editor();
      this.set_def_auto_action();
      this.menu.update_buttons(this); // TODO: why only here? (JF)
    } else {
      this.editor_el = null;
    }
    if (!this.is_R) {
      // Turn presentation mode on for docs fetched from URL (unless the
      // URL says otherwise)
      if (this.pgCfg.has_toggle_presentation_button &&
          (this.url_view.presentation ?? this.cell_data.default_presentation())) {
        this.vis.set('presentation', true);
      } else {
        this.vis.set('presentation', false);
      }
    }
    // Toplevel
    this.#setup_toplevel();
    // Preview
    this.#setup_preview();
    // Setup window layout
    this.#setup_layout(base_el);
    // (each pane can be closed with a click, see place_close_buttons)
    this.close_els = null;
    if (!this.is_R && this.pgCfg.has_layout_button) {
      const what = {E: "the editor", T: "the toplevel", P: "the preview"};
      this.close_els = {};
      for (const k of ['E', 'T', 'P']) {
        this.close_els[k] = btn('pane-close-button', "Close " + what[k] + " (it can be shown again from the layout menu)",
                                "&#x2715;", () => { this.close_pane(k); });
        base_el.appendChild(this.close_els[k]);
      }
      this.last_pane = 'E'; // (the pane that last had the focus, see refocus_pane)
      const pane = {E: this.editor_el, T: this.toplevel_el, P: this.preview_el};
      for (const k of ['E', 'T', 'P']) pane[k].addEventListener('focusin', () => { this.last_pane = k; });
    }
    // Show splash screen based on code origin annotation
    // TODO: show splash with '?' button, add link to help there
    if (this.cell_data.needs_splash()) {
      show_splash(base_el);
    }
  }

  /** The code editor (creates editor_el and editor) */
  #setup_editor() {
    let kind = this.cell_data.file_def().kind;
    if (this.is_R) {
      this.editor_el = elem_cn('div', 'lpdoc-runnable-editor-container');
      this.editor = create_pg_editor(this.editor_el, this.cell_data.focus, kind, {autoresize: true});
      // (the arrows go on to the cell above or below from the first or last line)
      this.editor.on_edge_keys(() => this.pgset?.move_to_cell(this, -1) ?? false,
                               () => this.pgset?.move_to_cell(this, 1) ?? false);
      this.editor.on_change_content(e => {
        this.set_code_status('unknown');
        this.aborted = false; // (see PGSet.autoload)
        if (this.cell_data.attrs.filename !== undefined) this.pgset?.number_lines(); // (it may move the lines of others)
      });
      this.set_code_status('unknown'); // set code status (if applicable)
    } else {
      this.editor_el = elem_cn('div', 'editor-container');
      this.editor = create_pg_editor(this.editor_el, this.cell_data.focus, kind, {});
      const id = this.cell_data.get_session();
      if (id !== null) this.update_collab(id); /* (only if needed) */
      this.add_bindings_to_editor(this.editor);
      // Save to local storage when content changes (with a delay)
      this.editor.on_change_content(e => {
        this.autosave_redo = true;
        this.#sched_autosave();
      });
    }
  }

  /** Comint (toplevel) */
  #setup_toplevel() {
    if (this.is_R) {
      this.toplevel_el = elem_cn('div', 'lpdoc-runnable-comint');
    } else {
      this.toplevel_el = elem_cn('div', 'comint-container');
      this.toplevel = new Comint(this.toplevel_el, this, {}); // commit for toplevel
    }
  }

  /** Preview */
  #setup_preview() {
    if (this.is_R) {
      this.preview_el = elem_cn('div', 'lpdoc-runnable-preview');
    } else {
      this.preview_el = elem_cn('div', 'preview-container');
    }
    this.preview_doc = null; // nested doc/view (if needed)
    this.preview_raw = null; // (the lpdoc output it shows, before it was set up)
    this.preview_pgset = null; // (the runnable cells in it)
  }

  /** Setup internal layout */
  #setup_layout(base_el) {
    if (this.is_R) {
      if (this.editor_el !== null) base_el.appendChild(this.editor_el);
      base_el.appendChild(this.toplevel_el);
      base_el.appendChild(this.preview_el);
      this.cell_data.setup_help_footer(this, base_el); // help footer (if needed)
    } else {
      this.layout_el = elem_cn('div', 'playground');
      base_el.appendChild(this.layout_el);
      //
      this.vis.set('narrow', (window.matchMedia('(max-width: 750px)').matches ? true : false));
      this.update_inner_layout(); // (initial setup)
      window.matchMedia('(max-width: 750px)').addEventListener('change', () => {
        this.vis.set('narrow', (window.matchMedia('(max-width: 750px)').matches ? true : false));
        this.update_inner_layout();
      });
    }
  }

  /** Update (internal) layout (incrementally) */
  update_inner_layout() {
    if (this.is_R) return;
    let update_dim = false;
    // Handle 'narrow' updates
    this.vis.inc_update('narrow', (st) => {
      this.vis.force_update('layout'); // Force layout update
    });
    // Handle 'presentation' updates
    this.vis.inc_update('presentation', (st) => {
      // TODO: less ad-hoc way?
      if (st) { /* enable presentation mode */
        /* make preview_el's parent as simple as possible (fewer interactions in print media) */
        document.body.classList.remove("pg-full");
        this.layout_el.classList.remove("playground");
        this.preview_el.style.border = '0px';
      } else { /* disable presentation mode */
        document.body.classList.add("pg-full");
        this.layout_el.classList.add("playground");
        this.preview_el.style.border = '1px solid var(--border)';
      }
      this.#update_top();
      this.vis.force_update('layout'); // Force layout update
    });
    // Handle 'top_hidden' updates
    this.vis.inc_update('top_hidden', (st) => {
      this.#update_top();
      this.vis.force_update('layout'); // (more or less room for the rest)
    });
    // (Re)create window layout if needed
    this.vis.inc_update('layout', (layout) => {
      this.#destroy_splits(); // remove split views before wiping out layout_el
      //
      let ls;
      let presentation_mode = this.vis.get('presentation');
      if (presentation_mode) {
        ls = 'P'; // only preview
      } else {
        ls = layout.get_ls(this.vis.get('narrow'));
      }
      //
      this.layout_el.replaceChildren();
      let el = this.#gen_layout(ls);
//      if (!el.classList.contains('preview-container')) {
        el.style.height = '100%'; // TODO: why? better way?
//      }
      this.layout_el.appendChild(el);
      //
      update_dim = true;
    });
    this.toplevel.update_inner_layout();
    if (update_dim) {
      this.update_dimensions();
      if (this.vis.get('presentation')) this.preview_el.focus(); // set focus
    }
  }

  /* Show the header and the menus unless in presentation mode or hidden
     (see toggle_top), and otherwise the tab that brings back what is
     hidden: first the panes of presentation mode, as they were (with or
     without the header and the menus), then the header and the menus */
  #update_top() {
    const presentation = this.vis.get('presentation') === true;
    const hidden = this.vis.get('top_hidden') === true;
    if (this.header_el != null) this.header_el.style.display = (presentation || hidden) ? "none" : "block";
    if (this.menu.menu_el != null) this.menu.menu_el.style.display = (presentation || hidden) ? "none" : "flex";
    if (this.show_top_el != null) {
      this.show_top_el.style.display = (presentation || hidden) ? "block" : "none";
      this.show_top_el.title = presentation ? "Back to editing" : "Show the header and the menus";
    }
  }

  #gen_layout(s) {
    let e;
    if (Array.isArray(s)) {
      let el1 = this.#gen_layout(s[1]);
      let el2 = this.#gen_layout(s[2]);
      e = this.#setup_split(s[0], el1, el2);
    } else {
      switch(s) {
      case 'E': e = this.editor_el; break;
      case 'P': e = this.preview_el; break;
      case 'T': e = this.toplevel_el; break;
      }
    }
    return e;
  }

  /** Destroy splits */
  #destroy_splits() {
    for (const s of this.splits) { s.destroy(); }
    this.splits = [];
  }

  /** Create a split resizable div (s directon, el1, el2 elems) */
  #setup_split(s, el1, el2) {
    let opts = {};
    let el = document.createElement("div");
    if (s === 'h') {
      opts.direction = 'horizontal';
      opts.cursor = 'col-resize';
      el.classList.add('split-horiz');
    } else if (s === 'v') {
      opts.direction = 'vertical';
      opts.cursor = 'row-resize';
      el.classList.add('split-vert');
    }
    el.appendChild(el1);
    el.appendChild(el2);
    opts.gutterSize = 8;
    opts.onDrag = (sizes) => {
      this.update_dimensions();
    };
    this.splits.push(Split([el1, el2], opts));
    return el;
  }

  /* ---------------------------------------------------------------------- */

  /** Make version visible */
  show_version(str) {
    let info_match = str.match(/.*^(Ciao.*$).*/m);
    if (info_match != null && info_match.length == 2) {
      ciao_version = info_match[1];
      if (this.toplevel_el !== null && this.toplevel_el !== undefined) {
        let base;
        let footerElems = null;
        /* Try to find a footer elem under the closest lpdoc-main ancestor */
        base = this.toplevel_el.closest(".lpdoc-main"); // preview
        if (base !== null) {
          footerElems = base.getElementsByClassName("lpdoc-footer");
          if (footerElems.length == 0) footerElems = null;
        }
        /* Otherwise, look under the whole document */ // TODO: needed for website, better way?
        if (footerElems === null) {
          footerElems = document.getElementsByClassName("lpdoc-footer");
          if (footerElems.length == 0) footerElems = null;
        }
        /* Patch footer with version */
        if (footerElems !== null) show_version_in_footer(footerElems[0]);
      }
    }
    if (globalThis.toplevelCfg.statistics) console.log(str);
  }

  /* ---------------------------------------------------------------------- */

  /** Set window layout (not visible until update_inner_layout() is called) */
  set_window_layout(modifs) {
    this.vis.set('layout', Layout.create(modifs));
  }

  /** The panes for the mode of the code: a document is read in its
   *  preview, and has no use for the toplevel, where code is run */
  mode_layout() {
    return this.cell_data.is_doc() ? this.pgCfg.doc_window_layout : this.pgCfg.window_layout;
  }

  /** The editor that the Edit menu works on: that of the toplevel if it
   *  had the focus last, else that of the code */
  edit_target() {
    return (this.last_pane === 'T' && this.toplevel !== null) ? this.toplevel.editor : this.editor;
  }

  /** Use the set of key bindings `name` ('emacs' or 'system'), from
   *  now on also in the pages of the site (see use_key_bindings) */
  set_key_bindings(name) {
    pers_set_key_bindings(name);
    use_key_bindings(name);
    this.menu.relabel_keys();
  }

  /** Show again the panes that the URL gives (see view_from_URL): the
   *  first processing of the code may have opened others */
  apply_url_layout() {
    if (this.url_view === null || this.url_view.layout === null) return;
    this.set_window_layout(this.url_view.layout);
    this.update_inner_layout();
    this.menu.update_layout_sel_button_marks(this);
  }

  show_toplevel(m) { 
    if (this.is_R) return; /* (do nothing) */
    this.vis.get('layout').t = m;
    this.menu.update_layout_sel_button_marks(this);
  }

  show_preview(m) {
    if (this.is_R) {
      if (m === false) {
        this.preview_el.style.display = "none";
      } else {
        this.preview_el.style.display = "block";
      }
    } else {
      // TODO: mode is not preserved when going from false to true
      if (m !== false && this.vis.get('layout').p !== false) return; // keep previous mode
      this.vis.get('layout').p = m;
      this.menu.update_layout_sel_button_marks(this);
    }
  }

  async enable_response(opts) {
    if (this.toplevel === null) {
      const e = this.toplevel_el;
      e.className = '';
      e.style.marginTop = '5px';
      this.toplevel = new Comint(e, this, opts);
    }
  }

  /** Where the arrows go into this cell from the cell above or below (see
   *  PGSet.move_to_cell): the editor of its code, or the toplevel of a
   *  query, the element holding it, and the length of the prompt on its
   *  first line (`prompt`); null if none */
  arrows_target() {
    if (this.editor !== null) return { ed: this.editor, el: this.editor_el, prompt: 0 };
    if (this.toplevel !== null && this.cell_data.is_query()) return { ed: this.toplevel.editor, el: this.toplevel_el, prompt: this.toplevel.prompt.length };
    return null;
  }

  /* ---------------------------------------------------------------------- */

  /** Any of the editors have focus */
  has_focus() {
    return ((this.editor !== null && this.editor.has_focus()) ||
            (this.toplevel !== null && this.toplevel.has_focus()) ||
            (this.previewEd !== null && this.previewEd.has_focus()) ||
            (this.preview_doc !== null && this.preview_doc.has_focus()));
  }

  /* ---------------------------------------------------------------------- */

  /** Update layout of editors (after redimensioning) */
  update_dimensions() {
    if (this.editor !== null) this.editor.update_dimensions();
    if (this.toplevel !== null) this.toplevel.update_dimensions();
    if (this.previewEd !== null) this.previewEd.update_dimensions();
    if (this.preview_doc !== null) this.preview_doc.update_dimensions();
    this.#place_close_buttons();
  }

  /* Put a close button for each pane on its top right corner. They
     are over the panes rather than in them, so that what the panes
     hold (e.g., the preview, which is replaced as a whole) is
     unaffected. No button in presentation mode, nor when only one
     pane is left (see Layout). */
  #place_close_buttons() {
    if (!this.close_els) return; // (also before they are set up)
    const layout = this.vis.get('layout');
    const shown = {E: layout.e !== false, T: layout.t !== false, P: layout.p !== false};
    const n = Object.values(shown).filter((x) => x).length;
    const pane = {E: this.editor_el, T: this.toplevel_el, P: this.preview_el};
    for (const k of ['E', 'T', 'P']) {
      const b = this.close_els[k];
      if (this.vis.get('presentation') === true || !shown[k] || n < 2) {
        b.style.display = 'none';
        continue;
      }
      const r = pane[k].getBoundingClientRect();
      b.style.display = 'block';
      b.style.top = (r.top + 4) + 'px';
      b.style.left = (r.right - b.offsetWidth - 4) + 'px';
    }
  }

  /** Close a pane (`k`: E, T or P), as unchecking it in the layout menu does */
  close_pane(k) {
    if (k === 'P' && back_from_help(this)) return; // (a manual entry: back to what was there)
    const layout = this.vis.get('layout');
    const modif = (k !== 'P') ? k : (layout.p === 'tall') ? 'Pt' : (layout.p === 'wide') ? 'Pw' : 'P';
    layout.toggle(modif);
    this.update_inner_layout();
    this.menu.update_layout_sel_button_marks(this);
    this.refocus_pane();
  }

  /** After a pane is closed (or the layout changes), put the focus
   *  back in an appropriate pane if it is not already in a visible
   *  one (e.g., it was in the pane closed, or in the button or menu
   *  used). The focus goes to the pane it was last in, if still
   *  shown, else to the editor, the toplevel or the preview, in that
   *  order */
  refocus_pane() {
    if (!this.close_els) return;
    const layout = this.vis.get('layout');
    const shown = {E: layout.e !== false, T: layout.t !== false, P: layout.p !== false};
    const pane = {E: this.editor_el, T: this.toplevel_el, P: this.preview_el};
    const a = document.activeElement;
    if (['E', 'T', 'P'].some((k) => shown[k] && pane[k].contains(a))) return;
    const k = shown[this.last_pane] ? this.last_pane : ['E', 'T', 'P'].find((k) => shown[k]);
    if (k === 'E') this.editor.set_focus();
    else if (k === 'T') this.toplevel.editor.set_focus();
    else this.preview_el.focus();
  }

  /* ---------------------------------------------------------------------- */

  /** Change focus (editor <-> toplevel). */
  change_focus() {
    if (this.editor.has_focus()) {
      this.toplevel.editor.set_focus();
    } else {
      this.editor.set_focus();
    }
  }

  /* ---------------------------------------------------------------------- */

  /** Schedule autosave */
  #sched_autosave() {
    if (this.autosave_timer !== null) return; // Already set, do nothing
    this.autosave_timer = setTimeout(() => {
      this.#do_autosave().then(() => {});
    }, this.pgCfg.autosave_delay);
  }

  #cancel_autosave() {
    if (this.autosave_timer === null) return; // No timer, do nothing
    clearTimeout(this.autosave_timer);
    this.autosave_timer = null;
  }

  async #do_autosave() {
    this.autosave_redo = false;
    // cleanup URL encoded info on changes (when origin is a URL)
    if (this.cell_data.origin === 'URL' || this.cell_data.origin === 'URL_link') {
      let prune_idx = -1;
      let url = document.URL;
      if (url.includes('?')) prune_idx = url.indexOf('?');
      if (url.includes('#')) prune_idx = url.indexOf('#');
      if (prune_idx > -1) {
        url = url.slice(0, prune_idx);
        history.replaceState(undefined, undefined, url);
      }
    }
    // update local storage
    this.pers_save();
    // process if on-the-fly is set
    if (this.pgCfg.on_the_fly) {
      await this.proc_ready();
      if (this.cproc.state !== QueryState.READY) {
        this.autosave_redo = true; /* cproc not ready, try again later... */
      } else {
        /* Note that autosave_redo may become 'true' during await */
        await process_code(this);
      }
    }
    this.autosave_timer = null; // Mark timer as done
    if (this.autosave_redo) this.#sched_autosave(); // Reschedule if needed
  }

  // Save on persistent storage (if needed)
  pers_save() {
    const id = this.cell_data.get_session();
    if (id !== null) return; // TODO: save but with a different key?
    if (this.is_R) return; // Do not save if we are in a runnable
    pers_set_code(this.pgCfg, {str:this.get_editor_value(), ext:this.cell_data.ext,
                               filename:this.cell_data.attrs.filename});
  }

  /* ---------------------------------------------------------------------- */
  /** Marks and code status (on the editor side) */

  set_code_status(st) {
    const e = this.menu.status_el;
    if (e === null) return;
    const txt = this.cell_data.get_status_text(st);
    if (txt !== null) {
      let sty;
      switch(st) {
      case 'failed': sty = 'lpdoc-runnable-status-failed'; break;
      case 'checked': sty = 'lpdoc-runnable-status-checked'; break;
      default: sty = ( this.cell_data.loads_only() ? 'lpdoc-runnable-status-load'
                                                   : 'lpdoc-runnable-status-unknown' );
      }
      e.className = 'lpdoc-runnable-statusmark';
      e.classList.add(sty);
      e.innerHTML = txt;
    }
  }

  /** The editor may show only part of the program loaded: in a cell of
   *  a document, and in a mini playground with hidden code (otherwise,
   *  the playground loads what it shows) */
  shows_part() {
    return this.is_R || this.cell_data.has_hidden_code();
  }

  /**  Where the code of the editor is located in the loaded file:
   *   `offset` lines after the beginning, `n` lines long */
  editor_span() {
    if (!this.shows_part() || !this.cell_data.has_code()) return {offset: 0, n: Infinity}; // (nothing hidden)
    return {offset: this.cell_data.focus_line_offset(),
            n: this.editor === null ? 0 : this.get_editor_value().split('\n').length};
  }

  /** Toplevel output with the lines of the messages about this cell given
   *  as lines of its editor */
  editor_lines_in_output(str) {
    if (!this.shows_part() || !this.cell_data.has_code()) return str; // (e.g., a query cell: no editor)
    const layout = this.file_layout();
    const text = this.file_code();
    return relabel_lines_in_text(str, this.curr_file_path(),
                                 (l0, l1) => lines_for_cell(...trim_msg_lines(text, l0, l1), layout, this));
  }

  /** Post-process warning/error messages after load */ // TODO: generalize
  mark_errs(out, err, exc) { // (exc: the query raised an exception)
    if (this.is_R && !this.cell_data.has_code()) return; // (a query cell: nothing to mark, and its output stays)
    const text = this.shows_part() ? this.file_code() : this.get_editor_value();
    let msgs = trim_msgs_lines(text, parse_error_msg(err)); // obtain object with parsed errors
    let file = this.curr_file_path();
    //
    if (!this.is_R) {
      // (making a message with no lines, or one about hidden code, which
      // a mini playground may have: at the point of typing when on the
      // fly, else the whole file)
      const span = this.editor_span();
      this.editor.set_markers(file, shift_msg_lines(msgs, span.offset, span.n, true), this.cproc.muted ? 'cursor' : 'top');
      // ... but the toplevel of a document (see mode_layout), where lpdoc
      // prints its errors, some of them on no line to be marked
      if (this.cell_data.is_doc() && !this.cproc.muted &&
          (msgs.errors.length > 0 || /(^|\{)ERROR\b/m.test(err))) {
        this.show_toplevel(true);
        this.update_inner_layout();
      }
      return;
    }
    // Each cell of a file gets the marks and the status of the
    // messages on the lines of its program segment, but this one also
    // gets those that are on no cell's lines, and the result of what
    // ran
    const layout = this.file_layout();
    const lined = [...msgs.errors, ...msgs.warnings].filter((e) =>
      e.lines !== undefined && (e.file === undefined || e.file === file));
    const in_lines = (e, p) => {
      const [l0, l1] = e.lines.split('-').map((l) => parseInt(l));
      return l1 >= p.first && l0 <= p.last;
    };
    // (if the file did not load, a cell with no messages is not shown as
    // loaded either)
    const not_loaded = exc === true || /(^|\{)ERROR\b/m.test(err);
    let any_errs = false;
    for (const p of layout) {
      let has_errs = lined.some((e) => in_lines(e, p));
      if (p.cell === this) { // (not ||=: the tests run under node 14, see ciao_playground.hooks.pl)
        has_errs = has_errs || lined.some((e) => !layout.some((q) => in_lines(e, q)));
        has_errs = has_errs || this.cell_data.custom_has_errs(out, err);
        has_errs = has_errs || (exc === true); // (its message gives no line numbers, but the action failed)
      }
      any_errs = any_errs || has_errs;
      p.cell.set_code_status(has_errs ? 'failed' : not_loaded ? 'unknown' : 'checked');
      p.cell.editor?.set_markers(file, shift_msg_lines(msgs, p.offset, p.n));
    }
    // show toplevel only on errors, also of the other cells of the file,
    // whose messages are only printed here
    this.toplevel_el.className = any_errs ? '' : 'comint-echo-hidden';
    this.toplevel.update_dimensions();
  }

  /** Mark source debug info (unmark if info === null or source is not visible) */
  /* Note: based on ciao-debugger.el:ciao-debug-display-line */
  mark_srcdbg_info(info) {
    if (this.editor === null) return; // (print_prompt may call it without an editor)
    const span = this.editor_span();
    const lines = (info === null) ? null : editor_lines(info.ln0, info.ln1, span.offset, span.n); // (null in hidden code)
    if (info !== null && info.src === this.curr_file_path() && lines !== null) {
      var cl;
      switch(info.port) {
      case '  Call: ': cl = 'ciao-face-debug-call'; break;
      case '  Exit: ': cl = 'ciao-face-debug-exit'; break;
      case '  Redo: ': cl = 'ciao-face-debug-redo'; break;
      case '  Fail: ': cl = 'ciao-face-debug-fail'; break;
      default: cl = 'ciao-face-debug-expansion'; break; // TODO: unknown port
      }
      // see debugger_lib.pl
      // TODO: ciao-face-debug-expansion is used differently
      // TODO: missing ciao-face-debug-breakpoint
      this.editor.mark_srcdbg_info(cl, {...info, ln0: lines[0], ln1: lines[1]});
    } else {
      this.editor.unmark_srcdbg_info();
    }
  }

  /* ---------------------------------------------------------------------- */
  /** Code editor and toplevel process */

  /* Get editor value (text) */
  get_editor_value() {
    if (this.editor === null) return this.cell_data.focus; // (see shows_nothing)
    return this.editor.get_value();
  }
  /* Set editor value (text) and file extension */
  set_editor_value(code) { // (code.undoable: as an edit that can be undone)
    if (code.undoable === true) this.editor.replace_value(code.str);
    else this.editor.set_value(code.str);
    if (code.filename === undefined) delete this.cell_data.attrs.filename;
    else this.cell_data.attrs.filename = code.filename;
    if (this.cell_data.ext !== code.ext) {
      this.cell_data.ext = code.ext;
      this.editor.set_kind(this.cell_data.file_def().kind);
    }
  }

  /* return completed code */
  complete_code(prettify) {
    let code = this.get_editor_value();
    if (this.is_R) {
      code = this.cell_data.complete_code(code, prettify);
    } else {
      if (this.cell_data.has_hidden_code()) code = this.cell_data.complete_code(code, prettify);
      if (this.pgCfg.amend_on_save) {
        // Do not insert module for non .pl files
        if (this.cell_data.ext == '.pl') { 
          code = with_module_decl(code);
        }
      }
    }
    return code;
  }

  solution_exercise() {
    let sol = this.cell_data.solution;    
    return sol;
  }
  
  /** The stem (the name with no extension) of the file the code is
   *  in: it will be the name it came with, if it is a usable one;
   *  else the module name it declares; else `draft`. A cell of a
   *  document is named after its `filename=`, if it has one (the file
   *  it is part of), else after the module it declares, else `code_N` */
  curr_file_stem() {
    if (this.is_R) {
      const given = this.cell_data.attrs.filename; // (its file, shared with other cells)
      if (given !== undefined && file_stem(given) !== '') return file_stem(given);
      return this.cell_decl_mod() ?? this.cell_data.modname; // (else code_N, its own)
    }
    const given = this.cell_data.attrs.filename;
    if (given !== undefined) {
      const stem = file_stem(given);
      if (stem !== '') return stem;
    }
    return decl_mod_name(this.editor_program()) ?? 'draft';
  }
  /** The code of the editor, with the code hidden around it, if any (see
   *  has_hidden_code) */
  editor_program() {
    const code = this.get_editor_value();
    return this.cell_data.has_hidden_code() ? this.cell_data.complete_code(code, false) : code;
  }
  curr_file_name() { // name and extension (the one of the current mode)
    return this.curr_file_stem()+this.cell_data.ext;
  }
  curr_file_base() { // full path without extension
    return '/'+this.curr_file_stem();
  }
  curr_file_path() { // full path with extension
    return '/'+this.curr_file_name();
  }
  
  /** The module that the code defines: either the one it declares, or else
   *  the name (stem) of the file. If the two disagree, we leave it to
   *  be reported by Ciao on load as usual. */
  curr_mod_name() {
    if (this.is_R) {
      if (!this.cell_data.has_code()) return this.curr_file_stem();
      return decl_mod_name(this.file_code()) ?? this.curr_file_stem();
    }
    return decl_mod_name(this.editor_program()) ?? this.curr_file_stem();
  }
  /** The module declared by the program of a cell, which may be in its
   *  hidden part; null if none (and for a cell without code) */
  cell_decl_mod() {
    if (!this.cell_data.has_code()) return null;
    return decl_mod_name(this.complete_code(false));
  }

  /** The sequence of cells whose programs, concatenated in this
   *  order, make up the file of this cell: those of the document with
   *  its `filename=`, from the nearest one up to it that declares a
   *  module to the last one before the next that does the same (since
   *  the latter initiates a new version of the file). Just this cell
   *  if it has no `filename=`, or is not Prolog code. */
  file_cells() {
    const name = this.cell_data.attrs.filename;
    if (!this.is_R || name === undefined || this.pgset === undefined) return [this];
    if ((this.cell_data.attr_ext() ?? this.cell_data.ext) !== '.pl') return [this];
    const all = this.pgset.cells.filter((c) =>
      c.cell_data.has_code() && c.cell_data.attrs.filename === name);
    const declares = (c) => has_module_decl(c.complete_code(false));
    const i = all.indexOf(this);
    let first = i;
    while (first > 0 && !declares(all[first])) first--;
    let next = i + 1;
    while (next < all.length && !declares(all[next])) next++;
    return all.slice(first, next);
  }

  /** The program loaded for this cell: that of its file */
  file_code() {
    return this.file_cells().map((c) => c.complete_code(false)).join('');
  }

  /** For each cell of the file corresponding to this cell, the lines
   *  of the file its code occupies (`first`-`last`), where the code of
   *  its editor is in the file (`offset`, `n`, as in `editor_span`), and
   *  how many lines the editors of the cells before it show (`base`):
   *  its lines are numbered after those */
  file_layout() {
    let line = 1, base = 0;
    return this.file_cells().map((c) => {
      const len = c.complete_code(false).split('\n').length - 1; // (it ends with a newline)
      const span = c.editor_span();
      const piece = {cell: c, first: line, last: line + len - 1, offset: line - 1 + span.offset, n: span.n, base: base};
      line += len;
      base += span.n;
      return piece;
    });
  }

  /* ---------------------------------------------------------------------- */

  /** Save current code into the worker file system (possibly "amending it") */
  async upload_code_to_worker() {
    if (!this.cproc.check_not_running()) return;
    if (!this.cell_data.has_code()) return; // (e.g., a query cell: no code of its own)
    let code = this.file_code();
    if (this.is_R && this.pgCfg.amend_on_save && this.cell_data.ext == '.pl') {
      code = with_module_decl(code); // (as the playground does)
    }
    let file = this.curr_file_path();
    await this.cproc.w.writeFile(file, code);
    if (this.is_R) await this.pgset?.written(this, file, code);
  }

  /* ---------------------------------------------------------------------- */

  /* (bindings must be set for every editor component) */
  add_bindings_to_editor(editor) {
    // Save file to local file-system
    set_command_keys(editor, 'save', () => { this.download_file(); }); // like 'save' button
    // Go to the other window
    set_command_keys(editor, 'other_area', () => { this.change_focus(); });
    // Complete a name, and its manual entry (see pg_doc.js)
    set_command_keys(editor, 'complete', () => { editor.edit_command('complete'); });
    set_command_keys(editor, 'help_name', () => { help_on_name(this, editor).then(() => {}); });
    // Other menu bindings
    this.menu.add_bindings(editor);
  }

  /* ---------------------------------------------------------------------- */
  /** Actions for menu buttons */

  upload_file() {
    const allowed_exts = get_allowed_file_exts(this.pgCfg);
    const file_el = document.createElement('input');
    file_el.type = 'file';
    file_el.accept = allowed_exts.join(',');
    file_el.click(); // trigger input (allowed because it's triggered by a user gesture)
    file_el.addEventListener('change', (e) => { handle_file_upload(e, file_el, this); });
  }
  download_file() {
    const name = this.curr_file_name();
    const file = new Blob([this.get_editor_value()], { type: 'text/plain' });
    const url = URL.createObjectURL(file);
    const a_el = document.createElement('a');
    a_el.href = url;
    a_el.download = name;
    a_el.click();
    URL.revokeObjectURL(url);
  }

  /** Toggle file extension (.pl/.md) mode */
  async toggle_file_ext_mode() {
    if (this.is_R) return; /* (do nothing) */
    this.cell_data.ext = ( this.cell_data.is_doc() ? '.pl' : '.md' ); 
    this.menu.update_buttons(this);
    // (force pers_save to remember ext_mode)
    this.pers_save();
    this.#cancel_autosave();
  }

  /** Toggle on-the-fly mode (and button label) */
  async toggle_on_the_fly() {
    this.pgCfg.on_the_fly = !this.pgCfg.on_the_fly;
    this.menu.update_buttons(this);
  }
  
  /** Hide or show the header and the menus, which is remembered */
  toggle_top() {
    const hidden = this.vis.get('top_hidden') !== true;
    this.vis.set('top_hidden', hidden);
    pers_set_top_hidden(this.pgCfg, hidden);
    this.update_inner_layout();
  }

  /** Toggle presentation mode */
  toggle_presentation() {
    if (this.is_R) return; /* (do nothing) */
    this.vis.set('presentation', !this.vis.get('presentation'));
    this.update_inner_layout();
  }

  // TODO: display_collab_id should reflect connection status
  /** Update collab mode */
  update_collab(id) {
    if (id == null) {
      const url = new URL(window.location.href);
      url.searchParams.delete("session");
      history.replaceState(undefined, undefined, url.toString()); // remove ?session
      this.cell_data.origin = 'storage'; // TODO: sure?
      this.editor.set_collab(null, null);
      this.menu.display_collab_id(null);
      this.menu.display_collab_status('disconnected');
    } else {
      this.cell_data.origin = 'session-'+id;
      this.editor.set_collab(id, (status) => { if (status == 'connected') this.menu.display_collab_status('connected'); });
      this.menu.display_collab_id(id);
      this.menu.display_collab_status('connecting');
    }
  }

  /* ---------------------------------------------------------------------- */
  /** Execute command on response view */

  async with_response(f, opts = {}) { /* pre: this.is_R */
    if (!this.cproc.check_not_running()) return;
    this.set_busy(true);
    await this.enable_response({noprompt: true, autoresize:true, noshrink: true});
    await this.cproc.ensure_started(this.toplevel);
    //
    this.toplevel.clear_output(); // TODO: customize?
    await f(this, opts);
    this.set_busy(false);
    this.aborted = false; // (see PGSet.autoload)
    if (f === load_code || f === run_tests) this.pgset?.imported_now(this);
    this.toplevel.fit_output();
    this.toplevel.reveal_first(); // TODO: customize?
    if (!this.pgCfg.runnable_keep_alive) {
      this.cproc.shutdown();
    }
  }

  /** While a cell runs (it boots, loads, tests, or runs a query), a spinner
      replaces the mark of its run button and, after 1.5 s (a test run
      takes about 1 s), if its output is hidden, its control line (what
      runs, and Abort) shows over the bottom of the cell */
  set_busy(on) {
    const b = this.menu.run_btn_el;
    if (!this.is_R || b === null) return;
    b.classList.toggle('lpdoc-runnable-busy', on);
    clearTimeout(this.busy_timer);
    if (on) {
      this.busy_timer = setTimeout(() => { this.cell_el.classList.add('lpdoc-runnable-running'); }, 1500);
    } else {
      this.cell_el.classList.remove('lpdoc-runnable-running');
    }
  }

  /** The running query was aborted (see ToplevelProc.abort_query): if the
      cell hides its output, show it, for the message. What the page loads
      and runs by itself is done again, since the process was restarted,
      but not this cell (see PGSet.autoload) */
  query_aborted(with_msg) {
    this.set_busy(false);
    if (!this.is_R) return;
    this.aborted = true;
    if (with_msg) {
      if (this.toplevel_el.classList.contains('comint-echo-hidden')) {
        this.toplevel_el.className = '';
        this.set_code_status('unknown');
      }
      this.toplevel.fit_output();
    }
    this.pgset?.autoload().then(() => {});
  }

  /* ---------------------------------------------------------------------- */

  /** Redirect to playground (open playground in new tab from URL) */
  load_in_playground() { /* pre: this.is_R */ // TODO: do not complete code? introduces :- module
    const ext = this.cell_data.attr_ext() ?? this.cell_data.ext;
    // A block that is not Prolog code (e.g., an active logic document) is
    // loaded whole: the markers in it belong to the document, not to the block
    let code = (this.file_cells().length > 1) ? this.file_code() // (the whole file it is part of)
             : (ext === '.pl') ? this.complete_code(true) : this.cell_data.text;
    // (in the theme chosen in the document, unless the block gives one)
    let attrs = this.cell_data.attrs;
    const theme = (typeof theme_get_value === 'function') ? theme_get_value() : 'system';
    if (attrs.theme === undefined && theme !== 'system') attrs = {...attrs, theme: theme};
    window.open(playground_URL(code, ext, attrs.filename, attrs_view_query(attrs))); // (in a new tab)
  }

  async show_text_highlight(d, kind) {
    this.show_preview('tall'); // use tall preview
    var preview = this.preview_el; 
    preview.replaceChildren();
    preview.style.overflowX = 'hidden';
    preview.style.overflowY = 'hidden';
    var el = elem_cn('pre', 'lpdoc-codeblock');
    el.style.height = '100%';
    el.style.marginTop = '5px';
    el.style.border = null;
    el.style.borderRadius = null;
    el.style.overflowX = null;
    el.style.overflow = 'hidden'; // TODO: better way?
    preview.appendChild(el);
    var previewEd = create_pg_editor(el, d, kind, {autoresize: true}); // TODO: the reference to this editor is lost
    previewEd.set_read_only(true);
    previewEd.set_line_numbers(false);
    this.update_inner_layout();
  }
}

function get_file_extension(filename) { // '' if there is no extension
  return filename.match(/\.[0-9a-z]+$/i)?.[0] || ''; 
}

/** Last component of a file name or path */
function file_basename(name) {
  return name.slice(name.lastIndexOf('/')+1);
}

/** The name of a file without its path and its extension */
function file_stem(name) {
  const base = file_basename(name);
  const ext = get_file_extension(base);
  return (ext === '') ? base : base.slice(0, -ext.length);
}

/**
 * The name written as a quoted Prolog atom, `'...'`, for the queries that
 * are built below by concatenation. Any name can be written this way: a
 * quote becomes `''` and a backslash `\\`, following writeq/1.
 */
function quote_atom(name) {
  return "'" + escape_quoted(name).replace(/'/g, "''") + "'";
}

/** Same for a Prolog string, `"..."`; a quote is doubled as well */
function quote_string(str) {
  return '"' + escape_quoted(str).replace(/"/g, '""') + '"';
}

function escape_quoted(str) { // (the backslash first, it is added by the rest)
  return str.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
}

function handle_file_upload(event, file_el, pg) {
  const file = event.target.files[0];
  if (!file) {
    alert('No file uploaded');
    return;
  }
  let ext = get_file_extension(file.name);
  let allowed_exts = get_allowed_file_exts(pg.pgCfg);
  if (!allowed_exts.includes(ext)) { // none of the accepted extensions
    alert('Invalid file type (expected: '+allowed_exts.join(', ')+').');
    file_el.value = '';  // reset file input
    return false;
  } else {
    const reader = new FileReader();
    reader.onload = (event) => {
      (async() => {
        await pg.set_code_and_process({str:event.target.result, ext:ext});
      })();
    };
    reader.readAsText(file);
  }
}

/** Open example */
async function open_example(pg, path) {
  const example = path;
  var pathsplit = path.split('/');
  var b = pathsplit[0]; // assume first component is bundle
  var rest = pathsplit.slice(1).join('/'); // rest of path
  // load bundle if needed (also reload_bundleregs/0)
  await pg.cproc.push_depends([b]);
  try {
    let srcdir = await pg.cproc.w.get_bundle_srcdir(b);
    path = srcdir + '/' + rest;
    console.log(`{reading file '${path}'}`);
    var str = await pg.cproc.w.readFile(path);
    let ext = get_file_extension(path);
    // console.log(`{getting code '${str}' '${ext}'}`);
    await pg.set_code_and_process({str:str, ext:ext});
  } catch (e) {
    console.log(`{error: could not open example: ${e}}`);
    page_status.error(`Could not open the example ${example}: ${e.message ?? e}`);
  }
}

/* Handle collab */
function handle_collab(pg) {
  if (pg.editor.collab_id === undefined || pg.editor.collab_id === null) {
    function random_room_id(length = 4) {
      const chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const array = new Uint8Array(length);
      crypto.getRandomValues(array);
      return Array.from(array, n => chars[n % chars.length]).join('');
    }
    let id = window.prompt("Select session ID", random_room_id(4));
    if (id == null) return;
    pg.update_collab(id);
  } else {
    pg.update_collab(null);
  }    
}

/* Handle share */
function handle_share(btn_el, msg_el, pg) {
  navigator.clipboard.writeText(pg.get_URL()).then(() => { // success
    let prev = msg_el.textContent;
    msg_el.textContent = 'Copied!';
    btn_el.style.color = 'var(--face-checked-assrt)';
    setTimeout(() => {
      msg_el.textContent = prev;
      btn_el.style.color = null;
    }, 500);
  }).catch(err => {
    console.log('Something went wrong', err);
    page_status.error(`Could not copy the link: ${err.message ?? err}`);
  });
}

/* Initial cell_data (splash, URI encoded, URL from a CDN, from storage, etc.) */
async function initial_cell_data() {
  let cell_data;
  let pgCfg = Object.assign({...playgroundCfg_defaults}, globalPlaygroundCfg); // TODO: allow as param? get from cell_data?
  // Extract from URL link
  cell_data = await code_from_URL_link();
  if (cell_data !== null) return cell_data;
  // Extract cell_data from URL
  cell_data = code_from_URL();
  if (cell_data !== null) return cell_data;
  // Extract session from URL
  cell_data = session_from_URL();
  if (cell_data !== null) return cell_data;
  // Try from persistent store (empty editor gets splash code, but
  // not the welcome of a first visit, see needs_splash)
  cell_data = pers_get_code(pgCfg);
  if (cell_data !== null) {
    if (cell_data.focus.trim() !== '') return cell_data;
    const ext = get_allowed_file_exts(pgCfg).includes(cell_data.ext) ? cell_data.ext : splash_default_ext(pgCfg);
    const splash = get_splash_code_for_ext(pgCfg, ext);
    splash.origin = 'storage';
    return splash;
  }
  // Just show splash code
  return get_splash_code_for_ext(pgCfg, splash_default_ext(pgCfg));
}

// ---------------------------------------------------------------------------

// (for dynpreview)
function push_state_to_hash(state) {
  const hash = (state === '') ? window.location.pathname : "#"+encodeURI(state);
  history.pushState('','',hash);
}

// (for dynpreview)
function read_state_from_hash() {
  let state='';
  if (document.URL.includes('#')) { // Code in the URL
    let value = document.location.hash.substring(1); // strip off leading #
    state = decodeURI(value); // decode URI
  }
  return state;
}

// ---------------------------------------------------------------------------
// * Update editor theme

// Called when theme changes
{ 
  const prev = update_theme_hook;
  update_theme_hook = () => { // TODO: better way to extend hooks?
    prev(); 
    editor_update_theme();
  }
};

// ---------------------------------------------------------------------------
// * Playground actions on code - new, process, actions (load, gen_doc, exfilter, ...)

/** New code for the given extension: an empty editor, or, if it is
 *  already empty, the splash code. The splash code is not worth
 *  saving (it is auto-inserted) but for anything else, emptying the
 *  editor asks first. Both can be undone in the editor. */
async function new_code(pg, ext) {
  const text = pg.get_editor_value();
  let str = '';
  if (text.trim() === '') {
    str = get_splash_code_for_ext(pg.pgCfg, ext).focus;
  } else if (text !== get_splash_code_for_ext(pg.pgCfg, pg.cell_data.ext).focus) {
    // TODO: use custom dialog, make default to cancel
    if (!confirm("Discard the current editor contents? (This can be undone in the editor.)")) return;
  }
  await pg.set_code_and_process({str: str, ext: ext, undoable: true});
}

/** Process code (load, doc, etc.) */
async function process_code(pg) {
  let pmuted = null;
  if (pg.pgCfg.on_the_fly) pmuted = pg.cproc.set_muted(true); // TODO: mute in on_the_fly; make it optional?
  switch(pg.get_auto_action()) {
  case 'none': break;
  case 'load': await load_code(pg); break;
  case 'doc': await gen_doc_preview(pg); break;
  case 'test': await run_tests(pg); break;
  case 'acheck': await acheck(pg); break;
  case 'acheck_output': await acheck_output(pg); break;
  case 'spec': await spec_preview(pg); break;
  case 'exfilter': await run_exfilter(pg); break;
  case 'exfilter_exercise': await run_exfilter_exercise(pg); break;
  }
  if (pmuted !== null) pg.cproc.muted = pmuted;
}

/** Load code (with `opts.quiet`, the output is only shown if there are errors) */
async function load_code(pg, opts = {}) {
  let q;
  if (pg.cell_data.is_doc()) {
    // .md/.lpdoc are not loaded into top level:
    // instead generate doc and preview
    gen_doc_preview(pg);
  } else {
    if (!pg.cproc.muted && !opts.quiet) {
      pg.show_toplevel(true);
      pg.update_inner_layout();
    }
    const mod = pg.curr_file_path();
    if (globalThis.toplevelCfg.statistics) console.log(`{loading '${mod}'}`);
    if (globalThis.toplevelCfg.custom_load_query !== undefined) {
      q = globalThis.toplevelCfg.custom_load_query(mod);
    } else {
      q = "use_module(" + quote_atom(mod) + ")";
    }
    await pg.toplevel.do_query(q, {msg:'Loading'}); // TODO: this last 'await' here should not be needed but it does not work otherwise... WHY? A problem with CiaoPromiseProxy? (JFMC)
    pg.set_auto_action('load');
  }
}

/** Exfilter */
async function run_exfilter(pg) {
  const mod = pg.curr_file_path();
  const modbase = pg.curr_file_base();
  // Heuristic to determine if the filtering output comes from a ciaopp output file or from top-level messages
  const opts = pg.cell_data.opts.split(",");
  if (opts.includes("V") === true) {
    if (opts.includes("output=on") === true) {
      var kind = file_ext_def['.pl'].kind;
    } else {
      var kind = 'toplevel';
    }
  } else {
    var kind = file_ext_def['.pl'].kind;
  }
  await pg.toplevel.do_query("filter_analyze(" + quote_string(mod) + "," + quote_string(opts) + ")", {msg:'Analyzing'});
  var str = await pg.cproc.w.readFile(modbase+'.txt');
  if (str !== null) {
    str = str.trim(); // TODO: this should be done by exfilter
    await pg.show_text_highlight(str, kind);
  } 
  pg.set_auto_action('exfilter');
}

/** Exfilter exercise */
async function run_exfilter_exercise(pg) {
  const mod = pg.curr_file_path();
  const modbase = pg.curr_file_base();
  // Heuristic to determine if the filtering output comes from a ciaopp output file or from top-level messages
  const opts = pg.cell_data.opts.split(",");
  if (opts.includes("solution=errors") === true) {
    var kind = 'toplevel';
  } else {
    var kind = file_ext_def['.pl'].kind;
  }
  const sol = pg.solution_exercise();
  await pg.toplevel.do_query("filter_analyze_exercise_mode(" + quote_string(mod) + "," + quote_string(sol) + "," + quote_string(opts) + ")", {msg:'Analyzing answer'});
  var str = await pg.cproc.w.readFile(modbase+'.txt');
  if (str !== null) {
    str = str.trim(); // TODO: this should be done by exfilter
    let msgs = parse_error_msg("{Reading\n"+str+"\n}"); // note: surround by {Reading ... } so that the parser understands it
    await pg.show_text_highlight(str, kind);
    if (str == "Correct"){
      pg.set_code_status('checked');
      var preview = pg.preview_el; 
      preview.replaceChildren();
    } else if (str == "Incorrect") {
      pg.set_code_status('failed');
      var preview = pg.preview_el; 
      preview.replaceChildren();
    } else if (msgs.errors.length !== 0 || msgs.warnings.length !== 0) {
      pg.set_code_status('failed');
    } else if (str.match(/:\-\s*false/) !== null) {
      pg.set_code_status('failed');
    } else {
      pg.set_code_status('checked');
    }            
  }
  pg.set_auto_action('exfilter_exercise');
}

/** Gen doc and preview */
async function gen_doc_preview(pg) {
  await gen_doc(pg);
  await doc_preview(pg);
  pg.set_auto_action('doc');
}

/** Run optimizations and preview */
async function spec_preview(pg) {
  await opt_mod(pg);
  await preview_co(pg);
  pg.set_auto_action('spec');
}

/** Run tests (with `opts.quiet`, the output is only shown if there are errors) */
async function run_tests(pg, opts = {}) {
  if (!pg.cproc.muted && !opts.quiet) {
    pg.show_toplevel(true);
    pg.update_inner_layout();
  }
  const mod = pg.curr_file_path();
  // await pg.upload_code_to_worker(); // TODO: do not load, just save to fs
  const load = async () => {
    const pmuted = pg.cproc.set_muted(true); // TODO: mute in on_the_fly; make it optional?
    await pg.toplevel.do_query("use_module(" + quote_atom(mod) + ")", {no_treat_outerr: true}); // TODO: this should not be needed, but sometimes (when there is some ':- test') code is not available anymore after run_tests_in_module/1, why? // (do a muted query so that code status is not affected, run_tests_in_modules does use module also
    pg.cproc.muted = pmuted;
  };
  await load();
  // await pg.cproc.muted_query_dumpout("use_module(library(unittest))"); // (done by special_query.depends)
  await pg.toplevel.do_query("run_tests_in_module(" + quote_atom(mod) + ")", {msg:'Running tests'}); // TODO: this last 'await' here should not be needed but it does not work otherwise... WHY? A problem with CiaoPromiseProxy? (JFMC)
  // TODO: the tests run in the same process here, through a module that
  // uses this one, which is reloaded for it (its file was written again
  // for the query), and a module reloaded for another one is no longer
  // imported into the toplevel (a bug in core); load it again
  await load();
  pg.set_auto_action('test');
}

/** Debug code (it loads the libraries needed and starts the debugger) */
async function debug(pg) {
  await pg.proc_ready();
  if (!pg.cproc.muted) {
    pg.show_toplevel(true);
    pg.update_inner_layout();
  }
  const mod = pg.curr_file_path();
  const modname = pg.curr_mod_name();
  // TODO: make debugger work in playground
  if (!pg.debugging) {
    await pg.toplevel.do_query("display_debugged", {});
    await pg.toplevel.do_query("debug_module_source(" + quote_atom(modname) + ")", {});
    await pg.toplevel.do_query("trace", {});
    pg.debugging = true; // change debugging status
  } else {
    await pg.toplevel.do_query("nodebug_module(" + quote_atom(modname) + ")", {});
    await pg.toplevel.do_query("nodebug", {});
    pg.debugging = false; // change debugging status
  }
  await pg.toplevel.do_query("use_module(" + quote_atom(mod) + ")", {});
}

/** Generate documentation */
/* (requires 'lpdoc' bundle) */
async function gen_doc(pg) {
  const filename = pg.curr_file_name();
  // await pg.cproc.muted_query_dumpout("clean_mods(['"+modbase+"'])"); // (timestamps do not have the right resolution)
  // (only the messages of the generation are marked in the editor:
  // marking those of the cleaning too would take away and put back the marks)
  await pg.toplevel.do_query("doc_cmd("+quote_atom(filename)+", [], clean(intermediate))", {no_treat_outerr: true}); // (clean mod above is not enough)
  await pg.toplevel.do_query("doc_cmd("+quote_atom(filename)+", [], gen(html))", {msg:'Generating documentation'});
  pg.set_auto_action('doc');
}

/** Analyze and check assertions */
/* (requires 'ciaopp' bundle) */
async function acheck(pg) {
  await discard_preview(pg);
  if (!pg.cproc.muted) {
    pg.show_toplevel(true);
    pg.update_inner_layout();
  }
  const modbase = pg.curr_file_base();
  if (pg.get_auto_action() !== 'acheck') await pg.toplevel.do_query("set_menu_flag(ana, output, off)", {});
  await pg.toplevel.do_query("auto_check_assert("+quote_atom(modbase)+")", {msg:'Checking assertions'});
  pg.set_auto_action('acheck');
}
async function acheck_output(pg) { // (shows output, which can be slower)
  const modbase = pg.curr_file_base();
  if (pg.get_auto_action() !== 'acheck_output') await pg.toplevel.do_query("set_menu_flag(ana, output, on)", {});
  await pg.toplevel.do_query("auto_check_assert("+quote_atom(modbase)+")", {msg:'Checking assertions'});
  await preview_co(pg);
  pg.set_auto_action('acheck_output');
}

/** Show the CiaoPP flags interactive menu */
/* (requires 'ciaopp' bundle) */
async function browse_analysis_opts(pg) {
  // Translate the query so the special query table is checked
  // in this cases (needed for loading ciaopp bundle and importing it).
  // TODO: Better way?
  const tr = await pg.cproc.trans_query('write_ciaopp_menu_json');
  const menudef = await pg.cproc.muted_query_getout(tr.q);
  const menu = new Menu('Preprocessor Option Browser', JSON.parse(menudef), () => {
    pg.cproc.muted_query_dumpout(menu.get_query_for_loading_menu());
  });

  show_ciaopp_menu(pg, menu.elem);
}

/** Show CiaoPP generated menu HTML in preview */
// // (Version using preview_el)
// async function show_ciaopp_menu(pg, m) {
//   pg.show_preview('tall');
//   var preview = pg.preview_el;
//   preview.replaceChildren();
//   preview.style.fontFamily = null;
//   preview.style.overflow = 'auto';
//   preview.appendChild(m);
//   pg.update_inner_layout();
// }
async function show_ciaopp_menu(pg, menu_el) {
  let base_el = pg.pgset.base_el;
  let modal = new Modal();
  modal.alloc(base_el);
  modal.set_wide();
  const m = modal.get_elm();
  m.replaceChildren();
  // Big close button
  const el = btn('menu-button', "Close", "Close", () => {
    modal.close();
  });
  const btn_w = elem_cn('div', 'big-button-wrapper');
  btn_w.appendChild(el);
  menu_el.appendChild(btn_w);
  //
  m.appendChild(menu_el);
  modal.set_visible(true);
}

/** Optimize (spec) module */
/* (requires 'ciaopp' bundle) */
async function opt_mod(pg) {
  const modbase = pg.curr_file_base();
  await pg.toplevel.do_query("auto_optimize("+quote_atom(modbase)+")", {msg:'Specializing'});
  pg.set_auto_action('spec');
}

/** Preview the documentation generated for the current module */
async function doc_preview(pg) {
  const modbase = pg.curr_file_base();
  var str = await pg.cproc.w.readFile(modbase+'.html/index.html');
  if (str !== null) {
    const d = extract_lpdoc_main_el(str);
    await show_lpdoc_html(pg, d);
  }
}
// Extract main div element from the html string of an LPdoc .html file
function extract_lpdoc_main_el(str) {
  let d = document.createElement('template');
  d.innerHTML = str;
  d = d.content.querySelector('.lpdoc-main');
  if (d === null) return d; // (no output)
  // Add a special lpdoc-nav (for preview_doc.prepare)
  let nav_el = elem_cn('div', 'lpdoc-nav');
  nav_el.classList.add('lpdoc-sidebar');
  nav_el.style.cssFloat = 'right';
  nav_el.style.padding = '5px 4px 0px 0px'; // (room for the close button of the pane)
  d.prepend(nav_el);
  return d;
}

/** The version of Ciao that runs the page, once an engine reports it
 *  (see show_version) */
let ciao_version = null;

/** Show in the footer `el` of an lpdoc output that the page runs Ciao,
 *  and which version, if known */
function show_version_in_footer(el) {
  if (ciao_version === null) return;
  el.innerHTML = "Generated with LPdoc | <span style='color:var(--face-checked-assrt)'>RUNNING</span> " + ciao_version;
}

// Show LPdoc generated element d in preview (experimental: update lpdoc runnable code)
async function show_lpdoc_html(pg, d) {
  pg.show_preview('tall'); // use tall preview
  var preview = pg.preview_el; // TODO: do not change style dynamically for this preview_el
  //preview.className = 'preview-container-lpdoc';
  const prev_scroll = preview.scrollTop;
  preview.replaceChildren();
  preview.style.fontFamily = null;
  preview.style.overflowX = 'auto';
  preview.style.overflowY = 'auto';
  preview.style.outline = 'none'; // no focus outline
  preview.setAttribute('tabindex', '-1'); // make it focusable (for key input)
  //
  if (d === null) return; // (wrong output!)
  //
  // what changed since the output shown before, if any
  const changed = (pg.preview_raw === null) ? null : changed_parts(pg.preview_raw, d);
  const changed_at = (changed === null) ? null : text_positions(d, changed);
  pg.preview_raw = d.cloneNode(true);
  // (in the footer already, as before: the version does not change while
  // the engine of the new preview starts, and the footer would flash)
  const footer = d.querySelector('.lpdoc-footer');
  if (footer !== null) show_version_in_footer(footer);
  preview.appendChild(d); // lpdoc-main div
  // What lpdoc.js does for the page of an lpdoc document when it loads,
  // for this one: the lines with an @hfill, and the formulas (these not
  // waited for: MathJax may have to be loaded first, and nothing else
  // depends on them)
  if (typeof layout_hfills === 'function') layout_hfills(d);
  typeset_math(d).then(() => {});
  // save preview_doc position/mode
  let prev_pos = null;
  if (pg.preview_doc) prev_pos = pg.preview_doc.get_pos();
  else if (pg.pending_slides) prev_pos = [true, pg.pending_slides - 1]; // (from the URL)
  pg.pending_slides = null;
  /* prepare preview doc, enable code runnable in the lpdoc output if needed */
  let preview_doc = new SlideShow(); // TODO: make SlideShow view optional
  pg.preview_doc = preview_doc;
  preview_doc.prepare(preview);
  if (prev_pos) preview_doc.restore_pos(prev_pos);
  preview_doc.set_slide_mode(preview_doc.enabled); // (changes it if needed)
  // A new preview is like a new page: its cells get a new process, and
  // that of the cells it replaces is stopped
  if (pg.preview_pgset !== null) pg.preview_pgset.shutdown();
  let preview_pgset = new PGSet();
  pg.preview_pgset = preview_pgset;
  preview_pgset.attach_main_doc(preview_doc);
  preview_pgset.setup_runnable(preview);
  preview_pgset.cproc.muted = true; // (no boot messages: they would move the cells)
  await preview_pgset.show();
  // (only now is the page laid out as it will be seen: the code blocks
  // are hidden until their cells replace them)
  if (changed !== null) follow_change(pg, prev_scroll, changed, changed_at);
  await preview_pgset.start();
  preview_pgset.cproc.muted = false;
  if (preview_pgset.cproc.state === QueryState.READY) { // TODO: schedule run?
    await preview_pgset.reset_all_code();
  }
  // (not waited for: the next preview, e.g., on the fly, stops its process)
  preview_pgset.autoload().then(() => {});
  pg.update_inner_layout();
}

/** The smallest parts of `b`, a new lpdoc output, that differ from `a`,
 *  the one before: the children of two nodes are matched from both
 *  ends, and those left in between are compared one by one when there
 *  are as many on each side (an edit within them), or taken whole
 *  otherwise (something inserted). Where something was only deleted,
 *  the node that follows it. */
function changed_parts(a, b) {
  const parts = [];
  const walk = (x, y) => {
    const xs = x.childNodes, ys = y.childNodes;
    let i = 0;
    while (i < xs.length && i < ys.length && xs[i].isEqualNode(ys[i])) i++;
    let ex = xs.length, ey = ys.length;
    while (ex > i && ey > i && xs[ex - 1].isEqualNode(ys[ey - 1])) { ex--; ey--; }
    if (ey === i) { parts.push(ys[i] ?? y); return; } // (deleted, or just attributes)
    if (ex - i !== ey - i) { for (let k = i; k < ey; k++) parts.push(ys[k]); return; }
    for (let k = i; k < ey; k++) {
      if (xs[k].isEqualNode(ys[k])) continue;
      if (xs[k].nodeType === Node.ELEMENT_NODE && xs[k].nodeName === ys[k].nodeName) walk(xs[k], ys[k]);
      else parts.push(ys[k]);
    }
  };
  if (!a.isEqualNode(b)) walk(a, b);
  return parts;
}

/** Where each of `nodes` is in the text of `root`, from 0 to 1 */
function text_positions(root, nodes) {
  const want = new Set(nodes);
  const total = root.textContent.length || 1;
  const at = new Map();
  const w = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_ALL);
  let seen = 0;
  for (let n = w.currentNode; n !== null; n = w.nextNode()) {
    if (want.has(n)) at.set(n, seen / total);
    if (n.nodeType === Node.TEXT_NODE) seen += n.length;
  }
  return at;
}

/** Once the preview of a document is replaced by a new one, in which
 *  `changed` are the parts that changed: keep the view where it was if
 *  one of them is in it (or there are none), so that what is being
 *  edited does not move; else bring into view the one closest to where
 *  the cursor is in the editor (going by where it is in the text, which
 *  is only roughly where it is in the source, but enough to choose) */
function follow_change(pg, prev_scroll, changed, changed_at) {
  const doc = pg.preview_doc;
  pg.preview_el.scrollTop = prev_scroll;
  // (what changed in a code block is seen in the cell that replaced it)
  const seen = (n) => {
    const block = (n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement)?.closest('.lpdoc-codeblock-dynamic');
    return block?.replaced_by ?? n;
  };
  if (changed.length === 0 || changed.some((n) => doc.in_view(seen(n)))) return;
  let cursor = 0;
  if (pg.editor) {
    const lines = pg.editor.get_line_count();
    cursor = lines > 1 ? (pg.editor.get_line_num() - 1) / (lines - 1) : 0;
  }
  const dist = (n) => Math.abs(changed_at.get(n) - cursor);
  doc.show_node(seen(changed.reduce((best, n) => dist(n) < dist(best) ? n : best)));
}

/** Preview _co.pl contents for the current module */
async function preview_co(pg) {
  // TODO: only if code_ext==='.pl'
  const modbase = pg.curr_file_base();
  var str = await pg.cproc.w.readFile(modbase+'_co.pl');
  if (str !== null) {
    let kind = file_ext_def['.pl'].kind;
    await show_text_preview(pg, str, kind);
  }
}

/** Show raw (no highlighted) text in a PRE environment */
async function show_text(pg, d) {
  pg.show_preview('tall'); // use tall preview
  var preview = pg.preview_el; // TODO: do not change style dynamically for this preview_el
  //preview.className = 'preview-container-lpdoc';
  preview.replaceChildren();
  preview.style.overflowX = 'hidden';
  preview.style.overflowY = 'hidden';
  var el = document.createElement('pre');
  el.innerText = d;
  // TODO: use read-only editor container (with syntax highligh)
  el.className = 'lpdoc-codeblock';
  el.style.height = '100%';
  el.style.margin = '0px';
  el.style.border = null;
  el.style.borderRadius = null;
  el.style.overflowX = null;
  el.style.overflow = 'auto';
  preview.appendChild(el);
  pg.update_inner_layout();
}

/** Discard preview contents and hide */
async function discard_preview(pg) {
  pg.show_preview(false); 
  var preview = pg.preview_el; 
  preview.replaceChildren();
}

/** Show highlighted text in a read-only editor view (playground) */
async function show_text_preview(pg, d, kind) {
  pg.show_preview('tall'); 
  var preview = pg.preview_el; 
  preview.replaceChildren();
  preview.style.overflowX = 'hidden';
  preview.style.overflowY = 'hidden';
  var el = elem_cn('div', 'editor-container'); //document.createElement('pre');
  el.style.height = '100%'; // (Needed because this is inside another div) TODO: better way?
  preview.appendChild(el);
  pg.previewEd = create_pg_editor(el, d, kind, {});
  pg.previewEd.set_read_only(true);
  pg.previewEd.set_line_numbers(false);
  pg.update_inner_layout();
}


function setup_advanced_buttons(menu, pg, menu_el) {
  const adv_list = [];
  if (pg.pgCfg.has_run_tests_button) {
    adv_list.push({ k:'test', n:'Run tests (if any)', kb:'test', a:run_tests });
    menu.reg_binding('test', () => { run_tests(pg).then(() => {}); });
  }
  if (pg.pgCfg.has_acheck_button) {
    adv_list.push({ k:'acheck', n:'Analyze and check assertions', kb:'acheck', a:acheck });
    menu.reg_binding('acheck', () => { acheck(pg).then(() => {}); });
  }
  if (pg.pgCfg.has_acheck_button) {
    adv_list.push({ k:'acheck_output', n:'Analyze and check assertions (w/output)', a:acheck_output });
  }
  if (pg.pgCfg.has_spec_button) {
    adv_list.push({ k:'spec', n:'Specialize code', kb:'spec', a:spec_preview });
    menu.reg_binding('spec', () => { spec_preview(pg).then(() => {}); });
  }
  if (pg.pgCfg.has_browse_analysis_opts_button) {
    adv_list.push({ k:'browse_analysis_opts', n:'Browse analysis/checking/optimizing options', a:browse_analysis_opts });
  }
  const has_actions = adv_list.length > 0;
  if (has_actions) { // (the time limit of queries, apart, see pers_get_query_timeout)
    adv_list.push({ k:'time', n:"Query time limit",
                    sub: query_time_limits.map(([t, n]) => ({
                      k:'time_' + t, n:n,
                      a: async (pg) => { pers_set_query_timeout(t); menu.relabel_keys(); } })) });
  }
  if (has_actions) {
    const adv_button = menu.keyed_dropdown(pg, menu_el, "Advanced actions",
                                           elem_from_str("<span>&#x22EF;</span>"), // "More..."
                                           adv_list,
                                           (k) => k === 'time_' + globalThis.toplevelCfg.query_timeout);
    if (adv_list.some((i) => i.k === 'browse_analysis_opts')) { // (the options, apart)
      adv_button.get_item('browse_analysis_opts').el.classList.add('dropdown-sep');
    }
    adv_button.btn_el.style.display = 'block';
    // In document mode only the time limit is shown
    const code_els = adv_list.filter((i) => i.k !== 'time').map((i) => adv_button.get_item(i.k).el);
    menu.update_hooks.push({ el: adv_button.get_item('time').el, hook: (el) => {
      const code = pg.cell_data.file_def().more_menu;
      for (const e of code_els) e.style.display = code ? '' : 'none';
      el.classList.toggle('dropdown-sep', code);
    } });
  }
}
  
// ---------------------------------------------------------------------------
// * Guess module name

/**
 * The module name declared by the code, in `:- module(name,...)`. It can take
 * any of the forms an atom takes: alphanumeric, graphic, one of the bracket
 * and solo atoms (`[]`, `{}`, `!`, `;`), or quoted, where a quote is written
 * `''` or `\\'`. It is null when the code declares none, and also for
 * `:- module(_,...)`, meaning that the module is named after its file.
 *
 * @param {string} code - String containing the Prolog code to scan.
 * @returns {?string} - Name of the module, null if it declares none.
 */
function decl_mod_name(code) {
  // (do not wait for '.')
  const m = code.match(/:-\s*module\(\s*(?:([a-z][A-Za-z0-9_]*)|'((?:[^'\\]|''|\\.)*)'|(\[\]|\{\}|!|;)|([#$&*+\-.\/:<=>?@^~\\]+))(\s*),/);
  if (m === null) return null;
  if (m[1] !== undefined) return m[1];
  if (m[2] !== undefined) return unquote_atom(m[2]);
  if (m[3] !== undefined) return m[3];
  if (m[4].startsWith('/*')) return null; // (a comment, not an atom)
  if (m[4] === '.' && m[5] !== '') return null; // (a '.' before a layout char ends the term)
  return m[4];
}

/** The code declares a module (named or not), i.e., starts a module file */
function has_module_decl(code) {
  return /:-\s*module\(/.test(code); // (do not wait for '.')
}

/** The code, with a module declaration in front if it has none, on its
 *  first line so that its lines keep their numbers */
function with_module_decl(code) {
  /* TODO: horrible hack: add module if none is found, works better than 'user' modules */
  if (has_module_decl(code)) return code;
  // return ":- module(_,_,[assertions]). " + code; // assertions needed for acheck, etc.
  return ":- module(_,_). " + code;
}

/** The text within the quotes of a quoted atom, with its escapes undone */
function unquote_atom(text) {
  const esc = {n:'\n', t:'\t', r:'\r', a:'\x07', b:'\b', f:'\f', v:'\v'};
  return text.replace(/''/g, "'").replace(/\\(.)/g, (_, c) => esc[c] ?? c);
}

// ---------------------------------------------------------------------------
// * Encode/decode code as URL, fetch from CDN

/**
 * Percent-encode a string for a URL query, leaving only the unreserved
 * characters of RFC 3986 (`A-Za-z0-9-._~`). encodeURIComponent() leaves
 * also `!'()*` as they are, and a literal `)` ends the destination of a
 * markdown link. This is the encoding of prologrun.sty and of
 * pg_code_url/4 in library(openpg).
 */
function uri_encode(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

/**
 * Normalize a file extension coming from a URL (both `md` and `.md` are
 * accepted, as in prologrun.sty); an unknown extension is read as code.
 */
function norm_ext(ext) {
  if (ext === null) return '.pl'; // (not given)
  if (ext !== '' && !ext.startsWith('.')) ext = '.'+ext;
  if (file_ext_def[ext] === undefined) return '.pl';
  return ext;
}

/**
 * Query of a playground URL: the code, the mode, and the name of the file
 * the code comes from, if it has one (as pg_code_url/4 in library(openpg)
 * and prologrun.sty).
 */
function code_query(code, ext, name) {
  let q = 'code=' + uri_encode(code) + '&ext=' + uri_encode(norm_ext(ext));
  if (name !== undefined && name !== null) q += '&filename=' + uri_encode(name);
  return q;
}

/**
 * New URL for opening the playground with some code, with the layout
 * (pane selection, etc.) given by `view`, if provided (see
 * attrs_view_query)
 */
function playground_URL(code,ext,name,view) {
  let url = urlPREFIX+'/playground/index.html'; /* no vers */
  return url + '?' + code_query(code, ext, name) + (view === undefined ? '' : '&' + view);
}

/**
 * Encode the code and extension given as a playground URL
 * @returns {string} Shareable link including the code in the editor
 * and the extension. 
 */
function code_to_URL(value,ext,name,view) {
  const url = new URL(document.URL);
  if (url.hash !== '') return url.toString(); // (a link or code in the hash, share it as is)
  const params = url.searchParams;
  for (const f of ["code", "ext", "filename", "file", // (rebuilt below, as the view, see view_from_URL)
                   "layout", "presentation", "menus", "slides", "page",
                   "theme"]) params.delete(f); // (the reader's theme rules)
  url.search = params.toString();
  return url.toString() + (url.search === '' ? '?' : '&') + code_query(value, ext, name) +
    (view === undefined ? '' : '&' + view);
}

/**
 * How the playground is to be shown, as indicated by the current
 * document URL: the panes (`layout=E,T,Pt`, with the keys of the
 * layout menu), presentation mode (`presentation=yes|no`), whether
 * the header and the menus are hidden (`menus=hidden|shown`), and the
 * slide of the preview in slide mode (`slides=yes`, `page=N`, from 1,
 * as lpdoc's #page=N).  Options not given are null. (`theme=` is
 * read by lpdoc.js, see theme_from_url.)
 */
function view_from_URL() {
  const params = new URLSearchParams(document.location.search);
  const yes_no = (v, yes, no) => (v === yes) ? true : (v === no) ? false : null;
  const keys = layout_modif_list.map((m) => m.k);
  const layout = (params.get('layout') ?? '').split(',').filter((k) => keys.includes(k));
  const page = parseInt(params.get('page') ?? '1');
  return {
    layout: layout.length > 0 ? layout : null,
    presentation: yes_no(params.get('presentation'), 'yes', 'no'),
    menus_hidden: yes_no(params.get('menus'), 'hidden', 'shown'),
    slides: params.get('slides') === 'yes' ? (page > 0 ? page : 1) : null
  };
}

/**
 * Returns the current playground layout (see view_from_URL): panes
 * and slide number if the preview is in slide mode. Used to build
 * links that preserve layout. Not returned: presentation mode, nor
 * the menus. Documents open always in presentation mode; the layout
 * is for what layout to return to when leaving presentation mode.
 */
function view_query(pg) {
  const L = pg.vis.get('layout');
  let q = 'layout=' + layout_modif_list.map((m) => m.k).filter((k) => L.enabled_modif(k)).join(',');
  const d = pg.preview_doc;
  if (d !== null && d.enabled) q += '&slides=yes&page=' + (d.curr_slide + 1);
  return q;
}

/**
 * Shows the playground opened from a cell following what the
 * attributes of its block indicate: those written as the fields of
 * the URL (`layout=E,T`, `presentation=no`, see view_from_URL, and
 * `theme=dark`), in that order; undefined if there are none. As
 * runnable_url_opts/2 in lpdoc's autodoc_runnable.pl and
 * pg_code_url/4 in library(openpg).
 */
function attrs_view_query(attrs) {
  const q = ['layout', 'presentation', 'menus', 'slides', 'page', 'theme'].filter((k) => attrs[k] !== undefined)
    .map((k) => k + '=' + uri_encode(attrs[k])).join('&');
  return q === '' ? undefined : q;
}

/**
 * Extract the code given in the current document URL (null otherwise)
 * E.g. https://ciao-lang.org/playground/?code=CODE&ext=EXT
 */
function code_from_URL() {  
  // Code in '#' [deprecated] (legacy links)
  if (document.URL.includes('#')) {
    let str = decodeURI(document.location.hash.substring(1)); // (decode, without #)
    return new FullCellData({focus:str, ext:'.pl', origin:'URL'});
  }
  // Code in 'code' param and 'ext' params
  let doc_url = document.location.search; 
  const params = new URLSearchParams(doc_url);
  let str = params.get("code");
  if (str === null) return null; // Code not in URL
  let name = params.get("filename") ?? params.get("file"); // ('file' before prologrun.sty 1.9)
  let ext = params.get("ext");
  if (ext === null && name !== null) { // (the mode follows the name of the file)
    const e = get_file_extension(name);
    if (e !== '') ext = e;
  }
  return new FullCellData({focus:str, ext:norm_ext(ext), origin:'URL',
                           attrs:(name === null ? {} : {filename:name})});
}

/**
 * Encode session Id as a playground URL
 * @returns {string} Shareable link including the code in the editor
 * and the extension. 
 */
// TODO: Encode also the window layout?
function session_to_URL(id) {
  const url = new URL(document.URL);
  url.hash = ''; // (code or a link in the hash would be read first)
  const params = url.searchParams;
  params.delete("code"); params.delete("ext"); // (idem)
  params.delete("theme"); // (as in code_to_URL)
  params.set("session", id); // replace value
  return url.toString();
}

/**
 * The code will be extracted from a collaborative session
 * E.g. https://ciao-lang.org/playground/?session=SessionId
 */
function session_from_URL() {  
  // (Empty code and default ext, it will be fetched from Yjs)
  let doc_url = document.location.search; 
  const params = new URLSearchParams(doc_url);
  let session = params.get("session");
  if (session === null) return null; // Not a session
  return new FullCellData({focus:'', ext:'.pl', origin:'session-'+session});
}

/**
 * Extract code from URL link
 */

// TODO: add load from gitlab
const github_hash = '#https://github.com/';
const local_hash = '#/';

async function code_from_URL_link() {
  let hash = document.location.hash;
  if (hash.startsWith(github_hash)) {
    // Load from github
    // Example:
    //   https://ciao-lang.org/playground/#https://github.com/ciao-lang/ciaopp/blob/master/examples/verifly/ann.pl
    //   https://ciao-lang.org/playground/#https://github.com/ciao-lang/lpdoc/blob/master/examples/factorial_peano_iso.md
    let p = hash.substring(github_hash.length);
    let str = await fetch_from_github(p);
    let ext = get_file_extension(hash); // (this should end with the extension)
    return new FullCellData({focus:str, ext:ext, origin:'URL_link',
                             attrs:{filename:file_basename(p)}});
  } else if (hash.startsWith(local_hash)) {
    // Load from a URI local to the playground server
    //   https://ciao-lang.org/playground/#/tmp/foo.md
    let p = hash.substring(local_hash.length);
    let str = await fetch_from_local(p);
    let ext = get_file_extension(hash); // (this should end with the extension)
    return new FullCellData({focus:str, ext:ext, origin:'URL_link',
                             attrs:{filename:file_basename(p)}});
  } else {
    return null;
  }
}

async function fetch_from_github(p) {
  /* Use https://cdn.jsdelivr.net CDN to fetch the file */
  //let url = 'https://github.com/USER/REPO/blob/BRANCH/RELPATH';
  let gh_user = p.substring(0, p.indexOf('/')); p = p.substring(p.indexOf('/')+1);
  let gh_repo = p.substring(0, p.indexOf('/blob/')); p = p.substring(p.indexOf('/blob/')+'/blob/'.length);
  let gh_branch = p.substring(0, p.indexOf('/')); p = p.substring(p.indexOf('/')+1);
  let gh_relpath = p;
  // let url = `https://cdn.jsdelivr.net/gh/${gh_user}/${gh_repo}@${gh_branch}/${gh_relpath}`; // CORS friendly but mirror takes time
  // let url = `https://raw.githubusercontent.com/${gh_user}/${gh_repo}@${gh_branch}/${gh_relpath}` // not CORS friendly
  let url = `https://api.github.com/repos/${gh_user}/${gh_repo}/contents/${gh_relpath}?ref=${gh_branch}`;
  let res = await fetch(url);
  // let txt = await res.text(); // not for api.github.com
  let data = await res.json();  // parse JSON
  let txt;
  if (data.content === undefined) {
    txt = JSON.stringify(data, null, 2); // TODO: represent objects like directories
  } else {
    txt = atob(data.content);  // base64 decode
  }
  return txt;
}

async function fetch_from_local(p) {
  let url = `/${p}`;
  let res = await fetch(url);
  let txt = await res.text();
  return txt;
}

// ---------------------------------------------------------------------------
// * Help from the manuals (see pg_doc.js)

const kind_text = { pred: 'predicate', prop: 'property', regtype: 'regular type',
                    decl: 'declaration', modedef: 'mode', lib: 'library' };

/** What the editors complete, and show on hover (see set_doc_help in
 *  editor_mo.js) */
const doc_help = {
  completions: async (prefix, text) => {
    const items = completions(await doc_index(), prefix).map((e) => ({
      label: (e.arity === null) ? e.name : e.name + '/' + e.arity, description: e.module,
      detail: entry_title(e), filter: e.name, insert: call_snippet(e.name, e.arity, e.head),
      kind: e.kind, entry: e }));
    // (and the names in the text, which Monaco offers on its own only
    // when nothing else is offered)
    const known = new Set(items.map((it) => it.filter));
    for (const w of new Set(text.match(/\b[a-z][A-Za-z0-9_]*/g) ?? [])) {
      if (w !== prefix && w.startsWith(prefix) && !known.has(w)) {
        items.push({ label: w, description: '', detail: "in the text", filter: w, insert: w, kind: 'word' });
      }
    }
    return items;
  },
  resolve: async (entry) => doc_markdown(entry, await entry_doc(entry), []),
  code_at: code_at,
  describe: async (name, rest) => {
    const es = await entries_of_call(name, rest);
    return (es.length === 0) ? null : doc_markdown(es[0], await entry_doc(es[0]), es.slice(1));
  }
};

/** What the entry `e` of the index is, and where it is documented */
function entry_title(e) {
  return (kind_text[e.kind] ?? e.kind) + ' in ' + e.module + (e.from === null ? '' : ' (from ' + e.from + ')');
}

/** The entries of the index for the name `name`, followed by the text
 *  `rest` in the code: those with the arity of the call, if there are,
 *  else those of any arity (e.g., the name of a library), the best first */
async function entries_of_call(name, rest) {
  const entries = await doc_index();
  const arity = call_arity(rest);
  const es = entries_for(entries, name, arity);
  return (es.length > 0 || arity === null) ? es : entries_for(entries, name, null);
}

/** The documentation `doc` (see entry_doc) of the entry `e`, in
 *  Markdown, with links to its manual page and to the `others` with the
 *  same name */
function doc_markdown(e, doc, others) {
  const md_esc = (t) => t.replace(/[\\`*_[\]<>]/g, (c) => '\\' + c);
  // (absolute: Monaco does not open a link that is only a path)
  const link = (text, url) => '[' + md_esc(text) + '](' +
        new URL(url, document.baseURI).href.replace(/[()]/g, (c) => encodeURIComponent(c)) + ')';
  const heads = (doc.usages.length > 0) ? doc.usages
        : [e.head ?? (e.arity === null ? e.name : e.name + '/' + e.arity)];
  const md = [heads.map((h) => '`' + h.replace(/`/g, "'") + '`').join('  \n'),
              '*' + (kind_text[e.kind] ?? e.kind) + '* in ' + link(e.module, e.url) +
              (e.from === null ? '' : ', from `' + e.from + '`')];
  if (doc.text !== '') md.push(md_esc(doc.text));
  if (others.length > 0) {
    md.push("Also: " + others.slice(0, 6).map((o) =>
      link(((o.arity === null) ? o.name : o.name + '/' + o.arity) + ' in ' + o.module, o.url)).join(', '));
  }
  return md.join('\n\n');
}

/** Show in the preview the manual entry for the name at the cursor of
 *  `editor` (asking for one if there is none) */
async function help_on_name(pg, editor) {
  const at = editor.name_at_cursor();
  const name = at?.name ?? window.prompt("Manual entry for:");
  if (name === null || name === '') return;
  show_doc_entry(pg, name, await entries_of_call(name, at?.rest ?? ''), 0);
}

/** Show in the preview the manual entry `es[i]`, of the entries `es`
 *  for the name `name`, with links to the others. What the preview
 *  showed, if it was open, is kept, to go back to it (see
 *  back_from_help) */
async function show_doc_entry(pg, name, es, i) {
  const preview = pg.preview_el;
  if (!help_shown(pg)) {
    pg.preview_back = (pg.vis.get('layout').p === false || preview.childNodes.length === 0) ? null
      : { nodes: [...preview.childNodes], scroll: preview.scrollTop,
          overflowX: preview.style.overflowX, overflowY: preview.style.overflowY };
  }
  pg.show_preview('tall');
  preview.replaceChildren();
  preview.style.overflowX = 'auto';
  preview.style.overflowY = 'auto';
  const main = elem_cn('div', 'lpdoc-main');
  main.classList.add('pg-doc-help');
  preview.appendChild(main);
  pg.update_inner_layout();
  if (!pg.preview_help_keys) { // (Esc, as the close button of the pane, see close_pane)
    pg.preview_help_keys = true;
    preview.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && help_shown(pg)) { ev.preventDefault(); pg.close_pane('P'); }
    });
  }
  if (pg.close_els) {
    pg.close_els['P'].title = (pg.preview_back === null) ? "Close the preview (it can be shown again from the layout menu)"
      : "Back to what the preview showed";
  }
  const para = (cls, ...parts) => { // (text and links)
    const p = elem_cn('div', cls);
    for (const x of parts) p.append(x);
    return p;
  };
  const link = (text, url) => { const a = elem_cn('a', ''); a.textContent = text; a.href = url; a.target = '_blank'; return a; };
  if (es.length === 0) {
    main.appendChild(para('pg-doc-from', 'No definition of ' + name + ' in the manuals.'));
    return;
  }
  if (pg.preview_back !== null) {
    const back = elem_cn('a', 'pg-doc-back');
    back.textContent = "\u2190 Back";
    back.title = "Back to what the preview showed (also Esc, or the close button of the pane)";
    back.href = '#';
    back.onclick = (ev) => { ev.preventDefault(); back_from_help(pg); };
    main.appendChild(back);
  }
  const e = es[i];
  main.appendChild(para('pg-doc-from', (kind_text[e.kind] ?? e.kind) + ' in ', link(e.module, e.url),
                        ', in the ' + e.manual + ' manual' + (e.from === null ? '' : ' (reexported from ' + e.from + ')')));
  const doc = await entry_doc(e);
  main.appendChild(doc.block ?? para('', 'Its manual page could not be read: ', link(e.url, e.url)));
  if (es.length > 1) {
    const others = para('pg-doc-others', 'Other definitions of ' + name + ': ');
    es.forEach((o, j) => {
      if (j === i) return;
      const a = link(((o.arity === null) ? o.name : o.name + '/' + o.arity) + ' in ' + o.module, o.url);
      a.onclick = (ev) => { ev.preventDefault(); show_doc_entry(pg, name, es, j); };
      others.append(a, ' ');
    });
    main.appendChild(others);
  }
}

/** A manual entry is shown in the preview (see show_doc_entry) */
function help_shown(pg) {
  return pg.preview_el.querySelector(':scope > .pg-doc-help') !== null;
}

/** Leave the manual entry shown in the preview, for what the preview
 *  showed before, if it showed something; false if there is nothing
 *  to go back to (e.g., it was closed) */
function back_from_help(pg) {
  if (!help_shown(pg)) return false;
  const back = pg.preview_back;
  pg.preview_back = null;
  if (back === null || back === undefined) return false;
  const preview = pg.preview_el;
  preview.replaceChildren(...back.nodes);
  preview.style.overflowX = back.overflowX;
  preview.style.overflowY = back.overflowY;
  preview.scrollTop = back.scroll;
  if (pg.close_els) pg.close_els['P'].title = "Close the preview (it can be shown again from the layout menu)";
  pg.update_inner_layout();
  return true;
}

// ---------------------------------------------------------------------------
// * Sets of key bindings

/** The keys of the playground's commands in each set of key bindings
 *  (see use_key_bindings in editor_mo.js, and tr_key for the names), or
 *  none (null) */
const command_keys = {
  save:       { emacs: "C-x C-s", system: "Mod-s" },
  other_area: { emacs: "C-x o",   system: null },
  load:       { emacs: "C-c l",   system: "Mod-RET" },
  doc:        { emacs: "C-c S-d", system: "Mod-S-RET" },
  debug:      { emacs: "C-c d",   system: "Mod-S-d" },
  test:       { emacs: "C-c u",   system: "Mod-S-e" },
  acheck:     { emacs: "C-c S-v", system: "Mod-S-a" },
  spec:       { emacs: "C-c S-o", system: "Mod-S-o" },
  complete:   { emacs: "C-h C-i", system: "C-SPC" },   // (Monaco's, in the system set)
  help_name:  { emacs: "C-h S-s", system: "S-F1" },
  abort:      { emacs: "C-c C-c", system: "ESC" } // (in the toplevel)
};

/** The keys `kb` of a command: a name in command_keys, an object as
 *  those, or a key of the Emacs set only */
function keys_of(kb) {
  if (typeof kb !== 'string') return kb;
  return command_keys[kb] ?? { emacs: kb, system: null };
}

/** The name of the system the playground runs on, for its key bindings */
function system_name(platform = navigator.platform || '', ua = navigator.userAgent || '') {
  if (/Mac/.test(platform)) return 'macOS';
  if (/iPhone|iPad/.test(platform)) return 'iOS';
  if (/Win/.test(platform)) return 'Windows';
  if (/CrOS/.test(ua)) return 'ChromeOS';
  if (/Android/.test(ua)) return 'Android';
  if (/Linux|X11/.test(platform + ' ' + ua)) return 'GNU/Linux';
  return 'System';
}

/** How the key `k` of the set `set` is shown: as in Emacs for those of
 *  the Emacs set (C-c D for C-c S-d), else as on the system (⇧⌘D on
 *  a Mac, Ctrl+Shift+D elsewhere) */
function key_label(k, set, mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
  if (set === 'emacs' && !k.includes('Mod')) return k.replace(/\bS-([a-z])\b/g, (m, c) => c.toUpperCase());
  const names = mac ? { RET: '↩', ESC: 'Esc', DEL: '⌫', SPC: 'Space' }
                    : { RET: 'Enter', ESC: 'Esc', DEL: 'Backspace', SPC: 'Space' };
  return k.split(' ').map((part) => {
    const mods = part.split('-');
    let key = mods.pop();
    key = names[key] ?? key.toUpperCase();
    if (mac) {
      const sym = { C: '⌃', M: '⌥', S: '⇧', Mod: '⌘' };
      return ['C', 'M', 'S', 'Mod'].filter((m) => mods.includes(m)).map((m) => sym[m]).join('') + key;
    }
    const name = { C: 'Ctrl', M: 'Alt', S: 'Shift', Mod: 'Ctrl' };
    return [...['Mod', 'C', 'M', 'S'].filter((m) => mods.includes(m)).map((m) => name[m]), key].join('+');
  }).join(' ');
}

/** The key of `kb` (see keys_of) in the set in use, as shown; null if none */
function shown_key(kb) {
  const set = key_bindings_in_use();
  const k = keys_of(kb)[set];
  return (k === null || k === undefined) ? null : key_label(k, set);
}

/** The text `title` of a button, with the key of `kb` in the set in use */
function title_with_key(title, kb) {
  const k = shown_key(kb);
  return k === null ? title : `${title} (${k})`;
}

/** Bind in `editor` the keys of `kb` (see keys_of), each in its set, to `action` */
function set_command_keys(editor, kb, action, when) {
  const keys = keys_of(kb);
  for (const set of ['emacs', 'system']) {
    if (keys[set] !== null && keys[set] !== undefined) editor.set_key(keys[set], action, when, set);
  }
}

// ---------------------------------------------------------------------------
// * Menus and bindings

import { Modal, btn_dropdown_act } from './ui_aux.js';
import { get_icon } from './svg_icons.js';

class PGMenu {
  constructor() {
    this.menu_el = null;
    this.key_bindings = [];
    this.update_hooks = [];
    this.keys_hooks = []; // (to show the keys of the set of key bindings in use, see relabel_keys)
  }
  setup(pg, base_el) {
    if (pg.is_R) {
      this.#setup_menu_R(pg, base_el);
    } else {
      this.#setup_menu(pg, base_el);
    }
  }
  /** Editor menu (menubar) */
  #setup_menu(pg, base_el) {
    let menu_el = elem_cn('div', 'main-menu');
    // (layout)
    if (pg.pgCfg.has_layout_button) this.#setup_layout_button(pg, menu_el);
    // (create/file options)
    if (pg.pgCfg.has_new_button) this.#setup_new_button(pg, menu_el);
    if (pg.pgCfg.has_file_button) this.#setup_file_button(pg, menu_el);
    if (pg.pgCfg.has_edit_button) this.#setup_edit_button(pg, menu_el);
    if (pg.pgCfg.has_examples_button) this.#setup_examples_button(pg, menu_el);
    if (pg.pgCfg.has_ext_mode_button) this.#setup_ext_mode_button(pg, menu_el);
    // (actions)
    if (pg.pgCfg.has_load_button) this.#setup_load_button(pg, menu_el);
    if (pg.pgCfg.has_debug_button) this.#setup_debug_button(pg, menu_el);
    if (pg.pgCfg.has_doc_button) this.#setup_doc_button(pg, menu_el);
    if (pg.pgCfg.has_toggle_presentation_button) this.#setup_toggle_presentation_button(pg, menu_el);
    if (pg.pgCfg.has_toggle_on_the_fly_button) this.#setup_toggle_on_the_fly_button(pg, menu_el);
    // (advanced actions)
    if (pg.pgCfg.has_lptp_button) setup_lptp_buttons(this, pg, menu_el);
    setup_advanced_buttons(this, pg, menu_el);

    // (right menu part)
    const right_menu_el = elem_cn('div', 'right-menu');
    menu_el.appendChild(right_menu_el);

    if (pg.pgCfg.has_collab_button && can_do_collab()) this.#setup_collab_button(pg, right_menu_el);
    if (pg.pgCfg.has_share_button) this.#setup_share_button(pg, right_menu_el);
    if (pg.pgCfg.has_hide_top_button) this.#setup_hide_top_button(pg, right_menu_el);

    //
    this.menu_el = menu_el;
    base_el.appendChild(menu_el);
  }

  /** Editor menu (window.lpdocCfg?.mode === 'runnable') */
  #setup_menu_R(pg, base_el) {
    const menu_el = elem_cn('div', 'lpdoc-runnable-buttons');
    this.status_el = null; // TODO: set status_el to null before
    this.run_btn_el = null; // (see set_busy)
    if (pg.cell_data.is_query()) { // menu for running queries
      this.run_btn_el = btn('lpdoc-runnable-button', "Run query", "<span>&#9654;</span>", (() => {
        pg.toplevel.treat_enter().then(() => {});
      }));
      menu_el.appendChild(this.run_btn_el);
    } else if (pg.cell_data.has_code() && !pg.cell_data.shows_nothing()) {
      let lab_action = pg.cell_data.get_code_action();
      // process (action) button
      if (lab_action !== null) {
        let btn_el = btn('lpdoc-runnable-button', lab_action.label, '', (() => {
          pg.with_response(lab_action.action).then(() => {});
        }));
        this.status_el = elem_cn('span', 'lpdoc-runnable-statusmark');
        btn_el.appendChild(this.status_el);
        menu_el.appendChild(btn_el);
        this.run_btn_el = btn_el;
      }
      // load in playground button
      menu_el.appendChild(btn('lpdoc-runnable-button', "Load in playground", "<span>&#8599;</span>", (() => {
        pg.load_in_playground();
      })));
    }
    //
    this.menu_el = menu_el; // TODO: not needed
    base_el.appendChild(menu_el);
  }

  #setup_layout_button(pg, menu_el) {
    const btn =
          new DropdownButton(menu_el,
                             "Change layout",
                             get_icon('layout'),
                             layout_modif_list,
                             value => {
                               pg.vis.get('layout').toggle(value);
                               pg.update_inner_layout();
                               this.update_layout_sel_button_marks(pg);
                               pg.refocus_pane();
                             });
    btn.btn_el.classList.add('menu-button');
    btn.btn_el.style.height = '100%';
    this.layout_sel_button = btn;
    this.update_layout_sel_button_marks(pg);
  }

  // Decided to keep as a separate button (for code/ALD mode change)
  #setup_new_button(pg, menu_el) { 
    const new_list = [];
    for (let ext of get_allowed_file_exts(pg.pgCfg)) {
      if (file_ext_def[ext].hide === true) continue;
      new_list.push({ k:'new'+ext,
                      n:'New '+file_ext_def[ext].desc,
                      a:(async(pg) => { return await new_code(pg, ext); })});
    }
    if (new_list.length > 0) {
      if (new_list.length == 1) { // No dropdown, just one button
        const el = btn('menu-button', new_list[0].n, "New", () => {
          new_list[0].a(pg).then(() => {}); // TODO: use "async () => { ... }" instead?
        });
        menu_el.appendChild(el);
      } else { // Dropdown
        // TODO: refactor
        const new_button =
              btn_dropdown_act(pg, menu_el,
                               "New",
                               elem_from_str("<span>New</span>"),
                               new_list);
        new_button.btn_el.classList.add('menu-button');
        new_button.btn_el.style.height = '100%';
      }
    }
  };

  #setup_file_button(pg, menu_el) { 
    const new_list = [];
    new_list.push({ k:'open',
                    n:'Open local file',
                    a:(async(pg) => { return await pg.upload_file(); })
                  });
    new_list.push({ k:'open_url',
                    n:'Open from URL',
                    a:(async(pg) => {
                      let u = window.prompt("Select the URL (only https://github.com/... supported)");
                      document.location.hash = u;
                    })
                  });
    new_list.push({ k:'save',
                    n:'Save locally (download)',
                    kb:'save',
                    a:(async(pg) => { return await pg.download_file() })
                  });
    this.keyed_dropdown(pg, menu_el, "Load, save, or reset files in editor area",
                        elem_from_str("<span>File</span>"), new_list);
  };

  #setup_edit_button(pg, menu_el) {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    // (the keys of the system are Monaco's own)
    const items = [
      ['undo', "Undo", 'C-/', 'Mod-z'],
      ['redo', "Redo", 'Mod-S-z', 'Mod-S-z'],
      ['cut', "Cut", 'C-w', 'Mod-x'],
      ['copy', "Copy", 'M-w', 'Mod-c'],
      ['paste', "Paste", 'C-y', 'Mod-v'],
      ['select_all', "Select all", 'C-x h', 'Mod-a'],
      ['find', "Find", 'C-s', 'Mod-f'],
      ['replace', "Replace", 'M-%', mac ? 'Mod-M-f' : 'Mod-h'],
      ['goto_line', "Go to line", 'M-g g', 'C-g'],
      ['comment', "Comment or uncomment lines", 'M-;', 'Mod-/']
    ].map(([k, n, emacs, system]) => ({
      k: k, n: n, kb: { emacs: emacs, system: system },
      a: async (pg) => { pg.edit_target().edit_command(k); }
    }));
    items.push({ k:'complete', n:"Complete the name", kb:'complete',
                 a: async (pg) => { pg.edit_target().edit_command('complete'); } });
    items.push({ k:'help_name', n:"Manual entry for the name", kb:'help_name',
                 a: async (pg) => { await help_on_name(pg, pg.edit_target()); } });
    items.push({ k:'keys_emacs', n:"Emacs key bindings",
                 a: async (pg) => { pg.set_key_bindings('emacs'); } });
    items.push({ k:'keys_system', n:`${system_name()} key bindings`,
                 a: async (pg) => { pg.set_key_bindings('system'); } });
    const d = this.keyed_dropdown(pg, menu_el, "Edit the code, and choose the key bindings",
                                  elem_from_str("<span>Edit</span>"), items,
                                  (k) => k === 'keys_' + key_bindings_in_use());
    d.get_item('keys_emacs').el.classList.add('dropdown-sep');
  }

  #setup_examples_button(pg, menu_el) {
    const examples_button =
          new DropdownButton(menu_el, // Examples menu
                             "Select and load examples",
                             elem_from_str("<span>Examples</span>"),
                             pg.pgCfg.example_list,
                             value => {
                               (async() => {
                                 await open_example(pg, value);
                               })();
                             });
    examples_button.btn_el.classList.add('menu-button');
    examples_button.btn_el.style.height = '100%';
  }

  #setup_load_button(pg, menu_el) { // Load into top level or generate ALD
    const el = btn('menu-button', "", "Load &nbsp;&#9654",
                   () => { load_code(pg).then(() => {}); // TODO: use "async () => { ... }" instead?
    }); 
    this.keyed_title(el, "Load code into top level or preview document", 'load');
    this.reg_binding('load', () => { load_code(pg).then(() => {}); }); // TODO: use .catch(err => console.log(err))
    this.update_hooks.push({ el: el, hook: (el) => {
      el.style.display = ( pg.cell_data.file_def().load_menu ? 'block' : 'none' );
    } });
    menu_el.appendChild(el);
  }

  #setup_ext_mode_button(pg, menu_el) { // Toggle extension
    const el = btn('menu-button',
                   "Current mode: code or notebook. Can be toggled.",  // "Keybinding?",
                   // pg.cell_data.file_def().button_text, 
                   `<div style="min-width: 30px"></div>`, // Will be  filled in later 
                   () => { 
      pg.toggle_file_ext_mode().then(() => {}); // TODO: use "async () => { ... }" instead?
    });
    this.update_hooks.push({ el: el, hook: (el) => {
      el.innerHTML = `<div style="min-width: 30px">`+pg.cell_data.file_def().button_text+'</div>'; 
    } });
    menu_el.appendChild(el);
  }
  
  #setup_doc_button(pg, menu_el) { // Preview documentation
    const el = btn('menu-button', "", "&#128214;",
                   () => { gen_doc_preview(pg).then(() => {})} ); // TODO: use "async () => { ... }" instead?
    this.keyed_title(el, "Generate and preview documentation", 'doc');
    this.reg_binding('doc', () => { gen_doc_preview(pg).then(() => {}); });
    menu_el.appendChild(el);
  }

  #setup_debug_button(pg, menu_el) { // Debug
    const el = btn('menu-button', "", "&#x1F41E;",
                   () => { debug(pg).then(() => {})} ); // TODO: use "async () => { ... }" instead?
    this.keyed_title(el, "Debug code", 'debug');
    this.reg_binding('debug', () => { debug(pg).then(() => {}); });
    this.update_hooks.push({ el: el, hook: (el) => {
      el.style.display = ( pg.cell_data.file_def().debug_menu ? 'block' : 'none' );
    } });
    menu_el.appendChild(el);
  }

  #setup_toggle_on_the_fly_button(pg, menu_el) { // Toggle on-the-fly mode
    const el = btn('menu-button',
                   "Toggle on-the-fly mode for preview, analysis, etc.",  // "Keybinding?",
                   '<span style="opacity: 0.5">&#x26A1;</span>', // See toggle code also
                   () => {
                     pg.toggle_on_the_fly().then(() => {}); // TODO: use "async () => { ... }" instead?
    }); 
    this.update_hooks.push({ el: el, hook: (el) => {
      el.innerHTML = (pg.pgCfg.on_the_fly ? '&#x26A1;' : '<span style="opacity: 0.5">&#x26A1;</span>');
    } });
    menu_el.appendChild(el);
  }

  #setup_hide_top_button(pg, menu_el) { // Hide the header and the menus
    const el = btn('menu-button', "Hide the header and the menus", '', () => {
      pg.toggle_top();
    });
    el.appendChild(get_icon('hide_top'));
    menu_el.appendChild(el);
  }

  #setup_toggle_presentation_button(pg, menu_el) { // Toggle presentation mode
    const el = btn('menu-button',
                   "Toggle presentation (full screen) mode for preview area",  // "Keybinding?",
                   "&#x26F6;", () => {
      pg.toggle_presentation();
    }); 
    menu_el.appendChild(el);
  }
  
  // ---------------------------------------------------------------------------

  #setup_collab_button(pg, menu_el) {
    const el = elem_cn('button', 'menu-button');
    el.title = 'Join a collaborative edition session';
    el.appendChild(elem_from_str("<span>&#x1F465;</span>"));
    const msg_el = document.createTextNode("");
    el.appendChild(msg_el);
    this.collab_btn_el = el;
    this.collab_msg_el = msg_el;
    el.onclick = () => { handle_collab(pg); };
    menu_el.appendChild(el);
  }
  display_collab_id(id) {
    this.collab_msg_el.textContent = ( id == null ? '' : ` [${id}]` );
  }
  display_collab_status(status) {
    this.collab_btn_el.style.color = (
      status == 'connecting' ? 'var(--face-warning-mess)' :
        status == 'connected' ? 'var(--face-checked-assrt)' :
        null);
  }

  #setup_share_button(pg, menu_el) {
    const el = elem_cn('button', 'menu-button');
    el.title = 'Copy a link to this code or document';
    el.appendChild(get_icon('share'));
    const msg_el = document.createTextNode("Share!");
    el.appendChild(msg_el);
    el.onclick = () => { handle_share(el, msg_el, pg); };
    menu_el.appendChild(el);
  }

  // ---------------------------------------------------------------------------

  // Update layout_sel_button based on pg.vis
  update_layout_sel_button_marks(pg) {
    if (this.layout_sel_button === undefined) return;
    this.layout_sel_button.update_marks((k) => {
      return pg.vis.get('layout').enabled_modif(k); 
    });
  }

  // Update button visibility based on file_ext_def and pgCfg
  update_buttons(pg) {
    this.update_hooks.forEach(({ el, hook }) => { hook(el); } );
  }

  // ---------------------------------------------------------------------------

  // Register the keys `kb` (see keys_of) of a command (for future use in editor components)
  reg_binding(kb, action) {
    this.key_bindings.push({ kb: kb, action: action });
  }

  // Setup all registered key bindings in the editor
  add_bindings(editor) {
    this.key_bindings.forEach( ({ kb, action }) => set_command_keys(editor, kb, action) );
  }

  // ---------------------------------------------------------------------------

  /** A dropdown menu of `items`, each shown with the keys of its `kb`
   *  (see keys_of) in the set of key bindings in use, and with a mark if
   *  `marked` is given and says so of its k */
  keyed_dropdown(pg, menu_el, title, text_el, items, marked) {
    const d = btn_dropdown_act(pg, menu_el, title, text_el, items);
    d.btn_el.classList.add('menu-button');
    d.btn_el.style.height = '100%';
    const show = () => d.relabel((item) => {
      const k = (item.kb === undefined) ? null : shown_key(item.kb);
      return (marked === undefined ? '' : `<span class='dropdown-mark'>${marked(item.k) ? '&#10004;' : '&nbsp;'}</span> `) +
        item.n + (k === null ? '' : `<span class='dropdown-key'>${k}</span>`);
    });
    show();
    this.keys_hooks.push(show);
    return d;
  }

  /** Give the button `el` the title `title`, with the keys of `kb` */
  keyed_title(el, title, kb) {
    const show = () => { el.title = title_with_key(title, kb); };
    show();
    this.keys_hooks.push(show);
  }

  /** Show the keys of the set of key bindings in use */
  relabel_keys() {
    this.keys_hooks.forEach((show) => show());
  }
}

// =========================================================================== 
// * Error parser and handler

/**
 * An error.
 * @typedef {Object} Error
 * @property {string} lines - The file where the error comes from.
 * @property {string} msg - Message containing a description of the error.
 */

/**
 * A warning.
 * @typedef {Object} Warning
 * @property {string} lines - The file where the warning comes from.
 * @property {string} msg - Message containing a description of the warning.
 */

/**
 * Message parsed
 * @typedef {Object} MsgObject
 * @property {string} file - The file where the message comes from.
 * @property {Error[]} errors - Array containing all the errors found in the file.
 * @property {Warning[]} warnings - Array containing all the warnings found in the file.
 */

/**
 * Parses the message received from the Prolog side when loading the code and returns
 * it in a sorted object.
 * @param {string} msg - Message generated when loading file.
 * @returns {MsgObject} - Object containing all the info from the message.
 */
// TODO: this parser is incomplete; it does not deal correctly with 'file'
/**
 * Lines `l0`-`l1` of `text` without those at the start that are only
 * layout or a comment. Ciao gives a clause the lines from the end of the
 * one before it, which would otherwise make a message about the first
 * clause of a cell also be about the end of the cell before it.
 */
function trim_msg_lines(text, l0, l1) {
  const lines = text.split('\n');
  for (let l = l0; l <= l1; l++) {
    if (!/^\s*(%.*)?$/.test(lines[l - 1] ?? '')) return [l, l1];
  }
  return [l0, l1]; // (all layout: nothing better to point to)
}

/** The messages of `parse_error_msg` with their lines trimmed as
 *  `trim_msg_lines` does */
function trim_msgs_lines(text, msgs) {
  const trim = (es) => es.map((e) => {
    if (e.lines === undefined) return e;
    const [l0, l1] = e.lines.split('-').map((l) => parseInt(l));
    const [t0, t1] = trim_msg_lines(text, l0, l1);
    return {...e, lines: t0 + '-' + t1};
  });
  return {errors: trim(msgs.errors), warnings: trim(msgs.warnings)};
}

/**
 * Lines `l0`-`l1` of the loaded file translated to line numbers in
 * the editor, which shows its `n` lines after the first `offset` (see
 * `editor_span`); null if they are all in code that is not shown
 * (i.e., before or after that range).
 */
function editor_lines(l0, l1, offset, n) {
  const e0 = l0 - offset, e1 = l1 - offset;
  if (e1 < 1 || e0 > n) return null;
  return [Math.max(e0, 1), Math.min(e1, n)];
}

/** The messages of `parse_error_msg` expressed with the line numbers
 *  of the editor; if they point to code not shown they are left out,
 *  or, with `keep`, left without lines and marked as `hidden` */
function shift_msg_lines(msgs, offset, n, keep = false) {
  const shift = (es) => es.flatMap((e) => {
    if (e.lines === undefined) return [e];
    const [l0, l1] = e.lines.split('-').map((l) => parseInt(l));
    const ls = editor_lines(l0, l1, offset, n);
    if (ls !== null) return [{...e, lines: ls[0] + '-' + ls[1]}];
    if (!keep) return [];
    const {lines, ...rest} = e;
    return [{...rest, hidden: true}];
  });
  return {errors: shift(msgs.errors), warnings: shift(msgs.warnings)};
}

/**
 * How the lines `l0`-`l1` of the loaded file read in the output of
 * cell `self`, given the `layout` of the cells of its file (see
 * `file_layout`): as lines of the editor of the cell they are in,
 * noting if that is not `self`, or as they are, also noting it, if
 * they are in code that is not shown.
 */
function lines_for_cell(l0, l1, layout, self) {
  const p = layout.find((q) => l1 >= q.first && l0 <= q.last);
  const ls = (p === undefined) ? null : editor_lines(l0, l1, p.offset, p.n);
  if (ls === null) return 'lns '+l0+'-'+l1+', hidden code';
  return 'lns '+(p.base + ls[0])+'-'+(p.base + ls[1]) + (p.cell === self ? '' : ', another cell');
}

/**
 * Toplevel output `str` with the `(lns N-M)` of the messages about `file`
 * replaced by `(relabel(N, M))`. Messages refer to the file of the
 * innermost `{Reading ...` (`{In ...`, etc.) group they are in.
 */
function relabel_lines_in_text(str, file, relabel) {
  let groups = []; // file of each open {...} group, null if none
  return str.split('\n').map((line) => {
    if (line.startsWith('{') && !line.includes('}')) {
      const g = line.match(/^\{(?:Reading|In|Compiling|Loading|Checking|Analyzing) (\S+)/);
      groups.push(g === null ? null : g[1]);
      return line;
    }
    if (line === '}') { groups.pop(); return line; }
    if (groups.filter((f) => f !== null).pop() !== file) return line;
    return line.replace(/\(lns (\d+)-(\d+)\)/, (m, l0, l1) =>
      '(' + relabel(parseInt(l0), parseInt(l1)) + ')');
  }).join('\n');
}

function parse_error_msg(msgs) {
  let warnings = [];
  let errors = [];

  const regexp = /{[^{}]*\b(WARNING|ERROR|FAILED|Reading|In|Compiling|Analyzing|Checking|Loading)\b([^{}]+)}/g;
  const w_regexp = /(Reading|In|Compiling|Analyzing|Checking|Loading)/g; 

  msgs.match(regexp)?.forEach(e =>  {
    let file = undefined; // TODO: not filled!
    let lines = undefined;
    let queue = undefined;
    let group = [];
    const begin_msg = (e) => { // begin new message
      group = [];
      // TODO: poor matching, fix it
      if (e.includes('WARNING')) {
        queue = warnings;
      } else if (e.includes('ERROR') || e.includes('FAILED')) {
        queue = errors;
      } else {
        return;
      }
      let errmsg = e.slice(e.indexOf(':') + 2);
      if (e.includes('lns')) {
        lines = errmsg.slice(errmsg.indexOf('(') + 5, errmsg.indexOf(')'));
        group.push(errmsg.slice(errmsg.indexOf(')') + 2));
      } else { // TODO: keep previous 'lines', is it OK?
        group.push(errmsg);
      }
    };
    const add_msg = (e) => { // add text to the message
      group.push(e);
    };
    const flush_msg = () => { // emit pending message
      if (group.length == 0 || queue == undefined) return;
      queue.push({ file: file, lines: lines, msg: group.join('\n') });
      group = [];
    };
    if (e.match(w_regexp)) { // message in a '{...}' group
      e.split('\n').forEach(line => {
        // TODO: poor matching, fix it
        if (line.includes('WARNING') || line.includes('ERROR') || e.includes('FAILED')) { // begin new message
          flush_msg();
          begin_msg(line);
        } else if (line == '}') {
          flush_msg();
        } else { // just accumulate line in group
          add_msg(line);
        }
      });
      flush_msg();
    } else { // single message in '{...}' (up to the brace, with or without a newline before it)
      begin_msg(e.slice(0, e.indexOf('}')).trimEnd());
      flush_msg();
    }
  });
    
  return { warnings: warnings, errors: errors };
}

/* =========================================================================== */
// * Comint (for interacting with a ToplevelProc)

class Comint {
  constructor(container, pg, opts) {
    this.vis = new Vis(); // visibility state

    this.prompt = '?- ';
    this.promptval = ' ? ';
    this.single_query_output = ( opts.onequery === true ? true : false ); // clean output for each query

    this.with_prompt = ( opts.noprompt === true ? false : true ); // interactive
    this.echo_el = elem_cn('span', 'comint-echo'); /* see enable_response */
    this.pg = pg; // associated pgcell
    this.needs_clean_output = true; // queue an output clean
    this.#reset_ring();

    let comint_editor_el = elem_cn('div', 'comint-editor-container');
    //
    const linebtn = (title, text, cmd) => {
      return btn('comint-button', title, text, () => {
        this.#send_line(cmd).then(()=>{});
      });
    }
    this.next_button = linebtn("Next solution", "Next", ';');
    this.stop_button = linebtn("Stop query", "Stop", '');
    this.abort_button = btn('comint-button', "Abort query", "&#10005; Abort", () => {
      const cproc = this.pg.cproc;
      cproc.abort().then(() => {});
    });
    this.abort_button.classList.add('comint-button-abort');
    this.eof_button = btn('comint-button', "Send end of file to the query", "End of file", () => {
      this.#send_eof().then(()=>{});
    });
    //
    this.creep_button = linebtn("Continue execution", "Creep", 'c');
    this.leap_button = linebtn("Continue until next spypoint", "Leap", 'l');
    this.skip_button = linebtn("Skip children calls", "Skip", 's');
    this.retry_button = linebtn("Retry this call", "Retry", 'r');
    this.fail_button = linebtn("Force failure", "Fail", 'f');
    //
    this.control_el = elem_cn('div', 'comint-control');
    this.control_el.appendChild(this.next_button);
    this.control_el.appendChild(this.stop_button);
    this.control_el.appendChild(this.creep_button);
    this.control_el.appendChild(this.leap_button);
    this.control_el.appendChild(this.skip_button);
    this.control_el.appendChild(this.retry_button);
    this.control_el.appendChild(this.fail_button);
    this.control_el.appendChild(this.eof_button);
    this.control_el.appendChild(this.echo_el);
    this.control_el.appendChild(this.abort_button);
    this.control_el.style.display = "none"; // (hidden by default)
    //
    container.replaceChildren();
    container.appendChild(comint_editor_el);
    container.appendChild(this.control_el);

    this.editor = create_pg_editor(comint_editor_el, '{...}', 'toplevel', opts);
    if (!this.with_prompt) this.editor.set_read_only(true);
    this.set_keymap();
  }

  /* ---------------------------------------------------------------------- */

  /* Check if the editor component is focused */
  has_focus() {
    return this.editor.has_focus();
  }

  /* ---------------------------------------------------------------------- */

  /* Update layout of editors */
  update_dimensions() {
    this.editor.update_dimensions();
  }

  /* Make the output take the space it needs, and no more. Done after
     it is written, since while it is written the space is only
     allowed to grow (see the noshrink option of enable_response), so
     that the page does not move */
  fit_output() {
    const text = this.editor.get_value();
    if (!this.with_prompt && text.endsWith('\n')) { // (no empty line at the end)
      this.editor.set_value(text.slice(0, -1));
    }
    this.editor.fit_height();
  }

  /* Update (internal) layout (incrementally) */
  update_inner_layout() {
    // Display/hide buttons based on query state and line requests
    //  - "Abort query" if QueryState.RUNNING (not at a debugger prompt)
    //  - "Next" and "Stop" if QueryState.VALIDATING
    //  - Debug buttons if a debugger command is requested
    //  - "End of file" if an input line is requested
    const cproc = this.pg.cproc;
    const dbg = (this.line_request !== undefined && this.line_kind === 'dbgtrace');
    // TODO: when debugging is activated, replace abort by 'stop' (as C-c)
    this.vis.set('abort_button', (cproc !== undefined && cproc.state === QueryState.RUNNING && !dbg));
    this.vis.set('eof_button', (this.line_request !== undefined && !dbg));
    this.vis.inc_update('eof_button', (st) => {
      this.eof_button.style.display = st ? "inline-block" : "none";
    });
    this.vis.set('nextstop_btns', (cproc !== undefined && cproc.state === QueryState.VALIDATING));
    this.vis.set('debug_btns', dbg);
    this.vis.inc_update('abort_button', (st) => {
      this.abort_button.style.display = st ? "inline-block" : "none";
    });
    this.vis.inc_update('nextstop_btns', (st) => {
      this.next_button.style.display = st ? "inline-block" : "none";
      this.stop_button.style.display = st ? "inline-block" : "none";
    });
    this.vis.inc_update('debug_btns', (st) => {
      this.creep_button.style.display = st ? "inline-block" : "none";
      this.leap_button.style.display = st ? "inline-block" : "none";
      this.skip_button.style.display = st ? "inline-block" : "none";
      this.retry_button.style.display = st ? "inline-block" : "none";
      this.fail_button.style.display = st ? "inline-block" : "none";
    });
    // Show control button menu if needed
    this.vis.set('control', (this.vis.get('abort_button') || this.vis.get('nextstop_btns') || this.vis.get('debug_btns') || this.vis.get('eof_button')));
    this.vis.inc_update('control', (st) => {
      this.#show_control(st);
    });
  }

  #show_control(st) {
    if (st) { // show control
      if (this.control_show_timer !== undefined) return;
      // show control after a brief delay
      this.control_show_timer = setTimeout(() => {
        this.control_el.style.display = "inline-block";
        setTimeout(() => { // then reveal toplevel end line after a delay // TODO: better way?
          this.reveal_end();
        }, 0);
        this.update_dimensions();
      }, 100);
    } else { // hide control
      if (this.control_show_timer !== undefined) {
        clearTimeout(this.control_show_timer); // cancel timeout
        this.control_show_timer = undefined;
      }
      if (this.control_el.style.display !== "none") {
        this.control_el.style.display = "none";
        // setTimeout(() => { // then reveal toplevel end line after a delay // TODO: better way?
        //   this.reveal_end();
        // }, 0);
        this.update_dimensions();
      }
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Current input query */

  /* Get the current query text (removing the prompt mark) */
  #current_input() {
    let line = this.editor.get_line_num();
    let content = this.editor.get_line_content(line);

    if (content.slice(0, this.prompt.length) === this.prompt) { // normal single line query
      return content.slice(this.prompt.length);
    } else {
      if (content.slice(-1) === '.') { // several line query
        // obtain code from prompt to '.'
        line--;
        while (line !== 0 && content.slice(0, this.prompt.length) !== this.prompt) {
          content = this.editor.get_line_content(line) + '\n' + content;
          line--;
        }
        return content.slice(3);
      } else {
        return content;
      }
    }
  }

  /* Get the current solution validation text */
  #current_inputVal() {
    let line = this.editor.get_line_num();
    if (line !== this.editor.get_line_count()) {
      return ''; // Like 'Enter' if not the last line
    } else { // Whatever comes after the last ' ? ' in the line (promptval)
      let text = this.editor.get_line_content(line);
      if (this.line_request !== undefined) return text.slice(this.input_col); // (input of the query)
      let i = text.lastIndexOf(this.promptval);
      if (i === -1) {
        return ''; // TODO: promptval not found, just ''?
      } else {
        return text.slice(i + this.promptval.length);
      }
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Output (basic) */

  /* Clear comint output */
  clear_output() {
    this.editor.set_value("");
    this.needs_clean_output = false;
  }
  /* Show a note in braces in place of the output (as the '{...}' it
     starts with), which the first prompt clears */
  set_note(text) {
    this.editor.set_value('{'+text+'}');
    this.needs_clean_output = true;
  }
  /* Ciao is loading `what` ('Ciao' as it starts, or a bundle), or is done
     (null): said at the bottom of the page, and in place of the output if
     there is none yet (see ToplevelProc.#loading) */
  loading(what) {
    page_status.loading(this, what);
    if (what !== null && this.needs_clean_output) this.set_note(`Loading ${what} ...`);
  }
  /* Ciao could not load `what` (see loading), with the error `err`: said
     at the bottom of the page, and in the output (see
     ToplevelProc.#load_failed) */
  load_failed(what, err) {
    const msg = `Could not load ${what}: ${err.message ?? err}`;
    page_status.error(msg);
    if (this.needs_clean_output) {
      this.set_note(msg);
    } else { // (on a line of its own, and an empty line after it, as Ciao's messages)
      if (!this.editor.get_value().endsWith('\n')) this.display('\n');
      this.display(`{${msg}}\n\n`);
      this.reveal_end();
    }
  }
  /* Write at the end of the current editor position */
  display(text) {
    this.move_to_end();
    this.editor.insert_text(text);
  }
  /* Moves cursor to the end */
  move_to_end() {
    const nLines = this.editor.get_line_count();
    this.editor.set_position(this.editor.get_line_length(nLines) + 1, nLines);
  }
  /* Moves cursor to the end of first line */
  move_to_first_line_end() {
    this.editor.set_position(this.editor.get_line_length(1) + 1, 1);
  }
  /* Reveal the beginning of the editor */
  reveal_first() {
    this.editor.reveal_line(1);
  }
  /* Reveal the end of the editor (scrolling down) */
  reveal_end() {
    this.editor.reveal_line(this.editor.get_line_count());
  }

  /* Clear all text before the current line */
  clear_text_above() {
    let text = this.#current_input();
    this.clear_output();
    this.#add_prompt();
    this.display(text);
  }

  /* ---------------------------------------------------------------------- */
  /* Output (derived) */

  print_out(str) {
    this.display(this.pg.editor_lines_in_output(str));
  }
  print_sol(str) {
    this.display('\n'+str);
  }
  print_msg(str) {
    this.display(str);
  }

  /* ---------------------------------------------------------------------- */
  /* Output (for interactive) */

  #add_prompt() {
    this.display(this.prompt);
  }
  print_prompt() {
    /* Clean output if needed, write the prompt, move to end */
    if (this.needs_clean_output) {
      this.clear_output();
    }
    this.pg.mark_srcdbg_info(null); /* TODO: better place? */
    if (!this.with_prompt) return; /* (skip in non-interactive) */
    this.#add_prompt();
  }
  print_promptval() {
    if (!this.with_prompt) return; /* (skip in non-interactive) */
    this.display(this.promptval);
  }
  display_status(str) { // toplevel:display_status/1
    if (!this.with_prompt) return; /* (skip in non-interactive) */
    if (str === 'silent') return; /* skip this status */
    this.display('\n');
    this.display(str);
    if (!this.single_query_output) this.display('\n');
  }
  display_status_new_prompt(str) { /* show status and a new prompt */
    this.display_status(str);
    if (this.single_query_output) {
      this.move_to_first_line_end();
      this.reveal_first();
    } else {
      this.print_prompt();
      // this.reveal_end(); // TODO: needed?
    }
  }
  set_log(text) {
    const e = this.echo_el;
    if (e !== null) {
      e.className = 'comint-echo';
      e.classList.add(text === '' ? 'comint-echo-hidden' : 'comint-echo-running');
      e.innerHTML = text === '' ? '' : text+' ...';
    }
  }

  /* The query was aborted, and it does not return (see ToplevelProc.abort_query) */
  query_aborted(with_msg) {
    if (this.line_request !== undefined) { // (the query will not get it)
      this.line_request = undefined;
      this.update_inner_layout();
    }
    this.set_log('');
    this.pg.query_aborted(with_msg);
  }

  /* ---------------------------------------------------------------------- */
  /* Command ring (input) */

  /* Reset/initialize input ring. */
  #reset_ring() {
    this.ring = [''];
    this.ringCurr = 0;
  }

  /* Add text to the ring array containing previous queries done by the user. */
  #ring_push(text) {
    this.ring.push('');
    this.ringCurr = this.ring.length - 1;
    this.ring[this.ringCurr - 1] = text;
    //
    this.outputMarker = text; // TODO: always called after #ring_push, is it OK here?
  }

  /* Move through previous queries. It writes the previous query, if any. */
  #ring_up() {
    if (this.ringCurr === 0) { // No more ring
      return;
    }
    let curr = this.#current_input();
    if (this.ringCurr === this.ring.length - 1) { // Save current edit
      this.ring[this.ringCurr] = curr;
    }
    this.ringCurr--;
    if (curr === '' || curr === this.outputMarker) {
      this.outputMarker = this.ring[this.ringCurr];
      this.#delete_curr_query(); // delete query at the current line
      this.display(this.ring[this.ringCurr]);
    } else {
      return;
    }
  }

  /* Move through previous queries. It goes down to next query, if any. */
  #ring_down() {
    if (this.ringCurr >= this.ring.length - 1) { // No more elements
      return;
    }
    this.ringCurr++;

    if (this.#current_input() === this.outputMarker) {
      this.outputMarker = this.ring[this.ringCurr];
      this.#delete_curr_query(); // delete query at the current line
      this.display(this.ring[this.ringCurr]);
    }

    if (this.ringCurr === this.ring.length - 1) {
      // Clear current edit (only for saving memory)
      this.ring[this.ringCurr] = "";
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Other movement */

  /* Avoid moving the cursor to the prompt. */
  #treat_line_start() {
    let lineNumber = this.editor.get_line_num();
    let col = (this.editor.get_line_content(lineNumber).slice(0, this.prompt.length) === this.prompt) ? this.prompt.length+1 : 0;
    this.editor.set_position(col, lineNumber);
  }

  /* Avoid moving the cursor to the prompt. */
  #treat_left_arrow() {
    let pos = this.editor.get_position();
    if (pos.col == this.prompt.length+1 &&
        this.editor.get_line_content(pos.row).slice(0, this.prompt.length) === this.prompt) {
      return;
    } else {
      this.editor.set_position(pos.col - 1, pos.row);
    }
  }

  /* ---------------------------------------------------------------------- */

  /* Enter is pressed (get input and treat it) */
  async treat_enter() {
    await this.pg.proc_ready();
    const cproc = this.pg.cproc;
    if (this.line_request !== undefined) { // a line for the running query
      const text = this.#current_inputVal();
      this.display('\n');
      this.reveal_end();
      this.#give_line(text);
      return;
    }
    if (cproc.comint !== this) {
      // Deal with previously running queries (not in this comint)
      await this.#ensure_no_pending_query();
    }
    if (!cproc.check_not_running()) return;
    const new_query = !cproc.is_waiting_for_line();
    let text;
    if (cproc.is_waiting_for_line()) {
      text = this.#current_inputVal();
      this.display('\n');
      this.reveal_end();
    } else {
      text = this.#current_input();
      // if (text === '') return; // TODO: make it optional? disallow empty prompt lines
      if (text !== '') this.#ring_push(text); // Add to ring if not empty
      if (this.single_query_output) { // only one query at a time in output
        this.clear_output();
        this.#add_prompt();
        if (text === '') {
          // do nothing
        } else {
          // clean output
          this.display(text);
          this.display('\n');
          this.reveal_end();
        }
      } else {
        // Duplicate text if input is not from last line
        if (this.editor.get_line_num() !== this.editor.get_line_count()) {
          this.display(text);
        }
        this.display('\n');
        this.reveal_end();
      }
    }
    this.pg.set_busy(true);
    if (new_query && this.pg.is_R && this.pg.cell_data.is_query()) await this.pg.pgset?.scope_query(this.pg);
    await this.#treat_enter_(text);
    this.pg.set_busy(false);
    this.pg.aborted = false; // (see PGSet.autoload)
  }

  async #treat_enter_(text) {
    const cproc = this.pg.cproc;
    if (cproc.is_waiting_for_line()) {
      if (!cproc.check_not_locked(this)) return; // TODO: not possible?
      await cproc.send_line(this, text);
    } else {
      // Perform query
      if (text === '') {
        if (!this.single_query_output) { // show prompt again
          this.print_prompt();
          this.reveal_end(); // scroll down
        }
      } else {
        if (text.slice(-1) !== '.') { // query is malformed
          this.display(`\
{SYNTAX ERROR: Malformed query. It must end with a period.}
{NOTE: Press Shift+Enter to continue a query in the next line.}
`);
          this.display_status_new_prompt('silent');
        } else {
          let q = text.slice(0, -1);
          await cproc.run_query(this, q, this.#with_time_limit({}));
        }
      }
    }
  }

  // Cancel any query pending for validation of debugging
  async #ensure_no_pending_query() {
    const cproc = this.pg.cproc;
    if (cproc.state === QueryState.VALIDATING) { // If validating, just accept and continue
      // TODO: do this in the ciao-emacs mode? or remove this feature?
      await cproc.comint.#send_line('');
    }
    if (cproc.waits_line && cproc.comint.line_kind === 'dbgtrace') {
      // await cproc.comint.#send_line('a'); // abort // TODO: fix 'abort' (it should not end the engine)
      // workaround: leap and try ending the query gracefully
      await cproc.comint.#send_line('l');
      await this.#ensure_no_pending_query();
    } else if (cproc.waits_line) { // No more input for it
      await cproc.comint.#send_eof();
      await this.#ensure_no_pending_query();
    }
  }

  /* ---------------------------------------------------------------------- */

  /* Emacs key bindings and custom for comint */
  set_keymap() {
    if (this.with_prompt) {
      if (this.pg.is_R && this.pg.cell_data.is_query()) {
        // (in a document the arrows go on to the cell above or below, as
        // from a code cell, see PGSet.move_to_cell)
        this.editor.on_edge_keys(() => this.pg.pgset?.move_to_cell(this.pg, -1) ?? false,
                                 () => this.pg.pgset?.move_to_cell(this.pg, 1) ?? false);
      } else { // (with the Emacs keys the arrows move the cursor, as C-p and C-n)
        [
          ["UP", () => { this.#ring_up(); }, 'system'], // Ring up (up arrow)
          ["DOWN", () => { this.#ring_down(); }, 'system'], // Ring down (down arrow)
        ].forEach(([key, handler, set]) => this.editor.set_key(key, handler, undefined, set));
      }
      // (ESC as Meta, as in Emacs)
      const no_widget = '!suggestWidgetVisible && !findWidgetVisible && !parameterHintsVisible';
      this.editor.set_key("ESC p", () => { this.#ring_up(); }, no_widget, 'emacs');
      this.editor.set_key("ESC n", () => { this.#ring_down(); }, no_widget, 'emacs');
      // (M-n is a dead key on a Mac, the start of a tilde)
      this.editor.on_dead_key('KeyP', () => { this.#ring_up(); });
      this.editor.on_dead_key('KeyN', () => { this.#ring_down(); });
      [
        ["M-p", () => { this.#ring_up(); }], // Ring up (M-p, as in Emacs)
        ["M-n", () => { this.#ring_down(); }], // Ring down (M-n, as in Emacs)
        ["C-l", () => { this.clear_text_above(); }, 'emacs'], // Clean screen (C-l)
        ["C-a", () => { this.#treat_line_start(); }, 'emacs'], // Move cursor to the beginning of line, avoid the prompt
        ["C-c C-i", () => { this.editor.edit_command('complete'); }, 'emacs'], // Complete a name (as in Emacs)
        ["LEFT", () => { this.#treat_left_arrow(); }], // Move left, avoid the prompt
        ["RET", () => { this.treat_enter().then(() => {}); }] // Treat the enter binding to run the written query (Enter)
      ].forEach(([key, handler, set]) => this.editor.set_key(key, handler, undefined, set));
      // Other playground commands
      this.pg.add_bindings_to_editor(this.editor);
    }

    // Abort running query (C-c C-c, or Esc with the keys of the system)
    set_command_keys(this.editor, 'abort', () => {
      const cproc = this.pg.cproc;
      if (cproc.state === QueryState.RUNNING) {
        this.display(shown_key('abort') + '\n');
        cproc.abort().then(() => {});
      }
    }, '!suggestWidgetVisible && !findWidgetVisible');
  }

  /* ---------------------------------------------------------------------- */

  /* Go to the end of the current line */
  // TODO: unused?
  #go_to_line_end() {
    let line = this.editor.get_line_num();
    let length = this.editor.get_line_length(line); // length of the line
    this.editor.set_position(length + 1, line);
  }

  /**
   * Get line with the closest prompt.
   * @returns {number} Number of the closest line with the prompt.
   */
  #get_line_with_prompt() {
    const currentLine = this.editor.get_line_num();
    if (this.editor.get_line_content(currentLine).slice(0, this.prompt.length) === this.prompt) {
      return currentLine;
    } else {
      let lineWithPrompt = currentLine - 1;
      while (lineWithPrompt !== 0 && 
             this.editor.get_line_content(lineWithPrompt).slice(0, this.prompt.length) !== this.prompt) {
        lineWithPrompt--;
      }
      return lineWithPrompt;
    }
  }

  /* ---------------------------------------------------------------------- */

  /* Delete text at the current prompt */
  #delete_curr_query() {
    if (this.single_query_output) { // only one query at a time in output
      this.clear_output();
      this.#add_prompt();
    } else {
      // Discard the current query content (if any)
      this.move_to_end();
      let line = this.editor.get_line_num();
      this.editor.remove_range(4, this.#get_line_with_prompt(), 1, line+1); // TODO: 4 is length of prompt?
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Queries and validation */

  /* A line of `kind` ('input' or 'dbgtrace') typed for the running
     query after its output (null is end of file), see
     ToplevelProc.get_line() */
  get_line(kind) {
    return new Promise((resolve) => {
      this.line_request = resolve;
      this.line_kind = kind;
      this.#begin_input();
      this.update_inner_layout(); // (End of file or debugger buttons)
    });
  }

  /* The line will be typed after the current output */
  #begin_input() {
    this.input_col = this.editor.get_line_length(this.editor.get_line_count());
    this.move_to_end();
    this.reveal_end();
    this.editor.set_focus(); // (the query may have been started from a button)
  }

  /* Give `text` (null is end of file) to the query waiting for a line */
  #give_line(text) {
    const resolve = this.line_request;
    this.line_request = undefined;
    this.update_inner_layout();
    resolve(text);
  }

  /* Tell the query waiting for a line that there are no more, and wait
     until it stops again */
  async #send_eof() {
    if (this.line_request === undefined) return;
    this.display('\n');
    this.reveal_end();
    this.editor.set_focus(); // (the End of file button had it, and is hidden now)
    const stop = this.pg.cproc.next_stop();
    this.#give_line(null);
    await stop;
  }

  /* Send validation or dbgcmd text (and wait until the query stops
     again) */
  async #send_line(text) {
    const cproc = this.pg.cproc;
    if (this.line_request !== undefined) { // (a debugger command)
      this.display(text);
      this.display('\n');
      this.reveal_end();
      const stop = cproc.next_stop();
      this.#give_line(text);
      await stop;
      return;
    }
    if (!cproc.is_waiting_for_line()) {
      console.log('bug: not validating/debugging');
      return;
    }
    if (!cproc.check_not_locked(this)) return; // TODO: not possible?
    this.display(text);
    this.display('\n');
    this.reveal_end();
    await cproc.send_line(this, text);
  }

  /* Send a query (optionally) printing it */
  /*  - opts.msg (optional): log message */
  async do_query(q, opts) {
    const cproc = this.pg.cproc;
    if (cproc.waits_line) await this.#ensure_no_pending_query();
    if (cproc.state === QueryState.RUNNING) {
      console.log('bug: already running'); // TODO: treat_enter too fast?
      return; // TODO: query is lost!
    }
    await this.#ensure_no_pending_query();
    //
    if (this.with_prompt && !cproc.muted) this.#add_query(q);
    await cproc.run_query(this, q, this.#with_time_limit(opts));
  }

  /* The query options `opts`, with the time limit of the cell (its
     timeout= attribute) if it has one */
  #with_time_limit(opts) {
    const t = attr_time_limit(this.pg.cell_data?.attrs ?? {});
    return t === null ? opts : {...opts, timeout: t};
  }

  /**
   * Add query to output (like if the user wrote it)
   */
  #add_query(q) {
    let text = q + ".";
    this.#ring_push(text); // Add to ring // TODO: make optional
    this.#delete_curr_query();
    this.display(text);
    this.display('\n');
    this.reveal_end();
  }
}

/** Console based Comint (reduced functionality) */
class ConsoleComint {
  constructor(pg) {
    this.pg = pg; // associated pgcell
    this.with_prompt = false;
  }
  set_log(str) {
    if (str == '') return;
    console.log('[LOG: '+str+']');
  }
  //
  has_focus() { return false; }
  //
  update_dimensions() {}
  update_inner_layout() {}
  //
  display_status_new_prompt(str) {}   
  print_promptval() {}
  //
  print_out(str) {
    console.log(str);
  }
  print_sol(str) {
    console.log('\n'+str);
  }
  print_msg(str) {
    console.log(str);
  }
  // async #send_line(text) // (not yet)
}

// ===========================================================================
// * Code persistence (in web local storage)

/**
 * Obtain the value of the item with the key `code`, containing the
 * most recent code stored in the local storage.
 * @return {string} - Latest code stored in the local storage or null if it is
 * empty or there was an error.
 */
function pers_get_code(pgCfg) {
  const k = pgCfg.storage_key;
  if (k === null) return null;
  try {
    let str = window.localStorage.getItem(k+".str");
    let ext = window.localStorage.getItem(k+".ext");
    let name = window.localStorage.getItem(k+".filename");
    if (str === null) return null;
    return new FullCellData({focus:str, ext:ext, origin:'storage',
                             attrs:(name === null ? {} : {filename:name})});
  } catch (e) {
    // Swallow up any security exceptions...
    return null;
  }
}

/** The header and the menus were left hidden (see toggle_top) */
/** The set of key bindings chosen (see use_key_bindings), for all the
 *  pages of the site, so not under the storage_key of the playground */
function pers_get_key_bindings() {
  try {
    const v = window.localStorage.getItem("ciao_playground.key_bindings");
    if (v === 'emacs' || v === 'system') return v;
  } catch (e) {
    // (as not chosen)
  }
  return key_bindings_in_use(); // (that of the platform)
}

/** The time limits of queries that can be chosen (in seconds, 0 for none),
 *  and how the menu names them */
const query_time_limits = [[10, "10 s"], [60, "1 min"], [200, "200 s (default)"],
                           [600, "10 min"], [0, "None"]];

/** The time limit of queries chosen (see query_time_limits), for all the
 *  pages of the site, as the key bindings; null if none was */
function pers_get_query_timeout() {
  try {
    const v = Number(window.localStorage.getItem("ciao_playground.query_timeout") ?? NaN);
    if (query_time_limits.some(([t]) => t === v)) return v;
  } catch (e) {
    // (as not chosen)
  }
  return null;
}

/** Choose `t` as the time limit of queries (see toplevelCfg in
 *  ciao-prolog.js, which a cell's timeout= overrides) */
function pers_set_query_timeout(t) {
  globalThis.toplevelCfg.query_timeout = t;
  try {
    window.localStorage.setItem("ciao_playground.query_timeout", String(t));
  } catch (e) {
    // Swallow up any security exceptions...
  }
}

function pers_set_key_bindings(name) {
  try {
    window.localStorage.setItem("ciao_playground.key_bindings", name);
  } catch (e) {
    // Swallow up any security exceptions...
  }
}

function pers_get_top_hidden(pgCfg) {
  const k = pgCfg.storage_key;
  if (k === null) return false;
  try {
    return window.localStorage.getItem(k+".top_hidden") === "yes";
  } catch (e) {
    return false;
  }
}

function pers_set_top_hidden(pgCfg, hidden) {
  const k = pgCfg.storage_key;
  if (k === null) return;
  try {
    window.localStorage.setItem(k+".top_hidden", hidden ? "yes" : "no");
  } catch (e) {
    // Swallow up any security exceptions...
  }
}

/**
 * Store the `value` passed as a parameter in the key `code` in the
 * local storage.
 * @param {string} value - Code to store in the local storage
 * @returns {boolean} - True if it was stored correctly or false if there was an 
 * error.
 */
function pers_set_code(pgCfg, code) {
  const k = pgCfg.storage_key;
  if (k === null) return true;
  try {
    window.localStorage.setItem(k+".str", code.str);
    window.localStorage.setItem(k+".ext", code.ext);
    if (code.filename === undefined) window.localStorage.removeItem(k+".filename");
    else window.localStorage.setItem(k+".filename", code.filename);
    return true;
  } catch (e) {
    // Swallow up any security exceptions...
    return false;
  }
}

/**
 * Delete the item `code` in the local storage.
 * @returns {boolean} - True if it was stored correctly or false if there was an
 * error.
 */
function pers_remove_code(pgCfg) {
  const k = pgCfg.storage_key;
  if (k === null) return true;
  try {
    window.localStorage.removeItem(k+".str");
    window.localStorage.removeItem(k+".ext");
    return true;
  } catch (e) {
    // Swallow up any security exceptions...
    return false;
  }
}

// ---------------------------------------------------------------------------
// * Set of playground cells
//
// All cells share the same toplevel process

/**
 * Before a query at position `qpos` of a page can run, it should see
 * (the toplevel must load) that it sees, for each file, the nearest
 * version above the query that was loaded (see
 * PGSet.scope_query). `loaded` has, for each version loaded since the
 * process started, its position, its file, the number of its last
 * import (they grow), and whether it is the version of its file now
 * in the process. The later import of a name wins, so the versions
 * are right as they are if they are in the process and were imported
 * in the order of the page, after any other version in it. Otherwise
 * they are given, in the order of the page, to be imported again,
 * with `reload` if they must be written and loaded again; null if
 * nothing is to be done.
 */
function query_scope_plan(loaded, qpos) {
  const nearest = new Map(); // file -> its version nearest above
  for (const v of loaded) {
    if (v.pos > qpos) continue;
    const w = nearest.get(v.file);
    if (w === undefined || w.pos < v.pos) nearest.set(v.file, v);
  }
  const needed = [...nearest.values()].sort((a, b) => a.pos - b.pos);
  const first = Math.min(...needed.map((v) => v.n));
  const ok = needed.every((v, i) => v.current && (i === 0 || needed[i - 1].n < v.n)) &&
             loaded.every((v) => !v.current || needed.includes(v) || v.n < first);
  return ok ? null : needed.map((v) => ({ ...v, reload: !v.current }));
}

// The element is in the page and not hidden, with display or visibility
// (lpdoc hides the steps of a slide not revealed yet with the latter)
function is_seen(el) {
  if (el.checkVisibility !== undefined) return el.checkVisibility({visibilityProperty: true});
  return el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden';
}

// The element is seen, and some of it is in the window
function in_view(el) {
  const r = el.getBoundingClientRect();
  return is_seen(el) && r.bottom > 0 && r.top < window.innerHeight;
}

class PGSet {
  constructor() {
    this.cells = [];
    this.cproc = new ToplevelProc(urlPREFIX+'/ciao/', urlVERS, undefined); // (shared)
    this.#forget_versions();
    this.minis_used = []; // the mini playgrounds used, last used first (see use_mini)
    this.max_minis = 3; // mini playgrounds whose processes may run at once
  }

  /** The mini playground `pg` is used: start its process if it is not
   *  running, and wait until it is ready. At most max_minis run at once:
   *  to start one more, the idle one used least recently is stopped (see
   *  is_idle_mini; if none is idle, none is stopped). A start that fails
   *  is tried again when used again */
  async use_mini(pg) {
    this.minis_used = [pg, ...this.minis_used.filter((x) => x !== pg)];
    if (pg.proc_start === null) {
      const running = this.minis_used.filter((x) => x.proc_start !== null);
      if (running.length >= this.max_minis) running.findLast((x) => x.is_idle_mini())?.stop_mini();
      const start = pg.cproc.ensure_started(pg.toplevel);
      pg.proc_start = start;
      start.catch(() => { if (pg.proc_start === start) pg.proc_start = null; });
    }
    await pg.proc_start;
  }

  /** Stop the processes of its cells: that of the page and those of
   *  its mini playgrounds */
  shutdown() {
    this.cproc.shutdown();
    for (const x of this.cells) {
      if (x.cproc !== this.cproc) x.cproc.shutdown();
    }
  }

  // The versions of the files of the cells that are in the process (see
  // scope_query). A version is named by its first cell (see file_cells).
  #forget_versions() {
    this.in_process = new Map(); // file -> the version written to it
    this.version_code = new Map(); // version -> its code, as last written
    this.imported = new Map(); // loaded version -> the number of its last import
    this.import_count = 0;
  }

  /** The code of `cell` was written to `file`. A different code is a new
      version, which Ciao would not compile if its file was compiled in the
      same second (timestamps are in seconds), so its compiled files are
      removed */
  async written(cell, file, code) {
    const prev = this.in_process.get(file);
    if (prev !== undefined && this.version_code.get(prev) !== code) {
      const base = file.replace(/\.pl$/, '');
      await this.cproc.muted_query_dumpout(['.po', '.itf'].map((e) => `catch(delete_file(${quote_atom(base + e)}),_,true)`).join(', '));
    }
    const v = cell.file_cells()[0];
    this.in_process.set(file, v);
    this.version_code.set(v, code);
  }

  /** The version of `cell` was just loaded into the toplevel */
  imported_now(cell) {
    const v = cell.file_cells()[0];
    if (this.in_process.get(v.curr_file_path()) !== v) return; // (not written, e.g., not Prolog code)
    this.imported.set(v, ++this.import_count);
  }

  /** Make the toplevel see, for query cell `q`, the code above it: for each
      file, the nearest version above it that was loaded (as the page is
      read), imported again, or first written and loaded again if another
      version of the file is in the process. Nothing is done if the toplevel
      already sees them (e.g., when the cells were loaded in the order of
      the page). */
  async scope_query(q) {
    const pos = new Map(this.cells.map((c, i) => [c, i]));
    const loaded = [...this.imported].map(([v, n]) => ({ cell: v, pos: pos.get(v), file: v.curr_file_path(), n: n,
                                                         current: this.in_process.get(v.curr_file_path()) === v }));
    const plan = query_scope_plan(loaded, pos.get(q));
    if (plan === null) return;
    for (const x of plan) {
      if (x.reload) {
        const code = this.version_code.get(x.cell);
        await this.cproc.w.writeFile(x.file, code);
        await this.written(x.cell, x.file, code);
      }
    }
    await this.cproc.muted_query_dumpout(plan.map((x) => `use_module(${quote_atom(x.file)})`).join(', '));
    for (const x of plan) this.imported.set(x.cell, ++this.import_count);
  }

  attach_main_doc(main_doc) {
    main_doc.pgset = this; // (associated PGSet)
    this.main_doc = main_doc; // TODO: pass doc to jscode instead?
    main_doc.update_dimensions_hook = () => { this.update_dimensions(); };
    main_doc.has_focus_hook = () => { return this.has_focus(); };
  }  

  setup(base_el, cell_data) { // standalone playground
    this.base_el = base_el;
    let i = 0;
    this.main_doc.dyncells = [];
    //
    this.cells[i] = new PGCell(this.cproc);
    this.main_doc.dyncells[i] = cell_data;
    this.cells[i].setup(base_el, cell_data, this);
  }

  setup_runnable(base_el) { // playground cells for an LPdoc document
    this.main_doc.dyncells = [];
    let i = 0;
    for (let node of [...base_el.getElementsByClassName("lpdoc-codeblock-dynamic")]) {
      let txt = node.innerText;
      // TODO: we need to amend wrong double quotes generated from LPdoc code code blocks (fix in lpdoc!)
      txt = txt.replace(/\u201D/g, "''"); // &rdquo;
      //
      const cell_data = scan_dyncell(node.dataset.lang, node.dataset.attr, txt);
      cell_data.modname = "code_"+i;
      const el = document.createElement('div');
      node.replaceWith(el);
      node.replaced_by = el; // (for what refers to the block, see follow_change)
      this.main_doc.dyncells[i] = cell_data;
      const own = cell_data.has_own_process();
      const pg = new PGCell(own ? new ToplevelProc(urlPREFIX+'/ciao/', urlVERS, undefined) : this.cproc);
      this.cells[i] = pg;
      pg.setup(el, cell_data, this);
      if (own) { // (started when first used: clicked, or given the focus)
        pg.lazy_proc = true;
        for (const ev of ['pointerdown', 'focusin']) {
          el.addEventListener(ev, () => { this.use_mini(pg).catch(() => {}); }, true); // (a failed start says so)
        }
      }
      i += 1;
    }
  }

  // Show in all cells what they can show before the process starts (which
  // may take a while to boot), so that the page does not change as they do
  async show() {
    for (const x of this.cells) {
      await x.show();
    }
    this.number_lines();
    // (their editors were made before they were in the page, so with no
    // width, which gave them room for a horizontal scrollbar)
    this.update_dimensions();
  }

  // Number the lines of the editors of the parts of each file (see
  // file_cells) one after the other, rather than each from 1, as the
  // messages about them (see lines_for_cell)
  number_lines() {
    for (const x of this.cells) {
      if (x.editor === null || !x.cell_data.has_code()) continue;
      const p = x.file_layout().find((q) => q.cell === x);
      x.editor.set_first_line(p.base + 1);
    }
  }

  // Start all cells. A mini playground starts now (after the others) only
  // if it is in view (as that of the front page of the website), and
  // otherwise when first used (see use_mini), which it says
  // TODO: dependencies? parallel?
  async start() {
    const seen = this.cells.filter((x) => x.lazy_proc && in_view(x.toplevel_el)).slice(0, this.max_minis);
    for (const x of this.cells) {
      if (x.lazy_proc && !seen.includes(x)) x.say_lazy();
    }
    try {
      for (const x of this.cells) {
        await x.start();
      }
    } catch (e) { // (Ciao could not start: those in view try when used, as the others)
      for (const x of seen) x.say_lazy();
      throw e;
    }
    for (const x of seen) {
      try {
        await this.use_mini(x);
      } catch (e) { // (it says so, and tries again when used)
        x.say_lazy();
      }
    }
  }

  // Do in the cells marked `autoload`, and in those that show nothing
  // (see shows_nothing), what their button does, and run the queries
  // marked `autorun`, in the order of the page, so that
  // each one can use what is defined by the cells before it. The parts
  // of a file (see file_cells) are loaded together, so each version of
  // a file is loaded once. The output of a load is only shown on
  // errors, so that the page does not move as they load. A query left
  // waiting for more solutions does not hold up the cells after it:
  // when one of them needs the process, the solution is accepted (see
  // treat_enter). This is done again after a query is aborted (see
  // query_aborted), but without the cells whose run was aborted, until
  // they are edited or run to the end, so that they cannot abort it in
  // a loop.
  async autoload() {
    const loaded = new Set(); // (the first piece of each file loaded)
    for (const x of this.cells) {
      const d = x.cell_data;
      if (x.file_cells().some((c) => c.aborted)) continue; // (also its other pieces)
      if (d.has_attr_word('autoload') || d.shows_nothing()) {
        const action = d.autoload_action();
        if (action === null) {
          console.warn(d.is_query() ? `'autoload' ignored in ${d.modname}: a query is run with autorun`
                                    : `'autoload' ignored in ${d.modname}: it is only for code (not exercises)`);
        } else if (!loaded.has(x.file_cells()[0])) {
          loaded.add(x.file_cells()[0]);
          await x.with_response(action, {quiet: true});
        }
      }
      if (d.has_attr_word('autorun')) {
        if (d.is_query()) {
          await x.toplevel.treat_enter(); // (as its button)
        } else {
          console.warn(`'autorun' ignored in ${d.modname}: it is only for queries (code is loaded with autoload)`);
        }
      }
    }
  }

  // Any of the cells has focus
  has_focus() {
    for (const x of this.cells) {
      if (x.has_focus()) return true;
    }
    return false;
  }

  // Move the cursor from `cell` to the nearest cell before it (dir = -1)
  // or after it (dir = 1) that can be seen (e.g., not on another slide,
  // or in a step not revealed yet): to the last or first line of its
  // code, or of its query and answers, at the same column if the line is
  // that long (and not in the prompt); false if there is none
  move_to_cell(cell, dir) {
    const col = cell.arrows_target().ed.get_position().col;
    for (let i = this.cells.indexOf(cell) + dir; i >= 0 && i < this.cells.length; i += dir) {
      const t = this.cells[i].arrows_target();
      if (t === null || !is_seen(t.el)) continue;
      const row = dir < 0 ? t.ed.get_line_count() : 1;
      const start = row === 1 ? t.prompt + 1 : 1;
      const end = t.ed.get_line_length(row) + 1;
      t.ed.set_position(Math.max(start, Math.min(col, end)), row);
      if (dir < 0) t.ed.to_last_row(); // (of a line that wraps)
      t.ed.reveal_line(row);
      t.ed.set_focus();
      t.el.scrollIntoView({block: 'nearest'}); // (shows that line, also when the editor does not fit)
      return true;
    }
    return false;
  }

  // Update layout of editors
  update_dimensions() {
    for (const x of this.cells) {
      x.update_dimensions();
    }
  }

  async reset_all_code() {
    this.#forget_versions(); // (in a new process)
    for (const x of this.cells) {
      if (x.cell_data !== undefined && x.cell_data.needs_reset()) {
        x.set_code_status('unknown');
        // // Load all cells // TODO: make it configurable (add to jseval_trick.md)
        // await x.with_response(load_code);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// * CellData

const cell_data_def = [];

class DefaultCellData {
  constructor(data) {
    this.attrs = {}; // options that came with the code: block attributes (see
                     // scan_attrs) or fields of the URL (filename=)
    Object.assign(this, data);
  }
  is_R() { // embedded cell? (otherwise standalone playground)
    if (this.kind === 'full') return false;
    return true;
  }
  /** In a document, the cell runs in a Ciao process of its own, not in
   *  that of the page: a mini playground, which is a playground (its
   *  debugger, aborts, and code do not reach the other cells) */
  has_own_process() {
    return this.kind === 'full';
  }
  /** Code that is not shown is loaded before or after that of the
   *  editor: in a mini playground, the code outside its markers (a cell
   *  of a document always goes through complete_code) */
  has_hidden_code() {
    return (this.preamble ?? '') !== '' || (this.postamble ?? '') !== '';
  }
  is_doc() {
    return file_ext_is_doc(this.ext);
  }
  /** Extension given by the attributes of the block: the one of its `ext=`,
   *  or that of its file name; null if they give none. Follows
   *  runnable_url_opts/2 in lpdoc's autodoc_runnable.pl. */
  attr_ext() {
    if (this.attrs.ext !== undefined) return norm_ext(this.attrs.ext);
    if (this.attrs.filename !== undefined) {
      const e = get_file_extension(this.attrs.filename);
      if (e !== '') return norm_ext(e);
    }
    return null;
  }
  file_def() {
    return file_ext_def[this.ext];
  }
  get_session() {
    // TODO: better way?
    if (this.origin.startsWith('session-')) {
      return this.origin.slice('session-'.length);
    } else {
      return null;
    }
  }
  custom_pg_setup(pg, base_el) {
    if (this.kind === 'full' && this.is_mini) {
      /** Mini-playgrond (e.g, for website) */
      pg.pgCfg = Object.assign({...pg.pgCfg}, miniPlaygroundCfg, this.mini_menu_cfg());
      base_el.style.width='100%';
      base_el.style.height='250px'; // TODO: customize?
      base_el.style.display='flex';
      base_el.style.marginBottom='24px';
      base_el.style.flexFlow='column';
    }
  }
  /** The buttons of the menu of a mini playground that its block asks
   *  for with words among its attributes (`examples`, `debug`) */
  mini_menu_cfg() {
    return { has_examples_button: this.has_attr_word('examples'),
             has_debug_button: this.has_attr_word('debug') };
  }
  /** Help footer */
  setup_help_footer(pg, base_el) {
    if (this.kind == 'exercise_runtests' || this.kind == 'exercise_exfilter' || this.kind == 'exercise_lptp') {
      // The solution is shown below, in an editor of its own (made the
      // first time), so that the student can compare it with their code,
      // and copy it into their editor if they want (which can be undone)
      const help_el = elem_cn('div', 'lpdoc-runnable-solution');
      const bar_el = elem_cn('div', 'lpdoc-runnable-solution-bar');
      const sol_el = elem_cn('div', 'lpdoc-runnable-editor-container');
      sol_el.style.display = 'none';
      let sol_ed = null;
      const show_el = btn('lpdoc-runnable-help', "Show the solution below", "&#9733; Show solution", () => {
        const showing = sol_el.style.display === 'none';
        sol_el.style.display = showing ? '' : 'none';
        copy_el.style.display = showing ? '' : 'none';
        show_el.innerHTML = showing ? "&#9733; Hide solution" : "&#9733; Show solution";
        show_el.title = showing ? "Hide the solution" : "Show the solution below";
        if (showing && sol_ed === null) {
          sol_ed = create_pg_editor(sol_el, this.solution, file_ext_def['.pl'].kind, {autoresize: true});
          sol_ed.set_read_only(true);
        }
      });
      const copy_el = btn('lpdoc-runnable-help', "Replace the code in the editor above with the solution (this can be undone in that editor)",
                          "Copy to the editor", () => {
        pg.set_code_and_process({str: this.solution, ext: '.pl', undoable: true}).then(() => {});
      });
      copy_el.style.display = 'none';
      bar_el.appendChild(show_el);
      bar_el.appendChild(copy_el);
      help_el.appendChild(bar_el);
      help_el.appendChild(sol_el);
      pg.help_el = help_el;
      base_el.appendChild(pg.help_el);
    }
  }
  // TODO: only when loading from URL?
  default_presentation() {
    return this.is_doc() && (this.origin === 'URL' || this.origin === 'URL_link');
  }

  needs_splash() {
    return this.origin === 'splash';
  }
  /** The block was given the word `w` among its attributes (e.g., `autoload`) */
  has_attr_word(w) {
    return (this.attr_words ?? []).includes(w);
  }
  /** What `autoload` does in this cell: the action of its button, for
   *  code (not for exercises, nor for queries or analyses); null if
   *  it does not apply */
  autoload_action() {
    if (this.kind !== 'code') return null;
    return this.get_code_action()?.action ?? null;
  }
  is_query() {
    return this.kind === 'query';
  }
  /** Prolog code with nothing to show but code to load: all of it is
   *  hidden, or its focus block is empty. The cell has no editor nor
   *  buttons, and is loaded by itself, as with `autoload`. As
   *  runnable_cell/4 in lpdoc's autodoc_runnable.pl, where it is shown
   *  as `none`. */
  shows_nothing() {
    return this.kind === 'code' && (this.attr_ext() ?? this.ext) === '.pl' &&
           (this.focus ?? '').trim() === '' &&
           ((this.preamble ?? '') + (this.postamble ?? '')).trim() !== '';
  }
  /** The code of the cell has unit tests (`:- test` or `:- texec`) */
  has_tests() {
    const code = (this.preamble ?? '')+'\n'+(this.focus ?? '')+'\n'+(this.postamble ?? '');
    return /^[ \t]*:-\s*(test|texec)\b/m.test(code);
  }
  /** The cell has nothing to run or check, only code to load: a code block
   *  or an exercise whose code has no tests */
  loads_only() {
    if (this.kind === 'code' || this.kind === 'exercise_runtests') return !this.has_tests();
    return false;
  }
  has_code() { /* has code to show or edit (not queries, not special cells, etc.) */
    switch(this.kind) {
    case 'code': break;
    case 'exfilter': break;
    case 'exercise_runtests': break;
    case 'exercise_exfilter': break;
    case 'exercise_lptp': break;
    case 'full': break;
    default: return false; /* no editable code */
    }
    return true;
  }
  get_code_action() {
    if (this.loads_only()) { // menu for loading (focused) code
      return {label:"Load", action:load_code};
    } else if (this.kind == 'exfilter') { // menu for exfilter
      return {label:"Show analysis", action:run_exfilter};
    } else if (this.kind == 'exercise_exfilter') { // menu for exfilter_exercise
      return {label:"Submit answer", action:run_exfilter_exercise};
    } else if (this.kind == 'code' || this.kind == 'exercise_runtests') { // it has tests
      return {label:"Run tests and load", action:run_tests};
    } else if (this.kind == 'exercise_lptp') { // menu for running tests
      return {label:"Check proofs", action: run_lptp_cell };
    }
    return null;
  }
  needs_reset() {
    return this.kind == 'code'; // TODO: why?
  }
  async show(pg) {
    if (this.kind == 'query') { // (its query, so that it has its size)
      await pg.enable_response({onequery: true, autoresize:true});
      pg.toplevel.clear_output();
      pg.toplevel.print_prompt();
      pg.toplevel.display(this.query);
    }
  }
  async start(pg) {
    if (this.kind === 'full') {
      await pg.cproc.ensure_started(pg.toplevel);
    } if (this.kind == 'query') {
      await pg.enable_response({onequery: true, autoresize:true});
      await pg.cproc.ensure_started(pg.toplevel);
      // Write (without evaluating) default query (once started)
      pg.toplevel.clear_output();
      pg.toplevel.print_prompt();
      pg.toplevel.display(this.query);
    } else if (this.kind == 'code') {
      await pg.enable_response({noprompt: true, autoresize:true, noshrink: true});
      pg.toplevel_el.className = 'comint-echo-hidden'; // TODO: override (hide until by default)
      await pg.cproc.ensure_started(pg.toplevel);
    }
  }
  get_status_text(st) {
    let txt = null;
    if (this.loads_only() || this.kind == 'code') {
      switch(st) {
      case 'failed': txt = '&#10008;'; break;
      case 'checked': txt = '&#10004;'; break;
      // (a play mark when there is nothing to check, a question when there is)
      default: txt = this.loads_only() ? '&#9654;' : '?';
      }
    } else if (this.kind == 'exercise_runtests' || this.kind == 'exercise_exfilter' || this.kind == 'exercise_lptp') {
      switch(st) {
      case 'failed': txt = '&#128576; &#10008;'; break;
      case 'checked': txt = '&#128571; &#10004;'; break;
      default: txt = '&#129300; ?';
      }
    } else if (this.kind == 'exfilter') {
      txt = '&#129300; ?';
    }
    return txt;
  }
  custom_has_errs(out, err) {
    if (this.kind == 'exercise_runtests') { /* errors from run tests */
      // If passed is not "100.00%" there is an error
      const regex = /Passed: [0-9]* \((?<passed>[0-9\.]*%)\)/;
      let str = out+err;
      const found = str.match(regex);
      if (found !== null && found.groups.passed !== "100.00%") {
        return true;
      }
    }
    return false;
  }
  complete_code(code, prettify) {
    if (prettify) {
      let code0 = code;
      code = '';
      if (this.preamble !== '') {
        code += (this.preamble + "\n" +
                 "\n% << end of preamble, next is focused code >>\n\n");
      }
      code += code0 + "\n";
      if (this.postamble !== '') {
        code += ("\n% << end of focused code, next is postamble >>\n\n" +
                 this.postamble + "\n");
      }
    } else {
      // (the editor code on lines of its own: joined with a blank, a preamble
      // ending in a comment swallowed its first line; see focus_line_offset)
      code = ((this.preamble === '' ? '' : this.preamble + "\n") +
              code + "\n" +
              this.postamble + "\n");
    }
    return code;
  }
  /** Lines of the loaded file that come before the code in the editor */
  focus_line_offset() {
    return (this.preamble ?? '') === '' ? 0 : this.preamble.split('\n').length;
  }
}
class FullCellData extends DefaultCellData {
  constructor(data) {
    super(data);
    this.kind = 'full';
  }
}
// TODO: by default code is the body of a async with a 'pg' argument; make it more flexible?
class JSEvalCellData extends DefaultCellData {
  constructor(data) {
    super(data);
    this.kind = 'jseval';
  }
  async start(pg) {
    const jscode = this.jscode;
    // TODO: create in constructor instead?
    const f = Function('"use strict";return (async(pg) => {'+jscode+'})')();
    await f(pg);
  }
}
/** Cell for dynamic preview (render) from Prolog (TODO: experimental) */
class DynpreviewCellData extends DefaultCellData {
  constructor(data) {
    super(data);
    this.kind = 'dynpreview';
  }
  async start(pg) {
    await this.setup_dynpreview(pg);
  }
  async setup_dynpreview(pg) { /* pre: pg.is_R */
    let opts = this.dynpreview_opts;
    let pgset = pg.pgset;
    let render_pred = opts.render_pred;
    // extend dependencies and init queries (before start)
    if (opts.depends !== undefined) pg.cproc.push_depends(opts.depends);
    if (opts.on_init !== undefined) pg.cproc.push_on_init(opts.on_init);
    // assign an identifier in pgset // TODO: hardwired!
    if (pgset.dynpreview === undefined) {
      pgset.dynpreview = [];
    }
    const id = pgset.dynpreview.length;
    pgset.dynpreview.push(pg);
    // create a dummy console comint (this cell has no output)
    pg.toplevel = new ConsoleComint(pg);
    // start
    await pg.cproc.ensure_started(pg.toplevel);
    // 
    window.dynpreview_visit = (id,state) => { // push state and render
      const pg = pgset.dynpreview[id];
      if (opts.state_hash === true) {
        push_state_to_hash(state);
        window.scrollTo(0,0);
      }
      (async() => {
        await pg.cproc.muted_query_dumpout(render_pred+"("+id+",'"+state+"')"); // TODO: json state?
      })();
    };
    window.dynpreview_render = (id,html) => {
      const pg = pgset.dynpreview[id];
      pg.show_preview(true);
      pg.update_inner_layout();
      const e = pg.preview_el;
      e.innerHTML=html;
    }
    // 
    const read_state_and_render = async() => {
      const state = (opts.state_hash === true) ? read_state_from_hash() : '';
      await pg.cproc.muted_query_dumpout(render_pred+"("+id+",'"+state+"')"); // TODO: json state?
    };
    await read_state_and_render();
    if (opts.state_hash === true) addEventListener('hashchange', event => { read_state_and_render().then(() => {}); });
  }
}
// TODO: hint vs focus vs code? unify
// (each takes the first block of its kind, as cell/4 in lpdoc's
// autodoc_runnable.pl, which warns about the others)
cell_data_def.push({ // "js {exec}" blocks
  // e: /(.*)^%![\s]*\\begin{jseval}(.*)^%![\s]*\\end{jseval}[\s]*(.*)/sm,
  // d: (m) => ({jscode: m[2].trim()}),
  lang: "js",
  attr: "exec",
  d: (text) => ({jscode: text}),
  c: JSEvalCellData
});
cell_data_def.push({ // dynpreview regexp
  e: /(.*?)^%![\s]*\\begin{dynpreview}(.*?)^%![\s]*\\end{dynpreview}[\s]*(.*)/sm,
  d: (m) => ({dynpreview_opts: JSON.parse(m[2].trim())}),
  c: DynpreviewCellData
});

// In an exercise, the solution may come after other code (e.g., the
// tests), which goes with the postamble (see exercise_postamble)

cell_data_def.push({ //lptp exercises
  // This regex detects looks for a module declaration importing the package ciao_lptp and for the hint-soution structure similar to exfilter_exercise
  e: /(.*?ciao_lptp\s*\(\s*ciao_lptp\s*\)[^)]*?\]\s*\)\..*?)^%![\s]*\\begin{hint}(.*?)^%![\s]*\\end{hint}(.*?)^%![\s]*\\begin{solution}(.*?)^%![\s]*\\end{solution}(.*)/sm,
  d: (m) => ({kind: 'exercise_lptp', ext: '.pl',
	     preamble: m[1].trim(), focus: m[2].trim(), solution: m[4].trim(), postamble: exercise_postamble(m[3], m[5])}),
  c: DefaultCellData
});

cell_data_def.push({ // hint+solution
  e: /(.*?)^%![\s]*\\begin{hint}(.*?)^%![\s]*\\end{hint}(.*?)^%![\s]*\\begin{solution}(.*?)^%![\s]*\\end{solution}(.*)/sm,
  d: (m) => ({kind: 'exercise_runtests', ext: '.pl',
      preamble: m[1].trim(), focus: m[2].trim(), solution: m[4].trim(), postamble: exercise_postamble(m[3], m[5])}),
  c: DefaultCellData
});
cell_data_def.push({ // exfilter exercises
  e: /(.*?)^%![\s]*\\begin{code}(.*?)^%![\s]*\\end{code}[\s]*^%![\s]*\\begin{opts}(.*?)^%![\s]*\\end{opts}(.*?)^%![\s]*\\begin{solution}(.*?)^%![\s]*\\end{solution}(.*)/sm,
  d: (m) => ({kind: 'exercise_exfilter', ext: '.pl', opts: m[3].trim(),
              preamble: m[1].trim(), focus: m[2].trim(), solution: m[5].trim(), postamble: exercise_postamble(m[4], m[6])}),
  c: DefaultCellData
});
cell_data_def.push({ // exfilter
  e: /(.*?)^%![\s]*\\begin{code}(.*?)^%![\s]*\\end{code}[\s]*^%![\s]*\\begin{opts}(.*?)^%![\s]*\\end{opts}[\s]*(.*)/sm,
  d: (m) => ({kind: 'exfilter', ext: '.pl', opts: m[3].trim(),
              preamble: m[1].trim(), focus: m[2].trim(), postamble: m[4].trim()}),
  c: DefaultCellData
});
cell_data_def.push({ // focus (code)
  e: /(.*?)^%![\s]*\\begin{focus}(.*?)^%![\s]*\\end{focus}[\s]*(.*)/sm,
  d: (m) => ({kind: 'code', ext: '.pl',
              preamble: m[1].trim(), focus: m[2].trim(), postamble: m[3].trim() }),
  c: DefaultCellData
});
cell_data_def.push({ // miniplayground regexp
  e: /(.*?)^%![\s]*\\begin{miniplayground}(.*?)^%![\s]*\\end{miniplayground}[\s]*(.*)/sm,
  d: (m) => ({is_mini: true, ext: '.pl', preamble: m[1].trim(), focus: m[2].trim(), postamble: m[3].trim()}),
  c: FullCellData
});
cell_data_def.push({ // query regexp
  // e: /(.*)^%![\s]*\\begin{query}[\s]*\?-[\s]*(.*)^%![\s]*\\end{query}[\s]*(.*)/sm,
  // d: (m) => ({preamble: m[1].trim(), query: m[2].trim(), postamble: m[3].trim()})
  // We recognize only queries at the *start* of the cell (to ignore e.g. "% Try: ?- ...")
  // (before it, only Prolog's layout characters, as blank/1 does in lpdoc)
  e: /^[ \t\r\n]*\?-[\s]*(.*)/s,
  d: (m) => ({kind: 'query', query: m[1].trim()}),
  c: DefaultCellData
});
cell_data_def.push({ // hide (code)
  m: scan_hide,
  c: DefaultCellData
});

/**
 * The postamble of an exercise: the code `between` its hint (or its
 * options) and its solution, and the code `after` the solution.
 */
function exercise_postamble(between, after) {
  return joined_blocks([between, after]);
}

/**
 * The `blocks` of code, each without the blank lines around it, with a
 * blank line between them. As joined_blocks/2 in lpdoc's
 * autodoc_runnable.pl.
 */
function joined_blocks(blocks) {
  return blocks.map((s) => s.trim()).filter((s) => s !== '').join('\n\n');
}

/**
 * A code cell with hidden code: the blocks between `%! \begin{hide}` and
 * `%! \end{hide}` at the start of the `text`, separated by blank lines
 * only, are its preamble, and those at its end its postamble. Null if it
 * has none, or if hide markers are left in the code between them (which
 * is then shown whole, as a cell without markers). As cell/4 in lpdoc's
 * autodoc_runnable.pl.
 */
function scan_hide(text) {
  const marker = (l) => {
    const m = /^%![ \t\r]*\\(begin|end)\{([^}]*)\}/.exec(l);
    return m === null ? null : {dir: m[1], name: m[2]};
  };
  const is_mark = (l, dir) => { const m = marker(l); return m !== null && m.dir === dir && m.name === 'hide'; };
  // The bodies of the hide blocks at the start of `ls`, and what comes
  // after them (`begin` and `end` swapped for the reverse of a text)
  const hidden_start = (ls, begin, end) => {
    const bodies = [];
    let i = 0;
    for (;;) {
      let j = i;
      while (j < ls.length && /^[ \t\r]*$/.test(ls[j])) j++;
      if (j === ls.length || !is_mark(ls[j], begin)) break;
      let k = j + 1;
      while (k < ls.length && !is_mark(ls[k], end)) k++;
      if (k === ls.length) break;
      bodies.push(ls.slice(j + 1, k));
      i = k + 1;
    }
    return {bodies: bodies, rest: ls.slice(i)};
  };
  const pre = hidden_start(text.split('\n'), 'begin', 'end');
  const post = hidden_start(pre.rest.reverse(), 'end', 'begin');
  if (pre.bodies.length === 0 && post.bodies.length === 0) return null;
  const shown = post.rest.reverse();
  if (shown.some((l) => marker(l)?.name === 'hide')) return null;
  return {kind: 'code', ext: '.pl',
          preamble: joined_blocks(pre.bodies.map((b) => b.join('\n'))),
          focus: shown.join('\n').trim(),
          postamble: joined_blocks(post.bodies.reverse().map((b) => b.reverse().join('\n')))};
}

/**
 * Scan the attributes written after the language of a code block, as in
 * `ciao {runnable filename=append.pl}`: words separated by blanks, where
 * an option is written Key=Value (the first one wins). Follows
 * attr_words/2 and attr_value/3 in lpdoc's autodoc_runnable.pl.
 * @returns {{words: string[], opts: Object}} The words and the options.
 */
function scan_attrs(attr) {
  const words = (attr ?? '').trim().split(/\s+/).filter((w) => w !== '');
  const opts = {};
  for (const w of words) {
    const i = w.indexOf('=');
    if (i > 0 && opts[w.slice(0,i)] === undefined) opts[w.slice(0,i)] = w.slice(i+1);
  }
  return {words: words, opts: opts};
}

/** The time limit of queries given by the options `opts` of a block (see
 *  scan_attrs), its timeout= in seconds (0 for none); null if none is
 *  given, or it is not a number */
function attr_time_limit(opts) {
  const t = opts.timeout;
  return (t !== undefined && /^\d+(\.\d+)?$/.test(t)) ? Number(t) : null;
}

function scan_dyncell(lang, attr, text) {
  // TODO: ugly regexp based solution, syntax is fixed
  const attrs = scan_attrs(attr);
  for (let i = 0; i < cell_data_def.length; i++) {
    const s = cell_data_def[i];
    if (s.lang !== undefined && s.lang !== lang) { // TODO: allow regexp?
      continue; /* language required but not matched, continue */
    }
    if (s.attr !== undefined && !attrs.words.includes(s.attr)) {
      continue; /* attribute required but not given, continue */
    }
    if (s.e !== undefined) { /* try to match */
      let match = s.e.exec(text);
      if (match !== null) {
        return new s.c({...s.d(match), attrs: attrs.opts, attr_words: attrs.words, text: text});
      }
    } else if (s.m !== undefined) { /* try to match, with a function (data or null) */
      const data = s.m(text);
      if (data !== null) {
        return new s.c({...data, attrs: attrs.opts, attr_words: attrs.words, text: text});
      }
    } else { /* no match needed, pass all text */
      return new s.c({...s.d(text), attrs: attrs.opts, attr_words: attrs.words, text: text});
    }
  }
  // Assume all is the 'focus'
  return new DefaultCellData({kind:'code', ext:'.pl', preamble:'', focus:text, postamble:'',
                              attrs: attrs.opts, attr_words: attrs.words, text: text});
}

// ===========================================================================
// * Set up mathjax (dynamically)

// TODO: integrate or move closer to lpdoc.js?

/** Resolved once the MathJax loaded by setup_mathjax has started (null
 *  if it has not loaded one) */
let mathjax_started = null;

/** Load MathJax, unless the page has one already. With `typeset` (the
 *  default), it typesets the page when it starts, as for an lpdoc page in
 *  runnable mode; without it, only what typeset_math gives it (the page
 *  of the playground is mostly code, which is not to be read for
 *  formulas). */
function setup_mathjax(typeset = true) {
  if (window.MathJax !== undefined) return;
  // MathJax 4, in the sans-serif font Fira Math, as in lpdoc's html (its
  // mathjax_font setting). The -nofont component leaves out MathJax's
  // default font, which would otherwise be loaded as well.
  window.MathJax = {
    loader: {
      paths: { 'mathjax-fira': urlPREFIX+'/node_modules/@mathjax/mathjax-fira-font' }
    },
    output: { font: 'mathjax-fira' },
    startup: { typeset: typeset },
    tex: {
      inlineMath: [['$', '$']],
      macros: {
        infin: "{\\infty}",
        empty: "{\\emptyset}"
      }
    },
    options: {
      renderActions: {
        /* add a new named action not to override the original 'find' action
           (it only finds formulas in a page: with nothing to do for one
           formula, and nothing at all when one is converted, as in
           typeset_math) */
        find_script_mathtex: [10, function (doc) {
          for (const node of document.querySelectorAll('script[type^="math/tex"]')) {
            const display = !!node.type.match(/; *mode=display/);
            const math = new doc.options.MathItem(node.textContent, doc.inputJax[0], display);
            const text = document.createTextNode('');
            node.parentNode.replaceChild(text, node);
            math.start = { node: text, delim: '', n: 0 };
            math.end = { node: text, delim: '', n: 0 };
            doc.math.push(math);
          }
        }, function (math, doc) {}, false]
      }
    }
  };
  
  mathjax_started = new Promise((resolve, reject) => {
    let script = document.createElement('script');
    script.src = urlPREFIX+'/node_modules/mathjax/tex-svg-nofont.js';
    script.async = true;
    script.onload = resolve;
    script.onerror = () => reject(new Error('MathJax could not be loaded'));
    document.head.appendChild(script);
  }).then(() => window.MathJax.startup.promise);
}

/** Typeset the formulas of `el`, an lpdoc output shown in the playground
 *  (see show_lpdoc_html), as the page of an lpdoc document does when it
 *  loads. lpdoc writes each one as a <script type="math/tex"> (or
 *  "math/tex; mode=display"), which is replaced by the formula. Only
 *  those: lpdoc's markdown has made its $..$ into them already, so a $
 *  left in the text is a dollar. MathJax is loaded the first time a
 *  document has a formula. */
async function typeset_math(el) {
  const scripts = el.querySelectorAll('script[type^="math/tex"]');
  if (scripts.length === 0) return;
  setup_mathjax(false);
  try {
    if (mathjax_started !== null) await mathjax_started;
    else await window.MathJax?.startup?.promise; // (the page's own)
  } catch (e) {
    console.log(e.message); // (the formulas stay as they are: not shown)
    page_status.error(`${e.message}: the formulas are not shown`);
    return;
  }
  const MJ = window.MathJax;
  const convert = MJ?.tex2svgPromise ?? MJ?.tex2chtmlPromise;
  if (convert === undefined) return; // (a MathJax 2 of the page)
  // In order, since a formula can define a command (@defmathcmd) for those
  // that follow
  for (const node of scripts) {
    const display = /; *mode=display/.test(node.type);
    node.replaceWith(await convert(node.textContent, { display: display }));
  }
  // MathJax's stylesheet, which formulas converted one by one do not add
  // (without it, e.g., a displayed formula is not centered)
  MJ.startup.document.clear();
  MJ.startup.document.updateDocument();
}
// TODO: turn into a proper module
globalThis.setup_mathjax = setup_mathjax; // re-initialize

// ===========================================================================
// * UI - status of the page

// The style of the box (see PageStatus): here rather than in lpdoc.css,
// since a document keeps the lpdoc.css it was made with, but takes the
// code of the playground from the server (see load_playground in
// lpdoc.js). Its colors and its font are those of lpdoc.css, with
// fallbacks for a document made with an lpdoc.css that lacks them.
// lpdoc.js has a copy, for the box it makes as it loads this code: keep
// them alike.
const page_status_css = `
.pg-page-status {
  position: fixed;
  left: 0;
  bottom: 0;
  z-index: 900;
  max-width: 60%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  font-size: 12px;
  font-family: var(--lpdoc-font-family, Helvetica,Arial,sans-serif);
  line-height: normal;
}
.pg-page-status-msg {
  padding: 2px 8px;
  color: var(--fgdim, #888);
  background: var(--button-bg, #efefef);
  border: 1px solid var(--button-border, lightgray);
  border-width: 1px 1px 0 0;
  border-top-right-radius: 4px;
  opacity: 0.9;
  animation: pg-page-status-in 0.5s ease-in;
}
@keyframes pg-page-status-in {
  from { opacity: 0; }
}
.pg-page-status-error { /* (until clicked) */
  color: var(--fg, #000);
  background: var(--alert-bg, #fffafa);
  border: 1px solid var(--alert-border, #f9ebed);
  border-left: 3px solid var(--alert-accent, #ff8282);
  margin-bottom: 2px;
  opacity: 1;
  cursor: pointer;
}
`;

// What a load shown for a while adds (lpdoc.js has a copy, as of the style)
const page_status_slow_note = ' (this can take a while on slow connections)';

/** A faint box at the bottom left of the page saying what Ciao is
 *  loading, if it takes a while. Loads one after the
 *  other (as the processes of a page, as it opens) are shown as one,
 *  and after slow_delay the box adds that this can take a while on slow
 *  connections. Above it, what went wrong that only the console would
 *  say (see error) */
class PageStatus {
  constructor() {
    this.el = null; // the box (made when first needed, see #box)
    this.load_el = null; // what is being loaded, in the box
    this.loads = new Map(); // comint -> what it is loading
    this.show_timer = undefined;
    this.hide_timer = undefined;
    this.show_delay = 500; // (ms) a load is not shown before
    this.hide_delay = 300; // (ms) nor hidden before, in case another follows
    this.shown_since = null; // (when the loads shown began to be shown)
    this.slow_timer = undefined;
    this.slow_delay = 5000; // (ms) after which they say that it can take a while
  }
  /** `who` is loading `what`, or is done (null) */
  loading(who, what) {
    if (what === null) this.loads.delete(who); else this.loads.set(who, what);
    if (this.loads.size > 0) {
      clearTimeout(this.hide_timer);
      this.hide_timer = undefined;
      if (this.#shown()) {
        this.#show(this.#text());
      } else if (this.show_timer === undefined) {
        this.show_timer = setTimeout(() => {
          this.show_timer = undefined;
          this.#show(this.#text());
        }, this.show_delay);
      }
    } else {
      clearTimeout(this.show_timer);
      this.show_timer = undefined;
      if (this.#shown() && this.hide_timer === undefined) {
        this.hide_timer = setTimeout(() => {
          this.hide_timer = undefined;
          this.#show(null);
        }, this.hide_delay);
      }
    }
  }
  #text() {
    return 'Loading ' + [...new Set(this.loads.values())].join(', ') + ' …';
  }
  /** Say that something went wrong (`text`, once if said again), until
   *  clicked */
  error(text) {
    this.#box();
    if ([...this.el.children].some((e) => e !== this.load_el && e.textContent === text)) return;
    const e = elem_cn('div', 'pg-page-status-msg pg-page-status-error');
    e.textContent = text;
    e.title = 'Click to close';
    e.addEventListener('click', () => { e.remove(); });
    this.el.insertBefore(e, this.load_el);
  }
  #shown() {
    if (this.el === null && document.querySelector('.pg-page-status') !== null) this.#box(); // (that of lpdoc.js)
    return this.load_el !== null && this.load_el.style.display !== 'none';
  }
  #show(text) { // (null hides it)
    if (text === null) {
      this.load_el.style.display = 'none';
      this.shown_since = null;
      clearTimeout(this.slow_timer);
      this.slow_timer = undefined;
      return;
    }
    this.#box();
    if (this.shown_since === null) { // (since lpdoc.js showed it, if it did)
      this.shown_since = Number(this.load_el.dataset.since ?? performance.now());
      delete this.load_el.dataset.since;
    }
    const waited = performance.now() - this.shown_since;
    if (waited >= this.slow_delay) {
      text += page_status_slow_note;
    } else if (this.slow_timer === undefined) {
      this.slow_timer = setTimeout(() => {
        this.slow_timer = undefined;
        if (this.loads.size > 0) this.#show(this.#text());
      }, this.slow_delay - waited);
    }
    this.load_el.textContent = text;
    this.load_el.style.display = '';
  }
  // The box: that of the page, if lpdoc.js made one as it loaded this
  // code (see load_playground in lpdoc.js), or else a new one
  #box() {
    if (this.el === null) {
      const style = elem_cn('style', '');
      style.textContent = page_status_css;
      document.head.appendChild(style);
      this.el = document.querySelector('.pg-page-status');
      if (this.el !== null) {
        this.load_el = this.el.querySelector('.pg-page-status-msg');
      } else {
        this.el = elem_cn('div', 'pg-page-status');
        this.load_el = elem_cn('div', 'pg-page-status-msg');
        this.load_el.style.display = 'none'; // (see #show)
        this.el.appendChild(this.load_el);
        document.body.appendChild(this.el);
      }
    }
  }
}
const page_status = new PageStatus();

// ===========================================================================
// * UI - splash modal dialog

function show_splash(base_el) {
  let modal = new Modal();
  modal.alloc(base_el);
  const m = modal.get_elm();
  m.replaceChildren();
  //
  const splash = elem_from_str(`
<div style='padding: 24px;'>
<img src="/playground/images/ciao.png"
     style="display:block; margin-left:auto; margin-right:auto;"
     height="64px"
     alt="Ciao logo">
<h2 style='text-align:center'>Welcome to the Ciao Prolog Playground!</h2>

<p><a href="/"><b>Ciao</b></a> is a modern <b>Prolog</b> system
designed to write safe, correct, and efficient Prolog programs. You can
use this code <b>playground</b> to learn more about it.</p>

<p>Under the hood, a <a href="/ciao/build/doc/ciao.html/"><b>richly featured</b></a> Ciao system compiled to <a
href="https://en.wikipedia.org/wiki/WebAssembly"><b>WebAssembly</b></a>
is running fully locally inside your browser!</p>
</div>
`);
  // Big close button
  const el = btn('big-button', "Start Coding", "Start Coding", () => {
    modal.close();
  });
  const btn_w = elem_cn('div', 'big-button-wrapper');
  btn_w.appendChild(el);
  splash.appendChild(btn_w);
  const disclaimer = elem_from_str(`
<div class="disclaimer">
Please consult the current playground <a
href="/ciao/build/doc/ciao_playground.html/ciao_playground_using.html#Current%20playground%20limitations">limitations</a> and
consider <a href="/install.html">native installation</a> if needed.
</div>`);
  splash.appendChild(disclaimer);
  //
  m.appendChild(splash);
  modal.open();
}

// ===========================================================================
// * UI - Playground header

/* Header (with top-right menu) */
function create_header(pgCfg) {
  let header_el = elem_cn('div', 'header');
  let right_header_el = elem_cn('ul', 'right-header');
  header_el.appendChild(right_header_el);
  /* assume / points to https://ciao-lang.org */
  header_el.appendChild(elem_from_str(`\
    <div class="title">
      <a href="/">
        <img id="logo" src="/playground/images/ciao.png" alt="Ciao logo">
      </a>
      <h1>${pgCfg.title}</h1>
    </div>`));

  const theme_button = new_theme_button(right_header_el);
  theme_button.highlight(theme_get_value());

  function a(href, text) {
    const el0 = document.createElement('li');
    const el = document.createElement('a');
    el.href=href;
    el.appendChild(text);
    el0.appendChild(el);
    return el0;
  }
  // right_header_el.appendChild(a("/ciao/build/doc/ciao_playground.html/", "Manual"));
  right_header_el.appendChild(a("/ciao/build/doc/ciao_playground.html/ciao_playground_using.html", get_icon('help')));
  right_header_el.appendChild(a("/ciao/build/doc/ciao_playground.html/ciao_playground_embedding.html", document.createTextNode("Embed")));
  // right_header_el.appendChild(a("/ciao/build/doc/ciao.html/", document.createTextNode("Docs")));
  right_header_el.appendChild(a("/documentation.html", document.createTextNode("Docs")));
  if (pgCfg.with_github_stars) {
    setup_github_stars(right_header_el);
  } else {
    right_header_el.appendChild(a("https://github.com/ciao-lang/ciao", get_icon('github')));
  }
  return header_el;
}

// ===========================================================================
// * Setup print events

// just some heuristics when it appears in docking
function is_devtools_open() {
  const threshold = 150; // TODO: ok?
  const w_gap = window.outerWidth - window.innerWidth;
  const h_gap = window.outerHeight - window.innerHeight;
  return (w_gap > threshold || h_gap > threshold);
}

/** Prepare for printing for 'full' playground (switch to presentation) */
function setup_print_events(pg) {
  let was_presentation_mode;
  window.addEventListener("beforeprint", () => {
    was_presentation_mode = pg.vis.get('presentation');
    if (!was_presentation_mode) pg.toggle_presentation();
    if (is_devtools_open()) {
      alert("Looks like DevTools is open, please close it before printing for correct results.");
    }
  });
  window.addEventListener("afterprint", () => {
    if (!was_presentation_mode) pg.toggle_presentation();
  });
}

// ===========================================================================
// * Startup code

if (window.lpdocCfg?.mode === 'runnable') setup_mathjax();
// What the page loads before Ciao (the editor, which window.onload waits
// for, and its cells), said in the box of lpdoc.js if it made one
if (window.lpdocCfg?.mode !== 'raw') page_status.loading('page', 'page components');

var globalPlaygroundCfg;

window.onload = function () {
  globalPlaygroundCfg = (typeof window.playgroundCfg !== 'undefined') ? window.playgroundCfg : {};

  // Set CSS theme as soon as possible to avoid flickering
  // Editor theme is selected on creation. It will be updated if needed.
  update_theme_hook();

  if (window.lpdocCfg?.mode !== 'raw') {
    // (collection of playgrounds for this document)
    var pgset = new PGSet();
    pgset.attach_main_doc(main_doc);
    const base_el = document.body;
    use_key_bindings(pers_get_key_bindings()); // (before the editors are made)
    const query_timeout = pers_get_query_timeout();
    if (query_timeout !== null) globalThis.toplevelCfg.query_timeout = query_timeout;
    set_doc_help(doc_help);
    (async() => {
      if (window.lpdocCfg?.mode === 'runnable') { // LPdoc with runnable code
        pgset.setup_runnable(base_el);
        await pgset.show();
        page_status.loading('page', null);
        await pgset.start();
      } else { // Full playground
        document.body.classList.add("pg-full");
        window.addEventListener("hashchange", async () => {
          // Set new code if hash changes, assume only one PGCell!
          let cell_data = await code_from_URL_link();
          await pgset.cells[0].set_code_and_process({str:cell_data.focus, ext:cell_data.ext}); 
        });
        let cell_data = await initial_cell_data();
        pgset.setup(base_el, cell_data);
        page_status.loading('page', null);
        try {
          await pgset.start();
        } catch (e) { // (it says so; the next query starts it again, see run_query)
        }
        pgset.cells[0].apply_url_layout();
        setup_print_events(pgset.cells[0]); // (after setup so that cells[0] is set)
      }
      main_doc.update_dimensions();
      if (window.lpdocCfg?.mode === 'runnable') await pgset.autoload();
    })();
  }
};

globalThis.page_status = page_status; // (lpdoc.js leaves its box to it, see load_playground)
globalThis.PGCell = PGCell; // TODO: turn into a proper module (required for multi.html)
globalThis.FullCellData = FullCellData; // TODO: turn into a proper module (required for multi.html)

// Local Variables:
// eval: (outshine-mode)
// End:
