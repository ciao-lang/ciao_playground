/**
 * @title Editor component for the Ciao Prolog playground
 * 
 * Editor component based on the Monaco editor.
 *
 * @author The Ciao Development Team
 */

// ===========================================================================
// * Dynamically load dependencies

// TODO: loading monaco-editor statically is not straightforward with esbuild!

// TODO: not very fast but robust enough; better ways?
/* NOTE: Do not use res_URL for third parties, only urlPREFIX */
window.require = { paths: { vs: urlPREFIX+'/node_modules/monaco-editor/min/vs' } };
(function() {
  importCSS(urlPREFIX+'/node_modules/monaco-editor/min/vs/editor/editor.main.css');
  // monaco
  importScript(urlPREFIX+'/node_modules/monaco-editor/min/vs/loader.js');
  importScript(urlPREFIX+'/node_modules/monaco-editor/min/vs/editor/editor.main.js');
  importScript(urlPREFIX+'/node_modules/monaco-editor/min/vs/editor/editor.main.nls.js');
  // Ciao syntax for monaco
  importScript(res_URL('/playground/js/syntax/ciao-language.js'));
  importScript(res_URL('/playground/js/syntax/ciao-toplevel-language.js'));
  importScript(res_URL('/playground/js/syntax/lpdoc-markdown-language.js'));
})();

// ---------------------------------------------------------------------------

/** Editor theme for each UI theme */
const editor_theme = {
  "light": "ciao-light",
  "dark": "ciao-dark"
};

// ---------------------------------------------------------------------------
// * Editor component abstraction (both for code and toplevel)

class PGEditor {
  constructor(ed) {
    this.ed = ed; // monaco editor component
    this.lineless = new Map(); // where the messages with no lines are marked (see set_markers)
  }
  has_focus() {
    return this.ed.hasWidgetFocus();
  }
  set_focus() {
    this.ed.focus();
  }
  update_dimensions() {
    this.ed.layout();
  }
  replace_value(text) { // set the text with an edit, which can be undone
    this.ed.pushUndoStop();
    this.ed.executeEdits('replace_value', [{ range: this.ed.getModel().getFullModelRange(), text: text }]);
    this.ed.pushUndoStop();
    this.forget_lineless();
  }
  fit_height() { // (for autoresize: also shrink, despite noshrink)
    this.ed.fit_height?.();
  }
  on_change_content(m) {
    this.ed.getModel().onDidChangeContent(m);
  }
  /** Do the editing command `name`, as from a menu: 'undo', 'redo', 'cut',
   *  'copy', 'paste', 'select_all', 'find', 'replace', 'goto_line', or
   *  'comment'; cut, copy and paste as their keys in the set in use do */
  edit_command(name) {
    this.ed.focus();
    if (key_bindings === 'emacs' && name === 'cut') return this.kill_region();
    if (key_bindings === 'emacs' && name === 'copy') return this.copy_region();
    if (key_bindings === 'emacs' && name === 'paste') return this.yank();
    if (name === 'paste') { // (from the clipboard, if the browser lets it be read, else what was last copied or cut here)
      navigator.clipboard.readText().catch(() => kill_ring[0] ?? '').then((text) => {
        if (text !== '') this.ed.trigger('menu', 'paste', { text: text });
      });
      return;
    }
    this.ed.trigger('menu', {
      undo: 'undo', redo: 'redo',
      cut: 'editor.action.clipboardCutAction', copy: 'editor.action.clipboardCopyAction',
      paste: 'editor.action.clipboardPasteAction', select_all: 'editor.action.selectAll',
      find: 'actions.find', replace: 'editor.action.startFindReplaceAction',
      goto_line: 'editor.action.gotoLine', comment: 'editor.action.commentLine',
      complete: 'editor.action.triggerSuggest'
    }[name], null);
  }
  /** The name at the cursor, and the text that follows it (some lines,
   *  to tell the arity of a call); null if there is none */
  name_at_cursor() {
    const model = this.ed.getModel();
    const pos = this.ed.getPosition();
    const w = model.getWordAtPosition(pos);
    if (w === null) return null;
    const last = Math.min(model.getLineCount(), pos.lineNumber + 20);
    const rest = model.getValueInRange(new monaco.Range(pos.lineNumber, w.endColumn, last, model.getLineMaxColumn(last)));
    return { name: w.word, rest: rest };
  }
  set_key(k, m, when, set) { // (when: a further condition, as a context key expression;
                              //  set: 'emacs' or 'system' if only in that set, see use_key_bindings)
    this.ed.addCommandFocused(tr_key(k), m, when, set);
  }
  /** Call up() for the up arrow on the first line, and down() for the
   *  down arrow on the last line (also C-p and C-n with the Emacs keys);
   *  the cursor moves as usual if they return false. Not while a list of
   *  suggestions or the parameter hints are shown, nor with the mark
   *  active (the arrows then extend the region) */
  on_edge_keys(up, down) {
    const ed = this.ed;
    const n = edge_key_num++;
    const first = ed.createContextKey(`__pgFirstLine-${n}`, false);
    const last = ed.createContextKey(`__pgLastLine-${n}`, false);
    const update = () => {
      const l = ed.getPosition()?.lineNumber;
      first.set(l === 1);
      last.set(l === ed.getModel().getLineCount());
    };
    ed.onDidChangeCursorPosition(update);
    ed.onDidChangeModelContent(update); // (the last line may change with the cursor in place)
    update();
    const when = `editorTextFocus && !suggestWidgetVisible && !parameterHintsVisible && !${this.mark_key}`;
    const on_edge_row = (dir) => { // (the first or last row of a wrapped line)
      const p = ed.getPosition();
      const c = dir < 0 ? 1 : ed.getModel().getLineMaxColumn(p.lineNumber);
      return ed.getTopForPosition(p.lineNumber, p.column) === ed.getTopForPosition(p.lineNumber, c);
    };
    const go_up = () => { if (!(on_edge_row(-1) && up())) ed.trigger('keyboard', 'cursorUp'); };
    const go_down = () => { if (!(on_edge_row(1) && down())) ed.trigger('keyboard', 'cursorDown'); };
    this.set_key("UP", go_up, `${when} && __pgFirstLine-${n}`);
    this.set_key("DOWN", go_down, `${when} && __pgLastLine-${n}`);
    this.set_key("C-p", go_up, `${when} && __pgFirstLine-${n}`, 'emacs');
    this.set_key("C-n", go_down, `${when} && __pgLastLine-${n}`, 'emacs');
  }
  /** Call f() for Alt (Option) and the key `code` (e.g., 'KeyN') when the
   *  browser takes it as a dead key, which no key binding sees (e.g.,
   *  Option-n on a Mac, the start of a tilde) */
  on_dead_key(code, f) {
    const ed = this.ed;
    const dom = ed.getDomNode();
    let after = null; // (the text and cursor as f() left them, while the accent may start)
    dom.addEventListener('keydown', (e) => {
      if (e.code === code && e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'Dead' || e.keyCode === 229)) {
        e.preventDefault();
        e.stopPropagation();
        f();
        after = { text: ed.getValue(), pos: ed.getPosition() };
        setTimeout(() => { after = null; }, 500);
      }
    }, true);
    // The browser starts the accent anyway (an IME composition): end it by
    // moving the focus away and back, and drop what it typed (in Chrome;
    // in Safari it stays)
    dom.addEventListener('compositionstart', (e) => {
      const a = after;
      if (a === null) return;
      after = null;
      setTimeout(() => {
        e.target.blur();
        ed.focus();
        setTimeout(() => {
          if (ed.getValue() !== a.text) ed.executeEdits('dead_key', [{ range: ed.getModel().getFullModelRange(), text: a.text }]);
          ed.setPosition(a.pos);
        });
      });
    }, true);
  }
  /** Move the cursor down to the last row of its line, if it wraps */
  to_last_row() {
    const ed = this.ed;
    const p = ed.getPosition();
    const end = ed.getModel().getLineMaxColumn(p.lineNumber);
    const h = ed.getOption(monaco.editor.EditorOption.lineHeight);
    const rows = Math.round((ed.getTopForPosition(p.lineNumber, end) - ed.getTopForPosition(p.lineNumber, p.column)) / h);
    for (let i = 0; i < rows; i++) ed.trigger('keyboard', 'cursorDown');
  }
  get_value() {
    return this.ed.getModel().getValue();
  }
  set_value(val) {
    this.ed.getModel().setValue(val);
    this.forget_lineless();
  }
  set_kind(kind) { // TODO: abstraction of lang, mode, etc.
    let lang = editor_kind_to_lang(kind);
    monaco.editor.setModelLanguage(this.ed.getModel(), lang);
  }
  // TODO: simpler set_opts
  set_read_only(value) {
    this.ed.updateOptions({ readOnly: value });
  }
  set_line_numbers(value) {
    value = value ? "on" : "off";
    this.ed.updateOptions({ lineNumbers: value });
  }
  set_first_line(n) { // number the lines from n, rather than from 1
    // (not with updateOptions, which takes long with many editors in the
    // page: the numbers come from `numbering`, and Monaco draws them
    // again when the view zones change, here by an empty one)
    const numbering = this.numbering;
    if (numbering === undefined || numbering.first === n) return;
    numbering.first = n;
    this.ed.changeViewZones((zones) => {
      zones.removeZone(zones.addZone({ afterLineNumber: 0, heightInPx: 0, domNode: document.createElement('div') }));
    });
  }
  //
  set_collab(id, on_status) { // (id=null for disabling)
    if (id == null) {
      do_destroy_ydoc(this);
    } else {
      do_setup_ydoc(this, id, on_status);
    }
    this.collab_id = id;
  }
  //
  get_line_num() {
    return this.ed.getPosition().lineNumber;
  }
  get_line_count() {
    return this.ed.getModel().getLineCount();
  }
  get_line_content(line) {
    return this.ed.getModel().getLineContent(line);
  }
  get_line_length(line) {
    return this.ed.getModel().getLineLength(line);
  }
  get_position() {
    let p = this.ed.getPosition();
    return { col: p.column, row: p.lineNumber };
  }
  set_position(col, row) {
    this.ed.setPosition({ lineNumber: row, column: col });
  }
  //
  insert_text(text) { // (insert text even if the editor was set to read-only)
    var ro = this.ed.getRawOptions().readOnly;
    if (ro) this.ed.updateOptions({ readOnly: false }); // TODO: better way?
    this.ed.trigger('keyboard', 'type', {
      text: text
    });
    if (ro) this.ed.updateOptions({ readOnly: ro });
  }
  remove_range(col1, row1, col2, row2) {
    this.ed.executeEdits('', [{
      range: new monaco.Range(row1, col1, row2, col2),
      text: null
    }]);
  }
  //
  reveal_line(line) {
    this.ed.revealLine(line);
  }
  //
  /** Mark the messages `msgs` about `file`. Those with no lines are
   *  marked too if `lineless` says where a new one goes: on the line of
   *  the cursor ('cursor') or on the first line ('top'); one that was
   *  marked by the call before stays where it was, moved with the edits */
  set_markers(file, msgs, lineless) { // TODO: remove 'file'?
    let markers = create_markers(file, msgs); // create monaco markers
    if (lineless !== undefined) markers.push(...this.lineless_markers(file, msgs, lineless));
    monaco.editor.setModelMarkers(this.ed.getModel(), 'errors', markers);
  }
  lineless_markers(file, msgs, where) {
    const model = this.ed.getModel();
    const marked = new Map();
    const markers = [];
    for (const [list, severity] of [[msgs.errors, monaco.MarkerSeverity.Error],
                                    [msgs.warnings, monaco.MarkerSeverity.Warning]]) {
      for (const e of list) {
        if (e.lines !== undefined || (e.file !== undefined && e.file !== file)) continue;
        const key = severity + ' ' + e.msg;
        if (marked.has(key)) continue;
        let t = this.lineless.get(key);
        if (t === undefined || model.getDecorationRange(t.id) === null) { // (a new one)
          const line = (where === 'cursor') ? (this.ed.getPosition()?.lineNumber ?? 1) : 1;
          // (a decoration with no looks, to follow the line as the text is edited)
          const [id] = model.deltaDecorations([], [{
            range: new monaco.Range(line, 1, line, 1),
            options: { stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges } }]);
          t = { id: id, note: (where === 'cursor') ? "marked where you were typing when it appeared"
                                                    : "about the whole file" };
        }
        marked.set(key, t);
        const line = model.getDecorationRange(t.id).startLineNumber;
        markers.push({ severity: severity, message: e.msg + '\n(' + (e.hidden ? 'in code not shown' : 'no line given') + ': ' + t.note + ')',
                       startLineNumber: line, startColumn: 1,
                       endLineNumber: line, endColumn: model.getLineMaxColumn(line) });
      }
    }
    // (those not given now are new if given again)
    model.deltaDecorations([...this.lineless].filter(([k, t]) => marked.get(k) !== t).map(([k, t]) => t.id), []);
    this.lineless = marked;
    return markers;
  }
  forget_lineless() { // (new text, so all of them are new)
    this.ed.getModel().deltaDecorations([...this.lineless.values()].map((t) => t.id), []);
    this.lineless = new Map();
  }
  mark_srcdbg_info(cl, info) {
    let range = editor_srcdbg_info_to_range(this, info);
    editor_mark_srcdbg_info(this, cl, range);
  }
  unmark_srcdbg_info() {
    editor_mark_srcdbg_info(this, null, null);
  }

  /** Extracts content block between specific delimiter (LPTP support) */
  extract_delimited_block(delimiter, fromEnd = true) {
    const ed = this.ed;
    const lines = ed.getModel().getLinesContent();
    let startIndex = -1;
    let endIndex = -1;

    if (fromEnd) {
      // Search from end to find the last block
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].trim() === delimiter) {
          if (endIndex === -1) {
            endIndex = i;
          } else {
            startIndex = i;
            break;
          }
        }
      }
    } else {
      // Search from beginning
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim() === delimiter) {
          if (startIndex === -1) {
            startIndex = i;
          } else {
            endIndex = i;
            break;
          }
        }
      }
    }

    if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex + 1) {
      return null;
    }

    return lines.slice(startIndex + 1, endIndex).join("\n").trim();
  }

  /** Gets selected text and if nothing is selected tries match patters around cursor (LPTP support) */
  get_text_at_cursor(patterns = []) {
    const ed = this.ed;
    const selection = ed.getSelection();
    
    // If there's a selection, return it
    if (selection && !selection.isEmpty()) {
      return ed.getModel().getValueInRange(selection).trim();
    }

    // Otherwise, try to match patterns around cursor
    const position = ed.getPosition();
    const line = ed.getModel().getLineContent(position.lineNumber);
    const cursorPos = position.column - 1;

    for (const pattern of patterns) {
      let match;
      const regex = new RegExp(pattern.source, pattern.flags);
      
      while ((match = regex.exec(line)) !== null) {
        const matchStart = match.index;
        const matchEnd = regex.lastIndex;
        
        if (cursorPos >= matchStart && cursorPos <= matchEnd) {
          return match[0]; // Return full match or specific group as needed
        }
      }
    }

    return null;
  }

  /** Gets predicate name around cursor position (LPTP support) */
  get_predicate_name_at_cursor() {
    const ed = this.ed;
    const selection = ed.getSelection();
    
    if (selection && !selection.isEmpty()) {
      return ed.getModel().getValueInRange(selection).trim();
    }

    const position = ed.getPosition();
    const line = ed.getModel().getLineContent(position.lineNumber);
    const cursor = position.column - 1;

    // Match predicate calls like: foo(...), bar(...), tree:bar(...)
    const callRegex = /\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\s*\()/g;
    let match;
    while ((match = callRegex.exec(line)) !== null) {
      const start = match.index;
      const end = callRegex.lastIndex;
      if (cursor >= start && cursor <= end + 1) {
        return match[1];
      }
    }

    // Match module-qualified atoms like: tree:bar
    const modRegex = /\b([a-zA-Z_][a-zA-Z0-9_]*)\:([a-zA-Z_][a-zA-Z0-9_]*)/g;
    while ((match = modRegex.exec(line)) !== null) {
      const fullStart = match.index;
      const modStart = match.index;
      const modEnd = modStart + match[1].length;
      const functorStart = modEnd + 1;
      const functorEnd = functorStart + match[2].length;

      if (cursor >= modStart && cursor <= modEnd) {
        return match[1]; // inside module → return module name
      }
      if (cursor >= functorStart && cursor <= functorEnd) {
        return match[2]; // inside functor → return functor
      }
    }

    return null;
  }

  /** Transforms current line using arbitrary transform (LPTP support) */
  transform_current_line(transformer) {
    const ed = this.ed;

    const position = ed.getPosition();
    const lineNumber = position.lineNumber;
    const lineContent = ed.getModel().getLineContent(lineNumber);
    
    const newContent = transformer(lineContent, position);
    
    const model = ed.getModel();
    const range = new monaco.Range(
      lineNumber, 
      1, 
      lineNumber, 
      model.getLineMaxColumn(lineNumber)
    );
    
    model.pushEditOperations([], [{
      range: range,
      text: newContent
    }], () => null);
  }
}

// ---------------------------------------------------------------------------
// * Sets of key bindings

const is_mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
let key_bindings = is_mac ? 'emacs' : 'system'; // (see use_key_bindings)
const key_bindings_ctxs = new Set(); // (of each editor, whether the Emacs set is in use)

/** Use the set of key bindings `name` in the editors: 'emacs' (on a Mac
 *  on top of those of the system, with Cmd, which they do not overlap)
 *  or 'system' (those of the system, Monaco's) */
export function use_key_bindings(name) {
  key_bindings = name;
  for (const c of key_bindings_ctxs) c.set(name === 'emacs');
}
export function key_bindings_in_use() {
  return key_bindings;
}

// ---------------------------------------------------------------------------
// * Key names (as in Emacs: C- is Ctrl, M- is Alt (Option), S- is Shift, and
//   also Mod- for Cmd on a Mac and Ctrl elsewhere)

var emacs_key_to_monaco = undefined;
var emacs_modif_to_monaco = undefined;
const emacs_shifted_key = { '<': ',', '>': '.', '_': '-', '@': '2', '%': '5' }; // (and the key they are on)

function ensure_init_key_tbl() {
  if (emacs_key_to_monaco !== undefined) return;
  const KM = monaco.KeyMod;
  const KC = monaco.KeyCode;
  emacs_key_to_monaco = {
    // Letters
    'a': KC.KeyA, 'b': KC.KeyB, 'c': KC.KeyC,
    'd': KC.KeyD, 'e': KC.KeyE, 'f': KC.KeyF,
    'g': KC.KeyG, 'h': KC.KeyH, 'i': KC.KeyI,
    'j': KC.KeyJ, 'k': KC.KeyK, 'l': KC.KeyL,
    'm': KC.KeyM, 'n': KC.KeyN, 'o': KC.KeyO,
    'p': KC.KeyP, 'q': KC.KeyQ, 'r': KC.KeyR,
    's': KC.KeyS, 't': KC.KeyT, 'u': KC.KeyU,
    'v': KC.KeyV, 'w': KC.KeyW, 'x': KC.KeyX,
    'y': KC.KeyY, 'z': KC.KeyZ,
    // Numbers
    '0': KC.Digit0, '1': KC.Digit1,
    '2': KC.Digit2, '3': KC.Digit3,
    '4': KC.Digit4, '5': KC.Digit5,
    '6': KC.Digit6, '7': KC.Digit7,
    '8': KC.Digit8, '9': KC.Digit9,
    // Punctuation and symbols
    '-': KC.Minus,
    '=': KC.Equal,
    '[': KC.BracketLeft,
    ']': KC.BracketRight,
    '\\': KC.Backslash,
    ';': KC.Semicolon,
    '\'': KC.Quote,
    ',': KC.Comma,
    '.': KC.Period,
    '/': KC.Slash,
    '`': KC.Backquote,
    'SPC': KC.Space,
    // ' ': KC.Space, // Accept plain space too // TODO: problematic...
    // Emacs special keys
    'RET': KC.Enter,
    'LFD': KC.Enter,
    'ESC': KC.Escape,
    'DEL': KC.Backspace,
    'BS': KC.Backspace,
    'TAB': KC.Tab,
    'INS': KC.Insert,
    'HOME': KC.Home,
    'END': KC.End,
    'PGUP': KC.PageUp,
    'PGDN': KC.PageDown,
    'LEFT': KC.LeftArrow,
    'RIGHT': KC.RightArrow,
    'UP': KC.UpArrow,
    'DOWN': KC.DownArrow,
    // Function keys
    'F1': KC.F1,  'F2': KC.F2,
    'F3': KC.F3,  'F4': KC.F4,
    'F5': KC.F5,  'F6': KC.F6,
    'F7': KC.F7,  'F8': KC.F8,
    'F9': KC.F9,  'F10': KC.F10,
    'F11': KC.F11,'F12': KC.F12
  };
  emacs_modif_to_monaco = {
    'C': is_mac ? KM.WinCtrl : KM.CtrlCmd, // (WinCtrl is the Windows key elsewhere)
    'M': KM.Alt,
    'S': KM.Shift,
    'Mod': KM.CtrlCmd
  };
}

function tr_key(k) {
  ensure_init_key_tbl();
  const keys = k.trim().split(/\s+/).map(part => {
    const mods = part.split('-');
    const keyStr = mods.pop(); // last element is the key name
    let key = emacs_key_to_monaco[keyStr];
    if (!key && emacs_shifted_key[keyStr] !== undefined) { // (as on a US keyboard)
      key = emacs_key_to_monaco[emacs_shifted_key[keyStr]] | monaco.KeyMod.Shift;
    }
    if (!key) throw new Error(`Unknown key: ${keyStr}`);
    for (const m of mods) {
      const bit = emacs_modif_to_monaco[m];
      if (!bit) throw new Error(`Unknown modifier: ${m}`);
      key |= bit;
    }
    return key;
  });
  // if (keys.length == 2) {
  //   const KM = monaco.KeyMod;
  //   return KM.chord(keys[0], keys[1]);
  // } else if (keys.length == 1) {
  //   return keys[0];
  // } else {
  //   throw new Error(`Unknown chord: ${k}`);
  // }
  return keys;
}

// ===========================================================================

// (COLLAB defined in ciao_playground.hooks.pl)
import { do_setup_ydoc, do_destroy_ydoc } from 'COLLAB';

// ===========================================================================

var pg_editor_num = 0;
var edge_key_num = 0; // (see on_edge_keys)

/* Create a playground editor component (file or toplevel). If
   opts.autoresize==true then the size will dynamically change with
   contents (for lpdoc-runnable). */
export function create_pg_editor(container, text, kind, opts) {
  const theme = editor_theme[get_actual_theme()];
  let maxh = 500;
  let minh = 0;
  const numbering = { first: 1 }; // (the number of the first line)
  const ops = {
    value: text,
    scrollBeyondLastLine: false,
    /* (same font size and family than in lpdoc.css) */
    fontSize: "14px",
    lineHeight: "17px", /* same result as in lpdoc.css */ 
    fontFamily: "SFMono-Regular,Consolas,Liberation Mono,Menlo,monospace",
    minimap: {
      enabled: false
    },
    "bracketPairColorization.enabled": false,
    theme: theme,
    autoClosingBrackets: false,
    overviewRulerLanes: 0,
    renderLineHighlight: 'none',
    automaticLayout: false /* Do not use! Expensive! */
  };
  if (kind == 'toplevel') {
    Object.assign(ops, {
      language: 'toplevel',
      lineNumbers: 'off',
      folding: 'false',
      autoIndent: 'none',
      guides: {
        indentation: false
      },
      wordWrap: 'on'
    });
    maxh = 160;
  } else {
    var lang = editor_kind_to_lang(kind);
    Object.assign(ops, {
      language: lang,
      lineNumbers: (l) => String(l + numbering.first - 1), // (see set_first_line)
      lineNumbersMinChars: 3
    });
  }
  if (opts.autoresize === true) {
    Object.assign(ops, {
      scrollbar: {
        alwaysConsumeMouseWheel: false // TODO: good for automatic updateHeight
      }
    });
  }
  const ed = monaco.editor.create(container, ops);
  if (opts.autoresize === true) {
    //container.style.height = '300px';
    let ignoreEvent = false;
    const updateHeight = () => {
      const w = container.clientWidth;
      const h = Math.max(minh, Math.min(maxh, ed.getContentHeight()));
      if (opts.noshrink === true) minh = h; // Force minh to prevent shrinking
      //container.style.width = `${width}px`;
      container.style.height = `${h}px`;
      try {
        ignoreEvent = true;
        ed.layout({ width: w, height: h });
      } finally {
        ignoreEvent = false;
      }
    };
    ed.onDidContentSizeChange(updateHeight);
    ed.onDidLayoutChange(updateHeight); /* when scrollbars (dis)appear */
    updateHeight();
    // Forget the height that noshrink keeps, and fit the content (not
    // measured while hidden: it is when shown, see onDidLayoutChange)
    ed.fit_height = () => {
      minh = 0;
      if (container.clientWidth > 0) updateHeight();
    };
  }
  {
    // workaround regression in Monaco 0.32.0 https://github.com/microsoft/monaco-editor/issues/2947
    // This creates a context key that is enabled only when the editor is focused.
    const n = pg_editor_num++;
    const focused_key_name = `__isEditorFocused-${n}`;
    //
    // (and another one for the bindings of the Emacs set, on when it is in use)
    const emacs_key_name = `__pgEmacsKeys-${n}`;
    const emacs_ctx = ed.createContextKey(emacs_key_name, key_bindings === 'emacs');
    key_bindings_ctxs.add(emacs_ctx);
    ed.onDidDispose(() => key_bindings_ctxs.delete(emacs_ctx));
    ed.addCommandFocused = (keybinding, handler, when, set) => {
      let w = focused_key_name;
      if (set !== undefined) w += (set === 'emacs' ? ' && ' : ' && !') + emacs_key_name;
      if (when !== undefined) w += ` && ${when}`;
      return ed.addCommand(keybinding, handler, w);
    };
    const ctxkey = ed.createContextKey(focused_key_name, false);
    ed.onDidBlurEditorWidget(() => ctxkey.set(false));
    ed.onDidFocusEditorText(() => ctxkey.set(true));
  }
  let editor = new PGEditor(ed);
  if (kind !== 'toplevel') editor.numbering = numbering;
  editor_set_emacs_bindings(editor);
  register_doc_providers();
  return editor;
}

// ---------------------------------------------------------------------------
// * Completion and hover from the manuals (see pg_doc.js)

let doc_help = null;
let doc_providers = false; // (registered)

/** Complete the names in the code and the toplevel, and describe them
 *  on hover, with `help`: completions(prefix, text) gives the names to
 *  offer for `prefix` in the code `text`, as {label, description,
 *  detail, insert (a snippet), kind, entry}; resolve(entry) the
 *  documentation of one (in Markdown); describe(name, rest) that of a
 *  name followed by the text `rest` (null if none). All of them give
 *  promises. In a document, it is done in its code, as code_at(lines,
 *  n) says: the code of the document (as text) if its line `n` is code,
 *  null if not. */
export function set_doc_help(help) {
  doc_help = help;
}

function register_doc_providers() {
  if (doc_providers || doc_help === null) return;
  doc_providers = true;
  const CK = monaco.languages.CompletionItemKind;
  const kinds = { pred: CK.Function, prop: CK.Property, regtype: CK.Class, decl: CK.Keyword, word: CK.Text };
  // (the code of the text of a model, or null if `position` is not in it)
  const code = (lang, model, position) =>
        (lang === 'lpdoc-markdown') ? doc_help.code_at(model.getLinesContent(), position.lineNumber) : model.getValue();
  for (const lang of ['ciao-prolog', 'toplevel', 'lpdoc-markdown']) {
    monaco.languages.registerCompletionItemProvider(lang, {
      provideCompletionItems: async (model, position) => {
        const text = code(lang, model, position);
        if (text === null) return { suggestions: [] };
        const w = model.getWordUntilPosition(position);
        const range = new monaco.Range(position.lineNumber, w.startColumn, position.lineNumber, w.endColumn);
        const items = await doc_help.completions(w.word, text);
        return { suggestions: items.map((it) => ({
          label: { label: it.label, description: it.description },
          kind: kinds[it.kind] ?? CK.Text, detail: it.detail, filterText: it.filter,
          insertText: it.insert, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range: range, entry: it.entry })) };
      },
      resolveCompletionItem: async (item) => {
        if (item.entry !== undefined && item.documentation === undefined) {
          const md = await doc_help.resolve(item.entry);
          if (md !== null) item.documentation = { value: md };
        }
        return item;
      }
    });
    monaco.languages.registerHoverProvider(lang, {
      provideHover: async (model, position) => {
        const w = model.getWordAtPosition(position);
        if (w === null || code(lang, model, position) === null) return null;
        const last = Math.min(model.getLineCount(), position.lineNumber + 20);
        const rest = model.getValueInRange(new monaco.Range(position.lineNumber, w.endColumn, last, model.getLineMaxColumn(last)));
        const md = await doc_help.describe(w.word, rest);
        if (md === null) return null;
        return { range: new monaco.Range(position.lineNumber, w.startColumn, position.lineNumber, w.endColumn),
                 contents: [{ value: md }] };
      }
    });
  }
}

// ---------------------------------------------------------------------------
// * Update editor theme

export function editor_update_theme() {
  if (typeof monaco === 'undefined') return; /* monaco not loaded yet */
  monaco.editor.setTheme(editor_theme[get_actual_theme()]);
}

// ---------------------------------------------------------------------------
// * Editor languages

function editor_kind_to_lang(kind) {
  if (kind == 'markdown') {
    return 'lpdoc-markdown';
  } else if (kind == 'prolog') {
    return 'ciao-prolog';
  } else {
    throw new Error("unknown editor kind");
  }
}

// ---------------------------------------------------------------------------
// * Emacs style bindings

/* Set some Emacs edition key bindings */
function editor_set_emacs_bindings(editor) {
  /*
    Bindings availabe in monaco by default (before this patch):
    - Move cursor to line start (C-a)
    - Move cursor to line end (C-e)
    - Move cursor up (C-p)
    - Move cursor down (C-n)
    - Move cursor right (C-f)
    - Move cursor left (C-b)
    - Delete left character (C-h) // TODO: not emacs!
    - Insert line below (C-o) // TODO: not emacs!
    - Move to line (Cmd-g) // TODO: not emacs!
  */
  [
    ["C-s", 'actions.find'], // Find
    ["C-r", 'actions.find'], // Find
    ["C-m", 'editor.action.insertLineAfter'], // Insert line after
    ["C-z", 'undo'], // Undo
    ["C-x u", 'undo'], // Undo
    ["C-/", 'undo'], // Undo
    ["C-_", 'undo'], // Undo
    ["C-x C-u", 'editor.action.transformToUppercase'], // TODO: different in emacs?
    ["C-x C-l", 'editor.action.transformToLowercase'], // TODO: different in emacs?
    ["M-;", 'editor.action.commentLine'], // Comment line (M-;) // TODO: not the same as in emacs!
    ["M-g g", 'editor.action.gotoLine'], // Go to line (C-g, Monaco's, is Emacs' quit, see below)
    ["M-g M-g", 'editor.action.gotoLine'],
    ["M-%", 'editor.action.startFindReplaceAction'], // Replace
  ].forEach(([key, handlerId]) => editor.set_key(key, () => {
    editor.ed.trigger('editor', handlerId);
  }, undefined, 'emacs'));
  editor_set_emacs_region_bindings(editor);
}

// The kill ring, shared by the editors of the page (the last kill first)
const kill_ring = [];
const kill_ring_max = 60;
// The text of the clipboard when it was last written or read here
// (other text there was copied elsewhere, e.g., in another window)
let clipboard_seen = null;
// Whether other text may have been copied since then: only if the page
// lost the focus, or something was copied in it (the clipboard is read
// only then, since a browser may ask for permission each time, e.g.,
// Chrome for a file:// page)
let clipboard_stale = true;
// Whether it is being read (the focus may then go to the permission prompt)
let clipboard_reading = false;
globalThis.addEventListener?.('blur', () => { if (!clipboard_reading) clipboard_stale = true; });
globalThis.document?.addEventListener('copy', () => { clipboard_stale = true; }, true);
globalThis.document?.addEventListener('cut', () => { clipboard_stale = true; }, true);
var emacs_mark_num = 0;

/* The mark and the region, kills and yanks, and a few more
   commands. C-SPC (or C-@) sets the mark, and the movement keys then
   extend the selection from it (with the ...Select variants of the
   Monaco commands), until C-g, an edit, a click, or the region is
   killed or copied. Kills go to the kill ring (and the clipboard, to
   paste them elsewhere), from where C-y and M-y yank them; as in
   Emacs, C-y first adds to the ring what was copied elsewhere. With a
   region, each M- key can also be typed as ESC and the key, as in ESC
   w. (With no region an ESC starting a key sequence takes the key
   after it, which would be lost if it is not one of these; also not
   while a suggestion list, or the find box, etc., is open: ESC closes
   it.) */
function editor_set_emacs_region_bindings(editor) {
  const ed = editor.ed;
  const marked = `__emacsMark-${emacs_mark_num++}`; // (the mark is active)
  const mark = ed.createContextKey(marked, false);
  editor.mark_key = marked; // (see on_edge_keys)
  const text_focus = 'editorTextFocus';
  const writable = 'editorTextFocus && !editorReadonly';
  const esc_when = `(${marked} || editorHasSelection) && !suggestWidgetVisible && !findWidgetVisible` +
        ' && !parameterHintsVisible && !renameInputVisible && !markersNavigationVisible';
  const key = (k, f, when) => {
    editor.set_key(k, f, when, 'emacs');
    if (k.startsWith('M-')) editor.set_key('ESC ' + k.slice(2), f, `${when} && ${esc_when}`, 'emacs'); // (ESC as Meta)
  };
  const trigger = (cmd) => ed.trigger('emacs', cmd);
  const collapse = () => {
    const p = ed.getPosition();
    ed.setSelection(new monaco.Selection(p.lineNumber, p.column, p.lineNumber, p.column));
  };
  let mark_pos = null; // (where the mark was set, also when not active, for C-x C-x)
  const deactivate = () => mark.set(false);
  ed.onDidChangeModelContent(deactivate);
  ed.onMouseDown(deactivate);

  // What was done last, to know if a command follows another one with
  // nothing in between (the text and the cursor are as it left them)
  const now = () => ed.getModel().getAlternativeVersionId() + ' ' + ed.getPosition().toString();
  let after_kill = null;
  let after_yank = null; // ({at, range, i}: the text yanked, from kill_ring[i])
  let after_recenter = null; // ({at, n})

  // Movement, which extends the selection while the mark is active (the
  // C- keys are also Monaco's, but only on a Mac)
  [
    ["C-f", 'cursorRight', true], ["RIGHT", 'cursorRight', false],
    ["C-b", 'cursorLeft', true], ["LEFT", 'cursorLeft', false],
    ["C-n", 'cursorDown', true], ["DOWN", 'cursorDown', false],
    ["C-p", 'cursorUp', true], ["UP", 'cursorUp', false],
    ["C-a", 'cursorLineStart', true], ["HOME", 'cursorLineStart', false],
    ["C-e", 'cursorLineEnd', true], ["END", 'cursorLineEnd', false],
    ["M-f", 'cursorWordEndRight', true],
    ["M-b", 'cursorWordStartLeft', true],
    ["M-<", 'cursorTop', true],
    ["M->", 'cursorBottom', true],
    ["C-v", 'cursorPageDown', true],
    ["M-v", 'cursorPageUp', true],
  ].forEach(([k, cmd, always]) => {
    // (else Monaco's own, e.g., the arrows; and those of the suggestions, when shown)
    if (always) key(k, () => trigger(cmd), text_focus);
    key(k, () => trigger(cmd + 'Select'), `${text_focus} && ${marked} && !suggestWidgetVisible`);
  });
  // (C-n and C-p go through the list of suggestions and the parameter hints, as on a Mac)
  [
    ["C-n", 'selectNextSuggestion', 'showNextParameterHint'],
    ["C-p", 'selectPrevSuggestion', 'showPrevParameterHint'],
  ].forEach(([k, suggestion, hint]) => {
    key(k, () => trigger(suggestion), `${text_focus} && suggestWidgetVisible`);
    key(k, () => trigger(hint), `${text_focus} && parameterHintsVisible && !suggestWidgetVisible`);
  });

  // Mark and region
  const set_mark = () => {
    collapse();
    mark_pos = ed.getPosition();
    mark.set(true);
  };
  key("C-SPC", set_mark, text_focus);
  key("C-@", set_mark, text_focus);
  key("C-g", () => { deactivate(); collapse(); }, text_focus);
  key("C-x C-x", () => { // exchange point and mark
    const s = ed.getSelection();
    if (mark.get()) {
      ed.setSelection(new monaco.Selection(s.positionLineNumber, s.positionColumn,
                                           s.selectionStartLineNumber, s.selectionStartColumn));
    } else if (mark_pos !== null) {
      const m = ed.getModel().validatePosition(mark_pos);
      ed.setSelection(new monaco.Selection(s.positionLineNumber, s.positionColumn, m.lineNumber, m.column));
      mark.set(true);
    }
    mark_pos = new monaco.Position(ed.getSelection().selectionStartLineNumber, ed.getSelection().selectionStartColumn);
    ed.revealPosition(ed.getPosition());
  }, text_focus);
  const select_all = () => {
    const r = ed.getModel().getFullModelRange();
    ed.setSelection(new monaco.Selection(r.startLineNumber, r.startColumn, r.endLineNumber, r.endColumn));
    mark_pos = r.getStartPosition();
    mark.set(true);
  };
  key("C-x h", select_all, text_focus);
  key("C-x C-p", select_all, text_focus);

  // Kills and yanks
  const to_clipboard = (text) => {
    clipboard_seen = text;
    clipboard_stale = false;
    navigator.clipboard?.writeText(text).catch(() => {});
  };
  const push_kill = (text) => {
    kill_ring.unshift(text);
    if (kill_ring.length > kill_ring_max) kill_ring.pop();
  };
  // (also what is copied or cut otherwise, e.g., with Cmd-C, for a paste
  // from the Edit menu when the browser does not let the clipboard be read)
  const note_copy = () => {
    const s = ed.getSelection();
    if (s !== null && !s.isEmpty()) {
      push_kill(ed.getModel().getValueInRange(s));
      clipboard_seen = kill_ring[0];
      clipboard_stale = false;
    }
  };
  ed.getDomNode().addEventListener('copy', note_copy, true);
  ed.getDomNode().addEventListener('cut', note_copy, true);
  // Replace `range` by `text` as one step to undo, with the cursor at the
  // end of what is put; returns its range
  const edit = (range, text) => {
    let put = null;
    ed.pushUndoStop();
    ed.executeEdits('emacs', [{ range: range, text: text }], (inv) => {
      put = inv[0].range;
      return [new monaco.Selection(put.endLineNumber, put.endColumn, put.endLineNumber, put.endColumn)];
    });
    ed.pushUndoStop();
    return put;
  };
  // Kill the text in `range`, added to the last kill if it is right after
  // it (`follows`, before the command moved the cursor), before it if
  // killed `backward`
  const kill = (range, follows, backward = false) => {
    const text = ed.getModel().getValueInRange(range);
    if (text === '') return;
    if (follows && kill_ring.length > 0) {
      kill_ring[0] = backward ? text + kill_ring[0] : kill_ring[0] + text;
    } else {
      push_kill(text);
    }
    to_clipboard(kill_ring[0]);
    edit(range, '');
    after_kill = now();
  };
  key("C-d", () => trigger('deleteRight'), writable); // (Monaco's only on a Mac)
  key("C-k", () => { // kill the rest of the line, or the end of the line if nothing is left but blanks
    const follows = (after_kill === now());
    const model = ed.getModel();
    const p = ed.getPosition();
    const line = model.getLineContent(p.lineNumber);
    const end = (line.slice(p.column - 1).trim() === '' && p.lineNumber < model.getLineCount())
          ? new monaco.Position(p.lineNumber + 1, 1) : new monaco.Position(p.lineNumber, line.length + 1);
    collapse();
    kill(monaco.Range.fromPositions(p, end), follows);
  }, writable);
  editor.kill_region = () => {
    const follows = (after_kill === now());
    const s = ed.getSelection();
    if (!s.isEmpty()) kill(s, follows, s.getDirection() === monaco.SelectionDirection.RTL);
  };
  editor.copy_region = () => {
    const s = ed.getSelection();
    if (!s.isEmpty()) {
      push_kill(ed.getModel().getValueInRange(s));
      to_clipboard(kill_ring[0]);
    }
    deactivate();
    collapse();
  };
  key("C-w", editor.kill_region, writable);
  key("M-w", editor.copy_region, text_focus);
  const kill_word = (cmd, backward) => {
    const follows = (after_kill === now());
    deactivate();
    collapse();
    trigger(cmd);
    kill(ed.getSelection(), follows, backward);
  };
  key("M-d", () => kill_word('cursorWordEndRightSelect', false), writable);
  key("M-DEL", () => kill_word('cursorWordStartLeftSelect', true), writable);
  // Add to the kill ring the text in the clipboard if it was copied
  // elsewhere (nothing if the browser does not let it be read)
  const kill_from_clipboard = () => {
    if (!clipboard_stale) return Promise.resolve();
    clipboard_stale = false;
    clipboard_reading = true;
    return (navigator.clipboard?.readText() ?? Promise.reject()).then((text) => {
      if (text !== '' && text !== clipboard_seen && text !== kill_ring[0]) push_kill(text);
      clipboard_seen = text;
    }, () => {}).finally(() => { clipboard_reading = false; });
  };
  editor.yank = () => { // yank the last kill (the mark is left where it starts)
    if (ed.getOption(monaco.editor.EditorOption.readOnly)) return;
    kill_from_clipboard().then(() => {
      if (kill_ring.length === 0) return;
      deactivate();
      collapse();
      mark_pos = ed.getPosition();
      const range = edit(ed.getSelection(), kill_ring[0]);
      after_yank = { at: now(), range: range, i: 0 };
    });
  };
  key("C-y", editor.yank, writable);
  key("M-y", () => { // replace what was just yanked by the kill before
    if (after_yank === null || after_yank.at !== now()) return;
    const i = (after_yank.i + 1) % kill_ring.length;
    const range = edit(after_yank.range, kill_ring[i]);
    after_yank = { at: now(), range: range, i: i };
  }, writable);

  // Others
  key("C-t", () => trigger('editor.action.transposeLetters'), writable);
  key("C-l", () => { // the line of the cursor in the center, at the top, at the bottom, again
    const n = (after_recenter !== null && after_recenter.at === now()) ? (after_recenter.n + 1) % 3 : 0;
    const line = ed.getPosition().lineNumber;
    const top = ed.getTopForLineNumber(line);
    if (n === 0) ed.revealLineInCenter(line);
    else if (n === 1) ed.setScrollTop(top);
    else ed.setScrollTop(Math.max(0, top + ed.getOption(monaco.editor.EditorOption.lineHeight) - ed.getLayoutInfo().height));
    after_recenter = { at: now(), n: n };
  }, text_focus);
}

// ---------------------------------------------------------------------------
// * Error/warning markers

// Constants to distinguish between errors and warnings
const ERROR = 0;
const WARNING = 1;

/**
 * Generates an array containing all the needed markers for Monaco (only for the input file).
 * @param {MsgObject} msgs - Object containing warnings and errors from the file.
 * @returns {monaco.editor.IMarkerData[]} - Array containing markers for Monaco.
 */
function create_markers(file, msgs) {
  let markers = [];
  add_markers(file, msgs.errors, markers, ERROR);
  add_markers(file, msgs.warnings, markers, WARNING);
  return markers;
}

/**
 * Loops through the elements of the `array` to add the content to `markers` in 
 * the right format.
 * @param {Error[]|Warning[]} array - Array of Error or Warning with the elements to loop.
 * @param {monaco.editor.IMarkerData[]} markers - Array of markers to be filled.
 * @param {number} type - Especifies whether it is an Error or a Warning.
 */
function add_markers(file, array, markers, type) {
  // loop all array
  array.forEach(e => {
    if (e.file !== undefined && e.file !== file) return; // not this file
    if (e.lines === undefined) return; // general error (no lines defined)

    // lines parameter defined as: 'startLine-endLine'
    let startLine = e.lines.slice(0, e.lines.indexOf('-'));
    let endLine = e.lines.slice(e.lines.indexOf('-') + 1);

    // add to the markers array
    markers.push({
      severity: (type === ERROR) ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      startLineNumber: parseInt(startLine),
      startColumn: 0,
      endLineNumber: parseInt(endLine),
      endColumn: 1000,
      message: e.msg
    });
  });
};

// ---------------------------------------------------------------------------
// * Debugger support

/** Extract range from srcdbg_info */
// TODO: this is an approximation similar to what is implemented in
//   ciao-debugger.el, we'd need to identify goal locations (at
//   compile time).
function editor_srcdbg_info_to_range(editor, info) {
  let ed = editor.ed;
  const model = ed.getModel();
  let search_range = new monaco.Range(info.ln0, 1, info.ln1+1, 1);
  let text = model.getValueInRange(search_range);
  // Tokenize the search region and find matches.
  // See debugger_tr.pl for the meaning of num (it included substrings)
  let tokens = monaco.editor.tokenize(text, 'ciao-prolog');
  var cnt = 0;
  for (let row = 0; row < tokens.length; row++) {
    let line = model.getLineContent(info.ln0+row);
    for (let tk = 0; tk < tokens[row].length; tk++) {
      var offset = tokens[row][tk].offset;
      var next_offset;
      if (tk == tokens[row].length-1) {
        next_offset = line.length;
      } else {
        next_offset = tokens[row][tk+1].offset;
      }
      let txt = line.slice(offset, next_offset);
      // console.log(`(${row}) tk ${tk} ${offset} ${txt} ${tokens[row][tk].type}`);
      let type = tokens[row][tk].type;
      switch(type) {
      case 'predefined.operator.ciao-prolog': break;
      case 'type.identifier.ciao-prolog': break; // TODO: fix name (should be vars)
      case 'string-single.ciao-prolog': break; // TODO: fix name (should be quoted atom)
      case 'operator.ciao-prolog': break;
      case 'source.ciao-prolog': 
        // amend wrong tokenizer // TODO: fixme
        if (txt.endsWith('.')) {
          txt = txt.slice(0,-1);
          next_offset--;
        }
        break;
      case 'pred-name.ciao-prolog': break;
      default: continue; // skip this token
      }
      // Increment for each (non-overlapping) occurrence in 'txt'
      // (this is what we require for ciao-debugger.el)
      var pos = 0;
      while (pos < txt.length) {
        pos = txt.indexOf(info.pred, pos);
        if (pos === -1) break;
        cnt++; // found one occurrence
        pos += info.pred.length; // move forward
      }
      if (cnt === info.num) {
        return new monaco.Range(info.ln0+row, offset+1, info.ln0+row, next_offset+1);
      }
    }
  }
  return search_range;
}

function editor_mark_srcdbg_info(editor, cl, range) {
  let ed = editor.ed;
  let decs = [];
  if (cl !== null) {
    // // mark the whole line // TODO: not working? wrong monaco version?
    decs.push({
      range: new monaco.Range(range.startLineNumber, 1, range.startLineNumber, 1),
      options: {
        isWholeLine: true,
        className: cl+"-bg"
      }
    });
    // and the token
    decs.push({
      range: range,
      options: {
        isWholeLine: false,
        // after: { content: "..." }, // TODO: mark the goal, add bindings?
        inlineClassName: cl
      }
    });
    ed.revealLine(range.startLineNumber);
  }
  if (editor.dbg_decorations !== undefined) {
    editor.dbg_decorations.clear();
    editor.dbg_decorations = undefined;
  }
  if (decs.length > 0) {
    editor.dbg_decorations = ed.createDecorationsCollection(decs);
  }
}
