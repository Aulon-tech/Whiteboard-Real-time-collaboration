/*
 * Opsionale: sinkronizimi i tabelës me Firebase Realtime Database
 * Ngarkohet në: board.html (pas firebase-config.js dhe para drawing-board.js)
 */

const SYNC_INTERVAL_MS = 50;
const ROOM_PATTERN = /^[A-Z0-9]{6}$/;

function makeRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function createBoardSync(handlers) {
  const config = window.FIREBASE_CONFIG;

  if (!config || !config.apiKey || !config.databaseURL || typeof firebase === 'undefined') {
    return null;
  }

  const params = new URLSearchParams(window.location.search);
  let room = (params.get('room') || '').toUpperCase();
  if (!ROOM_PATTERN.test(room)) {
    room = makeRoomCode();
    params.set('room', room);
    history.replaceState(null, '', window.location.pathname + '?' + params.toString());
  }

  if (!firebase.apps.length) {
    firebase.initializeApp(config);
  }
  const db = firebase.database();
  const roomRef = db.ref('boards/' + room);
  const strokesRef = roomRef.child('strokes');
  const notesRef = roomRef.child('notes');
  const templateRef = roomRef.child('meta/template');
  const userId = Math.random().toString(36).slice(2, 12);

  let ready = false;
  let pendingTemplate = null;
  let lastSent = 0;
  const pendingStrokes = new Map();
  const pendingNotes = new Map();
  let pendingBoard = null;
  handlers.onStatus('connecting', room);

  firebase.auth().signInAnonymously()
    .then(() => {
      ready = true;
      strokesRef.on('child_added', (snap) => handlers.onStroke(snap.key, snap.val()));
      strokesRef.on('child_changed', (snap) => handlers.onStroke(snap.key, snap.val()));
      strokesRef.on('child_removed', (snap) => handlers.onStrokeRemoved(snap.key));
      notesRef.on('child_added', (snap) => handlers.onNote(snap.key, snap.val()));
      notesRef.on('child_changed', (snap) => handlers.onNote(snap.key, snap.val()));
      notesRef.on('child_removed', (snap) => handlers.onNoteRemoved(snap.key));
      templateRef.on('value', (snap) => handlers.onTemplate(snap.val() || ''));
      db.ref('.info/connected').on('value', (snap) => {
        handlers.onStatus(snap.val() ? 'live' : 'offline', room);
      });

      if (pendingBoard) {
        writeBoard(pendingBoard);
        pendingBoard = null;
        pendingStrokes.clear();
        pendingNotes.clear();
      } else {
        pendingStrokes.forEach((stroke, id) => {
          if (stroke) {
            strokesRef.child(id).set(strokeData(stroke));
          }
        });
        pendingStrokes.clear();
        pendingNotes.forEach((note, id) => {
          if (note) {
            notesRef.child(id).set(noteData(note));
          } else {
            notesRef.child(id).remove();
          }
        });
        pendingNotes.clear();
      }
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
    const data = {
      userId,
      tool: stroke.tool,
      color: stroke.color,
      size: stroke.size,
      width: stroke.width,
      points: stroke.points,
      createdAt: firebase.database.ServerValue.TIMESTAMP,
    };
    if (stroke.tool === 'text') {
      data.text = stroke.text; // teksti i shkruar me tastierë
    }
    return data;
  }

  function noteData(note) {
    return {
      userId,
      text: note.text,
      x: note.x,
      y: note.y,
      createdAt: firebase.database.ServerValue.TIMESTAMP,
    };
  }

  function writeBoard(board) {
    const strokeDataById = {};
    board.strokes.forEach((stroke) => {
      strokeDataById[stroke.id] = strokeData(stroke);
    });
    const noteDataById = {};
    board.notes.forEach((note) => {
      noteDataById[note.id] = noteData(note);
    });
    strokesRef.set(Object.keys(strokeDataById).length ? strokeDataById : null);
    notesRef.set(Object.keys(noteDataById).length ? noteDataById : null);
    templateRef.set(board.templateId || null);
  }

  return {
    room,

    newStrokeId() {
      return strokesRef.push().key;
    },

    newNoteId() {
      return notesRef.push().key;
    },

    startStroke(stroke) {
      stroke.shared = true;
      if (!ready) {
        pendingStrokes.set(stroke.id, stroke);
        return;
      }
      lastSent = Date.now();
      strokesRef.child(stroke.id).set(strokeData(stroke));
    },

    updateStroke(stroke) {
      if (pendingStrokes.has(stroke.id) || !stroke.shared || Date.now() - lastSent < SYNC_INTERVAL_MS) {
        return;
      }
      lastSent = Date.now();
      strokesRef.child(stroke.id + '/points').set(stroke.points);
    },

    finishStroke(stroke) {
      if (stroke.shared && !pendingStrokes.has(stroke.id)) {
        strokesRef.child(stroke.id + '/points').set(stroke.points);
      }
    },

    setStroke(stroke) {
      if (ready) {
        strokesRef.child(stroke.id).set(strokeData(stroke));
      } else {
        pendingStrokes.set(stroke.id, stroke);
      }
    },

    removeStroke(id) {
      if (ready) {
        strokesRef.child(id).remove();
      } else {
        pendingStrokes.delete(id);
      }
    },

    setNote(note) {
      if (ready) {
        notesRef.child(note.id).set(noteData(note));
      } else {
        pendingNotes.set(note.id, note);
      }
    },

    removeNote(id) {
      if (ready) {
        notesRef.child(id).remove();
      } else {
        pendingNotes.set(id, null);
      }
    },

    setTemplate(templateId) {
      if (ready) {
        templateRef.set(templateId || null);
      } else {
        pendingTemplate = templateId;
      }
    },

    replaceBoard(board) {
      if (ready) {
        writeBoard(board);
      } else {
        pendingBoard = board;
        pendingStrokes.clear();
        pendingNotes.clear();
        pendingTemplate = null;
      }
    },

    clearBoard() {
      if (ready) {
        strokesRef.remove();
        notesRef.remove();
        templateRef.remove();
      } else {
        pendingBoard = { templateId: '', strokes: [], notes: [] };
        pendingStrokes.clear();
        pendingNotes.clear();
        pendingTemplate = null;
      }
    },
  };
}
