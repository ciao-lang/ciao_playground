/**
 * @title Collaboration support (monaco version)
 *
 * @author The Ciao Development Team
 */

// TODO: See https://github.com/yjs/yjs-demos/blob/main/monaco/monaco.js

import { MonacoBinding } from 'y-monaco'; // TODO: +2MB due to monaco-editor deps!
import { collab_provider } from "./collab_common.js";

export function can_do_collab() {
  return true;
}
export function monaco_setup_ydoc(editor, kind) {
  setup_css();
  const st = collab_provider(kind);
  let ed = editor.ed;
  const monaco_binding = new MonacoBinding(st.ytext, ed.getModel(), new Set([ed]), st.provider.awareness);
  // TODO: cleanup
  editor.collab_state = st;
  editor.monaco_binding = monaco_binding;

  // TODO: add buttons
//  const connectBtn = /** @type {HTMLElement} */ (document.getElementById('y-connect-btn'))
//  connectBtn.addEventListener('click', () => {
//    if (provider.shouldConnect) {
//      provider.disconnect()
//      connectBtn.textContent = 'Connect'
//    } else {
//      provider.connect()
//      connectBtn.textContent = 'Disconnect'
//    }
//  })
}

var setup_css_done = false;
function setup_css() {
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
