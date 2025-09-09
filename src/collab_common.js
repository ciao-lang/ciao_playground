/**
 * @title Collaboration support (common)
 *
 * @author The Ciao Development Team
 */

import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';

export function collab_provider(kind) {
  const ydoc = new Y.Doc();
  let room; // TODO: room associated to file name or kind, better way?
  if (kind == 'toplevel') {
    room = 'ciao-playground-room-toplevel';
  } else {
    room = 'ciao-playground-room-source';
  }
  const provider = new WebrtcProvider(room, ydoc, {
    signaling: ['ws://localhost:4444']
  });
  provider.on('status', event => {
    console.log('WebRTC provider status:', event.status);
  });
  provider.on('synced', () => {
    console.log('Provider synced with peers');
  });
  provider.on('peers', event => {
    console.log('Peers changed:', event);
  });
  const ytext = ydoc.getText('doc-name');
  return { ydoc, provider, ytext };
}

