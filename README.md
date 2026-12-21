# Collaborative Whiteboard

Projekti përfundimtar për lëndën **Programimi në WWW 2026**: një website i vogël me HTML, CSS dhe JavaScript.

> **Kjo është dega `firebase-realtime`.** Këtu tabela për vizatim punon në kohë reale me Firebase. Detyra nuk kërkon backend, databazë apo hyrje, prandaj për dorëzim përdoret dega `static-html-pages` (pa Firebase). Udhëzimet janë te [Tabela në kohë reale](#tabela-në-kohë-reale-me-firebase).

## Tema dhe qëllimi

**Tema:** tabelat e bardha (whiteboard) për mësim dhe për punë në grup.

**Qëllimi:** website-i i ndihmon studentët dhe ekipet të zgjedhin shabllonin e duhur për një tabelë (brainstorming, mind map, Kanban, flowchart, retrospektivë, wireframe), jep këshilla si të mbahet një seancë e mirë dhe ofron një tabelë të thjeshtë për vizatim në shfletues. Përmbajtja e faqeve është në anglisht.

## Autorët

- Agon Selimi
- Aulon Miftari
- Enis Dapko

## Si hapet projekti

1. Shkarkoni repository-n nga GitHub (**Code → Download ZIP**) dhe hapeni arkivin, ose klonojeni me `git clone`.
2. Hapni `index.html` me dy klikime në Chrome, Edge ose Firefox.

Nuk duhet instalim, server ose lidhje me internet.

## Struktura

```text
├── index.html            ballina
├── templates.html        përmbajtja kryesore: 6 shabllone, kërkimi dhe të preferuarat
├── board.html            tabela për vizatim
├── contact.html          formulari i kontaktit
├── css/
│   ├── base.css          variablat, fontet, fokusi (të gjitha faqet)
│   ├── components.css    butonat dhe fushat e formularit (të gjitha faqet)
│   ├── layout.css        koka, menyja, panelet dhe fundi (të gjitha faqet)
│   ├── home.css          vetëm index.html
│   ├── templates.css     vetëm templates.html
│   ├── board.css         vetëm board.html
│   └── contact.css       vetëm contact.html
├── js/
│   ├── search.js         A: kërkimi (templates.html)
│   ├── contact-form.js   B: formulari (contact.html)
│   ├── favorites.js      C: të preferuarat (templates.html)
│   ├── firebase-config.js  konfigurimi i Firebase-it (board.html)
│   ├── realtime-board.js   sinkronizimi në kohë reale (board.html)
│   └── drawing-board.js    tabela për vizatim (board.html)
├── images/               ilustrimet SVG dhe logoja
├── database.rules.json   rregullat e sigurisë së databazës
├── firebase.json         konfigurimi për Firebase CLI dhe emulatorin
└── README.md
```

Çdo faqe ngarkon tre skedarët e përbashkët CSS dhe skedarin e vet, si dhe vetëm skedarët JavaScript që i duhen. Çdo faqe ka të njëjtin `header` me menu (`nav`), `main` me disa `section` dhe `footer`. Faqet përshtaten për telefon (360 px) dhe për desktop (1000 px); në desktop kartelat shfaqen në tri kolona.

## Funksionalitetet JavaScript

Secili funksionalitet është në skedarin e vet në `js/` dhe ngarkohet vetëm në faqen ku përdoret.

### A. Kërkimi sipas titullit: `initSearch()` në `js/search.js`

- Gjatë shkrimit te **Search by title** mbeten vetëm kartelat që e përmbajnë tekstin në titull (pa dallim shkronjash të mëdha e të vogla, pas `trim()`).
- Kur asnjë kartelë nuk përputhet, shfaqet mesazhi *No templates match your search*.
- Butoni **Show all** e pastron kërkimin dhe i shfaq përsëri të gjashtë kartelat.

### B. Formulari interaktiv: `initContactForm()` në `js/contact-form.js`

- Formulari ka pesë fusha: emri (`text`), email-i (`email`), tema (`select`), madhësia e ekipit (`number`) dhe mesazhi (`textarea`).
- HTML-ja kontrollon fushat e detyrueshme (`required`), formatin e email-it dhe kufijtë 1–50.
- JavaScript-i shton dy kontrolle: emri duhet të ketë të paktën 3 karaktere dhe mesazhi të paktën 10, pas `trim()`. Për të dhëna të pavlefshme shfaqet një mesazh i qartë, fusha bëhet e kuqe dhe kursori kalon te ajo.
- Dërgimi real ndalohet me `event.preventDefault()`. Për të dhëna të sakta shfaqet përmbledhja, me shënimin se është vetëm demonstrim: nuk dërgohet email dhe asgjë nuk ruhet në server.

### C. Lista e të preferuarave: `initFavorites()` në `js/favorites.js`

- **Add to favorites** e shton shabllonin te *My favorites* dhe butoni bëhet **Remove from favorites**.
- Shablloni hiqet me butonin në kartelë ose me **Remove** në listë.
- Numëruesi përditësohet pas çdo ndryshimi, mesazhi për listën bosh shfaqet kur nuk ka asnjë shabllon dhe i njëjti shabllon nuk shtohet dy herë.

### Shtesë: tabela për vizatim: `initDrawingBoard()` në `js/drawing-board.js`

Vizatim me maus, stilolaps ose gisht, gomë, zgjedhje ngjyre dhe madhësie, pastrim me konfirmim dhe shkarkim si PNG. Në këtë degë tabela ndahet me të tjerët në kohë reale (shih më poshtë). Kjo veçori nuk është pjesë e tri funksionaliteteve të vlerësuara.

## Tabela në kohë reale me Firebase

Çdo tabelë ka një kod me 6 shkronja në adresë, p.sh. `board.html#K7QF2M`. Kush e hap të njëjtën adresë, vizaton në të njëjtën tabelë:

- vizat e të tjerëve shfaqen ndërsa vizatohen (dërgohen çdo 50 ms);
- tabela ruhet në Firebase, prandaj vizatimi mbetet kur hapet përsëri e njëjta lidhje;
- **Copy invite link** e kopjon lidhjen, **New board** hap një tabelë të re;
- shihet gjendja e lidhjes (**Live**) dhe sa persona e kanë hapur tabelën;
- **Clear board** e pastron tabelën për të gjithë.

Pa Firebase (ose pa internet) tabela punon si më parë, vetëm në atë pajisje.

### Si funksionon

- `js/realtime-board.js` hyn në Firebase në mënyrë anonime dhe dëgjon `boards/{kodi}/strokes`. Me `child_added` ngarkohen vizat ekzistuese; me `child_changed` vijnë vizat që po vizatohen; me `child_removed` pastrimi.
- Çdo vizë ka veglën, ngjyrën, trashësinë dhe pikat në pikselët e kanvasit (1200 × 675), prandaj del njësoj në çdo ekran.
- `js/drawing-board.js` i mban vizat në një `Map` dhe e rivizaton tabelën sipas id-ve të Firebase-it, që renditen sipas kohës. Kështu të gjithë e shohin gomën në të njëjtin rend.
- Prania: secili shkruan veten te `boards/{kodi}/users`; `onDisconnect()` e fshin kur mbyllet skeda.
- `database.rules.json` lejon vetëm përdorues të hyrë (anonimisht), kode me 6 shkronja dhe vizat me fushat e sakta (`pen` ose `eraser`, ngjyrë `#rrggbb`, trashësi 1–300). Secili mund të shkruajë vetëm praninë e vet.

### Lidhja me një projekt Firebase

1. Në [Firebase Console](https://console.firebase.google.com/) krijoni një projekt dhe shtoni një **Web app**.
2. **Build → Realtime Database → Create database**.
3. **Build → Authentication → Sign-in method → Anonymous → Enable**.
4. Te **Realtime Database → Rules** ngjitni përmbajtjen e `database.rules.json` dhe shtypni **Publish** (ose me Firebase CLI: `firebase deploy --only database`).
5. Kopjoni vlerat e Web app-it (**Project settings → General → Your apps**) te `js/firebase-config.js`.
6. Hapeni faqen përmes një serveri, jo me dy klikime: p.sh. GitHub Pages, Firebase Hosting ose `python -m http.server` në dosjen e projektit, pastaj `http://localhost:8000/board.html`.

### Testimi pa projekt Firebase (emulatori)

Duhen Node.js dhe Java 21 ose më e re (firebase-tools 16 kërkon Java 25).

```text
npx firebase-tools@15 emulators:start --only auth,database --project demo-whiteboard
```

Pastaj hapni `http://localhost:8000/board.html?emulator=1` në dy skeda (me `python -m http.server` në një terminal tjetër). Me `?emulator=1` faqja lidhet me emulatorin në `127.0.0.1` në vend të Firebase-it të vërtetë.

## Ndarja e punës dhe commit-et

Projekti u bë në dy faza. Në fazën e parë grupi ndërtoi një tabelë në kohë reale me React dhe Firebase. Kur u publikuan kërkesat e projektit, ky version nuk i plotësonte ato (detyra kërkon HTML, CSS dhe JavaScript të thjeshtë, pa backend dhe pa React), prandaj Agoni e ribëri website-in si faqe statike.

| Pjesa | Kush | Commit-et |
|---|---|---|
| Faza 1: tabela në kohë reale me React dhe Firebase (u hoq në fazën 2) | Aulon Miftari | `c72f994`, `a6fc7dd` |
| Faza 1: siguria, kopjet rezervë dhe dhomat me ftesë në versionin React | Enis Dapko | `f6dc79c`, `555c40d` |
| Faza 2: heqja e React-it, katër faqet HTML, imazhet, CSS-i dhe JavaScript-i (A, B, C dhe tabela për vizatim) | Agon Selimi | `96e8ef0` |
| Faza 2: README | Agon Selimi | commit-i i fundit |
| Puna e përbashkët: prezantimi i projektit | Agon Selimi, Aulon Miftari dhe Enis Dapko | – |

## Burimet dhe licencat

- **Imazhet:** ilustrimet SVG në `images/` (hyrja e ballinës dhe gjashtë shabllonet) janë krijuar për këtë projekt me ndihmën e mjetit AI Claude. Logoja (`images/logo.svg`) vjen nga versioni i parë i projektit.
- **Fontet:** përdoren fontet e sistemit; nuk ngarkohet asnjë font nga interneti.
- **Kodi:** HTML-ja, CSS-i dhe JavaScript-i janë shkruar për këtë projekt me AI (shih më poshtë). Nuk është kopjuar kod nga burime të tjera.

## Deklarimi i përdorimit të AI-së

- **Mjeti:** Claude (Claude Code, Anthropic).
- **Faza 2 (versioni që dorëzohet):** është bërë tërësisht me AI, sepse kërkesat e projektit u publikuan vonë. AI-ja e analizoi projektin sipas kërkesave, e hoqi versionin React + Firebase dhe shkroi faqet HTML, ilustrimet SVG, CSS-in, JavaScript-in dhe këtë README.
- **Dega `firebase-realtime`:** tabela në kohë reale (`realtime-board.js`, ndryshimet në `drawing-board.js` dhe `board.html`, rregullat e databazës) është shkruar tërësisht me AI. U testua me Firebase Emulator në dy skeda: ngarkimi i tabelës, vizat gjatë vizatimit, goma, pastrimi për të gjithë, prania dhe rregullat që refuzojnë të dhëna të gabuara.
- **Faza 1 (versioni React + Firebase):** me sa dimë, edhe aty është përdorur AI, por nuk jemi të sigurt për cilat pjesë.
- **Çka është verifikuar:** faqet u testuan në shfletues në 360 px dhe 1000 px (pa lëvizje horizontale, kartelat në tri kolona në desktop, fokusi i dukshëm me Tab). U provuan kërkimi, formulari me të dhëna të sakta dhe të gabuara, lista e të preferuarave dhe tabela për vizatim.
