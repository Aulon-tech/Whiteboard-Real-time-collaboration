# Si funksionon aplikacioni: shpjegim për prezantim

## 1. Ideja

Një tabelë e bardhë e përbashkët në shfletues. Çdo dhomë ka një kod 6-shkronjësh (p.sh. `K7QF2M`).
Kushdo që e hap `/board/K7QF2M` sheh të njëjtën tabelë dhe vizatimet e të tjerëve në kohë reale.

## 2. Arkitektura

```
 Shfletuesi A (React)                Firebase Realtime Database               Shfletuesi B (React)
 ┌──────────────────┐                ┌─────────────────────────┐                ┌──────────────────┐
 │ Canvas (Pointer  │  push/update   │ boards/{roomId}/        │  onChildAdded  │ Canvas           │
 │ Events)          │ ─────────────► │   strokes/{strokeId}    │ ─────────────► │ (rivizatim)      │
 │ useBoard         │ ◄───────────── │   users/{userId}        │ ◄───────────── │ useBoard         │
 │ usePresence      │  onChild...    │   meta/lastClear        │  push/update   │ usePresence      │
 └──────────────────┘                └─────────────────────────┘                └──────────────────┘
```

- **Nuk ka server tonin.** Klientët (React) lidhen direkt me Firebase Realtime Database përmes
  WebSocket. Firebase ruan të dhënat dhe ua dërgon ndryshimet të gjithë klientëve që dëgjojnë.
- **Frontend:** React + Vite. Kodi është i ndarë në:
  - **pages/**: `Home` (emri, krijo ose bashkohu) dhe `Board` (ekrani i tabelës);
  - **components/**: pjesët vizuale (`Canvas`, `Toolbar`, `TopBar`, `UserAvatars`, `Toast`, `Modal`);
  - **hooks/**: logjika e Firebase (`useBoard` për vijat, `usePresence` për përdoruesit online);
  - **utils/**: funksione të pastra (`draw.js` për vizatimin, `id.js` për ID-të).

## 3. Modeli i të dhënave

Realtime Database është një pemë e madhe JSON:

```
boards/{roomId}/strokes/{strokeId} = { userId, tool, color, size, points: [{x,y}, ...], createdAt, text? }
boards/{roomId}/users/{userId}     = { name, color, joinedAt }
boards/{roomId}/cursors/{userId}   = { x, y, name, color }
```

Çdo element në tabelë përdor të njëjtën strukturë, dhe ndryshon vetëm `tool`:

- **pen / eraser**: shumë pika (vija e lirë);
- **line / arrow / rect / ellipse**: vetëm **2 pika**, fillimi dhe fundi i tërheqjes. Forma llogaritet
  nga këto dy pika gjatë vizatimit (p.sh. elipsi ka qendër në mes të tyre);
- **text**: 1 pikë (këndi lart-majtas) dhe fusha `text`.

Falë kësaj strukture, sinkronizimi, Undo/Redo dhe goma punojnë njësoj për të gjitha llojet.

Çdo vijë (stroke) është një nyje më vete. Kështu mund të shtohet, ndryshohet ose fshihet
një vijë pa prekur të tjerat. Kjo e bën të lehtë edhe Undo-n: fshihet vetëm nyja e asaj vije.

## 4. Rrjedha e të dhënave kur vizaton

1. **pointerdown**: krijohet një vijë e re me `push()`. Firebase gjeneron një ID unike që
   renditet sipas kohës. Vija shtohet menjëherë edhe lokalisht, në një `Map`.
2. **pointermove**: pikat e reja shtohen lokalisht dhe vizatohen menjëherë. Te Firebase ato
   dërgohen me `update()` **më së shumti një herë në 40 ms** (throttling), rreth 25 përditësime
   në sekondë. Kështu nuk e mbingarkojmë rrjetin, por lëvizja duket ende e rrjedhshme.
3. **pointerup**: bëhet një `update()` përfundimtar me të gjitha pikat.

Te klientët e tjerë:

- `onChildAdded`: vjen një vijë e re, që shtohet në `Map` dhe rivizatohet.
- `onChildChanged`: vija po zgjatet. Kjo ndodh rreth çdo 40 ms, prandaj vija shihet **live**.
- `onChildRemoved`: vija u fshi (Undo ose Clear) dhe hiqet nga `Map`.

**Ruajtja (persistence):** kur hap një dhomë, `onChildAdded` thirret një herë për **çdo vijë
ekzistuese**. Prandaj e njëjta logjikë që merr vijat e reja ngarkon edhe historinë e tabelës.

**Format** ndjekin të njëjtën rrjedhë. Në pointerdown krijohen me 2 pika të njëjta, dhe në
pointermove ndryshon vetëm pika e dytë (me të njëjtin throttling 40 ms). Kështu të tjerët e shohin
drejtkëndëshin të rritet live. Me **Shift** pika e dytë kufizohet: katror/rreth ose kënd me hapa 45°.

**Teksti** shkruhet në një `<textarea>` që vendoset mbi kanvas në pozicionin e klikimit. Me Enter
teksti ruhet me një `set()` të vetëm, dhe pastaj vizatohet në kanvas me `fillText`. Madhësia e
fontit dhe lartësia e rreshtit janë të njëjta në editor dhe në kanvas, që teksti të mos lëvizë pasi ruhet.

## 5. Kanvasi

- **Hapësirë virtuale 1920×1080.** Të gjitha koordinatat ruhen në këtë sistem, jo në pikselët e
  ekranit. Tabela shkallëzohet që të përshtatet në ekran, prandaj vizatimi duket njësoj në laptop
  dhe në telefon.
- **devicePixelRatio:** në ekranet "Retina" kanvasi ka më shumë piksele reale, që vijat të jenë të mprehta.
- **Dy shtresa:** shtresa e poshtme ka rrjetin me pika, ajo e sipërme vijat. Goma përdor
  `globalCompositeOperation = "destination-out"`, që hap "vrima" të tejdukshme vetëm në shtresën e
  vijave. Kështu rrjeti me pika nuk fshihet kurrë.
- **Vija të buta:** `lineCap/lineJoin = "round"` dhe kurba kuadratike (`quadraticCurveTo`) përmes
  mesit të pikave fqinje, në vend të segmenteve të drejta.
- **Performanca:** vijat mbahen në një `Map` brenda një `useRef`, jo në state të React. Kështu React
  nuk rirenderon për çdo pikë. Rivizatimet bashkohen me `requestAnimationFrame`, më së shumti
  një herë për frame.
- **Pointer Events** + `touch-action: none` sigurojnë që mausi, stilolapsi dhe gishti të punojnë njësoj.

## 6. Prania (kush është online)

- Kur hyn në dhomë, përdoruesi shkruan veten te `boards/{roomId}/users/{userId}`.
- `onDisconnect().remove()` i thotë **serverit të Firebase**: "nëse kjo lidhje bie, fshije këtë nyje".
  Pra edhe nëse mbyllet skeda ose bie interneti, përdoruesi hiqet automatikisht nga lista.
- Duke dëgjuar `.info/connected`, përdoruesi rishkruhet automatikisht pas një rilidhjeje.
- Çdo klient dëgjon `users/` me `onValue` dhe vizaton avatarët. Ngjyra e avatarit del nga
  `userId`, prandaj i njëjti person ka gjithmonë të njëjtën ngjyrë.

## 7. Kursorët live

- Kur lëviz mausin mbi tabelë, pozicioni (në koordinatat 1920×1080) shkruhet te
  `cursors/{userId}`, **më së shumti një herë në 50 ms** (~20 herë në sekondë).
- Të tjerët e dëgjojnë `cursors/` me `onValue` dhe vizatojnë një shigjetë me emrin dhe ngjyrën tënde.
  Një tranzicion CSS prej 90 ms e lëmon lëvizjen mes dy përditësimeve.
- Kur mausi del nga tabela, kursori fshihet. `onDisconnect().remove()` e fshin edhe kur mbyllet skeda.
- Kursorët mbahen veçmas nga vijat, sepse ndryshojnë shumë shpesh dhe nuk duhet të ruhen.

## 8. Funksionet e tjera

- **Undo:** gjen elementin e fundit me `userId` tënd dhe e fshin me `remove()`. Fshihet vetëm i yti,
  jo i të tjerëve. Elementi i fshirë ruhet në një **stack Redo** lokal.
- **Redo:** merr elementin e fundit nga stack-u dhe e krijon përsëri me `push()`. Çdo vizatim i ri
  e pastron stack-un, si në çdo editor.
- **Clear board:** pas konfirmimit fshihet e gjithë nyja `strokes/`, dhe të gjithë marrin `onChildRemoved`.
  Shkruhet edhe `meta/lastClear`, që të tjerët të marrin njoftimin "X cleared the board".
- **Export PNG:** vijat rivizatohen në një kanvas jashtë ekranit 1920×1080 me sfond të bardhë dhe shkarkohen.
- **Identiteti:** `userId` i rastësishëm dhe emri ruhen në `localStorage`, pa login.

## 9. Pse Firebase Realtime Database?

- Sinkronizim në kohë reale "out of the box" përmes WebSocket, pa shkruar server.
- Ngjarjet `onChildAdded/Changed/Removed` përputhen drejtpërdrejt me "vijë e re / vijë po zgjatet / vijë u fshi".
- `onDisconnect()` zgjidh problemin e prezencës pa asnjë logjikë shtesë.
- Kompromisi: siguria varet nga **Security Rules**, sepse klientët flasin direkt me databazën.

## 10. Kufizimet dhe zgjerimet e mundshme

- Nuk ka autentikim. Kushdo me kodin mund të vizatojë (zgjidhja: Firebase Auth + rregulla sipas `auth.uid`).
- Gjatë një vije, i gjithë vargu i pikave dërgohet në çdo `update()`. Për vija shumë të gjata
  mund të dërgoheshin vetëm pikat e reja.
- Zgjerime: zoom/pan, zgjedhja dhe lëvizja e elementeve, ngjyrë mbushjeje për format, chat.
