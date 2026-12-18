# Real-Time Collaborative Whiteboard

Një tabelë e bardhë (whiteboard) ku disa persona vizatojnë njëkohësisht në kohë reale.
Ndërtuar me **React + Vite** dhe **Firebase Realtime Database** (pa backend tjetër).

**Funksionet:** stilolaps dhe gomë, 8 ngjyra, madhësi e vijës 2–30 px, zhbërje (Undo) e vijës
së fundit tënde (Ctrl+Z), fshirje e tabelës për të gjithë (me konfirmim), lidhje ftese
("Copy link"), lista e përdoruesve online, eksport si PNG, shfaqje e vijave live ndërsa
vizatohen dhe ruajtje e tabelës (kur e hap prapë, vizatimet janë aty).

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

### 3. Rregullat e databazës (Rules)

*Test mode* lejon çdo lexim e shkrim, por skadon pas 30 ditësh. Për këtë projekt përdor
rregullat nga skedari [`database.rules.json`](database.rules.json). Ato lejojnë vetëm
nyjet `boards/{KODI}` me kod 6-shkronjësh dhe kontrollojnë formën e vijave:

1. Te **Realtime Database → Rules**, fshi përmbajtjen ekzistuese.
2. Ngjit këtë:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "boards": {
      "$roomId": {
        ".read": "$roomId.matches(/^[A-Z0-9]{6}$/)",
        "strokes": {
          ".write": "$roomId.matches(/^[A-Z0-9]{6}$/)",
          "$strokeId": {
            ".validate": "newData.hasChildren(['userId', 'tool', 'size', 'points'])",
            "tool": { ".validate": "newData.val() === 'pen' || newData.val() === 'eraser'" },
            "size": { ".validate": "newData.isNumber() && newData.val() >= 1 && newData.val() <= 40" }
          }
        },
        "users": {
          "$userId": {
            ".write": "$roomId.matches(/^[A-Z0-9]{6}$/)",
            ".validate": "!newData.exists() || newData.hasChildren(['name', 'color'])"
          }
        },
        "meta": {
          ".write": "$roomId.matches(/^[A-Z0-9]{6}$/)"
        }
      }
    }
  }
}
```

3. Kliko **Publish**.

> Shënim: aplikacioni nuk ka login, prandaj kushdo që e di kodin e dhomës mund të vizatojë
> aty. Për një projekt universitar kjo mjafton. Në produksion do të shtohej Firebase
> Authentication dhe rregulla sipas `auth.uid`.

### 4. Regjistro një Web App dhe plotëso `.env`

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

### 5. Instalo dhe nise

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

### 6. Testo me dy dritare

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
5. Provo gomën (`E`), Undo (`Ctrl+Z`), **Clear board** (fshihet te të dy) dhe eksportin PNG.
6. Mbylle dhe rihape dhomën: vizatimet janë ende aty, sepse ruhen në Firebase.
7. Mbyll njërën dritare: pas pak sekondash avatari i saj zhduket nga lista (`onDisconnect`).

Testimi në telefon: `npm run dev -- --host` dhe hap adresën *Network* që shfaq Vite.

---

## Shkurtoret

| Tasti              | Veprimi                       |
| ------------------ | ----------------------------- |
| `P`                | Stilolaps                     |
| `E`                | Gomë                          |
| `Ctrl+Z` / `Cmd+Z` | Zhbëj vijën tënde të fundit   |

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
    │   ├── Toolbar.jsx      # mjetet, ngjyrat, madhësia, veprimet
    │   ├── TopBar.jsx       # logo, kodi i dhomës, Copy link, avatarët
    │   ├── UserAvatars.jsx  # avatarët me inicialet
    │   ├── Modal.jsx        # dialogu i aksesueshëm (konfirmimi, emri)
    │   └── Toast.jsx        # njoftimet e shkurtra
    ├── hooks/
    │   ├── useBoard.js      # sinkronizimi i vijave me Firebase
    │   └── usePresence.js   # përdoruesit online + onDisconnect
    ├── utils/
    │   ├── draw.js          # vizatimi i vijave, rrjeti me pika, eksporti PNG
    │   └── id.js            # ID-të, localStorage, ngjyrat, inicialet
    └── styles/              # global.css, home.css, board.css
```

## Modeli i të dhënave

```
boards/
  {roomId}/
    strokes/
      {strokeId}: { userId, tool: "pen" | "eraser", color, size, points: [{x, y}], createdAt }
    users/
      {userId}:   { name, color, joinedAt }
    meta/
      lastClear:  { userId, name, at }   # që të tjerët të marrin njoftimin "X cleared the board"
```

## Probleme të shpeshta

- **Shiriti "Local mode" nuk zhduket:** `.env` mungon, është në dosjen e gabuar (duhet në rrënjë,
  pranë `package.json`), ose serveri nuk është rinisur pas ndryshimit.
- **`PERMISSION_DENIED` në konsolë:** rregullat nuk janë publikuar, ose *test mode* ka skaduar.
  Shih hapin 3.
- **Nuk sinkronizohet:** kontrollo që `VITE_FIREBASE_DATABASE_URL` përputhet saktë me URL-në te skeda Data.
- **Të dy dritaret duken si i njëjti përdorues:** përdor Incognito ose një shfletues tjetër (hapi 6).
