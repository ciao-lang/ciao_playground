/**
 * @title Collaboration support (when disabled)
 *
 * @author The Ciao Development Team
 */

export function can_do_collab() {
  return false;
}
export function do_setup_ydoc(editor, kind) {
  alert_no_collab();
}
export function do_destroy_ydoc(editor) {
}

function alert_no_collab() {
  alert("This playground instance is not compiled with collaborative edition support");
}
