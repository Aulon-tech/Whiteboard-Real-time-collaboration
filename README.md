# Collaborative Whiteboard

Projekti përfundimtar për lëndën **Programimi në WWW 2026**: një website i vogël me HTML, CSS dhe JavaScript.

## Tema dhe qëllimi

**Tema:** tabelat e bardha (whiteboard) për mësim dhe për punë në grup.

**Qëllimi:** website-i u ndihmon studentëve dhe ekipeve të zgjedhin shabllonin e duhur për një tabelë: brainstorming, mind map, Kanban, flowchart, retrospektivë ose wireframe. Ai jep këshilla si të mbahet një seancë e mirë dhe ofron një tabelë për vizatim në shfletues. Çdo shabllon mund të hapet direkt në tabelë, dhe me Firebase (opsionale) disa persona mund të vizatojnë në të njëjtën tabelë në kohë reale. Përmbajtja e faqeve është në anglisht.

## Autorët

- Agon Selimi
- Aulon Miftari
- Enis Dapko

## Si hapet projekti

1. Shkarkoni repository-n nga GitHub (**Code → Download ZIP**) dhe hapeni arkivin, ose klonojeni me `git clone`.
2. Hapni `index.html` me dy klikime në Chrome, Edge ose Firefox.

Nuk duhet instalim as server. Të gjitha faqet, kërkimi, formulari, të preferuarat dhe tabela për vizatim punojnë edhe pa internet. Vetëm mënyra **në kohë reale** e tabelës ka nevojë për internet dhe për konfigurimin e Firebase (shih më poshtë).

## Struktura

```text
├── index.html              ballina
├── templates.html          përmbajtja kryesore: 6 shabllone, kërkimi dhe të preferuarat
├── board.html              tabela për vizatim, me shabllone dhe me mënyrën në kohë reale
├── contact.html            formulari i kontaktit
├── database.rules.json     rregullat e Firebase Realtime Database (për mënyrën në kohë reale)
├── css/
│   ├── base.css            variablat, fontet, fokusi (të gjitha faqet)
│   ├── components.css      butonat dhe fushat e formularit (të gjitha faqet)
│   ├── layout.css          koka, menyja, panelet dhe fundi (të gjitha faqet)
│   ├── home.css            vetëm index.html
│   ├── templates.css       vetëm templates.html
│   ├── board.css           vetëm board.html
│   └── contact.css         vetëm contact.html
├── js/
│   ├── search.js           A: kërkimi (templates.html)
│   ├── contact-form.js     B: formulari (contact.html)
│   ├── favorites.js        C: të preferuarat (templates.html)
│   ├── board-templates.js  vizatimi i 6 shablloneve në kanvas (board.html)
│   ├── firebase-config.js  konfigurimi i Firebase; null = vetëm lokalisht (board.html)
│   ├── board-sync.js       sinkronizimi në kohë reale me Firebase (board.html)
│   └── drawing-board.js    tabela për vizatim (board.html)
├── images/                 ilustrimet SVG dhe logoja
└── README.md
```

Çdo faqe ngarkon tre skedarët e përbashkët CSS dhe skedarin e vet, si dhe vetëm skedarët JavaScript që i duhen. Çdo faqe ka të njëjtin `header` me menu (`nav`), `main` me disa `section` dhe `footer`. Faqet përshtaten për telefon (360 px) dhe për desktop (1000 px). Në desktop kartelat shfaqen në tri kolona.

## Funksionalitetet JavaScript

Secili funksionalitet është në skedarin e vet në `js/` dhe ngarkohet vetëm në faqen ku përdoret.

### A. Kërkimi sipas titullit: `initSearch()` në `js/search.js`

- Gjatë shkrimit te **Search by title** mbeten vetëm kartelat që e përmbajnë tekstin në titull. Nuk ka dallim mes shkronjave të mëdha e të vogla, dhe teksti kalon nga `trim()`.
- Kur asnjë kartelë nuk përputhet, shfaqet mesazhi *No templates match your search*.
- Butoni **Show all** e pastron kërkimin dhe i shfaq përsëri të gjashtë kartelat.

### B. Formulari interaktiv: `initContactForm()` në `js/contact-form.js`

- Formulari ka pesë fusha: emri (`text`), email-i (`email`), tema (`select`), madhësia e ekipit (`number`) dhe mesazhi (`textarea`).
- HTML-ja kontrollon fushat e detyrueshme (`required`), formatin e email-it dhe kufijtë 1–50.
- JavaScript-i shton dy kontrolle pas `trim()`: emri duhet të ketë të paktën 3 karaktere dhe mesazhi të paktën 10. Për të dhëna të pavlefshme shfaqet një mesazh i qartë, fusha bëhet e kuqe dhe kursori kalon te ajo.
- Dërgimi real ndalohet me `event.preventDefault()`. Për të dhëna të sakta shfaqet përmbledhja, me shënimin se është vetëm demonstrim: nuk dërgohet email dhe asgjë nuk ruhet në server.

### C. Lista e të preferuarave: `initFavorites()` në `js/favorites.js`

- **Add to favorites** e shton shabllonin te *My favorites*, dhe butoni bëhet **Remove from favorites**.
- Shablloni hiqet me butonin në kartelë ose me **Remove** në listë. Çdo shabllon në listë ka edhe lidhjen **Use on board**.
- Të preferuarat ruhen në `localStorage` dhe kthehen kur rihapet faqja në të njëjtin shfletues.
- Numëruesi përditësohet pas çdo ndryshimi. Kur lista është bosh shfaqet një mesazh, dhe i njëjti shabllon nuk shtohet dy herë.

### Shtesë: tabela për vizatim: `initDrawingBoard()` në `js/drawing-board.js`

Tabela ka:
- vizatim me maus, stilolaps ose gisht;
- gomë, zgjedhje ngjyre dhe madhësie;
- vegla **Text**: klikoni në tabelë, shkruani me tastierë dhe shtypni `Enter` (`Escape` anulon). Teksti merr ngjyrën dhe madhësinë e zgjedhur;
- zgjedhje shablloni;
- shtim, lëvizje dhe fshirje të shënimeve tekstuale;
- kthim dhe përsëritje të veprimeve me **Undo/Redo**, `Ctrl+Z` dhe `Ctrl+Y`;
- ruajtje automatike në shfletues kur tabela punon lokalisht;
- pastrim me konfirmim dhe shkarkim si PNG, bashkë me shënimet.

Çdo vijë ruhet në një `Map` (`id → { tool, color, size, width, points }`). Kështu tabela mund të rivizatohet e tëra kur ndryshon shablloni ose kur vjen një vijë nga dikush tjetër. Kjo veçori nuk është pjesë e tri funksionaliteteve të vlerësuara.

## Përdorimi i shablloneve në tabelë

Shabllonet nuk shërbejnë vetëm për t'u lexuar: secili hapet në tabelë si strukturë e gatshme, dhe sipër saj vizatoni me stilolaps.

1. Te faqja **Templates**, shtypni **Use on board** në kartelën e shabllonit, ose te lista *My favorites*.
2. Hapet `board.html?template=kanban` (për shembull). Tabela e vizaton strukturën e shabllonit me ngjyra të lehta.
3. Vizatoni sipër: shkruani idetë, lëvizni detyrat, shtoni shigjeta.
4. Te **Tools → Template** mund ta ndërroni shabllonin në çdo kohë. Vizatimi juaj mbetet, sepse vijat rivizatohen sipër shabllonit të ri.
5. **Download PNG** e ruan tabelën bashkë me shabllonin.

| Shablloni | Çfarë vizatohet në tabelë |
|---|---|
| Brainstorming | pyetja kryesore në mes dhe 8 "shënime" për ide përreth |
| Mind map | tema kryesore, 4 nëntema me degë të lakuara dhe degë më të vogla për detajet |
| Kanban board | tri kolona: *To do*, *Doing*, *Done* |
| Flowchart | Start → Step → Decision? me degët *Yes* dhe *No* |
| Retrospective | tri kolona: *Went well*, *To improve*, *Try next time* |
| Wireframe | korniza e faqes me kokë, menu, imazh, rreshta teksti dhe tri kartela |

Shabllonet vizatohen me Canvas API (`fillRect`, `arcTo`, `lineTo`, `fillText`) te `js/board-templates.js`. Nuk përdoren imazhe.

## Tabela në kohë reale me Firebase (opsionale)

Nëse `js/firebase-config.js` ka konfigurimin e një projekti Firebase, tabela lidhet me **Firebase Realtime Database**. Kështu çdo person që hap të njëjtën lidhje e sheh vizatimin e të tjerëve **ndërsa vizatohet**. Pa konfigurim ose pa SDK të Firebase, tabela punon lokalisht, ruhet në shfletues dhe shfaq *Local mode*. Shënimet dhe vijat sinkronizohen kur dhoma lidhet me Firebase.

### Si funksionon

- **Dhoma:** kur hapet `board.html`, krijohet një kod dhome me 6 karaktere, p.sh. `board.html?room=872FXG`. Butoni **Copy invite link** e kopjon këtë lidhje. Kushdo që e hap hyn në të njëjtën dhomë.
- **Hyrja:** çdo vizitor hyn në mënyrë anonime në Firebase (Anonymous Authentication). Rregullat e databazës i lejojnë vetëm përdoruesit e identifikuar.
- **Të dhënat:**
  - `boards/{ROOM}/strokes/{strokeId}` = `{ userId, tool, color, size, width, points: [{x, y}], createdAt }`. Teksti ruhet si vijë me `tool: 'text'`, fushën `text` dhe një pikë të vetme për pozicionin; prandaj Undo/Redo, Clear dhe PNG punojnë njësoj edhe për të.
  - `boards/{ROOM}/notes/{noteId}` = `{ userId, text, x, y, createdAt }`.
  - `boards/{ROOM}/meta/template` = id e shabllonit.
- **Vizatimi:**
  - `pointerdown` krijon vijën me `push()`.
  - Gjatë `pointermove` pikat dërgohen më së shumti një herë në 50 ms.
  - `pointerup` dërgon pikat përfundimtare.
- **Dëgjimi:** klientët e tjerë marrin `child_added`, `child_changed` dhe `child_removed` dhe e rivizatojnë tabelën.
  - Kur hapet një dhomë ekzistuese, `child_added` thirret për çdo vijë që ka. Kështu tabela ngarkohet e plotë.
  - Shablloni, shënimet tekstuale dhe **Clear board** sinkronizohen gjithashtu për të gjithë.
- **Ruajtja lokale:** pa Firebase, vijat, shablloni dhe shënimet ruhen automatikisht në shfletues. **Undo/Redo** funksionon edhe për vijat, shënimet, shabllonin dhe pastrimin e tabelës.
- **Koordinatat:** ruhen në pikselët e kanvasit (1200 × 675), prandaj vizatimi duket njësoj në çdo madhësi ekrani.
- **Mënyra lokale:** `createBoardSync()` te `js/board-sync.js` kthen `null` kur mungon konfigurimi ose SDK-ja. Atëherë tabela punon vetëm lokalisht.

SDK-ja e Firebase (versioni *compat* 10.14.1) ngarkohet nga `gstatic.com` me `<script>` të zakonshëm. Prandaj nuk duhet `npm`, bundler ose server, dhe faqja hapet edhe me dy klikime.

### Konfigurimi hap pas hapi

1. Hapni [Firebase Console](https://console.firebase.google.com/) dhe krijoni një projekt, ose përdorni projektin ekzistues të grupit.
2. **Build → Realtime Database → Create Database**. Zgjidhni lokacionin dhe filloni në *locked mode*.
3. **Build → Authentication → Get started → Sign-in method** dhe aktivizoni **Anonymous**.
4. Te **Realtime Database → Rules**, ngjitni përmbajtjen e `database.rules.json` dhe shtypni **Publish**. Publikojini përsëri këto rregulla sa herë që ndryshon skedari. Rregullat:
   - lejojnë leximin dhe shkrimin vetëm për përdoruesit e identifikuar;
   - lejojnë vetëm kodet e dhomave me 6 karaktere;
   - kontrollojnë formën, madhësinë dhe koordinatat e vijave, si dhe tekstin dhe pozicionin e shënimeve.
5. Te **Project settings → General → Your apps**, shtoni një **Web app** (`</>`) dhe kopjoni objektin `firebaseConfig`. Duhet të ketë edhe `databaseURL`.
6. Hapni `js/firebase-config.js` dhe zëvendësoni `window.FIREBASE_CONFIG = null;` me:

   ```js
   window.FIREBASE_CONFIG = {
     apiKey: '...',
     authDomain: '...',
     databaseURL: 'https://...firebasedatabase.app',
     projectId: '...',
     storageBucket: '...',
     messagingSenderId: '...',
     appId: '...',
   };
   ```

   Konfigurimi i një web app-i të Firebase nuk është fjalëkalim: ai gjithmonë shihet në shfletues. Databaza mbrohet nga rregullat e hapit 4.

### Testimi me dy dritare

1. Hapni `board.html`. Te **Tools** duhet të shfaqet pika e gjelbër dhe *Live room ABC123*.
2. Shtypni **Copy invite link** dhe hapeni lidhjen në një dritare tjetër, në një shfletues tjetër ose në telefon.
3. Vizatoni në njërën dritare: vija shfaqet në tjetrën ndërsa vizatohet.
4. Shkruani një tekst me veglën **Text**, shtoni ose lëvizni një shënim, zgjidhni një shabllon ose shtypni **Clear board**: ndryshimi shihet në të dyja dritaret.
5. Mbylleni njërën dritare dhe hapeni përsëri lidhjen: vizatimi është ende aty.

## Ndarja e punës dhe commit-et

Projekti u bë në tri faza:
1. Grupi ndërtoi një tabelë në kohë reale me React dhe Firebase.
2. Agoni e ribëri website-in si faqe statike me HTML, CSS dhe JavaScript.
3. Shabllonet u bënë të përdorshme në tabelë, dhe mënyra në kohë reale u kthye si opsion me Firebase, pa React dhe pa build.

| Pjesa | Kush | Commit-et |
|---|---|---|
| Faza 1: tabela në kohë reale me React dhe Firebase (u hoq në fazën 2) | Aulon Miftari | `c72f994`, `a6fc7dd` |
| Faza 1: siguria, kopjet rezervë dhe dhomat me ftesë në versionin React | Enis Dapko | `f6dc79c`, `555c40d` |
| Faza 2: heqja e React-it, katër faqet HTML, imazhet, CSS-i dhe JavaScript-i (A, B, C dhe tabela për vizatim) | Agon Selimi | `96e8ef0` |
| Faza 2: README | Agon Selimi | `927641b` |
| Faza 3: shabllonet në tabelë (**Use on board**), tabela në kohë reale me Firebase dhe ky README | Aulon Miftari | `bdcbe83` |
| Puna e përbashkët: prezantimi i projektit | Agon Selimi, Aulon Miftari dhe Enis Dapko | – |

## Burimet dhe licencat

- **Imazhet:** ilustrimet SVG në `images/` (hyrja e ballinës dhe gjashtë shabllonet) janë krijuar për këtë projekt me ndihmën e mjetit AI Claude. Logoja (`images/logo.svg`) vjen nga versioni i parë i projektit.
- **Fontet:** përdoren fontet e sistemit; nuk ngarkohet asnjë font nga interneti.
- **Firebase JavaScript SDK** (vetëm për mënyrën në kohë reale): ngarkohet nga `https://www.gstatic.com/firebasejs/`, licenca Apache 2.0 (Google).
- **Kodi:** HTML-ja, CSS-i dhe JavaScript-i janë shkruar për këtë projekt, pjesërisht me ndihmën e AI-së (shih më poshtë). Nuk është kopjuar kod nga burime të tjera. Thirrjet e Firebase ndjekin dokumentacionin zyrtar të Firebase Realtime Database.

## Deklarimi i përdorimit të AI-së

Projekti është bërë pjesërisht me ndihmën e AI-së. Grupi zgjodhi temën dhe funksionalitetet, vendosi për strukturën e faqeve, i testoi të gjitha funksionet dhe i rishikoi ndryshimet.

- **Mjeti:** Claude (Claude Code, Anthropic).
- **Faza 2:** AI-ja u përdor për:
  - kontrollin e projektit sipas kërkesave;
  - kalimin nga versioni React + Firebase në faqe statike;
  - shkrimin e faqeve HTML, ilustrimeve SVG, CSS-it, JavaScript-it dhe README-së.
- **Faza 3:** AI-ja u përdor për:
  - vizatimin e shablloneve në kanvas (`js/board-templates.js`);
  - butonat **Use on board**;
  - sinkronizimin me Firebase (`js/board-sync.js`, `js/firebase-config.js`, `database.rules.json`);
  - ndryshimet te `js/drawing-board.js`;
  - këtë README.
- **Faza 1 (versioni React + Firebase):** me sa dimë, edhe aty është përdorur AI, por nuk jemi të sigurt për cilat pjesë.
- **Çka është verifikuar:**
  - Faqet u testuan në shfletues në 360 px dhe 1000 px: pa lëvizje horizontale, kartelat në tri kolona në desktop, fokusi i dukshëm me Tab.
  - U provuan kërkimi, formulari me të dhëna të sakta dhe të gabuara, lista e të preferuarave dhe të gjashtë shabllonet në tabelë.
  - Mënyra në kohë reale u provua me dy skeda në të njëjtën dhomë:
    - vija shfaqej te skeda tjetër ndërsa vizatohej;
    - shablloni dhe **Clear board** u sinkronizuan;
    - pas rihapjes, vizatimi u ngarkua nga databaza.
