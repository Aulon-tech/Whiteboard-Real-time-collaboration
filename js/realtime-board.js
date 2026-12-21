/*
 * Tabela në kohë reale me Firebase Realtime Database
 * Ngarkohet në: board.html, para drawing-board.js
 *
 * drawing-board.js e thërret createBoardSync() dhe i dërgon këtu vizat që vizaton
 * përdoruesi; këtu ato ruhen në Firebase dhe vizat e të tjerëve i kthehen tabelës.
 *
 * Të dhënat në databazë:
 *   boards/{kodi}/strokes/{id}  një vizë: { userId, tool, color, size, points: [{x, y}], createdAt }
 *   boards/{kodi}/users/{uid}   kush e ka hapur tabelën tani; fshihet vetë kur mbyllet skeda
 *
 * Kodi i tabelës është në adresë, p.sh. board.html#K7QF2M. Kush e hap të njëjtën
 * adresë, vizaton në të njëjtën tabelë.
 */

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // pa I, O, 0, 1: lexohen lehtë
const SYNC_INTERVAL_MS = 50; // sa shpesh dërgohet viza që po vizatohet
const MAX_STROKE_SIZE = 300;

function randomRoomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => ROOM_ALPHABET[byte % ROOM_ALPHABET.length]).join('');
}

// Kodi merret nga adresa; nëse mungon ose është i pavlefshëm, krijohet një i ri.
function getRoomCode() {
  const code = location.hash.slice(1).toUpperCase();
  if (/^[A-Z0-9]{6}$/.test(code)) {
    return code;
  }
  const newCode = randomRoomCode();
  history.replaceState(null, '', location.pathname + location.search + '#' + newCode);
  return newCode;
}

function isFirebaseConfigured() {
  const config = window.firebaseConfig;
  return Boolean(window.firebase && config && config.apiKey && !config.apiKey.startsWith('your-'));
}

// Me ?emulator=1 në adresë lidhemi me Firebase Emulator në këtë kompjuter (për testim).
function useEmulator() {
  return new URLSearchParams(location.search).has('emulator');
}

// Firebase ndonjëherë i kthen listat si objekte ({0: ..., 1: ...}); i kthejmë në listë
// dhe pranojmë vetëm vlera të sakta, që një vizë e prishur të mos e prishë tabelën.
function normalizeStroke(value) {
  const rawPoints = Array.isArray(value.points) ? value.points : Object.values(value.points || {});
  return {
    tool: value.tool === 'eraser' ? 'eraser' : 'pen',
    color: /^#[0-9a-fA-F]{6}$/.test(value.color) ? value.color : '#000000',
    size: Math.min(Math.max(Number(value.size) || 1, 1), MAX_STROKE_SIZE),
    points: rawPoints.filter((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y)),
  };
}

// Kopje e vizës që i dërgohet Firebase-it, me koordinata të rrumbullakosura.
function pointsForFirebase(points) {
  return points.map((point) => ({
    x: Math.round(point.x * 10) / 10,
    y: Math.round(point.y * 10) / 10,
  }));
}

function createBoardSync(handlers) {
  const roomCode = getRoomCode();
  const ui = {
    code: document.querySelector('#room-code'),
    status: document.querySelector('#connection-status'),
    online: document.querySelector('#online-count'),
    copyButton: document.querySelector('#copy-link-button'),
    newBoardLink: document.querySelector('#new-board-link'),
    feedback: document.querySelector('#copy-feedback'),
  };

  function setStatus(state, text) {
    if (ui.status) {
      ui.status.dataset.state = state;
      ui.status.textContent = text;
    }
  }

  function setOnline(count) {
    if (ui.online) {
      ui.online.textContent = count === 1 ? 'Only you are here' : count + ' people are here';
    }
  }

  if (ui.code) {
    ui.code.textContent = roomCode;
  }
  if (ui.newBoardLink) {
    ui.newBoardLink.href = location.pathname + location.search; // pa kod: krijohet tabelë e re
  }

  // Kur dikush ndërron kodin në adresë, hapet ajo tabelë.
  window.addEventListener('hashchange', () => location.reload());

  if (ui.copyButton) {
    ui.copyButton.addEventListener('click', () => {
      const link = location.href;
      const done = () => {
        ui.feedback.textContent = 'Invite link copied. Send it to your team.';
      };
      const fail = () => {
        ui.feedback.textContent = 'Copy this link: ' + link;
      };
      if (navigator.clipboard) {
        navigator.clipboard.writeText(link).then(done, fail);
      } else {
        fail();
      }
    });
  }

  // ---------- Pa Firebase: tabela punon vetëm në këtë pajisje ----------
  if (!window.firebase || (!isFirebaseConfigured() && !useEmulator())) {
    setStatus('local', window.firebase ? 'Only on this device (Firebase is not set up)' : 'Only on this device (offline)');
    // Pa Firebase nuk ka kë të ftosh, prandaj këto fshihen.
    [ui.online, ui.copyButton].forEach((element) => {
      if (element) {
        element.hidden = true;
      }
    });
    let localCounter = 0;
    return {
      createStroke() {
        localCounter += 1;
        return 'local-' + String(localCounter).padStart(8, '0');
      },
      updateStroke() {},
      finishStroke() {},
      clear() {},
    };
  }

  // ---------- Me Firebase ----------
  setStatus('connecting', 'Connecting…');

  if (useEmulator()) {
    firebase.initializeApp({
      apiKey: 'demo-key',
      projectId: 'demo-whiteboard',
      databaseURL: 'https://demo-whiteboard-default-rtdb.firebaseio.com',
    });
    firebase.auth().useEmulator('http://127.0.0.1:9099');
    firebase.database().useEmulator('127.0.0.1', 9000);
  } else {
    firebase.initializeApp(window.firebaseConfig);
  }

  const db = firebase.database();
  const boardRef = db.ref('boards/' + roomCode);
  const strokesRef = boardRef.child('strokes');
  const usersRef = boardRef.child('users');

  let uid = null;
  let active = null; // viza që po e vizaton ky përdorues: { id, stroke, timer, lastSent, cancelled }

  // Çdo shkrim pret hyrjen anonime; vizatimi fillon menjëherë, edhe para lidhjes.
  // Me SESSION çdo skedë është pjesëmarrës më vete dhe hyrja harrohet kur mbyllet skeda.
  const auth = firebase.auth();
  const signedIn = auth
    .setPersistence(firebase.auth.Auth.Persistence.SESSION)
    .then(() => auth.signInAnonymously())
    .then((credential) => {
      uid = credential.user.uid;
      listen();
    });

  signedIn.catch((error) => {
    console.error('[whiteboard] Anonymous sign-in failed.', error);
    setStatus('error', 'Could not connect to Firebase');
  });

  function whenSignedIn(write) {
    signedIn.then(write).catch((error) => console.error('[whiteboard] Write failed.', error));
  }

  function onListenError(error) {
    console.error('[whiteboard] Reading the board failed.', error);
    setStatus('error', 'No access to this board');
  }

  function listen() {
    // Jehonën e vizës sonë që po vizatohet e injorojmë: versioni lokal është më i ri.
    const isOwnActive = (key) => active !== null && active.id === key;

    const upsert = (snapshot) => {
      if (!isOwnActive(snapshot.key)) {
        handlers.onStrokeChanged(snapshot.key, normalizeStroke(snapshot.val() || {}));
      }
    };

    // child_added thirret një herë për çdo vizë ekzistuese: kështu ngarkohet tabela.
    strokesRef.on('child_added', upsert, onListenError);
    // child_changed thirret disa herë në sekondë kur dikush vizaton: vizat e drejtpërdrejta.
    strokesRef.on('child_changed', upsert, onListenError);
    strokesRef.on('child_removed', (snapshot) => {
      if (isOwnActive(snapshot.key)) {
        active.cancelled = true; // dikush e pastroi tabelën gjatë vizatimit
      }
      handlers.onStrokeRemoved(snapshot.key);
    }, onListenError);

    // Prania: secili shkruan veten te users; onDisconnect e fshin kur mbyllet skeda.
    const myRef = usersRef.child(uid);
    db.ref('.info/connected').on('value', (snapshot) => {
      if (snapshot.val() !== true) {
        setStatus('connecting', 'Connecting…');
        return;
      }
      setStatus('live', 'Live');
      myRef
        .onDisconnect()
        .remove()
        .then(() => myRef.set({ joinedAt: firebase.database.ServerValue.TIMESTAMP }))
        .catch((error) => console.error('[whiteboard] Presence failed.', error));
    });

    usersRef.on('value', (snapshot) => setOnline(Math.max(snapshot.numChildren(), 1)), onListenError);
  }

  // Dërgon pikat e fundit të vizës aktive.
  function flush() {
    if (!active) {
      return;
    }
    clearTimeout(active.timer);
    active.timer = null;
    active.lastSent = performance.now();
    if (active.cancelled) {
      return;
    }
    const { id, stroke } = active;
    const points = pointsForFirebase(stroke.points);
    whenSignedIn(() => strokesRef.child(id).update({ points }));
  }

  return {
    // pointerdown: push() krijon një id që renditet sipas kohës.
    createStroke(stroke) {
      const id = strokesRef.push().key;
      active = { id, stroke, timer: null, lastSent: performance.now(), cancelled: false };
      const data = {
        tool: stroke.tool,
        color: stroke.color,
        size: Math.min(Math.max(Math.round(stroke.size * 10) / 10, 1), MAX_STROKE_SIZE),
        points: pointsForFirebase(stroke.points),
        createdAt: firebase.database.ServerValue.TIMESTAMP,
      };
      whenSignedIn(() => strokesRef.child(id).set({ ...data, userId: uid }));
      return id;
    },

    // pointermove: dërgojmë pikat më së shumti një herë në SYNC_INTERVAL_MS.
    updateStroke(id) {
      if (!active || active.id !== id || active.timer || active.cancelled) {
        return;
      }
      const wait = Math.max(0, SYNC_INTERVAL_MS - (performance.now() - active.lastSent));
      active.timer = setTimeout(flush, wait);
    },

    // pointerup: dërgojmë vizën e plotë dhe e mbyllim.
    finishStroke(id) {
      if (active && active.id === id) {
        flush();
        active = null;
      }
    },

    // Fshin të gjitha vizat për të gjithë.
    clear() {
      if (active) {
        active.cancelled = true;
        clearTimeout(active.timer);
        active = null;
      }
      whenSignedIn(() => strokesRef.remove());
    },
  };
}
