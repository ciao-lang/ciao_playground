/**
 * @title Collaboration support (common)
 *
 * @author The Ciao Development Team
 */

import * as Y from 'yjs';
// import { WebrtcProvider } from 'y-webrtc';
import { WebsocketProvider } from 'y-websocket';

export function request_collab(room, get_winner_text, on_sync) {
  console.log('collab provider for: ' + room);
  const ydoc = new Y.Doc();
  // const provider = new WebrtcProvider(room, ydoc, {
  //   signaling: ['ws://localhost:4444']
  // });

  const is_local = (window.location.hostname === "localhost" ||
                    window.location.hostname === "127.0.0.1");
  const ws_url = is_local
        ? "ws://localhost:1234"
        : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/y-websocket`;

  const provider = new WebsocketProvider(ws_url, room, ydoc);
  provider.on('status', event => {
    console.log(`[collab] clientID ${ydoc.clientID}, status ${event.status}`);
  });
  provider.on('peers', event => {
    console.log('[collab] peers changed:', event);
  });

  const ymap = ydoc.getMap('meta');
  const ytext = ydoc.getText('text');
  // Once we are synced, add a transaction to set initial text atomically if there was none
  provider.once('sync', () => {
    console.log('[collab] sync, doing transaction');
    ydoc.transact(() => {
      console.log('[collab] transaction');
      if (!ymap.has('doc-id')) { // winner, creates room with its text
        winner = true;
        ymap.set('doc-id', crypto.randomUUID());
        console.log(`[collab] new document ID ${ymap.get('doc-id')}`);
        ytext.delete(0, ytext.length); // remove everything
        ytext.insert(0, get_winner_text());
      } else { // lose text
        winner = false;
        console.log(`[collab] ${ydoc.clientID} joins, document ID ${ymap.get('doc-id')}`);
      }
    });
    on_sync(winner);
  });

  return { ydoc, provider, ymap, ytext };
}

