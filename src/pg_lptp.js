/**
 * @title LPTP extension for the Ciao Prolog Playground
 * 
 * Commands for Ciao-LPTP (see `ciao_lptp` bundle).
 *
 * @author Marco Perez Gonzalez
 * @author The Ciao Development Team
 */

import { file_ext_def } from './file_exts.js';

function get_line_indentation(line) {
  const match = line.match(/^(\s*)/);
  return match ? match[1] : "";
}

function indent_text(text, indentation) {
  return text
    .split("\n")
    .map(line => indentation + line)
    .join("\n");
}

function insert_before_closing(lineContent, insertion) {
  const match = lineContent.match(/^(.*?)(\s*)([\).]*)$/);
  if (match) {
    const [_, before, ws, end] = match;
    return `${before}${insertion}${end}`;
  } else {
    return `${lineContent}${insertion}`;
  }
}

function add_by_clause(editor, content, multiline = null) {
  editor.transform_current_line((lineContent) => {
    const byRegex = /\s+by\s+[^).]*?(?=[\s).]*$)/;
    
    // Auto-detect multiline if not specified
    if (multiline === null) {
      multiline = content.includes('\n');
    }
    
    if (multiline) {
      // Format as multiline with proper indentation
      const baseIndent = get_line_indentation(lineContent);
      const contentIndent = baseIndent + "  ";
      const indentedContent = indent_text(content, contentIndent);
      const formattedClause = ` by [\n${indentedContent}\n${baseIndent}]`;
      
      if (byRegex.test(lineContent)) {
        return lineContent.replace(byRegex, formattedClause);
      } else {
        return insert_before_closing(lineContent, formattedClause);
      }
    } else {
      // Format as single line
      const formattedClause = ` by [${content}]`;
      
      if (byRegex.test(lineContent)) {
        return lineContent.replace(byRegex, formattedClause);
      } else {
        return insert_before_closing(lineContent, formattedClause);
      }
    }
  });
}

function insert_by_clause_at_cursor(editor, content) {
  editor.transform_current_line((lineContent, position) => {
    const byRegex = /\s+by\s+(\[[^\]]*\]|[^\[\]()\s.]+)(?=[\s\)\.]*$)/;

    if (byRegex.test(lineContent)) {
      // Replace existing by clause
      return lineContent.replace(byRegex, ` by [${content}]`);
    } else {
      // Insert at cursor position
      const col = position.column;
      const before = lineContent.slice(0, col - 1);
      const after = lineContent.slice(col - 1);
      return `${before} by [${content}]${after}`;
    }
  });
}

/** Send buffer */
/*export*/ async function send_lptp_buffer(pg) {
  const mod = pg.curr_mod_path();
  if (toplevelCfg.statistics) console.log(`{Checking proofs '${mod}'}`);
  const q = "check_proofs_in_module('" + mod + "')";
  await pg.toplevel.do_query(q, {msg: 'Checking proofs'});
}

/** Get buffer */
/*export*/ async function get_lptp_buffer(pg) {
  // Step 1: Extract the last block between "======" from toplevel
  const output = pg.toplevel.editor.extract_delimited_block("======");

  if (!output) {
    console.warn("No valid LPTP output block found.");
    return;
  }

  // Step 2: Add the output as a by clause to the current line
  add_by_clause(pg.editor, output);
}

/** Tactics */
/*export*/ function lptp_tactic(pg, sourceString) {
  insert_by_clause_at_cursor(pg.editor, sourceString);
}

/** Print LPTP definition */
/*export*/ async function print_lptp_definition(pg) {
  // Define patterns for terminates/succeeds predicates
  const predicatePatterns = [
    /\b(terminates|succeeds)\s+([a-zA-Z0-9_]+\s*\(.*?\))/g
  ];
  
  const pred = pg.editor.get_text_at_cursor(predicatePatterns);

  if (!pred) {
    console.warn("No predicate found at cursor or selection.");
    return;
  }

  const q = `def(${pred})`;
  await pg.toplevel.do_query(q, { msg: 'Printing definition' });
}

/** List LPTP facts */
/*export*/ async function list_lptp_facts(pg) {
  const pred = pg.editor.get_predicate_name_at_cursor();

  if (!pred) {
    console.warn("No predicate found at cursor or selection.");
    return;
  }

  const q = `facts(${pred})`;
  await pg.toplevel.do_query(q, { msg: 'Listing facts' });
}

/** Mark LPTP */
/*export*/ async function lptp_mark(pg) {
  const pred = pg.editor.get_predicate_name_at_cursor();

  if (!pred) {
    console.warn("No predicate found at cursor or selection.");
    return;
  }

  const q = `mark(${pred})`;
  await pg.toplevel.do_query(q, { msg: 'Listing facts' });
}

// ---------------------------------------------------------------------------

import { btn_dropdown_act } from './ui_aux.js';

export function setup_lptp_buttons(menu, pg, menu_el) {
  const lptp_list = [];
  lptp_list.push({
    k: 'send_buffer',
    n: 'Send buffer (C-c i s)',
    a: async () => await send_lptp_buffer(pg)});
  menu.reg_binding("C-c i s", () => { send_lptp_buffer(pg).then(() => {}); });

  lptp_list.push({
    k: 'get_buffer',
    n: 'Get buffer (C-c i g)',
    a: async () => await get_lptp_buffer(pg)});
  menu.reg_binding("C-c i g", () => { get_lptp_buffer(pg).then(() => {}); });

  lptp_list.push({
    k: 'get_send_buffer',
    n: 'Send and get buffer (C-c i G)',
    a: async () => {
      await send_lptp_buffer(pg);
      await get_lptp_buffer(pg);
    }
  });
  menu.reg_binding("C-c i S-g", async () => {
    await send_lptp_buffer(pg);
    await get_lptp_buffer(pg);
  });

  const tactic_list = [
    ['auto', 'C-c i a'],
    ['case', 'C-c i c'],
    ['comp', 'C-c i o'],
    ['elim', 'C-c i e'],
    ['ex', 'C-c i x'],
    ['fact', 'C-c i f'],
    ['ind', 'C-c i i'],
    ['indqf', 'C-c q'],
    ['tot', 'C-c i t'],
    ['unfold', 'C-c u']];
  tactic_list.map(([tactic_name, shortcut]) => {
    lptp_list.push({
      k: `tactic_${tactic_name}`,
      n: `Tactic: ${tactic_name} (${shortcut})`,
      a: async () => await lptp_tactic(pg, tactic_name)});
    menu.reg_binding(shortcut, () => { lptp_tactic(pg, tactic_name).then(() => {}); });
  });

  lptp_list.push({
    k: 'lptp_debug',
    n: 'Debug (C-c i b)',
    a: async () => await lptp_tactic(pg, 'debug')});
  menu.reg_binding('C-c i b', () => { lptp_tactic(pg, 'debug').then(() => {}); });

  lptp_list.push({
    k: 'list_facts',
    n: 'List facts (C-c i l)',
    a: async () => await list_lptp_facts(pg)});
  menu.reg_binding("C-c i l", () => { list_lptp_facts(pg).then(() => {}); });

  lptp_list.push({
    k: 'print_definition',
    n: 'Print definition (C-c i d)',
    a: async () => await print_lptp_definition(pg)});
  menu.reg_binding("C-c i d", () => { print_lptp_definition(pg).then(() => {}); });

  lptp_list.push({
    k: 'lptp_mark',
    n: 'Mark formula (C-c i m)',
    a: async () => await lptp_mark(pg)});
  menu.reg_binding("C-c i m", () => { lptp_mark(pg).then(() => {}); });

  const lptp_button = btn_dropdown_act(pg, menu_el,
                                       "Lptp actions",
                                       elem_from_str("<span>LPTP</span>"),
                                       lptp_list);
  lptp_button.btn_el.classList.add('menu-button');
  lptp_button.btn_el.style.height = '100%';

  menu.update_hooks.push({ el: lptp_button.btn_el, hook: (el) => {
    el.style.display = ( file_ext_def[pg.cell_data.ext].desc == 'code' ? 'block' : 'none' );
  } });
}

/** ALD lptp cell */
export async function run_lptp_cell(pg) {
  const mod = pg.curr_mod_path();
  const modbase = pg.curr_mod_base();

  const q = "check_proofs_in_module('" + mod + "')";
  await pg.toplevel.do_query(q, {msg: 'Checking proofs'});

  const output = pg.toplevel.editor.get_value()

  const kind = 'toplevel';
  await pg.show_text_highlight(output, kind);
  pg.set_auto_action('lptp');

  if (output.includes('ERROR') || output.includes('WARNING')) {
    pg.set_code_status('failed');
  } else {
    pg.set_code_status('checked');
  }
}
