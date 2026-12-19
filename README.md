# Real-Time Collaborative Whiteboard

Një tabelë e bardhë (whiteboard) ku disa persona vizatojnë njëkohësisht në kohë reale.
Ndërtuar me **React + Vite** dhe **Firebase Realtime Database** (pa backend tjetër).

**Funksionet:**

- stilolaps dhe gomë, 8 ngjyra, madhësi 2–30 px;
- **forma**: vijë, shigjetë, drejtkëndësh, elips (me Shift: katror, rreth ose kënde 45°);
- **tekst** direkt në tabelë;
- **Undo / Redo** për veprimet e tua (Ctrl+Z, Ctrl+Y);
- **kursorët live** të përdoruesve të tjerë, me emër dhe ngjyrë;
- fshirje e tabelës për të gjithë (me konfirmim), lidhje ftese ("Copy link") dhe dhoma vetëm me ftesë;
- lista e përdoruesve online dhe eksport si PNG;
- vizatimet shfaqen live ndërsa vizatohen dhe tabela ruhet (kur e hap prapë, vizatimet janë aty);
- kopje rezervë JSON: shkarko/importo vizatimet pa e fshirë përmbajtjen aktuale;
- zmadhim dhe lëvizje në kanavacë, me kontrolle për maus dhe prekje;
- njoftim kur bie lidhja; Realtime Database i dërgon ndryshimet në pritje pasi lidhja rikthehet (përderisa skeda mbetet hapur).

> Si funksionon aplikacioni (arkitektura, rrjedha e të dhënave, sinkronizimi në kohë reale) e ke
> të shpjeguar në [PREZANTIMI.md](PREZANTIMI.md).

---

## Kërkesat

- **Node.js 18+** (rekomandohet 20 ose 22): `node -v`
- Një llogari Google për [Firebase Console](https://console.firebase.google.com)

---

## Konfigurimi hap pas hapi

### 1. Krijo projektin në Firebase

1. Hap <https://console.firebase.google.com> dhe kliko **Create a project** (ose *Add project*).
2. Jepi një emër, p.sh. `whiteboard-uni`, dhe kliko **Continue**.
3. Google Analytics nuk duhet për këtë projekt, prandaj mund ta çaktivizosh. Pastaj kliko **Create project**.

### 2. Krijo Realtime Database në *test mode*

1. Në menunë majtas: **Build → Realtime Database** dhe kliko **Create Database**.
2. Zgjidh lokacionin (p.sh. **Belgium (europe-west1)**, më afër Kosovës) dhe kliko **Next**.
3. Zgjidh **Start in test mode** dhe kliko **Enable**.
4. Në skedën **Data** do të shohësh URL-në e databazës, p.sh.
   `https://whiteboard-uni-default-rtdb.europe-west1.firebasedatabase.app`. Do të të duhet më poshtë.

### 3. Aktivizo Anonymous Authentication

1. Në Firebase Console hap **Build → Authentication → Sign-in method**.
2. Aktivizo ofruesin **Anonymous** dhe ruaje.

Aplikacioni i identifikon përdoruesit në Firebase automatikisht pa kërkuar regjistrim. Kjo bën që rregullat e databazës të refuzojnë klientët e paautentikuar. Kodi i dhomës prapë shërben si ftesë; kushdo që e merr lidhjen mund të hyjë.

### 4. Dhomë vetëm me ftesë

Në faqen kryesore zgjidh **Create invite-only board**. Ajo hap një tabelë me link ftese sekret. Dhomat e zakonshme vazhdojnë të hapen me kodin ekzistues; dhomat vetëm me ftesë kërkojnë linkun e plotë. Kushdo që e merr linkun mund ta përcjellë, prandaj mos e posto publikisht. Për të ndarë qasjen, shtyp **Copy link** dhe dërgoje linkun e plotë.

### 5. Rregullat e databazës (Rules)

*Test mode* lejon çdo lexim e shkrim, por skadon pas 30 ditësh. Për këtë projekt përdor
rregullat nga skedari [`database.rules.json`](database.rules.json). Ato lejojnë vetëm
nyjet e tabelave me kod publik 6-shkronjësh ose me çelës privat të ftesës 32-shifror dhe kontrollojnë formën e vijave:

1. Te **Realtime Database → Rules**, fshi përmbajtjen ekzistuese.
2. Ngjit këtë:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "boards": {
      "$roomId": {
        ".read": "auth != null && $roomId.matches(/^([A-Z0-9]{6}|[a-f0-9]{32})$/)",
        "strokes": {
          ".write": "auth != null && $roomId.matches(/^([A-Z0-9]{6}|[a-f0-9]{32})$/)",
          "$strokeId": {
            ".validate": "newData.hasChildren(['userId', 'tool', 'size', 'points'])",
            "tool": { ".validate": "newData.isString() && newData.val().matches(/^(pen|eraser|line|arrow|rect|ellipse|text)$/)" },
            "size": { ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 40" },
            "text": { ".validate": "newData.isString() && newData.val().length <= 500" }
          }
        },
        "users": {
          "$userId": {
            ".write": "auth != null && $roomId.matches(/^([A-Z0-9]{6}|[a-f0-9]{32})$/)",
            ".validate": "!newData.exists() || newData.hasChildren(['name', 'color'])"
          }
        },
        "cursors": {
          "$userId": {
            ".write": "auth != null && $roomId.matches(/^([A-Z0-9]{6}|[a-f0-9]{32})$/)",
            ".validate": "!newData.exists() || (newData.child('x').isNumber() && newData.child('y').isNumber())"
          }
        },
        "meta": {
          ".write": "auth != null && $roomId.matches(/^([A-Z0-9]{6}|[a-f0-9]{32})$/)"
        }
      }
    }
  }
}
```

5. Kliko **Publish**.

### 6. Regjistro një Web App dhe plotëso `.env`

1. Kliko ikonën ⚙️ pranë **Project Overview → Project settings**.
2. Te **Your apps** kliko ikonën **Web** (`</>`), jepi një emër (p.sh. `whiteboard-web`) dhe kliko
   **Register app**. Firebase Hosting nuk duhet.
3. Do të shfaqet objekti `firebaseConfig`. Në dosjen e projektit kopjo skedarin shembull:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Hap `.env` dhe vendos vlerat nga `firebaseConfig`:

   | `firebaseConfig`    | `.env`                              |
   | ------------------- | ----------------------------------- |
   | `apiKey`            | `VITE_FIREBASE_API_KEY`             |
   | `authDomain`        | `VITE_FIREBASE_AUTH_DOMAIN`         |
   | `databaseURL`       | `VITE_FIREBASE_DATABASE_URL`        |
   | `projectId`         | `VITE_FIREBASE_PROJECT_ID`          |
   | `storageBucket`     | `VITE_FIREBASE_STORAGE_BUCKET`      |
   | `messagingSenderId` | `VITE_FIREBASE_MESSAGING_SENDER_ID` |
   | `appId`             | `VITE_FIREBASE_APP_ID`              |

   Nëse `databaseURL` nuk del në config, merre URL-në nga skeda **Data** e Realtime Database (hapi 2.4).
   Mos vendos thonjëza ose hapësira rreth vlerave.

> Pa `.env` aplikacioni hapet në **Local mode**: mund të vizatosh, por asgjë nuk sinkronizohet.
> Një shirit i verdhë sipër tabelës ta kujton këtë.

### 7. Backup i tabelës

- **Download JSON backup** shkarkon vizatimet e dhomës në skedar JSON.
- **Import JSON backup** shton vizatimet nga një kopje rezervë në tabelën aktuale; nuk e fshin përmbajtjen ekzistuese.
- Importi pranon kopje të këtij aplikacioni deri në 5 MB.

### 8. Zmadhimi, lëvizja dhe telefoni

- **+ / −** zmadhojnë ose zvogëlojnë tabelën; **Reset view** kthen madhësinë dhe pozicionin fillestar.
- Zgjidh ikonën e dorës dhe tërhiq për ta lëvizur tabelën. Në kompjuter mund ta zmadhosh edhe me rrotën e mausit.
- Në telefon veglat kanë zona më të mëdha për prekje; aktivizo dorën para se ta tërheqësh tabelën.

### 9. Instalo dhe nise

```powershell
npm install
```

```powershell
npm run dev
```

Hape <http://localhost:5173>. Nëse e ndryshon `.env` ndërsa serveri punon, ndale (Ctrl+C) dhe nise përsëri.

Për build të produksionit:

```powershell
npm run build
```

```powershell
npm run preview
```

### 10. Testo me dy dritare

ID-ja e përdoruesit ruhet në `localStorage`, që ndahet mes të gjitha dritareve normale të të njëjtit shfletues.
Prandaj, që të duken si **dy persona të ndryshëm**, përdor:

- një dritare normale dhe një dritare **Incognito/InPrivate** (Ctrl+Shift+N në Chrome, Ctrl+Shift+P në Edge), ose
- dy shfletues të ndryshëm (p.sh. Chrome dhe Edge), ose një telefon në të njëjtin rrjet Wi-Fi.

Hapat:

1. Në dritaren 1 shkruaj një emër dhe kliko **Create new board**.
2. Kliko **Copy link** (del njoftimi *Link copied*).
3. Në dritaren 2 ngjite lidhjen, ose shkruaj kodin te **Join**, dhe zgjidh një emër tjetër.
   Në dritaren 1 del *"Emri joined"* dhe avatari i ri shfaqet lart djathtas.
4. Vizato në njërën dritare: vija shfaqet në tjetrën **ndërsa po e vizaton**, jo vetëm kur e lëshon mausin.
5. Lëviz mausin: në dritaren tjetër duket kursori yt me emrin tënd.
6. Provo format (`R`, `O`, `L`, `A`), tekstin (`T`), gomën (`E`), Undo/Redo (`Ctrl+Z` / `Ctrl+Y`),
   **Clear board** (fshihet te të dy) dhe eksportin PNG.
7. Mbylle dhe rihape dhomën: vizatimet janë ende aty, sepse ruhen në Firebase.
8. Mbyll njërën dritare: pas pak sekondash avatari i saj zhduket nga lista (`onDisconnect`).

Testimi në telefon: `npm run dev -- --host` dhe hap adresën *Network* që shfaq Vite.

---

## Shkurtoret

| Tasti                         | Veprimi                                           |
| ----------------------------- | ------------------------------------------------- |
| `P` / `E`                     | Stilolaps / Gomë                                  |
| `L` / `A`                     | Vijë / Shigjetë                                   |
| `R` / `O`                     | Drejtkëndësh / Elips                              |
| `T`                           | Tekst (Enter ruan, Shift+Enter rresht i ri, Esc anulon) |
| `Shift` gjatë tërheqjes        | Katror, rreth ose vijë me kënd 45°               |
| `Ctrl+Z`                      | Zhbëj (Undo) veprimin tënd të fundit              |
| `Ctrl+Y` / `Ctrl+Shift+Z`     | Ribëj (Redo)                                      |

---

## Struktura e projektit

```
├── index.html               # fonti Inter, pika hyrëse
├── .env.example             # shembull i konfigurimit të Firebase
├── database.rules.json      # rregullat e Realtime Database
└── src/
    ├── main.jsx             # Router + ToastProvider + CSS
    ├── App.jsx              # rrugët: "/" dhe "/board/:roomId"
    ├── firebase.js          # initializeApp + getDatabase nga VITE_FIREBASE_*
    ├── pages/
    │   ├── Home.jsx         # emri, krijo/bashkohu në dhomë
    │   └── Board.jsx        # lidh kanvasin, shiritat, sinkronizimin dhe praninë
    ├── components/
    │   ├── Canvas.jsx       # dy shtresa kanvasi, Pointer Events, shkallëzim, kursori
    │   ├── Toolbar.jsx      # mjetet, format, teksti, ngjyrat, madhësia
    │   ├── TopBar.jsx       # logo, eksporti, fshirja, kodi i dhomës, Copy link, avatarët
    │   ├── RemoteCursors.jsx # kursorët live të të tjerëve
    │   ├── UserAvatars.jsx  # avatarët me inicialet
    │   ├── Modal.jsx        # dialogu i aksesueshëm (konfirmimi, emri)
    │   └── Toast.jsx        # njoftimet e shkurtra
    ├── hooks/
    │   ├── useBoard.js      # sinkronizimi i vijave me Firebase
    │   ├── usePresence.js   # përdoruesit online + onDisconnect
    │   └── useCursors.js    # kursorët live (pozicioni i mausit, throttled)
    ├── utils/
    │   ├── draw.js          # vizatimi i vijave, formave e tekstit, rrjeti me pika, eksporti PNG
    │   └── id.js            # ID-të, localStorage, ngjyrat, inicialet
    └── styles/              # global.css, home.css, board.css
```

## Modeli i të dhënave

```
boards/
  {roomId}/
    strokes/
      {strokeId}: { userId, tool, color, size, points: [{x, y}], createdAt, text? }
                   # tool: pen | eraser | line | arrow | rect | ellipse | text
                   # format kanë 2 pika (fillimi, fundi); teksti 1 pikë + fushën "text"
    users/
      {userId}:   { name, color, joinedAt }
    cursors/
      {userId}:   { x, y, name, color }     # pozicioni live i mausit
    meta/
      lastClear:  { userId, name, at }   # që të tjerët të marrin njoftimin "X cleared the board"
```

## Probleme të shpeshta

- **Shiriti "Local mode" nuk zhduket:** `.env` mungon, është në dosjen e gabuar (duhet në rrënjë,
  pranë `package.json`), ose serveri nuk është rinisur pas ndryshimit.
- Shiriti "Reconnecting" shfaqet pas humbjes së lidhjes; ndryshimet në pritje dërgohen kur Firebase lidhet përsëri, përderisa skeda mbetet hapur.
- Gabimi i hyrjes në Firebase: kontrollo që ofruesi **Anonymous** është aktivizuar te **Authentication → Sign-in method**.
- **`PERMISSION_DENIED` në konsolë, ose format, teksti dhe kursorët nuk sinkronizohen:** rregullat
  nuk janë publikuar, janë versioni i vjetër, ose *test mode* ka skaduar. Ngjit rregullat e hapit 5
  dhe kliko **Publish**.
- **Nuk sinkronizohet:** kontrollo që `VITE_FIREBASE_DATABASE_URL` përputhet saktë me URL-në te skeda Data.
- **Të dy dritaret duken si i njëjti përdorues:** përdor Incognito ose një shfletues tjetër (hapi 6).
