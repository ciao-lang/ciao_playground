/**
 * @title Collaboration support (when disabled)
 *
 * @author The Ciao Development Team
 */

export function can_do_collab() {
  return false;
}
export function monaco_setup_ydoc(editor, kind) {
  alert_no_collab();
}
export function new_collab_cfg(kind) {
  alert_no_collab();
  return []; /* empty codemirror cfg */
}

function alert_no_collab() {
  alert("This playground instance is not compiled with collaborative edition support");
}
