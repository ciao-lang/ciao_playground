/**
 * @title Collaboration support (monaco version)
 *
 * @author The Ciao Development Team
 */

// TODO: See https://github.com/yjs/yjs-demos/blob/main/monaco/monaco.js

import { MonacoBinding } from 'y-monaco'; // TODO: +2MB due to monaco-editor deps!
import { request_collab } from "../collab_common.js";

// TODO: add buttons to provider.disconnect() and provider.connect() ?

export function can_do_collab() {
  return true;
}
export function do_setup_ydoc(editor, room, on_status) {
  ensure_setup_css();
  const st = request_collab(room, () => { /* value if we win the room */
    return editor.get_value();
  }, (winner) => { /* bind to editor */
    on_status('connected'); // TODO: more status
    // NOTE: no need to do "editor.set_value(...);", MonacoBinding overrides text
    let ed = editor.ed;
    const monaco_binding = new MonacoBinding(st.ytext, ed.getModel(), new Set([ed]), st.provider.awareness);
    editor.monaco_binding = monaco_binding;
  });
  // TODO: cleanup
  editor.collab_state = st;
}

export function do_destroy_ydoc(editor) {
  // (be careful with this precise order! if bindings are destroyed
  // before, cursors are not removed)
  let st = editor.collab_state;
  st.provider.awareness.setLocalState(null); // Stop showing my cursor / presence
  st.provider.disconnect();  // disconnect from the room
  //
  if (editor.monaco_binding) { // only if it is already bound
    editor.monaco_binding.destroy();
    editor.monaco_binding = null;
  }
  //
  st.provider.destroy();
  st.ydoc.destroy();
  //
  editor.collab_state = null;
}

var setup_css_done = false;
function ensure_setup_css() {
  if (setup_css_done) return;
  const style = document.createElement('style');
  style.textContent = `
.yRemoteSelection {
  background-color: rgba(250, 129, 0, .5);
}
.yRemoteSelectionHead {
  position: absolute;
  border-left: orange solid 2px;
  border-top: orange solid 2px;
  border-bottom: orange solid 2px;
  height: 100%;
  box-sizing: border-box;
}
.yRemoteSelectionHead::after {
  position: absolute;
  content: ' ';
  border: 3px solid orange;
  border-radius: 4px;
  left: -4px;
  top: -5px;
}
`
  document.head.appendChild(style);
  setup_css_done = true;
}
