/*
 * Opsionale: sinkronizimi i tabelës në kohë reale me Firebase Realtime Database
 * Ngarkohet në: board.html (pas firebase-config.js dhe para drawing-board.js)
 *
 * Nëse js/firebase-config.js nuk ka konfigurim, ose SDK-ja e Firebase nuk u ngarkua
 * (p.sh. pa internet), createBoardSync() kthen null dhe tabela punon vetëm lokalisht.
 *
 * Të dhënat në databazë:
 *   boards/{ROOM}/strokes/{strokeId} = { userId, tool, color, size, width, points: [{x, y}], createdAt }
 *   boards/{ROOM}/meta/template      = id e shabllonit, p.sh. "kanban"
 */

const SYNC_INTERVAL_MS = 50; // sa shpesh dërgohen pikat gjatë vizatimit
const ROOM_PATTERN = /^[A-Z0-9]{6}$/;

// Kod dhome me 6 shkronja/numra, pa karaktere që ngatërrohen (0/O, 1/I).
function makeRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

/*
 * handlers:
 *   onStatus(status, room)       'connecting' | 'live' | 'offline' | 'error'
 *   onStroke(id, stroke)         vijë e re ose e ndryshuar nga dikush tjetër
 *   onStrokeRemoved(id)          vija u fshi (p.sh. Clear board)
 *   onTemplate(templateId)       shablloni i dhomës ndryshoi ('' = pa shabllon)
 */
function createBoardSync(handlers) {
  const config = window.FIREBASE_CONFIG;

  if (!config || !config.apiKey || !config.databaseURL || typeof firebase === 'undefined') {
    return null; // mënyra lokale
  }

  // Kodi i dhomës merret nga adresa (?room=ABC123); nëse mungon, krijohet një i ri.
  const params = new URLSearchParams(window.location.search);
  let room = (params.get('room') || '').toUpperCase();
  if (!ROOM_PATTERN.test(room)) {
    room = makeRoomCode();
    params.set('room', room);
    history.replaceState(null, '', window.location.pathname + '?' + params.toString());
  }

  firebase.initializeApp(config);
  const db = firebase.database();
  const strokesRef = db.ref('boards/' + room + '/strokes');
  const templateRef = db.ref('boards/' + room + '/meta/template');

  // Id e rastësishme e kësaj skede (nuk ruhet: çdo hapje e faqes është përdorues i ri).
  const userId = Math.random().toString(36).slice(2, 12);

  let ready = false;          // true pasi hyrja anonime në Firebase ka mbaruar
  let pendingTemplate = null; // shablloni i zgjedhur para se lidhja të jetë gati
  let lastSent = 0;

  handlers.onStatus('connecting', room);

  // Rregullat e databazës lejojnë vetëm përdorues të identifikuar: hyrje anonime.
  firebase.auth().signInAnonymously()
    .then(() => {
      ready = true;

      // Për çdo vijë që ekziston, dhe për çdo vijë të re, thirret child_added.
      strokesRef.on('child_added', (snap) => handlers.onStroke(snap.key, snap.val()));
      strokesRef.on('child_changed', (snap) => handlers.onStroke(snap.key, snap.val()));
      strokesRef.on('child_removed', (snap) => handlers.onStrokeRemoved(snap.key));
      templateRef.on('value', (snap) => handlers.onTemplate(snap.val() || ''));

      // Tregon nëse lidhja me serverin është aktive.
      db.ref('.info/connected').on('value', (snap) => {
        handlers.onStatus(snap.val() ? 'live' : 'offline', room);
      });

      if (pendingTemplate !== null) {
        templateRef.set(pendingTemplate || null);
        pendingTemplate = null;
      }
    })
    .catch((error) => {
      console.error('Firebase:', error);
      handlers.onStatus('error', room);
    });

  function strokeData(stroke) {
    return {
      userId,
      tool: stroke.tool,
      color: stroke.color,
      size: stroke.size,
      width: stroke.width,
      points: stroke.points,
      createdAt: firebase.database.ServerValue.TIMESTAMP,
    };
  }

  return {
    room,

    // Id unike nga Firebase (push key), e renditur sipas kohës.
    newStrokeId() {
      return strokesRef.push().key;
    },

    // pointerdown: krijohet vija në databazë.
    startStroke(stroke) {
      if (!ready) {
        return;
      }
      stroke.shared = true;
      lastSent = Date.now();
      strokesRef.child(stroke.id).set(strokeData(stroke));
    },

    // pointermove: dërgohen pikat, por jo më shpesh se një herë në 50 ms.
    updateStroke(stroke) {
      if (!stroke.shared || Date.now() - lastSent < SYNC_INTERVAL_MS) {
        return;
      }
      lastSent = Date.now();
      strokesRef.child(stroke.id + '/points').set(stroke.points);
    },

    // pointerup: dërgohen të gjitha pikat edhe një herë.
    finishStroke(stroke) {
      if (stroke.shared) {
        strokesRef.child(stroke.id + '/points').set(stroke.points);
      }
    },

    setTemplate(templateId) {
      if (ready) {
        templateRef.set(templateId || null);
      } else {
        pendingTemplate = templateId;
      }
    },

    // Fshin vijat dhe shabllonin për të gjithë në dhomë.
    clearBoard() {
      if (ready) {
        strokesRef.remove();
        templateRef.remove();
      }
    },
  };
}
